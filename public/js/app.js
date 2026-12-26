import { $ } from './dom.js';
import { from_row } from './photos.js';
import { photos } from './state.js';
import { load_photos } from './store.js';
import { layout, paint } from './feed.js';
import { close_posts, show_profile } from './profile.js';
import { paint_tones, start_tools } from './tools.js';
import './editor.js';
import './download.js';

function view(name) {
  document.body.dataset.view = name;
  $('tab-photos').setAttribute('aria-current', name === 'photos');
  $('tab-profile').setAttribute('aria-current', name === 'profile');
}
$('tab-photos').onclick = () => view('photos');
$('tab-profile').onclick = () => {
  view('profile');
  close_posts();
};

// tap outside a sheet to close it
for (const id of ['save-sheet', 'about']) {
  $(id).onclick = (e) => { if (e.target === $(id)) $(id).close(); };
}

start_tools();
show_profile();
layout();

for (const row of await load_photos()) {
  try {
    const p = await from_row(row);
    if (photos.some((other) => other.id === p.id)) continue;
    photos.push(p);
    layout();
    paint(p);
  } catch {
    // broken row, skip it
  }
}
paint_tones();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js');
}
