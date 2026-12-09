// Scores BriefReady against hand-labelled requests.
//   npm run eval                  both sets, rules only
//   npm run eval -- --ai          include the AI (needs GEMINI_API_KEY)
//   npm run eval -- --verbose     show every miss and every wrong item
//
// data/eval.json     the original 12 cases the rules were tuned on
// data/heldout.json  22 messier cases, labelled from the text alone (see README for how it was used)
import fs from "fs";
import path from "path";
import { analyze } from "../lib/engine";
import { extractWithAI } from "../lib/llm";
import type { Field, ProjectType } from "../lib/types";

interface Case {
  id: string;
  text: string;
  type?: ProjectType;
  confirmed: Field[];
  vague: string[];
  missing: Field[];
  conflicts?: number;
  /** Fields that must NOT come out confirmed (a trap in the wording). */
  notConfirmed?: Field[];
}

const useAI = process.argv.includes("--ai");
const verbose = process.argv.includes("--verbose");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");

async function run(file: string) {
  const cases: Case[] = JSON.parse(fs.readFileSync(path.join(__dirname, "../data", file), "utf8"));
  const t = { cHit: 0, cTot: 0, cFound: 0, cWrong: 0, vHit: 0, vTot: 0, mHit: 0, mTot: 0, mFalse: 0, trap: 0, trapTot: 0, unverified: 0, shown: 0, kHit: 0, kExp: 0, kFound: 0, kFalse: 0, typeHit: 0, typeTot: 0 };
  for (const c of cases) {
    let ai = null;
    if (useAI) {
      try {
        ai = await extractWithAI(c.text);
      } catch {
        console.warn(`${c.id}: AI failed, rules only`);
      }
    }
    const a = analyze(c.text, ai);
    const confirmed = new Set(a.items.filter((i) => i.label === "confirmed" && !i.excluded).map((i) => i.field));
    const missing = new Set(a.items.filter((i) => i.label === "missing").map((i) => i.field));
    const vague = a.vague.map((v) => v.term.toLowerCase());

    const hit = c.confirmed.filter((f) => confirmed.has(f));
    const wrong = [...confirmed].filter((f) => !c.confirmed.includes(f));
    const vh = c.vague.filter((x) => vague.some((v) => v.includes(x.toLowerCase()) || x.toLowerCase().includes(v)));
    const mh = c.missing.filter((f) => missing.has(f));
    const mf = [...missing].filter((f) => c.confirmed.includes(f));
    const trapped = (c.notConfirmed ?? []).filter((f) => confirmed.has(f));

    t.cHit += hit.length; t.cTot += c.confirmed.length; t.cFound += confirmed.size; t.cWrong += wrong.length;
    t.vHit += vh.length; t.vTot += c.vague.length;
    t.mHit += mh.length; t.mTot += c.missing.length; t.mFalse += mf.length;
    t.trap += trapped.length; t.trapTot += (c.notConfirmed ?? []).length;
    t.unverified += a.items.filter((i) => i.label === "confirmed" && !i.verified).length;
    t.shown += a.items.filter((i) => i.label === "confirmed").length;
    const exp = c.conflicts ?? 0;
    t.kExp += exp; t.kHit += Math.min(exp, a.conflicts.length); t.kFound += a.conflicts.length; t.kFalse += Math.max(0, a.conflicts.length - exp);
    if (c.type) { t.typeTot++; if (a.projectType === c.type) t.typeHit++; }

    if (verbose) {
      const bits: string[] = [];
      const miss = c.confirmed.filter((f) => !confirmed.has(f));
      if (miss.length) bits.push(`MISSED confirmed: ${miss.join(", ")}`);
      if (wrong.length) bits.push(`WRONG confirmed: ${wrong.join(", ")}`);
      if (trapped.length) bits.push(`TRAP fell for: ${trapped.join(", ")}`);
      const vm = c.vague.filter((x) => !vh.includes(x));
      if (vm.length) bits.push(`MISSED vague: ${vm.join(", ")}`);
      const mm = c.missing.filter((f) => !missing.has(f));
      if (mm.length) bits.push(`MISSED missing: ${mm.join(", ")}`);
      if (a.conflicts.length !== exp) bits.push(`CONFLICTS expected ${exp}, got ${a.conflicts.length}`);
      if (c.type && a.projectType !== c.type) bits.push(`TYPE expected ${c.type}, got ${a.projectType}`);
      console.log(`${c.id}  ${bits.length ? bits.join(" | ") : "ok"}`);
    }
  }
  console.log(`\n=== ${file} (${useAI ? "AI + rules" : "rules only"}, ${cases.length} requests) ===`);
  console.log(`Unverified items shown as Confirmed:  ${t.unverified} of ${t.shown}`);
  console.log(`Confirmed recall (stated, found):     ${t.cHit}/${t.cTot} (${pct(t.cHit, t.cTot)})`);
  console.log(`Confirmed precision (found, right):   ${t.cFound - t.cWrong}/${t.cFound} (${pct(t.cFound - t.cWrong, t.cFound)})`);
  console.log(`Trap phrases wrongly confirmed:       ${t.trap}/${t.trapTot}`);
  console.log(`Vague terms flagged:                  ${t.vHit}/${t.vTot} (${pct(t.vHit, t.vTot)})`);
  console.log(`Missing decisions caught:             ${t.mHit}/${t.mTot} (${pct(t.mHit, t.mTot)})`);
  console.log(`Fields wrongly called Missing:        ${t.mFalse}`);
  console.log(`Contradictions caught / false alarms: ${t.kHit}/${t.kExp}  /  ${t.kFalse}`);
  console.log(`Project type right:                   ${t.typeHit}/${t.typeTot}`);
}

(async () => {
  await run("eval.json");
  await run("heldout.json");
})();
