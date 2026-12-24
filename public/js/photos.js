import { analyze, makeLut, applyLut } from './color.js';

// Original no tiene proporción fija: usa la de cada foto.
export const SHAPES = { '3:4': 3 / 4, '4:5': 4 / 5, '1:1': 1, '9:16': 9 / 16, Original: null };
export const ratio = (p, shape) => SHAPES[shape] ?? p.src.width / p.src.height;
export const plain = () => ({ mix: 100, luz: 0, color: 0, zoom: 100, x: 0.5, y: 0.5, raw: false });

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export const decode = (blob) => new Promise((ok, no) => {
  const url = URL.createObjectURL(blob), img = new Image();
  img.onload = () => { ok(img); setTimeout(() => URL.revokeObjectURL(url), 2000); };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('formato')); };
  img.src = url;
});

export function fit(img, max) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export const toJpeg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('jpeg'))), 'image/jpeg', q));

export function measure(p) {
  const s = fit(p.src, 180);
  p.m = analyze(s.getContext('2d').getImageData(0, 0, s.width, s.height).data);
  return p;
}

export async function fromFile(file) {
  const big = fit(await decode(file), 2400);
  const buf = await (await toJpeg(big, 0.95)).arrayBuffer();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const p = measure({ id, buf, name: file.name.replace(/\.[^.]+$/, '') || 'foto', o: plain(), src: fit(big, 800) });
  big.width = 0;
  return p;
}

export async function fromRow(r) {
  const src = fit(await decode(new Blob([r.buf], { type: 'image/jpeg' })), 800);
  return measure({ id: r.id, buf: r.buf, name: r.name, o: { ...plain(), ...r.o }, src });
}

export const fullSize = async (p) => fit(await decode(new Blob([p.buf], { type: 'image/jpeg' })), 2400);

export function render(src, p, w, h, tone) {
  const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
  const k = Math.max(w / src.width, h / src.height) * p.o.zoom / 100;
  const W = src.width * k, H = src.height * k;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, (w - W) * p.o.x, (h - H) * p.o.y, W, H);
  if (tone && !p.o.raw) {
    const d = x.getImageData(0, 0, w, h);
    applyLut(d.data, makeLut(p.m, tone, p.o));
    x.putImageData(d, 0, 0);
  }
  return c;
}

export async function exportJpeg(p, tone, shape) {
  const s = await fullSize(p), ar = SHAPES[shape] ?? s.width / s.height;
  const w = Math.round(Math.min(1440, Math.max(720, Math.min(s.width, s.height * ar) * 100 / p.o.zoom)));
  const c = render(s, p, w, Math.round(w / ar), tone);
  const blob = await toJpeg(c, 0.94);
  s.width = c.width = 0; // Safari no suelta la memoria del canvas por su cuenta
  return blob;
}
