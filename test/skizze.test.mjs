// Prüft die Geometrie der Skizze. Start: node test/skizze.test.mjs
import assert from 'node:assert/strict';
import { geometrie, skizzeSvg } from '../src/skizze.js';

const achse = (abstand) => ({ nr: '', abstand, merkmale: [] });

// 2 Achsen ohne Achsabstand (IVI 1.10): Radstand + Überhang hinten → Überhang vorne berechnet
let g = geometrie({ laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] });
assert.equal(g.vorne, 1365);
assert.deepEqual(g.positionen, [1365, 6565]);
assert.deepEqual(g.geschaetzt, []);

// 3 Achsen mit Achsabständen aus 4.1
g = geometrie({ laenge: 9890, radstand: 6250, ueberhangHinten: 2244, achsen: [achse(4900), achse(1350), achse(null)] });
assert.deepEqual(g.positionen, [1396, 6296, 7646]);
assert.equal(g.hinten, 2244);

// Pkw ohne Überhang hinten → Überhänge geschätzt
g = geometrie({ pkw: true, laenge: 4500, radstand: 2700, ueberhangHinten: null, achsen: [] });
assert.equal(Math.round(g.vorne), 810);
assert.deepEqual(g.geschaetzt, ['Überhänge']);

// Transporter (N1) ohne Überhang hinten: Überhang vorne wie beim Pkw geschätzt; Kastenwagen, Koffer, Fahrgestell, kurz/niedrig
g = geometrie({ transporter: true, laenge: 6000, radstand: 3700, ueberhangHinten: null, achsen: [] });
assert.equal(Math.round(g.vorne), 1035);
for (const fall of [{ hoehe: 2700 }, { hoehe: 3300 }, { unvollstaendig: true }, { laenge: 4400, radstand: 2700, ueberhangHinten: 900, hoehe: 1800 }]) {
  assert.match(skizzeSvg({ transporter: true, laenge: 6000, radstand: 3700, ueberhangHinten: 1300, achsen: [], ...fall }), /^<svg.*sk-fenster/s);
}
// Leichter Lkw (N2): kleineres Fahrerhaus → Räder kleiner als beim N3
const radius = (svg) => Number(svg.match(/class="sk-rad"[^>]*r="([\d.]+)"/)[1]);
const lkw = { laenge: 7000, radstand: 4000, ueberhangHinten: 1800, achsen: [], unvollstaendig: true };
assert.ok(radius(skizzeSvg({ ...lkw, leichtLkw: true })) < radius(skizzeSvg(lkw)));

// Ohne Länge oder bei widersprüchlichen Maßen keine Skizze
assert.equal(geometrie({ laenge: null, radstand: 4000, achsen: [] }), null);
assert.equal(geometrie({ laenge: 5000, radstand: 4000, ueberhangHinten: 2000, achsen: [] }), null);
assert.equal(skizzeSvg({ laenge: null, radstand: null, achsen: [] }), '');
assert.match(skizzeSvg({ laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] }), /^<svg/);

// Nur Höchstmaße → gestrichelt mit „max.“ und 5.1/12.1; Ist-Maße → durchgezogen mit 5/12
const volvo = { laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] };
let svg = skizzeSvg({ ...volvo, laengeMax: true, ueberhangMax: true });
assert.match(svg, /max\. 10804 mm/);
assert.match(svg, /max\. 4239 mm/);
assert.match(svg, /5\.1<\/tspan> Länge/);
assert.doesNotMatch(svg, /max\. 1365/); // Überhang vorne ist berechnet, kein Höchstmaß
svg = skizzeSvg(volvo);
assert.doesNotMatch(svg, /max\.|sk-max/);
assert.match(svg, />5<\/tspan> Länge/);

// Maß A: eigene Kette, Kupplung an der Stelle, auch hinter dem Heck
svg = skizzeSvg({ ...volvo, massA: 11200 });
assert.match(svg, /9<\/tspan> Maß A/);
assert.match(svg, /11200 mm/);
assert.match(svg, /sk-kupplung/);
console.log('skizze.test: ok');
