export const $ = (id) => document.getElementById(id);
export const frame = () => new Promise(requestAnimationFrame);

export function copy(to, from) {
  to.width = from.width;
  to.height = from.height;
  to.getContext('2d').drawImage(from, 0, 0);
}

export function press(button, on) {
  button.setAttribute('aria-pressed', Boolean(on));
}

let timer;
export function toast(text, action, undo) {
  const box = $('toast');
  box.textContent = text;
  if (action) {
    const button = document.createElement('button');
    button.textContent = action;
    button.onclick = () => {
      box.classList.remove('on');
      undo();
    };
    box.append(button);
  }
  // an open dialog sits above everything, so the toast has to move in with it
  (document.querySelector('dialog[open]') || document.body).append(box);
  box.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('on'), action ? 6000 : 3600);
}

// a row of names and one slider for whichever is picked.
// each tool is [key, name, min, max]
export function make_dial(box, tools, target, changed) {
  let picked = 0;
  const names = tools.map(([, name]) => `<button>${name}</button>`).join('');
  box.innerHTML = `<div class="names" role="group">${names}</div>
    <div class="dial"><input type="range" id="${box.id}-range"><output></output></div>`;
  const buttons = [...box.querySelectorAll('button')];
  const range = box.querySelector('input');
  const out = box.querySelector('output');

  function sync() {
    const [key, name, min, max] = tools[picked];
    buttons.forEach((b, i) => press(b, i === picked));
    range.min = min;
    range.max = max;
    range.value = target()[key];
    range.setAttribute('aria-label', name);
    out.textContent = range.value;
  }

  buttons.forEach((b, i) => {
    b.onclick = () => {
      picked = i;
      sync();
      b.scrollIntoView({ inline: 'center', block: 'nearest' });
    };
  });
  range.oninput = () => {
    target()[tools[picked][0]] = Number(range.value);
    out.textContent = range.value;
    changed();
  };
  return sync;
}
