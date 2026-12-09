// Production parity check: the compiled server must give exactly the same answer as the source.
//   npm run build && npm start &   then   npm run parity -- http://localhost:3000
// Regexes built from template literals can be mangled by the production compiler while every
// source-level test still passes; this is the test that catches that.
import fs from "fs";
import path from "path";
import { analyze } from "../lib/engine";
import { EXAMPLES } from "../lib/examples";

const base = process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const sets = ["eval.json", "heldout.json"].flatMap((f) => JSON.parse(fs.readFileSync(path.join(__dirname, "../data", f), "utf8")) as { id: string; text: string }[]);
const cases = [...sets, ...EXAMPLES.map((e) => ({ id: `example-${e.id}`, text: e.text }))];
const sig = (a: ReturnType<typeof analyze>) =>
  JSON.stringify({
    type: a.projectType,
    items: a.items.map((i) => `${i.field}|${i.label}|${i.title}|${i.excluded ? "x" : ""}`).sort(),
    vague: a.vague.map((v) => v.term).sort(),
    conflicts: a.conflicts.map((c) => c.message).sort(),
    score: a.score.total,
  });

(async () => {
  let bad = 0;
  for (const c of cases) {
    const local = analyze(c.text, null);
    // /api/analyze is rate limited per IP, so give every request its own address
    const res = await fetch(`${base}/api/analyze`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.1` }, body: JSON.stringify({ text: c.text }) });
    const remote = (await res.json()) as ReturnType<typeof analyze>;
    if (remote.mode !== "rules") { console.log(`${c.id}: server used AI; run the parity check without GEMINI_API_KEY`); bad++; continue; }
    if (sig(local) !== sig(remote)) {
      bad++;
      const a = new Set(JSON.parse(sig(local)).items), b = new Set(JSON.parse(sig(remote)).items);
      console.log(`DIFFERENT ${c.id}: only in source: ${[...a].filter((x) => !b.has(x)).join(" ; ") || "-"}  |  only in production: ${[...b].filter((x) => !a.has(x)).join(" ; ") || "-"}`);
    }
  }
  console.log(bad ? `\n${bad} of ${cases.length} cases differ between source and the production server.` : `\nParity OK: ${cases.length} cases identical in source and production.`);
  process.exit(bad ? 1 : 0);
})();
