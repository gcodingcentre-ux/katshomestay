import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './supabase.js';

const scrypt = promisify(scryptCallback);
const TABLE_ID = 1;

export function safeTextEqual(first, second) {
  const a = Buffer.from(String(first ?? ''));
  const b = Buffer.from(String(second ?? ''));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export function missingCredentialTable(error) {
  return error?.code === '42P01' || error?.code === 'PGRST205' || /relation .*admin_credentials.* does not exist|schema cache.*admin_credentials|table.*admin_credentials.*not exist/i.test(String(error?.message || ''));
}

export async function readAdminCredential() {
  try {
    const { data, error } = await db.from('admin_credentials')
      .select('username, password_salt, password_hash').eq('id', TABLE_ID).maybeSingle();
    if (error) throw error;
    return { available: true, record: data || null };
  } catch (error) {
    if (missingCredentialTable(error)) return { available: false, record: null };
    throw error;
  }
}

export async function passwordRecord(username, password) {
  const salt = randomBytes(16).toString('base64url');
  const key = await scrypt(password, salt, 64);
  return { id: TABLE_ID, username, password_salt: salt, password_hash: Buffer.from(key).toString('base64url'), updated_at: new Date().toISOString() };
}

export async function matchesPassword(password, record) {
  if (!record?.password_salt || !record?.password_hash) return false;
  const candidate = Buffer.from(await scrypt(password, record.password_salt, 64));
  let expected;
  try { expected = Buffer.from(record.password_hash, 'base64url'); } catch { return false; }
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function savePasswordRecord(username, password) {
  const record = await passwordRecord(username, password);
  const { error } = await db.from('admin_credentials').upsert(record, { onConflict: 'id' });
  if (error) throw error;
}
