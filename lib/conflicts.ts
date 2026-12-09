// Contradiction detection: pairs of statements that cannot both hold
// without a decision from the client.
import type { Conflict, Item, Span, VagueTerm } from "./types";
import { parseMoney, uid } from "./text";
import { valueOf } from "./brief";

const COMPLEX = new Set([
  "User login / accounts",
  "Online payments",
  "Shopping cart",
  "Booking / appointments",
  "Admin panel / content editing",
  "Chat",
  "Notifications",
  "Order tracking",
  "Inventory",
  "Invoices / billing",
  "Video calls",
  "File uploads",
]);

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

function toNum(s: string): number | null {
  const t = s.toLowerCase();
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  return WORDS[t] ?? null;
}

function spansOf(items: Item[]): Span[] {
  return items.filter((i) => i.span && i.spanIn !== "reply").map((i) => i.span as Span);
}

const SHORT: Record<string, string> = {
  "User login / accounts": "login",
  "Online payments": "payments",
  "Shopping cart": "a cart",
  "Booking / appointments": "booking",
  "Admin panel / content editing": "an admin panel",
  "Invoices / billing": "billing",
};

function capFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function list(names: string[]): string {
  const n = names.map((x) => SHORT[x] ?? x.toLowerCase());
  if (n.length <= 1) return n.join("");
  return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

/** True when a deadline item describes a very short time frame. */
function isShortDeadline(title: string): boolean {
  const t = title.toLowerCase();
  if (/tomorrow|this week|end of (the |this )?week/.test(t)) return true;
  const m = t.match(/(\d+|one|two|three|four|five|six|seven|a|an)\s+(day|week)/);
  if (!m) return false;
  const n = m[1] === "a" || m[1] === "an" ? 1 : toNum(m[1]) ?? 99;
  return m[2] === "day" ? n <= 14 : n <= 2;
}

export function findConflicts(items: Item[], vague: VagueTerm[]): Conflict[] {
  const out: Conflict[] = [];
  const confirmed = items.filter((i) => i.label === "confirmed" && !i.excluded && i.verified);
  const complex = confirmed.filter((i) => i.field === "features" && COMPLEX.has(i.title));
  const complexNames = [...new Set(complex.map((i) => i.title))];
  const pageCounts = confirmed
    .filter((i) => i.field === "pages" && /^\S+ (pages?|screens?)$/i.test(i.title) && toNum(i.title.split(" ")[0]) !== null)
    .map((i) => ({ item: i, n: toNum(i.title.split(" ")[0]) ?? 0 }));
  const maxPages = Math.max(0, ...pageCounts.map((p) => p.n));

  // 1. "simple" but complex features
  const simple = vague.find((v) => /^(simple|basic|minimal|straightforward)$/i.test(v.term));
  if (simple && complexNames.length >= 2) {
    out.push({
      id: uid("c"),
      message: `Says “${simple.term}” but also asks for ${list(complexNames)}.`,
      spans: [simple.span, ...spansOf(complex)],
      quotes: [simple.term, ...complex.map((c) => c.quote || c.title)],
      question: {
        formal: `You described it as ${simple.term.toLowerCase()}, but also mentioned ${list(complexNames)}. Which of these are essential for the first version, and which can come later?`,
        friendly: `You said ${simple.term.toLowerCase()}, but also ${list(complexNames)}. Which ones are must-haves for version 1?`,
      },
    });
  }

  // 2. rushed timeline with a large scope
  const deadlineSet = confirmed.some((i) => i.field === "deadline");
  const rushVague = deadlineSet ? undefined : vague.find((v) => v.field === "deadline");
  const shortDeadline = confirmed.find((i) => i.field === "deadline" && isShortDeadline(i.title));
  const rush = shortDeadline ? { span: shortDeadline.span, quote: valueOf(shortDeadline.title), inReply: shortDeadline.spanIn === "reply" } : rushVague ? { span: rushVague.span, quote: rushVague.term, inReply: false } : null;
  if (rush && (complexNames.length >= 3 || maxPages >= 8)) {
    const scope = maxPages >= 8 ? `${maxPages} pages` : list(complexNames);
    out.push({
      id: uid("c"),
      message: `A very short time frame (“${rush.quote}”) for a large scope (${scope}).`,
      spans: [...(rush.span && !rush.inReply ? [rush.span] : []), ...spansOf(complex), ...spansOf(pageCounts.map((p) => p.item))],
      quotes: [rush.quote, scope],
      question: {
        formal: `The time frame is short for ${scope}. Would you prefer to launch a smaller first version on that date, or move the date to fit the full scope?`,
        friendly: `That’s tight for ${scope}. Launch a smaller version first, or move the date?`,
      },
      covers: shortDeadline ? [] : ["deadline"],
    });
  }

  // 3. low budget with complex features
  const budgetSet = confirmed.some((i) => i.field === "budget");
  const cheap = budgetSet ? undefined : vague.find((v) => v.field === "budget");
  if (cheap && complexNames.length >= 2) {
    out.push({
      id: uid("c"),
      message: `Says “${cheap.term}” but asks for ${list(complexNames)}, which usually cost more.`,
      spans: [cheap.span, ...spansOf(complex)],
      quotes: [cheap.term, ...complex.map((c) => c.quote || c.title)],
      question: {
        formal: `Features like ${list(complexNames)} add cost. What budget range do you have, so we can suggest what fits?`,
        friendly: `${capFirst(list(complexNames))} add cost. What’s your budget range, so we can see what fits?`,
      },
      covers: ["budget"],
    });
  }

  // 4. two different deadlines (only within the same round)
  for (const round of [1, 2, 3, 4, 5]) {
    const dl = confirmed.filter((i) => i.field === "deadline" && (i.round ?? 1) === round);
    const distinct = [...new Map(dl.map((d) => [d.title.toLowerCase().replace(/^deadline:\s*(by|before|on|till|until|within|in)?\s*/, ""), d])).values()];
    if (distinct.length >= 2) {
      out.push({
        id: uid("c"),
        message: `Two different time frames are mentioned: ${distinct.map((d) => `“${valueOf(d.title)}”`).join(" and ")}.`,
        spans: spansOf(distinct),
        quotes: distinct.map((d) => d.quote || d.title),
        question: {
          formal: `You mentioned ${distinct.map((d) => `“${valueOf(d.title)}”`).join(" and ")}. Which one is the final deadline?`,
          friendly: `Which is the real deadline: ${distinct.map((d) => `“${valueOf(d.title)}”`).join(" or ")}?`,
        },
        covers: ["deadline"],
      });
    }
  }

  // 4b. two different budgets (only within the same round; ranges that overlap are not a conflict)
  for (const round of [1, 2, 3, 4, 5]) {
    const bs = confirmed
      .filter((i) => i.field === "budget" && (i.round ?? 1) === round)
      .map((i) => ({ item: i, range: parseMoney(valueOf(i.title)) }))
      .filter((b): b is { item: Item; range: [number, number] } => b.range !== null);
    const distinct: typeof bs = [];
    for (const b of bs) {
      if (!distinct.some((d) => d.range[0] <= b.range[1] && b.range[0] <= d.range[1])) distinct.push(b);
    }
    if (distinct.length >= 2) {
      const names = distinct.map((d) => `“${valueOf(d.item.title)}”`);
      out.push({
        id: uid("c"),
        message: `Two different budgets are mentioned: ${names.join(" and ")}.`,
        spans: spansOf(distinct.map((d) => d.item)),
        quotes: distinct.map((d) => d.item.quote || d.item.title),
        question: {
          formal: `You mentioned ${names.join(" and ")}. Which is the budget for this project?`,
          friendly: `Which is your budget: ${names.join(" or ")}?`,
        },
        covers: ["budget"],
      });
    }
  }

  // 5. two different page counts
  const counts = [...new Set(pageCounts.map((p) => p.n))];
  if (counts.length >= 2) {
    const its = pageCounts.map((p) => p.item);
    out.push({
      id: uid("c"),
      message: `Different page counts are mentioned: ${counts.join(" and ")}.`,
      spans: spansOf(its),
      quotes: its.map((i) => i.quote || i.title),
      question: {
        formal: `You mentioned ${counts.join(" and ")} pages. How many pages should the site have?`,
        friendly: `Is it ${counts.join(" or ")} pages?`,
      },
      covers: ["pages"],
    });
  }

  // 6. a feature both wanted and not wanted
  const excluded = items.filter((i) => i.excluded && i.field === "features");
  for (const ex of excluded) {
    const name = ex.title.replace(/^not wanted:\s*/i, "").toLowerCase();
    const want = confirmed.find((c) => c.field === "features" && c.title.toLowerCase() === name);
    if (want) {
      out.push({
        id: uid("c"),
        message: `“${want.title}” is both asked for and ruled out.`,
        spans: spansOf([ex, want]),
        quotes: [ex.quote || ex.title, want.quote || want.title],
        question: {
          formal: `Should the first version include ${name}? The request mentions it both ways.`,
          friendly: `Do you want ${name} or not? The message says both.`,
        },
      });
    }
  }
  return out;
}
