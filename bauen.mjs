// Baut die Seite aus src/ nach site/: index.html, viewer.js (alle Module in einem klassischen Skript), style.css
// und die Offline-Datei e-coc-xml-viewer.html (alles in einer Datei, zum Herunterladen und Doppelklicken).
// site/ geht auf GitHub Pages und läuft auch per Doppelklick (file://), ohne Server –
// deshalb ein klassisches Skript statt ES-Module (Chrome lädt Module nicht von file://).
// Start nach jeder Änderung in src/:  node bauen.mjs
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const src = new URL('src/', import.meta.url);
const site = new URL('site/', import.meta.url);
const MODULE = ['zip.js', 'coc.js', 'skizze.js', 'version.js', 'speicher.js', 'anzeige.js', 'ordner.js', 'vorlagen.js', 'start.js']; // Abhängigkeiten zuerst
const KOPIEREN = ['index.html', 'style.css', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'icon-maskable.png']; // unverändert nach site/
const OFFLINE = 'e-coc-xml-viewer.html';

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
const lizenz = (await readFile(new URL('LICENSE', import.meta.url), 'utf8')).trim(); // MIT verlangt den Text in jeder Kopie
const viewer = `/*! e-CoC XML Viewer ${version} – erzeugt von bauen.mjs aus src/, nicht von Hand ändern.\n\n${lizenz}\n*/\n'use strict';\n(() => {\nconst M = {};\n${js}})();\n`;
const html = await readFile(new URL('index.html', src), 'utf8');
const css = await readFile(new URL('style.css', src), 'utf8');

await mkdir(site, { recursive: true });
await writeFile(new URL('viewer.js', site), viewer);
for (const datei of KOPIEREN) await copyFile(new URL(datei, src), new URL(datei, site));

// Installierbare App: alles, was Service Worker und Manifest nennen, muss in site/ liegen
const sw = await readFile(new URL('sw.js', src), 'utf8');
const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', src), 'utf8'));
const vorgemerkt = [...sw.match(/DATEIEN = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => (m[1] === './' ? 'index.html' : m[1]));
for (const datei of [...vorgemerkt, ...manifest.icons.map((i) => i.src)]) {
  if (!['viewer.js', ...KOPIEREN].includes(datei)) throw new Error(`App: ${datei} fehlt in site/`);
}

// ---- Offline-Datei: CSS und JS eingebettet, gleiche Sicherheitsrichtlinie über Prüfsummen der eingebetteten Teile ----
if (/<\/script|<!--/i.test(viewer) || /<\/style/i.test(css) || lizenz.includes('--')) throw new Error('nicht einbettbar: </script, <!--, </style oder -- im Inhalt');
const ersetze = (text, muster, neu, was) => {
  const ergebnis = text.replace(muster, () => neu);
  if (ergebnis === text) throw new Error(`Offline-Datei: ${was} nicht gefunden`);
  return ergebnis;
};
const sha = (inhalt) => `'sha256-${createHash('sha256').update(inhalt, 'utf8').digest('base64')}'`;
const stil = `\n${css}`, skript = `\n${viewer}`;
const csp = `default-src 'none'; script-src ${sha(skript)}; style-src ${sha(stil)}; img-src data:; base-uri 'none'; form-action 'none'`;
let offline = html;
offline = ersetze(offline, '<!doctype html>\n', `<!doctype html>\n<!--\ne-CoC XML Viewer ${version} – Offline-Datei, erzeugt von bauen.mjs\n\n${lizenz}\n-->\n`, 'doctype');
offline = ersetze(offline, /<meta http-equiv="Content-Security-Policy" content="[^"]*">/, `<meta http-equiv="Content-Security-Policy" content="${csp}">`, 'Sicherheitsrichtlinie');
offline = ersetze(offline, / *<link rel="manifest"[^>]*>\n *<link rel="apple-touch-icon"[^>]*>\n/, '', 'App-Manifest'); // Datei ist keine installierbare App
offline = ersetze(offline, '<link rel="stylesheet" href="style.css">', `<style>${stil}</style>`, 'style.css');
offline = ersetze(offline, / *<script src="viewer\.js" defer><\/script>\n/, '', 'viewer.js');
offline = ersetze(offline, '</body>', `<script>${skript}</script>\n</body>`, '</body>'); // am Ende, eingebettete Skripte kennen kein defer
offline = ersetze(offline, / · <a id="als-datei"[^>]*>[^<]*<\/a>/, '', 'Download-Link'); // in der Datei selbst sinnlos
if (/(src|href)="(?!data:|https:)/.test(offline)) throw new Error('Offline-Datei verweist noch auf eine andere Datei');
await writeFile(new URL(OFFLINE, site), offline);

console.log(`gebaut (Version ${version}): site/viewer.js, ${KOPIEREN.map((d) => `site/${d}`).join(', ')}, site/${OFFLINE}`);
