# Änderungen

Versionsstand steht in `public/version.js` (Fußzeile aller Versionen). Neueste oben.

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
