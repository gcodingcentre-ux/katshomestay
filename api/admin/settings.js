import { db } from '../../lib/supabase.js';
import { isAdmin } from '../../lib/auth.js';
import { allow, json, serverError } from '../../lib/http.js';
import { KEYS, readSettings, cleanWhatsApp, cleanSocialUrl } from '../../lib/settings.js';

const INVALID = {
  whatsapp_number: 'Enter the WhatsApp number with country code, for example +91 98300 12345.',
  facebook_url: 'Enter a facebook.com link.',
  instagram_url: 'Enter an instagram.com link.',
};
const NO_TABLE = 'The settings table is missing. Run supabase/schema.sql in the Supabase SQL Editor, then try again.';

// GET /api/admin/settings -> current values
// PUT /api/admin/settings { whatsapp_number, facebook_url, instagram_url } -> save (blank clears)
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'PUT'])) return;
  if (!isAdmin(req)) return json(res, 401, { error: 'Not signed in.' });
  try {
    if (req.method === 'GET') return json(res, 200, { settings: await readSettings() });

    const body = req.body ?? {};
    const rows = [];
    for (const key of KEYS) {
      const value = key === 'whatsapp_number' ? cleanWhatsApp(body[key]) : cleanSocialUrl(key, body[key]);
      if (value === null) return json(res, 400, { error: INVALID[key] });
      rows.push({ key, value, updated_at: new Date().toISOString() });
    }
    const { error } = await db.from('settings').upsert(rows, { onConflict: 'key' });
    if (error) throw error;
    json(res, 200, { settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  } catch (e) {
    if (e?.code === '42P01' || e?.code === 'PGRST205') return json(res, 500, { error: NO_TABLE });
    serverError(res, e);
  }
}
