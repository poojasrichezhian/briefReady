// Scope-creep guard: compares a new client message with an approved scope.
// Every finding quotes the client's own words (the engine already verifies quotes).
import type { Analysis, Field, Item, Span } from "./types";
import { analyze } from "./engine";

export type Verdict = "in_scope" | "new_work" | "conflict" | "unclear";

export interface GuardFinding {
  id: string;
  field: Field;
  title: string;
  verdict: Verdict;
  quote: string;
  span?: Span;
  reason: string;
}

export interface GuardResult {
  message: string;
  findings: GuardFinding[];
}

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

function toNum(s: string): number | null {
  const t = s.toLowerCase();
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  return WORDS[t] ?? null;
}

/** "Deadline: by 15th Jan" -> "by 15th jan"; "Not wanted: blog" -> "blog" */
const name = (title: string) => title.replace(/^[^:]+:\s*/, "").trim().toLowerCase();

function countOf(title: string): number | null {
  const m = name(title).match(/^(\d+|[a-z]+)\s*-?\s*(?:pages?|screens?|sections?)$/);
  return m ? toNum(m[1]) : null;
}

function revNum(title: string): number | null {
  const w = name(title).split(/\s+/)[0];
  return w === "unlimited" ? Infinity : toNum(w);
}

const ORDER: Verdict[] = ["conflict", "new_work", "unclear", "in_scope"];

export function guardScope(approved: Analysis, message: string): GuardResult {
  const text = message.trim();
  const next = analyze(text, null);
  const agreed = approved.items.filter((i) => i.label === "confirmed" && i.verified);
  const included = agreed.filter((i) => !i.excluded);
  const ruledOut = agreed.filter((i) => i.excluded);
  const findings: GuardFinding[] = [];

  const add = (it: Item, verdict: Verdict, reason: string) => {
    if (findings.some((f) => f.verdict === verdict && name(f.title) === name(it.title))) return;
    findings.push({ id: it.id, field: it.field, title: it.title, verdict, quote: it.quote ?? "", span: it.span, reason });
  };

  for (const it of next.items) {
    if (it.label === "missing" || !it.quote) continue;

    if (it.label === "unclear") {
      if (it.id.startsWith("u-")) add(it, "unclear", "Too vague to quote or schedule. Ask the client to be specific.");
      continue;
    }

    const n = name(it.title);
    const same = included.filter((a) => a.field === it.field);
    const exact = same.find((a) => name(a.title) === n);

    // The client now removes or postpones something
    if (it.excluded) {
      if (it.field === "features" && same.some((a) => name(a.title) === n)) {
        add(it, "conflict", "The client now rules this out or postpones it, but it is in the approved scope.");
      }
      continue;
    }

    switch (it.field) {
      case "features": {
        if (exact) add(it, "in_scope", "Already in the approved scope.");
        else if (ruledOut.some((a) => a.field === "features" && name(a.title) === n))
          add(it, "conflict", "The approved scope ruled this out or moved it to a later phase.");
        else add(it, "new_work", "Not in the approved scope.");
        break;
      }
      case "pages": {
        const c = countOf(it.title);
        if (c !== null) {
          const approvedCount = Math.max(0, ...same.map((a) => countOf(a.title) ?? 0));
          if (approvedCount === 0) break;
          if (c > approvedCount) add(it, "new_work", `The approved scope has ${approvedCount} pages; this asks for ${c}.`);
          else add(it, "in_scope", `Within the approved ${approvedCount} pages.`);
        } else if (exact) {
          add(it, "in_scope", "This page is in the approved scope.");
        } else if (same.some((a) => countOf(a.title) === null)) {
          add(it, "new_work", "This page is not in the approved list of pages.");
        } else if (same.length) {
          add(it, "unclear", "The approved scope gives only a page count. Confirm whether this page is one of them.");
        }
        break;
      }
      case "deadline":
      case "budget":
      case "length": {
        if (!same.length) break;
        if (exact) add(it, "in_scope", "Matches the approved scope.");
        else add(it, "conflict", `Differs from the approved ${it.field}: ${same.map((a) => name(a.title)).join(", ")}.`);
        break;
      }
      case "revisions": {
        const approvedRev = Math.max(-1, ...same.map((a) => revNum(a.title) ?? -1));
        const r = revNum(it.title);
        if (approvedRev < 0 || r === null) break;
        if (r > approvedRev) add(it, "new_work", "More revision rounds than the approved scope.");
        else add(it, "in_scope", "Within the approved revision rounds.");
        break;
      }
      case "deliverable": {
        if (exact) add(it, "in_scope", "Already in the approved scope.");
        else if (same.length) add(it, "new_work", "A different deliverable from the approved scope.");
        break;
      }
      case "platform": {
        if (exact) add(it, "in_scope", "Already in the approved scope.");
        else add(it, "new_work", "A platform or technology not in the approved scope.");
        break;
      }
      case "design": {
        if (!same.length) break;
        if (exact) add(it, "in_scope", "Matches the approved look and feel.");
        else add(it, "conflict", "Differs from the approved look and feel.");
        break;
      }
      default: {
        if (exact) add(it, "in_scope", "Matches the approved scope.");
      }
    }
  }

  findings.sort((a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict));
  return { message: text, findings };
}

const shown = (f: GuardFinding) => f.title.replace(/^[^:]+:\s*/, "");

/** A polite change-request note listing only what needs the client's confirmation. */
export function changeNote(result: GuardResult, tone: "formal" | "friendly", clientName = ""): string {
  const pick = (v: Verdict) => result.findings.filter((f) => f.verdict === v);
  const fresh = pick("new_work");
  const clash = pick("conflict");
  const vague = pick("unclear");
  const hi = tone === "formal" ? `Dear ${clientName || "[Client name]"},` : `Hi ${clientName || "[Client name]"},`;
  const bye = tone === "formal" ? "Kind regards,\n[Your name]" : "Thanks,\n[Your name]";

  if (!fresh.length && !clash.length && !vague.length) {
    return `${hi}\n\nThanks for your message. Everything you mentioned is already covered by the scope we agreed, so no change is needed.\n\n${bye}`;
  }

  const lines = [
    hi,
    "",
    tone === "formal"
      ? "Thank you for your message. Compared with the scope we agreed, the following need your confirmation before we proceed."
      : "Thanks for the message! Compared with what we agreed, these need a quick confirmation.",
  ];
  if (fresh.length) {
    lines.push("", "New work, not in the agreed scope:");
    for (const f of fresh) lines.push(`- ${shown(f)} (you wrote: “${f.quote}”)`);
  }
  if (clash.length) {
    lines.push("", "Different from what we agreed:");
    for (const f of clash) lines.push(`- ${shown(f)}: ${f.reason} (you wrote: “${f.quote}”)`);
  }
  if (vague.length) {
    lines.push("", "Needs more detail:");
    for (const f of vague) lines.push(`- “${f.quote}”: could you be more specific?`);
  }
  lines.push(
    "",
    tone === "formal"
      ? "These items may affect the timeline and cost. Please confirm whether you would like them included, and we will share a revised estimate."
      : "These may change the timeline and cost. Want them added? I'll send a revised estimate.",
    "",
    bye,
  );
  return lines.join("\n");
}