import { db } from './supabase.js';
import { cleanContent, DEFAULTS, DEFAULT_ROOMS } from './content.js';

// Website content and uploaded photos live in one public Supabase Storage bucket, created on first use.
// Each save is a new file, so an old cached copy is never read back.
export const BUCKET = 'site';
const files = () => db.storage.from(BUCKET);
const noBucket = (e) => /bucket not found/i.test(String(e?.message || ''));
const newest = async (limit) => {
  // Do not depend on the storage API's ordering: sort the timestamp filenames ourselves.
  const { data, error } = await files().list('content', { limit: 1000 });
  if (error) throw error;
  return data
    .filter((f) => f.name.endsWith('.json'))
    .sort((a, b) => {
      const an = Number.parseInt(a.name, 10), bn = Number.parseInt(b.name, 10);
      if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return bn - an;
      return b.name.localeCompare(a.name);
    })
    .slice(0, limit);
};

export async function ensureBucket() {
  const { error } = await db.storage.createBucket(BUCKET, { public: true });
  if (error && !/already exists/i.test(error.message)) throw error;
}

export async function readContent() {
  let latest;
  try {
    [latest] = await newest(1);
  } catch (e) {
    if (noBucket(e)) return DEFAULTS; // bucket is created on the first save or upload
    throw e;
  }
  if (!latest) return DEFAULTS;
  const { data, error } = await files().download(`content/${latest.name}`);
  if (error) {
    if (noBucket(error)) return DEFAULTS;
    throw error;
  }
  return cleanContent(JSON.parse(await data.text()));
}

export async function writeContent(content) {
  await ensureBucket();
  const { error } = await files().upload(`content/${Date.now()}.json`, Buffer.from(JSON.stringify(content)), { contentType: 'application/json' });
  if (error) throw error;
  const old = (await newest(100)).slice(20); // keep the last 20 versions
  if (old.length) await files().remove(old.map((f) => `content/${f.name}`));
}

export async function readRooms() {
  const { data, error } = await db.from('rooms')
    .select('slug, name, description, capacity, price_per_night, image_url, active').order('sort_order');
  if (error) throw error;
  return data;
}

export async function readApprovedFeedback() {
  const { data, error } = await db.from('feedback')
    .select('id, guest_name, rating, experience, created_at')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(12);
  if (error) throw error;
  return data || [];
}

// For public pages: fall back to the defaults rather than fail.
export async function publicData() {
  let ok = true;
  const or = (fallback) => (e) => { console.error(e); ok = false; return fallback; };
  const [content, rooms, feedback] = await Promise.all([
    readContent().catch(or(DEFAULTS)),
    readRooms().catch(or(DEFAULT_ROOMS)),
    readApprovedFeedback().catch((e) => {
      // Keep the existing public site available until the additive feedback migration is run.
      if (!/feedback|schema cache|relation/i.test(String(e?.message || ''))) console.error(e);
      return [];
    }),
  ]);
  return { content, rooms: rooms.filter((r) => r.active), feedback, ok };
}
