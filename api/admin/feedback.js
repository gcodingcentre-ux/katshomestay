import { db } from '../../lib/supabase.js';
import { isAdmin } from '../../lib/auth.js';
import { allow, json, serverError } from '../../lib/http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ['pending', 'approved', 'rejected'];

// GET /api/admin/feedback -> all reviews; PATCH {id, status} -> moderate one review
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'PATCH'])) return;
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdmin(req)) return json(res, 401, { error: 'Not signed in.' });
  try {
    if (req.method === 'GET') {
      const { data, error } = await db.from('feedback')
        .select('id, guest_name, rating, experience, status, created_at')
        .order('created_at', { ascending: false }).limit(250);
      if (error) throw error;
      return json(res, 200, { feedback: data || [] });
    }
    const { id, status } = req.body ?? {};
    if (!UUID.test(String(id || '')) || !['approved', 'rejected'].includes(status)) {
      return json(res, 400, { error: 'Choose a review and approve or reject it.' });
    }
    const { data, error } = await db.from('feedback').update({ status })
      .eq('id', id).select('id, status').maybeSingle();
    if (error) throw error;
    if (!data) return json(res, 404, { error: 'Feedback not found.' });
    return json(res, 200, { feedback: data });
  } catch (e) {
    if (e?.code === '42P01' || e?.code === 'PGRST205' || /public\.feedback|table.+feedback/i.test(String(e?.message || ''))) {
      return json(res, 500, { error: 'Create the feedback table by running supabase/migrations/002_feedback.sql in the Supabase SQL Editor.' });
    }
    serverError(res, e, true);
  }
}
