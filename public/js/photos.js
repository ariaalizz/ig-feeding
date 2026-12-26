import { read_light, make_table, apply_table } from './color.js';

// original has no fixed ratio, it takes the one from each photo
export const shapes = { '3:4': 3 / 4, '4:5': 4 / 5, '1:1': 1, '9:16': 9 / 16, original: null };
export const ratio = (p, shape) => shapes[shape] ?? p.src.width / p.src.height;
export const untouched = () => ({ mix: 100, light: 0, color: 0, zoom: 100, x: 0.5, y: 0.5, raw: false });

export function make_canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function decode(blob) {
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      done(img);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail(new Error('not an image we can read'));
    };
    img.src = url;
  });
}

export function shrink(img, max) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = make_canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const to_jpg = (c, quality) => new Promise((done, fail) => {
  c.toBlob((blob) => (blob ? done(blob) : fail(new Error('no jpg'))), 'image/jpeg', quality);
});

function measure(p) {
  const small = shrink(p.src, 180);
  p.read = read_light(small.getContext('2d').getImageData(0, 0, small.width, small.height).data);
  return p;
}

export async function from_file(file) {
  const big = shrink(await decode(file), 2400);
  const buf = await (await to_jpg(big, 0.95)).arrayBuffer();
  const p = measure({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: file.name.replace(/\.[^.]+$/, '') || 'photo',
    buf,
    own: untouched(),
    src: shrink(big, 800),
  });
  big.width = 0;
  return p;
}

export async function from_row({ id, name, buf, own }) {
  const src = shrink(await decode(new Blob([buf], { type: 'image/jpeg' })), 800);
  return measure({ id, name, buf, own: { ...untouched(), ...own }, src });
}

export const full_size = async (p) => shrink(await decode(new Blob([p.buf], { type: 'image/jpeg' })), 2400);

// no tone means no edit, that's how we draw the "before"
export function render(src, p, w, h, tone) {
  const c = make_canvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const k = Math.max(w / src.width, h / src.height) * p.own.zoom / 100;
  const sw = src.width * k, sh = src.height * k;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, (w - sw) * p.own.x, (h - sh) * p.own.y, sw, sh);
  if (tone && !p.own.raw) {
    const pixels = ctx.getImageData(0, 0, w, h);
    apply_table(pixels.data, make_table(p.read, tone, p.own));
    ctx.putImageData(pixels, 0, 0);
  }
  return c;
}

export async function export_jpg(p, tone, shape) {
  const src = await full_size(p);
  const r = shapes[shape] ?? src.width / src.height;
  const room = Math.min(src.width, src.height * r) * 100 / p.own.zoom;
  const w = Math.round(Math.min(1440, Math.max(720, room)));
  const c = render(src, p, w, Math.round(w / r), tone);
  const blob = await to_jpg(c, 0.94);
  src.width = c.width = 0; // safari holds on to canvas memory otherwise
  return blob;
}
