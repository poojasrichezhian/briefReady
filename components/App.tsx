"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Analysis, Change, ReplyResult } from "@/lib/types";
import { analyze, applyReply, MAX_CHARS } from "@/lib/engine";
import { EXAMPLES } from "@/lib/examples";
import { parseAnalysis } from "@/lib/schema";
import { parseShareState, type ShareState } from "@/lib/shareApi";
import HighlightedText, { type Mark } from "./HighlightedText";
import { BriefPanel, QuestionsPanel, ReplyPanel, ReviewPanel } from "./panels";
import { Button, ScoreBars, ScoreRing } from "./ui";
import ScopeGuardPanel, { type ApprovedScope } from "./ScopeGuardPanel";
import SourceUpload, { type SourceInfo } from "./SourceUpload";
import ClientLinkPanel from "./ClientLinkPanel";

type Tab = "review" | "brief" | "questions" | "link" | "reply" | "guard";
interface HistoryEntry {
  version: number;
  changes: Change[];
  reply: string;
}
interface Saved {
  text: string;
  analysis: Analysis | null;
  history: HistoryEntry[];
  exampleId: string | null;
  approved?: ApprovedScope | null;
  source?: SourceInfo | null;
  share?: ShareState | null;
}

const STORE = "briefready:v1";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data as T;
}

function sourceLabel(s: SourceInfo): string {
  return `${s.kind === "audio" ? "Voice note transcript" : "Screenshot text"} · ${s.name}`;
}

export default function App() {
  const [text, setText] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [exampleId, setExampleId] = useState<string | null>(null);
  const [approved, setApproved] = useState<ApprovedScope | null>(null);
  const [source, setSource] = useState<SourceInfo | null>(null);
  const [share, setShare] = useState<ShareState | null>(null);
  const [tab, setTab] = useState<Tab>("review");
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  // restore the last session from this browser only
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        setText(typeof s.text === "string" ? s.text.slice(0, MAX_CHARS) : "");
        // Saved data from an older version, or edited by hand, must never crash the page.
        setAnalysis(s.analysis ? parseAnalysis(s.analysis) : null);
        setHistory(s.history || []);
        setExampleId(s.exampleId);
        const savedScope = s.approved?.analysis ? parseAnalysis(s.approved.analysis) : null;
        const at = s.approved?.at;
        setApproved(savedScope && typeof at === "string" ? { analysis: savedScope, at } : null);
        const src = s.source;
        setSource(
          src && (src.kind === "audio" || src.kind === "image") && typeof src.name === "string"
            ? { kind: src.kind, name: src.name.slice(0, 80) }
            : null,
        );
        setShare(parseShareState(s.share));
      }
    } catch {
      /* storage unavailable: start fresh */
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      const s: Saved = { text, analysis, history, exampleId, approved, source, share };
      localStorage.setItem(STORE, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }, [text, analysis, history, exampleId, approved, source, share]);

  const run = useCallback(async (input: string) => {
    setBusy(true);
    setError(null);
    setSelected(null);
    setApproved(null);
    setShare(null);
    try {
      let a: Analysis;
      try {
        a = await post<Analysis>("/api/analyze", { text: input });
      } catch (e) {
        if ((e as { status?: number }).status === 400 || (e as { status?: number }).status === 429) throw e;
        // Server unreachable: run the same rules engine in the browser so the user is never stuck.
        a = analyze(input, null, ["Offline mode: the server couldn’t be reached, so results come from the built-in rules in your browser."]);
      }
      setAnalysis(a);
      setHistory([]);
      setTab("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }, []);

  const sendReply = useCallback(
    async (reply: string): Promise<boolean> => {
      if (!analysis) return false;
      setBusy(true);
      setError(null);
      try {
        let r: ReplyResult;
        try {
          r = await post<ReplyResult>("/api/reply", { analysis, reply });
        } catch (e) {
          if ((e as { status?: number }).status === 400 || (e as { status?: number }).status === 429) throw e;
          r = applyReply(analysis, reply, null, ["Offline mode: the reply was processed by the built-in rules in your browser."]);
        }
        setAnalysis(r.analysis);
        setHistory((h) => [...h, { version: r.analysis.version, changes: r.changes, reply: r.reply }]);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [analysis],
  );

  const reset = () => {
    setAnalysis(null);
    setHistory([]);
    setSelected(null);
    setApproved(null);
    setShare(null);
    setSource(null);
    setError(null);
    setExampleId(null);
    setText("");
  };

  const select = useCallback((id: string, from: "text" | "card") => {
    setSelected(id);
    if (from === "text") {
      setTab("review");
      requestAnimationFrame(() => document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    } else {
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-mark~="${id}"]`);
        if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.remove("mk-flash");
        void el.offsetWidth;
        el.classList.add("mk-flash");
      });
    }
  }, []);

  const lastReply = history.length ? history[history.length - 1] : null;

  const requestMarks: Mark[] = useMemo(() => {
    if (!analysis) return [];
    const marks: Mark[] = [];
    for (const i of analysis.items) {
      if (!i.span || i.spanIn === "reply" || i.label === "missing") continue;
      const vague = i.id.startsWith("u-");
      marks.push({ id: i.id, span: i.span, kind: vague ? "vague" : i.label === "confirmed" ? "confirmed" : "unclear", label: `${i.label === "confirmed" ? "Confirmed" : "Unclear"}: ${i.title}` });
    }
    for (const v of analysis.vague) {
      if (!marks.some((m) => m.span[0] === v.span[0] && m.span[1] === v.span[1])) marks.push({ id: v.id, span: v.span, kind: "vague", label: `Vague: ${v.term}` });
    }
    for (const c of analysis.conflicts) for (const s of c.spans) marks.push({ id: c.id, span: s, kind: "conflict", label: `Contradiction: ${c.message}` });
    return marks;
  }, [analysis]);

  const replyMarks: Mark[] = useMemo(() => {
    if (!analysis || !lastReply) return [];
    return analysis.items
      .filter((i) => i.span && i.spanIn === "reply" && i.round === lastReply.version)
      .map((i) => ({ id: i.id, span: i.span!, kind: i.label === "confirmed" ? "confirmed" : "unclear", label: i.title }));
  }, [analysis, lastReply]);

  const example = EXAMPLES.find((e) => e.id === exampleId);
  const counts = analysis
    ? {
        confirmed: analysis.items.filter((i) => i.label === "confirmed").length,
        unclear: analysis.items.filter((i) => i.label === "unclear").length,
        missing: analysis.items.filter((i) => i.label === "missing").length,
      }
    : null;

  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-[#e7e2d8] bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <button onClick={reset} className="flex items-center gap-2.5" aria-label="BriefReady home">
            <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden>
              <rect width="64" height="64" rx="14" fill="#0F1A2E" />
              <path d="M18 33l9 9 19-20" fill="none" stroke="#FF6B3D" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-ink">BriefReady</span>
            <span className="hidden rounded-full bg-[#ebe7de] px-2 py-0.5 text-[11px] font-semibold text-[#5a6478] sm:inline">zero-guess briefs</span>
          </button>
          {analysis && (
            <Button onClick={reset} kind="secondary">
              + New request
            </Button>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="no-print mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="rounded-xl bg-[#fde3de] px-4 py-3 text-sm font-medium text-[#a83224]">{error}</div>
        </div>
      )}

      {!analysis ? (
        <Intro
          text={text}
          setText={(t) => {
            setText(t);
            setExampleId(null);
            if (!t.trim()) setSource(null);
          }}
          busy={busy}
          onRun={() => run(text)}
          onExample={(id) => {
            const ex = EXAMPLES.find((e) => e.id === id)!;
            setText(ex.text);
            setExampleId(id);
            setSource(null);
            run(ex.text);
          }}
          onTranscript={(t, s) => {
            setText(t.slice(0, MAX_CHARS));
            setExampleId(null);
            setSource(s);
          }}
        />
      ) : (
        <main className="no-print mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
          {/* summary */}
          <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#ebe7de]">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
              <ScoreRing score={analysis.score} />
              <div className="flex-1">
                <ScoreBars score={analysis.score} />
              </div>
              <div className="flex flex-wrap gap-2 lg:w-64 lg:justify-end">
                <Pill>{analysis.projectType}</Pill>
                <Pill>v{analysis.version}</Pill>
                <Pill tone={analysis.mode === "ai" ? "ok" : "warn"}>{analysis.mode === "ai" ? "AI + verified quotes" : "Rules only"}</Pill>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#f0ede6] pt-3 text-sm text-[#5a6478]">
              <span>
                <b className="text-[#17704a]">{counts!.confirmed}</b> confirmed
              </span>
              <span>
                <b className="text-[#8a5a00]">{counts!.unclear}</b> unclear
              </span>
              <span>
                <b className="text-[#a83224]">{counts!.missing}</b> missing
              </span>
              <span>
                <b className="text-[#d9411e]">{analysis.conflicts.length}</b> contradiction{analysis.conflicts.length === 1 ? "" : "s"}
              </span>
              <span>
                <b className="text-ink">{analysis.questions.length}</b> question{analysis.questions.length === 1 ? "" : "s"} for the client
              </span>
            </div>
            {analysis.warnings.map((w, i) => (
              <div key={i} className="mt-3 rounded-xl bg-[#fff6dd] px-3 py-2 text-sm text-[#6b5520]">
                {w}
              </div>
            ))}
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* original text */}
            <aside className="lg:sticky lg:top-4 lg:self-start">
              <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#ebe7de]">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-bold text-ink">Client’s request</h2>
                  <span className="max-w-[60%] truncate text-xs text-[#8a93a5]" title={source ? sourceLabel(source) : undefined}>
                    {source ? sourceLabel(source) : "original wording"}
                  </span>
                </div>
                <div className="scrollbar-thin max-h-[52vh] overflow-auto pr-1">
                  <HighlightedText text={analysis.text} marks={requestMarks} selected={selected} onSelect={(id) => select(id, "text")} />
                </div>
                <Legend />
              </div>
              {lastReply && (
                <div className="mt-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#ebe7de]">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-ink">Client’s reply (v{lastReply.version})</h2>
                  </div>
                  <div className="scrollbar-thin max-h-[30vh] overflow-auto pr-1">
                    <HighlightedText text={lastReply.reply} marks={replyMarks} selected={selected} onSelect={(id) => select(id, "text")} />
                  </div>
                </div>
              )}
            </aside>

            {/* tabs */}
            <section>
              <div role="tablist" aria-label="Results" className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-[#ebe7de] p-1">
                {(
                  [
                    ["review", "Review"],
                    ["brief", "Brief"],
                    ["questions", `Questions (${analysis.questions.length})`],
                    ["link", "Client link"],
                    ["reply", "Client reply"],
                    ["guard", "Scope guard"],
                  ] as [Tab, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${tab === k ? "bg-white text-ink shadow-sm" : "text-[#5a6478] hover:text-ink"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "review" && <ReviewPanel analysis={analysis} selected={selected} onSelect={(id) => select(id, "card")} />}
              {tab === "brief" && <BriefPanel analysis={analysis} onChange={(brief) => setAnalysis({ ...analysis, brief })} />}
              {tab === "questions" && <QuestionsPanel key={analysis.version} analysis={analysis} />}
              {tab === "link" && (
                <ClientLinkPanel
                  analysis={analysis}
                  share={share}
                  lockedAt={approved?.at ?? null}
                  onShare={setShare}
                  onApply={sendReply}
                  onLock={(at) => setApproved({ analysis, at })}
                />
              )}
              {tab === "reply" && <ReplyPanel analysis={analysis} history={history} busy={busy} sample={example?.reply} onSubmit={sendReply} />}
              {tab === "guard" && (
                <ScopeGuardPanel
                  approved={approved}
                  current={analysis}
                  onLock={() => setApproved({ analysis, at: new Date().toISOString() })}
                  onClear={() => setApproved(null)}
                />
              )}
            </section>
          </div>
        </main>
      )}

      {analysis && <PrintBrief analysis={analysis} />}

      <footer className="no-print mx-auto max-w-7xl px-4 pb-8 text-xs text-[#8a93a5] sm:px-6">
        Your text stays in this browser. When an AI key is configured, the request is sent to the AI provider for extraction; remove phone numbers or
        addresses if they are sensitive.
      </footer>
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone?: "ok" | "warn" }) {
  const cls = tone === "ok" ? "bg-[#eef8f2] text-[#17704a]" : tone === "warn" ? "bg-[#fff6dd] text-[#8a5a00]" : "bg-[#f1efe9] text-[#46536a]";
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${cls}`}>{children}</span>;
}

function Legend() {
  const row = [
    ["mk-confirmed", "Confirmed"],
    ["mk-unclear", "Unclear"],
    ["mk-vague", "Vague word"],
    ["mk-conflict", "Contradiction"],
  ];
  return (
    <div className="mt-4 flex flex-wrap gap-3 border-t border-[#f0ede6] pt-3 text-xs text-[#5a6478]">
      {row.map(([c, l]) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <span className={`mk ${c} inline-block h-3 w-5`} aria-hidden />
          {l}
        </span>
      ))}
    </div>
  );
}

function Intro({
  text,
  setText,
  busy,
  onRun,
  onExample,
  onTranscript,
}: {
  text: string;
  setText: (t: string) => void;
  busy: boolean;
  onRun: () => void;
  onExample: (id: string) => void;
  onTranscript: (text: string, source: SourceInfo) => void;
}) {
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">For freelancers and small teams</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">
        Turn a messy client message into a brief you can trust.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-[#46536a]">
        Every fact links to the client’s own words. Anything vague or missing becomes a question, never a guess.
      </p>

      <div className="mt-8 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#ebe7de] sm:p-5">
        <label htmlFor="req" className="sr-only">
          Client’s request
        </label>
        <textarea
          id="req"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          maxLength={MAX_CHARS}
          placeholder="Paste the client’s message here, e.g. “Hi, we need a modern website for our bakery quickly…”"
          className="w-full resize-y rounded-2xl border border-[#e2ded5] bg-[#fbfaf7] p-4 text-[15px] leading-7 text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && text.trim().length >= 10) onRun();
          }}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#8a93a5]">
            {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters · Ctrl+Enter to analyse
          </span>
          <Button kind="primary" onClick={onRun} disabled={busy || text.trim().length < 10} className="px-6 py-2.5 text-base">
            {busy ? "Analysing…" : "Analyse request"}
          </Button>
        </div>
      </div>

      <SourceUpload onTranscript={onTranscript} disabled={busy} />

      <div className="mt-5">
        <div className="text-sm font-semibold text-ink">Try an example:</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              disabled={busy}
              onClick={() => onExample(ex.id)}
              className="rounded-full border border-[#e2ded5] bg-white px-3.5 py-1.5 text-sm text-[#46536a] transition hover:border-accent hover:text-ink disabled:opacity-50"
            >
              {ex.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          ["Confirmed", "bg-[#ddf3e8]", "text-[#17704a]", "The client said it. The exact phrase is quoted and checked by code."],
          ["Unclear", "bg-[#fff0cc]", "text-[#8a5a00]", "Mentioned, but vague: “modern”, “ASAP”, “a few pages”."],
          ["Missing", "bg-[#fde3de]", "text-[#a83224]", "A decision the project needs that the message doesn’t settle."],
        ].map(([t, bg, fg, d]) => (
          <div key={t} className={`rounded-2xl ${bg} p-5`}>
            <div className={`font-display text-xl font-bold ${fg}`}>{t}</div>
            <p className="mt-1 text-sm text-ink/80">{d}</p>
          </div>
        ))}
      </div>
    </main>
  );
}

function PrintBrief({ analysis }: { analysis: Analysis }) {
  return (
    <div className="print-only p-8">
      <h1 className="font-display text-3xl font-bold">Project brief</h1>
      <p className="mt-1 text-sm">
        Project type: {analysis.projectType} · Version v{analysis.version} · Clarity score {analysis.score.total}/100
      </p>
      <table className="mt-6 w-full border-collapse text-sm">
        <tbody>
          {analysis.brief.map((b) => (
            <tr key={b.field} className="border-b border-gray-300">
              <td className="w-48 py-2 pr-4 align-top font-semibold">{b.label}</td>
              <td className="py-2 align-top">{b.value.trim() ? b.value : <i>To be confirmed</i>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {analysis.questions.length > 0 && (
        <>
          <h2 className="mt-8 text-xl font-bold">Open questions</h2>
          <ol className="mt-2 list-decimal pl-6 text-sm">
            {analysis.questions.map((q) => (
              <li key={q.id} className="mb-1">
                {q.text.formal}
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="mt-8 text-xs text-gray-500">Made with BriefReady. Only details the client actually stated are filled in.</p>
    </div>
  );
}