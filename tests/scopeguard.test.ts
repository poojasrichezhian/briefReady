import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/engine";
import { changeNote, guardScope } from "@/lib/scopeguard";

const approved = analyze(
  "We need a 5 page website for our bakery. Contact form and online payments. Launch by 20th January. Budget Rs 25000. No login needed.",
  null,
);
const find = (r: ReturnType<typeof guardScope>, re: RegExp) => r.findings.find((f) => re.test(f.title));

describe("scope-creep guard", () => {
  const msg = "Also please add a blog, and a login for customers. Can you make 8 pages? We need it by 5th February.";
  const r = guardScope(approved, msg);

  it("flags new work", () => {
    expect(find(r, /blog/i)?.verdict).toBe("new_work");
    expect(find(r, /8 pages/i)?.verdict).toBe("new_work");
  });
  it("flags something the approved scope ruled out", () => {
    expect(find(r, /login/i)?.verdict).toBe("conflict");
  });
  it("flags a changed deadline", () => {
    expect(find(r, /deadline/i)?.verdict).toBe("conflict");
  });
  it("every finding quotes the client's own words", () => {
    for (const f of r.findings) expect(msg).toContain(f.quote);
  });
  it("writes a note listing what is new", () => {
    const note = changeNote(r, "friendly", "Asha");
    expect(note).toMatch(/Hi Asha/);
    expect(note).toMatch(/blog/i);
  });
  it("says nothing changes when the message is already in scope", () => {
    const ok = guardScope(approved, "Please make sure the contact form sends emails to us.");
    expect(ok.findings.every((f) => f.verdict === "in_scope")).toBe(true);
    expect(changeNote(ok, "formal")).toMatch(/no change is needed/i);
  });
});