/* Website content editor for /admin. Loads and saves everything through /api/admin, using the admin sign-in. */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

let content, rooms, dirty = false, busy = false;

const api = (url, method = 'GET', body) => window.call(url, { method, body: body && JSON.stringify(body) });
const toB64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob);
});

// Section -> [key, label, kind]. kind: text | area | img
const SECTIONS = {
  site: ['Site basics', [['name', 'Site name (header and footer)'], ['logo', 'Logo', 'img'], ['tabTitle', 'Browser tab title'], ['description', 'Search engine description', 'area']]],
  contact: ['WhatsApp, Facebook and Instagram', [['whatsapp', 'WhatsApp number with country code (10 digits are saved as +91)'], ['whatsappGreeting', 'Message the WhatsApp button starts with', 'area'], ['facebook', 'Facebook page link'], ['instagram', 'Instagram link']]],
  menu: ['Navigation', [['home', 'Home link'], ['about', 'About link'], ['rooms', 'Rooms link'], ['gallery', 'Gallery link'], ['experiences', 'Experiences link'], ['reach', 'Getting here link'], ['menuButton', 'Mobile menu button'], ['bookButton', 'Booking button']]],
  hero: ['Top banner', [['image', 'Primary hero photo (kept as the first slide)', 'img'], ['alt', 'Primary photo description'], ['tag', 'Small tag'], ['heading', 'Heading', 'area'], ['text', 'Text', 'area'], ['button', 'Button'], ['scrollLabel', 'Scroll hint']]],
  form: ['Booking experience', [['heading', 'Booking heading'], ['intro', 'Booking introduction', 'area'], ['stepStay', 'First step heading'], ['stepGuest', 'Guest details step heading'], ['nameLabel', 'Name label'], ['nameHint', 'Name hint'], ['phoneLabel', 'Phone label'], ['phoneHint', 'Phone hint'], ['roomLabel', 'Room label'], ['checkInLabel', 'Check-in label'], ['checkOutLabel', 'Check-out label'], ['guestsLabel', 'Guests label'], ['capacityPrefix', 'Room capacity prefix'], ['capacitySuffix', 'Room capacity suffix'], ['button', 'Availability button'], ['sendButton', 'WhatsApp button']]],
  messages: ['Booking messages', [['checking', 'While checking dates'], ['available', 'Room is free'], ['unavailable', 'Room is booked'], ['sending', 'While sending'], ['thanksBefore', 'Thank-you, before the reference'], ['thanksAfter', 'Thank-you, after the reference'], ['whatsappLink', 'WhatsApp link text']]],
  about: ['About', [['heading', 'Heading'], ['text', 'Text', 'area'], ['button', 'Button'], ['image', 'Photo', 'img'], ['alt', 'Photo description'], ['badge', 'Round badge symbol']]],
  rooms: ['Rooms section text', [['heading', 'Heading'], ['button', '"Book" button on each room'], ['capacityPrefix', 'Capacity prefix'], ['capacitySuffix', 'Capacity suffix'], ['priceBefore', 'Text before the price'], ['priceAfter', 'Text after the price']]],
  gallery: ['Gallery', [['heading', 'Heading'], ['previousButton', 'Previous photo button'], ['nextButton', 'Next photo button'], ['closeButton', 'Close photo button']]],
  day: ['A day with us', [['heading', 'Heading']]],
  reach: ['Getting here', [['heading', 'Heading'], ['question', 'Question']]],
  pages: ['Page headings and layouts', [['aboutSubtitle', 'About small heading'], ['aboutLead', 'About intro text', 'area'], ['aboutLayout', 'About page layout', 'select', [['split', 'Classic split'], ['portrait', 'Portrait feature'], ['reverse', 'Image on right']]], ['roomsSubtitle', 'Rooms small heading'], ['roomsLead', 'Rooms intro text', 'area'], ['roomsLayout', 'Rooms layout', 'select', [['classic', 'Room cards'], ['featured', 'Featured room']]], ['gallerySubtitle', 'Gallery small heading'], ['galleryLead', 'Gallery intro text', 'area'], ['galleryLayout', 'Gallery layout', 'select', [['mosaic', 'Mosaic'], ['uniform', 'Even grid'], ['editorial', 'Editorial collage']]], ['experiencesSubtitle', 'Experiences small heading'], ['experiencesLead', 'Experiences intro text', 'area'], ['experiencesLayout', 'Experiences layout', 'select', [['timeline', 'Timeline'], ['cards', 'Experience cards']]], ['contactSubtitle', 'Contact small heading'], ['contactLead', 'Contact intro text', 'area'], ['contactLayout', 'Contact layout', 'select', [['concierge', 'Concierge split'], ['locations', 'Arrival cards']]]]],
  concierge: ['Concierge and stay notes', [['badge', 'Concierge badge on room cards'], ['note', 'Concierge note in footer', 'area'], ['policiesHeading', 'Stay notes heading'], ['policyLabel1', 'Stay note 1 heading'], ['policy1', 'Stay note 1'], ['policyLabel2', 'Stay note 2 heading'], ['policy2', 'Stay note 2'], ['policyLabel3', 'Stay note 3 heading'], ['policy3', 'Stay note 3']]],
  footer: ['Footer and contact details', [['about', 'About line', 'area'], ['exploreHeading', 'Links heading'], ['contactHeading', 'Contact heading'], ['address', 'Address', 'area'], ['phone', 'Phone'], ['email', 'Email'], ['copyright', 'Copyright line']]],
  feedback: ['Guest feedback panel', [['heading', 'Panel heading'], ['intro', 'Panel introduction', 'area'], ['formHeading', 'Form heading'], ['nameLabel', 'Name field label'], ['experienceLabel', 'Experience field label'], ['submitButton', 'Submit button'], ['successMessage', 'After-submit message', 'area'], ['emptyMessage', 'Message when there are no approved reviews', 'area']]],
};
const LISTS = {
  hero: { property: 'slides', add: 'Add hero slide', preset: 'hero', blank: { src: '', alt: '' }, fields: [['src', 'Slide photo', 'img'], ['alt', 'Photo description', 'text']] },
  gallery: { add: 'Add photo', blank: { src: '', alt: '', wide: false }, fields: [['src', 'Photo', 'img'], ['alt', 'Photo description', 'text'], ['wide', 'Full width', 'check']] },
  day: { add: 'Add step', blank: { title: '', text: '' }, fields: [['title', 'Time of day', 'text'], ['text', 'What happens', 'area']] },
  reach: { add: 'Add arrival point', blank: { label: '', info: '' }, fields: [['label', 'Button', 'text'], ['info', 'Directions', 'area']] },
};
const ROOMS = { add: 'Add room', keep: true, blank: { slug: '', name: '', description: '', capacity: 2, price_per_night: '', image_url: '', active: true },
  fields: [['name', 'Name', 'text'], ['description', 'Description', 'area'], ['capacity', 'Guests it sleeps', 'number'], ['price_per_night', 'Price per night (₹), blank to hide', 'number'], ['image_url', 'Photo', 'img'], ['active', 'Show on website', 'check']] };

const note = (text, bad) => { const n = $('#edMsg'); n.textContent = text; n.className = bad ? 'bad' : 'muted'; };

function control(label, value, kind, onChange, opts = {}) {
  const wrap = el('div', { className: 'field' });
  const id = 'f' + Math.random().toString(36).slice(2);
  wrap.append(el('label', { htmlFor: id, textContent: label }));
  const changed = (v) => { dirty = true; onChange(v); };
  if (kind === 'img') {
    const img = el('img', { className: 'thumb', alt: '' });
    const show = (p) => { img.hidden = !p; if (p) img.src = p; };
    const info = el('span', { className: 'muted' });
    const input = el('input', { id, type: 'file', accept: 'image/*,.heic,.heif,.tif,.tiff' });
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      info.textContent = 'Compressing…'; busy = true; $('#edPublish').disabled = true;
      try {
        const { blob, ext } = await window.compressImage(file, opts.preset);
        const { url } = await api('/api/admin/upload', 'POST', { data: await toB64(blob) });
        changed(url); show(url);
        info.textContent = `${kb(file.size)} → ${kb(blob.size)} ${ext.toUpperCase()}. Save changes to make it live.`;
      } catch (e) { info.textContent = e.message; }
      finally { busy = false; $('#edPublish').disabled = false; input.value = ''; }
    };
    show(value);
    wrap.append(img, input, info);
  } else if (kind === 'check') {
    const input = el('input', { id, type: 'checkbox', checked: !!value });
    input.onchange = () => changed(input.checked);
    wrap.append(input);
  } else if (kind === 'select') {
    const input = el('select', { id });
    for (const option of opts.options || []) {
      const [optionValue, optionLabel] = Array.isArray(option) ? option : [option, option];
      input.append(el('option', { value: optionValue, textContent: optionLabel, selected: optionValue === value }));
    }
    input.onchange = () => changed(input.value);
    wrap.append(input);
  } else {
    const input = el(kind === 'area' ? 'textarea' : 'input', { id, value: value ?? '', placeholder: opts.placeholder || '' });
    if (kind === 'number') Object.assign(input, { type: 'number', min: 0 });
    if (kind === 'area') input.rows = 3;
    input.oninput = () => changed(input.value);
    wrap.append(input);
  }
  return wrap;
}
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const group = (title, ...kids) => el('details', {}, el('summary', { textContent: title }), ...kids);

// keep: items (rooms) are hidden rather than removed, because bookings belong to them.
function renderList(spec, items, holder) {
  const redraw = () => { dirty = true; renderList(spec, items, holder); };
  const btn = (text, fn, disabled) => el('button', { type: 'button', className: 'ghost', textContent: text, disabled: !!disabled, onclick: fn });
  holder.replaceChildren(...items.map((item, i) => el('fieldset', {},
    ...spec.fields.map(([k, label, kind]) => control(label, item[k], kind, (v) => (item[k] = v), { preset: spec.preset || (spec.keep ? 'room' : 'gallery') })),
    el('div', { className: 'bar' },
      btn('Move up', () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; redraw(); }, i === 0),
      btn('Move down', () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; redraw(); }, i === items.length - 1),
      ...(spec.keep && item.slug ? [] : [btn('Remove', () => { items.splice(i, 1); redraw(); })])))),
    btn(spec.add, () => { items.push({ ...spec.blank }); redraw(); }));
}
const list = (spec, items) => { const holder = el('div'); renderList(spec, items, holder); return holder; };

function render() {
  const sections = Object.entries(SECTIONS).map(([key, [title, fields]]) => group(title,
    ...fields.map(([k, label, kind = 'text', options]) => control(label, content[key][k], kind, (v) => (content[key][k] = v),
      { preset: k === 'logo' ? 'logo' : key === 'hero' ? 'hero' : 'gallery', options })),
    ...(LISTS[key] ? [list(LISTS[key], content[key][LISTS[key].property || 'items'] || [])] : [])));
  sections.splice(2, 0, group('Rooms', list(ROOMS, rooms)));
  $('#edForm').replaceChildren(...sections);
}

async function load() {
  note('Loading the website…');
  try {
    ({ content, rooms } = await api('/api/admin/content'));
    dirty = false; render();
    $('#edWork').classList.remove('hidden'); note('Make your changes, then save.');
  } catch (e) { note(e.message, true); }
}

async function save() {
  if (busy) return;
  const btn = $('#edPublish'); btn.disabled = true; busy = true; $('#edForm').inert = true; note('Saving…');
  try {
    ({ content, rooms } = await api('/api/admin/content', 'PUT', { content, rooms }));
    dirty = false; render();
    note('Saved. Reload the website to see your changes.');
  } catch (e) { note(e.message, true); }
  finally { btn.disabled = false; busy = false; $('#edForm').inert = false; }
}

async function preview() {
  try {
    const { html } = await api('/api/admin/content', 'POST', { content, rooms });
    const frame = $('#edFrame');
    frame.srcdoc = html.replace('<head>', `<head><base href="${location.origin}/">`);
    frame.classList.remove('hidden'); frame.scrollIntoView();
  } catch (e) { note(e.message, true); }
}

$('#edPublish').onclick = save;
$('#edPreview').onclick = preview;
$('#edDiscard').onclick = () => {
  if (dirty && !confirm('Discard your unsaved changes?')) return;
  $('#edFrame').classList.add('hidden'); load();
};
$('#logout').addEventListener('click', () => {
  content = rooms = undefined; dirty = false; note('');
  $('#edForm').replaceChildren(); $('#edWork').classList.add('hidden'); $('#edFrame').classList.add('hidden');
});
window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('[data-view]').forEach((t) => t.setAttribute('aria-pressed', t === b));
  $('#bookingsView').classList.toggle('hidden', b.dataset.view !== 'bookings');
  $('#editor').classList.toggle('hidden', b.dataset.view !== 'content');
  $('#feedbackView').classList.toggle('hidden', b.dataset.view !== 'feedback');
  $('#passwordView').classList.toggle('hidden', b.dataset.view !== 'password');
  if (b.dataset.view === 'content' && !content) load();
  if (b.dataset.view === 'feedback') window.loadFeedback?.();
}));
})();
