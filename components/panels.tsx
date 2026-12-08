"use client";
import { useMemo, useState } from "react";
import type { Analysis, BriefField, Change, Item, Label } from "@/lib/types";
import { briefToMarkdown, questionsText, type Tone } from "@/lib/export";
import { Button, LabelChip, PriorityChip, Segmented, SourceTag } from "./ui";

/* ---------- small helpers ---------- */

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
  };
  return { copied, copy };
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Review ---------- */

const GROUPS: { label: Label; title: string; hint: string }[] = [
  { label: "confirmed", title: "Confirmed", hint: "The client actually said this. Click a quote to see it in the text." },
  { label: "unclear", title: "Unclear", hint: "Mentioned, but too vague to build from." },
  { label: "missing", title: "Missing", hint: "Decisions this kind of project needs that the request doesn’t settle." },
];

export function ReviewPanel({
  analysis,
  selected,
  onSelect,
}: {
  analysis: Analysis;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-6">
      {analysis.conflicts.length > 0 && (
        <section>
          <h3 className="mb-2 font-display text-base font-bold text-ink">Contradictions to resolve</h3>
          <div className="space-y-2">
            {analysis.conflicts.map((c) => (
              <button
                key={c.id}
                id={`card-${c.id}`}
                onClick={() => onSelect(c.id)}
                className={`block w-full rounded-2xl border-l-4 border-[#d9411e] bg-[#fff3ee] p-4 text-left transition ${selected === c.id ? "ring-2 ring-brand" : "hover:bg-[#ffece4]"}`}
              >
                <div className="flex items-start gap-2">
                  <span aria-hidden className="mt-0.5 text-[#d9411e]">⚠</span>
                  <div>
                    <div className="text-sm font-semibold text-ink">{c.message}</div>
                    <div className="mt-1 text-xs text-[#6b5a52]">Becomes a blocking question for the client.</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {GROUPS.map((g) => {
        const items = analysis.items.filter((i) => i.label === g.label);
        if (!items.length) return null;
        return (
          <section key={g.label}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h3 className="font-display text-base font-bold text-ink">
                {g.title} <span className="text-[#8a93a5]">({items.length})</span>
              </h3>
              <p className="hidden text-xs text-[#7a8396] sm:block">{g.hint}</p>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <ItemCard key={it.id} item={it} selected={selected === it.id} onSelect={onSelect} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ItemCard({ item, selected, onSelect }: { item: Item; selected: boolean; onSelect: (id: string) => void }) {
  const clickable = !!item.span;
  return (
    <div
      id={`card-${item.id}`}
      className={`rounded-2xl border bg-white p-4 transition ${selected ? "border-brand ring-2 ring-brand/40" : "border-[#ebe7de]"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-ink">{item.title}</div>
          {item.quote && (
            <button
              disabled={!clickable}
              onClick={() => clickable && onSelect(item.id)}
              className={`mt-1 block max-w-full text-left text-sm italic ${clickable ? "text-[#2e55c7] hover:underline" : "text-[#8a93a5] line-through decoration-[#d9a089]"}`}
              title={clickable ? "Show in the original text" : "These words are not in the text"}
            >
              “{item.quote}”
            </button>
          )}
          <p className="mt-1.5 text-sm text-[#5a6478]">{item.reason}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <SourceTag item={item} />
          </div>
        </div>
        <LabelChip label={item.label} />
      </div>
    </div>
  );
}

/* ---------- Brief ---------- */

export function BriefPanel({
  analysis,
  onChange,
}: {
  analysis: Analysis;
  onChange: (brief: BriefField[]) => void;
}) {
  const { copied, copy } = useCopy();
  const brief = analysis.brief;
  const md = useMemo(() => briefToMarkdown(analysis, brief), [analysis, brief]);
  const tbc = brief.filter((b) => !b.value.trim()).length;

  const set = (i: number, patch: Partial<BriefField>) => {
    const next = brief.map((b, j) => (j === i ? { ...b, ...patch } : b));
    onChange(next);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5a6478]">
          Built only from confirmed details. {tbc > 0 ? `${tbc} field${tbc > 1 ? "s are" : " is"} still To be confirmed.` : "Every field is filled."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => copy("brief", md)}>{copied === "brief" ? "Copied!" : "Copy brief"}</Button>
          <Button onClick={() => download(`brief-v${analysis.version}.md`, md)}>Download .md</Button>
          <Button onClick={() => window.print()}>Print / PDF</Button>
        </div>
      </div>
      <div className="divide-y divide-[#ebe7de] rounded-2xl border border-[#ebe7de] bg-white">
        {brief.map((b, i) => (
          <div key={b.field} className="grid gap-2 p-4 sm:grid-cols-[180px_1fr] sm:gap-4">
            <div className="pt-2">
              <label htmlFor={`bf-${b.field}`} className="text-sm font-semibold text-ink">
                {b.label}
              </label>
              <div className="mt-1 flex flex-wrap gap-1">
                {b.edited && <span className="rounded-md bg-[#e3ebff] px-1.5 py-0.5 text-[11px] font-medium text-[#2e55c7]">Edited by you</span>}
                {!b.edited && b.status === "confirmed" && b.value && (
                  <span className="rounded-md bg-[#eef8f2] px-1.5 py-0.5 text-[11px] font-medium text-[#17704a]">From client’s words</span>
                )}
              </div>
            </div>
            <div>
              <textarea
                id={`bf-${b.field}`}
                rows={Math.min(4, Math.max(1, Math.ceil((b.value.length || 1) / 60)))}
                value={b.value}
                placeholder="To be confirmed"
                onChange={(e) => set(i, { value: e.target.value, edited: true })}
                className={`w-full resize-y rounded-xl border px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 ${b.value ? "border-[#e2ded5] bg-white text-ink" : "border-dashed border-[#e0b9a9] bg-[#fff8f4] placeholder:font-semibold placeholder:text-[#c0633f]"}`}
              />
              {b.pendingAnswer && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-[#fff6dd] px-3 py-2 text-sm">
                  <span className="text-[#6b5520]">
                    Client answered: <b>{b.pendingAnswer}</b>
                  </span>
                  <button className="font-semibold text-[#2e55c7] hover:underline" onClick={() => set(i, { value: b.pendingAnswer ?? "", pendingAnswer: undefined, edited: false })}>
                    Use this
                  </button>
                  <button className="text-[#7a8396] hover:underline" onClick={() => set(i, { pendingAnswer: undefined })}>
                    Keep mine
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Questions ---------- */

export function QuestionsPanel({ analysis }: { analysis: Analysis }) {
  const [tone, setTone] = useState<Tone>("friendly");
  const [style, setStyle] = useState<"whatsapp" | "email">("whatsapp");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const { copied, copy } = useCopy();
  const qs = analysis.questions;
  const chosen = qs.filter((q) => !off.has(q.id));
  const msg = questionsText(chosen, tone, style, name.trim());

  if (!qs.length)
    return (
      <div className="rounded-2xl bg-white p-8 text-center">
        <div className="font-display text-lg font-bold text-ink">Nothing left to ask</div>
        <p className="mt-1 text-sm text-[#5a6478]">Every decision this project needs is settled in the client’s own words.</p>
      </div>
    );

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <div>
        <p className="mb-3 text-sm text-[#5a6478]">Ranked: blocking questions first. Untick any you don’t want to send.</p>
        <ol className="space-y-2">
          {qs.map((q, i) => (
            <li key={q.id} className="rounded-2xl border border-[#ebe7de] bg-white p-3.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#ff6b3d]"
                  checked={!off.has(q.id)}
                  onChange={() => {
                    const n = new Set(off);
                    if (n.has(q.id)) n.delete(q.id);
                    else n.add(q.id);
                    setOff(n);
                  }}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#8a93a5]">Q{i + 1}</span>
                    <PriorityChip p={q.priority} />
                  </div>
                  <div className="mt-1 text-sm font-medium text-ink">{q.text[tone]}</div>
                  <div className="mt-1 text-xs text-[#7a8396]">Why: {q.because}</div>
                </div>
              </label>
            </li>
          ))}
        </ol>
      </div>
      <div className="lg:sticky lg:top-4 lg:self-start">
        <div className="rounded-2xl bg-ink p-4 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Message format" value={style} onChange={setStyle} options={[{ value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "Email" }]} />
            <Segmented label="Tone" value={tone} onChange={setTone} options={[{ value: "friendly", label: "Friendly" }, { value: "formal", label: "Formal" }]} />
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Client’s name (optional)"
            aria-label="Client’s name"
            className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/30"
          />
          <pre className="scrollbar-thin mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-xl bg-white/5 p-3 font-sans text-sm leading-6 text-[#e8ecf4]">{msg}</pre>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-white/50">{chosen.length} question{chosen.length === 1 ? "" : "s"}</span>
            <Button kind="primary" onClick={() => copy("msg", msg)} disabled={!chosen.length}>
              {copied === "msg" ? "Copied!" : "Copy message"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Client reply ---------- */

export function ReplyPanel({
  analysis,
  history,
  busy,
  sample,
  onSubmit,
}: {
  analysis: Analysis;
  history: { version: number; changes: Change[]; reply: string }[];
  busy: boolean;
  sample?: string;
  onSubmit: (reply: string) => void;
}) {
  const [reply, setReply] = useState("");
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#ebe7de] bg-white p-4">
        <label htmlFor="reply" className="font-display text-base font-bold text-ink">
          Paste the client’s answers
        </label>
        <p className="mt-1 text-sm text-[#5a6478]">
          Open fields are filled only from the reply’s exact words. Fields you edited by hand are never overwritten; you’ll be asked first.
        </p>
        <textarea
          id="reply"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={5}
          placeholder="e.g. We need 5 pages. Launch by 20th January. Budget ₹25,000…"
          className="mt-3 w-full resize-y rounded-xl border border-[#e2ded5] bg-[#fbfaf7] px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button kind="primary" disabled={busy || reply.trim().length < 3} onClick={() => onSubmit(reply)}>
            {busy ? "Updating…" : `Update brief to v${analysis.version + 1}`}
          </Button>
          {sample && (
            <Button kind="ghost" onClick={() => setReply(sample)}>
              Use sample reply
            </Button>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-4">
          {[...history].reverse().map((h) => (
            <section key={h.version} className="rounded-2xl border border-[#ebe7de] bg-white p-4">
              <h3 className="font-display text-base font-bold text-ink">
                v{h.version - 1} → v{h.version}: {h.changes.length} change{h.changes.length === 1 ? "" : "s"}
              </h3>
              {h.changes.length === 0 && <p className="mt-1 text-sm text-[#5a6478]">The reply didn’t settle any open field.</p>}
              <ul className="mt-3 space-y-2">
                {h.changes.map((c, i) => (
                  <li key={i} className="rounded-xl bg-[#fbfaf7] p-3 text-sm">
                    <div className="font-semibold text-ink">{c.label}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={c.before ? "text-[#a83224] line-through" : "font-medium text-[#c0633f]"}>{c.before || "To be confirmed"}</span>
                      <span aria-hidden>→</span>
                      <span className="font-medium text-[#17704a]">{c.after || "To be confirmed"}</span>
                      {c.kept && <span className="rounded-md bg-[#e3ebff] px-1.5 py-0.5 text-[11px] font-medium text-[#2e55c7]">Your edit kept; see Brief</span>}
                    </div>
                    {c.quote && <div className="mt-1 text-xs italic text-[#5a6478]">Client wrote: “{c.quote}”</div>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
