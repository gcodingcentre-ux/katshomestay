import { allow, json, serverError } from '../lib/http.js';
import { checkStay } from '../lib/validate.js';
import { roomBySlug, isFree } from '../lib/rooms.js';

// GET /api/availability?room=slug&check_in=YYYY-MM-DD&check_out=YYYY-MM-DD
export default async function handler(req, res) {
  if (!allow(req, res, ['GET'])) return;
  try {
    const { room: slug, check_in: ci, check_out: co } = req.query;
    const problem = checkStay(ci, co);
    if (problem) return json(res, 400, { error: problem });
    const room = await roomBySlug(slug);
    if (!room) return json(res, 404, { error: 'Room not found.' });
    json(res, 200, { available: await isFree(room.id, ci, co) });
  } catch (e) { serverError(res, e); }
}
