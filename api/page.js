import { allow, serverError } from '../lib/http.js';
import { publicData } from '../lib/store.js';
import { renderPage } from '../lib/render.js';

const ROUTES = new Set(['/', '/about', '/rooms', '/gallery', '/experiences', '/contact']);

function getRoute(req) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const fromQuery = url.searchParams.get('route');
  if (fromQuery && ROUTES.has(fromQuery)) return fromQuery;
  if (ROUTES.has(url.pathname)) return url.pathname;
  const original = req.headers['x-vercel-original-path'] || req.headers['x-matched-path'];
  if (typeof original === 'string') {
    const clean = original.split('?')[0];
    if (ROUTES.has(clean)) return clean;
  }
  return '/';
}

// GET /, /about, /rooms, /gallery, /experiences, /contact -> the page built from saved content.
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'HEAD'])) return;
  try {
    const { content, rooms, feedback } = await publicData();
    const html = renderPage(content, rooms, getRoute(req), feedback);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(html);
  } catch (e) {
    serverError(res, e);
  }
}
