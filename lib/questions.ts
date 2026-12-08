// Turns open points into a short, ranked list of client questions.
import type { Conflict, Field, Item, Priority, ProjectType, Question, VagueTerm } from "./types";
import { BLOCKING, FIELD_LABELS, IMPORTANT, REQUIRED } from "./checklists";
import { MISSING_QUESTIONS } from "./lexicon";
import { vagueEntryFor } from "./rules";
import { uid } from "./text";

function priorityOf(f: Field): Priority {
  if (BLOCKING.includes(f)) return "blocking";
  if (IMPORTANT.includes(f)) return "important";
  return "nice";
}

const RANK: Record<Priority, number> = { blocking: 0, important: 1, nice: 2 };

export function buildQuestions(items: Item[], vague: VagueTerm[], conflicts: Conflict[], type: ProjectType): Question[] {
  const qs: Question[] = [];

  for (const c of conflicts) {
    qs.push({ id: uid("q"), priority: "blocking", text: c.question, because: c.message });
  }

  const covered = new Set<Field>(conflicts.flatMap((c) => c.covers ?? []));
  const fields = new Set<Field>([...REQUIRED[type], ...items.map((i) => i.field)]);
  for (const f of fields) {
    if (covered.has(f)) continue;
    const its = items.filter((i) => i.field === f && !i.excluded);
    const hasConfirmed = its.some((i) => i.label === "confirmed" && i.verified);
    if (hasConfirmed) continue;
    const unclear = its.filter((i) => i.label === "unclear");
    const missing = its.find((i) => i.label === "missing");
    if (unclear.length) {
      const v = vague.find((x) => x.field === f && unclear.some((u) => u.span && x.span[0] >= u.span[0] && x.span[1] <= u.span[1]));
      const entry = v ? vagueEntryFor(v.term) : undefined;
      const base = entry?.question ?? MISSING_QUESTIONS[f];
      const said = v ? v.term : unclear[0].verified && unclear[0].quote ? unclear[0].quote : null;
      qs.push({
        id: uid("q"),
        field: f,
        priority: priorityOf(f),
        text: said
          ? { formal: `You mentioned “${said}”. ${base.formal}`, friendly: `You said “${said}”. ${base.friendly}` }
          : base,
        because: said ? `“${said}” is unclear (${FIELD_LABELS[f].toLowerCase()}).` : `${FIELD_LABELS[f]} is unclear.`,
      });
    } else if (missing) {
      qs.push({
        id: uid("q"),
        field: f,
        priority: priorityOf(f),
        text: MISSING_QUESTIONS[f],
        because: `${FIELD_LABELS[f]} is not mentioned in the request.`,
      });
    }
  }
  return qs.sort((a, b) => RANK[a.priority] - RANK[b.priority]);
}
