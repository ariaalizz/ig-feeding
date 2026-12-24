import { SHAPES, ratio, plain, canvas, decode, fit, fromFile, fromRow, fullSize, render, exportJpeg } from './photos.js';
import { savePhoto, dropPhoto, allPhotos, readSettings, writeSettings } from './store.js';
import { label, help, savePhotos, saveZip } from './save.js';

const $ = (id) => document.getElementById(id);
const frame = () => new Promise(requestAnimationFrame);

const TONES = {
  Mármol: { luz: 91, negro: 8, contraste: 25, color: 62, temp: 0, limpio: 80 },
  Papel: { luz: 96, negro: 12, contraste: 10, color: 58, temp: 0, limpio: 95 },
  Acero: { luz: 85, negro: 10, contraste: 20, color: 45, temp: -6, limpio: 65 },
  Lino: { luz: 92, negro: 14, contraste: 5, color: 70, temp: 7, limpio: 60 },
  Tinta: { luz: 91, negro: 7, contraste: 35, color: 0, temp: 0, limpio: 80 },
};
const TONE_TOOLS = [['luz', 'Fondo', 75, 98], ['contraste', 'Contraste', -40, 100], ['negro', 'Negros', 0, 25], ['color', 'Color', 0, 120], ['temp', 'Temperatura', -20, 20], ['limpio', 'Limpieza', 0, 100]];
const PHOTO_TOOLS = [['luz', 'Luz', -40, 40], ['color', 'Color', -100, 60], ['mix', 'Fuerza', 0, 100], ['zoom', 'Acercar', 100, 300]];

const st = { S: { ...TONES.Mármol }, shape: '3:4', user: '', name: '', bio: '', fol: '', seg: '', ava: '' };
const kept = readSettings();
for (const k in st) if (typeof kept[k] === typeof st[k]) st[k] = k === 'S' ? { ...st.S, ...kept.S } : kept[k];
if (!(st.shape in SHAPES)) st.shape = '3:4';
const keep = () => writeSettings(st);

let photos = [];
const saveOrder = () => Promise.all(photos.map(savePhoto));

/* Avisos */
let toastTimer;
function toast(text, action, run) {
  const t = $('toast');
  t.textContent = text;
  if (action) {
    const b = document.createElement('button');
    b.textContent = action;
    b.onclick = () => { t.classList.remove('on'); run(); };
    t.append(b);
  }
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), action ? 6000 : 3600);
}

/* Cuadrículas */
const W = 420;
const H = (p) => Math.round(W / ratio(p, st.shape));
function copy(to, from) {
  to.width = from.width; to.height = from.height;
  to.getContext('2d').drawImage(from, 0, 0);
}
function paint(p) {
  const r = render(p.src, p, W, H(p), st.S);
  copy(p.tile.firstChild, r);
  copy(p.cell.firstChild, r);
  if (wiping) copy(p.was, render(p.src, p, W, H(p), null));
}
let round = 0;
async function paintAll() {
  const mine = ++round;
  let t = performance.now();
  for (const p of [...photos]) {
    paint(p);
    if (performance.now() - t > 20) {
      await frame();
      if (mine !== round) return;
      t = performance.now();
    }
  }
  paintTones();
}
let queued = 0;
const repaint = () => { queued ||= requestAnimationFrame(() => { queued = 0; paintAll(); }); };

function nodes(p) {
  if (p.tile) return;
  p.tile = document.createElement('button');
  p.tile.append(canvas(3, 4));
  p.tile.photo = p;
  p.tile.onclick = () => { if (!dragged) edit(p); };
  p.tile.onkeydown = (e) => {
    const d = e.altKey && { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = photos.indexOf(p), j = Math.max(0, Math.min(photos.length - 1, i + d));
    photos.splice(j, 0, photos.splice(i, 1)[0]);
    layout(); saveOrder(); p.tile.focus();
  };
  p.cell = document.createElement('button');
  p.cell.append(canvas(3, 4));
  p.cell.onclick = () => openPosts(p);
  p.was = canvas(3, 4);
}
function layout() {
  photos.forEach((p, i) => {
    nodes(p);
    p.tile.setAttribute('aria-label', `Editar foto ${i + 1}`);
    p.cell.setAttribute('aria-label', `Ver publicación ${i + 1}`);
  });
  const none = !photos.length;
  $('stage').style.setProperty('--ar', SHAPES[st.shape] ?? 0.75);
  $('grid').replaceChildren(...photos.map((p) => p.tile));
  $('was').replaceChildren(...photos.map((p) => p.was));
  $('pgrid').replaceChildren(...photos.map((p) => p.cell));
  $('empty').hidden = !none;
  $('stage').hidden = none;
  $('pempty').hidden = !none;
  $('tip').hidden = photos.length < 2;
  $('save').disabled = $('wipe').disabled = none;
  $('n-post').textContent = photos.length;
  if (none && wiping) toggleWipe();
}

/* Agregar */
async function add(list) {
  const files = [...list];
  if (!files.length) return;
  const fresh = [];
  let bad = 0;
  for (const f of files) {
    toast(files.length > 1 ? `Emparejando ${fresh.length + bad + 1} de ${files.length}` : 'Emparejando la foto');
    await frame();
    try {
      const p = await fromFile(f);
      photos.splice(fresh.length, 0, p);
      fresh.push(p);
      layout(); paint(p);
    } catch { bad++; }
  }
  paintTones();
  const ok = (await saveOrder()).every(Boolean);
  if (bad) toast(bad === 1 ? 'Una foto no se pudo abrir. Prueba con JPG o PNG.' : `${bad} fotos no se pudieron abrir. Prueba con JPG o PNG.`);
  else if (!ok) toast('Este navegador no guarda tus fotos. Descárgalas antes de salir.');
  else toast(fresh.length === 1 ? 'Foto lista' : `${fresh.length} fotos listas`);
}
for (const id of ['add', 'first', 'pempty']) $(id).onclick = () => $('file').click();
$('file').onchange = (e) => add(e.target.files).finally(() => { e.target.value = ''; });
addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); $('sheet').classList.add('drop'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('sheet').classList.remove('drop'); });
addEventListener('drop', (e) => {
  $('sheet').classList.remove('drop');
  if (e.dataTransfer.files.length) { e.preventDefault(); add(e.dataTransfer.files); }
});

/* Vistas */
function view(v) {
  document.body.dataset.view = v;
  $('v-fotos').setAttribute('aria-current', v === 'fotos');
  $('v-perfil').setAttribute('aria-current', v === 'perfil');
}
$('v-fotos').onclick = () => view('fotos');
$('v-perfil').onclick = () => { view('perfil'); closePosts(); };

/* Comparar deslizando sobre todo el feed */
let wiping = false;
function wipeAt(x) {
  x = Math.max(0, Math.min(100, x));
  $('stage').style.setProperty('--x', `${x}%`);
  $('line').setAttribute('aria-valuenow', Math.round(x));
}
function toggleWipe() {
  wiping = !wiping;
  $('wipe').setAttribute('aria-pressed', wiping);
  $('was').hidden = $('line').hidden = !wiping;
  if (wiping) { wipeAt(50); paintAll(); }
}
$('wipe').onclick = toggleWipe;
$('line').onpointerdown = (e) => $('line').setPointerCapture(e.pointerId);
$('line').onpointermove = (e) => {
  if (!$('line').hasPointerCapture(e.pointerId)) return;
  const b = $('stage').getBoundingClientRect();
  wipeAt((e.clientX - b.left) / b.width * 100);
};
$('line').onkeydown = (e) => {
  const d = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
  if (d) wipeAt(+$('line').getAttribute('aria-valuenow') + d);
};

/* Ordenar: arrastrar con mouse, mantener y arrastrar con el dedo */
let hold = null, drag = null, dragged = false;
function lift() {
  const { tile, x, y } = hold, b = tile.getBoundingClientRect();
  const ghost = canvas(1, 1);
  copy(ghost, tile.firstChild);
  ghost.className = 'ghost';
  ghost.style.width = `${b.width}px`;
  ghost.style.height = `${b.height}px`;
  document.body.append(ghost);
  drag = { tile, ghost, dx: x - b.left, dy: y - b.top };
  dragged = true;
  tile.classList.add('lift');
  navigator.vibrate?.(8);
  follow(x, y);
}
function follow(x, y) {
  drag.ghost.style.transform = `translate(${x - drag.dx}px, ${y - drag.dy}px) scale(1.04)`;
  const s = $('sheet').getBoundingClientRect();
  if (y < s.top + 50) $('sheet').scrollTop -= 10;
  if (y > s.bottom - 50) $('sheet').scrollTop += 10;
  const over = document.elementFromPoint(x, y)?.closest?.('#grid button');
  if (!over || over === drag.tile || drag.busy) return;
  const before = new Map([...$('grid').children].map((n) => [n, n.getBoundingClientRect()]));
  const a = photos.indexOf(drag.tile.photo), b = photos.indexOf(over.photo);
  photos.splice(b, 0, photos.splice(a, 1)[0]);
  if (a < b) over.after(drag.tile); else over.before(drag.tile);
  drag.busy = true;
  const d = drag;
  setTimeout(() => { d.busy = false; }, 160);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [n, r] of before) {
    const q = n.getBoundingClientRect();
    if (n !== drag.tile && (r.left !== q.left || r.top !== q.top)) n.animate([{ transform: `translate(${r.left - q.left}px, ${r.top - q.top}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
}
function release() {
  clearTimeout(hold?.timer);
  hold = null;
  if (!drag) return;
  drag.ghost.remove();
  drag.tile.classList.remove('lift');
  drag = null;
  layout();
  saveOrder();
  setTimeout(() => { dragged = false; });
}
$('grid').onpointerdown = (e) => {
  const tile = e.target.closest('button');
  if (!tile || e.button || hold) return;
  hold = { tile, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' };
  if (hold.touch) hold.timer = setTimeout(lift, 280);
};
addEventListener('pointermove', (e) => {
  if (!hold || e.pointerId !== hold.id) return;
  if (drag) return follow(e.clientX, e.clientY);
  if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 7) return;
  if (hold.touch) { clearTimeout(hold.timer); hold = null; } else lift();
});
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
$('grid').oncontextmenu = (e) => { if (hold?.touch) e.preventDefault(); };

/* Panel de herramientas */
const tabs = [...document.querySelectorAll('[data-tab]')];
for (const b of tabs) b.onclick = () => tabs.forEach((o) => {
  o.setAttribute('aria-current', o === b);
  $(`p-${o.dataset.tab}`).hidden = o !== b;
});

function dial(box, tools, target, changed) {
  let on = 0;
  box.innerHTML = `<div class="pick" role="group">${tools.map((t) => `<button>${t[1]}</button>`).join('')}</div><div class="dial"><input type="range" id="${box.id}-r"><output></output></div>`;
  const picks = [...box.querySelectorAll('button')], r = box.querySelector('input'), out = box.querySelector('output');
  const sync = () => {
    const [key, name, min, max] = tools[on];
    picks.forEach((b, i) => b.setAttribute('aria-pressed', i === on));
    r.min = min; r.max = max; r.value = target()[key];
    r.setAttribute('aria-label', name);
    out.textContent = r.value;
  };
  picks.forEach((b, i) => { b.onclick = () => { on = i; sync(); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }; });
  r.oninput = () => { target()[tools[on][0]] = +r.value; out.textContent = r.value; changed(); };
  return sync;
}
const syncTone = dial($('p-ajustes'), TONE_TOOLS, () => st.S, () => { markTone(); keep(); repaint(); });

const toneButtons = Object.keys(TONES).map((name) => {
  const b = document.createElement('button');
  b.append(canvas(116, 164), name);
  b.onclick = () => { st.S = { ...TONES[name] }; markTone(); syncTone(); keep(); repaint(); };
  return b;
});
$('p-tonos').append(...toneButtons);
function markTone() {
  Object.values(TONES).forEach((t, i) => toneButtons[i].setAttribute('aria-pressed', Object.keys(t).every((k) => t[k] === st.S[k])));
}
// Cada tono se muestra sobre la primera foto del feed.
let thumbOf = '';
function paintTones() {
  const p = photos[0], key = p ? p.id + JSON.stringify(p.o) : '-';
  if (key === thumbOf) return;
  thumbOf = key;
  Object.values(TONES).forEach((t, i) => {
    const c = toneButtons[i].firstChild;
    if (p) return copy(c, render(p.src, p, 116, 164, t));
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 164);
    const l = (v, w) => `hsl(${t.temp < 0 ? 210 : 38} ${Math.abs(t.temp) * 3}% ${v}%)`;
    g.addColorStop(0, l(t.luz)); g.addColorStop(0.55, l(t.luz - 8)); g.addColorStop(0.55, l(t.negro + 14)); g.addColorStop(1, l(t.negro));
    x.fillStyle = g;
    x.fillRect(0, 0, 116, 164);
  });
}

const shapeButtons = Object.entries(SHAPES).map(([name, ar]) => {
  const b = document.createElement('button'), i = document.createElement('i');
  i.style.aspectRatio = ar ?? 0.75;
  i.classList.toggle('free', !ar);
  b.append(i, name);
  b.onclick = () => { st.shape = name; markShape(); keep(); layout(); repaint(); closePosts(); };
  return b;
});
$('p-formato').append(...shapeButtons);
const markShape = () => shapeButtons.forEach((b) => b.setAttribute('aria-pressed', b.textContent === st.shape));

/* Perfil */
const blankProfile = { user: 'tu_usuario', name: 'Tu nombre', bio: '', fol: '0', seg: '0' };
const val = (k) => st[k] || blankProfile[k];
function showProfile() {
  for (const n of document.querySelectorAll('[data-bind]')) n.textContent = val(n.dataset.bind);
  $('ava').style.backgroundImage = st.ava ? `url("${st.ava}")` : '';
  $('ava').classList.toggle('set', Boolean(st.ava));
}
for (const k in blankProfile) {
  $(`f-${k}`).value = st[k];
  $(`f-${k}`).placeholder = blankProfile[k];
  $(`f-${k}`).oninput = (e) => { st[k] = e.target.value; keep(); showProfile(); };
}
$('edit-pro').onclick = () => $('pro').showModal();
$('pro-x').onclick = () => $('pro').close();
$('ava').onclick = () => $('face').click();
$('face').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const img = fit(await decode(f), 400), s = Math.min(img.width, img.height), c = canvas(160, 160);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160);
    st.ava = c.toDataURL('image/jpeg', 0.85);
    keep(); showProfile();
  } catch { toast('Esa foto no se pudo abrir. Prueba con JPG o PNG.'); }
};

/* Publicaciones, una debajo de otra */
const seen = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) {
    seen.unobserve(e.target);
    copy(e.target, render(e.target.photo.src, e.target.photo, 780, Math.round(780 / ratio(e.target.photo, st.shape)), st.S));
  }
}, { rootMargin: '300px' });
function openPosts(p) {
  const icon = (n) => `<svg><use href="#i-${n}"/></svg>`;
  $('plist').replaceChildren(...photos.map((q) => {
    const a = document.createElement('article'), c = canvas(3, 4);
    a.className = 'post';
    a.innerHTML = `<header><span class="ava"></span><span class="u"></span></header><div class="line" aria-hidden="true">${['heart', 'talk', 'send', 'keep'].map(icon).join('')}</div><p><b class="u"></b></p>`;
    for (const u of a.querySelectorAll('.u')) u.textContent = val('user');
    if (st.ava) a.querySelector('.ava').style.backgroundImage = `url("${st.ava}")`;
    c.photo = q;
    c.style.aspectRatio = Math.max(0.75, Math.min(1.91, ratio(q, st.shape))); // límites de una publicación
    a.firstChild.after(c);
    a.photo = q;
    seen.observe(c);
    return a;
  }));
  $('profile').hidden = true;
  $('posts').hidden = false;
  const a = [...$('plist').children].find((n) => n.photo === p);
  $('posts').scrollTop = a.offsetTop - $('plist').offsetTop;
  $('posts-back').focus({ preventScroll: true });
}
function closePosts() {
  if ($('posts').hidden) return;
  seen.disconnect();
  $('posts').hidden = true;
  $('profile').hidden = false;
  $('plist').replaceChildren();
}
$('posts-back').onclick = closePosts;

/* Editor */
let cur = null, curBig = null, original = false, drawing = 0;
function draw(fast) {
  cancelAnimationFrame(drawing);
  drawing = requestAnimationFrame(() => {
    if (!cur) return;
    const ar = ratio(cur, st.shape), w = fast ? 480 : 960, h = Math.round(w / ar);
    const c = $('big');
    c.style.aspectRatio = ar;
    c.style.width = `min(100cqw, ${100 * ar}cqh)`;
    copy(c, render(curBig || cur.src, cur, w, h, original ? null : st.S));
    $('ed-raw').setAttribute('aria-pressed', cur.o.raw);
  });
}
let settle;
const drawLive = () => { draw(true); clearTimeout(settle); settle = setTimeout(draw, 160); };
const syncPhoto = dial($('ed-tools'), PHOTO_TOOLS, () => cur?.o ?? plain(), drawLive);
function finish() {
  if (cur && photos.includes(cur)) { paint(cur); savePhoto(cur, photos.indexOf(cur)); }
}
async function edit(p) {
  finish();
  cur = p; curBig = null;
  const i = photos.indexOf(p);
  $('ed-n').textContent = `${i + 1} de ${photos.length}`;
  $('ed-prev').hidden = !i;
  $('ed-next').hidden = i === photos.length - 1;
  syncPhoto();
  if (!$('ed').open) $('ed').showModal();
  draw();
  const big = await fullSize(p).catch(() => null);
  if (cur === p && big) { curBig = fit(big, 1600); draw(); }
}
const step = (d) => { const p = photos[photos.indexOf(cur) + d]; if (p) edit(p); };
$('ed-prev').onclick = () => step(-1);
$('ed-next').onclick = () => step(1);
$('ed').onkeydown = (e) => {
  if (e.target.type === 'range') return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
};
$('ed-x').onclick = () => $('ed').close();
$('ed').onclose = () => { finish(); cur = curBig = null; paintTones(); };
const peek = (v) => { if (original !== v) { original = v; draw(); } };
$('ed-hold').onpointerdown = () => peek(true);
for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) $('ed-hold').addEventListener(e, () => peek(false));
$('ed-hold').onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') peek(true); };
$('ed-hold').oncontextmenu = (e) => e.preventDefault();
$('ed-raw').onclick = () => { cur.o.raw = !cur.o.raw; draw(); };
$('ed-reset').onclick = () => { cur.o = plain(); syncPhoto(); draw(); };
$('ed-del').onclick = () => {
  const p = cur, i = photos.indexOf(p);
  photos.splice(i, 1);
  dropPhoto(p.id);
  $('ed').close();
  layout(); paintTones();
  toast('Foto quitada', 'Deshacer', () => { photos.splice(i, 0, p); layout(); paint(p); paintTones(); saveOrder(); });
};
let pan = null;
$('big').onpointerdown = (e) => {
  if (pan) return;
  pan = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: cur.o.x, oy: cur.o.y };
  $('big').setPointerCapture(e.pointerId);
};
$('big').onpointermove = (e) => {
  if (pan?.id !== e.pointerId) return;
  const b = $('big').getBoundingClientRect(), s = cur.src;
  const k = Math.max(b.width / s.width, b.height / s.height) * cur.o.zoom / 100;
  const at = (d, room, from) => (room < 1 ? from : Math.max(0, Math.min(1, from - d / room)));
  cur.o.x = at(e.clientX - pan.x, s.width * k - b.width, pan.ox);
  cur.o.y = at(e.clientY - pan.y, s.height * k - b.height, pan.oy);
  drawLive();
};
$('big').onpointerup = $('big').onpointercancel = () => { pan = null; };

/* Guardar: los archivos se preparan antes del toque final */
let ready = [];
const chosen = () => ready.filter((r) => r.on).map((r) => r.file);
function countOut() {
  const n = ready.filter((r) => r.on).length, done = ready.every((r) => r.file);
  $('out-t').textContent = ready.length === 1 ? 'Guardar foto' : n === 1 ? '1 foto elegida' : `${n} fotos elegidas`;
  $('out-go').disabled = $('out-zip').disabled = !done || !n;
  $('out-go').textContent = done ? label : `Preparando ${ready.filter((r) => r.file).length + 1} de ${ready.length}`;
}
async function openSave(list) {
  const mine = ready = list.map((p) => ({ p, on: true, file: null }));
  $('out-h').textContent = help;
  $('out-zip').hidden = list.length < 2;
  $('out-g').replaceChildren(...mine.map((r, i) => {
    const b = document.createElement('button'), c = canvas(1, 1);
    copy(c, r.p.tile.firstChild);
    b.append(c);
    b.setAttribute('aria-pressed', true);
    b.setAttribute('aria-label', `Foto ${i + 1}`);
    b.onclick = () => { if (mine.length > 1) { r.on = !r.on; b.setAttribute('aria-pressed', r.on); countOut(); } };
    return b;
  }));
  countOut();
  $('out').showModal();
  try {
    for (const r of mine) {
      await frame();
      const blob = await exportJpeg(r.p, st.S, st.shape);
      if (ready !== mine) return;
      const n = String(photos.indexOf(r.p) + 1).padStart(2, '0');
      r.file = new File([blob], `feed-${n}.jpg`, { type: 'image/jpeg' });
      countOut();
    }
  } catch { $('out').close(); toast('No se pudieron preparar las fotos. Intenta con menos a la vez.'); }
}
async function run(how) {
  try {
    await how(chosen());
    $('out').close();
  } catch (e) {
    if (e?.name === 'AbortError') return;
    $('out').close();
    toast('No se pudieron guardar. Vuelve a intentarlo o baja el ZIP.');
  }
}
$('save').onclick = () => openSave(photos);
$('ed-save').onclick = () => { finish(); openSave([cur]); };
$('out-go').onclick = () => run(savePhotos);
$('out-zip').onclick = () => run(saveZip);
$('out-x').onclick = () => $('out').close();
$('out').onclose = () => { ready = []; };
for (const id of ['out', 'pro']) $(id).onclick = (e) => { if (e.target === $(id)) $(id).close(); };

/* Inicio */
markTone(); markShape(); syncTone(); showProfile(); paintTones(); layout();
for (const r of await allPhotos().catch(() => [])) {
  try {
    const p = await fromRow(r);
    if (photos.some((q) => q.id === p.id)) continue;
    photos.push(p);
    layout(); paint(p);
  } catch { /* fila dañada */ }
}
paintTones();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
