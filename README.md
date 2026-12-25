<p align="center">
  <img src="docs/banner.png" width="100%" alt="MeisterTR: Keine Probleme, sondern Lösungen.">
</p>

<p align="center">
  <a href="https://coc.i-rensen.de"><img src="src/icon-192.png" width="130" alt="Logo: Wortmarke e-CoC mit Maßlinie"></a>
</p>

<h1 align="center">e-CoC XML Viewer</h1>

<p align="center">
  <b>Die e-CoC-Daten vom Kraftfahrt-Bundesamt lesbar im Browser.</b><br>
  Sortiert wie auf dem Papier-CoC, mit Fahrzeugskizze, Massen und Anhängelasten. Ohne Server, ohne Anmeldung.
</p>

<p align="center">
  <a href="https://coc.i-rensen.de"><img src="https://img.shields.io/website?url=https%3A%2F%2Fcoc.i-rensen.de&label=coc.i-rensen.de&up_message=online&down_message=offline" alt="Webseite coc.i-rensen.de: Status"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2FMeisterTR%2Fe-coc-xml-viewer%2Fmain%2Fsrc%2Fversion.js&search=VERSION%20%3D%20%27%28%5B%5E%27%5D%2B%29%27&replace=%241&label=Version" alt="Aktuelle Version"></a>
  <a href="https://github.com/MeisterTR/e-coc-xml-viewer/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/MeisterTR/e-coc-xml-viewer/pages.yml?branch=main&label=Tests" alt="Tests"></a>
  <a href="#online-als-app-oder-als-datei"><img src="https://img.shields.io/badge/App-installierbar-4FC3F7" alt="Als App installierbar"></a>
  <a href="#datenschutz"><img src="https://img.shields.io/badge/Daten-bleiben_im_Browser-5FE0A8" alt="Daten bleiben im Browser"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-blue" alt="Lizenz: MIT"></a>
</p>

<p align="center">
  <a href="https://www.paypal.com/paypalme/MeisterTR"><img src="https://img.shields.io/badge/%E2%98%95_Buy_me_a_coffee-PayPal-FFB02E?style=for-the-badge" alt="Buy me a coffee über PayPal"></a>
</p>

<p align="center"><b><a href="https://coc.i-rensen.de">→ Viewer öffnen</a></b></p>

![Fahrzeug-Übersicht: Skizze eines Lkw-Fahrgestells mit Achslasten und Maßen, daneben Massen, Anhängelasten und Maße](docs/uebersicht-lkw.png)

## Inhalt

- [Was er kann](#was-er-kann)
- [In vier Schritten zum CoC](#in-vier-schritten-zum-coc)
- [Welche Fahrzeuge?](#welche-fahrzeuge)
- [Ansichten](#ansichten)
- [Skizzen-Vorlagen für die Fahrzeugaufnahme](#skizzen-vorlagen-für-die-fahrzeugaufnahme)
- [Online, als App oder als Datei](#online-als-app-oder-als-datei)
- [Datenschutz](#datenschutz)
- [Hinweis](#hinweis)
- [Kaffee ausgeben](#kaffee-ausgeben)
- [Lizenz](#lizenz)

Weitere Seiten: [Änderungen](CHANGELOG.md) und [Entwicklung](docs/Entwicklung.md) (Aufbau des Codes, Bauen, Tests).

## Was er kann

| | |
|---|---|
| **CoC-Ansicht** | alle Felder mit CoC-Nummer und deutscher Bezeichnung, in der Reihenfolge der Papier-Bescheinigung |
| **Skizze** | maßstäbliche Seitenansicht mit Achslasten, Achsabständen, Überhängen und Länge |
| **Nur echte Maße** | bemaßt wird nur, was im CoC steht oder sich daraus genau ergibt. Höchstmaße sind gestrichelt und mit „max.“ beschriftet, fehlende Maße nennt der Hinweis über der Skizze |
| **Massen** | technisch, national und international (zum Beispiel nach 96/53/EG), je Achse und Achsgruppe |
| **Klick kopiert** | ein Klick auf einen Wert kopiert ihn, Zahlen ohne Einheit |
| **Struktur und XML** | die ganze Datei als Baum oder als Text, mit Filter |
| **Speichern** | als XML oder ZIP, der Dateiname ist die FIN |
| **Letztes Fahrzeug** | ist nach dem Schließen beim nächsten Start wieder da, nur lokal in deinem Browser |
| **Skizzen-Vorlagen** | 14 leere Seitenansichten zum Ausfüllen, ein Tipp kopiert sie als Bild |

## In vier Schritten zum CoC

1. **[coc.i-rensen.de](https://coc.i-rensen.de) öffnen**, am besten in Chrome oder Edge.
2. **Download-Ordner verbinden:** einmal den Ordner wählen, in den dein Browser lädt, meist „Downloads“.
3. **KBA-Abfrage öffnen:** Die Seite des KBA geht in einem eigenen Fenster auf. Dort FIN eingeben, Sicherheitsprüfung machen und „IviDatensätze.zip“ herunterladen.
4. **Fertig.** Die Datei öffnet sich im Viewer von selbst.

Ohne verbundenen Ordner, oder in Firefox und Safari: die Datei einfach irgendwo ins Fenster ziehen.

![Startseite mit den Knöpfen „Download-Ordner verbinden“ und „KBA-Abfrage öffnen“](docs/start.png)

**Ohne Abfrage ausprobieren:** In [`beispiele/`](beispiele/) liegen zwei erfundene Fahrzeuge zum Hineinziehen, ein Lkw-Fahrgestell und ein Transporter.

## Welche Fahrzeuge?

| Klasse | Skizze | Stand |
|---|---|---|
| **N3** Lkw | Lkw, auch als Fahrgestell | an echten KBA-Dateien geprüft (IVI 1.9, 1.10 und 1.11) |
| **M1** Pkw | Pkw | an einer echten KBA-Datei geprüft (IVI 1.9) |
| **N1** Transporter | Transporter | nur an erfundenen Beispielen geprüft |
| **N2** leichter Lkw | kleinerer Lkw | nur an erfundenen Beispielen geprüft |
| **M2, M3, O** Busse, Anhänger | keine eigene, erscheint als Lkw | nicht geprüft |

Felder, die der Viewer nicht kennt, gehen nicht verloren. Sie stehen ganz unten unter „Weitere Felder ohne CoC-Nummer“. Fehlt etwas oder steht es falsch, hilft ein [Issue](https://github.com/MeisterTR/e-coc-xml-viewer/issues). Bitte dort **keine echte FIN und keine echte XML** hochladen.

## Ansichten

**CoC**, wie die Papier-Bescheinigung nach Abschnitten und Nummern:

![CoC-Ansicht mit nummerierten Feldern in zwei Spalten](docs/coc-ansicht.png)

**Skizze**, hier ein Transporter:

![Skizze eines Kastenwagens mit Radstand, Überhängen, Länge und Höhe](docs/transporter.png)

## Skizzen-Vorlagen für die Fahrzeugaufnahme

Das Lkw-Symbol oben rechts oder direkt [coc.i-rensen.de/#vorlagen](https://coc.i-rensen.de/#vorlagen) öffnet leere Seitenansichten: Pkw, Transporter, Lkw, Sattelzugmaschinen und Anhänger.

![Auswahl der 14 Skizzen-Vorlagen](docs/vorlagen.png)

- **Antippen kopiert die Vorlage als Bild.** In OneNote mit Strg+V einfügen und die Maße eintragen. Der Hintergrund ist durchsichtig, lesbar auf hell und dunkel.
- **Alle Maße zählen ab der Fahrzeugfront**, bei Anhängern mit Deichsel ab der Zugöse: Achsen, Aufbaubeginn, Tank, Königszapfen, Länge und Maß A. Dazu kommen Felder für Höhe, Breite und Tankinhalt.
- Kann der Browser keine Bilder kopieren, speichert er die Vorlage als PNG.

## Online, als App oder als Datei

| | So geht es | Gut zu wissen |
|---|---|---|
| **Online** | [coc.i-rensen.de](https://coc.i-rensen.de) | immer aktuell |
| **App** | Chrome und Edge: Installieren-Symbol rechts in der Adressleiste. Android: Menü → „Zum Startbildschirm hinzufügen“. iPhone: Teilen → „Zum Home-Bildschirm“ | eigenes Fenster, startet auch ohne Netz, aktualisiert sich von selbst |
| **Datei** | [`e-coc-xml-viewer.html`](https://coc.i-rensen.de/e-coc-xml-viewer.html) herunterladen und doppelklicken | alles in einer Datei, läuft ohne Internet, aktualisiert sich nicht von selbst |

Für die KBA-Abfrage selbst braucht es immer Internet.

## Datenschutz

```mermaid
flowchart LR
    KBA["KBA-Abfrage (eigenes Fenster)"] -->|"du lädst das ZIP herunter"| ORDNER["Download-Ordner"]
    subgraph PC["dein Rechner"]
        ORDNER -->|"nur lesen"| VIEWER["Viewer im Browser"]
        VIEWER <-->|"letztes Fahrzeug"| SPEICHER["Browser-Speicher"]
    end
```

- **Der Viewer sendet nichts.** Eine Sicherheitsrichtlinie in der Seite verbietet dem Browser jede Verbindung nach außen. FIN und XML bleiben auf deinem Rechner.
- **Das letzte Fahrzeug bleibt im Browser gespeichert, mit FIN.** Es ist immer nur eins. „Fahrzeug entfernen“ löscht es dort.
- **Auf den Download-Ordner** greift der Viewer nur nach deiner Freigabe zu, und nur lesend.
- **Für den Start ohne Netz** legt der Browser die Dateien der Seite ab, keine Fahrzeugdaten.
- **Die Seite liegt auf GitHub Pages.** Beim Aufruf verarbeitet GitHub Verbindungsdaten wie die IP-Adresse ([Datenschutzerklärung von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement)).

> [!IMPORTANT]
> An gemeinsam genutzten Rechnern nach der Arbeit „Fahrzeug entfernen“ drücken. Sonst sieht der Nächste das letzte Fahrzeug.

## Hinweis

> [!NOTE]
> **Kein Angebot des Kraftfahrt-Bundesamts und keine amtliche Darstellung. Alle Angaben ohne Gewähr.**
> - Maßgeblich ist allein die vom Hersteller signierte XML-Datei. Die Signatur prüft der Viewer nicht.
> - Die CoC-Nummern folgen dem Muster der VO (EU) 2020/683, Anhang VIII. Einige Felder sind aus Beispieldaten abgeleitet.
> - Die Skizze ist schematisch und ersetzt keine Messung.

Die Daten kommen aus der [öffentlichen CoC-Abfrage des Kraftfahrt-Bundesamts](https://www.kba-online.de/ivicoc_prod/public-access/webapp/#/formular).

## Kaffee ausgeben

Der Viewer ist kostenlos und bleibt es. Wenn er dir Arbeit abnimmt, freue ich mich über einen Kaffee:

[![Buy me a coffee über PayPal](https://img.shields.io/badge/%E2%98%95_Buy_me_a_coffee-PayPal-FFB02E?style=for-the-badge)](https://www.paypal.com/paypalme/MeisterTR)

## Lizenz

MIT, © 2026 Tobias Rensen, siehe [LICENSE](LICENSE).

<sub>Alle Bilder zeigen erfundene Fahrzeuge.</sub>
