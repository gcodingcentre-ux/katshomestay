/* Turns an uploaded photo into a small web image, entirely in the browser.
   window.compressImage(file, 'hero' | 'gallery' | 'room' | 'logo') -> { blob, ext } */
(() => {
const PRESETS = { hero: [1920, 250], gallery: [1600, 180], room: [1200, 130], logo: [320, 40] }; // [longest side px, target KB]
const CDN = 'https://cdn.jsdelivr.net/npm/';

const scripts = {};
const loadScript = (src) => (scripts[src] ||= new Promise((ok, no) => {
  const s = Object.assign(document.createElement('script'), { src, onload: ok });
  s.onerror = () => { delete scripts[src]; no(new Error('Could not download the converter. Check your connection.')); };
  document.head.append(s);
}));

const viaImg = (file) => new Promise((ok, no) => { // SVG and anything createImageBitmap rejects
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); ok(img); };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('decode')); };
  img.src = url;
});

async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  try { return await viaImg(file); } catch {}
  if (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type)) {
    await loadScript(CDN + 'heic-to@1.6.7/dist/iife/heic-to.js');
    return window.HeicTo({ blob: file, type: 'bitmap' });
  }
  if (/\.tiff?$/i.test(file.name) || file.type === 'image/tiff') {
    await loadScript(CDN + 'pako@1.0.11/dist/pako.min.js');
    await loadScript(CDN + 'utif@3.1.0/UTIF.js');
    const buf = await file.arrayBuffer(), ifds = window.UTIF.decode(buf);
    window.UTIF.decodeImage(buf, ifds[0]);
    const { width, height } = ifds[0];
    const data = new ImageData(new Uint8ClampedArray(window.UTIF.toRGBA8(ifds[0]).buffer), width, height);
    return createImageBitmap(data);
  }
  throw new Error('decode');
}

const encode = (canvas, type, q) => new Promise((ok) => canvas.toBlob(ok, type, q));
const hasAlpha = (ctx, w, h) => { const d = ctx.getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; };

window.compressImage = async (file, preset = 'gallery') => {
  const [maxSide, targetKB] = PRESETS[preset];
  let src;
  try { src = await decode(file); }
  catch (e) { throw new Error(e.message.startsWith('Could not') ? e.message : 'This file could not be read as a photo. Export it as JPG or PNG and try again.'); }

  const w0 = src.width || 1024, h0 = src.height || 1024; // some SVGs report no size
  let scale = Math.min(1, maxSide / Math.max(w0, h0));
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });

  for (;;) {
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

    // Browsers that cannot write WebP silently return PNG, so check the type.
    let type = 'image/webp', blob = await encode(canvas, type, 0.82);
    if (blob?.type !== type) {
      type = hasAlpha(ctx, canvas.width, canvas.height) ? 'image/png' : 'image/jpeg';
      blob = await encode(canvas, type, 0.82);
    }
    for (let q = 0.74; type !== 'image/png' && blob.size > targetKB * 1024 && q >= 0.5; q -= 0.08) blob = await encode(canvas, type, q);

    if (!blob) throw new Error('This photo is too large to process on this device.');
    // Still too big at the lowest acceptable quality: shrink the dimensions.
    if (blob.size <= targetKB * 1024 || Math.max(canvas.width, canvas.height) <= maxSide / 2) {
      return { blob, ext: { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[type] };
    }
    scale *= 0.85;
  }
};
})();
