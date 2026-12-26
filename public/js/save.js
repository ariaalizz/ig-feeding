import { make_zip } from './zip.js';

const agent = navigator.userAgent;
const iphone = /iP(hone|ad|od)/.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1);
const android = /Android/.test(agent);

export let label = 'download photos';
export let hint = '';
if (iphone) {
  label = 'save to photos';
  hint = 'your phone will open its menu. pick "save images".';
} else if (android) {
  label = 'save to gallery';
  hint = 'if the browser asks, let it download more than one file.';
}

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// has to run straight from the tap, ios won't open the share menu later
export async function save_photos(files) {
  if (iphone && navigator.canShare?.({ files })) return navigator.share({ files });
  for (const file of files) {
    download(file);
    await new Promise((done) => setTimeout(done, 350));
  }
}

export async function save_zip(files) {
  const parts = [];
  for (const file of files) parts.push([file.name, new Uint8Array(await file.arrayBuffer())]);
  download(new File([make_zip(parts)], 'ig-feeding.zip', { type: 'application/zip' }));
}
