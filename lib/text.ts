// Text helpers: normalisation that keeps a map back to the original
// characters, tolerant quote finding, and short context quotes.
import type { Span } from "./types";

interface Normalised {
  text: string;
  /** map[i] = index in the original string of normalised char i */
  map: number[];
}

const PUNCT = /[.,!?;:"'()\[\]{}\-–—…*_/\\|<>#~`]/;

/** Lower-case, unify quotes, turn punctuation into spaces and collapse whitespace. */
export function normalise(input: string): Normalised {
  let out = "";
  const map: number[] = [];
  let prevSpace = true;
  for (let i = 0; i < input.length; i++) {
    let ch = input[i];
    if (ch === "’" || ch === "‘") ch = "'";
    if (ch === "“" || ch === "”") ch = '"';
    ch = ch.toLowerCase();
    const isSpace = /\s/.test(ch) || PUNCT.test(ch);
    if (isSpace) {
      if (!prevSpace) {
        out += " ";
        map.push(i);
      }
      prevSpace = true;
    } else {
      out += ch;
      map.push(i);
      prevSpace = false;
    }
  }
  if (out.endsWith(" ")) {
    out = out.slice(0, -1);
    map.pop();
  }
  return { text: out, map };
}

/**
 * Find a quote in the text. Tolerates case, spacing, punctuation and
 * curly quotes, and "..." gaps inside the quote. Returns the span in the
 * ORIGINAL text, or null when the quote is not really there.
 */
export function findQuote(text: string, quote: string): Span | null {
  if (!quote || !quote.trim()) return null;
  const hay = normalise(text);
  const parts = quote
    .split(/\.\.\.|…/)
    .map((p) => normalise(p).text)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return null;
  // A quote made only of tiny fragments is not evidence.
  const total = parts.reduce((n, p) => n + p.length, 0);
  if (total < 2) return null;

  let from = 0;
  let start = -1;
  let end = -1;
  for (const part of parts) {
    const at = indexOfWord(hay.text, part, from);
    if (at < 0) return null;
    if (start < 0) start = at;
    end = at + part.length;
    from = end;
  }
  const s = hay.map[start];
  const e = hay.map[end - 1] + 1;
  return [s, e];
}

/** indexOf that only matches at word boundaries. */
function indexOfWord(hay: string, needle: string, from: number): number {
  let at = hay.indexOf(needle, from);
  while (at >= 0) {
    const before = at === 0 || hay[at - 1] === " ";
    const afterIdx = at + needle.length;
    const after = afterIdx >= hay.length || hay[afterIdx] === " ";
    if (before && after) return at;
    at = hay.indexOf(needle, at + 1);
  }
  return -1;
}

/** Expand a match to a short readable quote inside its clause. */
export function contextQuote(text: string, start: number, end: number, maxSide = 40): { quote: string; span: Span } {
  const stop = /[.!?;\n]/;
  let s = start;
  while (s > 0 && start - s < maxSide && !stop.test(text[s - 1])) s--;
  let e = end;
  while (e < text.length && e - end < maxSide && !stop.test(text[e])) e++;
  // snap to word boundaries
  if (s > 0 && !stop.test(text[s - 1])) {
    const sp = text.indexOf(" ", s);
    if (sp >= 0 && sp < start) s = sp + 1;
  }
  if (e < text.length && !stop.test(text[e])) {
    const sp = text.lastIndexOf(" ", e);
    if (sp >= end) e = sp;
  }
  while (s < start && /[\s,]/.test(text[s])) s++;
  while (e > end && /[\s,]/.test(text[e - 1])) e--;
  return { quote: text.slice(s, e), span: [s, e] };
}

export function overlaps(a: Span, b: Span): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

let counter = 0;
export function uid(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

/** All regex matches with their spans. The regex must have the g flag. */
export function matchAll(text: string, re: RegExp): { m: RegExpExecArray; span: Span }[] {
  const out: { m: RegExpExecArray; span: Span }[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ m, span: [m.index, m.index + m[0].length] });
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

/** True when the words just before a match negate it ("no login", "don't need a blog"). */
export function isNegated(text: string, start: number): boolean {
  const before = text.slice(Math.max(0, start - 30), start).toLowerCase();
  return /(\bno|\bnot|\bwithout|\bdon['’]?t need|\bdo not need|\bdon['’]?t want|\bdo not want|\bskip|\bexcept|\bexcluding|\bno need (for|of))\s+(any\s+|a\s+|an\s+|the\s+)?$/.test(
    before,
  );
}

/** True when the words just after a match push it to later ("login can come later"). */
export function isDeferred(text: string, end: number): boolean {
  const after = text.slice(end, end + 45).toLowerCase();
  const clause = after.split(/[.!?;\n]/)[0];
  return /^(?:\s*(?:and|,)\s*[\w\s/]{0,25}?)?\s*(?:can|could|will|may)\s+(?:come|be added|wait)\s+later|^[^,]{0,25}\b(?:in )?(?:phase 2|second phase|version 2|v2|later)\b/.test(clause);
}

/**
 * Read an amount like "₹1.5 lakh", "30k", "Rs 25,000" or "20k-30k" into a
 * number range in rupees/dollars (the currency is not converted). Returns null
 * when no amount is found. Used to compare budgets, never to invent them.
 */
export function parseMoney(input: string): [number, number] | null {
  const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7 };
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|thousand|cr|k|l)?\b/gi;
  const vals: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) {
    const n = parseFloat(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    vals.push(n * (m[2] ? UNIT[m[2].toLowerCase()] : 1));
  }
  if (!vals.length) return null;
  // A range like "20k-30k", "20-30k" or "₹20,000 to ₹30,000"
  const U = "(?:lakhs?|lacs?|crores?|thousand|cr|k|l)";
  const isRange = new RegExp(`^[^\\d]*\\d[\\d,.]*\\s*${U}?\\s*(?:-|–|—|to)\\s*(?:₹|rs\\.?|inr|\\$|usd)?\\s*\\d`, "i").test(input);
  if (vals.length >= 2 && isRange) {
    const lo = Math.min(vals[0], vals[1]);
    const hi = Math.max(vals[0], vals[1]);
    // "20-30k": the unit on the last number applies to the first when it has none
    const unitOnLast = new RegExp(`(${U})\\s*$`, "i").exec(input.trim());
    const firstHasUnit = new RegExp(`^[^\\d]*\\d[\\d,.]*\\s*${U}\\b`, "i").test(input);
    if (unitOnLast && !firstHasUnit && vals[0] < 1000) return [vals[0] * UNIT[unitOnLast[1].toLowerCase()], hi];
    return [lo, hi];
  }
  return [vals[0], vals[0]];
}
