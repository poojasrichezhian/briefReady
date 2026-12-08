// Builds the editable brief from CONFIRMED items only.
import type { BriefField, Field, Item, ProjectType } from "./types";
import { FIELD_LABELS, FIELD_ORDER, REQUIRED } from "./checklists";

/** "Deadline: by 15th Jan" -> "by 15th Jan" */
export function valueOf(title: string): string {
  return title.replace(/^(deliverable|deadline|budget|platform \/ tech|domain \/ hosting|revisions|done when|length|format|colours|style reference|client will provide|client already has|builder to provide):\s*/i, (m) => {
    const k = m.toLowerCase();
    if (k.startsWith("client will provide")) return "Client provides: ";
    if (k.startsWith("client already has")) return "Client has: ";
    if (k.startsWith("builder to provide")) return "We provide: ";
    if (k.startsWith("style reference")) return "Reference: ";
    if (k.startsWith("colours")) return "Colours: ";
    return "";
  });
}

export function buildBrief(items: Item[], type: ProjectType, prev?: BriefField[]): BriefField[] {
  const required = REQUIRED[type];
  const withConfirmed = new Set(items.filter((i) => i.label === "confirmed" && i.verified).map((i) => i.field));
  const fields = FIELD_ORDER.filter((f) => required.includes(f) || withConfirmed.has(f));

  return fields.map((f: Field) => {
    const its = items.filter((i) => i.field === f && i.label === "confirmed" && i.verified);
    const included = its.filter((i) => !i.excluded);
    const excluded = its.filter((i) => i.excluded);
    const parts = [...new Set(included.map((i) => valueOf(i.title)))];
    const notWanted = excluded.filter((e) => /^not wanted/i.test(e.title)).map((e) => e.title.replace(/^not wanted:\s*/i, ""));
    const later = excluded.filter((e) => /^later phase/i.test(e.title)).map((e) => e.title.replace(/^later phase:\s*/i, ""));
    if (notWanted.length) parts.push(`Not included: ${[...new Set(notWanted)].join(", ")}`);
    if (later.length) parts.push(`Later phase: ${[...new Set(later)].join(", ")}`);
    const value = parts.join("; ");
    const before = prev?.find((p) => p.field === f);
    if (before?.edited) {
      return {
        ...before,
        pendingAnswer: value && value !== before.value ? value : before.pendingAnswer,
      };
    }
    return {
      field: f,
      label: FIELD_LABELS[f],
      value,
      status: included.length ? "confirmed" : "tbc",
      edited: false,
      evidence: its.map((i) => i.id),
    };
  });
}
