import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES, allowTranscribe, cleanTranscript, resolveMime, transcribeWithGemini } from "@/lib/transcribe";

export const runtime = "nodejs";
export const maxDuration = 30;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return fail("Reading voice notes and screenshots needs the AI, which is not switched on here. You can still paste the text.", 503);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Could not read the upload.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Choose a voice note or screenshot first.", 400);
  if (file.size === 0) return fail("That file is empty.", 400);
  if (file.size > MAX_UPLOAD_BYTES) return fail(`That file is too large. The limit is ${(MAX_UPLOAD_BYTES / 1048576).toFixed(1)} MB.`, 413);
  const kind = resolveMime(file.name, file.type);
  if (!kind) {
    return fail("Unsupported file type. Use a voice note (ogg, opus, mp3, m4a, wav, aac, flac) or a screenshot (png, jpg, webp).", 415);
  }

  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const gate = allowTranscribe(ip);
  if (gate === "rate") return fail("Too many uploads. Please wait a minute.", 429);
  if (gate === "daily") return fail("The daily upload limit has been reached. Please paste the text instead.", 429);

  try {
    const raw = await transcribeWithGemini(Buffer.from(await file.arrayBuffer()), kind, key);
    const text = cleanTranscript(raw);
    if (!text) {
      return fail(kind.kind === "audio" ? "No speech was found in that recording." : "No readable text was found in that image.", 422);
    }
    return NextResponse.json({ text, kind: kind.kind, name: file.name.slice(0, 80) });
  } catch (e) {
    const slow = e instanceof Error && e.name === "AbortError";
    return fail(
      slow
        ? "The AI took too long to read that file. Try a shorter recording or a smaller image."
        : "The AI could not read that file right now. Please try again, or paste the text.",
      502,
    );
  }
}