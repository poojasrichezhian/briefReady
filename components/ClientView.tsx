"use client";
import { useEffect, useState } from "react";
import { messageOf, shareCall, type ClientViewData } from "@/lib/shareApi";
import { Button } from "./ui";

export default function ClientView({ token }: { token: string }) {
  const [view, setView] = useState<ClientViewData | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [agree, setAgree] = useState(false);

  useEffect(() => {
    let alive = true;
    shareCall<ClientViewData>({ action: "view", token })
      .then((v) => {
        if (!alive) return;
        setView(v);
        setDraft(Object.fromEntries(v.answers.map((a) => [a.id, a.text])));
      })
      .catch((e) => alive && setFatal(messageOf(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token]);

  async function save() {
    if (!view) return;
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      const v = await shareCall<ClientViewData>({
        action: "answer",
        token,
        answers: view.questions.map((q) => ({ id: q.id, text: draft[q.id] ?? "" })),
      });
      setView(v);
      setDirty(false);
      setNotice("Your answers are saved.");
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      setView(await shareCall<ClientViewData>({ action: "approve", token }));
    } catch (e) {
      setProblem(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const unanswered = view ? view.questions.filter((q) => !(draft[q.id] ?? "").trim()).length : 0;
  const approved = !!view?.approvedAt;
  const canApprove = !!view && !approved && agree && !dirty && (view.questions.length === 0 || !!view.answeredAt);

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <div className="flex items-center gap-2.5">
        <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>
          <rect width="64" height="64" rx="14" fill="#0F1A2E" />
          <path d="M18 33l9 9 19-20" fill="none" stroke="#FF6B3D" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="font-display text-lg font-bold text-ink">BriefReady</span>
      </div>

      {loading && <p className="mt-10 text-[#5a6478]">Loading…</p>}

      {fatal && (
        <div className="mt-8 rounded-2xl bg-white p-6 ring-1 ring-[#ebe7de]">
          <h1 className="font-display text-xl font-bold text-ink">This link can’t be opened</h1>
          <p className="mt-2 text-[#5a6478]">{fatal}</p>
          <p className="mt-2 text-sm text-[#8a93a5]">Ask the person who sent it to create a new one.</p>
        </div>
      )}

      {view && (
        <>
          <h1 className="mt-8 font-display text-3xl font-bold leading-tight text-ink">Please confirm your project scope</h1>
          <p className="mt-2 text-[#46536a]">
            Your freelancer wrote this summary from your message. Check it, answer the questions below, and approve it when it’s right. Anything marked “To be
            confirmed” has not been decided yet.
          </p>

          <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-[#ebe7de]" aria-labelledby="sum">
            <h2 id="sum" className="font-display text-base font-bold text-ink">
              Summary
            </h2>
            <dl className="mt-3 divide-y divide-[#f0ede6]">
              {view.brief.map((b) => (
                <div key={b.label} className="grid gap-1 py-2.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                  <dt className="text-sm font-semibold text-ink">{b.label}</dt>
                  <dd className={`text-sm ${b.value ? "text-[#1f2a3d]" : "font-semibold text-[#c0633f]"}`}>{b.value || "To be confirmed"}</dd>
                </div>
              ))}
            </dl>
          </section>

          {view.questions.length > 0 && (
            <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-[#ebe7de]" aria-labelledby="qs">
              <h2 id="qs" className="font-display text-base font-bold text-ink">
                Questions for you
              </h2>
              <p className="mt-1 text-sm text-[#5a6478]">Be specific, for example “5 pages: home, menu, about, gallery, contact” or “launch by 20 January”.</p>
              <ol className="mt-4 space-y-4">
                {view.questions.map((q, i) => (
                  <li key={q.id}>
                    <label htmlFor={`q-${q.id}`} className="block text-sm font-semibold text-ink">
                      {i + 1}. {q.text}
                    </label>
                    <textarea
                      id={`q-${q.id}`}
                      value={draft[q.id] ?? ""}
                      disabled={approved}
                      maxLength={1000}
                      rows={2}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, [q.id]: e.target.value }));
                        setDirty(true);
                        setNotice(null);
                      }}
                      className="mt-1.5 w-full resize-y rounded-xl border border-[#e2ded5] bg-[#fbfaf7] px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-70"
                    />
                  </li>
                ))}
              </ol>
              {!approved && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button kind="primary" onClick={save} disabled={busy || !dirty}>
                    {busy ? "Saving…" : "Save my answers"}
                  </Button>
                  {unanswered > 0 && <span className="text-sm text-[#8a5a00]">{unanswered} not answered yet</span>}
                </div>
              )}
            </section>
          )}

          {!approved ? (
            <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-[#ebe7de]">
              <h2 className="font-display text-base font-bold text-ink">Approve this scope</h2>
              <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-[#46536a]">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[#ff6b3d]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>
                  I have read the summary and my answers, and I agree to this scope. Anything marked “To be confirmed” is still open.
                </span>
              </label>
              {dirty && <p className="mt-2 text-sm text-[#8a5a00]">Save your answers first.</p>}
              <div className="mt-3">
                <Button kind="primary" onClick={approve} disabled={busy || !canApprove}>
                  Approve this scope
                </Button>
              </div>
            </section>
          ) : (
            <section className="mt-6 rounded-2xl bg-[#ddf3e8] p-5">
              <h2 className="font-display text-base font-bold text-[#17704a]">Approved</h2>
              <p className="mt-1 text-sm text-[#17704a]">You approved this scope on {new Date(view.approvedAt!).toLocaleString()}. Your freelancer can see this.</p>
            </section>
          )}

          <div aria-live="polite">
            {notice && <p className="mt-4 rounded-xl bg-[#eef8f2] px-3 py-2 text-sm text-[#17704a]">{notice}</p>}
            {problem && (
              <p role="alert" className="mt-4 rounded-xl bg-[#fde3de] px-3 py-2 text-sm text-[#a83224]">
                {problem}
              </p>
            )}
          </div>

          <p className="mt-6 text-xs text-[#8a93a5]">
            This page records your agreement inside BriefReady; it is not a legal signature. Never enter passwords or payment details here. The link stops working
            on {new Date(view.expiresAt).toLocaleDateString()}.
          </p>
        </>
      )}
    </main>
  );
}