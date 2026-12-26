// one photo at a time: crop, light, color

import { $, copy, make_dial, press, toast } from './dom.js';
import { full_size, ratio, render, shrink, untouched } from './photos.js';
import { keep_order, photos, settings } from './state.js';
import { drop_photo, save_photo } from './store.js';
import { layout, paint } from './feed.js';
import { paint_tones } from './tools.js';
import { open_save } from './download.js';

let current = null;
let sharp = null; // bigger copy, shows up a moment later
let peeking = false;
let drawing = 0;
let settle = 0;

function draw(quick) {
  cancelAnimationFrame(drawing);
  drawing = requestAnimationFrame(() => {
    if (!current) return;
    const r = ratio(current, settings.shape);
    const w = quick ? 480 : 960;
    const c = $('big');
    c.style.aspectRatio = r;
    c.style.width = `min(100cqw, ${100 * r}cqh)`;
    copy(c, render(sharp || current.src, current, w, Math.round(w / r), peeking ? null : settings.tone));
    press($('raw'), current.own.raw);
  });
}

function draw_live() {
  draw(true);
  clearTimeout(settle);
  settle = setTimeout(draw, 160);
}

const tools = [
  ['light', 'light', -40, 40],
  ['color', 'color', -100, 60],
  ['mix', 'strength', 0, 100],
  ['zoom', 'zoom', 100, 300],
];
const sync = make_dial($('photo-tools'), tools, () => current?.own ?? untouched(), draw_live);

function put_back() {
  if (!current || !photos.includes(current)) return;
  paint(current);
  save_photo(current, photos.indexOf(current));
}

export async function open_editor(p) {
  put_back();
  current = p;
  sharp = null;
  const i = photos.indexOf(p);
  $('which').textContent = `${i + 1} of ${photos.length}`;
  $('prev').hidden = i === 0;
  $('next').hidden = i === photos.length - 1;
  sync();
  if (!$('editor').open) $('editor').showModal();
  draw();
  const big = await full_size(p).catch(() => null);
  if (current !== p || !big) return;
  sharp = shrink(big, 1600);
  draw();
}

function step(by) {
  const p = photos[photos.indexOf(current) + by];
  if (p) open_editor(p);
}
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('editor').onkeydown = (e) => {
  if (e.target.type === 'range') return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
};

$('editor-close').onclick = () => $('editor').close();
$('editor').onclose = () => {
  put_back();
  current = sharp = null;
  document.body.append($('toast'));
  paint_tones();
};

function peek(on) {
  if (peeking === on) return;
  peeking = on;
  draw();
}
$('peek').onpointerdown = () => peek(true);
$('peek').onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') peek(true); };
$('peek').oncontextmenu = (e) => e.preventDefault();
for (const name of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) {
  $('peek').addEventListener(name, () => peek(false));
}

$('raw').onclick = () => {
  current.own.raw = !current.own.raw;
  draw();
};
$('reset').onclick = () => {
  current.own = untouched();
  sync();
  draw();
};
$('photo-save').onclick = () => {
  put_back();
  open_save([current]);
};
$('remove').onclick = () => {
  const p = current;
  const i = photos.indexOf(p);
  photos.splice(i, 1);
  drop_photo(p.id);
  $('editor').close();
  layout();
  paint_tones();
  toast('photo removed', 'undo', () => {
    photos.splice(i, 0, p);
    layout();
    paint(p);
    paint_tones();
    keep_order();
  });
};

// drag to pick what stays in the crop
let pan = null;
$('big').onpointerdown = (e) => {
  if (pan) return;
  pan = { id: e.pointerId, x: e.clientX, y: e.clientY, from_x: current.own.x, from_y: current.own.y };
  $('big').setPointerCapture(e.pointerId);
};
$('big').onpointermove = (e) => {
  if (pan?.id !== e.pointerId) return;
  const box = $('big').getBoundingClientRect();
  const { src, own } = current;
  const k = Math.max(box.width / src.width, box.height / src.height) * own.zoom / 100;
  const move = (by, room, from) => (room < 1 ? from : Math.max(0, Math.min(1, from - by / room)));
  own.x = move(e.clientX - pan.x, src.width * k - box.width, pan.from_x);
  own.y = move(e.clientY - pan.y, src.height * k - box.height, pan.from_y);
  draw_live();
};
$('big').onpointerup = $('big').onpointercancel = () => { pan = null; };
