// the save sheet. files get made as soon as it opens, so the last tap is instant

import { $, copy, frame, press, toast } from './dom.js';
import { export_jpg, make_canvas } from './photos.js';
import { photos, settings } from './state.js';
import { hint, label, save_photos, save_zip } from './save.js';

let picks = [];

function count() {
  const chosen = picks.filter((pick) => pick.on).length;
  const made = picks.filter((pick) => pick.file).length;
  const ready = made === picks.length;
  $('save-title').textContent = picks.length === 1 ? 'save this photo' : `${chosen} ${chosen === 1 ? 'photo' : 'photos'} picked`;
  $('save-go').disabled = $('save-zip').disabled = !ready || !chosen;
  $('save-go').textContent = ready ? label : `getting ${made + 1} of ${picks.length} ready`;
}

function make_thumb(pick, i) {
  const button = document.createElement('button');
  const c = make_canvas(1, 1);
  copy(c, pick.p.tile.firstChild);
  button.append(c);
  button.setAttribute('aria-label', `photo ${i + 1}`);
  press(button, true);
  button.onclick = () => {
    if (picks.length === 1) return;
    pick.on = !pick.on;
    press(button, pick.on);
    count();
  };
  return button;
}

export async function open_save(list) {
  const mine = picks = list.map((p) => ({ p, on: true, file: null }));
  $('save-hint').textContent = hint;
  $('save-zip').hidden = list.length < 2;
  $('save-list').replaceChildren(...mine.map(make_thumb));
  count();
  $('save-sheet').showModal();
  try {
    for (const pick of mine) {
      await frame();
      const blob = await export_jpg(pick.p, settings.tone, settings.shape);
      if (picks !== mine) return; // closed meanwhile
      const n = String(photos.indexOf(pick.p) + 1).padStart(2, '0');
      pick.file = new File([blob], `feed-${n}.jpg`, { type: 'image/jpeg' });
      count();
    }
  } catch {
    $('save-sheet').close();
    toast("couldn't get them ready. try fewer photos at once.");
  }
}

async function run(save) {
  try {
    await save(picks.filter((pick) => pick.on).map((pick) => pick.file));
    $('save-sheet').close();
  } catch (error) {
    if (error?.name === 'AbortError' || error?.code === 'declined') return;
    $('save-sheet').close();
    toast("that didn't save. try again, or get the zip.");
  }
}

$('save').onclick = () => open_save(photos);
$('save-go').onclick = () => run(save_photos);
$('save-zip').onclick = () => run(save_zip);
$('save-cancel').onclick = () => $('save-sheet').close();
$('save-sheet').onclose = () => { picks = []; };
