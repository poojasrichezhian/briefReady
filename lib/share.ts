// Client clarification link: a private, expiring page where the client answers the
// questions and approves the scope. Stored in Upstash Redis through its REST API.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Analysis } from "./types";
import { TOKEN_RE, type ClientViewData, type CreateResult, type OwnerViewData } from "./shareApi";

export const LINK_DAYS = 7;
export const KEEP_APPROVED_DAYS = 30;
export const MAX_QUESTIONS = 12;
export const MAX_ANSWER = 1000;
const DAY = 86_400_000;

export class ShareError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const gone = () => new ShareError(404, "This link has expired or does not exist.");

interface ShareRecord {
  v: 1;
  ownerHash: string; // sha-256 of the owner key; the key itself is never stored
  createdAt: string;
  expiresAt: string;
  projectType: string;
  brief: { label: string; value: string }[];
  questions: { id: string; text: string }[];
  answers: { id: string; text: string }[];
  answeredAt?: string;
  approvedAt?: string;
}

/* ---------- storage ---------- */

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new ShareError(503, "Client links are not set up on this server yet.");
  const unavailable = new ShareError(502, "The link service had a problem. Please try again.");
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw unavailable;
  }
  if (!res.ok) throw unavailable;
  const data = (await res.json().catch(() => null)) as { result?: unknown; error?: string } | null;
  if (!data || data.error) throw unavailable;
  return data.result;
}

const keyOf = (token: string) => `br:share:${token}`;

async function load(token: string): Promise<ShareRecord> {
  if (!TOKEN_RE.test(token)) throw gone();
  const raw = await redis(["GET", keyOf(token)]);
  if (typeof raw !== "string") throw gone();
  let rec: ShareRecord;
  try {
    rec = JSON.parse(raw) as ShareRecord;
  } catch {
    throw gone();
  }
  if (rec?.v !== 1 || !(Date.parse(rec.expiresAt) > Date.now())) throw gone();
  return rec;
}

async function save(token: string, rec: ShareRecord): Promise<void> {
  const secs = Math.max(1, Math.ceil((Date.parse(rec.expiresAt) - Date.now()) / 1000));
  await redis(["SET", keyOf(token), JSON.stringify(rec), "EX", secs]);
}

/* ---------- helpers ---------- */

const sha = (s: string) => createHash("sha256").update(s).digest();

function assertOwner(rec: ShareRecord, ownerKey: string) {
  const given = sha(ownerKey);
  const stored = Buffer.from(rec.ownerHash, "hex");
  if (stored.length !== given.length || !timingSafeEqual(given, stored)) {
    throw new ShareError(403, "You can only manage links you created in this browser.");
  }
}

function clientData(rec: ShareRecord): ClientViewData {
  return { brief: rec.brief, questions: rec.questions, answers: rec.answers, answeredAt: rec.answeredAt, approvedAt: rec.approvedAt, expiresAt: rec.expiresAt };
}

/* ---------- actions ---------- */

export async function createShare(a: Analysis, opts: { questionIds: string[]; tone: "formal" | "friendly" }): Promise<CreateResult> {
  const chosen = a.questions.filter((q) => opts.questionIds.includes(q.id)).slice(0, MAX_QUESTIONS);
  const now = Date.now();
  const token = randomBytes(24).toString("base64url");
  const ownerKey = randomBytes(24).toString("base64url");
  const rec: ShareRecord = {
    v: 1,
    ownerHash: sha(ownerKey).toString("hex"),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + LINK_DAYS * DAY).toISOString(),
    projectType: String(a.projectType).slice(0, 40),
    brief: a.brief.slice(0, 20).map((b) => ({ label: String(b.label).slice(0, 80), value: String(b.value ?? "").trim().slice(0, 500) })),
    questions: chosen.map((q) => ({ id: String(q.id).slice(0, 80), text: String(q.text[opts.tone]).slice(0, 500) })),
    answers: [],
  };
  await save(token, rec);
  return { token, ownerKey, expiresAt: rec.expiresAt };
}

export async function clientView(token: string): Promise<ClientViewData> {
  return clientData(await load(token));
}

export async function saveAnswers(token: string, answers: { id: string; text: string }[]): Promise<ClientViewData> {
  const rec = await load(token);
  if (rec.approvedAt) throw new ShareError(409, "This scope has already been approved, so the answers can no longer be changed.");
  const known = new Set(rec.questions.map((q) => q.id));
  const byId = new Map<string, { id: string; text: string }>();
  for (const a of answers) {
    const text = a.text.trim().slice(0, MAX_ANSWER);
    if (text && known.has(a.id)) byId.set(a.id, { id: a.id, text });
  }
  rec.answers = rec.questions.map((q) => byId.get(q.id)).filter((a): a is { id: string; text: string } => !!a);
  rec.answeredAt = new Date().toISOString();
  await save(token, rec);
  return clientData(rec);
}

export async function approveShare(token: string): Promise<ClientViewData> {
  const rec = await load(token);
  if (rec.approvedAt) return clientData(rec);
  if (rec.questions.length > 0 && !rec.answeredAt) throw new ShareError(409, "Please save your answers before approving.");
  const now = Date.now();
  rec.approvedAt = new Date(now).toISOString();
  rec.expiresAt = new Date(now + KEEP_APPROVED_DAYS * DAY).toISOString();
  await save(token, rec);
  return clientData(rec);
}

export async function ownerView(token: string, ownerKey: string): Promise<OwnerViewData> {
  const rec = await load(token);
  assertOwner(rec, ownerKey);
  const text = new Map(rec.questions.map((q) => [q.id, q.text]));
  const answers = rec.answers.map((a) => ({ id: a.id, question: text.get(a.id) ?? "", text: a.text }));
  return {
    status: rec.approvedAt ? "approved" : rec.answeredAt ? "answered" : "waiting",
    answers,
    unanswered: rec.questions.length - answers.length,
    answeredAt: rec.answeredAt,
    approvedAt: rec.approvedAt,
    expiresAt: rec.expiresAt,
  };
}

export async function revokeShare(token: string, ownerKey: string): Promise<void> {
  const rec = await load(token);
  assertOwner(rec, ownerKey);
  await redis(["DEL", keyOf(token)]);
}

/* ---------- limits (best effort, per server instance) ---------- */

const hits = new Map<string, number[]>();
let day = "";
let created = 0;

export function allowShare(ip: string, action: string, now = Date.now()): "ok" | "rate" | "daily" {
  const isCreate = action === "create";
  const today = new Date(now).toISOString().slice(0, 10);
  if (day !== today) {
    day = today;
    created = 0;
  }
  if (isCreate && created >= (Number(process.env.SHARE_DAILY_LIMIT) || 200)) return "daily";
  const k = `${ip}|${isCreate ? "c" : "o"}`;
  const recent = (hits.get(k) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= (isCreate ? 10 : 40)) {
    hits.set(k, recent);
    return "rate";
  }
  recent.push(now);
  hits.set(k, recent);
  if (isCreate) created++;
  if (hits.size > 5000) hits.clear();
  return "ok";
}

export function resetShareLimits() {
  hits.clear();
  day = "";
  created = 0;
}