import { allow, serverError } from '../lib/http.js';
import { publicData } from '../lib/store.js';
import { renderPage } from '../lib/render.js';

// GET / -> the website, built from what is saved in the admin dashboard.
export default async function handler(req, res) {
  if (!allow(req, res, ['GET', 'HEAD'])) return;
  try {
    const { content, rooms } = await publicData();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).end(renderPage(content, rooms));
  } catch (e) { serverError(res, e); }
}
