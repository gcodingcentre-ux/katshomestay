(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const cfg = JSON.parse($('#katConfig')?.textContent || '{}');
  const m = cfg.messages || JSON.parse($('#messages')?.textContent || '{}');

  // Mobile nav
  const menu = $('#menu'), links = $('#links');
  if (menu && links) {
    menu.onclick = () => {
      const open = links.classList.toggle('open');
      menu.setAttribute('aria-expanded', open);
    };
  }

  // Room card quick-select
  document.querySelectorAll('[data-room]').forEach((a) => {
    a.addEventListener('click', () => {
      const sel = $('select[name="room"]');
      if (sel) sel.value = a.dataset.room;
    });
  });

  // Getting here tabs
  const info = $('#info');
  document.querySelectorAll('.tabs button').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.tabs button').forEach((t) => t.setAttribute('aria-pressed', t === b));
      if (info) info.textContent = b.dataset.info || '';
    };
  });

  // Lightbox gallery
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbClose = $('#lbClose');
  document.querySelectorAll('.gallery figure').forEach((fig) => {
    const open = () => {
      const img = fig.querySelector('img');
      if (!img || !lb) return;
      lbImg.src = img.src;
      lbImg.alt = img.alt || '';
      lbCap.textContent = img.alt || '';
      lb.showModal();
    };
    fig.onclick = open;
    fig.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
  if (lbClose && lb) lbClose.onclick = () => lb.close();
  if (lb) lb.onclick = (e) => { if (e.target === lb) lb.close(); };

  // Booking form with WhatsApp handoff
  const form = $('#book'), msg = $('#msg');
  if (!form || !msg) return;

  const setMsg = (html, cls = '') => { msg.className = 'wrap ' + cls; msg.innerHTML = html; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (fd.get('website')) return;
    const roomSlug = fd.get('room');
    const roomName = form.querySelector(`option[value="${roomSlug}"]`)?.textContent || roomSlug;
    const checkIn = fd.get('in');
    const checkOut = fd.get('out');
    const guests = fd.get('guests');
    const name = fd.get('name');
    const phone = fd.get('phone');

    setMsg(m.checking || 'Checking availability…');
    try {
      const avRes = await fetch(`/api/availability?room=${encodeURIComponent(roomSlug)}&check_in=${encodeURIComponent(checkIn)}&check_out=${encodeURIComponent(checkOut)}`);
      const av = await avRes.json().catch(() => ({}));
      if (avRes.ok && av.available === false) {
        return setMsg(m.unavailable || 'Sorry, this room is booked for those dates.', 'bad');
      }

      setMsg(m.sending || 'Sending your request…');
      const bkRes = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, room: roomSlug, check_in: checkIn, check_out: checkOut, guests })
      });
      const bk = await bkRes.json().catch(() => ({}));
      if (!bkRes.ok) throw new Error(bk.error || 'Booking request failed.');

      const ref = String(bk.reference || bk.id || bk.ref || '').slice(0, 8).toUpperCase();
      const summary = `Hello ${cfg.siteName || 'Kat Homestays'},%0ARequest Ref: ${ref || 'NEW'}%0AGuest: ${encodeURIComponent(name)}%0APhone: ${encodeURIComponent(phone)}%0ARoom: ${encodeURIComponent(roomName)}%0ADates: ${checkIn} to ${checkOut}%0AGuests: ${guests}`;
      const waUrl = bk.whatsapp_url || (cfg.whatsapp
        ? `https://wa.me/${cfg.whatsapp}?text=${summary}`
        : '/api/go?to=whatsapp');

      setMsg(`${m.thanksBefore || 'Thank you! Request'} <strong>${ref}</strong> ${m.thanksAfter || 'received.'} <a href="${waUrl}" target="_blank" rel="noopener">${m.whatsappLink || 'Message us on WhatsApp'}</a>`, 'ok');
    } catch (err) {
      setMsg(err.message || 'Could not submit request.', 'bad');
    }
  });
})();
