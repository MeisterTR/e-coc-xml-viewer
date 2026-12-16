// Anzeige der IVI-XML: Datei öffnen, CoC-Ansicht, Skizze, Struktur, Roh-XML, Filter, Kopieren, Downloads.
// Wird von start.js genutzt; bauen.mjs packt alle Module zu site/viewer.js.
import { entpacke } from './zip.js';
import { cocAnsicht, dekodiere, kopierText, zahl } from './coc.js';
import { geometrie, skizzeDaten, skizzeSvg } from './skizze.js';
import { gemerkt, merken, vergessen } from './speicher.js';
import { STAND, VERSION } from './version.js';

const $ = (id) => document.getElementById(id);
$('version').textContent = `Version ${VERSION} · Stand ${STAND}`;
// Ab dieser Zahl von Einzelwerten wird ein Abschnitt in eigene Karten aufgeteilt.
const KARTE_MAX = 30;

let dateien = [];
let zipDatei = null;
let fin = '';

// ---------------- Status ----------------
export function zeigeStatus(art, text) {
  const s = $('status');
  s.className = `status ${art}`;
  s.textContent = text;
  s.hidden = false;
}

// ---------------- Datei öffnen ----------------
export const nurXml = (liste) => {
  const xml = liste.filter((d) => /\.xml$/i.test(d.name));
  return xml.length ? xml : liste;
};

// wieder: beim Start die zuletzt geöffnete Datei – nicht erneut merken, nicht hinscrollen
export async function dateiOeffnen(datei, wieder = false) {
  try {
    zeigeStatus('laeuft', `${datei.name} wird gelesen …`);
    const istZip = /\.zip$/i.test(datei.name) || datei.type.includes('zip');
    const liste = istZip ? nurXml(await entpacke(await datei.arrayBuffer())) : [{ name: datei.name, text: await datei.text() }];
    const gueltig = zeige(liste, {}, istZip ? datei : null);
    zeigeStatus('ok', wieder ? `Zuletzt geöffnet: ${datei.name}` : `${datei.name} geöffnet.`);
    if (wieder) return;
    $('ergebnis').scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Kopie des Inhalts: bleibt auch, wenn die Datei aus dem Download-Ordner gelöscht wird. Unlesbares ersetzt das letzte CoC nicht.
    if (gueltig) await merken('letztes', new File([await datei.arrayBuffer()], datei.name, { type: datei.type }));
  } catch (fehler) {
    zeigeStatus('fehler', `Datei konnte nicht gelesen werden: ${fehler.message}`);
  }
}
$('datei').addEventListener('change', (e) => { if (e.target.files[0]) dateiOeffnen(e.target.files[0]); e.target.value = ''; });
// Das ganze Fenster nimmt Dateien an; beim Ziehen zeigt eine Fläche über allem, dass man loslassen kann.
const ziehtDatei = (e) => e.dataTransfer?.types.includes('Files');
const ziehen = (an) => document.body.classList.toggle('ziehen', an);
document.addEventListener('dragover', (e) => { if (ziehtDatei(e)) { e.preventDefault(); ziehen(true); } });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) ziehen(false); });
document.addEventListener('drop', (e) => {
  if (!ziehtDatei(e)) return;
  e.preventDefault();
  ziehen(false);
  if (e.dataTransfer.files[0]) dateiOeffnen(e.dataTransfer.files[0]);
});

// ---------------- Anzeige ----------------
const lesbar = (tag) => tag.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
const kurzname = (pfad) => pfad.split('/').pop();
const istBlatt = (el) => el.children.length === 0;
const blattZahl = (el) => [...el.getElementsByTagName('*')].filter(istBlatt).length;

function element(tag, klasse, text) {
  const el = document.createElement(tag);
  if (klasse) el.className = klasse;
  if (text !== undefined) el.textContent = text;
  return el;
}

function reiterKnopf(text, aktiv, beiKlick) {
  const k = element('button', `reiter-knopf${aktiv ? ' aktiv' : ''}`, text);
  k.type = 'button';
  k.setAttribute('role', 'tab');
  k.setAttribute('aria-selected', String(aktiv));
  k.addEventListener('click', beiKlick);
  return k;
}
function aktiviere(gruppe, knopf) {
  for (const k of gruppe.children) {
    k.classList.toggle('aktiv', k === knopf);
    k.setAttribute('aria-selected', String(k === knopf));
  }
}

// liste: [{ name, text }], info: Kurzdaten vom KBA (optional), zip: Original-ZIP für den Download (optional)
export function zeige(liste, info = {}, zip = null) {
  dateien = liste;
  zipDatei = zip;
  fin = info.fin || '';
  $('ergebnis').hidden = false;
  $('zip-laden').hidden = !zipDatei;
  const reiter = $('dateien');
  reiter.replaceChildren();
  if (liste.length > 1) {
    liste.forEach((d, i) => {
      const k = reiterKnopf(kurzname(d.name), i === 0, () => { aktiviere(reiter, k); waehle(i, info); });
      reiter.append(k);
    });
  }
  return waehle(0, info);
}

let aktuell = 0;
function waehle(i, info) {
  aktuell = i;
  const { text } = dateien[i];
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const fehler = doc.querySelector('parsererror');
  zusammenfassung(fehler ? null : doc, info);
  if (fehler) {
    const meldung = `Kein gültiges XML: ${fehler.textContent.split('\n')[0]}`;
    $('coc').replaceChildren(element('p', 'glas leer', meldung));
    $('baum').replaceChildren(element('p', 'glas leer', meldung));
    $('roh').textContent = text;
    $('skizze').hidden = true;
    return false;
  }
  const abschnitte = cocAnsicht(doc);
  coc(abschnitte);
  skizze(doc, abschnitte);
  baum(doc);
  $('roh').innerHTML = roh(doc.documentElement);
  filtern();
  return true;
}

// Eine Zeile „Nr | Bezeichnung | Wert(e)“ – Werte per Klick kopierbar
function cocZeile(z, name = z.name) {
  const reihe = element('div', 'zeile coc');
  const titel = element('div', 'name', z.roh ? lesbar(name) : name);
  if (z.roh) titel.append(element('span', 'tag', z.name));
  const wert = element('div', 'wert');
  wert.title = 'Klicken zum Kopieren';
  for (const w of z.werte) wert.append(element('div', '', w));
  reihe.append(element('div', 'nr', z.nr), titel, wert);
  reihe.dataset.such = `${z.nr} ${z.name} ${z.tags ?? ''} ${z.werte.join(' ')}`.toLowerCase();
  return reihe;
}

// ---- CoC-Ansicht: wie der Ausdruck, nach Feldnummern aufsteigend ----
function coc(abschnitte) {
  const ziel = $('coc');
  ziel.replaceChildren();
  for (const { titel, zeilen } of abschnitte) {
    const k = element('article', 'glas');
    k.append(element('h3', '', titel));
    for (const z of zeilen) k.append(cocZeile(z));
    ziel.append(k);
  }
  if (!ziel.children.length) ziel.append(element('p', 'glas leer', 'Die Datei enthält keine Daten.'));
}

// ---- Skizze: Seitenansicht + die wichtigsten Massen, Anhängelasten und Maße auf einen Blick ----
const SKIZZE_WERTE = [
  ['Massen', [['16.1', 'Techn. zul. Gesamtmasse'], ['17.1', 'Zul. Gesamtmasse national/international'], ['13', 'Masse fahrbereit'], ['13.2', 'Tatsächliche Masse'], ['14', 'Masse fahrbereit (unvollständig)'],
    ['15', 'Mindestmasse nach Vervollständigung'], ['16.4', 'Techn. zul. Zuggesamtmasse'], ['17.4', 'Zul. Zuggesamtmasse national/international']]],
  ['Anhängelasten', [['18.1', 'Deichselanhänger'], ['18.2', 'Sattelanhänger'], ['18.3', 'Zentralachsanhänger'], ['18.3.1', 'Starrdeichselanhänger'],
    ['18.4', 'Ungebremst'], ['19', 'Stützlast'], ['45.1', 'Kupplung Kennwerte']]],
  ['Maße', [['5', 'Länge'], ['5.1', 'Länge max.'], ['6', 'Breite'], ['6.1', 'Breite max.'], ['7', 'Höhe'], ['7.1', 'Höhe max.'], ['4', 'Radstand'], ['4.1', 'Achsabstände'],
    ['9', 'Maß A (Front – Mitte Kupplung)'], ['12', 'Überhang hinten'], ['12.1', 'Überhang hinten max.']]],
];
function skizze(doc, abschnitte) {
  const daten = skizzeDaten(doc);
  const svg = skizzeSvg(daten);
  const alle = abschnitte.flatMap((a) => a.zeilen);
  const werte = $('skizze-werte');
  werte.replaceChildren();
  for (const [titel, felder] of SKIZZE_WERTE) {
    const zeilen = felder.flatMap(([nr, kurz]) => alle.filter((z) => z.nr === nr).map((z) => cocZeile(z, kurz)));
    if (titel === 'Maße') {
      const g = geometrie(daten);
      if (g && !g.schematisch.includes('Überhang vorne')) zeilen.push(cocZeile({ nr: '', name: 'Überhang vorne', werte: [`${Math.round(g.vorne)} mm`] }, 'Überhang vorne (berechnet)'));
    }
    if (!zeilen.length) continue;
    werte.append(element('h3', '', titel), ...zeilen);
  }
  $('skizze-svg').innerHTML = svg;
  const g = geometrie(daten);
  $('skizze-hinweis').textContent = svg
    ? `schematisch, maßstäblich · ${daten.pkw ? 'Pkw' : daten.transporter ? 'Transporter' : daten.leichtLkw ? 'leichter Lkw' : 'Lkw'}${g?.schematisch.length ? ` · ohne Maß, nicht im CoC: ${g.schematisch.join(', ')}` : ''}`
    : '· keine Maße für eine Zeichnung';
  $('skizze').hidden = !svg && !werte.children.length;
}

// Erster Treffer eines der Tag-Namen im Dokument (Namensraum egal).
function feld(doc, ...namen) {
  for (const n of namen) {
    const el = doc?.getElementsByTagNameNS('*', n)[0];
    if (el?.textContent.trim()) return el.textContent.trim();
  }
  return '';
}

function zusammenfassung(doc, info) {
  const wert = {
    fin: info.fin || feld(doc, 'VehicleIdentificationNumber', 'VIN'),
    marke: info.marke || feld(doc, 'Make', 'MakeName', 'TradeName'),
    name: info.name || feld(doc, 'CommercialName'),
    klasse: info.klasse || feld(doc, 'VehicleCategoryCode', 'VehicleCategory'),
    kw: info.kw || zahl(feld(doc, 'MaximumNetPower', 'MaximumNetPowerElectricEngine')),
    kraftstoff: info.kraftstoff || dekodiere('FuelCode', feld(doc, 'FuelCode')) || (feld(doc, 'PureElectricVehIndicator') === 'Y' ? 'Elektro' : ''),
  };
  fin = fin || wert.fin;
  $('fahrzeug-titel').textContent = [wert.marke, wert.name].filter(Boolean).join(' ') || kurzname(dateien[aktuell].name);
  $('fahrzeug-fin').textContent = wert.fin;
  const fakten = $('fakten');
  fakten.replaceChildren();
  const leistung = wert.kw && (/kw/i.test(wert.kw) ? wert.kw : `${wert.kw} kW`);
  const eintraege = [['Klasse', wert.klasse], ['Leistung', leistung], ['Kraftstoff', wert.kraftstoff], ['IVI-Version', feld(doc, 'VersionNumberXsd')], ['Dateien', String(dateien.length)]];
  for (const [titel, inhalt] of eintraege) {
    if (!inhalt) continue;
    const f = element('div', 'fakt');
    f.append(element('small', '', titel), element('b', '', inhalt));
    fakten.append(f);
  }
}

// ---- Baum: große Abschnitte werden in Karten zerlegt, kleine bleiben zusammen ----
function baum(doc) {
  const ziel = $('baum');
  ziel.replaceChildren();
  const teile = (el) => {
    const kinder = [...el.children];
    const tabelle = kinder.length > 1 && kinder.every((k) => k.localName === kinder[0].localName);
    return kinder.some((k) => !istBlatt(k)) && !tabelle && blattZahl(el) > KARTE_MAX;
  };
  // Die XML-Signatur ist für Menschen nur Rauschen: ans Ende und zugeklappt.
  const signaturen = [];
  const sammle = (el) => {
    if (el.localName === 'Signature') return signaturen.push(el);
    if (!teile(el)) return ziel.append(karte(el, false));
    if ([...el.children].some(istBlatt) || [...el.attributes].some((a) => !a.name.startsWith('xmlns'))) ziel.append(karte(el, true));
    for (const k of el.children) if (!istBlatt(k)) sammle(k);
  };
  sammle(doc.documentElement);
  for (const s of signaturen) ziel.append(signaturKarte(s));
  if (!ziel.children.length) ziel.append(element('p', 'glas leer', 'Die Datei enthält keine Daten.'));
}

function signaturKarte(el) {
  const k = element('article', 'glas');
  const titel = element('h3', '', 'Digitale Signatur');
  titel.append(element('span', 'tag', el.nodeName));
  const details = element('details', 'gruppe');
  details.append(element('summary', '', 'Signaturdaten anzeigen'));
  inhalt(el, details);
  k.append(titel, element('p', 'leise', 'Die Datei ist signiert. Ob die Signatur gültig ist, prüft diese App nicht.'), details);
  return k;
}

function karte(el, nurWerte) {
  const k = element('article', 'glas');
  const titel = element('h3', '', lesbar(el.localName) + (nurWerte ? ' · Allgemein' : ''));
  titel.append(element('span', 'tag', el.localName));
  k.append(titel);
  inhalt(el, k, nurWerte);
  return k;
}

function inhalt(el, ziel, nurWerte = false) {
  for (const a of el.attributes) if (!a.name.startsWith('xmlns')) ziel.append(zeile(`@${a.name}`, a.value));
  const kinder = [...el.children];
  const anzahl = {};
  for (const k of kinder) anzahl[k.localName] = (anzahl[k.localName] || 0) + 1;
  const nummer = {};
  for (const k of kinder) {
    if (istBlatt(k)) { ziel.append(zeile(k.localName, k.textContent.trim(), k.attributes)); continue; }
    if (nurWerte) continue;
    nummer[k.localName] = (nummer[k.localName] || 0) + 1;
    const gruppe = element('details', 'gruppe');
    gruppe.open = true;
    const kopf = element('summary', '', lesbar(k.localName));
    if (anzahl[k.localName] > 1) kopf.append(element('span', 'anzahl', `${nummer[k.localName]} von ${anzahl[k.localName]}`));
    gruppe.append(kopf);
    inhalt(k, gruppe);
    ziel.append(gruppe);
  }
}

function zeile(tag, wert, attribute = []) {
  const z = element('div', 'zeile');
  const name = element('div', 'name', lesbar(tag.replace(/^@/, '')));
  name.append(element('span', 'tag', tag));
  const w = element('div', 'wert');
  w.title = 'Klicken zum Kopieren';
  const zusatz = [...attribute].filter((a) => !a.name.startsWith('xmlns')).map((a) => `${a.name}=${a.value}`).join(' · ');
  // IVI 1.9: Ja/Nein steht als Y/N in Feldern, die auf „Ind“ oder „Indicator“ enden.
  const bool = /^(true|false)$/i.test(wert) || (/Ind(icator)?$/.test(tag) && /^[YN]$/.test(wert));
  if (bool) {
    const ja = /^(true|y)$/i.test(wert);
    w.append(element('span', `chip ${ja ? 'ja' : 'nein'}`, `${ja ? '✓ Ja' : '– Nein'} (${wert})`));
  } else {
    w.textContent = wert || '–';
  }
  if (zusatz) w.append(element('div', 'leise', zusatz));
  z.append(name, w);
  z.dataset.such = `${tag} ${lesbar(tag)} ${wert} ${zusatz}`.toLowerCase();
  return z;
}

// ---- Filter ----
let ansicht = 'coc';
function filtern() {
  const q = $('filter').value.trim().toLowerCase();
  const ziel = $(ansicht === 'baum' ? 'baum' : 'coc');
  for (const z of ziel.querySelectorAll('.zeile')) z.classList.toggle('versteckt', Boolean(q) && !z.dataset.such.includes(q));
  for (const g of [...ziel.querySelectorAll('.gruppe')].reverse()) {
    const sichtbar = g.querySelector('.zeile:not(.versteckt)');
    g.classList.toggle('versteckt', Boolean(q) && !sichtbar);
    if (q && sichtbar) g.open = true;
  }
  for (const k of ziel.children) if (k.querySelector('.zeile')) k.classList.toggle('versteckt', Boolean(q) && !k.querySelector('.zeile:not(.versteckt)'));
  $('keine-treffer').hidden = !q || Boolean(ziel.querySelector('.zeile:not(.versteckt)'));
}
$('filter').addEventListener('input', filtern);

// ---- Roh-XML, eingerückt und eingefärbt ----
const sicher = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function roh(knoten, tiefe = 0) {
  const e = '  '.repeat(tiefe);
  if (knoten.nodeType === Node.COMMENT_NODE) return `${e}<span class="k">&lt;!--${sicher(knoten.data)}--&gt;</span>\n`;
  if (knoten.nodeType !== Node.ELEMENT_NODE) return '';
  const attr = [...knoten.attributes].map((a) => ` <span class="a">${sicher(a.name)}</span>=<span class="v">"${sicher(a.value)}"</span>`).join('');
  const name = sicher(knoten.nodeName);
  if (!knoten.children.length) {
    const t = knoten.textContent.trim();
    return t
      ? `${e}<span class="t">&lt;${name}</span>${attr}<span class="t">&gt;</span>${sicher(t)}<span class="t">&lt;/${name}&gt;</span>\n`
      : `${e}<span class="t">&lt;${name}</span>${attr}<span class="t"> /&gt;</span>\n`;
  }
  const innen = [...knoten.childNodes].map((k) => roh(k, tiefe + 1)).join('');
  return `${e}<span class="t">&lt;${name}</span>${attr}<span class="t">&gt;</span>\n${innen}${e}<span class="t">&lt;/${name}&gt;</span>\n`;
}

// ---- Ansicht umschalten ----
const ansichtReiter = document.querySelector('[aria-label="Ansicht"]');
for (const k of ansichtReiter.children) {
  k.addEventListener('click', () => {
    aktiviere(ansichtReiter, k);
    ansicht = k.dataset.ansicht;
    for (const id of ['coc', 'baum', 'roh']) $(id).hidden = id !== ansicht;
    $('filter').hidden = ansicht === 'roh';
    if (ansicht === 'roh') $('keine-treffer').hidden = true; else filtern();
  });
}

// ---- Klick auf einen Wert kopiert ihn (bei mehrzeiligen Werten nur die angeklickte Zeile) ----
$('ergebnis').addEventListener('click', async (e) => {
  const wert = e.target.closest('.zeile .wert');
  if (!wert || getSelection().toString()) return; // Markieren mit der Maus nicht stören
  const ziel = e.target.closest('.wert > div') ?? wert;
  try {
    const text = kopierText(ziel.innerText.trim());
    await navigator.clipboard.writeText(text);
    ziel.dataset.kopie = text.length > 24 ? 'Text' : text;
    ziel.classList.remove('kopiert');
    void ziel.offsetWidth; // Animation bei schnellem Doppelklick neu starten
    ziel.classList.add('kopiert');
    setTimeout(() => ziel.classList.remove('kopiert'), 1200);
  } catch {
    zeigeStatus('fehler', 'Kopieren nicht möglich: Der Browser erlaubt den Zugriff auf die Zwischenablage nicht.');
  }
});

// ---- Downloads ----
function speichern(blob, name) {
  const a = element('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Dateiname = FIN (aus der Abfrage oder der XML); bei mehreren XML-Dateien mit laufender Nummer. Ohne FIN: '' → alter Name.
const finName = (endung, zusatz = '') => {
  const f = fin.replace(/[^A-Za-z0-9_-]/g, ''); // FIN kann aus einer fremden Datei stammen
  return f ? `${f}${zusatz}.${endung}` : '';
};
$('xml-laden').addEventListener('click', () => {
  const d = dateien[aktuell];
  const name = finName('xml', dateien.length > 1 ? `_${aktuell + 1}` : '') || kurzname(d.name).replace(/\.xml$/i, '') + '.xml';
  speichern(new Blob([d.text], { type: 'application/xml' }), name);
});
$('zip-laden').addEventListener('click', () => zipDatei && speichern(zipDatei, finName('zip') || 'IVI_Datensaetze.zip'));

// ---- Zuletzt geöffnete Datei: nach dem Schließen wieder da, bis sie ersetzt oder entfernt wird ----
$('entfernen').addEventListener('click', async () => {
  await vergessen('letztes');
  dateien = [];
  $('ergebnis').hidden = true;
  zeigeStatus('ok', 'Fahrzeug entfernt, im Browser ist nichts mehr davon gespeichert.');
  $('status').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
gemerkt('letztes').then((datei) => { if (datei && !dateien.length) dateiOeffnen(datei, true); });
