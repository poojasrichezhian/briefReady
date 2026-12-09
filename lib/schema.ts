// Strict validation for an Analysis that arrives from outside the engine:
// the browser sends the previous analysis to /api/reply, and localStorage can
// hold stale or edited data. Nothing is trusted; sizes are capped so a crafted
// payload can neither crash the engine nor burn server time.
import { z } from "zod";
import { FIELDS } from "./verifier";
import type { Analysis } from "./types";

export const MAX_TEXT = 8000;

const field = z.enum(FIELDS as [string, ...string[]]);
const span = z.tuple([z.number().int().min(0).max(MAX_TEXT * 2), z.number().int().min(0).max(MAX_TEXT * 2)]);
const str = (n: number) => z.string().max(n);
const questionText = z.object({ formal: str(800), friendly: str(800) });

const Item = z.object({
  id: str(60),
  field,
  title: str(300),
  label: z.enum(["confirmed", "unclear", "missing"]),
  quote: str(800).optional(),
  span: span.optional(),
  spanIn: z.enum(["request", "reply"]).optional(),
  source: z.enum(["ai", "rules", "ai+rules", "reply"]),
  reason: str(800),
  verified: z.boolean(),
  downgraded: z.boolean().optional(),
  excluded: z.boolean().optional(),
  round: z.number().int().min(1).max(50).optional(),
});

const Vague = z.object({ id: str(60), term: str(120), span, field, why: str(800) });

const Conflict = z.object({
  id: str(60),
  message: str(600),
  spans: z.array(span).max(30),
  quotes: z.array(str(800)).max(30),
  question: questionText,
  covers: z.array(field).max(13).optional(),
});

const Question = z.object({
  id: str(60),
  field: field.optional(),
  priority: z.enum(["blocking", "important", "nice"]),
  text: questionText,
  because: str(600),
});

const BriefField = z.object({
  field,
  label: str(80),
  value: str(2000),
  status: z.enum(["confirmed", "tbc"]),
  edited: z.boolean(),
  evidence: z.array(str(60)).max(100),
  pendingAnswer: str(2000).optional(),
});

export const AnalysisSchema = z.object({
  text: str(MAX_TEXT),
  projectType: z.enum(["website", "ecommerce", "mobile app", "logo / branding", "video", "general"]),
  items: z.array(Item).max(300),
  vague: z.array(Vague).max(150),
  conflicts: z.array(Conflict).max(40),
  questions: z.array(Question).max(120),
  score: z.object({
    total: z.number().min(0).max(100),
    parts: z.array(z.object({ key: str(30), label: str(40), score: z.number().min(0).max(100) })).max(10),
  }),
  brief: z.array(BriefField).max(20),
  mode: z.enum(["ai", "rules"]),
  warnings: z.array(str(500)).max(20),
  version: z.number().int().min(1).max(50),
});

/** Returns a clean Analysis, or null when the data is not a valid one. */
export function parseAnalysis(data: unknown): Analysis | null {
  const r = AnalysisSchema.safeParse(data);
  return r.success ? (r.data as unknown as Analysis) : null;
}
