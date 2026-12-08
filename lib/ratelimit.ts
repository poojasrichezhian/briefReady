// Best-effort per-IP limit (per server instance). Protects the AI quota
// from accidental loops; not a security boundary.
const hits = new Map<string, number[]>();

export function allow(ip: string, limit = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return true;
}
