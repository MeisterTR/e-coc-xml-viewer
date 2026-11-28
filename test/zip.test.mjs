// Prüft den ZIP-Leser: eine gepackte und eine ungepackte Datei. Start: node test/zip.test.mjs
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { entpacke } from '../src/zip.js';

function baueZip(eintraege) {
  const lokal = [], verzeichnis = [];
  let versatz = 0;
  for (const { name, text, packen } of eintraege) {
    const n = Buffer.from(name), roh = Buffer.from(text), daten = packen ? deflateRawSync(roh) : roh;
    const kopf = Buffer.alloc(30);
    kopf.writeUInt32LE(0x04034b50, 0); kopf.writeUInt16LE(packen ? 8 : 0, 8);
    kopf.writeUInt32LE(daten.length, 18); kopf.writeUInt32LE(roh.length, 22); kopf.writeUInt16LE(n.length, 26);
    const zentral = Buffer.alloc(46);
    zentral.writeUInt32LE(0x02014b50, 0); zentral.writeUInt16LE(packen ? 8 : 0, 10);
    zentral.writeUInt32LE(daten.length, 20); zentral.writeUInt32LE(roh.length, 24);
    zentral.writeUInt16LE(n.length, 28); zentral.writeUInt32LE(versatz, 42);
    lokal.push(kopf, n, daten); verzeichnis.push(zentral, n);
    versatz += 30 + n.length + daten.length;
  }
  const vz = Buffer.concat(verzeichnis), ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(eintraege.length, 8); ende.writeUInt16LE(eintraege.length, 10);
  ende.writeUInt32LE(vz.length, 12); ende.writeUInt32LE(versatz, 16);
  const zip = Buffer.concat([...lokal, vz, ende]);
  return zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length);
}

const xml = '<?xml version="1.0"?><InitialVehicleInformation><Make>Mercedes-Benz</Make><Umlaut>Datensätze</Umlaut></InitialVehicleInformation>';
const dateien = await entpacke(baueZip([
  { name: 'ivi1x/ABCDEFGH123456789.xml', text: xml, packen: true },
  { name: 'liesmich.txt', text: 'ungepackt', packen: false },
]));
assert.equal(dateien.length, 2);
assert.equal(dateien[0].name, 'ivi1x/ABCDEFGH123456789.xml');
assert.equal(dateien[0].text, xml);
assert.equal(dateien[1].text, 'ungepackt');
await assert.rejects(entpacke(new ArrayBuffer(10)), /Keine gültige ZIP-Datei/);
console.log('zip.test: ok');
