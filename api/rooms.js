import { db } from '../lib/supabase.js';
import { allow, json, serverError } from '../lib/http.js';

// GET /api/rooms -> active rooms for the website
export default async function handler(req, res) {
  if (!allow(req, res, ['GET'])) return;
  try {
    const { data, error } = await db
      .from('rooms').select('slug, name, description, capacity, price_per_night, image_url')
      .eq('active', true).order('sort_order');
    if (error) throw error;
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    json(res, 200, { rooms: data });
  } catch (e) { serverError(res, e); }
}
