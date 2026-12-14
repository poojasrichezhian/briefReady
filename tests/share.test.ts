import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyze } from "@/lib/engine";
import { POST } from "@/app/api/share/route";
import { resetShareLimits } from "@/lib/share";

const store = new Map<string, string>();
let lastTtl = 0;

const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
  const cmd = JSON.parse(String(init?.body)) as (string | number)[];
  const [op, key, value] = cmd;
  if (op === "SET") {
    store.set(String(key), String(value));
    lastTtl = Number(cmd[4]);
    return new Response(JSON.stringify({ result: "OK" }));
  }
  if (op === "GET") return new Response(JSON.stringify({ result: store.get(String(key)) ?? null }));
  if (op === "DEL") return new Response(JSON.stringify({ result: store.delete(String(key)) ? 1 : 0 }));
  return new Response(JSON.stringify({ error: "unknown command" }), { status: 400 });
});

const call = (body: unknown, ip = "2.2.2.2") =>
  POST(new Request("http://localhost/api/share", { method: "POST", body: JSON.stringify(body), headers: { "x-real-ip": ip, "content-type": "application/json" } }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = async (r: Response) => (await r.json()) as any;

const analysis = analyze("We need a website for our bakery quickly. Should look modern.", null);

async function make() {
  const res = await call({ action: "create", analysis, questionIds: analysis.questions.map((q) => q.id), tone: "friendly" });
  const data = await json(res);
  return { res, token: data.token as string, ownerKey: data.ownerKey as string, qids: analysis.questions.map((q) => q.id) };
}

beforeEach(() => {
  process.env.UPSTASH_REDIS_REST_URL = "https://fake.upstash.io";
  process.env.UPSTASH_REDIS_REST_TOKEN = "fake-token";
  store.clear();
  resetShareLimits();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  vi.unstubAllGlobals();
});

describe("client link", () => {
  it("creates a 7-day link and never stores the owner key or the request text", async () => {
    const { res, token, ownerKey } = await make();
    expect(res.status).toBe(200);
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(lastTtl).toBeGreaterThan(6 * 86400);
    expect(lastTtl).toBeLessThanOrEqual(7 * 86400);
    const stored = [...store.values()][0];
    expect(stored).not.toContain(ownerKey);
    expect(stored).not.toContain(analysis.text);
  });

  it("shows the client the brief and questions, but nothing private", async () => {
    const { token } = await make();
    const res = await call({ action: "view", token });
    expect(res.status).toBe(200);
    const data = await json(res);
    expect(data.brief.length).toBeGreaterThan(0);
    expect(data.questions.length).toBeGreaterThan(0);
    expect(JSON.stringify(data)).not.toContain("ownerHash");
  });

  it("keeps only answers to real questions and caps their length", async () => {
    const { token, qids } = await make();
    const res = await call({
      action: "answer",
      token,
      answers: [
        { id: qids[0], text: "x".repeat(1500) },
        { id: "not-a-question", text: "ignored" },
      ],
    });
    const data = await json(res);
    expect(data.answers).toHaveLength(1);
    expect(data.answers[0].text).toHaveLength(1000);
  });

  it("needs answers before approval, then locks the answers", async () => {
    const { token, qids } = await make();
    expect((await call({ action: "approve", token })).status).toBe(409);
    await call({ action: "answer", token, answers: [{ id: qids[0], text: "5 pages" }] });
    const approved = await call({ action: "approve", token });
    expect(approved.status).toBe(200);
    expect((await json(approved)).approvedAt).toBeTruthy();
    expect(lastTtl).toBeGreaterThan(7 * 86400);
    expect((await call({ action: "answer", token, answers: [{ id: qids[0], text: "changed" }] })).status).toBe(409);
    expect((await call({ action: "approve", token })).status).toBe(200); // approving twice is harmless
  });

  it("lets only the owner read the answers, and tracks the status", async () => {
    const { token, ownerKey, qids } = await make();
    const bad = await call({ action: "fetch", token, ownerKey: "wrong-key-wrong-key" });
    expect(bad.status).toBe(403);
    expect((await json(await call({ action: "fetch", token, ownerKey }))).status).toBe("waiting");
    await call({ action: "answer", token, answers: [{ id: qids[0], text: "launch by 20th January" }] });
    const answered = await json(await call({ action: "fetch", token, ownerKey }));
    expect(answered.status).toBe("answered");
    expect(answered.answers[0]).toMatchObject({ text: "launch by 20th January" });
    expect(answered.answers[0].question).toBeTruthy();
    await call({ action: "approve", token });
    expect((await json(await call({ action: "fetch", token, ownerKey }))).status).toBe("approved");
  });

  it("deletes the link when the owner stops sharing", async () => {
    const { token, ownerKey } = await make();
    expect((await call({ action: "revoke", token, ownerKey: "wrong-key-wrong-key" })).status).toBe(403);
    expect((await call({ action: "revoke", token, ownerKey })).status).toBe(200);
    expect((await call({ action: "view", token })).status).toBe(404);
  });

  it("treats an expired link as gone", async () => {
    const { token } = await make();
    const key = [...store.keys()][0];
    const rec = JSON.parse(store.get(key)!);
    rec.expiresAt = new Date(Date.now() - 1000).toISOString();
    store.set(key, JSON.stringify(rec));
    expect((await call({ action: "view", token })).status).toBe(404);
  });

  it("rejects malformed tokens and bad briefs", async () => {
    expect((await call({ action: "view", token: "short" })).status).toBe(400);
    expect((await call({ action: "create", analysis: { nonsense: true }, questionIds: [], tone: "friendly" })).status).toBe(400);
  });

  it("says so when the database is not set up", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    const res = await call({ action: "create", analysis, questionIds: [], tone: "friendly" });
    expect(res.status).toBe(503);
  });

  it("does not leak details when the database fails", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("secret-db-error", { status: 500 }));
    const res = await call({ action: "create", analysis, questionIds: [], tone: "friendly" });
    expect(res.status).toBe(502);
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain("secret-db-error");
    expect(text).not.toContain("fake-token");
  });

  it("limits how many links one visitor can create per minute", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await call({ action: "create", analysis, questionIds: [], tone: "friendly" }, "7.7.7.7")).status).toBe(200);
    }
    expect((await call({ action: "create", analysis, questionIds: [], tone: "friendly" }, "7.7.7.7")).status).toBe(429);
  });
});