import { db } from './supabase.js';

export async function roomBySlug(slug) {
  const { data, error } = await db
    .from('rooms').select('id, slug, name, capacity')
    .eq('slug', String(slug)).eq('active', true).maybeSingle();
  if (error) throw error;
  return data;
}

// A stay [checkIn, checkOut) overlaps another when it starts before that one ends and ends after it starts.
export async function isFree(roomId, checkIn, checkOut) {
  const { count, error } = await db
    .from('bookings').select('id', { count: 'exact', head: true })
    .eq('room_id', roomId).neq('status', 'cancelled')
    .lt('check_in', checkOut).gt('check_out', checkIn);
  if (error) throw error;
  return count === 0;
}
