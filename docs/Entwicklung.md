# Entwicklung

[← Zurück zur Startseite](../README.md)

Keine Abhängigkeiten. Zum Bauen und Testen reicht Node ab Version 20.

```sh
node bauen.mjs                                  # nach jeder Änderung in src/
for t in test/*.test.mjs; do node "$t"; done    # Tests
```

## Ordner

| Ordner | Inhalt |
|---|---|
| `src/` | Quellen, siehe unten |
| `site/` | gebaute Seite und Offline-Datei `e-coc-xml-viewer.html`. Erzeugt `bauen.mjs`, nicht von Hand ändern |
| `beispiele/` | erfundene Beispiel-XMLs |
| `test/` | Tests |
| `docs/` | diese Seite und die Bilder der README |

## Module in `src/`

| Datei | Aufgabe |
|---|---|
| `index.html`, `style.css` | Seite und Aussehen |
| `start.js`, `ordner.js` | KBA-Fenster, Download-Ordner beobachten, Vorlagen kopieren |
| `anzeige.js` | Datei öffnen, alle Ansichten, Filter, Kopieren, Speichern |
| `coc.js` | Zuordnung der IVI-Felder zu den CoC-Nummern |
| `skizze.js` | Fahrzeugskizze |
| `vorlagen.js` | Skizzen-Vorlagen |
| `speicher.js` | Merken im Browser (IndexedDB): letztes Fahrzeug und Download-Ordner |
| `zip.js` | ZIP entpacken |
| `version.js` | Versionsstand, steht nur hier |
| `manifest.webmanifest`, `sw.js`, `icon-*.png` | installierbare App, Start ohne Netz |

## Gut zu wissen

- **Ein klassisches Skript statt ES-Module:** `bauen.mjs` packt alle Module in `viewer.js`. So läuft `site/index.html` auch per Doppelklick, denn Chrome lädt Module nicht von `file://`.
- **Kein Netzwerk:** Seite und Offline-Datei verbieten sich per Sicherheitsrichtlinie jede Verbindung (`default-src 'none'`). Die Offline-Datei erlaubt ihr eingebettetes Skript und CSS über SHA-256-Prüfsummen.
- **Neue Version:** `VERSION` und `STAND` in `src/version.js` ändern, [CHANGELOG](../CHANGELOG.md) ergänzen, neu bauen.
- **Veröffentlichung:** Die Action [`pages.yml`](../.github/workflows/pages.yml) testet und baut bei jedem Push auf `main` und stellt `site/` auf GitHub Pages.
- **Echte Fahrzeugdaten gehören nicht ins Repo**, auch nicht in Tests oder Bilder. Beispiele tragen eine FIN, die mit `BEISPIEL` beginnt.

## Warum kein direkter Abruf per FIN?

Die Schnittstelle des KBA erlaubt keine Aufrufe von fremden Seiten (kein CORS) und schützt sich mit einer Sicherheitsprüfung für Einzelabfragen durch Menschen. Deshalb läuft die Abfrage auf der Seite des KBA, und der Viewer liest nur die heruntergeladene Datei.
