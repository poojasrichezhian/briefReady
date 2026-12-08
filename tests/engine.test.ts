import { describe, expect, it } from "vitest";
import { analyze, applyReply } from "@/lib/engine";
import { findQuote, normalise } from "@/lib/text";
import { verifyAiItems } from "@/lib/verifier";
import { EXAMPLES } from "@/lib/examples";

describe("findQuote (the verifier's matcher)", () => {
  const text = "Hi, we need a Modern website — for our bakery, quickly!";
  it("finds exact quotes and returns original offsets", () => {
    const s = findQuote(text, "modern website")!;
    expect(text.slice(s[0], s[1])).toBe("Modern website");
  });
  it("tolerates case, punctuation and curly quotes", () => {
    expect(findQuote("We’ll send photos.", "we'll send photos")).not.toBeNull();
    expect(findQuote(text, "for our bakery quickly")).not.toBeNull();
  });
  it("supports ... gaps in order", () => {
    expect(findQuote(text, "need a ... bakery")).not.toBeNull();
    expect(findQuote(text, "bakery ... need a")).toBeNull();
  });
  it("rejects words that are not there", () => {
    expect(findQuote(text, "5 pages")).toBeNull();
    expect(findQuote(text, "modern websites")).toBeNull(); // no partial-word matches
  });
  it("normalise collapses punctuation", () => {
    expect(normalise("A,  b!").text).toBe("a b");
  });
});

describe("verifyAiItems", () => {
  const text = "Need a website with a blog. Launch by 15th March.";
  it("keeps verified items and downgrades invented ones", () => {
    const items = verifyAiItems(text, {
      items: [
        { field: "features", title: "Blog", label: "confirmed", quote: "with a blog", reason: "" },
        { field: "budget", title: "Budget: ₹50,000", label: "confirmed", quote: "budget is 50000", reason: "" },
      ],
    });
    expect(items[0]).toMatchObject({ label: "confirmed", verified: true });
    expect(items[1]).toMatchObject({ label: "unclear", verified: false, downgraded: true });
  });
});

describe("analyze", () => {
  it("never shows an unverified item as confirmed", () => {
    for (const ex of EXAMPLES) {
      const a = analyze(ex.text, {
        items: [{ field: "budget", title: "Budget: ₹1 lakh", label: "confirmed", quote: "one lakh rupees budget", reason: "" }],
      });
      expect(a.items.filter((i) => i.label === "confirmed" && !i.verified)).toHaveLength(0);
      for (const i of a.items.filter((x) => x.label === "confirmed")) {
        expect(i.span).toBeDefined();
      }
    }
  });

  it("handles the problem statement example", () => {
    const a = analyze("Build a modern website quickly.", null);
    expect(a.projectType).toBe("website");
    const byField = (f: string) => a.items.filter((i) => i.field === f).map((i) => i.label);
    expect(byField("deliverable")).toContain("confirmed");
    expect(byField("design")).toContain("unclear");
    expect(byField("deadline")).toContain("unclear");
    expect(byField("pages")).toContain("missing");
    expect(a.brief.find((b) => b.field === "deadline")!.value).toBe("");
    expect(a.questions[0].priority).toBe("blocking");
  });

  it("detects 'simple' with complex features as a contradiction", () => {
    const a = analyze("I want a simple website with login, online payments and an admin panel.", null);
    expect(a.conflicts.some((c) => /simple/.test(c.message))).toBe(true);
  });

  it("detects two deadlines", () => {
    const a = analyze(EXAMPLES.find((e) => e.id === "app")!.text, null);
    expect(a.conflicts.some((c) => /time frames/.test(c.message))).toBe(true);
  });

  it("understands 'no login needed' as an exclusion", () => {
    const a = analyze("Need an Android app to order groceries. No login needed.", null);
    const login = a.items.find((i) => /login/i.test(i.title));
    expect(login?.excluded).toBe(true);
  });

  it("brief only uses confirmed details", () => {
    const a = analyze(EXAMPLES[1].text, null);
    for (const b of a.brief.filter((x) => x.value)) {
      expect(b.evidence.length).toBeGreaterThan(0);
    }
  });
});

describe("applyReply", () => {
  const ex = EXAMPLES[0];
  it("fills open fields from the reply with quotes", () => {
    const a = analyze(ex.text, null);
    const r = applyReply(a, ex.reply!, null);
    expect(r.analysis.version).toBe(2);
    expect(r.analysis.score.total).toBeGreaterThan(a.score.total);
    const deadline = r.changes.find((c) => c.field === "deadline")!;
    expect(deadline.after).toMatch(/20th January/);
    expect(ex.reply).toContain(deadline.quote);
  });

  it("never overwrites a field the user edited", () => {
    const a = analyze(ex.text, null);
    a.brief = a.brief.map((b) => (b.field === "budget" ? { ...b, value: "₹30,000 (agreed on call)", edited: true } : b));
    const r = applyReply(a, ex.reply!, null);
    const budget = r.analysis.brief.find((b) => b.field === "budget")!;
    expect(budget.value).toBe("₹30,000 (agreed on call)");
    expect(budget.pendingAnswer).toMatch(/25,000/);
  });

  it("moves features the client defers to a later phase", () => {
    const yoga = EXAMPLES[1];
    const r = applyReply(analyze(yoga.text, null), yoga.reply!, null);
    const features = r.analysis.brief.find((b) => b.field === "features")!.value;
    expect(features).toMatch(/Later phase: .*login/i);
  });
});
