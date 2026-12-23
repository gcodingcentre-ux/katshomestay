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

  // The hero photo carousel advances automatically and remains fully keyboard controllable.
  const hero = $('.home-hero'), heroCursor = $('#heroBookCursor');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (hero) {
    const slides = [...hero.querySelectorAll('[data-hero-slide]')];
    const dots = [...hero.querySelectorAll('[data-hero-to]')];
    const previous = $('[data-hero-prev]', hero), next = $('[data-hero-next]', hero);
    let activeSlide = 0, carouselTimer;
    const showSlide = (index) => {
      activeSlide = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === activeSlide);
        slide.setAttribute('aria-hidden', String(i !== activeSlide));
      });
      dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === activeSlide)));
    };
    const stopCarousel = () => { clearInterval(carouselTimer); carouselTimer = undefined; };
    const startCarousel = () => {
      stopCarousel();
      if (slides.length > 1 && !reducedMotion && !document.hidden) carouselTimer = setInterval(() => showSlide(activeSlide + 1), 6500);
    };
    previous?.addEventListener('click', () => { showSlide(activeSlide - 1); startCarousel(); });
    next?.addEventListener('click', () => { showSlide(activeSlide + 1); startCarousel(); });
    dots.forEach((dot) => dot.addEventListener('click', () => { showSlide(Number(dot.dataset.heroTo)); startCarousel(); }));
    hero.addEventListener('pointerenter', stopCarousel);
    hero.addEventListener('pointerleave', startCarousel);
    hero.addEventListener('focusin', stopCarousel);
    hero.addEventListener('focusout', (event) => { if (!hero.contains(event.relatedTarget)) startCarousel(); });
    document.addEventListener('visibilitychange', () => document.hidden ? stopCarousel() : startCarousel());
    let touchStartX = 0;
    hero.addEventListener('touchstart', (event) => { touchStartX = event.changedTouches[0]?.clientX || 0; }, { passive: true });
    hero.addEventListener('touchend', (event) => {
      const distance = (event.changedTouches[0]?.clientX || 0) - touchStartX;
      if (Math.abs(distance) > 55 && slides.length > 1) { showSlide(activeSlide + (distance < 0 ? 1 : -1)); startCarousel(); }
    }, { passive: true });
    showSlide(0);
    startCarousel();
  }

  // The branded booking orb is active only inside each public page's hero.
  if (heroCursor && finePointer) {
    document.body.classList.add('book-cursor-enabled');
    const hideBookCursor = () => heroCursor.classList.remove('visible');
    document.addEventListener('pointermove', (event) => {
      const target = event.target;
      const pageHero = target instanceof Element ? target.closest('.page-hero') : null;
      const interactive = target instanceof Element && target.closest('a, button, input, textarea, select, [role="button"], [contenteditable="true"], .tuhin-panel, .lightbox');
      if (event.pointerType !== 'mouse' || !pageHero || interactive) { hideBookCursor(); return; }
      heroCursor.style.setProperty('--cursor-x', `${event.clientX}px`);
      heroCursor.style.setProperty('--cursor-y', `${event.clientY}px`);
      heroCursor.classList.add('visible');
    });
    document.addEventListener('pointerout', (event) => { if (!event.relatedTarget) hideBookCursor(); });
    window.addEventListener('blur', hideBookCursor);
    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('.page-hero') || target.closest('a, button, input, textarea, select, [role="button"], [contenteditable="true"], .tuhin-panel, .lightbox')) return;
      $('#book')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  // Bring every property photo in with a soft 3D reveal on desktop and mobile.
  const imageFrames = [...document.querySelectorAll('[data-image-tilt]')];
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const imageReveal = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('image-in-view');
        observer.unobserve(entry.target);
      });
    }, { threshold: .16 });
    imageFrames.forEach((frame) => imageReveal.observe(frame));
  } else imageFrames.forEach((frame) => frame.classList.add('image-in-view'));

  // Every property photo also gets a restrained pointer controlled 3D lift on desktop.
  if (finePointer && !reducedMotion) {
    imageFrames.forEach((frame) => {
      frame.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = frame.getBoundingClientRect();
        const x = (event.clientX - rect.left) / Math.max(1, rect.width) - .5;
        const y = (event.clientY - rect.top) / Math.max(1, rect.height) - .5;
        frame.style.setProperty('--tilt-x', `${(-y * 3.4).toFixed(2)}deg`);
        frame.style.setProperty('--tilt-y', `${(x * 4.2).toFixed(2)}deg`);
        frame.classList.add('image-motion-active');
      });
      frame.addEventListener('pointerleave', () => {
        frame.classList.remove('image-motion-active');
        frame.style.removeProperty('--tilt-x');
        frame.style.removeProperty('--tilt-y');
      });
    });
  }

  // Fine pointer devices get a restrained perspective tilt on room cards.
  if (finePointer && !reducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        card.classList.add('tilt-active');
        card.style.transform = `perspective(1000px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('tilt-active');
        card.style.transform = '';
      });
    });
  }

  // Room cards take guests straight to the booking planner with that room selected.
  const roomSelect = $('select[name="room"]');
  const guestSelect = $('select[name="guests"]');
  const roomCapacityNote = $('#roomCapacity');
  const updateGuestOptions = () => {
    if (!roomSelect || !guestSelect) return;
    const option = roomSelect.selectedOptions[0];
    const max = Math.min(20, Math.max(1, Number(option?.dataset.capacity) || 1));
    const selected = Math.max(1, Number(guestSelect.value) || 1);
    guestSelect.replaceChildren(...Array.from({ length: max }, (_, i) => {
      const guestOption = document.createElement('option');
      guestOption.value = String(i + 1);
      guestOption.textContent = String(i + 1);
      return guestOption;
    }));
    guestSelect.value = String(Math.min(selected, max));
    if (roomCapacityNote) roomCapacityNote.textContent = `This room sleeps up to ${max} guest${max === 1 ? '' : 's'}.`;
  };
  document.querySelectorAll('[data-room]').forEach((link) => {
    link.addEventListener('click', () => {
      if (roomSelect) roomSelect.value = link.dataset.room;
      updateGuestOptions();
    });
  });
  roomSelect?.addEventListener('change', updateGuestOptions);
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

  // Feedback is held for admin moderation before any review is displayed publicly.
  const feedbackForm = $('#feedbackForm');
  if (feedbackForm) {
    const ratingField = feedbackForm.elements.namedItem('rating');
    const feedbackStatus = $('#feedbackStatus');
    feedbackForm.querySelectorAll('[data-rating]').forEach((button) => {
      button.addEventListener('click', () => {
        ratingField.value = button.dataset.rating;
        feedbackForm.querySelectorAll('[data-rating]').forEach((star) => {
          const selected = Number(star.dataset.rating) <= Number(ratingField.value);
          star.classList.toggle('selected', selected);
          star.setAttribute('aria-checked', String(star === button));
        });
      });
    });
    feedbackForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(feedbackForm);
      const name = String(data.get('name') || '').trim();
      const experience = String(data.get('experience') || '').trim();
      if (name.length < 2 || experience.length < 15) {
        feedbackStatus.textContent = 'Please add your name and at least 15 characters about your experience.';
        return;
      }
      const submit = feedbackForm.querySelector('button[type="submit"]');
      submit.disabled = true;
      feedbackStatus.textContent = 'Sending your feedback…';
      try {
        const response = await fetch('/api/feedback', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, rating: Number(ratingField.value), experience }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Your feedback could not be sent. Please try again.');
        feedbackForm.reset();
        ratingField.value = '5';
        feedbackForm.querySelectorAll('[data-rating]').forEach((star) => {
          const selected = Number(star.dataset.rating) <= 5;
          star.classList.toggle('selected', selected);
          star.setAttribute('aria-checked', String(star.dataset.rating) === '5');
        });
        feedbackStatus.textContent = cfg.feedbackSuccess || result.message || 'Thank you. Your feedback has been sent to our hosts for review.';
      } catch (error) {
        feedbackStatus.textContent = error.message || 'Your feedback could not be sent. Please try again.';
      } finally { submit.disabled = false; }
    });
  }

  // Tuhin answers from published website content and room details, then offers a booking handoff.
  const tuhinLaunch = $('#tuhinLaunch'), tuhinPanel = $('#tuhinPanel');
  const tuhinClose = $('#tuhinClose'), tuhinForm = $('#tuhinForm');
  const tuhinMessages = $('#tuhinMessages'), tuhinInput = $('#tuhinInput');
  const tuhinLink = $('.tuhin-booking-link');
  const addTuhinMessage = (text, who = 'bot', pending = false) => {
    const item = document.createElement('p');
    item.className = `tuhin-message ${who}${pending ? ' pending' : ''}`;
    item.textContent = text;
    tuhinMessages?.append(item);
    if (tuhinMessages) tuhinMessages.scrollTop = tuhinMessages.scrollHeight;
    return item;
  };
  const setTuhinOpen = (open) => {
    if (!tuhinPanel || !tuhinLaunch) return;
    tuhinPanel.hidden = !open;
    tuhinLaunch.setAttribute('aria-expanded', String(open));
    if (open) tuhinInput?.focus({ preventScroll: true });
  };
  tuhinLaunch?.addEventListener('click', () => setTuhinOpen(tuhinPanel?.hidden));
  tuhinClose?.addEventListener('click', () => { setTuhinOpen(false); tuhinLaunch?.focus(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && tuhinPanel && !tuhinPanel.hidden) setTuhinOpen(false); });
  tuhinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = tuhinInput.value.trim();
    if (!message) return;
    addTuhinMessage(message, 'user');
    tuhinInput.value = '';
    const pending = addTuhinMessage('Let me check that for you…', 'bot', true);
    const send = tuhinForm.querySelector('button[type="submit"]');
    send.disabled = true;
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'I couldn’t reach the website information just now.');
      pending.textContent = result.text;
      pending.classList.remove('pending');
      if (tuhinLink && result.action === 'whatsapp') {
        tuhinLink.href = '/api/go?to=whatsapp';
        tuhinLink.textContent = 'Ask our hosts on WhatsApp ↗';
        tuhinLink.target = '_blank'; tuhinLink.rel = 'noopener';
      } else if (tuhinLink) {
        tuhinLink.href = '/rooms#book';
        tuhinLink.textContent = 'Plan your stay →';
        tuhinLink.removeAttribute('target'); tuhinLink.removeAttribute('rel');
      }
      if (tuhinMessages) tuhinMessages.scrollTop = tuhinMessages.scrollHeight;
    } catch (error) {
      pending.textContent = error.message || 'I couldn’t reach the website information just now.';
      pending.classList.remove('pending');
    } finally { send.disabled = false; tuhinInput?.focus({ preventScroll: true }); }
  });

  // Two-step booking: first check dates in Supabase, then collect guest details and save the request.
  const form = $('#book'), msg = $('#msg');
  if (!form || !msg) return;

  // Keep the sticky mobile booking shortcut out of the actual booking form.
  const mobileBook = $('.mobile-book');
  if (mobileBook && 'IntersectionObserver' in window) {
    const bookingVisibility = new IntersectionObserver((entries) => {
      document.body.classList.toggle('booking-form-in-view', entries.some((entry) => entry.isIntersecting));
    }, { threshold: 0.08 });
    bookingVisibility.observe(form);
  }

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
