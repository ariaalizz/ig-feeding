// the pretend profile, and the posts you see when you tap one

import { $, copy, toast } from './dom.js';
import { decode, make_canvas, ratio, render, shrink } from './photos.js';
import { keep, photos, settings } from './state.js';

const blank = { user: 'your_username', name: 'your name', bio: '', followers: '0', following: '0' };
const value = (key) => settings[key] || blank[key];

export function show_profile() {
  for (const node of document.querySelectorAll('[data-show]')) node.textContent = value(node.dataset.show);
  $('face').style.backgroundImage = settings.face ? `url("${settings.face}")` : '';
  $('face').classList.toggle('set', Boolean(settings.face));
}

for (const key in blank) {
  const input = $(`my-${key}`);
  input.value = settings[key];
  input.placeholder = blank[key];
  input.oninput = () => {
    settings[key] = input.value;
    keep();
    show_profile();
  };
}

$('edit-profile').onclick = () => $('about').showModal();
$('about-done').onclick = () => $('about').close();
$('face').onclick = () => $('face-file').click();
$('face-file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const img = shrink(await decode(file), 400);
    const side = Math.min(img.width, img.height);
    const c = make_canvas(160, 160);
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
    settings.face = c.toDataURL('image/jpeg', 0.85);
    keep();
    show_profile();
  } catch {
    toast("that photo didn't open. try jpg or png.");
  }
};

// posts are painted big only when they get close to the screen
const near = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    const h = Math.round(780 / ratio(target.photo, settings.shape));
    copy(target, render(target.photo.src, target.photo, 780, h, settings.tone));
  }
}, { rootMargin: '300px' });

function make_post(p) {
  const post = document.createElement('article');
  const icons = ['heart', 'talk', 'send', 'keep'].map((n) => `<svg><use href="#i-${n}"/></svg>`).join('');
  post.innerHTML = `<header><span class="face"></span><span class="user"></span></header>
    <canvas></canvas>
    <div class="icons" aria-hidden="true">${icons}</div>
    <p><b class="user"></b></p>`;
  for (const node of post.querySelectorAll('.user')) node.textContent = value('user');
  if (settings.face) post.querySelector('.face').style.backgroundImage = `url("${settings.face}")`;
  const c = post.querySelector('canvas');
  c.photo = p;
  // a post can't be taller than 3:4 or wider than 1.91:1
  c.style.aspectRatio = Math.max(0.75, Math.min(1.91, ratio(p, settings.shape)));
  near.observe(c);
  return post;
}

export function open_posts(p) {
  const posts = photos.map(make_post);
  $('post-list').replaceChildren(...posts);
  $('profile').hidden = true;
  $('posts').hidden = false;
  $('posts').scrollTop = posts[photos.indexOf(p)].offsetTop - $('post-list').offsetTop;
  $('posts-back').focus({ preventScroll: true });
}

export function close_posts() {
  if ($('posts').hidden) return;
  near.disconnect();
  $('posts').hidden = true;
  $('profile').hidden = false;
  $('post-list').replaceChildren();
}
$('posts-back').onclick = close_posts;
