import { NextResponse } from "next/server";
import { z } from "zod";
import { analyze, MAX_CHARS } from "@/lib/engine";
import { tryAI, clientIp } from "@/lib/run";
import { allow } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({ text: z.string().min(1).max(MAX_CHARS * 2) });

export async function POST(req: Request) {
  if (!allow(clientIp(req))) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please paste a request to analyse." }, { status: 400 });
  const text = parsed.data.text.trim();
  if (text.length < 10) return NextResponse.json({ error: "That’s too short to analyse. Paste the full message." }, { status: 400 });
  const { ai, warnings } = await tryAI(text.slice(0, MAX_CHARS), "request");
  return NextResponse.json(analyze(text, ai, warnings));
}
