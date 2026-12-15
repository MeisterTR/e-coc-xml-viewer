// Prüft die Geometrie der Skizze. Start: node test/skizze.test.mjs
import assert from 'node:assert/strict';
import { geometrie, skizzeSvg } from '../src/skizze.js';

const achse = (abstand) => ({ nr: '', abstand, merkmale: [] });

// 2 Achsen ohne Achsabstand (IVI 1.10): Radstand + Überhang hinten → Überhang vorne berechnet
let g = geometrie({ laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] });
assert.equal(g.vorne, 1365);
assert.deepEqual(g.positionen, [1365, 6565]);
assert.deepEqual(g.schematisch, []);

// 3 Achsen mit Achsabständen aus 4.1
g = geometrie({ laenge: 9890, radstand: 6250, ueberhangHinten: 2244, achsen: [achse(4900), achse(1350), achse(null)] });
assert.deepEqual(g.positionen, [1396, 6296, 7646]);
assert.equal(g.hinten, 2244);

// 3 Achsen ohne 4.1, nur Radstand (Achse 1 bis 3) → Lage von Achse 2 nur schematisch
g = geometrie({ laenge: 9890, radstand: 6250, ueberhangHinten: 2244, achsen: [achse(null), achse(null), achse(null)] });
assert.deepEqual(g.positionen, [1396, 6296, 7646]);
assert.deepEqual(g.schematisch, ['Achsabstände']);
// 4 Achsen → vorne 2000, hinten 1350, Rest dazwischen; zu kurzer Radstand → gleichmäßig
g = geometrie({ laenge: 10500, radstand: 7000, ueberhangHinten: 2000, achsen: [achse(null), achse(null), achse(null), achse(null)] });
assert.deepEqual(g.abstaende, [2000, 3650, 1350]);
g = geometrie({ laenge: 6000, radstand: 2400, ueberhangHinten: 1500, achsen: [achse(null), achse(null), achse(null)] });
assert.deepEqual(g.abstaende, [1200, 1200]);

// … in der Skizze aber nur CoC-Maße: Radstand Achse 1–3 statt angenommener Einzelabstände, Achse 2 gestrichelt
let svg = skizzeSvg({ laenge: 9890, radstand: 6250, ueberhangHinten: 2244, achsen: [achse(null), achse(null), achse(null)] });
assert.match(svg, /6250 mm/);
assert.match(svg, /Radstand Achse 1–3/);
assert.match(svg, /sk-rad sk-offen/);
assert.doesNotMatch(svg, /≈|4900 mm|1350 mm|4\.1<\/tspan>/);
assert.match(svg, /1396 mm/); // Überhang vorne exakt aus Länge − Radstand − Überhang hinten

// Pkw ohne Überhang hinten → Lage der Achsen nur schematisch, Überhänge ohne Maß
g = geometrie({ pkw: true, laenge: 4500, radstand: 2700, ueberhangHinten: null, achsen: [] });
assert.equal(Math.round(g.vorne), 810);
assert.deepEqual(g.schematisch, ['Überhang vorne', 'Überhang hinten']);
svg = skizzeSvg({ pkw: true, laenge: 4500, radstand: 2700, ueberhangHinten: null, achsen: [] });
assert.match(svg, /2700 mm/);
assert.match(svg, /4500 mm/);
assert.doesNotMatch(svg, /≈|Überhang|810 mm/);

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

// Fahrgestell ohne Länge und Höchstlänge, aber mit 4.1 und höchstzulässigem Überhang hinten → Skizze ohne Länge und Überhang vorne
const ohneLaenge = { laenge: null, radstand: 6300, ueberhangHinten: 3395, ueberhangMax: true, unvollstaendig: true, achsen: [achse(4950), achse(1350), achse(null)] };
g = geometrie(ohneLaenge);
assert.deepEqual(g.abstaende, [4950, 1350]);
assert.deepEqual(g.schematisch, ['Länge', 'Überhang vorne']);
assert.equal(g.laenge, g.positionen.at(-1) + 3395);
svg = skizzeSvg(ohneLaenge);
assert.deepEqual([...svg.matchAll(/class="sk-wert[^>]*>([^<]+)</g)].map((m) => m[1]), ['4950 mm', '1350 mm', 'max. 3395 mm']);
assert.doesNotMatch(svg, /Länge|Überhang vorne|NaN|undefined/);
// Nur der Radstand → nur der Radstand bemaßt
svg = skizzeSvg({ laenge: null, radstand: 4000, achsen: [] });
assert.deepEqual([...svg.matchAll(/class="sk-wert[^>]*>([^<]+)</g)].map((m) => m[1]), ['4000 mm']);

// Ohne Radstand und Achsabstände oder bei widersprüchlichen Maßen keine Skizze
assert.equal(geometrie({ laenge: 9000, radstand: null, achsen: [] }), null);
assert.equal(geometrie({ laenge: 5000, radstand: 4000, ueberhangHinten: 2000, achsen: [] }), null);
assert.equal(skizzeSvg({ laenge: null, radstand: null, achsen: [] }), '');
assert.match(skizzeSvg({ laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] }), /^<svg/);

// Nur Höchstmaße → gestrichelt mit „max.“ und 5.1/12.1; Ist-Maße → durchgezogen mit 5/12
const volvo = { laenge: 10804, radstand: 5200, ueberhangHinten: 4239, achsen: [achse(null), achse(null)] };
svg = skizzeSvg({ ...volvo, laengeMax: true, ueberhangMax: true });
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
