"use client";
import type { ClarityScore, Item, Label, Priority } from "@/lib/types";

export function LabelChip({ label }: { label: Label }) {
  const map = {
    confirmed: "bg-[#ddf3e8] text-[#17704a]",
    unclear: "bg-[#fff0cc] text-[#8a5a00]",
    missing: "bg-[#fde3de] text-[#a83224]",
  } as const;
  const text = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing" }[label];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[label]}`}>{text}</span>;
}

export function PriorityChip({ p }: { p: Priority }) {
  const map = {
    blocking: "bg-[#ffe4d9] text-[#b23a14]",
    important: "bg-[#e3ebff] text-[#2e55c7]",
    nice: "bg-[#eceae4] text-[#5a6478]",
  } as const;
  const text = { blocking: "Blocking", important: "Important", nice: "Nice to know" }[p];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[p]}`}>{text}</span>;
}

export function SourceTag({ item }: { item: Item }) {
  if (item.label === "missing") return <Tag tone="muted">Checklist</Tag>;
  if (!item.verified) return <Tag tone="warn">⚠ Couldn’t verify source</Tag>;
  const src =
    item.source === "reply"
      ? `From client reply (v${item.round ?? 2})`
      : item.source === "ai+rules"
        ? "AI + rules agree"
        : item.source === "ai"
          ? "AI, quote checked"
          : "Rules";
  return (
    <>
      <Tag tone="ok">✓ Quote verified</Tag>
      <Tag tone="muted">{src}</Tag>
    </>
  );
}

export function Tag({ tone, children }: { tone: "ok" | "warn" | "muted"; children: React.ReactNode }) {
  const cls = {
    ok: "text-[#17704a] bg-[#eef8f2]",
    warn: "text-[#9a3412] bg-[#fff1e8]",
    muted: "text-[#5a6478] bg-[#f1efe9]",
  }[tone];
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
}

export function ScoreRing({ score }: { score: ClarityScore }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, score.total));
  const color = v >= 75 ? "#1f8a5b" : v >= 45 ? "#c98a00" : "#ff6b3d";
  const word = v >= 75 ? "Clear" : v >= 45 ? "Partly clear" : "Needs answers";
  return (
    <div className="flex items-center gap-4">
      <svg width="84" height="84" viewBox="0 0 84 84" aria-label={`Clarity score ${v} out of 100`}>
        <circle cx="42" cy="42" r={r} fill="none" stroke="#ebe7de" strokeWidth="9" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`}
          transform="rotate(-90 42 42)"
        />
        <text x="42" y="47" textAnchor="middle" className="font-display" fontSize="22" fontWeight="700" fill="#0F1A2E">
          {v}
        </text>
      </svg>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[#7a8396]">Clarity score</div>
        <div className="font-display text-lg font-bold text-ink">{word}</div>
      </div>
    </div>
  );
}

export function ScoreBars({ score }: { score: ClarityScore }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
      {score.parts.map((p) => (
        <div key={p.key} className="min-w-0">
          <div className="flex justify-between text-xs text-[#5a6478]">
            <span className="truncate">{p.label}</span>
            <span className="font-semibold text-ink">{p.score}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-[#ebe7de]">
            <div
              className="h-1.5 rounded-full"
              style={{ width: `${p.score}%`, background: p.score >= 75 ? "#1f8a5b" : p.score >= 45 ? "#e0a100" : "#ff6b3d" }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Button({
  children,
  onClick,
  kind = "secondary",
  disabled,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  kind?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const cls = {
    primary: "bg-accent text-ink hover:bg-[#ff7d55] shadow-sm",
    secondary: "bg-white text-ink border border-[#e2ded5] hover:border-[#c9c3b6]",
    ghost: "text-[#46536a] hover:bg-[#ebe7de]",
  }[kind];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${cls} ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-[#ebe7de] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1 text-sm font-medium transition ${value === o.value ? "bg-white text-ink shadow-sm" : "text-[#5a6478] hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
