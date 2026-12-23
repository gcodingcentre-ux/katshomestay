import { allow, serverError } from '../lib/http.js';
import { publicSettings } from '../lib/settings.js';

const GREETING = 'Hello Kat Homestays, I would like to know about your rooms.';

// GET /api/go?to=whatsapp|facebook|instagram -> redirects to the address saved in the admin dashboard.
export default async function handler(req, res) {
  if (!allow(req, res, ['GET'])) return;
  try {
    const s = await publicSettings();
    const target = {
      whatsapp: s.whatsapp_number && `https://wa.me/${s.whatsapp_number}?text=${encodeURIComponent(GREETING)}`,
      facebook: s.facebook_url,
      instagram: s.instagram_url,
    }[req.query.to];
    res.setHeader('Cache-Control', 'no-store'); // a change in the dashboard applies at once
    res.setHeader('Location', target || '/#reach'); // not set yet: show the contact section
    res.status(302).end();
  } catch (e) { serverError(res, e); }
}
