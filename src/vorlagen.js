// Leere Skizzen-Vorlagen für die Fahrzeugaufnahme: Seitenansicht mit Bezugsmaßen ab Fahrzeugfront und Feldern zum
// Eintragen (z. B. in OneNote). Schematisch mit typischen Proportionen, nicht nach einem bestimmten Fahrzeug.
// Nur SVG-Attribute, keine style-Attribute – die Sicherheitsrichtlinie der Seite erlaubt keine Inline-Styles.

// Alle Lagen in mm ab dem vordersten Punkt (bei Anhängern mit Deichsel: Zugöse).
// achsen, aufbau (Aufbaubeginn), kz (Königszapfen), tank [Anfang, Ende] (gezeichnet; gemessen wird Tank Mitte),
// kupplung (Mitte Kupplung hinter dem Heck, für Maß A),
// oben: Höhe bis Oberkante; Anhänger: oese (Höhe Zugöse), kasten [Unterkante, Oberkante], r (Radradius)
export const VORLAGEN = [
  { id: 'pkw', titel: 'Pkw', art: 'pkw', laenge: 4600, achsen: [900, 3600], kupplung: 120, oben: 1500 },
  { id: 'n1', titel: 'Transporter N1', art: 'n1', laenge: 6900, achsen: [950, 4600], aufbau: 2350, tank: [2900, 3700], kupplung: 120, oben: 2800 },
  { id: 'lkw-2', titel: 'Lkw 2-Achser', art: 'lkw', laenge: 9000, achsen: [1400, 5900], aufbau: 2420, tank: [2700, 3900], kupplung: 250, oben: 3600 },
  { id: 'lkw-3', titel: 'Lkw 3-Achser', art: 'lkw', laenge: 10000, achsen: [1400, 5800, 7150], aufbau: 2420, tank: [2700, 3900], kupplung: 250, oben: 3600 },
  { id: 'lkw-4', titel: 'Lkw 4-Achser', art: 'lkw', laenge: 10500, achsen: [1400, 3300, 7000, 8350], aufbau: 2420, tank: [4100, 5300], kupplung: 250, oben: 3600 },
  { id: 'sz-2', titel: 'Sattelzugmaschine 2-Achser', art: 'sattelzug', laenge: 6000, achsen: [1400, 5000], kz: 4450, tank: [2700, 3800], oben: 3100 },
  { id: 'sz-3', titel: 'Sattelzugmaschine 3-Achser', art: 'sattelzug', laenge: 7000, achsen: [1400, 4700, 6050], kz: 4900, tank: [2600, 3700], oben: 3100 },
  { id: 'anh-750', titel: 'Anhänger 750 kg', art: 'anhaenger', laenge: 3300, achsen: [2250], aufbau: 1050, oese: 450, kasten: [550, 1050], r: 260, oben: 1050 },
  { id: 'anh-3500', titel: 'Anhänger 3500 kg 2-Achser', art: 'anhaenger', laenge: 6000, achsen: [3500, 4300], aufbau: 1300, oese: 450, kasten: [700, 2300], r: 300, oben: 2300 },
  { id: 'da-2', titel: 'Deichselanhänger 2-Achser', art: 'deichsel', laenge: 9500, achsen: [2600, 7200], aufbau: 2200, oese: 900, kasten: [1250, 3800], r: 460, oben: 3800 },
  { id: 'da-3', titel: 'Deichselanhänger 3-Achser', art: 'deichsel', laenge: 10500, achsen: [2600, 7100, 8460], aufbau: 2200, oese: 900, kasten: [1250, 3800], r: 460, oben: 3800 },
  { id: 'za-2', titel: 'Zentralachsanhänger 2-Achser', art: 'anhaenger', laenge: 9000, achsen: [5000, 6310], aufbau: 1800, oese: 900, kasten: [1250, 3800], r: 460, oben: 3800 },
  { id: 'sa-2', titel: 'Sattelanhänger 2-Achser', art: 'sattel', laenge: 13600, achsen: [9200, 10510], kz: 1100, oben: 4000 },
  { id: 'sa-3', titel: 'Sattelanhänger 3-Achser', art: 'sattel', laenge: 13600, achsen: [8900, 10210, 11520], kz: 1100, oben: 4000 },
];

const MIT_ZUGOESE = new Set(['anhaenger', 'deichsel']);

// Bezugsmaße: [mm ab Front, Beschriftung], aufsteigend – je Punkt eine Maßlinie mit leerem Feld
export function masse(v) {
  const p = v.achsen.map((a, i) => [a, v.achsen.length === 1 ? 'Achse' : `Achse ${i + 1}`]);
  if (v.aufbau) p.push([v.aufbau, 'Aufbaubeginn']);
  if (v.kz) p.push([v.kz, 'Königszapfen']);
  if (v.tank) p.push([(v.tank[0] + v.tank[1]) / 2, 'Tank Mitte']);
  p.push([v.laenge, 'Länge']);
  if (v.kupplung) p.push([v.laenge + v.kupplung, 'Maß A (Kupplung)']);
  return p.sort((a, b) => a[0] - b[0]);
}

const SCHRIFT = 'Segoe UI, Arial, sans-serif';

// Farbsätze: BILD fürs kopierte Bild, DUNKEL für die Vorschau in der App.
// BILD hat keinen Hintergrund und muss auf weißem UND schwarzem Untergrund lesbar sein (OneNote hell/dunkel):
// Linien und Schrift in #767676 (Kontrast ≥ 4,5:1 zu Weiß und zu Schwarz), Flächen nur halbdurchsichtig getönt.
const MITTEL = '#767676';
export const BILD = {
  linie: MITTEL, mass: MITTEL, feld: MITTEL, hilfs: 'rgba(118,118,118,0.6)', boden: MITTEL, text: MITTEL, titel: MITTEL,
  koerper: 'rgba(118,118,118,0.14)', rahmen: 'rgba(118,118,118,0.28)', teil: 'rgba(118,118,118,0.4)', fenster: 'rgba(70,150,220,0.3)',
  tank: 'rgba(200,150,60,0.4)', rad: '#8a8a8a', radRand: MITTEL, felge: '#5f5f5f', // Räder deckend, damit nichts durchscheint
};
export const DUNKEL = {
  linie: '#9aa6bf', mass: '#9aa6bf', feld: 'rgba(255,255,255,0.35)', hilfs: 'rgba(255,255,255,0.15)', boden: 'rgba(255,255,255,0.25)',
  text: '#9aa6bf', titel: '#e8edf7', koerper: 'rgba(255,255,255,0.06)', rahmen: 'rgba(255,255,255,0.1)', teil: 'rgba(255,255,255,0.16)',
  fenster: 'rgba(79,195,247,0.15)', tank: 'rgba(242,184,75,0.18)', rad: '#0a1222', radRand: '#9aa6bf', felge: 'rgba(255,255,255,0.18)',
};

export function vorlageSvg(v, p = BILD) {
  const W = 1000, LINKS = 96, RECHTS = 40, OBEN = 52, REIHE = 30, FELD = 70;
  const L = v.laenge;
  const reihen = masse(v);
  const s = (W - LINKS - RECHTS) / reihen.at(-1)[0]; // px pro mm, weitester Punkt passt rein
  const G = OBEN + (v.oben + 250) * s; // Bodenlinie
  const x = (mm) => LINKS + mm * s, y = (mm) => G - mm * s;
  const f = (n) => n.toFixed(1);
  const t = [];
  const rechteck = (x0, y0, x1, y1, fuellung) =>
    t.push(`<rect x="${f(x(x0))}" y="${f(y(y1))}" width="${f((x1 - x0) * s)}" height="${f((y1 - y0) * s)}" fill="${fuellung}" stroke="${p.linie}" stroke-width="1.5"/>`);
  const poly = (punkte, fuellung) =>
    t.push(`<polygon points="${punkte.map(([a, b]) => `${f(x(a))},${f(y(b))}`).join(' ')}" fill="${fuellung}" stroke="${p.linie}" stroke-width="1.5"/>`);
  const linie = (x1, y1, x2, y2, farbe = p.linie, breite = 1.5, strich = '') =>
    t.push(`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${farbe}" stroke-width="${breite}"${strich ? ` stroke-dasharray="${strich}"` : ''}/>`);
  const text = (px, py, inhalt, groesse = 11, farbe = p.text, anker = 'middle', gewicht = 400) =>
    t.push(`<text x="${f(px)}" y="${f(py)}" font-family="${SCHRIFT}" font-size="${groesse}" font-weight="${gewicht}" fill="${farbe}" text-anchor="${anker}">${inhalt}</text>`);
  // Leeres Feld zum Eintragen: nur Rahmen, kein Hintergrund
  const feld = (cx, cy, b = FELD) => t.push(`<rect x="${f(cx - b / 2)}" y="${f(cy - 11)}" width="${f(b)}" height="22" rx="3" fill="none" stroke="${p.feld}" stroke-width="1"/>`);
  const kreis = (cx, cy, r, fuellung, rand = p.linie, breite = 2) =>
    t.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fuellung}"${rand ? ` stroke="${rand}" stroke-width="${breite}"` : ''}/>`);
  const pfad = (d, fuellung) => t.push(`<path d="${d}" fill="${fuellung}" stroke="${p.linie}" stroke-width="1.5"/>`);
  const P = (a, b) => `${f(x(a))},${f(y(b))}`;
  const kupplungZeichnen = (hoehe) => {
    const xk = x(L + v.kupplung);
    linie(x(L), y(hoehe), xk - 5, y(hoehe));
    kreis(xk, y(hoehe), 5, 'none');
  };

  // ---- Fahrzeug ----
  let r = 500;
  if (v.art === 'pkw') {
    const H = v.oben;
    poly([[0, 300], [0, 700], [0.08 * L, 830], [0.3 * L, 950], [0.42 * L, H], [0.76 * L, H], [0.88 * L, 1000], [L, 940], [L, 350], [0.97 * L, 300]], p.koerper);
    poly([[0.335 * L, 975], [0.43 * L, H - 70], [0.745 * L, H - 70], [0.855 * L, 995]], p.fenster);
    kupplungZeichnen(450);
    r = 320;
  } else if (v.art === 'n1') {
    // Transporter-Fahrgestell: kurze Haube, flache Frontscheibe, Aufbau dahinter, Tank unter dem Rahmen
    const kab = v.aufbau - 100, Hk = 2450, k = kab / 2100;
    rechteck(kab - 100, 650, L, 820, p.rahmen);
    rechteck(v.aufbau, 820, L, v.oben, p.koerper);
    rechteck(v.tank[0], 350, v.tank[1], 640, p.tank);
    pfad(`M${P(0, 450)} L${P(0, 820)} Q${P(0, 1020)} ${P(260 * k, 1090)} L${P(780 * k, 1240)} L${P(1380 * k, Hk - 90)} Q${P(1460 * k, Hk)} ${P(1600 * k, Hk)} L${P(kab, Hk)} L${P(kab, 450)} Z`, p.koerper);
    poly([[860 * k, 1330], [1400 * k, Hk - 200], [kab - 120, Hk - 200], [kab - 120, 1330]], p.fenster);
    rechteck(-30, 720, 300, 970, p.rahmen);
    kupplungZeichnen(550);
    r = 360;
  } else if (v.art === 'lkw' || v.art === 'sattelzug') {
    const fh = 3100, kab = 2300;
    rechteck(kab - 100, 800, L, 1100, p.rahmen); // Rahmen erst hinter dem Fahrerhaus, sonst scheint er durch
    rechteck(v.tank[0], 300, v.tank[1], 800, p.tank);
    if (v.art === 'lkw') rechteck(v.aufbau, 1100, L, v.oben, p.koerper);
    else {
      rechteck(v.kz - 600, 1100, v.kz + 600, 1250, p.teil); // Sattelkupplung
      kreis(x(v.kz), y(1250), 3, p.linie, '');
    }
    pfad(`M${P(0, 550)} L${P(0, fh - 350)} Q${P(0, fh)} ${P(300, fh)} L${P(kab, fh)} L${P(kab, 550)} Z`, p.koerper);
    rechteck(130, fh - 1150, 130 + kab * 0.48, fh - 300, p.fenster);
    rechteck(-40, 700, 410, 980, p.rahmen); // Stoßfänger
    if (v.kupplung) kupplungZeichnen(900);
  } else if (v.art === 'sattel') {
    rechteck(0, 1100, L, 1300, p.rahmen);
    rechteck(0, 1300, L, v.oben, p.koerper);
    rechteck(v.kz - 40, 1000, v.kz + 40, 1100, p.linie); // Königszapfen
    const stuetze = v.kz + 1600;
    linie(x(stuetze), y(1100), x(stuetze), y(120), p.linie, 3); // Stützbein
    rechteck(stuetze - 150, 0, stuetze + 150, 120, p.rahmen);
    r = 460;
  } else {
    // Anhänger mit Zugöse (Deichsel- und Zentralachsanhänger, Pkw-Anhänger); Zugöse = vorderster Punkt
    const [unten, oben] = v.kasten;
    const ziel = v.art === 'deichsel' ? [v.achsen[0], v.oese] : [v.aufbau, unten];
    linie(x(0) + 5, y(v.oese), x(ziel[0]), y(ziel[1]), p.linie, 3);
    kreis(x(0), y(v.oese), 6, 'none');
    if (v.art === 'deichsel') rechteck(v.achsen[0] - 700, v.oese, v.achsen[0] + 700, unten - 200, p.teil); // Drehschemel
    if (v.r >= 400) rechteck(v.aufbau, unten - 200, L, unten, p.rahmen);
    rechteck(v.aufbau, unten, L, oben, p.koerper);
    r = v.r;
  }

  // ---- Räder + Achsnummern ----
  v.achsen.forEach((a, i) => {
    kreis(x(a), y(r), r * s, p.rad, p.radRand, 1.5);
    kreis(x(a), y(r), r * s * 0.45, p.felge, '');
    text(x(a), G + 16, v.achsen.length === 1 ? 'A' : `A${i + 1}`, 11, p.titel, 'middle', 600);
  });
  linie(LINKS - 30, G, W - 10, G, p.boden, 1.5);

  // ---- Bezugsmaße: jede Maßlinie beginnt an der Front (0) ----
  const yUnten = G + 46 + (reihen.length - 1) * REIHE;
  linie(x(0), G + 4, x(0), yUnten + 6, p.mass, 1);
  text(x(0), yUnten + 20, MIT_ZUGOESE.has(v.art) ? '0 = Zugöse' : '0 = Front', 10, p.text);
  reihen.forEach(([mm, name], n) => {
    const yy = G + 46 + n * REIHE, ende = x(mm);
    linie(ende, G + 4, ende, yy + 4, p.hilfs, 1, '3 3');
    linie(x(0), yy, ende, yy, p.mass, 1);
    linie(ende, yy - 5, ende, yy + 5, p.mass, 1);
    // Feld und Beschriftung über der Linie, rechtsbündig am Endpunkt; bei kurzen Strecken rechts daneben
    if (ende - x(0) >= FELD + 120) {
      feld(ende - 4 - FELD / 2, yy - 13);
      text(ende - FELD - 10, yy - 9, name, 11, p.text, 'end');
    } else {
      feld(ende + 6 + FELD / 2, yy - 13);
      text(ende + FELD + 12, yy - 9, name, 11, p.text, 'start');
    }
  });

  // ---- Höhe (links), Breite und Tankinhalt (oben rechts), Titel ----
  linie(LINKS - 26, y(v.oben), x(0), y(v.oben), p.hilfs, 1, '3 3');
  linie(LINKS - 48, y(0), LINKS - 48, y(v.oben), p.mass, 1);
  for (const h of [0, v.oben]) linie(LINKS - 53, y(h), LINKS - 43, y(h), p.mass, 1);
  feld(LINKS - 48, y(v.oben / 2), 70);
  text(LINKS - 48, y(v.oben) - 8, 'Höhe');
  text(18, 30, `${v.titel} · Maße in mm ab Fahrzeugfront`, 15, p.titel, 'start', 600);
  text(W - 132, 30, 'Breite', 12, p.text, 'end');
  feld(W - 80, 26, 90);
  if (v.tank) {
    text(W - 290, 30, 'Tankinhalt', 12, p.text, 'end');
    feld(W - 240, 26, 80);
    text(W - 194, 30, 'l', 12, p.text, 'start');
  }

  const H = Math.round(yUnten + 30);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${v.titel}">${t.join('')}</svg>`;
}
