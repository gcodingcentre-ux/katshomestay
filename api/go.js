import { allow, serverError } from '../lib/http.js';
import { readContent } from '../lib/store.js';

// GET /api/go?to=whatsapp|facebook|instagram -> redirects to the address saved in the admin dashboard.
export default async function handler(req, res) {
  if (!allow(req, res, ['GET'])) return;
  try {
    const { contact: c } = await readContent();
    const target = {
      whatsapp: c.whatsapp && `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(c.whatsappGreeting)}`,
      facebook: c.facebook,
      instagram: c.instagram,
    }[req.query.to];
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', target || '/#reach'); // not set yet: show the contact section
    res.status(302).end();
  } catch (e) { serverError(res, e); }
}
