import { db } from '../../lib/supabase.js';
import { allow, json, serverError } from '../../lib/http.js';
import { signSession, getAdminCreds } from '../../lib/session.js';
import { clientKey, takeAttempt, clearAttempts } from '../../lib/ratelimit.js';
import { timingSafeEqual } from 'node:crypto';

function safeEq(a, b) {
  const aa = Buffer.from(String(a ?? ''));
  const bb = Buffer.from(String(b ?? ''));
  if (aa.length !== bb.length || aa.length === 0) return false;
  return timingSafeEqual(aa, bb);
}

// Vercel throws when the body is not valid JSON, so read it inside a try block.
function readBody(req) {
  try {
    const b = req.body ?? {};
    return typeof b === 'object' && b !== null ? b : null;
  } catch {
    return null;
  }
}

// The only login: ADMIN_USERNAME and ADMIN_PASSWORD from the Vercel environment variables.
export default async function handler(req, res) {
  if (!allow(req, res, ['POST'])) return;
  try {
    const body = readBody(req);
    if (!body) {
      console.warn('admin login: body was not JSON', req.headers['content-type'], req.headers['content-length']);
      return json(res, 400, { error: 'Enter your username and password.' });
    }
    const { username, password } = body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return json(res, 400, { error: 'Enter your username and password.' });
    }
    const creds = getAdminCreds();
    if (!creds.username || !creds.password) {
      return json(res, 500, { error: 'Set ADMIN_USERNAME and ADMIN_PASSWORD in the Vercel environment variables, then redeploy.' });
    }

    // Count the attempt before checking it, so parallel guesses cannot slip past the limit.
    const client = clientKey(req);
    const wait = takeAttempt(client);
    if (wait) {
      res.setHeader('Retry-After', wait);
      return json(res, 429, { error: `Too many sign-in attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` });
    }

    const u = username.trim();
    const okUser = safeEq(u, creds.username), okPass = safeEq(password, creds.password);
    if (!okUser || !okPass) return json(res, 401, { error: 'Wrong username or password.' });
    clearAttempts(client);

    const token = signSession(u);
    if (!token) return json(res, 500, { error: 'ADMIN_PASSWORD must be at least 8 characters.' });
    json(res, 200, { token, username: u });
  } catch (e) { serverError(res, e); }
}
