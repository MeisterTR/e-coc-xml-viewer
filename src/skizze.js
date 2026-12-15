// Seitenansicht des Fahrzeugs als SVG: schematisch, aber maßstäblich nach den CoC-Maßen.
// Pkw-Umriss für Klasse M1, Transporter für N1, leichter Lkw (kleineres Fahrerhaus) für N2, sonst Lkw
// (Fahrerhaus + Rahmen; bei unvollständigen Fahrzeugen Aufbau gestrichelt).
// Grenze: keine eigenen Umrisse für Anhänger, Busse, Krafträder oder Pick-ups (N1-Pick-up erscheint als Transporter) – bei Bedarf ergänzen.
import { massAElement } from './coc.js';

const zahlVon = (s) => { const v = parseFloat(s); return Number.isFinite(v) ? v : null; };

export function skizzeDaten(doc) {
  const t = (tag, w = doc) => w.getElementsByTagNameNS('*', tag)[0]?.textContent.trim() ?? '';
  const n = (w, ...tags) => tags.map((x) => zahlVon(t(x, w))).find((v) => v !== null) ?? null;
  const achsen = [...doc.getElementsByTagNameNS('*', 'AxleGroup')].map((a) => ({
    nr: t('AxleNumber', a),
    abstand: n(a, 'AxleSpacing'),
    zul: n(a, 'TechnicallyPermMassAxle'),
    national: n(a, 'MaxPermLadenMassAxleNational'),
    leer: n(a, 'DistribMassIncompleteVehAxle', 'DistrOfMassRunningOrderAxle'),
    merkmale: [['SteeredAxleInd', 'gelenkt'], ['PoweredAxleInd', 'Antrieb'], ['TwinWheelsAxleInd', 'Zwilling'], ['LiftAxleInd', 'Lift']]
      .filter(([tag]) => t(tag, a) === 'Y').map(([, m]) => m),
  }));
  // Ist-Maß vor Höchstmaß; steht nur das Höchstmaß im CoC (unvollständige Fahrzeuge), wird es gestrichelt als „max.“ gezeichnet.
  const istOderMax = (ist, max) => (n(doc, ist) !== null ? [n(doc, ist), false] : [n(doc, max), n(doc, max) !== null]);
  const [laenge, laengeMax] = istOderMax('Length', 'MaximumPermissibleLength');
  const [hoehe, hoeheMax] = istOderMax('Height', 'MaximumPermissibleHeight');
  const [ueberhangHinten, ueberhangMax] = istOderMax('RearOverhang', 'MaximumPermissibleRearOverhang');
  const a = massAElement(doc);
  return {
    pkw: /^M1/.test(t('VehicleCategoryCode')),
    transporter: /^N1/.test(t('VehicleCategoryCode')), // Sprinter-artig
    leichtLkw: /^N2/.test(t('VehicleCategoryCode')), // kleineres Lkw-Fahrerhaus
    unvollstaendig: t('StageOfCompletionCode') === 'I',
    laenge, laengeMax, hoehe, hoeheMax, ueberhangHinten, ueberhangMax,
    radstand: n(doc, 'Wheelbase'),
    massA: a ? zahlVon(a.textContent) : null,
    massAMax: a ? /^Max/i.test(a.localName) : false,
    anhaenger: n(doc, 'TechPermMaxTowMassDrawbarTrail', 'TechPermMaxTowMassCentAxTrail', 'TechPermMaxTowMassRigidTrail', 'TechPermMaxTowMassUnbrTrailer') > 0,
    achsen,
  };
}

// Achspositionen in mm ab Fahrzeugfront. Überhang vorne = Länge − Radstand − Überhang hinten (exakt).
// Fehlt etwas im CoC, wird nur die Lage zum Zeichnen angenommen und in „schematisch“ vermerkt – bemaßt wird das nicht.
export function geometrie({ pkw, transporter, laenge, radstand, ueberhangHinten, achsen }) {
  const anzahl = Math.max(achsen.length, 2);
  const schematisch = [];
  let abstaende = achsen.slice(0, -1).map((a) => a.abstand);
  if (abstaende.length !== anzahl - 1 || abstaende.some((a) => !a)) {
    if (!radstand) return null;
    // Ohne 4.1 nur zum Zeichnen (Radstand = Achse 1 bis letzte): hinten Tandem 1350 mm, ab 4 Achsen vorne 2000 mm,
    // der Rest liegt zwischen den Gruppen. Passt das nicht in den Radstand, gleichmäßig verteilen.
    const vorneGruppe = anzahl >= 4 ? 2 : 1;
    const typisch = Array.from({ length: anzahl - 1 }, (_, i) => (i < vorneGruppe - 1 ? 2000 : i >= vorneGruppe ? 1350 : 0));
    const rest = radstand - typisch.reduce((s, a) => s + a, 0);
    abstaende = rest > 1350 ? typisch.map((a) => a || rest) : Array(anzahl - 1).fill(radstand / (anzahl - 1));
    if (anzahl > 2) schematisch.push('Achsabstände');
  }
  const radstandSumme = abstaende.reduce((s, a) => s + a, 0);
  let vorne, hinten = ueberhangHinten;
  if (laenge && hinten) {
    vorne = laenge - radstandSumme - hinten;
  } else if (laenge) {
    vorne = (laenge - radstandSumme) * (pkw || transporter ? 0.45 : 0.3);
    hinten = laenge - radstandSumme - vorne;
    schematisch.push('Überhang vorne', 'Überhang hinten');
  } else {
    // Weder Länge noch Höchstlänge im CoC (z. B. Fahrgestelle): Front und ggf. Heck nur zum Zeichnen annehmen
    vorne = pkw ? 850 : transporter ? 950 : 1400;
    schematisch.push('Länge', 'Überhang vorne');
    if (!hinten) { hinten = pkw || transporter ? 1000 : 2000; schematisch.push('Überhang hinten'); }
  }
  if (vorne <= 0 || hinten < 0) return null; // widersprüchliche Daten → lieber keine Skizze
  const positionen = [vorne];
  for (const a of abstaende) positionen.push(positionen.at(-1) + a);
  return { laenge: laenge || positionen.at(-1) + hinten, vorne, hinten, abstaende, positionen, schematisch };
}

const sicher = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mm = (v) => `${Math.round(v)} mm`;

export function skizzeSvg(d) {
  const g = geometrie(d);
  if (!g) return '';
  const W = 1000, RAND = 46;
  const kupplung = d.massA ?? (d.anhaenger ? g.laenge : null); // Mitte Kupplung in mm ab Front
  const s = (W - 2 * RAND - (kupplung && !d.massA ? 24 : 0)) / Math.max(g.laenge, d.massA ?? 0); // px pro mm
  const k = d.leichtLkw ? 0.85 : 1; // N2: Lkw-Fahrerhaus, Rahmen und Räder kleiner
  const fahrerhaus = d.transporter ? 2450 : 3100 * k, aufbau = d.hoehe ?? (d.transporter ? 2600 : 3500 * k);
  const hMax = d.pkw ? (d.hoehe ?? 1450) : Math.max(fahrerhaus, aufbau);
  const G = 24 + hMax * s; // Bodenlinie
  const x = (v) => RAND + v * s, y = (v) => G - v * s;
  const L = g.laenge, ohneMass = (art) => g.schematisch.includes(art);
  const teile = [];
  const text = (px, py, t, klasse, anker = 'middle') => teile.push(`<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" class="${klasse}" text-anchor="${anker}">${t}</text>`);
  const poly = (punkte, klasse) => teile.push(`<polygon class="${klasse}" points="${punkte.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' ')}"/>`);

  // ---- Fahrzeug ----
  if (d.pkw) {
    const H = d.hoehe ?? 1450;
    poly([[0, 300], [0, 700], [0.08 * L, 830], [0.3 * L, 950], [0.42 * L, H], [0.76 * L, H], [0.88 * L, 1000], [L, 940], [L, 350], [0.97 * L, 300]], 'sk-koerper');
    poly([[0.335 * L, 975], [0.43 * L, H - 70], [0.745 * L, H - 70], [0.855 * L, 995]], 'sk-fenster');
    teile.push(`<line class="sk-linie" x1="${x(0.58 * L)}" y1="${y(985)}" x2="${x(0.58 * L)}" y2="${y(H - 70)}"/>`);
  } else if (d.transporter) {
    // Transporter N1/N2: kurze Haube, flach geneigte Frontscheibe. Kastenwagen (vollständig, bis 3 m) in einem Stück,
    // höhere vollständige Fahrzeuge mit Koffer, unvollständige als Fahrgestell mit gestricheltem Aufbau.
    const kab = Math.min(2100, L * 0.36), f = kab / 2100; // Fahrerhauslänge, Formen skalieren mit
    const kasten = !d.unvollstaendig && aufbau <= 3000;
    const Hk = Math.max(1600, kasten ? aufbau : fahrerhaus); // Dachhöhe Fahrerhaus
    if (d.unvollstaendig) {
      teile.push(`<rect class="sk-koerper" x="${x(kab - 100)}" y="${y(820)}" width="${(L - kab + 100) * s}" height="${170 * s}"/>`); // Rahmen
      teile.push(`<rect class="sk-gestrichelt" x="${x(kab + 80)}" y="${y(aufbau)}" width="${(L - kab - 80) * s}" height="${(aufbau - 820) * s}" rx="4"/>`);
      text(x((kab + L) / 2), y((aufbau + 820) / 2) + 5, 'Aufbau (nicht Teil des CoC)', 'sk-klein');
    } else if (kasten) {
      teile.push(`<path class="sk-koerper" d="M${x(kab)},${y(450)} L${x(kab)},${y(Hk)} L${x(L - 90)},${y(Hk)} Q${x(L)},${y(Hk)} ${x(L)},${y(Hk - 90)} L${x(L)},${y(450)} Z"/>`); // Laderaum
    } else {
      teile.push(`<rect class="sk-koerper" x="${x(kab + 80)}" y="${y(aufbau)}" width="${(L - kab - 80) * s}" height="${(aufbau - 700) * s}" rx="4"/>`); // Koffer
    }
    teile.push(`<path class="sk-koerper" d="M${x(0)},${y(450)} L${x(0)},${y(820)} Q${x(0)},${y(1020)} ${x(260 * f)},${y(1090)} L${x(780 * f)},${y(1240)} `
      + `L${x(1380 * f)},${y(Hk - 90)} Q${x(1460 * f)},${y(Hk)} ${x(1600 * f)},${y(Hk)} L${x(kab)},${y(Hk)} L${x(kab)},${y(450)} Z"/>`);
    poly([[860 * f, 1330], [1400 * f, Hk - 200], [kab - 120, Hk - 200], [kab - 120, 1330]], 'sk-fenster');
    teile.push(`<rect class="sk-koerper" x="${x(-30)}" y="${y(720)}" width="${330 * s}" height="${250 * s}" rx="2"/>`); // Stoßfänger
  } else {
    // N3 und (mit k = 0.85 verkleinert) N2: Frontlenker-Fahrerhaus, Rahmen, Aufbau
    const kabine = Math.min(2300 * k, L * 0.35), rahmen = 1100 * k;
    teile.push(`<rect class="sk-koerper" x="${x(150)}" y="${y(rahmen)}" width="${(L - 150) * s}" height="${300 * k * s}"/>`); // Rahmen
    if (d.unvollstaendig) {
      teile.push(`<rect class="sk-gestrichelt" x="${x(kabine + 120)}" y="${y(aufbau)}" width="${(L - kabine - 120) * s}" height="${(aufbau - rahmen) * s}" rx="4"/>`);
      text(x((kabine + L) / 2), y((aufbau + rahmen) / 2) + 5, 'Aufbau (nicht Teil des CoC)', 'sk-klein');
    } else {
      teile.push(`<rect class="sk-koerper" x="${x(kabine + 120)}" y="${y(aufbau)}" width="${(L - kabine - 120) * s}" height="${(aufbau - rahmen) * s}" rx="4"/>`);
    }
    teile.push(`<path class="sk-koerper" d="M${x(0)},${y(550 * k)} L${x(0)},${y(fahrerhaus - 350 * k)} Q${x(0)},${y(fahrerhaus)} ${x(300 * k)},${y(fahrerhaus)} L${x(kabine)},${y(fahrerhaus)} L${x(kabine)},${y(550 * k)} Z"/>`);
    teile.push(`<rect class="sk-fenster" x="${x(130 * k)}" y="${y(fahrerhaus - 300 * k)}" width="${(kabine * 0.48) * s}" height="${850 * k * s}" rx="3"/>`);
    teile.push(`<rect class="sk-linie-flaeche" x="${x(100 * k)}" y="${y(fahrerhaus - 250 * k)}" width="${(kabine * 0.56) * s}" height="${(fahrerhaus - 950 * k) * s}" rx="3"/>`);
    teile.push(`<rect class="sk-koerper" x="${x(-40)}" y="${y(700 * k)}" width="${450 * k * s}" height="${280 * k * s}" rx="2"/>`); // Stoßfänger
  }
  const hk = d.pkw ? 450 : d.transporter ? 550 : 900 * k; // Kupplungshöhe, nur fürs Bild
  const xK = d.massA ? x(d.massA) : x(L) + 18;
  if (kupplung) {
    if (xK - 5 > x(L)) teile.push(`<line class="sk-linie" x1="${x(L)}" y1="${y(hk)}" x2="${xK - 5}" y2="${y(hk)}"/>`);
    teile.push(`<circle class="sk-kupplung" cx="${xK}" cy="${y(hk)}" r="5"/>`);
  }

  // ---- Räder + Achsangaben ----
  const r = d.pkw ? 320 : d.transporter ? 360 : 510 * k;
  g.positionen.forEach((pos, i) => {
    const a = d.achsen[i] ?? { nr: String(i + 1), merkmale: [] };
    const lageOffen = ohneMass('Achsabstände') && i > 0 && i < g.positionen.length - 1; // Lage nicht im CoC → gestrichelt
    teile.push(`<circle class="sk-rad${lageOffen ? ' sk-offen' : ''}" cx="${x(pos)}" cy="${y(r)}" r="${r * s}"/><circle class="sk-felge" cx="${x(pos)}" cy="${y(r)}" r="${r * s * 0.45}"/>`);
    let zy = G + 22;
    const zeile = (t, klasse) => { text(x(pos), zy, t, klasse); zy += 17; };
    zeile(`<tspan class="sk-nr">A${sicher(a.nr)}</tspan>`, 'sk-klein');
    if (a.merkmale.length) zeile(sicher(a.merkmale.join(', ')), 'sk-klein'); // eigene Zeile, sonst stoßen Tandemachsen zusammen
    if (a.zul) zeile(`zul. ${a.zul} kg`, 'sk-wert');
    if (a.national && a.national !== a.zul) zeile(`national ${a.national} kg`, 'sk-klein');
    if (a.leer) zeile(`leer ${a.leer} kg`, 'sk-klein');
  });
  teile.push(`<line class="sk-boden" x1="${RAND - 30}" y1="${G}" x2="${W - 10}" y2="${G}"/>`);

  // ---- Maßketten ----
  const yKette = G + 108, yGesamt = G + 156, yA = G + 204;
  const nr = (n) => `<tspan class="sk-nr">${n}</tspan> `;
  const hilfslinie = (v, von, bis, max) => teile.push(`<line class="sk-hilfslinie${max ? ' sk-max' : ''}" x1="${x(v)}" y1="${von}" x2="${x(v)}" y2="${bis + 6}"/>`);
  if (d.massA || !ohneMass('Länge')) hilfslinie(0, y(300), d.massA ? yA : yGesamt);
  g.positionen.forEach((v, i) => { if (!ohneMass('Achsabstände') || i === 0 || i === g.positionen.length - 1) hilfslinie(v, G, yKette); });
  if (!ohneMass('Länge') || !ohneMass('Überhang hinten')) hilfslinie(L, y(300), ohneMass('Länge') ? yKette : yGesamt, d.laengeMax || d.ueberhangMax);
  if (d.massA) teile.push(`<line class="sk-hilfslinie${d.massAMax ? ' sk-max' : ''}" x1="${xK}" y1="${y(hk) + 5}" x2="${xK}" y2="${yA + 6}"/>`);
  // max: gestrichelte Maßlinie + „max.“ vor dem Wert
  const mass = (von, bis, yy, wert, beschriftung, max = false) => {
    const k = `sk-mass${max ? ' sk-max' : ''}`;
    teile.push(`<line class="${k}" x1="${x(von)}" y1="${yy}" x2="${x(bis)}" y2="${yy}"/>`);
    for (const v of [von, bis]) teile.push(`<line class="${k}" x1="${x(v)}" y1="${yy - 5}" x2="${x(v)}" y2="${yy + 5}"/>`);
    const mitte = x((von + bis) / 2);
    text(mitte, yy - 7, `${max ? 'max. ' : ''}${wert}`, max ? 'sk-wert sk-max-text' : 'sk-wert');
    text(mitte, yy + 18, beschriftung, 'sk-klein');
  };
  // Nur Maße aus dem CoC (Überhang vorne exakt daraus berechnet) – nichts Geschätztes
  if (!ohneMass('Überhang vorne')) mass(0, g.vorne, yKette, mm(g.vorne), 'Überhang vorne');
  if (ohneMass('Achsabstände')) mass(g.positionen[0], g.positionen.at(-1), yKette, mm(d.radstand), `${nr('4')}Radstand Achse 1–${g.positionen.length}`);
  else g.abstaende.forEach((a, i) => mass(g.positionen[i], g.positionen[i + 1], yKette, mm(a),
    g.abstaende.length === 1 ? `${nr('4')}Radstand` : `${nr('4.1')}Achse ${i + 1}–${i + 2}`));
  if (!ohneMass('Überhang hinten')) mass(g.positionen.at(-1), L, yKette, mm(g.hinten), `${nr(d.ueberhangMax ? '12.1' : '12')}Überhang hinten`, d.ueberhangMax);
  if (!ohneMass('Länge')) mass(0, L, yGesamt, mm(L), `${nr(d.laengeMax ? '5.1' : '5')}Länge`, d.laengeMax);
  if (d.massA) mass(0, d.massA, yA, mm(d.massA), `${nr('9')}Maß A · Front bis Mitte Kupplung`, d.massAMax);

  // ---- Höhe ----
  if (d.hoehe) {
    teile.push(`<line class="sk-mass${d.hoeheMax ? ' sk-max' : ''}" x1="${RAND - 22}" y1="${y(0)}" x2="${RAND - 22}" y2="${y(d.hoehe)}"/>`);
    text(RAND - 28, y(d.hoehe / 2), `${d.hoeheMax ? 'max. ' : ''}${mm(d.hoehe)}`, `sk-wert sk-hochkant${d.hoeheMax ? ' sk-max-text' : ''}`);
  }

  const hoeheSvg = (d.massA ? yA : ohneMass('Länge') ? yKette : yGesamt) + 30;
  return `<svg viewBox="0 0 ${W} ${hoeheSvg.toFixed(0)}" role="img" aria-label="Seitenansicht mit Maßen und Achslasten">${teile.join('')}</svg>`;
}
