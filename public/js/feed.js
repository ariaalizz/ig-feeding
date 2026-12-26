// the sheet of photos: adding, painting, comparing and moving them around

import { $, copy, frame, press, toast } from './dom.js';
import { from_file, make_canvas, ratio, render, shapes } from './photos.js';
import { keep_order, photos, settings } from './state.js';
import { open_editor } from './editor.js';
import { open_posts } from './profile.js';
import { paint_tones } from './tools.js';

const width = 420;
let comparing = false;

export function paint(p) {
  const h = Math.round(width / ratio(p, settings.shape));
  const edited = render(p.src, p, width, h, settings.tone);
  copy(p.tile.firstChild, edited);
  copy(p.post.firstChild, edited);
  if (comparing) copy(p.before, render(p.src, p, width, h, null));
}

let round = 0;
export async function paint_all() {
  const mine = ++round;
  let start = performance.now();
  for (const p of [...photos]) {
    paint(p);
    if (performance.now() - start < 20) continue;
    await frame();
    if (mine !== round) return; // a newer repaint took over
    start = performance.now();
  }
  paint_tones();
}

let waiting = 0;
export function repaint() {
  waiting ||= requestAnimationFrame(() => {
    waiting = 0;
    paint_all();
  });
}

function make_tiles(p) {
  p.tile = document.createElement('button');
  p.tile.append(make_canvas(3, 4));
  p.tile.photo = p;
  p.tile.onclick = () => { if (!dragged) open_editor(p); };
  p.tile.onkeydown = (e) => {
    const step = e.altKey && { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (!step) return;
    e.preventDefault();
    const from = photos.indexOf(p);
    const to = Math.max(0, Math.min(photos.length - 1, from + step));
    photos.splice(to, 0, photos.splice(from, 1)[0]);
    layout();
    keep_order();
    p.tile.focus();
  };

  p.post = document.createElement('button');
  p.post.append(make_canvas(3, 4));
  p.post.onclick = () => open_posts(p);

  p.before = make_canvas(3, 4);
}

export function layout() {
  photos.forEach((p, i) => {
    if (!p.tile) make_tiles(p);
    p.tile.setAttribute('aria-label', `edit photo ${i + 1}`);
    p.post.setAttribute('aria-label', `open post ${i + 1}`);
  });
  $('stage').style.setProperty('--ratio', shapes[settings.shape] ?? 0.75);
  $('grid').replaceChildren(...photos.map((p) => p.tile));
  $('before').replaceChildren(...photos.map((p) => p.before));
  $('posts-grid').replaceChildren(...photos.map((p) => p.post));

  const none = !photos.length;
  $('empty').hidden = !none;
  $('stage').hidden = none;
  $('no-posts').hidden = !none;
  $('tip').hidden = photos.length < 2;
  $('save').disabled = $('compare').disabled = none;
  $('post-count').textContent = photos.length;
  if (none && comparing) toggle_compare();
}

async function add(list) {
  const files = [...list];
  if (!files.length) return;
  let added = 0, broken = 0;
  for (const file of files) {
    toast(files.length > 1 ? `matching ${added + broken + 1} of ${files.length}` : 'matching your photo');
    await frame();
    try {
      const p = await from_file(file);
      photos.splice(added, 0, p); // newest first, like a real feed
      added++;
      layout();
      paint(p);
    } catch {
      broken++;
    }
  }
  paint_tones();
  const kept = (await keep_order()).every(Boolean);
  if (broken) toast(`${broken === 1 ? "one photo didn't" : `${broken} photos didn't`} open. try jpg or png.`);
  else if (!kept) toast("this browser won't keep your photos. save them before you leave.");
  else toast(added === 1 ? 'photo ready' : `${added} photos ready`);
}

for (const id of ['add', 'first', 'no-posts']) $(id).onclick = () => $('files').click();
$('files').onchange = (e) => add(e.target.files).finally(() => { e.target.value = ''; });

addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  $('sheet').classList.add('drop');
});
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('sheet').classList.remove('drop'); });
addEventListener('drop', (e) => {
  $('sheet').classList.remove('drop');
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  add(e.dataTransfer.files);
});

// compare: one line you slide over the whole feed

function slide(x) {
  const at = Math.max(0, Math.min(100, x));
  $('stage').style.setProperty('--x', `${at}%`);
  $('line').setAttribute('aria-valuenow', Math.round(at));
}

function toggle_compare() {
  comparing = !comparing;
  press($('compare'), comparing);
  $('before').hidden = $('line').hidden = !comparing;
  if (!comparing) return;
  slide(50);
  paint_all();
}

$('compare').onclick = toggle_compare;
$('line').onpointerdown = (e) => $('line').setPointerCapture(e.pointerId);
$('line').onpointermove = (e) => {
  if (!$('line').hasPointerCapture(e.pointerId)) return;
  const box = $('stage').getBoundingClientRect();
  slide((e.clientX - box.left) / box.width * 100);
};
$('line').onkeydown = (e) => {
  const step = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
  if (step) slide(Number($('line').getAttribute('aria-valuenow')) + step);
};

// moving photos: drag with a mouse, hold then drag with a finger

let hold = null;
let drag = null;
let dragged = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function lift() {
  const { tile, x, y } = hold;
  const box = tile.getBoundingClientRect();
  const ghost = make_canvas(1, 1);
  copy(ghost, tile.firstChild);
  ghost.className = 'ghost';
  ghost.style.width = `${box.width}px`;
  ghost.style.height = `${box.height}px`;
  document.body.append(ghost);
  drag = { tile, ghost, dx: x - box.left, dy: y - box.top, busy: false };
  dragged = true;
  tile.classList.add('lifted');
  navigator.vibrate?.(8);
  follow(x, y);
}

function follow(x, y) {
  drag.ghost.style.transform = `translate(${x - drag.dx}px, ${y - drag.dy}px) rotate(-3deg) scale(1.04)`;

  const sheet = $('sheet').getBoundingClientRect();
  if (y < sheet.top + 50) $('sheet').scrollTop -= 10;
  if (y > sheet.bottom - 50) $('sheet').scrollTop += 10;

  const over = document.elementFromPoint(x, y)?.closest?.('#grid button');
  if (!over || over === drag.tile || drag.busy) return;

  const old = new Map([...$('grid').children].map((n) => [n, n.getBoundingClientRect()]));
  const from = photos.indexOf(drag.tile.photo);
  const to = photos.indexOf(over.photo);
  photos.splice(to, 0, photos.splice(from, 1)[0]);
  if (from < to) over.after(drag.tile);
  else over.before(drag.tile);

  // short pause, or two tiles keep swapping under the finger
  const current = drag;
  current.busy = true;
  setTimeout(() => { current.busy = false; }, 160);

  if (calm.matches) return;
  for (const [tile, was] of old) {
    const now = tile.getBoundingClientRect();
    if (tile === drag.tile || (was.left === now.left && was.top === now.top)) continue;
    tile.animate(
      [{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: 'none' }],
      { duration: 180, easing: 'cubic-bezier(.23, 1, .32, 1)' },
    );
  }
}

function release() {
  clearTimeout(hold?.timer);
  hold = null;
  if (!drag) return;
  drag.ghost.remove();
  drag.tile.classList.remove('lifted');
  drag = null;
  layout();
  keep_order();
  setTimeout(() => { dragged = false; }); // after the click that follows a drop
}

$('grid').onpointerdown = (e) => {
  const tile = e.target.closest('button');
  if (!tile || e.button || hold) return;
  hold = { tile, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' };
  if (hold.touch) hold.timer = setTimeout(lift, 280);
};
addEventListener('pointermove', (e) => {
  if (!hold || e.pointerId !== hold.id) return;
  if (drag) {
    follow(e.clientX, e.clientY);
    return;
  }
  if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 7) return;
  if (hold.touch) { // they're scrolling
    clearTimeout(hold.timer);
    hold = null;
  } else {
    lift();
  }
});
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
$('grid').oncontextmenu = (e) => { if (hold?.touch) e.preventDefault(); };
