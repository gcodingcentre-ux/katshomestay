(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const cfg = JSON.parse($('#katConfig')?.textContent || '{}');
  const m = cfg.messages || {};
  const f = cfg.form || {};

  // Accessible mobile navigation.
  const menu = $('#menu'), links = $('#links');
  if (menu && links) {
    const closeMenu = () => {
      links.classList.remove('open');
      menu.setAttribute('aria-expanded', 'false');
    };
    menu.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  // Room cards take guests straight to the booking planner with that room selected.
  const roomSelect = $('select[name="room"]');
  const guestSelect = $('select[name="guests"]');
  const updateGuestOptions = () => {
    if (!roomSelect || !guestSelect) return;
    const option = roomSelect.selectedOptions[0];
    const max = Math.max(1, Number(option?.dataset.capacity) || 1);
    [...guestSelect.options].forEach((item) => { item.disabled = Number(item.value) > max; });
    if (Number(guestSelect.value) > max) guestSelect.value = String(max);
  };
  document.querySelectorAll('[data-room]').forEach((link) => {
    link.addEventListener('click', () => {
      if (roomSelect) roomSelect.value = link.dataset.room;
      updateGuestOptions();
    });
  });
  updateGuestOptions();

  // Arrival location tabs update their description without leaving the page.
  const info = $('#info');
  document.querySelectorAll('.tabs button').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.tabs button').forEach((tab) => tab.setAttribute('aria-pressed', String(tab === button)));
      if (info) info.textContent = button.dataset.info || '';
    });
  });

  // Accessible photo viewer with keyboard and button navigation.
  const galleryItems = [...document.querySelectorAll('.gallery-item')];
  const lightbox = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  const lbClose = $('#lbClose'), lbPrev = $('#lbPrev'), lbNext = $('#lbNext');
  let imageIndex = 0;
  const showImage = (index) => {
    if (!galleryItems.length || !lbImg || !lbCap) return;
    imageIndex = (index + galleryItems.length) % galleryItems.length;
    const image = galleryItems[imageIndex].querySelector('img');
    if (!image) return;
    lbImg.src = image.src;
    lbImg.alt = image.alt || '';
    lbCap.textContent = image.alt || '';
  };
  galleryItems.forEach((figure, index) => {
    const open = () => {
      if (!lightbox) return;
      showImage(index);
      lightbox.showModal();
    };
    figure.addEventListener('click', open);
    figure.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
    });
  });
  lbPrev?.addEventListener('click', () => showImage(imageIndex - 1));
  lbNext?.addEventListener('click', () => showImage(imageIndex + 1));
  lbClose?.addEventListener('click', () => lightbox?.close());
  lightbox?.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
  lightbox?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') showImage(imageIndex - 1);
    if (event.key === 'ArrowRight') showImage(imageIndex + 1);
  });

  // Two-step booking: first check dates in Supabase, then collect guest details and save the request.
  const form = $('#book'), msg = $('#msg');
  if (!form || !msg) return;

  const checkInField = form.elements.namedItem('in');
  const checkOutField = form.elements.namedItem('out');
  const nameField = form.elements.namedItem('name');
  const phoneField = form.elements.namedItem('phone');
  const guestFields = $('#guestFields');
  const stayStep = $('#stayStep'), guestStep = $('#guestStep');
  const submitButton = $('#bookingSubmit');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const datePlusOne = (date) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  };

  if (checkInField && checkOutField) {
    checkInField.min = today;
    checkOutField.min = datePlusOne(today);
    checkInField.addEventListener('change', () => {
      checkOutField.min = datePlusOne(checkInField.value || today);
      if (checkOutField.value && checkOutField.value < checkOutField.min) checkOutField.value = checkOutField.min;
    });
  }

  let stage = 'stay';
  const setStatus = (text, kind = '') => {
    msg.className = `booking-status ${kind}`.trim();
    msg.replaceChildren(document.createTextNode(text));
  };
  const setStage = (next) => {
    stage = next;
    const details = next === 'guest';
    guestFields.hidden = !details;
    nameField.required = details;
    phoneField.required = details;
    stayStep?.setAttribute('aria-current', details ? 'false' : 'step');
    guestStep?.setAttribute('aria-current', details ? 'step' : 'false');
    submitButton.innerHTML = details
      ? `${escapeHtml(f.sendButton || 'Continue to WhatsApp')} <span aria-hidden="true">→</span>`
      : `${escapeHtml(f.button || 'Check availability')} <span aria-hidden="true">→</span>`;
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const resetAvailability = () => {
    if (stage === 'guest') {
      setStage('stay');
      setStatus('');
    }
  };
  [roomSelect, guestSelect, checkInField, checkOutField].forEach((field) => field?.addEventListener('change', resetAvailability));
  setStage('stay');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (data.get('website')) return;
    if (!form.reportValidity()) return;

    const roomSlug = String(data.get('room') || '');
    const roomName = roomSelect?.selectedOptions[0]?.textContent || roomSlug;
    const checkIn = String(data.get('in') || '');
    const checkOut = String(data.get('out') || '');
    const guests = String(data.get('guests') || '1');
    const stay = { room: roomSlug, check_in: checkIn, check_out: checkOut, guests };
    submitButton.disabled = true;

    try {
      if (stage === 'stay') {
        setStatus(m.checking || 'Checking your dates…');
        const availabilityResponse = await fetch(`/api/availability?room=${encodeURIComponent(roomSlug)}&check_in=${encodeURIComponent(checkIn)}&check_out=${encodeURIComponent(checkOut)}`);
        const availability = await availabilityResponse.json().catch(() => ({}));
        if (!availabilityResponse.ok) throw new Error(availability.error || 'Could not check these dates. Please try again.');
        if (!availability.available) {
          setStatus(m.unavailable || 'These dates are unavailable. Please choose another stay.', 'bad');
          return;
        }
        setStage('guest');
        setStatus(m.available || 'These dates are available. Tell us how to reach you.');
        nameField.focus({ preventScroll: true });
        guestFields.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const name = String(data.get('name') || '').trim();
      const phone = String(data.get('phone') || '').trim();
      setStatus(m.sending || 'Saving your request…');
      const bookingResponse = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...stay, name, phone }),
      });
      const booking = await bookingResponse.json().catch(() => ({}));
      if (!bookingResponse.ok) throw new Error(booking.error || 'Your request could not be saved. Please try again.');

      const reference = String(booking.reference || booking.id || booking.ref || '').slice(0, 8).toUpperCase();
      const summary = [
        `Hello ${cfg.siteName || 'Kat Homestays'}, I am ${name}.`,
        `Booking request ${reference || 'NEW'}: ${roomName}`,
        `${checkIn} to ${checkOut} (${guests} guest${guests === '1' ? '' : 's'}).`,
        `Phone / WhatsApp: ${phone}`,
      ].join('\n');
      const whatsappUrl = booking.whatsapp_url || (cfg.whatsapp
        ? `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(summary)}`
        : '/api/go?to=whatsapp');

      setStatus(`${m.thanksBefore || 'Your request'} ${reference} ${m.thanksAfter || 'has been saved.'}`, 'ok');
      const link = document.createElement('a');
      link.href = whatsappUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = m.whatsappLink || 'Open WhatsApp to message your hosts';
      msg.append(' ', link);
      form.querySelectorAll('fieldset, .booking-actions, .booking-progress').forEach((element) => { element.hidden = true; });
      form.dataset.complete = 'true';
    } catch (error) {
      setStatus(error.message || 'Could not submit your request.', 'bad');
    } finally {
      submitButton.disabled = false;
    }
  });
})();
