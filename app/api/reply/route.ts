import { NextResponse } from "next/server";
import { z } from "zod";
import { applyReply, MAX_CHARS } from "@/lib/engine";
import { tryAI, clientIp } from "@/lib/run";
import { allow } from "@/lib/ratelimit";
import { parseAnalysis } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({
  reply: z.string().min(1).max(MAX_CHARS * 2),
  // The previous analysis comes from the user's own browser, so it is validated in full below.
  analysis: z.unknown(),
});

export async function POST(req: Request) {
  if (!allow(clientIp(req))) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Paste the client’s reply first." }, { status: 400 });
  const prev = parseAnalysis(parsed.data.analysis);
  if (!prev) return NextResponse.json({ error: "That session is out of date. Please analyse the request again." }, { status: 400 });
  const reply = parsed.data.reply.trim();
  if (!reply) return NextResponse.json({ error: "Paste the client’s reply first." }, { status: 400 });
  const { ai, warnings } = await tryAI(reply.slice(0, MAX_CHARS), "reply");
  return NextResponse.json(applyReply(prev, reply, ai, warnings));
}
