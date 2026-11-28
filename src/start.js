// Abfrage: Der Browser darf die KBA-API nicht direkt fragen (kein CORS) und nicht in das KBA-Fenster schauen.
// Deshalb: KBA-Abfrage im eigenen Fenster öffnen (FIN wird dort eingegeben) und den Download-Ordner beobachten.
import { dateiOeffnen, zeigeStatus } from './anzeige.js';
import { namen, neueDatei } from './ordner.js';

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

gemerkterOrdner().then((h) => { ordner = h; ordnerBereit(); });
