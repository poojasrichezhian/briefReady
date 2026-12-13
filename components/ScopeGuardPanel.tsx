"use client";
import { useMemo, useState } from "react";
import type { Analysis } from "@/lib/types";
import { changeNote, guardScope, type Verdict } from "@/lib/scopeguard";
import { Button, Segmented } from "./ui";
import { useCopy } from "./panels";

export interface ApprovedScope {
  analysis: Analysis;
  at: string; // ISO date
}

const CHIP: Record<Verdict, { label: string; cls: string }> = {
  in_scope: { label: "In scope", cls: "bg-[#ddf3e8] text-[#17704a]" },
  new_work: { label: "New work", cls: "bg-[#e3ebff] text-[#2e55c7]" },
  conflict: { label: "Conflicts with agreed scope", cls: "bg-[#fde3de] text-[#a83224]" },
  unclear: { label: "Needs detail", cls: "bg-[#fff0cc] text-[#8a5a00]" },
};

export default function ScopeGuardPanel({
  approved,
  current,
  onLock,
  onClear,
}: {
  approved: ApprovedScope | null;
  current: Analysis;
  onLock: () => void;
  onClear: () => void;
}) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<string | null>(null);
  const [tone, setTone] = useState<"formal" | "friendly">("friendly");
  const { copied, copy } = useCopy();
  const result = useMemo(() => (approved && checked ? guardScope(approved.analysis, checked) : null), [approved, checked]);
  const note = result ? changeNote(result, tone) : "";

  if (!approved) {
    return (
      <div className="rounded-2xl border border-[#ebe7de] bg-white p-5">
        <h3 className="font-display text-base font-bold text-ink">Lock the agreed scope first</h3>
        <p className="mt-1 text-sm text-[#5a6478]">
          Once you and the client agree on the brief, lock it. Later messages are then checked against it, so you can see unpaid extra work.
        </p>
        <div className="mt-3">
          <Button kind="primary" onClick={onLock}>Lock current brief (v{current.version}) as the agreed scope</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#eef8f2] px-4 py-3 text-sm text-[#17704a]">
        <span>Agreed scope locked on {new Date(approved.at).toLocaleDateString()} (v{approved.analysis.version})</span>
        <button className="font-semibold hover:underline" onClick={onClear}>Unlock</button>
      </div>

      <div className="rounded-2xl border border-[#ebe7de] bg-white p-4">
        <label htmlFor="newmsg" className="font-display text-base font-bold text-ink">Paste the client’s new message</label>
        <textarea
          id="newmsg"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="e.g. Also add a blog and make it work in Tamil…"
          className="mt-3 w-full resize-y rounded-xl border border-[#e2ded5] bg-[#fbfaf7] px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        <div className="mt-3">
          <Button kind="primary" disabled={text.trim().length < 5} onClick={() => setChecked(text)}>Check against agreed scope</Button>
        </div>
      </div>

      {result && (
        <>
          <ul className="space-y-2">
            {result.findings.length === 0 && (
              <li className="rounded-2xl bg-white p-4 text-sm text-[#5a6478]">Nothing in this message touches the agreed scope.</li>
            )}
            {result.findings.map((f) => (
              <li key={f.id} className="rounded-2xl border border-[#ebe7de] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">{f.title.replace(/^[^:]+:\s*/, "")}</div>
                    <div className="mt-1 text-sm italic text-[#2e55c7]">“{f.quote}”</div>
                    <p className="mt-1 text-sm text-[#5a6478]">{f.reason}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${CHIP[f.verdict].cls}`}>{CHIP[f.verdict].label}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="rounded-2xl bg-ink p-4 text-white">
            <Segmented label="Tone" value={tone} onChange={setTone} options={[{ value: "friendly", label: "Friendly" }, { value: "formal", label: "Formal" }]} />
            <pre className="mt-3 max-h-[320px] overflow-auto whitespace-pre-wrap rounded-xl bg-white/5 p-3 font-sans text-sm leading-6 text-[#e8ecf4]">{note}</pre>
            <div className="mt-3 text-right">
              <Button kind="primary" onClick={() => copy("note", note)}>{copied === "note" ? "Copied!" : "Copy change-request note"}</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}