// Las fotos viven en IndexedDB y los ajustes en localStorage, solo en este navegador.
const KEY = 'feed-tono';

const db = new Promise((done) => {
  try {
    const q = indexedDB.open(KEY, 1);
    q.onupgradeneeded = () => q.result.createObjectStore('f', { keyPath: 'id' });
    q.onsuccess = () => done(q.result);
    q.onerror = q.onblocked = () => done(null);
  } catch { done(null); }
});

async function tx(run) {
  const d = await db;
  if (!d) return null;
  return new Promise((done) => {
    try {
      const t = d.transaction('f', 'readwrite');
      const q = run(t.objectStore('f'));
      t.oncomplete = () => done(q?.result ?? true);
      t.onerror = t.onabort = () => done(null);
    } catch { done(null); }
  });
}

export const savePhoto = (p, n) => tx((s) => s.put({ id: p.id, buf: p.buf, name: p.name, o: p.o, n }));
export const dropPhoto = (id) => tx((s) => s.delete(id));
export async function allPhotos() {
  const rows = await Promise.race([tx((s) => s.getAll()), new Promise((r) => setTimeout(r, 4000, null))]);
  return Array.isArray(rows) ? rows.sort((a, b) => a.n - b.n) : [];
}

export function readSettings() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function writeSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* modo privado */ }
}
