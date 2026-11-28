// Prüft die Download-Erkennung. Start: node test/ordner.test.mjs
import assert from 'node:assert/strict';
import { namen, neueDatei } from '../src/ordner.js';

// Nachgebauter Ordner: name → Größe; Ordner wird zwischen den Blicken verändert
const inhalt = new Map([['alt.zip', 10], ['foto.jpg', 5], ['IviDatensätze.zip', 7]]);
const ordner = {
  async *entries() {
    for (const [name, size] of inhalt) yield [name, { kind: 'file', getFile: async () => ({ name, size }) }];
    yield ['Unterordner', { kind: 'directory' }];
  },
};

const bekannt = await namen(ordner);
assert.deepEqual([...bekannt].sort(), ['IviDatensätze.zip', 'alt.zip']);
const groessen = new Map();
assert.equal(await neueDatei(ordner, bekannt, groessen), null); // noch nichts Neues

inhalt.set('IviDatensätze (1).zip', 100); // Download erscheint
assert.equal(await neueDatei(ordner, bekannt, groessen), null); // erst beim zweiten Blick mit gleicher Größe
inhalt.set('IviDatensätze (1).zip', 200); // wächst noch
assert.equal(await neueDatei(ordner, bekannt, groessen), null);
const datei = await neueDatei(ordner, bekannt, groessen); // Größe stabil → fertig
assert.equal(datei.name, 'IviDatensätze (1).zip');

inhalt.set('leer.xml', 0);
assert.equal((await neueDatei(ordner, new Set([...bekannt, 'IviDatensätze (1).zip']), new Map([['leer.xml', 0]]))), null); // leere Datei zählt nicht
console.log('ordner.test: ok');
