import { timingSafeEqual } from 'node:crypto';
import { verifySession } from './session.js';

function safeEq(a, b) {
  const aa = Buffer.from(String(a ?? ''));
  const bb = Buffer.from(String(b ?? ''));
  return aa.length > 0 && aa.length === bb.length && timingSafeEqual(aa, bb);
}

export function isAdmin(req) {
  const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!given) return false;

  // 1) Signed session token (username/password login)
  if (given.includes('.') && verifySession(given)) return true;

  // 2) Legacy direct admin token
  const secret = process.env.ADMIN_TOKEN || '';
  if (secret.length >= 16 && safeEq(given, secret)) return true;

  return false;
}
