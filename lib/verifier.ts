// The anti-hallucination step. The AI may only SUGGEST items; this code
// decides whether a suggestion is backed by the client's actual words.
import type { AiExtraction, Field, Item } from "./types";
import { findQuote, uid } from "./text";

export const FIELDS: Field[] = [
  "deliverable",
  "pages",
  "features",
  "content",
  "design",
  "deadline",
  "budget",
  "platform",
  "hosting",
  "revisions",
  "done",
  "length",
  "formats",
];

export function asField(f: string): Field {
  const k = f.toLowerCase().trim() as Field;
  return FIELDS.includes(k) ? k : "features";
}

/**
 * Check every AI item against the source text.
 * - Quote found: keep the label, replace the quote with the exact original text.
 * - Quote not found: a "confirmed" item is downgraded to "unclear" and marked
 *   "Couldn't verify source". Nothing unverified is ever shown as a fact.
 */
export function verifyAiItems(text: string, ai: AiExtraction, spanIn: "request" | "reply" = "request"): Item[] {
  const out: Item[] = [];
  for (const raw of ai.items) {
    const title = (raw.title || "").trim().slice(0, 120);
    if (!title) continue;
    const span = findQuote(text, raw.quote || "");
    if (span) {
      out.push({
        id: uid("a"),
        field: asField(raw.field),
        title,
        label: raw.label === "unclear" ? "unclear" : "confirmed",
        quote: text.slice(span[0], span[1]),
        span,
        spanIn,
        source: "ai",
        reason: (raw.reason || "").slice(0, 240) || "Found by the AI and verified in the text.",
        verified: true,
        excluded: raw.excluded || undefined,
      });
    } else {
      out.push({
        id: uid("a"),
        field: asField(raw.field),
        title,
        label: "unclear",
        quote: raw.quote ? raw.quote.slice(0, 200) : undefined,
        source: "ai",
        spanIn,
        reason: "Couldn’t verify source: the quoted words are not in the text, so this is not treated as a fact.",
        verified: false,
        downgraded: raw.label === "confirmed",
        excluded: raw.excluded || undefined,
      });
    }
  }
  return out;
}
