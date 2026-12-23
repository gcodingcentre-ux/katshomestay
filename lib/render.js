// Builds multi-page editorial SSR HTML from saved Supabase content. All values are escaped.
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const lines = (s) => e(s).replace(/\r?\n/g, '<br>');

const ROUTES = ['/', '/rooms', '/gallery', '/experiences', '/contact'];

export function renderPage(c, rooms, route = '/') {
  const current = ROUTES.includes(route) ? route : '/';
  const maxGuests = Math.max(1, ...rooms.map((r) => r.capacity));
  const pages = c.pages || {};
  const concierge = c.concierge || {};

  const navItems = [
    ['/', c.menu.home],
    ['/rooms', c.menu.rooms],
    ['/gallery', c.menu.gallery],
    ['/experiences', 'Experiences'],
    ['/contact', c.menu.reach],
  ];
  const nav = navItems
    .map(([href, label]) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${e(label)}</a></li>`)
    .join('');

  const bookingStrip = `
    <div class="booking-strip">
      <form id="book" class="wrap" aria-label="Booking enquiry">
        <div class="fields">
          <label>${e(c.form.nameLabel)}<input name="name" required placeholder="${e(c.form.nameHint)}" autocomplete="name"></label>
          <label>${e(c.form.phoneLabel)}<input name="phone" type="tel" required placeholder="${e(c.form.phoneHint)}" autocomplete="tel"></label>
          <label>${e(c.form.roomLabel)}<select name="room">${rooms.map((r) => `<option value="${e(r.slug)}">${e(r.name)}</option>`).join('')}</select></label>
          <label>${e(c.form.checkInLabel)}<input type="date" name="in" required></label>
          <label>${e(c.form.checkOutLabel)}<input type="date" name="out" required></label>
          <label>${e(c.form.guestsLabel)}<input type="number" name="guests" min="1" max="${maxGuests}" value="${Math.min(2, maxGuests)}" required></label>
        </div>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn" type="submit">${e(c.form.button)}</button>
      </form>
      <p id="msg" class="wrap" role="status" aria-live="polite"></p>
    </div>`;

  const roomsGrid = `
    <div class="cards">
      ${rooms.map((r) => `
        <article class="card">
          <img class="photo" src="${e(r.image_url || c.hero.image)}" alt="${e(r.name)}" loading="lazy">
          <div class="body">
            <div class="meta"><span>Up to ${Number(r.capacity) || 2} guests</span><span>${e(concierge.badge || 'Direct WhatsApp')}</span></div>
            <h3>${e(r.name)}</h3>
            <p>${lines(r.description)}</p>
            ${r.price_per_night ? `<p class="price">${e(c.rooms.priceBefore)}${Number(r.price_per_night).toLocaleString('en-IN')} ${e(c.rooms.priceAfter)}</p>` : ''}
            <a class="btn" href="#book" data-room="${e(r.slug)}">${e(c.rooms.button)}</a>
          </div>
        </article>`).join('')}
    </div>`;

  const galleryGrid = `
    <div class="gallery">
      ${(c.gallery.items || []).map((g) => `<figure class="${g.wide ? 'wide' : ''}" tabindex="0" role="button" aria-label="View image: ${e(g.alt)}"><img class="photo" src="${e(g.src)}" alt="${e(g.alt)}" loading="lazy"></figure>`).join('')}
    </div>`;

  const daySection = `
    <section class="day" id="day">
      <div class="wrap">
        <h2>${e(c.day.heading)}</h2>
        <ol>${(c.day.items || []).map((d) => `<li><h3>${e(d.title)}</h3><p>${lines(d.text)}</p></li>`).join('')}</ol>
      </div>
    </section>`;

  const reachSection = `
    <section id="reach">
      <div class="wrap">
        <h2>${e(c.reach.heading)}</h2>
        <p>${e(c.reach.question)}</p>
        <div class="tabs">${(c.reach.items || []).map((x, i) => `<button type="button" aria-pressed="${i === 0}" data-info="${e(x.info)}">${e(x.label)}</button>`).join('')}</div>
        <p id="info" aria-live="polite">${lines(c.reach.items?.[0]?.info)}</p>
      </div>
    </section>`;

  const policiesSection = `
    <section>
      <div class="wrap">
        <h2>${e(concierge.policiesHeading || 'House & Stay Notes')}</h2>
        <div class="highlights">
          <div class="tile"><h3>Check-in / Out</h3><p>${e(concierge.policy1 || 'Check-in from 1:00 PM · Check-out by 11:00 AM')}</p></div>
          <div class="tile"><h3>Dining</h3><p>${e(concierge.policy2 || 'Home-cooked Bengali & Nepali meals on prior notice')}</p></div>
          <div class="tile"><h3>Transfers</h3><p>${e(concierge.policy3 || 'Private & shared cab transfers coordinated from NJP and Bagdogra')}</p></div>
        </div>
      </div>
    </section>`;

  let mainBody = '';
  if (current === '/rooms') {
    mainBody = `
      <div class="hero subpage"><img class="photo" src="${e(c.hero.image)}" alt="${e(c.hero.alt)}" fetchpriority="high"><div class="shade"></div><div class="wrap"><span class="eyebrow">${e(pages.roomsSubtitle || 'Suites & Cottages')}</span><h1>${e(c.rooms.heading)}</h1><p>${e(pages.roomsLead || '')}</p></div></div>
      ${bookingStrip}
      <section class="rooms"><div class="wrap">${roomsGrid}</div></section>
      ${policiesSection}`;
  } else if (current === '/gallery') {
    mainBody = `
      <div class="hero subpage"><img class="photo" src="${e(c.gallery.items?.[0]?.src || c.hero.image)}" alt="${e(c.gallery.heading)}" fetchpriority="high"><div class="shade"></div><div class="wrap"><span class="eyebrow">${e(pages.gallerySubtitle || 'Visual Journal')}</span><h1>${e(c.gallery.heading)}</h1><p>${e(pages.galleryLead || '')}</p></div></div>
      <section><div class="wrap">${galleryGrid}</div></section>
      ${bookingStrip}`;
  } else if (current === '/experiences') {
    mainBody = `
      <div class="hero subpage"><img class="photo" src="${e(c.about.image)}" alt="${e(c.about.alt)}" fetchpriority="high"><div class="shade"></div><div class="wrap"><span class="eyebrow">${e(pages.experiencesSubtitle || 'Rhythm & Trails')}</span><h1>${e(c.day.heading)}</h1><p>${e(pages.experiencesLead || '')}</p></div></div>
      ${daySection}
      ${reachSection}
      ${bookingStrip}`;
  } else if (current === '/contact') {
    mainBody = `
      <div class="hero subpage"><img class="photo" src="${e(c.hero.image)}" alt="${e(c.hero.alt)}" fetchpriority="high"><div class="shade"></div><div class="wrap"><span class="eyebrow">${e(pages.contactSubtitle || 'Plan Your Arrival')}</span><h1>${e(c.reach.heading)}</h1><p>${e(pages.contactLead || '')}</p><div class="hero-actions"><a class="btn" href="/api/go?to=whatsapp" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> ${e(c.messages.whatsappLink)}</a></div></div></div>
      ${bookingStrip}
      ${reachSection}
      ${policiesSection}`;
  } else {
    mainBody = `
      <div class="hero"><img class="photo" src="${e(c.hero.image)}" alt="${e(c.hero.alt)}" fetchpriority="high"><div class="shade"></div><div class="wrap"><span class="eyebrow">${e(c.hero.tag)}</span><h1>${lines(c.hero.heading)}</h1><p>${lines(c.hero.text)}</p><div class="hero-actions"><a class="btn" href="/rooms">${e(c.hero.button)}</a><a class="btn ghost-light" href="/api/go?to=whatsapp" target="_blank" rel="noopener">${e(c.messages.whatsappLink)}</a></div></div></div>
      ${bookingStrip}
      <section id="about"><div class="wrap editorial-grid"><div class="frame"><img class="photo" src="${e(c.about.image)}" alt="${e(c.about.alt)}" loading="lazy"><span class="badge a"><img src="${e(c.site.logo)}" alt="" width="58"></span><span class="badge b" aria-hidden="true">${e(c.about.badge)}</span></div><div><h2>${e(c.about.heading)}</h2><p>${lines(c.about.text)}</p><p style="margin-top:1.5rem"><a class="btn" href="/experiences">${e(c.about.button)}</a></p></div></div></section>
      <section class="rooms" id="rooms"><div class="wrap"><div class="section-head"><div><h2>${e(c.rooms.heading)}</h2></div><a class="btn" href="/rooms">View all rooms</a></div>${roomsGrid}</div></section>
      <section id="gallery"><div class="wrap"><div class="section-head"><div><h2>${e(c.gallery.heading)}</h2></div><a class="btn" href="/gallery">Full gallery</a></div>${galleryGrid}</div></section>
      ${daySection}
      ${reachSection}`;
  }

  const runtimeConfig = {
    messages: c.messages,
    whatsapp: c.contact?.whatsapp || '',
    siteName: c.site.name
  };

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="description" content="${e(c.site.description)}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(c.site.tabTitle)}</title><link rel="icon" href="${e(c.site.logo)}"><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/fontawesome.min.css"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/brands.min.css"><link rel="stylesheet" href="/css/styles.css"></head><body>
<header><nav class="wrap" aria-label="Main"><a class="brand" href="/"><img class="mark" src="${e(c.site.logo)}" alt="">${e(c.site.name)}</a><ul id="links">${nav}</ul><button id="menu" type="button" aria-expanded="false" aria-controls="links">${e(c.menu.menuButton)}</button><a class="btn" href="#book">${e(c.menu.bookButton)}</a></nav></header>
<main id="top">${mainBody}</main>
<dialog class="lightbox" id="lightbox"><div class="lb-body"><div class="lb-top"><span id="lbCap"></span><button type="button" class="btn" id="lbClose">Close</button></div><img id="lbImg" src="" alt=""></div></dialog>
<footer><div class="wrap"><div class="foot"><div><a class="brand" href="/"><img class="mark" src="${e(c.site.logo)}" alt="">${e(c.site.name)}</a><p>${lines(c.footer.about)}</p></div><div><h3>${e(c.footer.exploreHeading)}</h3><ul>${nav}</ul></div><div><h3>${e(concierge.policiesHeading || 'Stay Notes')}</h3><p>${e(concierge.note || '')}</p></div><div><h3>${e(c.footer.contactHeading)}</h3><p>${[c.footer.address, c.footer.phone, c.footer.email].filter(Boolean).map(lines).join('<br>')}</p></div></div><small>${e(c.footer.copyright)}</small></div></footer>
<div class="social"><a class="fb" href="/api/go?to=facebook" target="_blank" rel="noopener" aria-label="Facebook"><i class="fa-brands fa-facebook-f" aria-hidden="true"></i><span aria-hidden="true">Facebook</span></a><a class="ig" href="/api/go?to=instagram" target="_blank" rel="noopener" aria-label="Instagram"><i class="fa-brands fa-instagram" aria-hidden="true"></i><span aria-hidden="true">Instagram</span></a></div>
<a class="wa" href="/api/go?to=whatsapp" target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></a>
<script type="application/json" id="messages">${JSON.stringify(c.messages).replace(/</g, '\\u003c')}</script>
<script type="application/json" id="katConfig">${JSON.stringify(runtimeConfig).replace(/</g, '\\u003c')}</script>
<script src="/js/main.js" defer></script></body></html>`;
}
