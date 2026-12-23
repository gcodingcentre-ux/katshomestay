import { db } from '../../lib/supabase.js';
import { isAdmin } from '../../lib/auth.js';
import { allow, json, serverError } from '../../lib/http.js';

const STATUSES = ['pending', 'confirmed', 'cancelled'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET    /api/admin/bookings[?status=pending]   -> list
// PATCH  /api/admin/bookings {id, status}       -> confirm or cancel
// DELETE /api/admin/bookings?id=<id>            -> remove permanently
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'PATCH', 'DELETE'])) return;
  if (!isAdmin(req)) return json(res, 401, { error: 'Not signed in.' });
  try {
    if (req.method === 'GET') {
      let q = db.from('bookings')
        .select('id, guest_name, phone, guests, check_in, check_out, status, created_at, rooms(name)')
        .order('created_at', { ascending: false }).limit(200);
      if (STATUSES.includes(req.query.status)) q = q.eq('status', req.query.status);
      const { data, error } = await q;
      if (error) throw error;
      return json(res, 200, { bookings: data });
    }
    if (req.method === 'DELETE') {
      const id = req.query?.id || req.body?.id;
      if (typeof id !== 'string' || !UUID.test(id)) return json(res, 400, { error: 'Invalid request.' });
      const { data, error } = await db.from('bookings').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) return json(res, 404, { error: 'Booking not found.' });
      return json(res, 200, { deleted: true, id: data.id });
    }
    const { id, status } = req.body ?? {};
    if (typeof id !== 'string' || !UUID.test(id) || !STATUSES.includes(status)) return json(res, 400, { error: 'Invalid request.' });
    const { data, error } = await db.from('bookings').update({ status }).eq('id', id).select('id, status').maybeSingle();
    if (error?.code === '23P01') return json(res, 409, { error: 'Another booking now holds those dates.' });
    if (error) throw error;
    if (!data) return json(res, 404, { error: 'Booking not found.' });
    json(res, 200, { booking: data });
  } catch (e) { serverError(res, e, true); }
}

