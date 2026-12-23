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

/* Booking form */
const text = JSON.parse($('#messages').textContent);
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
  setMsg(esc(text.checking));
  try {
    const d = await api('/api/availability?' + new URLSearchParams({ room: f.room.value, check_in: f.in.value, check_out: f.out.value }));
    if (id !== seq) return;
    setMsg(esc(d.available ? text.available : text.unavailable), d.available ? 'ok' : 'bad');
  } catch (e) { if (id === seq) setMsg(esc(e.message), 'bad'); }
}
f.room.onchange = f.in.onchange = f.out.onchange = checkAvailability;

form.onsubmit = async (e) => {
  e.preventDefault();
  validateDates();
  if (!form.reportValidity()) return;
  const btn = $('.btn', form);
  btn.disabled = true;
  setMsg(esc(text.sending));
  try {
    const d = await api('/api/bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: f.name.value, phone: f.phone.value, room: f.room.value, check_in: f.in.value, check_out: f.out.value, guests: Number(f.guests.value), website: f.website.value }),
    });
    form.reset();
    setMsg(`${esc(text.thanksBefore)} <strong>${esc(d.reference)}</strong> ${esc(text.thanksAfter)}` +
      (d.whatsapp_url ? ` <a href="${esc(d.whatsapp_url)}" target="_blank" rel="noopener">${esc(text.whatsappLink)}</a>` : ''), 'ok');
  } catch (err) { setMsg(esc(err.message), 'bad'); }
  finally { btn.disabled = false; }
};

/* Room cards */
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

renderDots();
