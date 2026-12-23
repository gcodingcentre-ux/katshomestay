// Builds the site's editorial pages from content saved in Supabase. All content is escaped.
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const lines = (s) => e(s).replace(/\r?\n/g, '<br>');

const ROUTES = ['/', '/about', '/rooms', '/gallery', '/experiences', '/contact'];

export function renderPage(c, rooms, route = '/', feedback = []) {
  const current = ROUTES.includes(route) ? route : '/';
  const maxGuests = Math.min(20, Math.max(1, ...rooms.map((r) => Number(r.capacity) || 1)));
  const pages = c.pages || {};
  const concierge = c.concierge || {};
  const titleByRoute = {
    '/': c.site.tabTitle,
    '/about': `${c.about.heading} | ${c.site.name}`,
    '/rooms': `${c.rooms.heading} | ${c.site.name}`,
    '/gallery': `${c.gallery.heading} | ${c.site.name}`,
    '/experiences': `${c.day.heading} | ${c.site.name}`,
    '/contact': `${c.reach.heading} | ${c.site.name}`,
  };
  const descriptionByRoute = {
    '/': c.site.description,
    '/about': pages.aboutLead || c.about.text,
    '/rooms': pages.roomsLead || c.site.description,
    '/gallery': pages.galleryLead || c.site.description,
    '/experiences': pages.experiencesLead || c.site.description,
    '/contact': pages.contactLead || c.site.description,
  };

  const navItems = [
    ['/', c.menu.home],
    ['/about', c.menu.about],
    ['/rooms', c.menu.rooms],
    ['/experiences', c.menu.experiences],
    ['/gallery', c.menu.gallery],
    ['/contact', c.menu.reach],
  ];
  const nav = navItems.map(([href, label]) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${e(label)}</a></li>`).join('');

  const bookingStrip = `
    <section class="booking-section" id="reservation" aria-labelledby="booking-heading">
      <div class="wrap">
        <div class="booking-intro">
          <span class="section-kicker">${e(c.form.stepStay)}</span>
          <h2 id="booking-heading">${e(c.form.heading)}</h2>
          <p>${lines(c.form.intro)}</p>
        </div>
        <form id="book" class="booking-card" aria-label="Booking enquiry" novalidate>
          <ol class="booking-progress" aria-label="Booking steps">
            <li id="stayStep" aria-current="step"><span>01</span>${e(c.form.stepStay)}</li>
            <li id="guestStep"><span>02</span>${e(c.form.stepGuest)}</li>
          </ol>
          <fieldset class="booking-fields" id="stayFields">
            <legend class="sr-only">${e(c.form.stepStay)}</legend>
            <label>${e(c.form.checkInLabel)}<input type="date" name="in" required autocomplete="off"></label>
            <label>${e(c.form.checkOutLabel)}<input type="date" name="out" required autocomplete="off"></label>
            <label>${e(c.form.roomLabel)}<select name="room" required>${rooms.map((r) => `<option value="${e(r.slug)}" data-capacity="${Number(r.capacity) || 1}">${e(r.name)}</option>`).join('')}</select></label>
            <label>${e(c.form.guestsLabel)}<select id="guestCount" name="guests" required aria-describedby="roomCapacity">${Array.from({ length: maxGuests }, (_, i) => `<option value="${i + 1}"${i + 1 === Math.min(2, maxGuests) ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
          </fieldset>
          <p class="room-capacity-note" id="roomCapacity" aria-live="polite"></p>
          <fieldset class="guest-fields" id="guestFields" hidden>
            <legend class="sr-only">${e(c.form.stepGuest)}</legend>
            <label>${e(c.form.nameLabel)}<input name="name" required placeholder="${e(c.form.nameHint)}" autocomplete="name"></label>
            <label>${e(c.form.phoneLabel)}<input name="phone" type="tel" required placeholder="${e(c.form.phoneHint)}" autocomplete="tel"></label>
          </fieldset>
          <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="booking-actions">
            <p class="booking-assurance"><span aria-hidden="true">✦</span> ${e(concierge.badge)}</p>
            <button class="btn" id="bookingSubmit" type="submit">${e(c.form.button)} <span aria-hidden="true">→</span></button>
          </div>
        </form>
        <p id="msg" class="booking-status" role="status" aria-live="polite"></p>
      </div>
    </section>`;

  const roomsGrid = `
    <div class="room-grid room-layout-${e(current === '/rooms' ? c.pages.roomsLayout : 'classic')}">
      ${rooms.map((r, i) => `
        <article class="room-card" data-tilt>
          <a class="room-image" href="#book" data-room="${e(r.slug)}" data-image-tilt aria-label="${e(c.rooms.button)}: ${e(r.name)}">
            <img src="${e(r.image_url || c.hero.image)}" alt="${e(r.name)}" loading="${i < 3 ? 'lazy' : 'lazy'}">
            <span class="room-image-label">${e(concierge.badge)}</span>
          </a>
          <div class="room-content">
            <div class="room-meta"><span>${e(c.rooms.capacityPrefix)} ${Number(r.capacity) || 1} ${e(c.rooms.capacitySuffix)}</span>${r.price_per_night ? `<span>${e(c.rooms.priceBefore)}${Number(r.price_per_night).toLocaleString('en-IN')} ${e(c.rooms.priceAfter)}</span>` : ''}</div>
            <h3>${e(r.name)}</h3>
            <p>${lines(r.description)}</p>
            <a class="text-link" href="#book" data-room="${e(r.slug)}">${e(c.rooms.button)} <span aria-hidden="true">→</span></a>
          </div>
        </article>`).join('')}
    </div>`;

  const galleryGrid = `
    <div class="gallery-grid gallery-layout-${e(current === '/gallery' ? c.pages.galleryLayout : 'mosaic')}">
      ${(c.gallery.items || []).map((g, i) => `<figure class="gallery-item ${g.wide ? 'gallery-wide' : ''}" tabindex="0" role="button" aria-label="View image: ${e(g.alt)}" data-gallery-index="${i}" data-image-tilt><img src="${e(g.src)}" alt="${e(g.alt)}" loading="lazy"><figcaption>${e(g.alt)}</figcaption><span class="gallery-expand" aria-hidden="true">↗</span></figure>`).join('')}
    </div>`;

  const daySection = `
    <section class="day-section day-layout-${e(c.pages.experiencesLayout)}" id="day">
      <div class="wrap">
        <div class="section-heading light-heading"><div><span class="section-kicker">${e(pages.experiencesSubtitle)}</span><h2>${e(c.day.heading)}</h2></div><p>${e(pages.experiencesLead)}</p></div>
        <ol class="day-list">${(c.day.items || []).map((d, i) => `<li><span class="day-number">0${i + 1}</span><div><h3>${e(d.title)}</h3><p>${lines(d.text)}</p></div></li>`).join('')}</ol>
      </div>
    </section>`;

  const reachSection = `
    <section class="arrival-section arrival-layout-${e(current === '/contact' ? c.pages.contactLayout : 'concierge')}" id="reach">
      <div class="wrap arrival-layout">
        <div><span class="section-kicker">${e(pages.contactSubtitle)}</span><h2>${e(c.reach.heading)}</h2><p class="arrival-question">${e(c.reach.question)}</p></div>
        <div class="arrival-content"><div class="tabs" role="group" aria-label="Arrival locations">${(c.reach.items || []).map((x, i) => `<button type="button" aria-pressed="${i === 0}" data-info="${e(x.info)}">${e(x.label)}</button>`).join('')}</div><p id="info" aria-live="polite">${lines(c.reach.items?.[0]?.info)}</p><a class="text-link" href="/contact">${e(c.menu.reach)} <span aria-hidden="true">→</span></a></div>
      </div>
    </section>`;

  const policiesSection = `
    <section class="policies-section">
      <div class="wrap">
        <div class="section-heading"><div><span class="section-kicker">${e(concierge.badge)}</span><h2>${e(concierge.policiesHeading || '')}</h2></div><p>${e(concierge.note)}</p></div>
        <div class="policy-grid">
          <article class="policy-card"><span>01</span><h3>${e(concierge.policyLabel1)}</h3><p>${e(concierge.policy1)}</p></article>
          <article class="policy-card"><span>02</span><h3>${e(concierge.policyLabel2)}</h3><p>${e(concierge.policy2)}</p></article>
          <article class="policy-card"><span>03</span><h3>${e(concierge.policyLabel3)}</h3><p>${e(concierge.policy3)}</p></article>
        </div>
      </div>
    </section>`;

  const feedbackSection = `
    <section class="feedback-section" id="guest-feedback" aria-labelledby="feedback-heading">
      <div class="wrap">
        <div class="section-heading"><div><span class="section-kicker">${e(c.site.name)}</span><h2 id="feedback-heading">${e(c.feedback.heading)}</h2></div><p>${lines(c.feedback.intro)}</p></div>
        ${feedback.length ? `<div class="feedback-grid" role="region" tabindex="0" aria-label="Guest reviews, scroll horizontally to see more">${feedback.slice(0, 9).map((item) => {
          const rating = Math.min(5, Math.max(1, Number(item.rating) || 1));
          return `<article class="feedback-card"><div class="feedback-stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div><blockquote>${lines(item.experience)}</blockquote><p class="feedback-author">${e(item.guest_name)}</p></article>`;
        }).join('')}</div>` : `<p class="feedback-empty">${e(c.feedback.emptyMessage)}</p>`}
        <form id="feedbackForm" class="feedback-form" novalidate>
          <div class="feedback-form-heading"><span class="section-kicker">Guest book</span><h3>${e(c.feedback.formHeading)}</h3></div>
          <label>${e(c.feedback.nameLabel)}<input name="name" autocomplete="name" maxlength="80" required></label>
          <fieldset class="feedback-rating"><legend>Your rating</legend><div role="radiogroup" aria-label="Your rating">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="rating-star${n === 5 ? ' selected' : ''}" role="radio" aria-label="${n} star${n === 1 ? '' : 's'}" aria-checked="${n === 5}" data-rating="${n}">★</button>`).join('')}
          </div><input type="hidden" name="rating" value="5"></fieldset>
          <label>${e(c.feedback.experienceLabel)}<textarea name="experience" rows="4" minlength="15" maxlength="1200" required></textarea></label>
          <div class="feedback-form-actions"><p class="feedback-status" id="feedbackStatus" role="status" aria-live="polite"></p><button class="btn" type="submit">${e(c.feedback.submitButton)} <span aria-hidden="true">→</span></button></div>
        </form>
      </div>
    </section>`;

  const hero = (image, alt, eyebrow, heading, text, cls = '') => {
    const slides = current === '/'
      ? [{ src: image, alt }, ...(c.hero.slides || []).filter((slide) => slide?.src)]
      : [{ src: image, alt }];
    return `
    <section class="page-hero ${cls}">
      <div class="hero-slides"${current === '/' ? ' id="heroSlides"' : ''} data-image-tilt role="group" aria-roledescription="carousel" aria-label="Property photos">
        ${slides.map((slide, i) => `<img class="page-hero-image${i === 0 ? ' is-active' : ''}" src="${e(slide.src)}" alt="${e(slide.alt || '')}"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'} data-hero-slide aria-hidden="${i !== 0}">`).join('')}
      </div>
      <div class="page-hero-shade"></div>
        <div class="wrap page-hero-content"><span class="hero-eyebrow"><i aria-hidden="true">✦</i>${e(eyebrow)}</span><h1>${lines(heading)}</h1><p>${lines(text)}</p>${current === '/' ? `<div class="hero-actions"><a class="btn" href="/rooms">${e(c.hero.button)} <span aria-hidden="true">→</span></a><a class="btn btn-outline-light" href="/api/go?to=whatsapp" target="_blank" rel="noopener">${e(c.messages.whatsappLink)}</a></div>` : ''}</div>
      ${slides.length > 1 ? `<div class="hero-slider-controls" role="group" aria-label="Hero photo controls"><button type="button" class="hero-slider-arrow" data-hero-prev aria-label="Previous photo">‹</button><div class="hero-slider-dots">${slides.map((_, i) => `<button type="button" data-hero-to="${i}" aria-label="Show photo ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}</div><button type="button" class="hero-slider-arrow" data-hero-next aria-label="Next photo">›</button></div>` : ''}
      ${current === '/' ? `<a class="hero-scroll" href="#reservation"><span aria-hidden="true">↓</span> ${e(c.hero.scrollLabel)}</a>` : ''}
    </section>`;
  };

  const aboutSection = `
    <section class="about-section" id="about">
      <div class="wrap editorial-layout about-layout-${e(c.pages.aboutLayout)}">
        <div class="editorial-image" data-image-tilt><img src="${e(c.about.image)}" alt="${e(c.about.alt)}" loading="lazy"><span class="editorial-mark" aria-hidden="true">${e(c.about.badge)}</span></div>
        <div class="editorial-copy"><span class="section-kicker">${e(pages.aboutSubtitle)}</span><h2>${e(c.about.heading)}</h2><p>${lines(c.about.text)}</p><a class="text-link" href="/about">${e(c.about.button)} <span aria-hidden="true">→</span></a></div>
      </div>
    </section>`;

  let mainBody = '';
  if (current === '/rooms') {
    mainBody = `${hero(c.hero.image, c.hero.alt, pages.roomsSubtitle, c.rooms.heading, pages.roomsLead, 'subpage-hero hero-rooms')}${bookingStrip}<section class="rooms-section"><div class="wrap"><div class="section-heading"><div><span class="section-kicker">${e(pages.roomsSubtitle)}</span><h2>${e(c.rooms.heading)}</h2></div><p>${e(pages.roomsLead)}</p></div>${roomsGrid}</div></section>${policiesSection}`;
  } else if (current === '/about') {
    mainBody = `${hero(c.hero.image, c.hero.alt, pages.aboutSubtitle, c.about.heading, pages.aboutLead, 'subpage-hero hero-about')}${aboutSection}${daySection}${policiesSection}${bookingStrip}`;
  } else if (current === '/gallery') {
    mainBody = `${hero(c.gallery.items?.[0]?.src || c.hero.image, c.gallery.heading, pages.gallerySubtitle, c.gallery.heading, pages.galleryLead, 'subpage-hero hero-gallery')}${bookingStrip}<section class="gallery-section"><div class="wrap">${galleryGrid}</div></section>`;
  } else if (current === '/experiences') {
    mainBody = `${hero(c.about.image, c.about.alt, pages.experiencesSubtitle, c.day.heading, pages.experiencesLead, 'subpage-hero hero-experiences')}${daySection}${reachSection}${bookingStrip}`;
  } else if (current === '/contact') {
    mainBody = `${hero(c.hero.image, c.hero.alt, pages.contactSubtitle, c.reach.heading, pages.contactLead, 'subpage-hero hero-contact')}${bookingStrip}${reachSection}${policiesSection}`;
  } else {
    mainBody = `${hero(c.hero.image, c.hero.alt, c.hero.tag, c.hero.heading, c.hero.text, 'home-hero')}${bookingStrip}${aboutSection}<section class="rooms-section" id="rooms"><div class="wrap"><div class="section-heading"><div><span class="section-kicker">${e(pages.roomsSubtitle)}</span><h2>${e(c.rooms.heading)}</h2></div><a class="text-link" href="/rooms">${e(c.menu.rooms)} <span aria-hidden="true">→</span></a></div>${roomsGrid}</div></section><section class="gallery-section home-gallery" id="gallery"><div class="wrap"><div class="section-heading"><div><span class="section-kicker">${e(pages.gallerySubtitle)}</span><h2>${e(c.gallery.heading)}</h2></div><a class="text-link" href="/gallery">${e(c.menu.gallery)} <span aria-hidden="true">→</span></a></div>${galleryGrid}</div></section>${daySection}${reachSection}`;
  }

  const runtimeConfig = { messages: c.messages, form: c.form, whatsapp: c.contact?.whatsapp || '', siteName: c.site.name, feedbackSuccess: c.feedback.successMessage };
  const title = titleByRoute[current] || c.site.tabTitle;
  const pageDescription = descriptionByRoute[current] || c.site.description;
  const shareImage = current === '/about' ? c.about.image : current === '/gallery' ? (c.gallery.items?.[0]?.src || c.hero.image) : c.hero.image;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="description" content="${e(pageDescription)}"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1e3a1c"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(pageDescription)}"><meta property="og:image" content="${e(shareImage)}"><title>${e(title)}</title><link rel="icon" href="${e(c.site.logo)}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/fontawesome.min.css"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/brands.min.css"><link rel="stylesheet" href="/css/styles.css"></head><body>
<a class="skip-link" href="#main-content">Skip to content</a>
<header class="site-header"><nav class="wrap site-nav" aria-label="Main navigation"><a class="brand" href="/"><img class="brand-mark" src="${e(c.site.logo)}" alt=""> <span>${e(c.site.name)}</span></a><ul id="links" class="nav-links">${nav}</ul><a class="btn nav-book" href="#book">${e(c.menu.bookButton)} <span aria-hidden="true">→</span></a><button id="menu" class="nav-toggle" type="button" aria-expanded="false" aria-controls="links" aria-label="${e(c.menu.menuButton)}"><span></span><span></span></button></nav></header>
<main id="main-content">${mainBody}</main>
<dialog class="lightbox" id="lightbox" aria-label="Photo viewer"><div class="lb-body"><div class="lb-top"><span id="lbCap"></span><button type="button" class="lightbox-close" id="lbClose" aria-label="${e(c.gallery.closeButton)}">×</button></div><div class="lb-image-wrap"><button type="button" class="lightbox-arrow" id="lbPrev" aria-label="${e(c.gallery.previousButton)}">←</button><img id="lbImg" src="" alt=""><button type="button" class="lightbox-arrow" id="lbNext" aria-label="${e(c.gallery.nextButton)}">→</button></div></div></dialog>
${feedbackSection}
<footer class="site-footer"><div class="wrap"><div class="footer-main"><div class="footer-brand"><a class="brand" href="/"><img class="brand-mark" src="${e(c.site.logo)}" alt=""> <span>${e(c.site.name)}</span></a><p>${lines(c.footer.about)}</p><a class="footer-contact" href="/api/go?to=whatsapp" target="_blank" rel="noopener">${e(c.messages.whatsappLink)} <span aria-hidden="true">↗</span></a></div><div><h2>${e(c.footer.exploreHeading)}</h2><ul class="footer-links">${nav}</ul></div><div><h2>${e(concierge.policiesHeading || '')}</h2><p class="footer-note">${e(concierge.note)}</p></div><div><h2>${e(c.footer.contactHeading)}</h2><address>${[c.footer.address, c.footer.phone, c.footer.email].filter(Boolean).map(lines).join('<br>')}</address><div class="footer-social"><a href="/api/go?to=instagram" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="18" cy="6" r="1" class="icon-fill"></circle></svg>Instagram ↗</a><a href="/api/go?to=facebook" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="icon-fill" d="M13.4 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H7.2V13H10v8z"></path></svg>Facebook ↗</a></div></div></div><div class="footer-bottom"><span>${e(c.footer.copyright)}</span><a href="#main-content">Back to top ↑</a></div></div></footer>
<div class="social-rail" aria-label="Social media"><a href="/api/go?to=facebook" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="icon-fill" d="M13.4 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H7.2V13H10v8z"></path></svg></a><a href="/api/go?to=instagram" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="18" cy="6" r="1" class="icon-fill"></circle></svg></a></div>
<div class="book-cursor" id="heroBookCursor" aria-hidden="true"><svg class="cursor-orbit" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="cursorOrbitPath" d="M60,60 m-48,0 a48,48 0 1,1 96,0 a48,48 0 1,1 -96,0"></path></defs><text><textPath href="#cursorOrbitPath">BOOK NOW · BOOK NOW · </textPath></text></svg><span class="cursor-logo"><img src="${e(c.site.logo)}" alt=""></span><span class="cursor-arrow">↗</span></div>
<a class="wa" href="/api/go?to=whatsapp" target="_blank" rel="noopener" aria-label="${e(c.messages.whatsappLink)}"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></a>
<div class="tuhin-widget"><section class="tuhin-panel" id="tuhinPanel" aria-label="Talk to Tuhin" hidden><header class="tuhin-header"><div><span class="tuhin-eyebrow">YOUR STAY ASSISTANT</span><strong>Tuhin</strong></div><button type="button" id="tuhinClose" aria-label="Close chat">×</button></header><div class="tuhin-messages" id="tuhinMessages" role="log" aria-live="polite"><p class="tuhin-message bot">Hello, I’m Tuhin. Ask me about rooms, meals, getting here, or planning your stay.</p></div><form id="tuhinForm" class="tuhin-compose"><label class="sr-only" for="tuhinInput">Ask Tuhin a question</label><input id="tuhinInput" name="message" maxlength="600" placeholder="Ask me anything…" autocomplete="off" required><button type="submit" aria-label="Send message">↑</button></form><a class="tuhin-booking-link" href="/rooms#book">Plan your stay <span aria-hidden="true">→</span></a></section><button class="tuhin-launch" id="tuhinLaunch" type="button" aria-label="Talk to Tuhin" title="Talk to Tuhin" aria-expanded="false" aria-controls="tuhinPanel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H10l-4.5 4v-4.25A2.75 2.75 0 0 1 4 13.25z"></path><path d="M8 8.5h8M8 12h5"></path></svg></button></div>
<a class="mobile-book" href="#book">${e(c.menu.bookButton)} <span aria-hidden="true">→</span></a>
<script type="application/json" id="katConfig">${JSON.stringify(runtimeConfig).replace(/</g, '\\u003c')}</script><script src="/js/main.js" defer></script></body></html>`;
}
