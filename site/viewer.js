/*! e-CoC XML Viewer 1.5.0 – erzeugt von bauen.mjs aus src/, nicht von Hand ändern.

MIT License

Copyright (c) 2026 Tobias Rensen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
'use strict';
(() => {
const M = {};
M['zip.js'] = (() => {
// Minimaler ZIP-Leser mit Browser-Bordmitteln (DecompressionStream).
// Grenze: kein ZIP64 und keine Verschlüsselung – reicht für die KBA-ZIP; sonst eine Bibliothek wie fflate nehmen.
async function entpacke(puffer) {
  const v = new DataView(puffer);
  let ende = puffer.byteLength - 22;
  while (ende >= 0 && v.getUint32(ende, true) !== 0x06054b50) ende--;
  if (ende < 0) throw new Error('Keine gültige ZIP-Datei');

  const anzahl = v.getUint16(ende + 10, true);
  let p = v.getUint32(ende + 16, true);
  const dateien = [];
  for (let i = 0; i < anzahl; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP-Verzeichnis beschädigt');
    const methode = v.getUint16(p + 10, true);
    const groesse = v.getUint32(p + 20, true);
    const nameLaenge = v.getUint16(p + 28, true);
    const lokal = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(puffer, p + 46, nameLaenge));
    p += 46 + nameLaenge + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith('/')) continue;

    const start = lokal + 30 + v.getUint16(lokal + 26, true) + v.getUint16(lokal + 28, true);
    let daten = new Uint8Array(puffer, start, groesse);
    if (methode === 8) {
      const strom = new Blob([daten]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      daten = new Uint8Array(await new Response(strom).arrayBuffer());
    } else if (methode !== 0) {
      throw new Error(`ZIP-Methode ${methode} wird nicht unterstützt`);
    }
    dateien.push({ name, text: new TextDecoder().decode(daten) });
  }
  return dateien;
}

return { entpacke };
})();

M['coc.js'] = (() => {
// CoC-Ansicht: IVI-Felder → Nummern und Bezeichnungen wie auf dem Papier-CoC, aufsteigend sortiert.
// Abgeleitet aus echten KBA-XMLs (IVI 1.9 Actros N3 mit Ausdruck, IVI 1.10 Volvo FM N3), beide unvollständig.
// Grenze: Zuordnung nur für die Felder, die dort vorkamen. Alles andere landet unter „Weitere Felder“ –
// bei neuen Fahrzeugklassen (M1, O …) die Liste FELDER ergänzen.

// Nur Codes, die am Papier-CoC bestätigt sind. Unbekannte Codes bleiben roh stehen.
const CODES = {
  AutomatedVehCode: { NON: 'nicht automatisiert' },
  WorkingPrincipleCode: { C4: 'Selbstzündung / Viertakt' },
  ArrangementOfCylindersCode: { LI: 'in Reihe' },
  FuelCode: { 20: 'Diesel' },
  FuelTypeCode: { M: 'Einstoffmotor' },
  GearboxTypeCode: { G: 'mech.-autom.' },
  TrailerBrakeConnectionsCode: { PNE: 'pneumatisch' },
  TrailerBrakeConnectTechCode: { PNEU: 'pneumatisch' },
  CodeForBodywork: { AC: 'Kombilimousine' }, // AC: an einer Zulassungsbescheinigung bestätigt
};
const dekodiere = (tag, code) => (CODES[tag]?.[code] ? `${CODES[tag][code]} (${code})` : code);

const zahl = (v) => (/^-?\d+\.\d+$/.test(v) ? String(Number(v)) : v);

// Beim Kopieren: „Achse 2: 13000 kg“ → „13000“. Alles ohne Zahl+Einheit bleibt, wie es angezeigt wird.
const ZAHL_MIT_EINHEIT = /^(?:[^:]{1,30}:\s*|bei\s+)?(-?\d+(?:\.\d+)?(?:\s*×\s*10\^\d+)?)\s*(?:mm|kg|kW|cm³|km\/h|km|Wh\/km|kPa|kN|N|N\/\(km\/h\)²?|dB\(A\)|mg\/kWh|ppm|g\/tkm|t|min⁻¹|#\/kWh)$/;
const kopierText = (text) => text.match(ZAHL_MIT_EINHEIT)?.[1] ?? text;
// Maß A (96/53/EG): Fahrzeugfront bis Mitte Anhängevorrichtung, CoC-Feld 9 bei vollständigen Fahrzeugen.
// Grenze: Tag-Name an keiner XML gesehen → Suche nach „Front…Coupl…“; festnageln, sobald eine XML ihn enthält.
const massAElement = (doc) => [...doc.getElementsByTagNameNS('*', '*')]
  .find((e) => !e.children.length && /Front/i.test(e.localName) && /Coupl/i.test(e.localName) && /^\d/.test(e.textContent.trim()));
const mit = (v, einheit) => (v ? `${zahl(v)} ${einheit}` : '');
const jaNein = (v) => ({ Y: 'Ja', N: 'Nein', true: 'Ja', false: 'Nein' }[v] ?? v);
const datum = (v) => v.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3.$2.$1');

// Feldnummern numerisch vergleichen: 4.1 < 5 < 16.2 < 18.3.1 < 45.1
function vergleicheNr(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? -1) - (y[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

// Liest Werte und merkt sich, welche Elemente verwendet wurden (Rest → „Weitere Felder“).
function leser(doc) {
  const benutzt = new Set();
  const alle = (tag, wurzel = doc) => {
    const els = [...wurzel.getElementsByTagNameNS('*', tag)];
    els.forEach((e) => benutzt.add(e));
    return els;
  };
  const t = (tag, wurzel) => alle(tag, wurzel)[0]?.textContent.trim() ?? '';
  const teilbaum = (el) => { benutzt.add(el); for (const e of el.getElementsByTagName('*')) benutzt.add(e); };
  const achsen = () => alle('AxleGroup');
  const nr = (a) => t('AxleNumber', a);
  return {
    benutzt, alle, t, teilbaum,
    code: (tag) => dekodiere(tag, t(tag)),
    massA: () => { const e = massAElement(doc); if (e) benutzt.add(e); return e?.textContent.trim() ?? ''; },
    // Anzahl + Lage, z. B. „1, A2“
    lage: (anzahlTag, indTag) => [t(anzahlTag), ...achsen().filter((a) => t(indTag, a) === 'Y').map((a) => `A${nr(a)}`)].filter(Boolean).join(', '),
    // Achsen mit Y, sonst „–“ (wie auf dem Papier); leer, wenn das Feld gar nicht vorkommt
    achsenMit: (indTag) => {
      const werte = achsen().map((a) => [nr(a), t(indTag, a)]).filter(([, v]) => v);
      if (!werte.length) return '';
      const ja = werte.filter(([, v]) => v === 'Y').map(([n]) => `Achse ${n}`);
      return ja.length ? ja.join(', ') : '–';
    },
    // tags: ein Tag oder mehrere Schreibweisen (IVI 1.9 / 1.10), erster Treffer zählt
    proAchse: (tags, einheit) => achsen().map((a) => [nr(a), [].concat(tags).map((x) => t(x, a)).find(Boolean)]).filter(([, v]) => v).map(([n, v]) => `Achse ${n}: ${mit(v, einheit)}`),
  };
}

// Familien-Kennungen (0.2.3.x) nach Kürzel am Wertanfang; kuerzel null = alle ohne IP/RL
function familie(q, kuerzel) {
  q.alle('FamilyIdentifierCode');
  return q.alle('FamilyIdentifierValue').map((e) => e.textContent.trim())
    .filter((v) => (kuerzel ? v.startsWith(`${kuerzel}-`) : !/^(IP|RL)-/.test(v)));
}

function pruefverfahren(q, name) {
  const g = q.alle(`Testprocedure${name}Group`)[0];
  if (!g) return '';
  q.teilbaum(g);
  const kind = (k) => [...g.children].find((e) => e.localName === `Testproc${name}${k}`)?.textContent.trim() ?? '';
  const werte = [['CO', 'CO', 'mg/kWh'], ['THC', 'THC', 'mg/kWh'], ['NMHC', 'NMHC', 'mg/kWh'], ['CH4', 'CH4', 'mg/kWh'],
    ['NOx', 'NOx', 'mg/kWh'], ['NH3', 'NH3', 'ppm'], ['Particulates', 'Partikelmasse', 'mg/kWh']]
    .filter(([k]) => kind(k)).map(([k, label, einheit]) => `${label}: ${mit(kind(k), einheit)}`);
  if (kind('NumberOfParticles')) werte.push(`Partikelzahl: ${zahl(kind('NumberOfParticles'))} × 10^${kind('ExponentParticles')} #/kWh`);
  return werte;
}

// [Nr, Bezeichnung wie auf dem Papier-CoC, Wert(e)] – Nr null = ohne Nummer (Abschnitt als 4. Eintrag)
const FELDER = [
  ['0.1', 'Fabrikmarke (Firmenname des Herstellers)', (q) => q.alle('Make').map((e) => e.textContent.trim())],
  ['0.2', 'Typ', (q) => q.t('Type')],
  ['0.2', 'Variante', (q) => q.t('Variant')],
  ['0.2', 'Version', (q) => q.t('Version')],
  ['0.2.1', 'Handelsbezeichnung', (q) => q.alle('CommercialName').map((e) => e.textContent.trim())],
  // 0.2.3 Kennungen (Pkw, WLTP-Familien): Wert beginnt mit dem Familien-Kürzel, z. B. „IP-…“
  ['0.2.3.1', 'Kennung der Interpolationsfamilie', (q) => familie(q, 'IP')],
  ['0.2.3.4', 'Kennung der Fahrwiderstandsfamilie', (q) => familie(q, 'RL')],
  ['0.2.3', 'Weitere Kennungen', (q) => familie(q, null)],
  ['0.4', 'Fahrzeugklasse', (q) => q.t('VehicleCategoryCode')],
  ['0.5', 'Firmenname und Anschrift des Herstellers', (q) => q.alle('StageNrOfManufacturingGroup').map((g) => {
    q.teilbaum(g);
    const stufe = q.t('StageManufacturerNumber', g);
    const adresse = q.alle('AddressGroup', g).flatMap((a) => [...a.children].filter((e) => e.localName !== 'AddressTypeCode').map((e) => e.textContent.trim()));
    return `${stufe ? `Stufe ${stufe}: ` : ''}${adresse.join(', ')}`;
  })],
  ['0.6', 'Anbringungsstelle der vorgeschriebenen Schilder (Code)', (q) => q.t('LocOfTheStatutoryPlatesCode')],
  ['0.6', 'Anbringungsart der vorgeschriebenen Schilder (Code)', (q) => q.t('MethodOfAttachmStatPlatesCode')],
  ['0.6', 'Anbringungsstelle der Fahrzeug-Identifizierungsnummer (Code)', (q) => q.t('LocationOfTheVinCode')],
  ['0.10', 'Fahrzeug-Identifizierungsnummer', (q) => q.t('VehicleIdentificationNumber')],
  ['0.11', 'Herstellungsdatum des Fahrzeugs', (q) => datum(q.t('DateOfManufactureVeh'))],

  [null, 'Typgenehmigungsnummer', (q) => q.t('TypeApprovalNumber'), 'Genehmigung und Unterschrift'],
  [null, 'Genehmigung erteilt am', (q) => datum(q.t('TypeApprovalDateOfIssue')), 'Genehmigung und Unterschrift'],
  [null, 'Art der Typgenehmigung (Code)', (q) => q.t('TypeApprovalTypeCode'), 'Genehmigung und Unterschrift'],
  [null, 'Fertigungsstufe (Code)', (q) => q.t('StageOfCompletionCode'), 'Genehmigung und Unterschrift'],
  // Seite 1: zulassungsfähig für Rechts-/Linksverkehr, Einheiten von Tacho und Kilometerzähler (Codes, nicht übersetzt)
  [null, 'Rechts-/Linksverkehr (Code)', (q) => q.t('RightLeftHandTrafficCode'), 'Genehmigung und Unterschrift'],
  [null, 'Einheiten Geschwindigkeitsmesser (Code)', (q) => q.t('MetricImperialSpeedometerCode'), 'Genehmigung und Unterschrift'],
  [null, 'Einheiten Kilometerzähler (Code)', (q) => q.t('OdometerUnitCode'), 'Genehmigung und Unterschrift'],
  [null, 'Unterzeichner', (q) => q.alle('SigningAuthorityGroup').map((g) => {
    q.teilbaum(g);
    const ort = [q.t('PlaceOfSignature', g), datum(q.t('DateOfSignature', g))].filter(Boolean).join(', ');
    return `${q.t('NameOfSigner', g)}, ${q.t('PositionOfSigner', g)}${ort ? ` – ${ort}` : ''}`;
  }), 'Genehmigung und Unterschrift'],

  ['1', 'Anzahl der Achsen', (q) => q.t('NumberOfAxles')],
  ['1', 'Anzahl der Räder', (q) => q.t('NumberOfWheels')],
  ['1.1', 'Anzahl und Lage der Achsen mit Doppelbereifung', (q) => q.lage('NumberOfAxlesWithTwinWheels', 'TwinWheelsAxleInd')],
  ['2', 'Gelenkte Achsen (Anzahl, Lage)', (q) => q.lage('NumberOfSteeredAxles', 'SteeredAxleInd')],
  ['3', 'Angetriebene Achsen (Anzahl, Lage)', (q) => q.lage('NumberOfPoweredAxles', 'PoweredAxleInd')],
  ['3.1', 'Automatisiertes Fahrzeug', (q) => q.code('AutomatedVehCode')],

  ['4', 'Radstand', (q) => mit(q.t('Wheelbase'), 'mm')],
  ['4.1', 'Achsabstände', (q) => q.alle('AxleGroup').map((a) => [q.t('AxleNumber', a), q.t('AxleSpacing', a)]).filter(([, s]) => s).map(([n, s]) => `${n}–${Number(n) + 1}: ${mit(s, 'mm')}`)],
  ['5', 'Länge', (q) => mit(q.t('Length'), 'mm')],
  ['5.1', 'Höchstzulässige Länge', (q) => mit(q.t('MaximumPermissibleLength'), 'mm')],
  ['5.2', 'Verlängertes Führerhaus entsprechend Artikel 9a der Richtlinie 96/53/EG', (q) => jaNein(q.t('ElongatedCabInd'))],
  ['5.3', 'Fahrzeug mit aerodynamischer Luftleiteinrichtung oder Ausrüstung ausgestattet', (q) => jaNein(q.t('AerodynamicVehCode'))],
  ['6', 'Breite', (q) => mit(q.t('Width'), 'mm')], // 5, 6, 7: bestätigt an Skoda Enyaq (M1, IVI 1.9)
  ['6.1', 'Höchstzulässige Breite', (q) => mit(q.t('MaximumPermissibleWidth'), 'mm')],
  ['7', 'Höhe', (q) => mit(q.t('Height'), 'mm')],
  ['7.1', 'Höchstzulässige Höhe', (q) => mit(q.t('MaximumPermissibleHeight'), 'mm')], // Tag-Name vermutet (wie Länge/Breite), noch an keiner XML gesehen
  ['9', 'Abstand zwischen der Fahrzeugfront und dem Mittelpunkt der Anhängevorrichtung (Maß A)', (q) => mit(q.massA(), 'mm')],
  ['12', 'Überhang hinten', (q) => mit(q.t('RearOverhang'), 'mm')], // Tag-Name vermutet, Skoda (M1) hat keinen

  ['13', 'Masse in fahrbereitem Zustand', (q) => mit(q.t('MassOfTheVehicleInRunningOrder'), 'kg')],
  ['13.2', 'Tatsächliche Masse des Fahrzeugs', (q) => mit(q.t('ActualMassOfTheVehicle'), 'kg')],
  ['12.1', 'Höchstzulässiger Überhang hinten', (q) => mit(q.t('MaximumPermissibleRearOverhang'), 'mm')],

  ['14', 'Masse des unvollständigen Fahrzeugs in fahrbereitem Zustand', (q) => mit(q.t('MassIncompleteVehRunningOrder'), 'kg')],
  ['14.1', 'Verteilung dieser Masse auf die Achsen', (q) => q.proAchse(['DistribMassIncompleteVehAxle', 'DistrOfMassRunningOrderAxle'], 'kg')],
  // Im CoC-Muster (VO (EU) 2020/683) ohne Nummer; 14 ist die Masse in fahrbereitem Zustand, also nicht gleichsetzen
  [null, 'Tatsächliche Masse des unvollständigen Fahrzeugs', (q) => mit(q.t('ActualMassIncomplVehicle'), 'kg'), 'Massen'],
  ['15', 'Mindestmasse des Fahrzeugs nach Vervollständigung', (q) => mit(q.t('MinMassVehCompleted'), 'kg')],
  ['15.1', 'Verteilung dieser Masse auf die Achsen', (q) => q.proAchse('DistribMassCompletedVehAxleMin', 'kg')],
  ['16.1', 'Technisch zulässige Gesamtmasse im beladenen Zustand', (q) => mit(q.t('TechnPermMaxLadenMass'), 'kg')],
  ['16.2', 'Technisch zulässige maximale Masse je Achse', (q) => q.proAchse('TechnicallyPermMassAxle', 'kg')],
  ['16.3', 'Technisch zulässige maximale Masse je Achsgruppe', (q) => q.alle('AxleGroupGroup').map((gr) => {
    const n = q.t('AxleGroupNumber', gr);
    const achsen = q.alle('AxleGroup').filter((a) => q.t('PartOfAxleGroupNumber', a) === n).map((a) => q.t('AxleNumber', a));
    const masse = q.t('TechPermMassAxleGroup', gr);
    return masse && `Achsgruppe ${n}${achsen.length ? ` (Achse ${achsen.join('+')})` : ''}: ${mit(masse, 'kg')}`;
  })],
  ['16.4', 'Technisch zulässige Gesamtmasse der Fahrzeugkombination', (q) => mit(q.t('TechnPermMaxMassCombination'), 'kg')],
  // 17.x: national je Mitgliedstaat (IVI: InServiceMaxMassNat…, …AxleNat…, …AxleGrNat…), danach international je Vorschrift, z. B. 96/53/EG (…Int…)
  ['17', 'Für die Zulassung/den Betrieb im innerstaatlichen/grenzüberschreitenden Verkehr vorgesehene zulässige Gesamtmassen: Mitgliedstaat', (q) => q.alle('InServiceMaxMassNatGroup').map((g) =>
    [q.t('MaxPermMassNatTraffCountryCode', g), q.t('MaxPermMassNatTraffMemStateNr', g) && `(${q.t('MaxPermMassNatTraffMemStateNr', g)})`].filter(Boolean).join(' '))],
  ['17.1', 'Vorgesehene zulässige Gesamtmasse im beladenen Zustand', (q) => [...q.alle('InServiceMaxMassNatGroup').map((g) =>
    q.t('MaxPermLadenMassNational', g) && `${q.t('MaxPermMassNatTraffCountryCode', g)}: ${mit(q.t('MaxPermLadenMassNational', g), 'kg')}`),
  ...q.alle('InServiceMaxMassIntGroup').map((g) =>
    q.t('MaxPermLadenMassInternational', g) && `International (${q.t('MaxPermMassIntTrafficRegul', g)}): ${mit(q.t('MaxPermLadenMassInternational', g), 'kg')}`)]],
  ['17.2', 'Vorgesehene zulässige Gesamtmasse je Achse', (q) => [...q.alle('AxleGroup').flatMap((a) => q.alle('MaxPermLadenMassAxleNatGroup', a).map((g) => {
    q.teilbaum(g);
    return `Achse ${q.t('AxleNumber', a)} (${q.t('MaxPermLadenMassAxleCountrCode', g)}): ${mit(q.t('MaxPermLadenMassAxleNational', g), 'kg')}`;
  })), ...q.alle('AxleGroup').flatMap((a) => q.alle('MaxPermLadenMassAxleIntGroup', a).map((g) => {
    const masse = q.t('MaxPermLadenMassAxleInt', g);
    return masse && `Achse ${q.t('AxleNumber', a)} (${q.t('MaxPermLadenMassTrafficRegul', g)}): ${mit(masse, 'kg')}`;
  }))]],
  ['17.3', 'Vorgesehene zulässige Gesamtmasse je Achsgruppe', (q) => [...q.alle('AxleGroupGroup').flatMap((gr) => q.alle('MaxPermLadenMassAxleGrNatGroup', gr).map((g) => {
    q.teilbaum(g);
    return `Achsgruppe ${q.t('AxleGroupNumber', gr)} (${q.t('MaxPermLadenMassAxleGrCCode', g)}): ${mit(q.t('MaxPermLadenMassAxleGrNat', g), 'kg')}`;
  })), ...q.alle('AxleGroupGroup').flatMap((gr) => q.alle('MaxPermLadenMassAxleGrIntGroup', gr).map((g) => {
    const masse = q.t('MaxPermLadenMassAxleGrInt', g);
    return masse && `Achsgruppe ${q.t('AxleGroupNumber', gr)} (${q.t('MaxPermLadenMassGrTrafficRegul', g)}): ${mit(masse, 'kg')}`;
  }))]],
  ['17.4', 'Vorgesehene zulässige Gesamtmasse der Fahrzeugkombination', (q) => [...q.alle('InServiceMaxMassNatGroup').map((g) =>
    q.t('MaxPermMassCombinationNational', g) && `${q.t('MaxPermMassNatTraffCountryCode', g)}: ${mit(q.t('MaxPermMassCombinationNational', g), 'kg')}`),
  ...q.alle('InServiceMaxMassIntGroup').map((g) =>
    q.t('MaxPermMassCombinationInt', g) && `International (${q.t('MaxPermMassIntTrafficRegul', g)}): ${mit(q.t('MaxPermMassCombinationInt', g), 'kg')}`)]],
  ['18.1', 'Technisch zulässige maximale Anhängemasse: Deichselanhänger', (q) => mit(q.t('TechPermMaxTowMassDrawbarTrail'), 'kg')],
  ['18.3', 'Technisch zulässige maximale Anhängemasse: Zentralachsanhänger', (q) => mit(q.t('TechPermMaxTowMassCentAxTrail'), 'kg')],
  ['18.3.1', 'Technisch zulässige maximale Anhängemasse: Starrdeichselanhänger', (q) => mit(q.t('TechPermMaxTowMassRigidTrail'), 'kg')],
  ['18.4', 'Technisch zulässige maximale Anhängemasse: ungebremster Anhänger', (q) => mit(q.t('TechPermMaxTowMassUnbrTrailer'), 'kg')],
  ['19', 'Technisch zulässige Stützlast am Kupplungspunkt', (q) => mit(q.t('TechPermMaxStatVertMassCouplPt'), 'kg')],

  ['20', 'Hersteller des Motors', (q) => q.t('ManufacturerOfTheEngine')],
  ['21', 'Baumusterbezeichnung gemäß Kennzeichnung am Motor', (q) => q.t('EngineCodeAsMarkedOnTheEngine')],
  ['22', 'Arbeitsweise', (q) => q.code('WorkingPrincipleCode')],
  ['23', 'Reiner Elektroantrieb', (q) => jaNein(q.t('PureElectricVehIndicator'))],
  ['23.1', 'Hybrid(elektro)fahrzeug', (q) => jaNein(q.t('HybridVehIndicator'))],
  ['24', 'Anzahl und Anordnung der Zylinder', (q) => [q.t('NumberOfCylinders'), q.code('ArrangementOfCylindersCode')].filter(Boolean).join('; ')],
  ['25', 'Hubraum', (q) => mit(q.t('EngineCapacity'), 'cm³')],
  ['26', 'Kraftstoff', (q) => q.code('FuelCode')],
  ['26.1', 'Fahrzeug mit Einstoffmotor / Zweistoffmotor / Flexfuel-Motor', (q) => q.code('FuelTypeCode')],
  // Je Zeile nur eine Zahl, damit ein Klick genau diese Zahl kopiert
  ['27.1', 'Höchste Nutzleistung', (q) => [mit(q.t('MaximumNetPower'), 'kW'), q.t('EngineSpeedMaximumNetPower') && `bei ${mit(q.t('EngineSpeedMaximumNetPower'), 'min⁻¹')}`]],
  ['27.3', 'Höchste Nutzleistung (Elektromotor)', (q) => mit(q.t('MaximumNetPowerElectricEngine'), 'kW')],
  ['27.4', 'Höchste 30-Minuten-Leistung (Elektromotor)', (q) => mit(q.t('MaximumContinuousRatedPowerVeh'), 'kW')],
  ['28', 'Getriebe (Typ)', (q) => q.code('GearboxTypeCode')],

  ['29', 'Höchstgeschwindigkeit', (q) => mit(q.t('MaximumSpeed'), 'km/h')],

  ['31', 'Lage der Hubachse(n)', (q) => q.achsenMit('LiftAxleInd')],
  ['32', 'Lage der belastbaren Achse(n)', (q) => q.achsenMit('LoadableAxleInd')],
  ['33', 'Antriebsachse(n) mit Luftfederung oder gleichwertiger Aufhängung', (q) => {
    const w = q.alle('DriveAxleWithAirSuspOrEquivInd').map((e) => e.textContent.trim());
    return w.length ? (w.includes('Y') ? 'Ja' : 'Nein') : '';
  }],
  ['30', 'Spurweite', (q) => q.proAchse('AxleTrack', 'mm')], // Nr. laut Bemerkungsfeld der Skoda-XML („NO.30 (AxleTrack)“)
  ['35', 'Reifen-/Radkombination', (q) => q.alle('AxleGroup').flatMap((a) => q.alle('TyreAxleGroup', a).map((g) => {
    q.teilbaum(g);
    const reifen = q.t('TyreRemarks', g) || [q.t('TyreSize', g), q.t('LoadCapacityIndexSingleWheel', g), q.t('LoadCapacityIndexTwinWheel', g), q.t('SpeedCategorySymbol', g)].filter(Boolean).join(' ');
    const felge = q.t('RimSizeIncludingOffSet', g);
    return `Achse ${q.t('AxleNumber', a)}: ${reifen}${felge ? ` ; ${felge}` : ''}`;
  }))],

  ['36', 'Anhänger-Bremsanschlüsse', (q) => q.code('TrailerBrakeConnectionsCode') || q.code('TrailerBrakeConnectTechCode')],
  ['37', 'Druck in der Versorgungsleitung des Anhänger-Bremssystems', (q) => mit(q.t('PressFeedLineBraking'), 'kPa')],

  ['38', 'Code des Aufbaus', (q) => q.code('CodeForBodywork')],
  ['40', 'Farbe des Fahrzeugs (Code)', (q) => q.t('PrimaryColourCode')],
  ['41', 'Anzahl und Anordnung der Türen', (q) => [q.t('NumberOfDoors'), q.t('ConfigurationOfDoors')]],
  ['42', 'Anzahl der Sitzplätze (einschließlich Fahrersitz)', (q) => q.t('NrOfSeatingPositions')],

  // MechanicalCouplingNumber ist nur die laufende Nr. in der Kupplungstabelle → als gelesen markieren
  ['44', 'Genehmigungsnummer oder -zeichen der Anhängevorrichtung', (q) => (q.alle('MechanicalCouplingNumber'), q.t('ApprovalNrCouplingDevice'))],
  ['45', 'Typen oder Klassen der Anhängevorrichtungen', (q) => q.alle('TypeOfCouplingDeviceFitted').map((e) => e.textContent.trim()).join(', ')],
  ['45.1', 'Kennwerte', (q) => [['D', 'CouplingCharacteristicValueD', 'kN'], ['V', 'CouplingCharacteristicValueV', 'kN'], ['S', 'CouplingCharacteristicValueS', 'kg'], ['U', 'CouplingCharacteristicValueU', 'kg']]
    .map(([k, tag, einheit]) => [k, mit(q.t(tag), einheit)]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)],

  ['46', 'Geräuschpegel', (q) => [
    q.t('SoundLevelStationary') && `Standgeräusch: ${mit(q.t('SoundLevelStationary'), 'dB(A)')}`,
    q.t('SoundLevelStatEngineSpeed') && `bei ${mit(q.t('SoundLevelStatEngineSpeed'), 'min⁻¹')}`,
    q.t('SoundLevelDriveBy') && `Fahrgeräusch: ${mit(q.t('SoundLevelDriveBy'), 'dB(A)')}`,
  ]],
  ['47', 'Abgasnorm', (q) => q.t('ExhaustEmissionLevelEuro')],
  ['47.1.1', 'Prüfmasse', (q) => mit(q.t('EmisTestMassWLTP'), 'kg')],
  ['47.1.3', 'Fahrwiderstandskoeffizienten', (q) => [['f0', 'RoadLoadCoefF0WLTP', 'N'], ['f1', 'RoadLoadCoefF1WLTP', 'N/(km/h)'], ['f2', 'RoadLoadCoefF2WLTP', 'N/(km/h)²']]
    .map(([k, tag, einheit]) => q.t(tag) && `${k}: ${q.t(tag)} ${einheit}`)],
  ['47.2.1', 'Fahrzyklusklasse', (q) => q.t('DrivingCycleClassCode')],
  ['47.2.3', 'Begrenzte Geschwindigkeit', (q) => jaNein(q.t('CappedSpeedIndicator'))],
  ['48', 'Abgasemissionen: Nummer des Basisrechtsakts und des letzten gültigen Änderungsrechtsakts', (q) => q.t('NrBaseRegulActLastAmendEngines') || q.t('NrBaseRegulActLastAmendMotVeh')],
  ['48', 'Prüfverfahren WHSC', (q) => pruefverfahren(q, 'Whsc')],
  ['48', 'Prüfverfahren WHTC', (q) => pruefverfahren(q, 'Whtc')],
  ['49.1', 'Kryptografischer Hash der Aufzeichnungsdatei des Herstellers', (q) => q.t('CryptHashManufacturerRecord')],
  ['49.2', 'Emissionsfreies schweres Nutzfahrzeug', (q) => jaNein(q.t('ZeroEmisVehInd'))],
  ['49.3', 'Arbeitsfahrzeug', (q) => jaNein(q.t('VocationalVehicleInd'))],
  ['49.4', 'Kryptografischer Hash der Kundeninformationsdatei', (q) => q.t('CryptHashCustomerFile')],
  ['49.5', 'Spezifische CO₂-Emissionen', (q) => mit(q.t('SpecificCO2Emissions'), 'g/tkm')],
  ['49.6', 'Durchschnittlicher Nutzlastwert', (q) => mit(q.t('AveragePayload'), 't')],
  ['49.7', 'Fahrzeuguntergruppe/-gruppe', (q) => q.t('VehicleSubgroupGroup')],
  // Pkw (M1): 49.3 und 49.5.1 nach Muster Teil 2 (49.3 bei schweren Lkw = Arbeitsfahrzeug, s. oben – je Klasse nur eins vorhanden)
  ['49.3', 'Fahrzeug mit Ökoinnovationen ausgestattet', (q) => jaNein(q.t('VehicleFittedWithEcoInnovInd'))],
  ['49.5.1', 'Reiner Elektroantrieb (WLTP): Stromverbrauch und elektrische Reichweite', (q) => [
    ['Stromverbrauch niedrig', 'WLTPLowElecEnergyConsPureElec', 'Wh/km'], ['Stromverbrauch mittel', 'WLTPMediumElEnergyConsPureElec', 'Wh/km'],
    ['Stromverbrauch hoch', 'WLTPHighElecEnergyConsPureElec', 'Wh/km'], ['Stromverbrauch Höchstwert', 'WLTPExtrHighElecEnConsPureElec', 'Wh/km'],
    ['Stromverbrauch kombiniert', 'WLTPElecEnergyConsPureElectric', 'Wh/km'],
    ['Elektrische Reichweite', 'WLTPElectricRangePureElectric', 'km'], ['Elektrische Reichweite innerorts', 'WLTPElectricRangeCityPureElec', 'km'],
  ].map(([k, tag, einheit]) => q.t(tag) && `${k}: ${mit(q.t(tag), einheit)}`)],

  ['50', 'Typgenehmigt nach den Bauvorschriften für die Beförderung gefährlicher Güter (UN-Regelung Nr. 105): ja/Klasse(n) oder nein', (q) =>
    [jaNein(q.t('TypeApprTranspDangerGoodsInd')), ...q.alle('TypeApprTranspDangerGoodsClass').map((e) => e.textContent.trim())].filter(Boolean).join(', ')],
  ['52', 'Anmerkungen', (q) => q.alle('Remarks').map((e) => e.textContent.trim())],
  ['54', 'Fahrzeug, das mit fortschrittlichen Fahrzeugsystemen ausgestattet ist', (q) => q.alle('AdvancedSafetySystemCode').map((e) => e.textContent.trim()).join('/')],
  ['55', 'Nach der UN-Regelung Nr. 155 zertifiziertes Fahrzeug', (q) => jaNein(q.t('VehicleCertified155Indicator'))],
  ['56', 'Nach der UN-Regelung Nr. 156 zertifiziertes Fahrzeug', (q) => jaNein(q.t('VehicleCertified156Indicator'))],

  [null, 'Referenz-ID', (q) => q.t('IVIReferenceId'), 'IVI-Datensatz'],
  [null, 'IVI-XSD-Version', (q) => q.t('VersionNumberXsd'), 'IVI-Datensatz'],
  [null, 'CoC-Version', (q) => q.t('VersionCoc'), 'IVI-Datensatz'],
  [null, 'Stand IVI', (q) => datum(q.t('VersionDateIVI')), 'IVI-Datensatz'],
  [null, 'Revisionsdatum', (q) => datum(q.t('RevisionDate')), 'IVI-Datensatz'],
  [null, 'Vorgesehenes Zulassungsland (Code)', (q) => q.t('IntendedCountryOfRegistrCode'), 'IVI-Datensatz'],
  [null, 'Elektromotor (je Motor)', (q) => q.alle('ElectricEngineIndicator').map((e) => jaNein(e.textContent.trim())).join(', '), 'IVI-Datensatz'],
  [null, 'Steuerleistung / nationale Codenummern', (q) => q.alle('FiscalPowerOrNatCodeNrsGroup').map((g) => {
    q.teilbaum(g);
    return [...g.children].map((e) => e.textContent.trim()).filter(Boolean).join(' / ');
  }), 'IVI-Datensatz'],
];

// Abschnitte wie auf dem Papier-CoC, in dieser Reihenfolge
const ABSCHNITTE = ['Fahrzeug und Hersteller', 'Genehmigung und Unterschrift', 'Allgemeine Baumerkmale', 'Hauptabmessungen', 'Massen',
  'Antriebsmaschine', 'Höchstgeschwindigkeit', 'Achsen und Radaufhängung', 'Bremsen', 'Aufbau', 'Anhängevorrichtung', 'Umweltverträglichkeit',
  'Sonstiges', 'IVI-Datensatz', 'Weitere Felder ohne CoC-Nummer'];
const GRENZEN = [[1, 'Fahrzeug und Hersteller'], [4, 'Allgemeine Baumerkmale'], [13, 'Hauptabmessungen'], [20, 'Massen'],
  [29, 'Antriebsmaschine'], [30, 'Höchstgeschwindigkeit'], [36, 'Achsen und Radaufhängung'], [38, 'Bremsen'], [44, 'Aufbau'],
  [46, 'Anhängevorrichtung'], [50, 'Umweltverträglichkeit'], [Infinity, 'Sonstiges']];
const abschnittVon = (nr) => GRENZEN.find(([bis]) => Number(nr.split('.')[0]) < bis)[1];

// Liefert [{ titel, zeilen: [{ nr, name, werte: [], tags: '' }] }] in Papier-Reihenfolge.
function cocAnsicht(doc) {
  const q = leser(doc);
  const gruppen = new Map(ABSCHNITTE.map((t) => [t, []]));
  for (const [nr, name, lies, abschnitt] of FELDER) {
    const vorher = q.benutzt.size;
    const roh = lies(q);
    const werte = (Array.isArray(roh) ? roh : [roh]).filter((w) => w && w.trim());
    if (!werte.length) continue;
    const tags = [...q.benutzt].slice(vorher).map((e) => e.localName).join(' ');
    gruppen.get(abschnitt ?? abschnittVon(nr)).push({ nr: nr ?? '', name, werte, tags });
  }
  for (const zeilen of gruppen.values()) zeilen.sort((a, b) => (a.nr && b.nr ? vergleicheNr(a.nr, b.nr) : 0));

  // Alles, was keiner CoC-Nummer zugeordnet ist (ohne die XML-Signatur)
  const weitere = gruppen.get('Weitere Felder ohne CoC-Nummer');
  const signatur = [...doc.getElementsByTagNameNS('*', 'Signature')];
  for (const el of doc.documentElement.getElementsByTagName('*')) {
    if (el.children.length || q.benutzt.has(el) || signatur.some((s) => s.contains(el))) continue;
    const wert = el.textContent.trim();
    if (wert) weitere.push({ nr: '', name: el.localName, werte: [wert], tags: el.localName, roh: true });
  }
  return [...gruppen].filter(([, z]) => z.length).map(([titel, zeilen]) => ({ titel, zeilen }));
}

return { dekodiere, zahl, kopierText, massAElement, vergleicheNr, cocAnsicht };
})();

M['skizze.js'] = (() => {
// Seitenansicht des Fahrzeugs als SVG: schematisch, aber maßstäblich nach den CoC-Maßen.
// Pkw-Umriss für Klasse M1, Transporter für N1, leichter Lkw (kleineres Fahrerhaus) für N2, sonst Lkw
// (Fahrerhaus + Rahmen; bei unvollständigen Fahrzeugen Aufbau gestrichelt).
// Grenze: keine eigenen Umrisse für Anhänger, Busse, Krafträder oder Pick-ups (N1-Pick-up erscheint als Transporter) – bei Bedarf ergänzen.
const { massAElement } = M['coc.js'];

const zahlVon = (s) => { const v = parseFloat(s); return Number.isFinite(v) ? v : null; };

function skizzeDaten(doc) {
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
function geometrie({ pkw, transporter, laenge, radstand, ueberhangHinten, achsen }) {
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

function skizzeSvg(d) {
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

return { skizzeDaten, geometrie, skizzeSvg };
})();

M['version.js'] = (() => {
// Versionsstand – nur hier ändern. Steht in der Fußzeile und im Kopf von site/viewer.js.
// Bei jeder Änderung: VERSION hochzählen (1.0.1 Fehler behoben, 1.1.0 neue Funktion), STAND setzen, CHANGELOG.md ergänzen, neu bauen.
const VERSION = '1.5.0';
const STAND = '16.12.2026';

return { VERSION, STAND };
})();

M['speicher.js'] = (() => {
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

const gemerkt = (name) => zugriff('readonly', (s) => s.get(name));
const merken = (name, wert) => zugriff('readwrite', (s) => s.put(wert, name));
const vergessen = (name) => zugriff('readwrite', (s) => s.delete(name));

return { gemerkt, merken, vergessen };
})();

M['anzeige.js'] = (() => {
// Anzeige der IVI-XML: Datei öffnen, CoC-Ansicht, Skizze, Struktur, Roh-XML, Filter, Kopieren, Downloads.
// Wird von start.js genutzt; bauen.mjs packt alle Module zu site/viewer.js.
const { entpacke } = M['zip.js'];
const { cocAnsicht, dekodiere, kopierText, zahl } = M['coc.js'];
const { geometrie, skizzeDaten, skizzeSvg } = M['skizze.js'];
const { gemerkt, merken, vergessen } = M['speicher.js'];
const { STAND, VERSION } = M['version.js'];

const $ = (id) => document.getElementById(id);
$('version').textContent = `Version ${VERSION} · Stand ${STAND}`;
// Ab dieser Zahl von Einzelwerten wird ein Abschnitt in eigene Karten aufgeteilt.
const KARTE_MAX = 30;

let dateien = [];
let zipDatei = null;
let fin = '';

// ---------------- Status ----------------
function zeigeStatus(art, text) {
  const s = $('status');
  s.className = `status ${art}`;
  s.textContent = text;
  s.hidden = false;
}

// ---------------- Datei öffnen ----------------
const nurXml = (liste) => {
  const xml = liste.filter((d) => /\.xml$/i.test(d.name));
  return xml.length ? xml : liste;
};

// wieder: beim Start die zuletzt geöffnete Datei – nicht erneut merken, nicht hinscrollen
async function dateiOeffnen(datei, wieder = false) {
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
function zeige(liste, info = {}, zip = null) {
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

return { zeigeStatus, nurXml, dateiOeffnen, zeige };
})();

M['ordner.js'] = (() => {
// Erkennt einen neuen Download im freigegebenen Ordner (File System Access API, nur Chrome/Edge).
// ordner: FileSystemDirectoryHandle (oder etwas mit entries(), z. B. im Test).
const PASST = /\.(zip|xml)$/i;

// Namen der XML/ZIP-Dateien, die schon vor der Abfrage im Ordner lagen
async function namen(ordner) {
  const liste = new Set();
  for await (const [name, h] of ordner.entries()) if (h.kind === 'file' && PASST.test(name)) liste.add(name);
  return liste;
}

// Neue Datei = Name war beim Start nicht da und die Größe ist seit dem letzten Blick gleich geblieben.
// Chrome legt Downloads erst unter „….crdownload“ an und benennt sie am Ende um – das Größen-Paar ist nur die Sicherheit.
async function neueDatei(ordner, bekannt, groessen) {
  for await (const [name, h] of ordner.entries()) {
    if (h.kind !== 'file' || !PASST.test(name) || bekannt.has(name)) continue;
    const datei = await h.getFile();
    if (datei.size > 0 && groessen.get(name) === datei.size) return datei;
    groessen.set(name, datei.size);
  }
  return null;
}

return { namen, neueDatei };
})();

M['vorlagen.js'] = (() => {
// Leere Skizzen-Vorlagen für die Fahrzeugaufnahme: Seitenansicht mit Bezugsmaßen ab Fahrzeugfront und Feldern zum
// Eintragen (z. B. in OneNote). Schematisch mit typischen Proportionen, nicht nach einem bestimmten Fahrzeug.
// Nur SVG-Attribute, keine style-Attribute – die Sicherheitsrichtlinie der Seite erlaubt keine Inline-Styles.

// Alle Lagen in mm ab dem vordersten Punkt (bei Anhängern mit Deichsel: Zugöse).
// achsen, aufbau (Aufbaubeginn), kz (Königszapfen), tank [Anfang, Ende] (gezeichnet; gemessen wird Tank Mitte),
// kupplung (Mitte Kupplung hinter dem Heck, für Maß A),
// oben: Höhe bis Oberkante; Anhänger: oese (Höhe Zugöse), kasten [Unterkante, Oberkante], r (Radradius)
const VORLAGEN = [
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
function masse(v) {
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
const BILD = {
  linie: MITTEL, mass: MITTEL, feld: MITTEL, hilfs: 'rgba(118,118,118,0.6)', boden: MITTEL, text: MITTEL, titel: MITTEL,
  koerper: 'rgba(118,118,118,0.14)', rahmen: 'rgba(118,118,118,0.28)', teil: 'rgba(118,118,118,0.4)', fenster: 'rgba(70,150,220,0.3)',
  tank: 'rgba(200,150,60,0.4)', rad: '#8a8a8a', radRand: MITTEL, felge: '#5f5f5f', // Räder deckend, damit nichts durchscheint
};
const DUNKEL = {
  linie: '#9aa6bf', mass: '#9aa6bf', feld: 'rgba(255,255,255,0.35)', hilfs: 'rgba(255,255,255,0.15)', boden: 'rgba(255,255,255,0.25)',
  text: '#9aa6bf', titel: '#e8edf7', koerper: 'rgba(255,255,255,0.06)', rahmen: 'rgba(255,255,255,0.1)', teil: 'rgba(255,255,255,0.16)',
  fenster: 'rgba(79,195,247,0.15)', tank: 'rgba(242,184,75,0.18)', rad: '#0a1222', radRand: '#9aa6bf', felge: 'rgba(255,255,255,0.18)',
};

function vorlageSvg(v, p = BILD) {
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

return { VORLAGEN, masse, BILD, DUNKEL, vorlageSvg };
})();

M['start.js'] = (() => {
// Abfrage: Der Browser darf die KBA-API nicht direkt fragen (kein CORS) und nicht in das KBA-Fenster schauen.
// Deshalb: KBA-Abfrage im eigenen Fenster öffnen (FIN wird dort eingegeben) und den Download-Ordner beobachten.
const { dateiOeffnen, zeigeStatus } = M['anzeige.js'];
const { namen, neueDatei } = M['ordner.js'];
const { gemerkt, merken } = M['speicher.js'];
const { DUNKEL, VORLAGEN, vorlageSvg } = M['vorlagen.js'];

const $ = (id) => document.getElementById(id);
const KBA = 'https://www.kba-online.de/ivicoc_prod/public-access/webapp/#/formular';
const WARTEZEIT = 15 * 60_000;

let ordner = null; // freigegebener Download-Ordner
let lauf = 0; // Nummer der laufenden Beobachtung; höher = alte bricht ab

// ---------------- Download-Ordner (gemerkt in IndexedDB, Zugriff muss der Browser je Sitzung bestätigen) ----------------
const KANN_ORDNER = 'showDirectoryPicker' in window;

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
    await merken('ordner', ordner);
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

gemerkt('ordner').then((h) => { ordner = h; ordnerBereit(); });

// Als App installierbar und offline startbar – nur online (die Offline-Datei hat kein Manifest, file:// kann keinen Service Worker)
if (document.querySelector('link[rel="manifest"]') && location.protocol !== 'file:') navigator.serviceWorker?.register('sw.js').catch(() => {});

return {  };
})();

})();
