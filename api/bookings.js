import { db } from '../lib/supabase.js';
import { allow, json, serverError } from '../lib/http.js';
import { checkStay, cleanPhone, nightsBetween } from '../lib/validate.js';
import { roomBySlug, isFree } from '../lib/rooms.js';
import { readContent } from '../lib/store.js';

// POST /api/bookings  { name, phone, room, check_in, check_out, guests, website }
export default async function handler(req, res) {
  if (!allow(req, res, ['POST'])) return;
  try {
    const b = req.body && typeof req.body === 'object' ? req.body : {};
    if (b.website) return json(res, 200, { reference: 'OK', whatsapp_url: null }); // honeypot: bots fill this

    const name = String(b.name ?? '').trim();
    const phone = cleanPhone(b.phone);
    const guests = Number.parseInt(b.guests, 10);
    if (name.length < 2 || name.length > 80) return json(res, 400, { error: 'Please enter your name.' });
    if (!phone) return json(res, 400, { error: 'Please enter a valid phone number.' });
    const problem = checkStay(b.check_in, b.check_out);
    if (problem) return json(res, 400, { error: problem });

    const room = await roomBySlug(b.room);
    if (!room) return json(res, 404, { error: 'Room not found.' });
    if (!Number.isInteger(guests) || guests < 1 || guests > room.capacity)
      return json(res, 400, { error: `The ${room.name} sleeps up to ${room.capacity} guests.` });
    if (!(await isFree(room.id, b.check_in, b.check_out)))
      return json(res, 409, { error: 'Sorry, that room is booked for those dates.' });

    const { data, error } = await db.from('bookings')
      .insert({ room_id: room.id, guest_name: name, phone, guests, check_in: b.check_in, check_out: b.check_out })
      .select('id').single();
    if (error?.code === '23P01') return json(res, 409, { error: 'Those dates were just taken. Please try other dates.' });
    if (error) throw error;

    const reference = data.id.slice(0, 8).toUpperCase();
    const content = await readContent().catch(() => null); // the booking is already saved
    const n = content?.contact?.whatsapp || '';
    const greeting = content?.contact?.whatsappGreeting || `Hello ${content?.site?.name || 'Kat Homestays'}, I am ${name}.`;
    const text = `${greeting}\nBooking request ${reference}: ${room.name}, ${b.check_in} to ${b.check_out} (${nightsBetween(b.check_in, b.check_out)} nights), ${guests} guest(s).\nPhone / WhatsApp: ${phone}`;
    json(res, 201, { reference, whatsapp_url: n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null });
  } catch (e) { serverError(res, e); }
}
