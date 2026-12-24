import { zip } from './zip.js';

const ua = navigator.userAgent;
const ios = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);

export const label = ios ? 'Guardar en Fotos' : android ? 'Guardar en la galería' : 'Descargar fotos';
export const help = ios ? 'Se abre el menú del teléfono: elige «Guardar imágenes».'
  : android ? 'Si el navegador pregunta, permite descargar varios archivos.' : '';

function anchor(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Llamar directo desde el toque: iOS solo abre el menú de compartir dentro del gesto.
export async function savePhotos(files) {
  if (ios && navigator.canShare?.({ files })) return navigator.share({ files });
  for (const f of files) {
    anchor(f);
    await new Promise((r) => setTimeout(r, 350));
  }
}

export async function saveZip(files) {
  const parts = [];
  for (const f of files) parts.push([f.name, new Uint8Array(await f.arrayBuffer())]);
  anchor(new File([zip(parts)], 'feed.zip', { type: 'application/zip' }));
}
