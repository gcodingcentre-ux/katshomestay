import { createClient } from '@supabase/supabase-js';

// Server-side only. The service role key bypasses RLS, so never expose it to the browser.
export const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
