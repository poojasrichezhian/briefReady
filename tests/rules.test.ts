import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/engine";
import { parseMoney } from "@/lib/text";

const feats = (t: string) => analyze(t, null).items.filter((i) => i.field === "features" && !i.excluded).map((i) => i.title);
const budget = (t: string) => analyze(t, null).items.filter((i) => i.field === "budget" && i.label === "confirmed").map((i) => i.title);

describe("parseMoney", () => {
  it.each([
    ["₹1.5 lakh", [150000, 150000]],
    ["Rs 25,000", [25000, 25000]],
    ["30k", [30000, 30000]],
    ["2 lakhs", [200000, 200000]],
    ["20k-30k", [20000, 30000]],
    ["20-30k", [20000, 30000]],
    ["₹20,000 to ₹30,000", [20000, 30000]],
  ])("reads %s", (input, want) => expect(parseMoney(input)).toEqual(want));
  it("returns null when there is no amount", () => expect(parseMoney("tight")).toBeNull());
});

describe("budget detection (the ₹1.5 lakh bug)", () => {
  it("keeps decimals and units", () => {
    expect(budget("Need a website. Budget ₹1.5 lakh.")).toEqual(["Budget: ₹1.5 lakh"]);
    expect(budget("Need a website. Budget is 1.5 lakh")).toEqual(["Budget: 1.5 lakh"]);
  });
  it("reads a bare 25k and 2 lakh", () => {
    expect(budget("Website for a school, 25k.")).toEqual(["Budget: 25k"]);
    expect(budget("Need an app, around 2 lakh.")).toEqual(["Budget: 2 lakh"]);
  });
  it("does not read follower counts as money", () => {
    expect(budget("I have 10k followers and need a logo.")).toEqual([]);
  });
  it("treats a range as one budget", () => {
    const a = analyze("Need a website, budget 20k-30k, by 5 May.", null);
    expect(a.items.filter((i) => i.field === "budget" && i.label === "confirmed")).toHaveLength(1);
    expect(a.conflicts.some((c) => /budgets/.test(c.message))).toBe(false);
  });
});

describe("conflicting budgets", () => {
  it("flags two different amounts", () => {
    const a = analyze("Need a website. Budget 30k and also 50k.", null);
    expect(a.conflicts.some((c) => /Two different budgets/.test(c.message))).toBe(true);
  });
  it("does not flag the same amount written two ways", () => {
    const a = analyze("Need a website. Budget ₹30,000, so 30k total.", null);
    expect(a.conflicts.some((c) => /budgets/.test(c.message))).toBe(false);
  });
});

describe("words that look like features but are not", () => {
  it("'map out the plan' is not a map feature", () => expect(feats("We need to map out the plan. Build a website.")).not.toContain("Map / location"));
  it("'chat with you' is not a chat feature", () => expect(feats("Need a website, will chat with you tomorrow.")).not.toContain("Chat"));
  it("'site search is slow' is not a request to build search", () => expect(feats("Our site search is slow. Redesign the website.")).not.toContain("Search"));
  it("payment terms are not a payment feature", () => {
    expect(feats("Website for my shop. Payment terms: 50% advance.")).not.toContain("Online payments");
    expect(feats("Payment: 50% upfront, rest on delivery. Need a logo.")).not.toContain("Online payments");
  });
  it("Tamil Nadu is a place, not a language feature", () => expect(feats("Website for a clinic in Tamil Nadu.")).not.toContain("Language support"));
  it("an existing site is not a new deliverable", () => {
    const d = analyze("Our site is slow. Need a new logo.", null).items.filter((i) => i.field === "deliverable").map((i) => i.title);
    expect(d).not.toContain("Deliverable: site");
  });
});

describe("real features are still found", () => {
  it("finds explicit ones", () => {
    expect(feats("Need a website with Google Maps, live chat, a search bar and Razorpay payments.")).toEqual(
      expect.arrayContaining(["Map / location", "Chat", "Search", "Online payments"]),
    );
    expect(feats("Website in Tamil and English")).toContain("Language support");
    expect(feats("Show a map on the contact page")).toContain("Map / location");
  });
});

describe("regressions found by the evaluation", () => {
  const a = (t: string) => analyze(t, null);
  const deadlines = (t: string) => a(t).items.filter((i) => i.field === "deadline");

  it("'maybe 6 pages' is not a date (month names must be whole words)", () => {
    const r = a("I was thinking maybe 6 pages for a website.");
    expect(r.items.some((i) => i.field === "deadline" && i.label !== "missing")).toBe(false);
    expect(r.items.find((i) => i.field === "pages")?.title).toMatch(/6 pages/i);
    expect(deadlines("Need a marketing 3 page website, grammar 5 times")).toEqual([expect.objectContaining({ label: "missing" })]);
  });

  it("a named landing page is not '0 pages' and causes no page-count conflict", () => {
    const r = a("Need a landing page for my webinar. 1 page only.");
    expect(r.conflicts.some((c) => /page counts/.test(c.message))).toBe(false);
  });

  it("a hedged date is unclear, not confirmed", () => {
    const d = deadlines("Need a website, maybe by end of next month?").find((i) => i.label !== "missing")!;
    expect(d.label).toBe("unclear");
    expect(deadlines("Need a website by 15th March.").find((i) => i.label !== "missing")!.label).toBe("confirmed");
  });

  it("reads 'next Tuesday' and 'by end of April'", () => {
    expect(deadlines("Need a presentation next Tuesday.").some((i) => i.label === "confirmed")).toBe(true);
    expect(deadlines("Launch by end of April, website.").some((i) => i.label === "confirmed")).toBe(true);
    const r = a("Website, deadline 10 March. Also launch by end of April.");
    expect(r.conflicts.some((c) => /time frames/.test(c.message))).toBe(true);
  });

  it("a registration form is a form, not a login system", () => {
    const f = feats("Landing page with a registration form and countdown.");
    expect(f).not.toContain("User login / accounts");
    expect(f).toContain("Registration / sign-up form");
    expect(feats("Users need to sign in and register an account")).toContain("User login / accounts");
  });

  it("turns the client's own 'users can ...' words into a feature, without double counting named ones", () => {
    expect(feats("Users should be able to log workouts and see a chart.")).toContain("Users can: log workouts and see a chart");
    expect(feats("Let students enquire about courses.")).toContain("Users can: enquire about courses");
    const f = feats("Customers can pay online with Razorpay.");
    expect(f).toContain("Online payments");
    expect(f.some((x) => x.startsWith("Users can"))).toBe(false);
  });

  it("reads colours written without a connector, and 'X is ready' content", () => {
    expect(a("Logo please. Colour red and gold.").items.some((i) => i.field === "design" && i.label === "confirmed")).toBe(true);
    expect(a("Need a website. Logo and photos are ready with us.").items.some((i) => i.field === "content" && i.label === "confirmed")).toBe(true);
    expect(a("We have the script ready and will send screen recordings. Need a video.").items.some((i) => i.field === "content" && i.label === "confirmed")).toBe(true);
  });

  it("flags a 10-day timeline for a large scope", () => {
    const r = a("App with payments, order tracking, live chat and an admin panel. Ready in 10 days.");
    expect(r.conflicts.some((c) => /short time frame/i.test(c.message))).toBe(true);
  });

  it("warns that rules-only mode cannot read a non-Latin message", () => {
    const r = a("मुझे एक वेबसाइट चाहिए, 5 पेज की, बजट 20000, 15 मार्च तक");
    expect(r.warnings.join(" ")).toMatch(/not in English/);
    expect(a("Need a website, 5 pages.").warnings.join(" ")).not.toMatch(/not in English/);
  });

  it("flags vague wording that used to slip through", () => {
    const v = (t: string) => a(t).vague.map((x) => x.term.toLowerCase());
    expect(v("Quick turnaround and low cost please.")).toEqual(expect.arrayContaining(["quick turnaround", "low cost"]));
    expect(v("Should look energetic.")).toContain("energetic");
  });
});
