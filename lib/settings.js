import { db } from './supabase.js';

export const KEYS = ['whatsapp_number', 'facebook_url', 'instagram_url'];
const HOSTS = { facebook_url: ['facebook.com', 'fb.com', 'fb.me'], instagram_url: ['instagram.com'] };

// Digits with country code, as wa.me expects. A 10-digit number is treated as Indian (+91).
// Returns '' for an empty value and null for an invalid one.
export function cleanWhatsApp(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (!/^\+?[\d\s()-]+$/.test(raw)) return null;
  let d = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 && !raw.startsWith('+')) d = '91' + d;
  return /^\d{10,15}$/.test(d) ? d : null;
}

// Only Facebook / Instagram addresses are accepted, so the redirect cannot be pointed elsewhere.
export function cleanSocialUrl(key, value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    url.protocol = 'https:';
    const ok = HOSTS[key].some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
    return ok && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export async function readSettings() {
  const { data, error } = await db.from('settings').select('key, value').in('key', KEYS);
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.key, r.value]));
}

// The number saved in the admin dashboard wins; WHATSAPP_NUMBER in Vercel is the fallback.
export async function publicSettings() {
  let saved = {};
  try { saved = await readSettings(); } catch (e) { console.error(e); }
  return {
    whatsapp_number: cleanWhatsApp(saved.whatsapp_number || process.env.WHATSAPP_NUMBER) || '',
    facebook_url: cleanSocialUrl('facebook_url', saved.facebook_url) || '',
    instagram_url: cleanSocialUrl('instagram_url', saved.instagram_url) || '',
  };
}
