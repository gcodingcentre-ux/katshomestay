import crypto from 'node:crypto';

const SECRET = () =>
  process.env.ADMIN_SESSION_SECRET ||
  process.env.ADMIN_TOKEN ||
  process.env.ADMIN_PASSWORD ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  '';

function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function b64urlDec(s) { try { return Buffer.from(s, 'base64url').toString('utf8'); } catch { return ''; } }

export function signSession(username) {
  const secret = SECRET();
  if (!secret || secret.length < 8) return null;
  const payload = b64url(JSON.stringify({ u: String(username || 'admin'), exp: Date.now() + 7 * 24 * 3600 * 1000 }));
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token) {
  try {
    const secret = SECRET();
    if (!secret || !token || typeof token !== 'string') return false;
    const dot = token.lastIndexOf('.');
    if (dot <= 0) return false;
    const payload = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const a = Buffer.from(sig), b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const data = JSON.parse(b64urlDec(payload) || 'null');
    return !!(data && typeof data.u === 'string' && typeof data.exp === 'number' && data.exp > Date.now());
  } catch { return false; }
}

export function getAdminCreds() {
  const username = process.env.ADMIN_USERNAME || process.env.ADMIN_USER || process.env.ADMIN_EMAIL || '';
  const password = process.env.ADMIN_PASSWORD || process.env.ADMIN_PASS || '';
  return { username, password };
}
