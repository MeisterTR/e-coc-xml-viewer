// Kleine Ablage im Browser (IndexedDB), bleibt nach dem Schließen erhalten: Download-Ordner und zuletzt geöffnete Datei.
// Verweigert der Browser sie (z. B. privates Fenster), läuft alles wie bisher, nur ohne Merken.
const zugriff = (art, tu) => new Promise((ok) => {
  const r = indexedDB.open('e-coc-viewer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('werte');
  r.onerror = () => ok(null);
  r.onsuccess = () => {
    try {
      const t = r.result.transaction('werte', art);
      const a = tu(t.objectStore('werte'));
      t.oncomplete = () => ok(a.result ?? null);
      t.onabort = () => ok(null);
    } catch { ok(null); }
    r.result.close();
  };
}).catch(() => null);

export const gemerkt = (name) => zugriff('readonly', (s) => s.get(name));
export const merken = (name, wert) => zugriff('readwrite', (s) => s.put(wert, name));
export const vergessen = (name) => zugriff('readwrite', (s) => s.delete(name));
