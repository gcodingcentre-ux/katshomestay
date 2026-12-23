const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (url, opts) => {
  const r = await fetch(url, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
  return d;
};

/* Menu */
const menu = $('#menu'), links = $('#links');
const toggle = (o) => { links.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
menu.onclick = () => toggle(!links.classList.contains('open'));
links.onclick = () => toggle(false);

/* Getting-here tabs */
const tabs = document.querySelectorAll('[data-info]');
const show = (b) => { tabs.forEach((t) => t.setAttribute('aria-pressed', t === b)); $('#info').textContent = b.dataset.info; };
tabs.forEach((t) => (t.onclick = () => show(t)));
show(tabs[0]);

/* Booking form */
const form = $('#book'), msg = $('#msg'), f = form.elements;
const setMsg = (html, cls = '') => { msg.className = 'wrap ' + cls; msg.innerHTML = html; };
const today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10); // today in India
f.in.min = f.out.min = today;
const validateDates = () => f.out.setCustomValidity(f.out.value && f.out.value <= f.in.value ? 'Choose a check-out date after check-in.' : '');

let seq = 0;
async function checkAvailability() {
  validateDates();
  if (!f.in.value || !f.out.value || f.out.value <= f.in.value) return;
  const id = ++seq;
  setMsg('Checking availability…');
  try {
    const d = await api('/api/availability?' + new URLSearchParams({ room: f.room.value, check_in: f.in.value, check_out: f.out.value }));
    if (id !== seq) return;
    setMsg(d.available ? 'Good news, this room is free for those dates.' : 'Sorry, this room is booked for those dates. Try other dates or another room.', d.available ? 'ok' : 'bad');
  } catch (e) { if (id === seq) setMsg(esc(e.message), 'bad'); }
}
f.room.onchange = f.in.onchange = f.out.onchange = checkAvailability;

form.onsubmit = async (e) => {
  e.preventDefault();
  validateDates();
  if (!form.reportValidity()) return;
  const btn = $('.btn', form);
  btn.disabled = true;
  setMsg('Sending your request…');
  try {
    const d = await api('/api/bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: f.name.value, phone: f.phone.value, room: f.room.value, check_in: f.in.value, check_out: f.out.value, guests: Number(f.guests.value), website: f.website.value }),
    });
    form.reset();
    setMsg(`Thank you! Request <strong>${esc(d.reference)}</strong> received. We will confirm shortly.` +
      (d.whatsapp_url ? ` <a href="${esc(d.whatsapp_url)}" target="_blank" rel="noopener">Message us on WhatsApp</a>` : ''), 'ok');
  } catch (err) { setMsg(esc(err.message), 'bad'); }
  finally { btn.disabled = false; }
};

/* Display overrides for rooms, saved by the admin content editor. */
const saved = JSON.parse($('#room-content')?.textContent || '{}');
const withSaved = (room) => ({ ...room, ...(saved.rooms?.[room.slug] || {}) });

/* Rooms: loaded from the database. The cards already in the HTML are the fallback if the API is down. */
const cards = $('.cards'), dots = $('.dots');
const markDots = () => {
  const max = cards.scrollWidth - cards.clientWidth, n = dots.children.length;
  const i = max > 0 ? Math.round((cards.scrollLeft / max) * (n - 1)) : 0;
  [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
};
const renderDots = () => {
  dots.innerHTML = [...cards.children].map((_, i) => `<button aria-label="Show room ${i + 1}"></button>`).join('');
  markDots();
};
dots.onclick = (e) => {
  const i = [...dots.children].indexOf(e.target);
  if (i >= 0) cards.scrollTo({ left: ((cards.scrollWidth - cards.clientWidth) * i) / Math.max(dots.children.length - 1, 1), behavior: 'smooth' });
};
cards.onscroll = markDots;
cards.onclick = (e) => { const a = e.target.closest('[data-room]'); if (a) f.room.value = a.dataset.room; };

(async () => {
  try {
    const { rooms } = await api('/api/rooms');
    if (!rooms.length) return;
    const list = rooms.map(withSaved);
    cards.innerHTML = list.map((r) => `<article class="card"><img class="photo" src="${esc(r.image_url || '/images/hero.jpg')}" alt="${esc(r.name)}" loading="lazy"><div><h3>${esc(r.name)}</h3><p>${esc(r.description)}</p>${r.price_per_night ? `<p class="price">From ₹${Number(r.price_per_night).toLocaleString('en-IN')} / night</p>` : ''}<a class="btn" href="#book" data-room="${esc(r.slug)}">${esc(saved.button || 'Book this room')}</a></div></article>`).join('');
    f.room.innerHTML = list.map((r) => `<option value="${esc(r.slug)}">${esc(r.name)}</option>`).join('');
  } catch { /* keep the static cards */ }
  renderDots();
})();
