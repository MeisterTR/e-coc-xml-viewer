# Änderungen

Versionsstand steht in `src/version.js` (Fußzeile). Neueste oben.

## 1.5.0 – 16.12.2026

- **Letztes Fahrzeug bleibt da:** Die zuletzt geöffnete Datei wird im Browser gemerkt und beim nächsten Start wieder geladen (Online-Seite, App und Offline-Datei jeweils für sich). Gemerkt wird immer nur eine, eine neue ersetzt sie; unlesbare Dateien ersetzen sie nicht.
- Neuer Knopf **„Fahrzeug entfernen“** löscht sie aus Anzeige und Browser-Speicher. Es wird weiterhin nichts gesendet.

## 1.4.4 – 15.12.2026

- **Internationale Massen** (z. B. nach 96/53/EG) stehen jetzt bei 17.1–17.4, jeweils nach den nationalen Werten, auch in der Werteliste unter der Skizze.
- „Tatsächliche Masse des unvollständigen Fahrzeugs“ steht bei den Massen, ohne Nummer (im CoC-Muster der VO (EU) 2020/683 gibt es keine).
- Gefahrgut-Genehmigung nach UN-Regelung Nr. 105 als **Feld 50** unter „Sonstiges“.

## 1.4.3 – 15.12.2026

- Skizze erscheint jetzt auch, wenn im CoC **weder Länge (5) noch Höchstlänge (5.1)** steht (z. B. Fahrgestelle): bemaßt werden Achsabstände bzw. Radstand und Überhang hinten; Länge und Überhang vorne bleiben ohne Maß, der Hinweis über der Skizze nennt sie.
- Achsmerkmale (gelenkt, Antrieb, Zwilling, Lift) stehen in einer eigenen Zeile und stoßen bei Tandemachsen nicht mehr zusammen.

## 1.4.2 – 30.11.2026

- Skizze bemaßt **nur noch Werte aus dem CoC** (plus Überhang vorne, exakt aus Länge − Radstand − Überhang hinten), keine „≈“-Schätzungen mehr:
  - Fehlen die Achsabstände (4.1), steht nur der Radstand als „Radstand Achse 1–n“; mittlere Achsen sind gestrichelt und ohne Maß gezeichnet (Lage schematisch, hinten als Tandem statt mittig).
  - Fehlt der Überhang hinten, entfallen beide Überhang-Maße (auch in der Werteliste).
  - Hinweis über der Skizze: „ohne Maß, nicht im CoC: …“.

## 1.4.1 – 28.11.2026

- Neues Logo **Wortmarke „e-CoC“ mit Maßlinie** für App-Icons, Favicon und Seitenkopf, aus Strichen gezeichnet statt aus Schrift (sieht überall gleich aus).

## 1.4.0 – 28.11.2026

- Neu: **als App installierbar** (Chrome/Edge: Installieren-Symbol in der Adressleiste, Android: „Zum Startbildschirm hinzufügen“). Läuft im eigenen Fenster, mit Verknüpfung „Skizzen-Vorlagen“ (Rechtsklick aufs App-Symbol).
- Die installierte App startet auch ohne Netz (Service Worker, erst Netz, dann Zwischenspeicher – Updates kommen also sofort an). Ohne Netz gehen gespeicherte Dateien öffnen und die Skizzen-Vorlagen, die KBA-Abfrage braucht weiter Internet.
- `bauen.mjs` prüft, dass alles, was Manifest und Service Worker nennen, in `site/` liegt.

## 1.3.0 – 28.11.2026

- Neu: **Skizzen-Vorlagen** für die Fahrzeugaufnahme im Popup (Lkw-Symbol oben rechts oder `#vorlagen`): leere Seitenansichten mit Feldern zum Eintragen – Pkw, Transporter N1, Lkw 2/3/4-Achser, Sattelzugmaschine 2/3-Achser, Anhänger 750 kg, Anhänger 3500 kg 2-Achser, Deichselanhänger 2/3-Achser, Zentralachsanhänger 2-Achser, Sattelanhänger 2/3-Achser.
  - Alle Maße ab Fahrzeugfront (bei Anhängern mit Deichsel ab Zugöse): Achsen, Aufbaubeginn, Tank Mitte, Königszapfen, Länge, Maß A; dazu Höhe, Breite und Tankinhalt.
  - Antippen kopiert die Vorlage als Bild mit transparentem Hintergrund, lesbar auf hellem und dunklem Untergrund (z. B. OneNote hell/dunkel); ohne Bild-Zwischenablage wird sie als PNG gespeichert.
- Neu: **Offline-Datei** `e-coc-xml-viewer.html` – alles in einer Datei zum Herunterladen (Link „Offline-Datei“ in der Fußzeile), wird bei jeder Änderung mitgebaut; gleiche Sicherheitsrichtlinie wie online (eingebettetes Skript/CSS über SHA-256-Prüfsummen erlaubt).

## 1.2.0 – 28.11.2026

- Vorbereitung für die Veröffentlichung auf GitHub Pages (https://coc.i-rensen.de): Action zum Testen, Bauen und Veröffentlichen
- Online-Version mit strenger Sicherheitsrichtlinie: nur eigene Dateien, keine Netzwerkaufrufe
- Fußzeile mit Link zum Quellcode
- Fiktive Beispieldateien zum Ausprobieren, README mit Bildern für Nutzer
- Projekt nur noch als statische Seite: Quellen in `src/`, gebaute Seite in `site/`, Bauskript `bauen.mjs`; die lokale Proxy-Variante und die Einzeldatei gehören nicht mehr zum Projekt

## 1.1.0 – 26.11.2026

- Skizze: N1 mit Transporter-Fahrerhaus (Kastenwagen in einem Stück, höher als 3 m mit Koffer, unvollständig als Fahrgestell), N2 mit kleinerem Lkw-Fahrerhaus, kleinerem Rahmen und kleineren Rädern; Hinweis nennt Transporter / leichter Lkw

## 1.0.0 – 26.11.2026

Erster fester Stand.

- Abruf der IVI-XML per FIN über die öffentliche KBA-Abfrage (Version mit lokalem Proxy) oder über das KBA-Fenster mit Beobachtung des Download-Ordners (Version ohne Proxy, Einzeldatei)
- CoC-Ansicht nach Feldnummern wie der Papier-CoC (Lkw N3, Pkw M1), Struktur- und XML-Ansicht, Filter
- Klick auf einen Wert kopiert ihn, bei Zahlen ohne Einheit
- Fahrzeugskizze (Pkw/Lkw) mit Maßen, Achslasten, Anhängelasten, Maß A; Höchstmaße gestrichelt mit „max.“
- XML/ZIP speichern, Dateiname = FIN
- Datei öffnen per Klick oder Ziehen ins ganze Fenster
- Fußzeile: © und MIT-Lizenz, Versionsstand
