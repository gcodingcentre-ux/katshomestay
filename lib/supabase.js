import { createClient } from '@supabase/supabase-js';

// Server-side only. The service role key bypasses RLS, so never expose it to the browser.
// Created on first use so a missing setting fails inside the API handler, not while the module loads.
const url = () => (process.env.SUPABASE_URL || '').trim();
const key = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
let client;

function connect() {
  if (client) return client;
  const u = url(), k = key();
  if (!u || /YOUR-PROJECT/i.test(u)) throw new Error('Set SUPABASE_URL in the Vercel environment variables, then redeploy.');
  if (!k || /your-service-role-key/i.test(k)) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY in the Vercel environment variables, then redeploy.');
  client = createClient(u, k, { auth: { persistSession: false } });
  return client;
}

export const db = new Proxy({}, {
  get(_, prop) {
    const c = connect();
    const value = c[prop];
    return typeof value === 'function' ? value.bind(c) : value;
  },
});
