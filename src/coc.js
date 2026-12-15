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
export const dekodiere = (tag, code) => (CODES[tag]?.[code] ? `${CODES[tag][code]} (${code})` : code);

export const zahl = (v) => (/^-?\d+\.\d+$/.test(v) ? String(Number(v)) : v);

// Beim Kopieren: „Achse 2: 13000 kg“ → „13000“. Alles ohne Zahl+Einheit bleibt, wie es angezeigt wird.
const ZAHL_MIT_EINHEIT = /^(?:[^:]{1,30}:\s*|bei\s+)?(-?\d+(?:\.\d+)?(?:\s*×\s*10\^\d+)?)\s*(?:mm|kg|kW|cm³|km\/h|km|Wh\/km|kPa|kN|N|N\/\(km\/h\)²?|dB\(A\)|mg\/kWh|ppm|g\/tkm|t|min⁻¹|#\/kWh)$/;
export const kopierText = (text) => text.match(ZAHL_MIT_EINHEIT)?.[1] ?? text;
// Maß A (96/53/EG): Fahrzeugfront bis Mitte Anhängevorrichtung, CoC-Feld 9 bei vollständigen Fahrzeugen.
// Grenze: Tag-Name an keiner XML gesehen → Suche nach „Front…Coupl…“; festnageln, sobald eine XML ihn enthält.
export const massAElement = (doc) => [...doc.getElementsByTagNameNS('*', '*')]
  .find((e) => !e.children.length && /Front/i.test(e.localName) && /Coupl/i.test(e.localName) && /^\d/.test(e.textContent.trim()));
const mit = (v, einheit) => (v ? `${zahl(v)} ${einheit}` : '');
const jaNein = (v) => ({ Y: 'Ja', N: 'Nein', true: 'Ja', false: 'Nein' }[v] ?? v);
const datum = (v) => v.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3.$2.$1');

// Feldnummern numerisch vergleichen: 4.1 < 5 < 16.2 < 18.3.1 < 45.1
export function vergleicheNr(a, b) {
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
export function cocAnsicht(doc) {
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
