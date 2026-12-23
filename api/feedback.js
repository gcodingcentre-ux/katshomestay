import { db } from '../lib/supabase.js';
import { allow, json, serverError } from '../lib/http.js';
import { clientKey } from '../lib/ratelimit.js';
import { readApprovedFeedback } from '../lib/store.js';

const submissions = new Map();
const WINDOW = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimited(req) {
  const now = Date.now();
  for (const [key, item] of submissions) if (item.until <= now) submissions.delete(key);
  const key = clientKey(req);
  const item = submissions.get(key);
  if (item && item.until > now && item.count >= MAX_PER_WINDOW) return true;
  if (item && item.until > now) item.count++;
  else submissions.set(key, { count: 1, until: now + WINDOW });
  return false;
}

export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'POST'])) return;
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return json(res, 200, { feedback: await readApprovedFeedback() });
    if (rateLimited(req)) return json(res, 429, { error: 'Please wait a while before sending more feedback.' });

    const name = String(req.body?.name ?? '').trim();
    const experience = String(req.body?.experience ?? '').trim();
    const rating = Number(req.body?.rating);
    if (name.length < 2 || name.length > 80) return json(res, 400, { error: 'Please enter your name (2–80 characters).' });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return json(res, 400, { error: 'Please choose a star rating from 1 to 5.' });
    if (experience.length < 15 || experience.length > 1200) return json(res, 400, { error: 'Please write 15–1,200 characters about your experience.' });

    const { error } = await db.from('feedback').insert({ guest_name: name, rating, experience, status: 'pending' });
    if (error) throw error;
    return json(res, 202, { message: 'Thank you. Your feedback has been sent to our hosts for review.' });
  } catch (e) {
    if (e?.code === '42P01' || e?.code === 'PGRST205' || /public\.feedback|table.+feedback/i.test(String(e?.message || ''))) {
      return json(res, 503, { error: 'Feedback is not set up yet. Please try again later.' });
    }
    serverError(res, e);
  }
}
