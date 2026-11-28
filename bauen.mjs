// Baut die Seite aus src/ nach site/: index.html, viewer.js (alle Module in einem klassischen Skript), style.css.
// site/ geht auf GitHub Pages und läuft auch per Doppelklick (file://), ohne Server –
// deshalb ein klassisches Skript statt ES-Module (Chrome lädt Module nicht von file://).
// Start nach jeder Änderung in src/:  node bauen.mjs
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const src = new URL('src/', import.meta.url);
const site = new URL('site/', import.meta.url);
const MODULE = ['zip.js', 'coc.js', 'skizze.js', 'version.js', 'anzeige.js', 'ordner.js', 'start.js']; // Abhängigkeiten zuerst

let js = '';
for (const name of MODULE) {
  const exporte = [];
  // Ersetzungen als Funktion: Im Code stehen „$1“ usw., die replace() sonst als Platzhalter liest.
  const code = (await readFile(new URL(name, src), 'utf8'))
    .replace(/^import \{([^}]+)\} from '[^']*\/([\w-]+\.js)';$/gm, (_, namen, datei) => `const {${namen}} = M['${datei}'];`)
    .replace(/^export (async function|function|const|let) (\w+)/gm, (_, art, n) => { exporte.push(n); return `${art} ${n}`; });
  if (/^\s*(import|export)\b/m.test(code)) throw new Error(`${name}: import/export nicht umgesetzt`);
  js += `M['${name}'] = (() => {\n${code}\nreturn { ${exporte.join(', ')} };\n})();\n\n`;
}

const version = (await readFile(new URL('version.js', src), 'utf8')).match(/VERSION = '([^']+)'/)[1];
const lizenz = await readFile(new URL('LICENSE', import.meta.url), 'utf8'); // MIT verlangt den Text in jeder Kopie
await mkdir(site, { recursive: true });
await writeFile(new URL('viewer.js', site),
  `/*! e-CoC XML Viewer ${version} – erzeugt von bauen.mjs aus src/, nicht von Hand ändern.\n\n${lizenz.trim()}\n*/\n'use strict';\n(() => {\nconst M = {};\n${js}})();\n`);
await copyFile(new URL('index.html', src), new URL('index.html', site));
await copyFile(new URL('style.css', src), new URL('style.css', site));
console.log(`gebaut (Version ${version}): site/index.html, site/viewer.js, site/style.css`);
