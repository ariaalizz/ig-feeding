// photos go in indexeddb, settings in localstorage. nothing leaves the browser.

const key = 'feed-tono'; // first name of the app. renaming it would lose saved photos

const db = new Promise((done) => {
  try {
    const ask = indexedDB.open(key, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore('f', { keyPath: 'id' });
    ask.onsuccess = () => done(ask.result);
    ask.onerror = ask.onblocked = () => done(null);
  } catch {
    done(null);
  }
});

async function run(job) {
  const open = await db;
  if (!open) return null;
  return new Promise((done) => {
    try {
      const tx = open.transaction('f', 'readwrite');
      const ask = job(tx.objectStore('f'));
      tx.oncomplete = () => done(ask?.result ?? true);
      tx.onerror = tx.onabort = () => done(null);
    } catch {
      done(null);
    }
  });
}

// the first version saved these in spanish
const old_names = {
  luz: 'light', negro: 'black', contraste: 'contrast', temp: 'warmth', limpio: 'clean',
};
export const rename = (saved = {}) => Object.fromEntries(
  Object.entries(saved).map(([name, value]) => [old_names[name] ?? name, value]),
);

export const save_photo = (p, n) => run((s) => s.put({ id: p.id, buf: p.buf, name: p.name, o: p.own, n }));
export const drop_photo = (id) => run((s) => s.delete(id));

export async function load_photos() {
  const wait = new Promise((done) => setTimeout(done, 4000, null));
  const rows = await Promise.race([run((s) => s.getAll()), wait]);
  if (!Array.isArray(rows)) return [];
  return rows.sort((a, b) => a.n - b.n).map((row) => ({ ...row, own: rename(row.o) }));
}

export function load_settings() {
  try {
    const { S, ava, fol, seg, ...rest } = JSON.parse(localStorage.getItem(key)) || {};
    const saved = { ...rest };
    if (S) saved.tone = rename(S);
    if (ava) saved.face = ava;
    if (fol) saved.followers = fol;
    if (seg) saved.following = seg;
    if (saved.shape === 'Original') saved.shape = 'original';
    return saved;
  } catch {
    return {};
  }
}

export function save_settings(settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // private mode, or full. the app still works without it
  }
}
