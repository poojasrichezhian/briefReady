// Scores BriefReady against hand-labelled requests in data/eval.json.
// Run: npm run eval   (rules only; add --ai to include the AI when GEMINI_API_KEY is set)
import fs from "fs";
import path from "path";
import { analyze } from "../lib/engine";
import { extractWithAI } from "../lib/llm";
import type { Field } from "../lib/types";

interface Case { id: string; text: string; confirmed: Field[]; vague: string[]; missing: Field[]; conflicts?: number }

const cases: Case[] = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/eval.json"), "utf8"));
const useAI = process.argv.includes("--ai");

function pct(a: number, b: number) { return b ? `${Math.round((a / b) * 100)}%` : "n/a"; }

(async () => {
  let cHit = 0, cTot = 0, vHit = 0, vTot = 0, mHit = 0, mTot = 0, mFalse = 0, unverified = 0, confirmedTotal = 0, conflictHit = 0, conflictTot = 0;
  const rows: string[] = [];
  for (const c of cases) {
    let ai = null;
    if (useAI) { try { ai = await extractWithAI(c.text); } catch (e) { console.warn(`${c.id}: AI failed, rules only`); } }
    const a = analyze(c.text, ai);
    const confirmedFields = new Set(a.items.filter((i) => i.label === "confirmed" && !i.excluded).map((i) => i.field));
    const missingFields = new Set(a.items.filter((i) => i.label === "missing").map((i) => i.field));
    const vagueTerms = a.vague.map((v) => v.term.toLowerCase());

    const ch = c.confirmed.filter((f) => confirmedFields.has(f)).length;
    const vh = c.vague.filter((t) => vagueTerms.some((v) => v.includes(t.toLowerCase()) || t.toLowerCase().includes(v))).length;
    const mh = c.missing.filter((f) => missingFields.has(f)).length;
    // a "false missing" = we said missing but the label says the client stated it
    const mf = [...missingFields].filter((f) => c.confirmed.includes(f)).length;
    cHit += ch; cTot += c.confirmed.length; vHit += vh; vTot += c.vague.length; mHit += mh; mTot += c.missing.length; mFalse += mf;
    unverified += a.items.filter((i) => i.label === "confirmed" && !i.verified).length;
    confirmedTotal += a.items.filter((i) => i.label === "confirmed").length;
    if (c.conflicts) { conflictTot += c.conflicts; conflictHit += Math.min(c.conflicts, a.conflicts.length); }
    rows.push(`${c.id}  confirmed ${ch}/${c.confirmed.length}  vague ${vh}/${c.vague.length}  missing ${mh}/${c.missing.length}  false-missing ${mf}  score ${a.score.total}`);
  }
  console.log(rows.join("\n"));
  console.log("\n=== BriefReady evaluation (" + (useAI ? "AI + rules" : "rules only") + `, ${cases.length} requests) ===`);
  console.log(`Unverified items shown as Confirmed: ${unverified} of ${confirmedTotal}`);
  console.log(`Stated fields found (Confirmed):    ${cHit}/${cTot} (${pct(cHit, cTot)})`);
  console.log(`Vague terms flagged:                ${vHit}/${vTot} (${pct(vHit, vTot)})`);
  console.log(`Missing decisions caught:           ${mHit}/${mTot} (${pct(mHit, mTot)})`);
  console.log(`Fields wrongly called Missing:      ${mFalse}`);
  console.log(`Contradictions caught:              ${conflictHit}/${conflictTot}`);
})();
