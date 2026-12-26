// bottom panel: tones, adjust and shape

import { $, copy, make_dial, press } from './dom.js';
import { make_canvas, render, shapes } from './photos.js';
import { keep, photos, settings, tones } from './state.js';
import { layout, repaint } from './feed.js';
import { close_posts } from './profile.js';

const tabs = [...document.querySelectorAll('[data-panel]')];
for (const tab of tabs) {
  tab.onclick = () => tabs.forEach((t) => {
    t.setAttribute('aria-current', t === tab);
    $(`panel-${t.dataset.panel}`).hidden = t !== tab;
  });
}

const tools = [
  ['light', 'background', 75, 98],
  ['contrast', 'contrast', -40, 100],
  ['black', 'soft blacks', 0, 25],
  ['color', 'color', 0, 120],
  ['warmth', 'warmth', -20, 20],
  ['clean', 'clean up', 0, 100],
];
const sync_tone = make_dial($('panel-adjust'), tools, () => settings.tone, () => {
  mark_tone();
  keep();
  repaint();
});

const cards = Object.entries(tones).map(([name, tone]) => {
  const card = document.createElement('button');
  card.append(make_canvas(128, 164), name);
  card.onclick = () => {
    settings.tone = { ...tone };
    mark_tone();
    sync_tone();
    keep();
    repaint();
  };
  return card;
});
$('panel-tones').append(...cards);

function mark_tone() {
  Object.values(tones).forEach((tone, i) => {
    press(cards[i], Object.keys(tone).every((k) => tone[k] === settings.tone[k]));
  });
}

// no photo yet, so show the light and the black of each tone
function swatch(c, tone) {
  const ctx = c.getContext('2d');
  const hue = tone.warmth < 0 ? 210 : 38;
  const shade = (l) => `hsl(${hue} ${Math.abs(tone.warmth) * 3}% ${l}%)`;
  ctx.fillStyle = shade(tone.light);
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = shade(tone.black + 6);
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height * 0.55, c.width * 0.27, 0, Math.PI * 2);
  ctx.fill();
}

let shown = '';
export function paint_tones() {
  const p = photos[0];
  const now = p ? p.id + JSON.stringify(p.own) : 'empty';
  if (now === shown) return;
  shown = now;
  Object.values(tones).forEach((tone, i) => {
    const c = cards[i].firstChild;
    if (p) copy(c, render(p.src, p, 128, 164, tone));
    else swatch(c, tone);
  });
}

const shape_buttons = Object.entries(shapes).map(([name, r]) => {
  const button = document.createElement('button');
  const icon = document.createElement('i');
  icon.style.aspectRatio = r ?? 0.75;
  icon.classList.toggle('free', !r);
  button.append(icon, name);
  button.onclick = () => {
    settings.shape = name;
    mark_shape();
    keep();
    layout();
    repaint();
    close_posts();
  };
  return button;
});
$('panel-shape').append(...shape_buttons);

function mark_shape() {
  for (const button of shape_buttons) press(button, button.textContent === settings.shape);
}

export function start_tools() {
  mark_tone();
  mark_shape();
  sync_tone();
  paint_tones();
}
