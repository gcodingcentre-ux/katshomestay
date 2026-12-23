// Login attempt limiter. Counts are kept in memory, so they apply per serverless instance and reset
// on a cold start. Add a Vercel Firewall rate limit rule (see README) for a limit across instances.
const WINDOW = 15 * 60 * 1000;
const MAX = 5;
const hits = new Map(); // client address -> { count, until }

export const clientKey = (req) =>
  String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

// Records an attempt. Returns 0 if it may proceed, otherwise the seconds left to wait.
export function takeAttempt(key, now = Date.now()) {
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
  let h = hits.get(key);
  if (!h || h.until <= now) hits.set(key, (h = { count: 0, until: now + WINDOW }));
  if (h.count >= MAX) return Math.ceil((h.until - now) / 1000);
  h.count++;
  return 0;
}

export const clearAttempts = (key) => hits.delete(key);
