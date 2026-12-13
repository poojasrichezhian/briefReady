import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_UPLOAD_BYTES, cleanTranscript, resetTranscribeLimits, resolveMime } from "@/lib/transcribe";
import { POST } from "@/app/api/transcribe/route";

const gemini = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });

function upload(name: string, type: string, bytes = 1000, ip = "1.1.1.1") {
  const fd = new FormData();
  fd.append("file", new File([new Uint8Array(bytes)], name, { type }));
  return new Request("http://localhost/api/transcribe", { method: "POST", body: fd, headers: { "x-real-ip": ip } });
}

describe("resolveMime", () => {
  it("trusts the extension (WhatsApp .opus is ogg)", () => {
    expect(resolveMime("note.opus", "")).toEqual({ kind: "audio", mime: "audio/ogg" });
    expect(resolveMime("SHOT.PNG", "")).toEqual({ kind: "image", mime: "image/png" });
  });
  it("falls back to the reported type", () => {
    expect(resolveMime("voice", "audio/mpeg")).toEqual({ kind: "audio", mime: "audio/mp3" });
    expect(resolveMime("voice", "audio/ogg; codecs=opus")?.mime).toBe("audio/ogg");
  });
  it("rejects other files", () => {
    expect(resolveMime("virus.exe", "application/octet-stream")).toBeNull();
  });
});

describe("cleanTranscript", () => {
  it("strips code fences and trims", () => {
    expect(cleanTranscript("```text\n[0:01] Hello\n```\n")).toBe("[0:01] Hello");
  });
  it("returns empty when nothing was found", () => {
    expect(cleanTranscript("[nothing found]")).toBe("");
  });
});

describe("POST /api/transcribe", () => {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => gemini("[0:03] We need a website for our bakery"));

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    resetTranscribeLimits();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("transcribes a voice note and sends it to the AI as audio", async () => {
    const res = await POST(upload("note.opus", ""));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({ kind: "audio", name: "note.opus" });
    expect(data.text).toContain("website for our bakery");
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.contents[0].parts[1].inlineData.mimeType).toBe("audio/ogg");
  });

  it("rejects unsupported files", async () => {
    expect((await POST(upload("notes.txt", "text/plain"))).status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects files over the size limit", async () => {
    expect((await POST(upload("big.mp3", "audio/mpeg", MAX_UPLOAD_BYTES + 1))).status).toBe(413);
  });

  it("says so when there is no AI key", async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await POST(upload("note.ogg", "audio/ogg"))).status).toBe(503);
  });

  it("reports when nothing could be read", async () => {
    fetchMock.mockImplementationOnce(async () => gemini("[nothing found]"));
    expect((await POST(upload("shot.png", "image/png"))).status).toBe(422);
  });

  it("does not leak details when the AI fails", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("boom", { status: 500 }));
    const res = await POST(upload("note.ogg", "audio/ogg"));
    expect(res.status).toBe(502);
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain("boom");
    expect(text).not.toContain("test-key");
  });

  it("limits uploads per visitor", async () => {
    for (let i = 0; i < 6; i++) expect((await POST(upload("a.ogg", "audio/ogg", 1000, "9.9.9.9"))).status).toBe(200);
    expect((await POST(upload("a.ogg", "audio/ogg", 1000, "9.9.9.9"))).status).toBe(429);
  });
});