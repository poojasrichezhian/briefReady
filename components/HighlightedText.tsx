"use client";
import { Fragment, useMemo } from "react";
import type { Span } from "@/lib/types";

export type MarkKind = "confirmed" | "unclear" | "vague" | "conflict";

export interface Mark {
  id: string;
  span: Span;
  kind: MarkKind;
  label: string;
}

const PRIORITY: Record<MarkKind, number> = { conflict: 4, vague: 3, unclear: 2, confirmed: 1 };

/** Renders text with clickable highlights. Overlapping marks are split into segments. */
export default function HighlightedText({
  text,
  marks,
  selected,
  onSelect,
}: {
  text: string;
  marks: Mark[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const segments = useMemo(() => {
    const valid = marks.filter((m) => m.span[0] >= 0 && m.span[1] <= text.length && m.span[1] > m.span[0]);
    const cuts = new Set<number>([0, text.length]);
    for (const m of valid) {
      cuts.add(m.span[0]);
      cuts.add(m.span[1]);
    }
    const points = [...cuts].sort((a, b) => a - b);
    const out: { s: number; e: number; marks: Mark[] }[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const s = points[i];
      const e = points[i + 1];
      const active = valid.filter((m) => m.span[0] <= s && m.span[1] >= e);
      out.push({ s, e, marks: active.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind]) });
    }
    return out;
  }, [text, marks]);

  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-ink">
      {segments.map((seg) => {
        const chunk = text.slice(seg.s, seg.e);
        if (!seg.marks.length) return <Fragment key={seg.s}>{chunk}</Fragment>;
        const top = seg.marks[0];
        const isSel = seg.marks.some((m) => m.id === selected);
        return (
          <mark
            key={seg.s}
            data-mark={seg.marks.map((m) => m.id).join(" ")}
            title={seg.marks.map((m) => m.label).join("\n")}
            role="button"
            tabIndex={0}
            aria-label={`${chunk}: ${seg.marks.map((m) => m.label).join("; ")}`}
            onClick={() => onSelect(top.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(top.id);
              }
            }}
            className={`mk mk-${top.kind} ${isSel ? "mk-selected" : ""} text-inherit`}
          >
            {chunk}
          </mark>
        );
      })}
    </p>
  );
}
