// Prüft die Sortierung der CoC-Feldnummern. Start: node test/coc.test.mjs
import assert from 'node:assert/strict';
import { cocAnsicht, vergleicheNr, dekodiere, kopierText, zahl } from '../src/coc.js';

// Kopieren: Zahl ohne Einheit und ohne Beschriftung, alles andere unverändert
for (const [angezeigt, kopiert] of [
  ['8272 kg', '8272'], ['Achse 2: 13000 kg', '13000'], ['1–2: 4900 mm', '4900'], ['460 kW', '460'],
  ['bei 1600 min⁻¹', '1600'], ['Standgeräusch: 87 dB(A)', '87'], ['NH3: 0.49 ppm', '0.49'], ['CO: 17.43 mg/kWh', '17.43'],
  ['Partikelzahl: 2.34 × 10^11 #/kWh', '2.34 × 10^11'], ['D: 130 kN', '130'], ['99.53 g/tkm', '99.53'], ['7.42 t', '7.42'],
  ['15569 cm³', '15569'], ['90 km/h', '90'], ['850 kPa', '850'],
  ['ABCDEFGH123456789', 'ABCDEFGH123456789'], ['e1*2018/858*00039*10', 'e1*2018/858*00039*10'],
  ['Achse 1: 385/55 R 22,5 156/--- G ; 22.5x11.75', 'Achse 1: 385/55 R 22,5 156/--- G ; 22.5x11.75'],
  ['6; in Reihe (LI)', '6; in Reihe (LI)'], ['Nein', 'Nein'], ['2', '2'],
  ['Achsgruppe 1 (Achse 1+2): 19500 kg', '19500'], ['Achse 2 (DE): 11500 kg', '11500'], ['DE: 40000 kg', '40000'], ['International (96/53/EG): 40000 kg', '40000'], ['Achsgruppe 2 (96/53/EG): 19000 kg', '19000'], ['DE (e1)', 'DE (e1)'],
  // Pkw/WLTP
  ['Stromverbrauch kombiniert: 157 Wh/km', '157'], ['Elektrische Reichweite: 566 km', '566'], ['f0: 125.6 N', '125.6'],
  ['f1: 0.586 N/(km/h)', '0.586'], ['f2: 0.02869 N/(km/h)²', '0.02869'], ['2L, 2R, 1RE', '2L, 2R, 1RE'], ['IP-MEB31AZ_A0_2933-TMB', 'IP-MEB31AZ_A0_2933-TMB'],
]) assert.equal(kopierText(angezeigt), kopiert, angezeigt);

const gemischt = ['16.2', '0.10', '4.1', '45.1', '0.2.1', '1', '18.3.1', '5', '0.2', '49.7', '18.3', '0.11', '3.1', '18.4'];
assert.deepEqual([...gemischt].sort(vergleicheNr),
  ['0.2', '0.2.1', '0.10', '0.11', '1', '3.1', '4.1', '5', '16.2', '18.3', '18.3.1', '18.4', '45.1', '49.7']);
assert.equal(dekodiere('FuelCode', '20'), 'Diesel (20)');
assert.equal(dekodiere('FuelCode', '99'), '99');
assert.equal(zahl('460.00'), '460');
assert.equal(zahl('e1*2018/858*00039*10'), 'e1*2018/858*00039*10');

// Massen 17.x national + international. Node hat keinen DOMParser → Mini-Element mit dem, was cocAnsicht braucht: e(Tag, Text | Kinder)
const e = (localName, inhalt) => {
  const children = Array.isArray(inhalt) ? inhalt : [];
  const tief = children.flatMap((k) => [k, ...k.getElementsByTagName('*')]);
  return { localName, children, textContent: children.length ? '' : inhalt, contains: () => false, getElementsByTagName: () => tief,
    getElementsByTagNameNS: (_, tag) => tief.filter((k) => tag === '*' || k.localName === tag) };
};
const wurzel = e('InitialVehicleInformation', [
  e('MassIncompleteVehRunningOrder', '8900'), e('ActualMassIncomplVehicle', '8909'), e('MinMassVehCompleted', '7200'),
  e('AxleGroup', [e('AxleNumber', '1'), e('DistribMassIncompleteVehAxle', '5500'),
    e('MaxPermLadenMassAxleNatGroup', [e('MaxPermLadenMassAxleCountrCode', 'DE'), e('MaxPermLadenMassAxleNational', '8000')]),
    e('MaxPermLadenMassAxleIntGroup', [e('MaxPermLadenMassTrafficRegul', '96/53/EG'), e('MaxPermLadenMassAxleInt', '7900')])]),
  e('AxleGroupGroup', [e('AxleGroupNumber', '2'),
    e('MaxPermLadenMassAxleGrIntGroup', [e('MaxPermLadenMassGrTrafficRegul', '96/53/EG'), e('MaxPermLadenMassAxleGrInt', '19000')])]),
  e('InServiceMaxMassNatGroup', [e('MaxPermMassNatTraffCountryCode', 'DE'), e('MaxPermLadenMassNational', '26000')]),
  e('InServiceMaxMassIntGroup', [e('MaxPermMassIntTrafficRegul', '96/53/EG'), e('MaxPermLadenMassInternational', '25900'), e('MaxPermMassCombinationInt', '40000')]),
  e('TypeApprTranspDangerGoodsInd', 'Y'), e('TypeApprTranspDangerGoodsClass', 'FL'), e('TypeApprTranspDangerGoodsClass', 'AT'),
]);
const ansicht = cocAnsicht({ documentElement: wurzel, getElementsByTagNameNS: wurzel.getElementsByTagNameNS });
assert.deepEqual(ansicht.map((a) => a.titel), ['Massen', 'Sonstiges']); // nichts mehr unter „Weitere Felder ohne CoC-Nummer“
assert.deepEqual(ansicht[0].zeilen.map((z) => [z.nr, ...z.werte]), [
  ['14', '8900 kg'], ['14.1', 'Achse 1: 5500 kg'], ['', '8909 kg'], ['15', '7200 kg'],
  ['17', 'DE'], ['17.1', 'DE: 26000 kg', 'International (96/53/EG): 25900 kg'], ['17.2', 'Achse 1 (DE): 8000 kg', 'Achse 1 (96/53/EG): 7900 kg'],
  ['17.3', 'Achsgruppe 2 (96/53/EG): 19000 kg'], ['17.4', 'International (96/53/EG): 40000 kg'],
]);
assert.deepEqual(ansicht[1].zeilen.map((z) => [z.nr, ...z.werte]), [['50', 'Ja, FL, AT']]);
console.log('coc.test: ok');
