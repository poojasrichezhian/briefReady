// Types and helpers shared by the browser and the server. No Node-only imports here.
export const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

export interface ClientViewData {
  brief: { label: string; value: string }[];
  questions: { id: string; text: string }[];
  answers: { id: string; text: string }[];
  answeredAt?: string;
  approvedAt?: string;
  expiresAt: string;
}

export interface OwnerViewData {
  status: "waiting" | "answered" | "approved";
  answers: { id: string; question: string; text: string }[];
  unanswered: number;
  answeredAt?: string;
  approvedAt?: string;
  expiresAt: string;
}

export interface CreateResult {
  token: string;
  ownerKey: string;
  expiresAt: string;
}

/** What the freelancer's browser remembers about the link it created. */
export interface ShareState {
  token: string;
  ownerKey: string;
  expiresAt: string;
  appliedAt?: string;
}

export function parseShareState(x: unknown): ShareState | null {
  if (!x || typeof x !== "object") return null;
  const s = x as Record<string, unknown>;
  if (typeof s.token !== "string" || !TOKEN_RE.test(s.token)) return null;
  if (typeof s.ownerKey !== "string" || s.ownerKey.length < 10 || s.ownerKey.length > 80) return null;
  if (typeof s.expiresAt !== "string") return null;
  return { token: s.token, ownerKey: s.ownerKey, expiresAt: s.expiresAt, appliedAt: typeof s.appliedAt === "string" ? s.appliedAt : undefined };
}

export async function shareCall<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(typeof data.error === "string" ? data.error : `Request failed (${res.status})`), { status: res.status });
  return data as T;
}

export const statusOf = (e: unknown): number | undefined => (e as { status?: number } | null)?.status;
export const messageOf = (e: unknown): string => (e instanceof Error ? e.message : "Something went wrong.");