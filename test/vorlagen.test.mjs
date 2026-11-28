// Prüft die Skizzen-Vorlagen. Start: node test/vorlagen.test.mjs
import assert from 'node:assert/strict';
import { BILD, DUNKEL, VORLAGEN, masse, vorlageSvg } from '../src/vorlagen.js';

// Kopiertes Bild ohne Hintergrund: Schrift/Linien müssen auf Weiß UND Schwarz lesbar sein (OneNote hell/dunkel)
const luminanz = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map((h) => parseInt(h, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
for (const rolle of ['text', 'titel', 'linie', 'mass', 'feld']) {
  const l = luminanz(BILD[rolle]);
  assert.ok(1.05 / (l + 0.05) >= 4.5, `${rolle}: Kontrast zu Weiß ≥ 4,5`);
  assert.ok((l + 0.05) / 0.05 >= 4.5, `${rolle}: Kontrast zu Schwarz ≥ 4,5`);
}

assert.equal(new Set(VORLAGEN.map((v) => v.id)).size, VORLAGEN.length, 'IDs eindeutig');
for (const id of ['pkw', 'n1', 'lkw-2', 'lkw-3', 'lkw-4', 'sz-2', 'sz-3', 'anh-750', 'anh-3500', 'da-2', 'da-3', 'za-2', 'sa-2', 'sa-3']) {
  assert.ok(VORLAGEN.some((v) => v.id === id), `Vorlage ${id} fehlt`);
}

// Pflichtmaße je Bauart (alle ab Fahrzeugfront)
const PFLICHT = {
  pkw: ['Achse 1', 'Achse 2', 'Länge', 'Maß A \\(Kupplung\\)'],
  n1: ['Aufbaubeginn', 'Tank Mitte', 'Maß A \\(Kupplung\\)'],
  lkw: ['Aufbaubeginn', 'Tank Mitte', 'Länge', 'Maß A \\(Kupplung\\)'],
  sattelzug: ['Königszapfen', 'Tank Mitte', 'Länge'],
  anhaenger: ['Aufbaubeginn', 'Länge'],
  deichsel: ['Aufbaubeginn', 'Achse 1', 'Länge'],
  sattel: ['Königszapfen', 'Achse 1', 'Länge'],
};

for (const v of VORLAGEN) {
  const liste = masse(v);
  liste.forEach(([mm], i) => {
    assert.ok(mm > 0, `${v.id}: Maß ab Front > 0`);
    if (i) assert.ok(mm >= liste[i - 1][0], `${v.id}: aufsteigend sortiert`);
  });
  assert.equal(liste.filter(([, n]) => n === 'Länge')[0][0], v.laenge, `${v.id}: Länge`);
  if (v.achsen.length === 1) assert.ok(liste.some(([, n]) => n === 'Achse'), `${v.id}: einzelne Achse heißt „Achse“`);

  const svg = vorlageSvg(v);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1000" height="\d+"/, v.id); // feste Größe fürs PNG
  assert.doesNotMatch(svg, /style=|fill="#fff"|NaN|undefined/, `${v.id}: kein Inline-Style, kein weißer Hintergrund, keine Lücken`);
  const felder = (svg.match(/rx="3" fill="none"/g) ?? []).length;
  assert.equal(felder, liste.length + 2 + (v.tank ? 1 : 0), `${v.id}: ein Feld je Maß + Höhe + Breite (+ Tankinhalt)`);
  for (const name of PFLICHT[v.art]) assert.match(svg, new RegExp(`>${name}<`), `${v.id}: ${name}`);
  assert.match(svg, />Maße in mm ab Fahrzeugfront|· Maße in mm ab Fahrzeugfront</, v.id);

  const dunkel = vorlageSvg(v, DUNKEL); // Vorschau in der App: gleiche Felder, keine dunklen Linien
  assert.equal((dunkel.match(/rx="3" fill="none"/g) ?? []).length, felder, `${v.id}: dunkle Vorschau vollständig`);
  assert.doesNotMatch(dunkel, /#222|style=/, `${v.id}: dunkle Vorschau ohne dunkle Linien/Inline-Style`);
}
console.log('vorlagen.test: ok');
