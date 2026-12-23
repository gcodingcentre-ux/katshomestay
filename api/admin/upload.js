import { randomUUID } from 'node:crypto';
import { db } from '../../lib/supabase.js';
import { isAdmin } from '../../lib/auth.js';
import { allow, json, serverError } from '../../lib/http.js';
import { BUCKET, ensureBucket } from '../../lib/store.js';

// The file type is read from the first bytes, not from what the browser claims.
const TYPES = [
  ['jpg', 'image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['png', 'image/png', (b) => b.subarray(0, 4).toString('hex') === '89504e47'],
  ['webp', 'image/webp', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
];

// POST /api/admin/upload { data: base64 } -> { url }
export default async function handler(req, res) {
  if (!allow(req, res, ['POST'])) return;
  if (!isAdmin(req)) return json(res, 401, { error: 'Not signed in.' });
  try {
    const bytes = Buffer.from(String(req.body?.data ?? ''), 'base64');
    const type = TYPES.find(([, , is]) => is(bytes));
    if (!type || bytes.length > 3 * 1024 * 1024) return json(res, 400, { error: 'Upload a JPG, PNG or WebP photo under 3 MB.' });
    await ensureBucket();
    const path = `uploads/${randomUUID()}.${type[0]}`;
    const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type[1], cacheControl: '31536000' });
    if (error) throw error;
    json(res, 201, { url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl });
  } catch (e) { serverError(res, e, true); }
}
