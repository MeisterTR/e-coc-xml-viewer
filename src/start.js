// Abfrage: Der Browser darf die KBA-API nicht direkt fragen (kein CORS) und nicht in das KBA-Fenster schauen.
// Deshalb: KBA-Abfrage im eigenen Fenster öffnen (FIN wird dort eingegeben) und den Download-Ordner beobachten.
import { dateiOeffnen, zeigeStatus } from './anzeige.js';
import { namen, neueDatei } from './ordner.js';
import { DUNKEL, VORLAGEN, vorlageSvg } from './vorlagen.js';

const $ = (id) => document.getElementById(id);
const KBA = 'https://www.kba-online.de/ivicoc_prod/public-access/webapp/#/formular';
const WARTEZEIT = 15 * 60_000;

let ordner = null; // freigegebener Download-Ordner
let lauf = 0; // Nummer der laufenden Beobachtung; höher = alte bricht ab

// ---------------- Download-Ordner (gemerkt in IndexedDB, Zugriff muss der Browser je Sitzung bestätigen) ----------------
const KANN_ORDNER = 'showDirectoryPicker' in window;
const db = () => new Promise((ok, fehler) => {
  const r = indexedDB.open('e-coc-viewer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('werte');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fehler(r.error);
});
async function ordnerMerken(handle) {
  try { (await db()).transaction('werte', 'readwrite').objectStore('werte').put(handle, 'ordner'); } catch { /* dann eben jedes Mal neu wählen */ }
}
async function gemerkterOrdner() {
  try {
    const d = await db();
    return await new Promise((ok) => { const r = d.transaction('werte').objectStore('werte').get('ordner'); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => ok(null); });
  } catch { return null; }
}

async function ordnerBereit() {
  const k = $('ordner');
  if (!KANN_ORDNER) {
    k.hidden = true;
    $('ordner-hinweis').textContent = 'Im KBA-Fenster FIN eingeben und „IviDatensätze.zip“ herunterladen, dann die Datei einfach ins Fenster ziehen. (Ordner beobachten geht nur in Chrome/Edge.)';
    return false;
  }
  const frei = ordner ? (await ordner.queryPermission({ mode: 'read' })) === 'granted' : false;
  k.textContent = !ordner ? 'Download-Ordner verbinden' : frei ? `✓ ${ordner.name}` : `Zugriff auf „${ordner.name}“ erlauben`;
  k.classList.toggle('verbunden', frei);
  return frei;
}

$('ordner').addEventListener('click', async () => {
  try {
    if (ordner && (await ordner.requestPermission({ mode: 'read' })) === 'granted') return void ordnerBereit();
    ordner = await window.showDirectoryPicker({ id: 'kba-download', startIn: 'downloads', mode: 'read' });
    await ordnerMerken(ordner);
  } catch (f) {
    if (f.name !== 'AbortError') zeigeStatus('fehler', `Ordner nicht verfügbar: ${f.message}`);
  }
  ordnerBereit();
});

// ---------------- KBA-Fenster öffnen und auf den Download warten ----------------
$('kba-oeffnen').addEventListener('click', async () => {
  const fenster = window.open(KBA, 'kba-coc', 'popup,width=1100,height=900');
  if (!fenster) return zeigeStatus('achtung', 'Das KBA-Fenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.');
  if (await ordnerBereit()) beobachten();
  else zeigeStatus('laeuft', 'KBA-Abfrage ist offen. Nach dem Download die Datei einfach ins Fenster ziehen.');
});

async function beobachten() {
  const meinLauf = ++lauf;
  const bekannt = await namen(ordner);
  const groessen = new Map();
  const ende = Date.now() + WARTEZEIT;
  zeigeStatus('laeuft', `Warte auf den Download in „${ordner.name}“ …`);
  while (meinLauf === lauf && Date.now() < ende) {
    await new Promise((r) => setTimeout(r, 1000));
    const datei = await neueDatei(ordner, bekannt, groessen).catch(() => null);
    if (datei && meinLauf === lauf) {
      lauf++;
      return dateiOeffnen(datei);
    }
  }
  if (meinLauf === lauf) zeigeStatus('achtung', 'Kein neuer Download erkannt. Die Datei kannst du auch ins Fenster ziehen.');
}
// Wer selbst eine Datei öffnet, braucht die Beobachtung nicht mehr.
document.addEventListener('drop', () => lauf++);
$('datei').addEventListener('change', () => lauf++);

// ---------------- Skizzen-Vorlagen: Antippen kopiert ein PNG (z. B. für OneNote) ----------------
// SVG → Bild (data:-URL, erlaubt die Sicherheitsrichtlinie) → Canvas → PNG
async function alsPng(svg) {
  const bild = new Image();
  bild.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await bild.decode();
  const c = document.createElement('canvas');
  c.width = bild.naturalWidth;
  c.height = bild.naturalHeight;
  c.getContext('2d').drawImage(bild, 0, 0);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

async function vorlageKopieren(knopf, v) {
  const png = alsPng(vorlageSvg(v)); // transparent, lesbar auf hellem und dunklem OneNote; als Promise übergeben: Safari verlangt das im Klick
  const meldung = $('vorlagen-status');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    knopf.dataset.kopie = 'Skizze';
    knopf.classList.remove('kopiert');
    void knopf.offsetWidth; // Animation neu starten
    knopf.classList.add('kopiert');
    setTimeout(() => knopf.classList.remove('kopiert'), 1400);
    meldung.textContent = `✓ ${v.titel} kopiert – in OneNote mit Strg+V einfügen.`;
  } catch {
    // Browser ohne Bild-Zwischenablage: dann als Datei speichern
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await png);
    a.download = `Skizze ${v.titel}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    meldung.textContent = `Kopieren als Bild geht in diesem Browser nicht – ${v.titel} wurde als Datei gespeichert.`;
  }
}

// Popup: Lkw-Symbol oben rechts oder direkt …/#vorlagen (als Lesezeichen)
const dialog = $('vorlagen-dialog');
const vorlagenZeigen = () => { if (!dialog.open) dialog.showModal(); };
$('vorlagen-oeffnen').addEventListener('click', vorlagenZeigen);
$('vorlagen-zu').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { // Klick auf den abgedunkelten Hintergrund schließt
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
});
dialog.addEventListener('close', () => {
  $('vorlagen-status').textContent = '';
  if (location.hash === '#vorlagen') history.replaceState(null, '', location.pathname + location.search);
});
window.addEventListener('hashchange', () => { if (location.hash === '#vorlagen') vorlagenZeigen(); });
if (location.hash === '#vorlagen') vorlagenZeigen();

for (const v of VORLAGEN) {
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'vorlage';
  knopf.title = 'Antippen kopiert die Skizze als Bild';
  knopf.innerHTML = vorlageSvg(v, DUNKEL); // Vorschau in App-Farben; eigene, feste SVG-Vorlage
  const name = document.createElement('span');
  name.textContent = v.titel;
  knopf.append(name);
  knopf.addEventListener('click', () => vorlageKopieren(knopf, v));
  $('vorlagen').append(knopf);
}

gemerkterOrdner().then((h) => { ordner = h; ordnerBereit(); });

// Als App installierbar und offline startbar – nur online (die Offline-Datei hat kein Manifest, file:// kann keinen Service Worker)
if (document.querySelector('link[rel="manifest"]') && location.protocol !== 'file:') navigator.serviceWorker?.register('sw.js').catch(() => {});
