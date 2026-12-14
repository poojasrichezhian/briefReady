import { NextResponse } from "next/server";
import { z } from "zod";
import { parseAnalysis } from "@/lib/schema";
import type { Analysis } from "@/lib/types";
import { ShareError, allowShare, approveShare, clientView, createShare, ownerView, revokeShare, saveAnswers } from "@/lib/share";

export const runtime = "nodejs";
export const maxDuration = 20;

const token = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
const ownerKey = z.string().min(10).max(80);

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    analysis: z.record(z.string(), z.unknown()),
    questionIds: z.array(z.string().max(80)).max(40),
    tone: z.enum(["formal", "friendly"]),
  }),
  z.object({ action: z.literal("view"), token }),
  z.object({ action: z.literal("answer"), token, answers: z.array(z.object({ id: z.string().max(80), text: z.string().max(2000) })).max(40) }),
  z.object({ action: z.literal("approve"), token }),
  z.object({ action: z.literal("fetch"), token, ownerKey }),
  z.object({ action: z.literal("revoke"), token, ownerKey }),
]);

const headers = { "Cache-Control": "no-store" };
const ok = (data: unknown) => NextResponse.json(data, { headers });
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function POST(req: Request) {
  const text = await req.text().catch(() => "");
  if (text.length > 300_000) return fail("That request is too large.", 413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("That request could not be read.", 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return fail("That request could not be read.", 400);
  const body = parsed.data;

  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const gate = allowShare(ip, body.action);
  if (gate === "rate") return fail("Too many requests. Please wait a minute.", 429);
  if (gate === "daily") return fail("The daily limit for new client links has been reached. Please try again tomorrow.", 429);

  try {
    switch (body.action) {
      case "create": {
        let analysis: Analysis | null = null;
        try {
          analysis = parseAnalysis(body.analysis);
        } catch {
          analysis = null;
        }
        if (!analysis) return fail("That brief could not be read. Analyse the request again and retry.", 400);
        return ok(await createShare(analysis, { questionIds: body.questionIds, tone: body.tone }));
      }
      case "view":
        return ok(await clientView(body.token));
      case "answer":
        return ok(await saveAnswers(body.token, body.answers));
      case "approve":
        return ok(await approveShare(body.token));
      case "fetch":
        return ok(await ownerView(body.token, body.ownerKey));
      case "revoke":
        await revokeShare(body.token, body.ownerKey);
        return ok({ ok: true });
    }
  } catch (e) {
    if (e instanceof ShareError) return fail(e.message, e.status);
    return fail("Something went wrong. Please try again.", 500);
  }
}