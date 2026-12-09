import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/engine";
import { EXAMPLES } from "@/lib/examples";
import { parseAnalysis } from "@/lib/schema";
import { allow, resetLimits } from "@/lib/ratelimit";
import { clientIp } from "@/lib/run";

describe("parseAnalysis", () => {
  it("accepts every analysis the engine itself produces", () => {
    for (const ex of EXAMPLES) expect(parseAnalysis(analyze(ex.text, null))).not.toBeNull();
    expect(parseAnalysis(JSON.parse(JSON.stringify(analyze("Build a modern website quickly.", null))))).not.toBeNull();
  });
  it("rejects junk, old formats and null", () => {
    expect(parseAnalysis(null)).toBeNull();
    expect(parseAnalysis("x")).toBeNull();
    expect(parseAnalysis({ text: "a", items: [], brief: [], version: 1 })).toBeNull();
  });
  it("strips unknown keys", () => {
    const a = { ...analyze("Need a logo for my cafe, Rs 3000.", null), evil: "x" };
    expect(parseAnalysis(a)).not.toHaveProperty("evil");
  });
});

describe("rate limiter", () => {
  it("allows up to the limit inside the window, then recovers", () => {
    resetLimits();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) expect(allow("a", 5, 1000, t0 + i)).toBe(true);
    expect(allow("a", 5, 1000, t0 + 10)).toBe(false);
    expect(allow("b", 5, 1000, t0 + 10)).toBe(true);
    expect(allow("a", 5, 1000, t0 + 2000)).toBe(true);
  });
});

describe("clientIp", () => {
  const h = (headers: Record<string, string>) => new Request("http://x", { headers });
  it("prefers the platform header and ignores a spoofed first X-Forwarded-For entry", () => {
    expect(clientIp(h({ "x-vercel-forwarded-for": "1.1.1.1", "x-forwarded-for": "6.6.6.6, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 2.2.2.2" }))).toBe("2.2.2.2");
    expect(clientIp(h({}))).toBe("local");
  });
});
