/* Úložiště v telefonu (IndexedDB): fotky a obsah pro cvičení bez internetu. Nic odsud neodchází. */
let db = null;
const otevri = () => db ||= new Promise((ok, ko) => { const r = indexedDB.open('face-joga', 1); r.onupgradeneeded = () => { r.result.createObjectStore('veci'); r.result.createObjectStore('fotky', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); }; });
const akce = async (co, rezim, fn) => { const d = await otevri(); return new Promise((ok, ko) => { const t = d.transaction(co, rezim), r = fn(t.objectStore(co)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); }); };
export const cti = (k) => akce('veci', 'readonly', (s) => s.get(k)).catch(() => null);
export const pis = (k, v) => akce('veci', 'readwrite', (s) => s.put(v, k)).catch(() => null);
export const smaz = (k) => akce('veci', 'readwrite', (s) => s.delete(k)).catch(() => null);
export const fotky = () => akce('fotky', 'readonly', (s) => s.getAll());
export const ulozFotku = (f) => akce('fotky', 'readwrite', (s) => s.put(f));
export const smazFotku = (id) => akce('fotky', 'readwrite', (s) => s.delete(id));
