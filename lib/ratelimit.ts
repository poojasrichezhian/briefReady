// Best-effort protection for the AI quota. It is per server instance (serverless
// instances do not share memory), so it stops loops and casual abuse; it is not
// a security boundary. For a real deployment, back it with Upstash/Vercel KV.
const hits = new Map<string, number[]>();
const MAX_KEYS = 5000;

export function allow(ip: string, limit = 20, windowMs = 60_000, now = Date.now()): boolean {
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.delete(ip); // re-insert below so the busiest keys count as most recent
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.delete(ip);
  hits.set(ip, list);
  // Evict the least recently used keys, never everyone at once.
  while (hits.size > MAX_KEYS) {
    const oldest = hits.keys().next().value;
    if (oldest === undefined) break;
    hits.delete(oldest);
  }
  return true;
}

/** A cap on AI calls per UTC day, so a burst of visitors cannot drain a free Gemini key. */
let day = "";
let used = 0;
export function aiBudgetLeft(limit = Number(process.env.AI_DAILY_LIMIT) || 400, now = new Date()): boolean {
  const today = now.toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    used = 0;
  }
  if (used >= limit) return false;
  used++;
  return true;
}

export function resetLimits() {
  hits.clear();
  day = "";
  used = 0;
}
