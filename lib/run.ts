// Server helpers shared by the API routes: call the AI if available,
// and fall back to rules-only on any failure.
import type { AiExtraction } from "./types";
import { aiAvailable, extractWithAI } from "./llm";
import { aiBudgetLeft } from "./ratelimit";

export async function tryAI(text: string, kind: "request" | "reply"): Promise<{ ai: AiExtraction | null; warnings: string[] }> {
  if (!aiAvailable()) {
    return { ai: null, warnings: ["Rules-only mode: no AI key is set. Results come from BriefReady’s built-in rules."] };
  }
  if (!aiBudgetLeft()) {
    return { ai: null, warnings: ["Rules-only mode: today’s free AI allowance is used up, so results come from BriefReady’s built-in rules."] };
  }
  try {
    return { ai: await extractWithAI(text, kind), warnings: [] };
  } catch (e) {
    const why = e instanceof Error && e.name === "AbortError" ? "the AI took too long" : "the AI service was unavailable";
    return { ai: null, warnings: [`Rules-only mode: ${why}, so results come from BriefReady’s built-in rules.`] };
  }
}

export function clientIp(req: Request): string {
  const h = req.headers;
  const platform = h.get("x-vercel-forwarded-for") || h.get("x-real-ip");
  if (platform) return platform.trim();
  // The first X-Forwarded-For entry is whatever the client claims; the last one was added by the nearest proxy.
  const hops = h.get("x-forwarded-for")?.split(",").map((x) => x.trim()).filter(Boolean);
  return hops?.[hops.length - 1] || "local";
}
