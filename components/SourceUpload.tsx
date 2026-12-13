"use client";
import { useRef, useState } from "react";
import { Button } from "./ui";

export interface SourceInfo {
  kind: "audio" | "image";
  name: string;
}

const MAX_BYTES = 3.5 * 1024 * 1024;
const ACCEPT = "audio/*,image/*,.opus,.ogg,.oga,.m4a,.mp3,.wav,.aac,.flac,.png,.jpg,.jpeg,.webp,.heic,.heif";

/** Phone screenshots are big. Shrink them in the browser so the upload stays small and fast. */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export default function SourceUpload({
  onTranscript,
  disabled,
}: {
  onTranscript: (text: string, source: SourceInfo) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function pick(f: File | undefined) {
    if (!f) return;
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const file = await shrinkImage(f);
      if (file.size > MAX_BYTES) throw new Error("That file is too large. The limit is 3.5 MB; try a shorter recording or a smaller image.");
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/transcribe", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 413 ? "That file is too large for the server." : data.error || `Upload failed (${res.status}).`);
      onTranscript(data.text, { kind: data.kind, name: data.name });
      setMsg("Done. The text is in the box above. Read it, fix any mistakes, then click Analyse request.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#ebe7de] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-ink">Or start from a voice note or chat screenshot</h2>
          <p className="mt-1 text-sm text-[#5a6478]">
            The AI writes it out as text in the box above. Read it and fix any mistakes before you analyse. Up to 3.5 MB.
          </p>
        </div>
        <Button kind="secondary" onClick={() => input.current?.click()} disabled={disabled || busy}>
          {busy ? "Reading…" : "Choose file"}
        </Button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          className="hidden"
          aria-label="Upload a voice note or chat screenshot"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      <p className="mt-2 text-xs text-[#8a93a5]">
        The file is sent to the AI provider to be read and is not stored by BriefReady. Don’t upload anything sensitive.
      </p>
      <div aria-live="polite">
        {msg && <p className="mt-3 rounded-xl bg-[#eef8f2] px-3 py-2 text-sm text-[#17704a]">{msg}</p>}
        {err && (
          <p role="alert" className="mt-3 rounded-xl bg-[#fde3de] px-3 py-2 text-sm text-[#a83224]">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}