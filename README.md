# e-CoC XML Viewer

Macht die e-CoC-Daten (IVI-XML) aus der öffentlichen Abfrage des Kraftfahrt-Bundesamts lesbar:
sortiert nach CoC-Nummern wie auf der Papier-Übereinstimmungsbescheinigung, mit maßstäblicher
Fahrzeugskizze, Massen, Achs- und Anhängelasten. Läuft komplett im Browser, ohne Server.

**Online:** https://coc.i-rensen.de

![Fahrzeug-Übersicht mit Skizze](docs/uebersicht-lkw.png)

## Was er kann

- **CoC-Ansicht** – alle Felder mit CoC-Nummer und deutscher Bezeichnung, aufsteigend sortiert wie auf dem Ausdruck (Lkw N2/N3, Transporter N1, Pkw M1)
- **Fahrzeugskizze** – Seitenansicht maßstäblich nach den CoC-Maßen, mit Achslasten, Radstand, Überhängen und Länge; reine Höchstmaße (z. B. bei Fahrgestellen) gestrichelt mit „max.“
- **Klick kopiert** – ein Klick auf einen Wert kopiert ihn, bei Zahlen ohne Einheit
- **Struktur- und XML-Ansicht** mit Filter
- **Speichern** als XML oder ZIP, Dateiname = FIN
- **Letztes Fahrzeug bleibt da** – nach dem Schließen ist die zuletzt geöffnete Datei beim nächsten Start wieder geladen, bis du sie ersetzt oder „Fahrzeug entfernen“ drückst
- **Skizzen-Vorlagen** für die Fahrzeugaufnahme – leere Seitenansichten mit Maßketten, ein Tipp kopiert sie als Bild (z. B. für OneNote)

## So geht's

1. https://coc.i-rensen.de in **Chrome oder Edge** öffnen.
2. Einmal **„Download-Ordner verbinden“** und den Ordner wählen, in den der Browser lädt (meist „Downloads“).
3. **„KBA-Abfrage öffnen ↗“** – die KBA-Seite öffnet sich im eigenen Fenster. Dort FIN eingeben, Sicherheitsprüfung, Daten abfragen und „IviDatensätze.zip“ herunterladen.
4. Die Datei öffnet sich im Viewer von selbst.

Ohne verbundenen Ordner (oder in Firefox/Safari): die heruntergeladene Datei einfach irgendwo ins Fenster ziehen.

![Startseite](docs/start.png)

**Ausprobieren ohne Abfrage:** In [`beispiele/`](beispiele/) liegen zwei fiktive Fahrzeuge (Lkw-Fahrgestell, Transporter) zum Hineinziehen.

## Ansichten

**CoC** – wie die Papier-Bescheinigung, nach Abschnitten und Nummern:

![CoC-Ansicht](docs/coc-ansicht.png)

**Skizze** – je nach Fahrzeugklasse Pkw, Transporter (N1), leichter Lkw (N2) oder Lkw (N3):

![Skizze eines Transporters](docs/transporter.png)

## Skizzen-Vorlagen für die Fahrzeugaufnahme

Das Lkw-Symbol oben rechts (oder direkt https://coc.i-rensen.de/#vorlagen) öffnet leere Seitenansichten: Pkw, Transporter N1, Lkw mit 2, 3 und 4 Achsen, Sattelzugmaschine mit 2 und 3 Achsen, Anhänger 750 kg und 3500 kg (2 Achsen), Deichselanhänger mit 2 und 3 Achsen, Zentralachsanhänger und Sattelanhänger mit 2 und 3 Achsen.
Alle Maße werden **ab Fahrzeugfront** eingetragen (bei Anhängern mit Deichsel ab Zugöse): Achsen, Aufbaubeginn, Tank Mitte, Königszapfen, Länge und Maß A – dazu Höhe, Breite und Tankinhalt.
**Antippen kopiert die Vorlage als Bild** (transparenter Hintergrund, lesbar in hellem und dunklem OneNote) – in OneNote mit Strg+V einfügen und die Maße eintragen. Kann der Browser keine Bilder kopieren, wird die Vorlage als PNG gespeichert.

## Online, als App oder als Datei

- **Online:** https://coc.i-rensen.de
- **Als App:** In Chrome oder Edge auf das Installieren-Symbol rechts in der Adressleiste klicken (Android: Menü → „Zum Startbildschirm hinzufügen“, iPhone: Teilen → „Zum Home-Bildschirm“). Die App läuft im eigenen Fenster, startet auch ohne Netz und aktualisiert sich von selbst. Rechtsklick aufs App-Symbol → „Skizzen-Vorlagen“ öffnet direkt die Vorlagen.
- **Als Datei:** [`e-coc-xml-viewer.html`](https://coc.i-rensen.de/e-coc-xml-viewer.html) herunterladen (auf der Seite unten „Offline-Datei“, im Repo [`site/e-coc-xml-viewer.html`](site/e-coc-xml-viewer.html)) und per Doppelklick öffnen. Eine einzige Datei mit allem drin, kein Server und kein Internet nötig (außer für die KBA-Abfrage selbst). Sie wird bei jeder Änderung automatisch mitgebaut und ist immer auf dem Stand der Online-Version.

## Datenschutz

- Der Viewer läuft vollständig im Browser und **sendet nichts**. In der Online-Version ist das per Sicherheitsrichtlinie festgeschrieben (`connect-src 'none'`).
- FIN und XML bleiben auf deinem Rechner. Die KBA-Abfrage läuft direkt zwischen deinem Browser und dem KBA.
- Die **zuletzt geöffnete Datei (mit FIN)** bleibt im Speicher dieses Browsers, damit sie beim nächsten Start wieder da ist – immer nur eine. **„Fahrzeug entfernen“** löscht sie dort. An gemeinsam genutzten Rechnern nach der Arbeit bitte entfernen.
- Auf den Download-Ordner wird nur lesend und nur nach deiner Freigabe zugegriffen.
- Für den Start ohne Netz legt ein Service Worker die Seitendateien von coc.i-rensen.de im Browser ab – nur diese.
- Die Seite liegt auf GitHub Pages. Beim Abruf verarbeitet GitHub technisch bedingt Verbindungsdaten wie die IP-Adresse ([Datenschutzerklärung von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement)).

## Hinweis

- Kein Angebot des Kraftfahrt-Bundesamts und keine amtliche Darstellung. Maßgeblich ist allein die vom Hersteller signierte XML-Datei; die Signatur prüft der Viewer nicht.
- Die Zuordnung zu CoC-Nummern folgt dem Muster der VO (EU) 2020/683, Anhang VIII. Einige Felder sind aus Beispieldaten abgeleitet, die Skizze ist schematisch. Alle Angaben ohne Gewähr.
- Datenquelle: [öffentliche CoC-Abfrage des Kraftfahrt-Bundesamts](https://www.kba-online.de/ivicoc_prod/public-access/webapp/#/formular).

## Für Entwickler

Keine Abhängigkeiten, nur Node (≥ 20) zum Bauen und Testen.

| Ordner | Inhalt |
|---|---|
| `src/` | Quellen: Seite (`index.html`, `style.css`), Abfrage, Download-Ordner und Vorlagen-Knöpfe (`start.js`, `ordner.js`), Merken im Browser (`speicher.js`), Skizzen-Vorlagen (`vorlagen.js`), Anzeige (`anzeige.js`), CoC-Zuordnung (`coc.js`), Skizze (`skizze.js`), ZIP (`zip.js`), Version (`version.js`), App (`manifest.webmanifest`, `sw.js`, Icons) |
| `site/` | gebaute Seite (`index.html`, `viewer.js`, `style.css`, App-Dateien) und Offline-Datei `e-coc-xml-viewer.html` – wird von `bauen.mjs` erzeugt, nicht von Hand ändern |
| `beispiele/` | fiktive Beispiel-XMLs |
| `test/` | Tests |
| `docs/` | Bilder für dieses README |

```sh
node bauen.mjs                                  # nach jeder Änderung in src/
for t in test/*.test.mjs; do node "$t"; done    # Tests
```

`viewer.js` ist ein klassisches Skript (keine ES-Module), damit `site/index.html` auch per Doppelklick läuft.
Seite und Offline-Datei verbieten sich per Sicherheitsrichtlinie jeden Netzwerkaufruf (die Offline-Datei erlaubt ihr eingebettetes Skript und CSS über SHA-256-Prüfsummen).

**Version:** steht nur in `src/version.js` (Fußzeile, Kopf von `viewer.js`). Änderungen in [`CHANGELOG.md`](CHANGELOG.md).

**Veröffentlichung:** Die Action [`.github/workflows/pages.yml`](.github/workflows/pages.yml) testet und baut bei jedem Push auf `main` und stellt `site/` auf GitHub Pages.

**Warum kein direkter Abruf per FIN?** Die KBA-Schnittstelle erlaubt keine Aufrufe von fremden Seiten (kein CORS) und schützt sich mit einer Sicherheitsprüfung für menschliche Einzelabfragen. Deshalb läuft die Abfrage auf der KBA-Seite selbst, und der Viewer liest nur die heruntergeladene Datei.

## Lizenz

MIT – © 2026 Tobias Rensen, siehe [`LICENSE`](LICENSE).
