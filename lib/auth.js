import { verifySession } from './session.js';

export function isAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  return !!token && verifySession(token);
}
