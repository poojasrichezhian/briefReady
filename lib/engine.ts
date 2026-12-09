// Ties the pieces together. Pure functions: no network here, so the whole
// pipeline can be unit-tested. The API routes call the AI first (if a key
// is set) and pass its raw output in.
import type { AiExtraction, Analysis, Change, Field, Item, ProjectType, ReplyResult, VagueTerm } from "./types";
import { detectProjectType, FIELD_LABELS, REQUIRED } from "./checklists";
import { dedupe, findVague, runRules } from "./rules";
import { verifyAiItems } from "./verifier";
import { findConflicts } from "./conflicts";
import { buildQuestions } from "./questions";
import { clarityScore } from "./score";
import { buildBrief } from "./brief";
import { contextQuote, overlaps, uid } from "./text";

const TYPES: ProjectType[] = ["website", "ecommerce", "mobile app", "logo / branding", "video", "general"];
const SINGLE_VALUE: Field[] = ["deadline", "budget", "length"];

export const MAX_CHARS = 8000;

/** Merge AI items into rule items. Same field + overlapping place = one item. */
export function mergeItems(rules: Item[], ai: Item[]): Item[] {
  const out = [...rules];
  for (const a of ai) {
    const same = out.findIndex(
      (r) => r.field === a.field && r.span && a.span && r.spanIn === a.spanIn && overlaps(r.span, a.span) && !!r.excluded === !!a.excluded,
    );
    if (same >= 0) {
      const r = out[same];
      // Rules found an explicit match; keep its label but note the AI agreed.
      out[same] = { ...r, source: r.source === "rules" ? "ai+rules" : r.source };
    } else {
      out.push(a);
    }
  }
  return dedupe(out);
}

/** Vague words become "unclear" items, unless the field is already settled. */
function vagueItems(text: string, vague: VagueTerm[], items: Item[], spanIn: "request" | "reply", round: number): Item[] {
  const out: Item[] = [];
  for (const v of vague) {
    const settled = items.some((i) => i.field === v.field && i.label === "confirmed" && i.verified && !i.excluded);
    const covered = items.some((i) => i.field === v.field && i.label === "unclear" && i.span && i.spanIn === spanIn && overlaps(i.span, v.span));
    if (settled || covered) continue;
    const { quote } = contextQuote(text, v.span[0], v.span[1], 24);
    out.push({
      id: uid("u"),
      field: v.field,
      title: `“${v.term}” is vague (${FIELD_LABELS[v.field].toLowerCase()})`,
      label: "unclear",
      quote,
      span: v.span,
      spanIn,
      source: "rules",
      reason: v.why,
      verified: true,
      round,
    });
  }
  return out;
}

function missingItems(items: Item[], type: ProjectType): Item[] {
  return REQUIRED[type]
    .filter((f) => !items.some((i) => i.field === f && !i.excluded && i.label !== "missing"))
    .map((f) => ({
      id: uid("m"),
      field: f,
      title: `${FIELD_LABELS[f]} not stated`,
      label: "missing" as const,
      source: "rules" as const,
      reason: `A ${type} project needs this decision, and the request doesn’t settle it.`,
      verified: true,
    }));
}

function finish(
  text: string,
  type: ProjectType,
  items: Item[],
  vague: VagueTerm[],
  mode: Analysis["mode"],
  warnings: string[],
  version: number,
  prevBrief?: Analysis["brief"],
  conflictVague: VagueTerm[] = vague,
): Analysis {
  const withMissing = [...items.filter((i) => i.label !== "missing"), ...missingItems(items, type)];
  // vague words only count while their field is still open
  const openVague = vague.filter((v) => !withMissing.some((i) => i.field === v.field && i.label === "confirmed" && i.verified && !i.excluded));
  const conflicts = findConflicts(withMissing, conflictVague);
  return {
    text,
    projectType: type,
    items: withMissing,
    vague,
    conflicts,
    questions: buildQuestions(withMissing, openVague, conflicts, type),
    score: clarityScore(withMissing, type, conflicts),
    brief: buildBrief(withMissing, type, prevBrief),
    mode,
    warnings,
    version,
  };
}

export function analyze(text: string, ai: AiExtraction | null, warnings: string[] = []): Analysis {
  const clipped = text.slice(0, MAX_CHARS);
  let type = detectProjectType(clipped);
  if (type === "general" && ai?.projectType && TYPES.includes(ai.projectType as ProjectType)) type = ai.projectType as ProjectType;

  const rules = runRules(clipped, type);
  const aiItems = ai ? verifyAiItems(clipped, ai, "request") : [];
  let items: Item[] = mergeItems(rules, aiItems).map((i) => ({ ...i, round: 1 }));
  const vague = findVague(clipped);
  items = [...items, ...vagueItems(clipped, vague, items, "request", 1)];

  const w = [...warnings];
  const downgraded = items.filter((i) => i.downgraded).length;
  if (downgraded) w.push(`${downgraded} AI suggestion${downgraded > 1 ? "s" : ""} could not be matched to the client’s words and ${downgraded > 1 ? "were" : "was"} moved to Unclear.`);
  if (!ai) {
    const letters = clipped.match(/\p{L}/gu) ?? [];
    const nonLatin = letters.filter((c) => !/\p{Script=Latin}/u.test(c)).length;
    if (letters.length > 10 && nonLatin / letters.length > 0.3) {
      w.push("This message is mostly not in English or Roman script. Rules-only mode can’t read it well; turn on the AI key for full results.");
    }
  }
  if (text.length > MAX_CHARS) w.push(`Only the first ${MAX_CHARS.toLocaleString()} characters were analysed.`);
  return finish(clipped, type, items, vague, ai ? "ai" : "rules", w, 1);
}

/** Apply the client's reply: fill open fields with evidence from the reply. */
export function applyReply(prev: Analysis, reply: string, ai: AiExtraction | null, warnings: string[] = []): ReplyResult {
  const clipped = reply.slice(0, MAX_CHARS);
  const round = prev.version + 1;
  const type = prev.projectType;

  const fromRules = runRules(clipped, type).map((i) => ({ ...i, spanIn: "reply" as const }));
  const fromAi = ai ? verifyAiItems(clipped, ai, "reply") : [];
  let replyItems = mergeItems(fromRules, fromAi).map((i) => ({ ...i, source: "reply" as const, round, spanIn: "reply" as const }));
  // A reply only states what the client now wants, so treat a project-type word as nothing new.
  replyItems = replyItems.filter((i) => i.field !== "deliverable" || !prev.items.some((p) => p.field === "deliverable" && p.label === "confirmed"));

  const replyVague = findVague(clipped);
  const settledByReply = new Set(replyItems.filter((i) => i.label === "confirmed" && i.verified && !i.excluded).map((i) => i.field));

  // For single-value fields, a confirmed answer in the reply replaces the old value.
  const ruledOut = new Set(
    replyItems.filter((i) => i.excluded).map((i) => i.title.replace(/^(not wanted|later phase):\s*/i, "").toLowerCase()),
  );
  const kept = prev.items.filter(
    (i) =>
      i.label !== "missing" &&
      !(SINGLE_VALUE.includes(i.field) && settledByReply.has(i.field)) &&
      !(i.field === "features" && !i.excluded && ruledOut.has(i.title.toLowerCase())),
  );
  let items: Item[] = [...kept, ...replyItems];
  items = [...items, ...vagueItems(clipped, replyVague, items, "reply", round)];

  // Once the reply talks about a field, the request's vague word there no longer drives a conflict.
  const addressed = new Set(replyItems.map((i) => i.field));
  const conflictVague = prev.vague.filter((v) => !addressed.has(v.field));
  const next = finish(prev.text, type, items, prev.vague, prev.mode === "ai" || !!ai ? "ai" : "rules", warnings, round, prev.brief, conflictVague);

  const changes: Change[] = [];
  for (const b of next.brief) {
    const before = prev.brief.find((p) => p.field === b.field);
    const beforeVal = before?.value ?? "";
    if (b.edited && b.pendingAnswer && b.pendingAnswer !== before?.pendingAnswer) {
      changes.push({ field: b.field, label: b.label, before: beforeVal, after: b.pendingAnswer, quote: quoteFor(items, b.field, round), kept: true });
    } else if (!b.edited && b.value !== beforeVal) {
      changes.push({ field: b.field, label: b.label, before: beforeVal, after: b.value, quote: quoteFor(items, b.field, round) });
    }
  }
  return { analysis: next, changes, reply: clipped };
}

function quoteFor(items: Item[], f: Field, round: number): string {
  return items.find((i) => i.field === f && i.round === round && i.quote)?.quote ?? "";
}
