// Clarity Score: how much of what a project needs is actually settled.
import type { ClarityScore, Conflict, Field, Item, ProjectType } from "./types";
import { REQUIRED } from "./checklists";

const PARTS: { key: string; label: string; fields: Field[]; weight: number }[] = [
  { key: "scope", label: "Scope", fields: ["deliverable", "pages", "features", "platform", "length", "formats"], weight: 30 },
  { key: "timeline", label: "Timeline", fields: ["deadline"], weight: 20 },
  { key: "budget", label: "Budget", fields: ["budget"], weight: 15 },
  { key: "content", label: "Content", fields: ["content"], weight: 15 },
  { key: "look", label: "Look and feel", fields: ["design"], weight: 10 },
  { key: "signoff", label: "Sign-off", fields: ["done", "revisions", "hosting"], weight: 10 },
];

export function fieldStatus(items: Item[], f: Field): "confirmed" | "unclear" | "missing" {
  const its = items.filter((i) => i.field === f && !i.excluded);
  if (its.some((i) => i.label === "confirmed" && i.verified)) return "confirmed";
  if (its.some((i) => i.label === "unclear")) return "unclear";
  return "missing";
}

export function clarityScore(items: Item[], type: ProjectType, conflicts: Conflict[]): ClarityScore {
  const required = REQUIRED[type];
  const parts: ClarityScore["parts"] = [];
  let sum = 0;
  let weights = 0;
  for (const p of PARTS) {
    const fs = p.fields.filter((f) => required.includes(f));
    if (!fs.length) continue;
    const pts = fs.map((f) => ({ confirmed: 1, unclear: 0.5, missing: 0 })[fieldStatus(items, f)]);
    const score = Math.round((pts.reduce((a, b) => a + b, 0) / fs.length) * 100);
    parts.push({ key: p.key, label: p.label, score });
    sum += score * p.weight;
    weights += p.weight;
  }
  const total = Math.max(0, Math.round(sum / Math.max(1, weights)) - conflicts.length * 5);
  return { total, parts };
}
