// Shared types for the BriefReady engine.

export type Label = "confirmed" | "unclear" | "missing";

/** The brief fields every item maps to. */
export type Field =
  | "deliverable"
  | "pages"
  | "features"
  | "content"
  | "design"
  | "deadline"
  | "budget"
  | "platform"
  | "hosting"
  | "revisions"
  | "done"
  | "length"
  | "formats";

export type Source = "ai" | "rules" | "ai+rules" | "reply";

export type Span = [number, number]; // [start, end) character offsets

export interface Item {
  id: string;
  field: Field;
  title: string;
  label: Label;
  /** Exact text from the request (or the client reply when source is "reply"). */
  quote?: string;
  span?: Span;
  /** Which text the span points into. */
  spanIn?: "request" | "reply";
  source: Source;
  reason: string;
  /** True when the quote was found in the source text by the verifier. */
  verified: boolean;
  /** Set when the verifier downgraded an AI item. */
  downgraded?: boolean;
  /** True when the item states something is NOT wanted ("no login"). */
  excluded?: boolean;
  /** Version of the brief in which this item arrived (1 = original request). */
  round?: number;
}

export interface VagueTerm {
  id: string;
  term: string;
  span: Span;
  field: Field;
  why: string;
}

export interface Conflict {
  id: string;
  message: string;
  spans: Span[];
  quotes: string[];
  question: QuestionText;
  /** Fields whose own question this conflict's question already covers. */
  covers?: Field[];
}

export type Priority = "blocking" | "important" | "nice";

export interface QuestionText {
  formal: string;
  friendly: string;
}

export interface Question {
  id: string;
  field?: Field;
  priority: Priority;
  text: QuestionText;
  because: string;
}

export interface ScorePart {
  key: string;
  label: string;
  score: number; // 0..100
}

export interface ClarityScore {
  total: number;
  parts: ScorePart[];
}

export interface BriefField {
  field: Field;
  label: string;
  value: string; // "" means To be confirmed
  status: "confirmed" | "tbc";
  edited: boolean;
  /** Ids of items that support the value. */
  evidence: string[];
  /** Client answer that arrived after the user edited this field. */
  pendingAnswer?: string;
}

export type ProjectType = "website" | "ecommerce" | "mobile app" | "logo / branding" | "video" | "general";

export interface Analysis {
  text: string;
  projectType: ProjectType;
  items: Item[];
  vague: VagueTerm[];
  conflicts: Conflict[];
  questions: Question[];
  score: ClarityScore;
  brief: BriefField[];
  mode: "ai" | "rules";
  warnings: string[];
  version: number;
}

export interface Change {
  field: Field;
  label: string;
  before: string;
  after: string;
  quote: string;
  kept?: boolean; // true when the user's edit was kept instead
}

export interface ReplyResult {
  analysis: Analysis;
  changes: Change[];
  reply: string;
}

/** The shape we ask the AI to return. */
export interface AiExtraction {
  projectType?: string;
  items: { field: string; title: string; label: "confirmed" | "unclear"; quote: string; reason: string; excluded?: boolean }[];
}
