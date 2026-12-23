/* Website content editor for /admin.
   Reads public/index.html from the GitHub repo, edits it in the browser and commits it back with any
   new photos. Vercel then redeploys. No server or database code is involved. */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PAGE = 'public/index.html';
const box = $('#editor');

let cfg, baseSha, doc, model, apiRooms = [], dirty = false, busy = false;
const uploads = new Map(); // site path -> { blob, url }

/* ---------- GitHub ---------- */
async function gh(path, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${cfg.repo}${path}`, {
    ...opts, cache: 'no-store',
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const why = { 401: 'GitHub rejected the token. Check that it is correct and not expired.',
      403: 'GitHub refused. The token needs "Contents: Read and write" on this repository.',
      404: 'Repository, branch or file not found. Check the names and the token\'s repository access.' }[r.status];
    throw new Error(why || d.message || 'GitHub request failed.');
  }
  return d;
}
const fromB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const toB64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob);
});
const headSha = async () => (await gh(`/git/ref/heads/${encodeURIComponent(cfg.branch)}`)).object.sha;
const pageAt = (ref) => gh(`/contents/${PAGE}?ref=${ref}`);

/* ---------- Reading and writing the page ---------- */
// Text of an element, ignoring child elements except <br>.
const getText = (n) => [...n.childNodes].map((c) => (c.nodeName === 'BR' ? '\n' : c.nodeType === 3 ? c.textContent : '')).join('').trim();
function setText(n, value) {
  [...n.childNodes].filter((c) => c.nodeType === 3 || c.nodeName === 'BR').forEach((c) => c.remove());
  value.split('\n').forEach((line, i) => { if (i) n.append(doc.createElement('br')); n.append(line); });
}

// [group, label, selector, kind]. kind: text | area | img | or an attribute name.
// A selector that matches several elements (brand, logo) updates all of them.
const FIELDS = [
  ['Site basics', 'Site name (header and footer)', '.brand', 'text'],
  ['Site basics', 'Logo', '.mark, .badge.a img', 'img'],
  ['Site basics', 'Browser tab title', 'title', 'text'],
  ['Site basics', 'Search engine description', 'meta[name=description]', 'content'],
  ['Menu', 'Mobile menu button', '#menu', 'text'],
  ['Menu', '"Book" button', 'nav .btn', 'text'],
  ['Top banner', 'Background photo', '.hero>.photo', 'img'],
  ['Top banner', 'Photo description', '.hero>.photo', 'alt'],
  ['Top banner', 'Small tag', '.hero .tag', 'text'],
  ['Top banner', 'Heading', '.hero h1', 'area'],
  ['Top banner', 'Text', '.hero p', 'area'],
  ['Top banner', 'Button', '.hero .btn', 'text'],
  ['Booking form', 'Name label', '#book label:nth-of-type(1)', 'text'],
  ['Booking form', 'Name hint', '#book [name=name]', 'placeholder'],
  ['Booking form', 'Phone label', '#book label:nth-of-type(2)', 'text'],
  ['Booking form', 'Phone hint', '#book [name=phone]', 'placeholder'],
  ['Booking form', 'Room label', '#book label:nth-of-type(3)', 'text'],
  ['Booking form', 'Check-in label', '#book label:nth-of-type(4)', 'text'],
  ['Booking form', 'Check-out label', '#book label:nth-of-type(5)', 'text'],
  ['Booking form', 'Guests label', '#book label:nth-of-type(6)', 'text'],
  ['Booking form', 'Button', '#book .btn', 'text'],
  ['About', 'Heading', '.about h2', 'text'],
  ['About', 'Text', '.about h2 + p', 'area'],
  ['About', 'Button', '.about .btn', 'text'],
  ['About', 'Photo', '.frame>.photo', 'img'],
  ['About', 'Photo description', '.frame>.photo', 'alt'],
  ['About', 'Round badge symbol', '.badge.b', 'text'],
  ['Section headings', 'Rooms', '#rooms h2', 'text'],
  ['Section headings', 'Gallery', '#gallery h2', 'text'],
  ['Section headings', 'A day with us', '#day h2', 'text'],
  ['Section headings', 'Getting here', '#reach h2', 'text'],
  ['Section headings', 'Getting here question', '#reach h2 + p', 'text'],
  ['Footer', 'About line', 'footer .foot>div:nth-child(1) p', 'area'],
  ['Footer', 'Links heading', 'footer .foot>div:nth-child(2) h3', 'text'],
  ['Footer', 'Contact heading', 'footer .foot>div:nth-child(3) h3', 'text'],
  ['Footer', 'Address, phone, email', 'footer .foot>div:nth-child(3) p', 'area'],
  ['Footer', 'Copyright line', 'footer small', 'text'],
];
const LISTS = {
  gallery: { title: 'Gallery photos', add: 'Add photo', blank: { src: '', alt: '', wide: false },
    fields: [['src', 'Photo', 'img'], ['alt', 'Photo description', 'text'], ['wide', 'Full width', 'check']] },
  day: { title: 'A day with us', add: 'Add step', blank: { title: '', text: '' },
    fields: [['title', 'Time of day', 'text'], ['text', 'What happens', 'area']] },
  tabs: { title: 'Getting here options', add: 'Add arrival point', blank: { label: '', info: '' },
    fields: [['label', 'Button', 'text'], ['info', 'Directions', 'area']] },
};
const ROOM_FIELDS = [['name', 'Name', 'text'], ['description', 'Description', 'area'],
  ['price_per_night', 'Price per night (₹)', 'number'], ['image_url', 'Photo', 'img']];

function readModel() {
  const saved = JSON.parse($('#room-content', doc)?.textContent || '{}');
  return {
    fields: FIELDS.map(([, , sel, kind]) => {
      const n = $(sel, doc);
      if (!n) return null;
      return kind === 'text' || kind === 'area' ? getText(n) : n.getAttribute(kind === 'img' ? 'src' : kind) || '';
    }),
    nav: $$('#links a', doc).map((a) => ({ href: a.getAttribute('href'), label: getText(a) })),
    button: saved.button || getText($('.card .btn', doc)),
    rooms: $$('.card', doc).map((c) => {
      const slug = $('[data-room]', c).dataset.room;
      return { slug, fallbackName: getText($('h3', c)), ...(saved.rooms?.[slug] || {}) };
    }),
    gallery: $$('.gallery figure', doc).map((f) => ({ src: $('img', f).getAttribute('src'), alt: $('img', f).alt, wide: f.classList.contains('wide') })),
    day: $$('#day li', doc).map((li) => ({ title: getText($('h3', li)), text: getText(li) })),
    tabs: $$('.tabs button', doc).map((b) => ({ label: getText(b), info: b.dataset.info })),
  };
}

function buildPage() {
  const out = doc.cloneNode(true);
  const work = doc; doc = out; // setText creates nodes in the document being written
  FIELDS.forEach(([, , sel, kind], i) => {
    const v = model.fields[i];
    if (v === null) return;
    $$(sel, out).forEach((n) => {
      if (kind === 'text' || kind === 'area') setText(n, v);
      else n.setAttribute(kind === 'img' ? 'src' : kind, v);
    });
    if (sel.startsWith('.mark')) $('link[rel=icon]', out).setAttribute('href', v);
  });
  model.nav.forEach(({ href, label }) => $$('#links a, footer li a', out).filter((a) => a.getAttribute('href') === href).forEach((a) => setText(a, label)));

  // Rooms: stored as display overrides (read by main.js) and written into the fallback cards.
  const overrides = {};
  model.rooms.forEach(({ slug, fallbackName, ...room }) => {
    const o = Object.fromEntries(ROOM_FIELDS.map(([k]) => [k, String(room[k] ?? '').trim()]).filter(([, v]) => v));
    overrides[slug] = o;
    const card = $(`[data-room="${slug}"]`, out).closest('.card');
    if (o.name) { setText($('h3', card), o.name); $('img', card).alt = o.name; const opt = $(`#book option[value="${slug}"]`, out); if (opt) opt.textContent = o.name; }
    if (o.description) setText($('p:not(.price)', card), o.description);
    if (o.image_url) $('img', card).setAttribute('src', o.image_url);
    $('.price', card)?.remove();
    if (o.price_per_night) {
      const price = out.createElement('p');
      price.className = 'price';
      price.textContent = `From ₹${Number(o.price_per_night).toLocaleString('en-IN')} / night`;
      $('.btn', card).before(price);
    }
    setText($('.btn', card), model.button);
  });
  let data = $('#room-content', out);
  if (!data) { data = out.createElement('script'); data.type = 'application/json'; data.id = 'room-content'; out.body.prepend(data); }
  data.textContent = JSON.stringify({ button: model.button, rooms: overrides }).replace(/</g, '\\u003c');

  const fill = (sel, items, make) => $(sel, out).replaceChildren(...items.map(make));
  const node = (tag, attrs = {}, text) => { const n = out.createElement(tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text !== undefined) setText(n, text); return n; };
  fill('.gallery', model.gallery, (g) => {
    const f = node('figure', { class: g.wide ? 'wide' : '' });
    f.append(node('img', { class: 'photo', src: g.src, alt: g.alt, loading: 'lazy' }));
    return f;
  });
  fill('#day ol', model.day, (d) => { const li = node('li'); li.append(node('h3', {}, d.title), d.text); return li; });
  fill('.tabs', model.tabs, (t, i) => node('button', { 'aria-pressed': String(i === 0), 'data-info': t.info }, t.label));
  doc = work;
  return '<!DOCTYPE html>' + out.documentElement.outerHTML;
}

/* ---------- Form ---------- */
const note = (text, bad) => { const n = $('#edMsg'); n.textContent = text; n.className = bad ? 'bad' : 'muted'; };
const thumb = (path) => uploads.get(path)?.url || path;

function control(label, value, kind, onChange, opts = {}) {
  const wrap = el('div', { className: 'field' });
  const id = 'f' + Math.random().toString(36).slice(2);
  wrap.append(el('label', { htmlFor: id, textContent: label }));
  const changed = (v) => { dirty = true; onChange(v); };
  if (kind === 'img') {
    const img = el('img', { className: 'thumb', alt: '' });
    const show = (p) => { img.hidden = !p; if (p) img.src = thumb(p); };
    const info = el('span', { className: 'muted' });
    const input = el('input', { id, type: 'file', accept: 'image/*,.heic,.heif,.tif,.tiff' });
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      info.textContent = 'Compressing…'; busy = true; $('#edPublish').disabled = true;
      try {
        const { blob, ext } = await window.compressImage(file, opts.preset);
        const stem = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'photo';
        const path = `/images/uploads/${stem}-${Date.now().toString(36)}.${ext}`; // unique: /images is cached for a year
        uploads.set(path, { blob, url: URL.createObjectURL(blob) });
        changed(path); show(path);
        info.textContent = `${kb(file.size)} → ${kb(blob.size)} ${ext.toUpperCase()}. Publish to make it live.`;
      } catch (e) { info.textContent = e.message; }
      finally { busy = false; $('#edPublish').disabled = false; input.value = ''; }
    };
    show(value);
    wrap.append(img, input, info);
  } else if (kind === 'check') {
    const input = el('input', { id, type: 'checkbox', checked: !!value });
    input.onchange = () => changed(input.checked);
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

function renderList(key, holder) {
  const spec = LISTS[key], items = model[key];
  const redraw = () => { dirty = true; renderList(key, holder); };
  const btn = (text, fn, disabled) => el('button', { type: 'button', className: 'ghost', textContent: text, disabled: !!disabled, onclick: fn });
  holder.replaceChildren(...items.map((item, i) => el('fieldset', {},
    ...spec.fields.map(([k, label, kind]) => control(label, item[k], kind, (v) => (item[k] = v), { preset: 'gallery' })),
    el('div', { className: 'bar' },
      btn('Move up', () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; redraw(); }, i === 0),
      btn('Move down', () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; redraw(); }, i === items.length - 1),
      btn('Remove', () => { items.splice(i, 1); redraw(); }, items.length === 1)))),
    btn(spec.add, () => { items.push({ ...spec.blank }); redraw(); }));
}

function render() {
  const groups = new Map();
  const inGroup = (name, node) => { if (!groups.has(name)) groups.set(name, group(name)); groups.get(name).append(node); };
  FIELDS.forEach(([g, label, sel, kind], i) => {
    if (model.fields[i] === null) return;
    const preset = sel.startsWith('.mark') ? 'logo' : sel.startsWith('.hero') ? 'hero' : 'gallery';
    inGroup(g, control(label, model.fields[i], kind, (v) => (model.fields[i] = v), { preset }));
  });
  model.nav.forEach((l) => inGroup('Menu', control(`Link to ${l.href}`, l.label, 'text', (v) => (l.label = v))));

  const rooms = group('Rooms', el('p', { className: 'muted', textContent: 'These change what the website shows. A blank field keeps the value from the database. Booking records, capacity and visibility still come from the database.' }),
    control('"Book" button on each card', model.button, 'text', (v) => (model.button = v)),
    ...model.rooms.map((room) => {
      const live = apiRooms.find((r) => r.slug === room.slug) || {};
      return el('fieldset', {}, el('legend', { textContent: live.name || room.fallbackName }),
        ...ROOM_FIELDS.map(([k, label, kind]) => control(label, room[k] || '', kind, (v) => (room[k] = v), { placeholder: String(live[k] ?? ''), preset: 'room' })));
    }));
  const lists = Object.keys(LISTS).map((key) => { const holder = el('div'); renderList(key, holder); return group(LISTS[key].title, holder); });
  $('#edForm').replaceChildren(...groups.values(), rooms, ...lists);
}

/* ---------- Actions ---------- */
async function connect() {
  cfg = { repo: $('#ghRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''),
    branch: $('#ghBranch').value.trim() || 'main', token: $('#ghToken').value.trim() };
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo) || !cfg.token) return note('Enter the repository as owner/name, and a token.', true);
  note('Loading the website…');
  try {
    await load();
    try { localStorage.setItem('kat_repo', cfg.repo); localStorage.setItem('kat_branch', cfg.branch); } catch {}
    sessionStorage.setItem('kat_gh_token', cfg.token);
    $('#ghForm').classList.add('hidden'); $('#edWork').classList.remove('hidden');
    note('Make your changes, then publish.');
  } catch (e) { note(e.message, true); }
}
async function load() {
  const page = await pageAt(await headSha());
  baseSha = page.sha;
  doc = new DOMParser().parseFromString(fromB64(page.content), 'text/html');
  apiRooms = await fetch('/api/rooms').then((r) => r.json()).then((d) => d.rooms || []).catch(() => []);
  model = readModel(); uploads.clear(); dirty = false; render();
}

function problem() {
  if (model.gallery.some((g) => !g.src)) return 'Every gallery item needs a photo. Upload one or remove the item.';
  if (model.tabs.some((t) => !t.label.trim())) return 'Every "Getting here" option needs a button name.';
  if (!model.button.trim()) return 'The room "Book" button needs a label.';
  return '';
}

async function publish() {
  if (busy) return;
  const bad = problem();
  if (bad) return note(bad, true);
  if (!dirty) return note('There are no changes to publish.');
  const btn = $('#edPublish'); btn.disabled = true; busy = true; note('Publishing…');
  $('#edForm').inert = true; // no edits while saving, they would be lost
  try {
    const head = await headSha();
    if ((await pageAt(head)).sha !== baseSha) throw new Error('The website was changed somewhere else since you loaded it. Use "Discard changes" to reload, then edit again.');
    const html = buildPage();
    const tree = [{ path: PAGE, mode: '100644', type: 'blob', content: html }];
    for (const [path, { blob }] of uploads) {
      if (!html.includes(path)) continue; // replaced or removed before publishing
      const { sha } = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: await toB64(blob), encoding: 'base64' }) });
      tree.push({ path: 'public' + path, mode: '100644', type: 'blob', sha });
    }
    const parent = await gh(`/git/commits/${head}`);
    const newTree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
    const commit = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: 'Update website content from admin panel', tree: newTree.sha, parents: [head] }) });
    await gh(`/git/refs/heads/${encodeURIComponent(cfg.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
    baseSha = (await pageAt(commit.sha)).sha;
    doc = new DOMParser().parseFromString(html, 'text/html');
    dirty = false;
    note('Published. The website updates once Vercel finishes deploying, usually within a minute or two.');
  } catch (e) { note(e.message, true); }
  finally { btn.disabled = false; busy = false; $('#edForm').inert = false; }
}

function preview() {
  let html = buildPage().replace('<head>', `<head><base href="${location.origin}/">`);
  uploads.forEach(({ url }, path) => { html = html.split(path).join(url); });
  const frame = $('#edFrame');
  frame.srcdoc = html; frame.classList.remove('hidden'); frame.scrollIntoView();
}

function reset() {
  sessionStorage.removeItem('kat_gh_token');
  $('#ghToken').value = ''; $('#edForm').replaceChildren(); $('#edFrame').classList.add('hidden');
  $('#edWork').classList.add('hidden'); $('#ghForm').classList.remove('hidden');
  uploads.clear(); dirty = false; note('');
}

$('#ghConnect').onclick = connect;
$('#edPublish').onclick = publish;
$('#edPreview').onclick = preview;
$('#edDiscard').onclick = async () => {
  if (dirty && !confirm('Discard your unpublished changes?')) return;
  try { await load(); $('#edFrame').classList.add('hidden'); note('Reloaded the published version.'); } catch (e) { note(e.message, true); }
};
$('#logout').addEventListener('click', reset);
window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
$$('[data-view]').forEach((b) => (b.onclick = () => {
  $$('[data-view]').forEach((t) => t.setAttribute('aria-pressed', t === b));
  $('#bookingsView').classList.toggle('hidden', b.dataset.view !== 'bookings');
  box.classList.toggle('hidden', b.dataset.view !== 'content');
  $('#contactView', document).classList.toggle('hidden', b.dataset.view !== 'contact');
}));
try { $('#ghRepo').value = localStorage.getItem('kat_repo') || ''; $('#ghBranch').value = localStorage.getItem('kat_branch') || 'main'; } catch {}
$('#ghToken').value = sessionStorage.getItem('kat_gh_token') || '';
})();
