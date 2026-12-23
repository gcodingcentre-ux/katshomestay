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

async function checkEnv(username, password) {
  const { username: u, password: p } = getAdminCreds();
  if (!p) return null; // not configured
  if (u) return safeEq(username, u) && safeEq(password, p);
  return safeEq(password, p); // password-only config
}

async function checkSupabaseTable(username, password) {
  // Try common table/column shapes. Only succeeds if a matching row exists.
  const tables = ['admins', 'admin_users', 'admin', 'users', 'app_admins'];
  const userCols = ['username', 'email', 'user', 'name', 'admin_username', 'login'];
  const passCols = ['password', 'pass', 'admin_password', 'password_hash', 'secret'];
  for (const table of tables) {
    for (const userCol of userCols) {
      for (const passCol of passCols) {
        try {
          const { data, error } = await db.from(table).select(`${userCol}, ${passCol}`).eq(userCol, username).maybeSingle();
          if (error) continue; // table/column doesn't exist for this shape
          if (data) return safeEq(password, data[passCol]); // user found
        } catch { /* try next */ }
      }
    }
  }
  return null; // no matching table found
}

async function checkSupabaseAuth(username, password) {
  // If they created a Supabase Auth user (email + password)
  try {
    if (!username.includes('@')) return null;
    const { data, error } = await db.auth.signInWithPassword({ email: username, password });
    if (error || !data?.user) return false;
    return true;
  } catch { return null; }
}

export default async function handler(req, res) {
  if (!allow(req, res, ['POST'])) return;
  try {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return json(res, 400, { error: 'Enter your username and password.' });
    }
    const u = username.trim();

    // Count the attempt before checking it, so parallel guesses cannot slip past the limit.
    const client = clientKey(req);
    const wait = takeAttempt(client);
    if (wait) {
      res.setHeader('Retry-After', wait);
      return json(res, 429, { error: `Too many sign-in attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` });
    }

    // 1) Env vars (Vercel settings) - most explicit
    let ok = await checkEnv(u, password);

    // 2) Supabase table row (admin stored in DB table)
    if (ok === null) ok = await checkSupabaseTable(u, password);

    // 3) Supabase Auth user
    if (ok === null) ok = await checkSupabaseAuth(u, password);

    if (ok === null) {
      return json(res, 500, { error: 'Admin login is not configured. Set ADMIN_USERNAME and ADMIN_PASSWORD in Vercel env vars, or create an admin table in Supabase (username/password columns).' });
    }
    if (!ok) return json(res, 401, { error: 'Wrong username or password.' });

    clearAttempts(client);

    const token = signSession(u);
    if (!token) return json(res, 500, { error: 'Login is not configured (missing session secret). Set ADMIN_PASSWORD or ADMIN_TOKEN in Vercel.' });
    return json(res, 200, { token, username: u });
  } catch (e) { serverError(res, e); }
}
