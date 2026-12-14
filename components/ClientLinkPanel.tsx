"use client";
import { useState } from "react";
import type { Analysis } from "@/lib/types";
import { messageOf, shareCall, statusOf, type CreateResult, type OwnerViewData, type ShareState } from "@/lib/shareApi";
import { Button, Segmented } from "./ui";
import { useCopy } from "./panels";

type Tone = "formal" | "friendly";

export default function ClientLinkPanel({
  analysis,
  share,
  lockedAt,
  onShare,
  onApply,
  onLock,
}: {
  analysis: Analysis;
  share: ShareState | null;
  lockedAt: string | null;
  onShare: (s: ShareState | null) => void;
  onApply: (replyText: string) => Promise<boolean>;
  onLock: (approvedAt: string) => void;
}) {
  const [tone, setTone] = useState<Tone>("friendly");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [view, setView] = useState<OwnerViewData | null>(null);
  const [gone, setGone] = useState(false);
  const { copied, copy } = useCopy();

  const shown = analysis.questions.slice(0, 12);
  const chosen = shown.filter((q) => !off.has(q.id));
  const url = share ? `${window.location.origin}/c/${share.token}` : "";
  const message =
    tone === "formal"
      ? `Hello, I have prepared a short summary of your project. Please review it, answer a few questions and approve it here: ${url}`
      : `Hi! I put your project details on one short page. Please check it, answer a few questions and approve it here: ${url}`;

  async function create() {
    setBusy(true);
    setErr(null);
    setNote(null);
    setView(null);
    setGone(false);
    try {
      const r = await shareCall<CreateResult>({ action: "create", analysis, questionIds: chosen.map((q) => q.id), tone });
      onShare({ token: r.token, ownerKey: r.ownerKey, expiresAt: r.expiresAt });
    } catch (e) {
      setErr(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    if (!share) return;
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      setView(await shareCall<OwnerViewData>({ action: "fetch", token: share.token, ownerKey: share.ownerKey }));
    } catch (e) {
      if (statusOf(e) === 404) setGone(true);
      else setErr(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!share || !view) return;
    setBusy(true);
    const ok = await onApply(view.answers.map((a) => a.text).join("\n"));
    setBusy(false);
    if (ok) {
      onShare({ ...share, appliedAt: view.answeredAt });
      setNote("The answers were added to the brief. See exactly what changed in the Client reply tab.");
    }
  }

  async function stop() {
    if (!share) return;
    setBusy(true);
    setErr(null);
    try {
      await shareCall({ action: "revoke", token: share.token, ownerKey: share.ownerKey });
    } catch (e) {
      if (statusOf(e) !== 404) {
        setErr(messageOf(e));
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    setView(null);
    setGone(false);
    onShare(null);
  }

  /* ---------- no link yet ---------- */
  if (!share) {
    return (
      <div className="rounded-2xl border border-[#ebe7de] bg-white p-5">
        <h3 className="font-display text-base font-bold text-ink">Send the client one private link</h3>
        <p className="mt-1 text-sm text-[#5a6478]">
          The client opens it without an account, reads the brief, answers your questions and approves the scope. The link stops working after 7 days.
        </p>
        <div className="mt-4">
          <Segmented
            label="Tone of the questions"
            value={tone}
            onChange={setTone}
            options={[
              { value: "friendly", label: "Friendly" },
              { value: "formal", label: "Formal" },
            ]}
          />
        </div>
        {shown.length === 0 ? (
          <p className="mt-4 text-sm text-[#5a6478]">There are no open questions. The client can still read and approve the brief.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {shown.map((q) => (
              <li key={q.id}>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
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
                  <span className="text-[#1f2a3d]">{q.text[tone]}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {analysis.questions.length > 12 && <p className="mt-2 text-xs text-[#8a93a5]">Only the 12 most important questions can be sent.</p>}
        <p className="mt-4 text-xs text-[#8a93a5]">
          Stored for 7 days (30 after approval): the brief fields, the questions you send, the client’s answers and the approval time. The original request text is
          not stored.
        </p>
        <div className="mt-4">
          <Button kind="primary" onClick={create} disabled={busy}>
            {busy ? "Creating…" : "Create client link"}
          </Button>
        </div>
        {err && (
          <p role="alert" className="mt-3 rounded-xl bg-[#fde3de] px-3 py-2 text-sm text-[#a83224]">
            {err}
          </p>
        )}
      </div>
    );
  }

  /* ---------- link exists ---------- */
  const applied = !!view && (view.answers.length === 0 || share.appliedAt === view.answeredAt);
  const canApply = !!view && view.answers.length > 0 && share.appliedAt !== view.answeredAt;
  const canLock = !!view?.approvedAt && applied && lockedAt !== view.approvedAt;
  const isLocked = !!view?.approvedAt && lockedAt === view.approvedAt;
  const statusText = !view
    ? null
    : view.status === "waiting"
      ? "Waiting for the client to answer."
      : view.status === "answered"
        ? `The client answered ${view.answers.length} question${view.answers.length === 1 ? "" : "s"}${view.unanswered ? ` (${view.unanswered} left blank)` : ""} but has not approved yet.`
        : `Approved by the client on ${new Date(view.approvedAt!).toLocaleString()}.`;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#ebe7de] bg-white p-5">
        <h3 className="font-display text-base font-bold text-ink">Client link</h3>
        <p className="mt-1 text-sm text-[#5a6478]">Expires {new Date(share.expiresAt).toLocaleDateString()}. Anyone who has the link can answer and approve, so send it only to the client.</p>
        <input readOnly value={url} aria-label="Client link" onFocus={(e) => e.currentTarget.select()} className="mt-3 w-full rounded-xl border border-[#e2ded5] bg-[#fbfaf7] px-3 py-2 text-sm" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => copy("url", url)}>{copied === "url" ? "Copied!" : "Copy link"}</Button>
          <Button onClick={() => copy("msg", message)}>{copied === "msg" ? "Copied!" : "Copy message with link"}</Button>
          <Segmented
            label="Message tone"
            value={tone}
            onChange={setTone}
            options={[
              { value: "friendly", label: "Friendly" },
              { value: "formal", label: "Formal" },
            ]}
          />
        </div>
        <p className="mt-3 text-xs text-[#8a93a5]">The client sees the brief as it is now. Changes you make to it later are not shown to them.</p>
      </div>

      <div className="rounded-2xl border border-[#ebe7de] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-ink">Client’s response</h3>
          <Button kind="primary" onClick={check} disabled={busy}>
            {busy ? "Checking…" : "Check for answers"}
          </Button>
        </div>
        {gone && (
          <div className="mt-3 rounded-xl bg-[#fff6dd] px-3 py-2 text-sm text-[#6b5520]">
            This link has expired or was removed.{" "}
            <button
              className="font-semibold text-[#2e55c7] hover:underline"
              onClick={() => {
                onShare(null);
                setGone(false);
                setView(null);
              }}
            >
              Create a new one
            </button>
          </div>
        )}
        {statusText && <p className="mt-3 text-sm font-medium text-ink">{statusText}</p>}
        {view && view.answers.length > 0 && (
          <ul className="mt-3 space-y-2">
            {view.answers.map((a) => (
              <li key={a.id} className="rounded-xl bg-[#fbfaf7] p-3 text-sm">
                <div className="text-xs text-[#7a8396]">{a.question}</div>
                <div className="mt-1 font-medium text-ink">{a.text}</div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {canApply && (
            <Button onClick={apply} disabled={busy}>
              Add the answers to the brief
            </Button>
          )}
          {canLock && (
            <Button
              kind="primary"
              onClick={() => {
                onLock(view!.approvedAt!);
                setNote("Scope locked with the client’s approval date. Use the Scope guard tab to check later messages.");
              }}
            >
              Lock approved scope
            </Button>
          )}
        </div>
        {view?.approvedAt && !applied && <p className="mt-2 text-sm text-[#8a5a00]">Add the answers to the brief first, then lock the scope.</p>}
        {isLocked && <p className="mt-3 rounded-xl bg-[#eef8f2] px-3 py-2 text-sm text-[#17704a]">This approved scope is locked. Check later messages in the Scope guard tab.</p>}
        {note && <p className="mt-3 rounded-xl bg-[#eef8f2] px-3 py-2 text-sm text-[#17704a]">{note}</p>}
        {err && (
          <p role="alert" className="mt-3 rounded-xl bg-[#fde3de] px-3 py-2 text-sm text-[#a83224]">
            {err}
          </p>
        )}
        <div className="mt-4 border-t border-[#f0ede6] pt-3">
          <button className="text-sm text-[#a83224] hover:underline disabled:opacity-50" onClick={stop} disabled={busy}>
            Stop sharing (delete this link)
          </button>
        </div>
      </div>
    </div>
  );
}