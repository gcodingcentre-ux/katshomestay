import { db } from '../../lib/supabase.js';
import { isAdmin } from '../../lib/auth.js';
import { allow, json, serverError } from '../../lib/http.js';
import { checkContent, isImage } from '../../lib/content.js';
import { readContent, writeContent, readRooms } from '../../lib/store.js';
import { renderPage } from '../../lib/render.js';

function checkRooms(input) {
  if (!Array.isArray(input) || input.length > 30) return { error: 'Invalid rooms.' };
  const rooms = [];
  for (const [i, r] of input.entries()) {
    const name = String(r?.name ?? '').trim().slice(0, 80);
    const capacity = Number(r?.capacity);
    const price = String(r?.price_per_night ?? '').trim();
    if (!name) return { error: `Room ${i + 1} needs a name.` };
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) return { error: `${name}: guests must be a whole number from 1 to 20.` };
    if (price && !(Number(price) > 0 && Number(price) < 1e7)) return { error: `${name}: enter the price as a number, or leave it blank.` };
    if (r.image_url && !isImage(r.image_url)) return { error: `${name}: upload the photo again.` };
    rooms.push({ slug: String(r.slug ?? ''), name, description: String(r.description ?? '').slice(0, 600), capacity,
      price_per_night: price ? Number(price) : null, image_url: r.image_url || null, active: r.active !== false, sort_order: i + 1 });
  }
  return { rooms };
}

// Rooms are never deleted, because bookings point at them. Unticking "Show on website" hides one.
async function saveRooms(rooms) {
  const taken = new Set((await readRooms()).map((r) => r.slug));
  for (const { slug, ...room } of rooms) {
    if (slug && taken.has(slug)) {
      const { error } = await db.from('rooms').update(room).eq('slug', slug);
      if (error) throw error;
      continue;
    }
    const base = room.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'room';
    let fresh = base;
    for (let n = 2; taken.has(fresh); n++) fresh = `${base}-${n}`;
    taken.add(fresh);
    const { error } = await db.from('rooms').insert({ slug: fresh, ...room });
    if (error) throw error;
  }
}

// GET  /api/admin/content                     -> { content, rooms }
// PUT  /api/admin/content { content, rooms }  -> save and publish
// POST /api/admin/content { content, rooms }  -> { html } preview, nothing is saved
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'PUT', 'POST'])) return;
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdmin(req)) return json(res, 401, { error: 'Not signed in.' });
  try {
    if (req.method === 'GET') return json(res, 200, { content: await readContent(), rooms: await readRooms() });

    const c = checkContent(req.body?.content);
    const r = checkRooms(req.body?.rooms);
    if (c.error || r.error) return json(res, 400, { error: c.error || r.error });

    if (req.method === 'POST') return json(res, 200, { html: renderPage(c.content, r.rooms.filter((x) => x.active)) });

    await saveRooms(r.rooms);
    await writeContent(c.content);
    json(res, 200, { content: c.content, rooms: await readRooms() });
  } catch (e) { serverError(res, e, true); }
}
