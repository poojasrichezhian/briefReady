import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as analyzeRoute } from "@/app/api/analyze/route";
import { POST as replyRoute } from "@/app/api/reply/route";
import { analyze } from "@/lib/engine";
import { resetLimits } from "@/lib/ratelimit";

let n = 0;
const req = (url: string, body: unknown, ip?: string) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip ?? `10.0.0.${++n}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const gemini = (payload: unknown) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }) }) as Response;
const TEXT = "We need a website for our bakery with online payments. Launch by 15th March.";

beforeEach(() => {
  resetLimits();
  vi.unstubAllEnvs();
  vi.stubEnv("GEMINI_API_KEY", "");
});
afterEach(() => vi.restoreAllMocks());

describe("POST /api/analyze", () => {
  it("rejects bad input", async () => {
    expect((await analyzeRoute(req("/api/analyze", "not json"))).status).toBe(400);
    expect((await analyzeRoute(req("/api/analyze", { text: "hi" }))).status).toBe(400);
    expect((await analyzeRoute(req("/api/analyze", { text: "x".repeat(20000) }))).status).toBe(400);
  });

  it("works with no AI key and says it is rules-only", async () => {
    const res = await analyzeRoute(req("/api/analyze", { text: TEXT }));
    const a = await res.json();
    expect(res.status).toBe(200);
    expect(a.mode).toBe("rules");
    expect(a.warnings.join(" ")).toMatch(/Rules-only/);
  });

  it("uses verified AI items and downgrades invented ones", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => gemini({ projectType: "website", items: [
      { field: "design", title: "Style: rustic", label: "confirmed", quote: "rustic wooden look", reason: "x" }, // not in the text
      { field: "deadline", title: "Deadline: 15th March", label: "confirmed", quote: "Launch by 15th March", reason: "x" },
    ] })));
    const a = await (await analyzeRoute(req("/api/analyze", { text: TEXT }))).json();
    expect(a.mode).toBe("ai");
    const invented = a.items.find((i: { title: string }) => i.title === "Style: rustic");
    expect(invented).toMatchObject({ label: "unclear", verified: false, downgraded: true });
    expect(a.items.filter((i: { label: string; verified: boolean }) => i.label === "confirmed" && !i.verified)).toHaveLength(0);
  });

  it.each([
    ["malformed JSON", async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "{not json" }] } }] }) }) as Response],
    ["wrong schema", async () => gemini({ items: "nope" })],
    ["HTTP 500", async () => ({ ok: false, status: 500, json: async () => ({}) }) as Response],
    ["network failure", async () => { throw new Error("offline"); }],
  ])("falls back to rules when the AI returns %s", async (_name, impl) => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(impl));
    const res = await analyzeRoute(req("/api/analyze", { text: TEXT }));
    const a = await res.json();
    expect(res.status).toBe(200);
    expect(a.mode).toBe("rules");
    expect(a.items.some((i: { field: string; label: string }) => i.field === "budget" && i.label === "missing")).toBe(true);
  });

  it("stops calling the AI after the daily allowance", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("AI_DAILY_LIMIT", "1");
    const f = vi.fn(async () => gemini({ items: [] }));
    vi.stubGlobal("fetch", f);
    await analyzeRoute(req("/api/analyze", { text: TEXT }));
    const second = await (await analyzeRoute(req("/api/analyze", { text: TEXT }))).json();
    expect(f).toHaveBeenCalledTimes(1);
    expect(second.warnings.join(" ")).toMatch(/allowance/);
  });

  it("rate limits one IP", async () => {
    let last = 200;
    for (let i = 0; i < 25; i++) last = (await analyzeRoute(req("/api/analyze", { text: TEXT }, "9.9.9.9"))).status;
    expect(last).toBe(429);
    expect((await analyzeRoute(req("/api/analyze", { text: TEXT }, "8.8.8.8"))).status).toBe(200);
  });
});

describe("POST /api/reply", () => {
  const prev = analyze(TEXT, null);

  it("applies a valid reply", async () => {
    const res = await replyRoute(req("/api/reply", { analysis: prev, reply: "Our budget is ₹40,000 and we will send photos." }));
    const r = await res.json();
    expect(res.status).toBe(200);
    expect(r.analysis.version).toBe(2);
    expect(r.changes.some((c: { field: string }) => c.field === "budget")).toBe(true);
  });

  it.each([
    ["a missing analysis", { reply: "hello there" }],
    ["a junk analysis", { analysis: { text: "x", items: [{ nope: 1 }], brief: [], version: 1 }, reply: "hello" }],
    ["an unknown label", { analysis: { ...prev, items: [{ ...prev.items[0], label: "hacked" }] }, reply: "hello" }],
    ["an oversized item list", { analysis: { ...prev, items: Array(400).fill(prev.items[0]) }, reply: "hello" }],
    ["a giant quote", { analysis: { ...prev, items: [{ ...prev.items[0], quote: "a".repeat(100000) }] }, reply: "hello" }],
    ["a blank reply", { analysis: prev, reply: "   " }],
  ])("rejects %s with 400, never a crash", async (_n, body) => {
    expect((await replyRoute(req("/api/reply", body))).status).toBe(400);
  });
});
