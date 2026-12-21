# Roadmap und Entwicklungsplan

Stand: 21.12.2026 (abends). Version 0.4.0 ist veröffentlicht, 0.5.0 ist in Vorbereitung (siehe [CHANGELOG.md](../CHANGELOG.md)). Die Artifact-Fassung ist abgelöst (M5, siehe [plan.md](plan.md)).

Seit dem 13.12. sind das Backlog A1 bis A6 und A15 erledigt; zusätzlich ist vieles entstanden, das nicht im Backlog stand (Abschnitt A0). **Als Nächstes dran: A7 (KI-Themenvorschläge)**, davor ein Release 0.5.0 (B3).

Die Roadmap ist nach **Zuständigkeit** gegliedert: Zuerst das priorisierte Backlog, das Claude ohne weitere Hilfe abarbeiten kann (Abschnitt A), dann was nur Merlin tun kann (Abschnitt B), dann die Zuordnung zu Versionen (Abschnitt C).

## Leitlinien

1. **Alle Fächer gleichberechtigt.** Kein Fach bekommt Sonderwege in der Oberfläche. Fachwissen steckt in Vorlagen (`src/core/fachvorlagen.js`), nicht im Code.
2. **Ohne Reibung starten.** Von der leeren App zur ersten Sequenz in unter fünf Minuten, ohne Werkstatt und ohne KI.
3. **KI ist Zugabe, nie Voraussetzung.** KI-Fehler dürfen nie Daten kosten.
4. **Daten sind heilig.** Jede Änderung am Datenformat bekommt Migration, Test und Eintrag in [datenformat.md](datenformat.md).
5. **Mac und Handy gleich gut.** Jede neue Ansicht wird bei 390 px Breite geprüft (ab A2 automatisch).

## So arbeitet Claude die Aufgaben ab

- Eine Aufgabe = ein oder mehrere Commits auf dem Entwicklungsbranch, jeweils mit `npm run check` grün (Lint, Unit-Tests, Artifact-Build, Rauchtest). Neue Logik bekommt Unit-Tests, neue Oberfläche einen Eintrag im Rauchtest.
- Nach jeder Aufgabe ein kurzer Bericht: was geändert, was geprüft, was **nicht** prüfbar war (z. B. Swift, echtes iPhone, echte KI-Anbieter).
- Pull Requests legt Claude nur auf Wunsch an. Releases veröffentlicht Merlin (B3).
- Was Claude nicht selbst prüfen kann, steht im Bericht und in Abschnitt B als Testauftrag.

---

# A. Backlog für Claude (priorisiert)

Reihenfolge = empfohlene Abarbeitung. Offen sind A7 bis A14. Aufwand: S = bis ca. 1 Stunde, M = einige Stunden, L = mehr als ein Tag. „Selbst prüfbar“ sagt, wie weit Claude ohne Merlin abnehmen kann.

| Prio (✅ = erledigt am 13.12.2026) | ID | Aufgabe | Aufwand | Selbst prüfbar | Warum an dieser Stelle |
| --- | --- | --- | --- | --- | --- |
| ✅ 1 | A1 | Lint-Warnungen beseitigen, Lint streng stellen | S | voll | Sauberer Ausgangspunkt, schnell |
| ✅ 2 | A2 | Handy-Prüfung in der CI | M | voll | Fängt Fehler wie die festgepinnte Leiste künftig automatisch |
| ✅ 3 | A3 | Ende-zu-Ende-Test „Neue Lehrkraft“ | S | voll | Schützt den Einstieg für alle Fächer gegen Rückschritte |
| ✅ 4 | A4 | Version 0.5.0 vorbereiten | S | voll | Bringt die Änderungen dieser Session zu den Nutzern |
| ✅ 5 | A5 | Apple-Hinweis und Modellempfehlung in den Einstellungen | S | voll | Billig, nimmt Frust bei Apple Intelligence |
| ✅ 6 | A6 | Ersteinrichtungs-Assistent | M | voll | Größter Hebel gegen Reibung für andere Fächer |
| 7 (**nächste**) | A7 | KI-Themenvorschläge | M | Logik voll, KI-Qualität nur mit Merlin | Der zweite große Hebel für andere Fächer; lässt sich auf „Mit KI erstellen“ (19.12.) aufbauen |
| 8 | A8 | Kursarten und Fachvorlagen bereinigen | S–M | Code voll, Inhalt nur mit Merlin | Entfernt letzte INF/WR-Prägung |
| 9 | A9 | Schemas für alle KI-Aufrufe | M | JS voll, Swift nur mit Merlin | Macht Apple-KI breit nutzbar |
| 10 | A10 | Themenpakete (Export und Import) | M | voll | Basis für Austausch in der Fachschaft |
| 11 | A11 | Sequenz als Vorlage weitergeben | M | voll | Baut auf A10 auf |
| 12 | A12 | Assistent „Neues Schuljahr“ | M | voll | Spart jedes Jahr Zeit, baut auf vorhandener Übernahme auf |
| 13 | A13 | Streaming und „Fortsetzen“-Knopf | L | Logik mit gefälschter KI, echte Anbieter nur mit Merlin | Wertvoll bei langsamen lokalen Modellen, aber aufwendig |
| ✅ – | A15 | Lehrplan einfügen (Weg A) | M | voll | Erledigt am 14.12.2026, Weg B (Schulbuch-Gliederung) offen |
| 14 | A14 | Bundesländer | L | Logik voll, Rechtsangaben nur mit Quellen | Erst nach Entscheidung B6 |

## A0 Zusätzlich erledigt seit dem 13.12.2026 (nicht im Backlog geplant)

Alles steht in der Änderungsliste für 0.5.0 und hat Unit- oder Rauchtests.

| Datum | Bereich | Inhalt |
| --- | --- | --- |
| 14.12. | Klasse anlegen | Aus A6 wurde ein vierstufiger Assistent „Klasse anlegen und planen“ mit Lehrplan-Hinweis, Leistungsnachweisen und Zusammenfassung; später kompakter für Laptops (15.12.) |
| 14.12. | Lehrpläne | Verwalten und Weitergeben in einem Bereich (Anzeigen, Bearbeiten, Löschen, Issue #46); Laden per Link in der Desktop-App; KI-Prompt für den Lehrplan überall, wo einer eingefügt werden kann |
| 14.12. | Schuljahre | Schuljahre lassen sich hinzufügen (Issue #29) – Teilgrundlage für A12 |
| 14.12. | Stundenplan | Eigene Ansicht neben Woche und Planung, Endzeiten, kompakt auf dem Handy; Rauchtest für das Stundenpopup |
| 14.12. | Kalender, Woche | Kalender neu aufgebaut (Kacheln, Legende, Terminliste mit Filter, Art „Sonstiges“); To-dos je Klasse |
| 15.12. | Planung | Neue Planungsansicht (Kennzahlen, Jahresverlauf, Stundenliste), Farbprofil und stabile Themenfarben |
| 15.12. | Oberfläche | Farben zentral im Theme, einheitliche Inhaltsbreite, Kennzahl-Karten, Reiterleiste, Seite Leistungsnachweise und Regeln mit Filter |
| 15.12. | Stunden verteilen | Stunden tragen zunächst nur den Lernbereich; Fenster „Stunden verteilen“, Stundenarten, Stift am Titel, Leistungsnachweise hinzufügen und verschieben, Doppelstunden teilen; keine automatischen KI-Titel mehr |
| 15.12. | App-Symbol | Drei Symbole (Pillen, Straße, Verlauf) wählbar, auch in der Desktop-App |
| 19.12. | Sequenz mit KI | Sequenz wird nicht mehr beim Anlegen erzeugt; Terminfrage für Leistungsnachweise; ein Knopf „Mit KI erstellen“ mit Popup (Prompt kopieren, Antwort einfügen, Vorschau), Zuordnung der Stunden über den Namen des Lernbereichs; Reiter „Operatoren“ in der Einrichtung |
| 21.12. | Erster Start | Willkommensfenster (Neu einrichten, Sicherung wiederherstellen, Link für Lehrplan-Datei); füllt die Lücke aus A6 („beim ersten Start“); Mockup `docs/mockups/willkommen-erster-start.html` |

**Folgen für das Backlog:** Das Muster „Prompt kopieren, Antwort einfügen“ ist die Grundlage für A7. Die Lehrplan-Abdeckung (A6) prüft nur noch verteilte Lernbereiche.

## A1 Lint-Warnungen beseitigen
- **Was:** Die 7 bestehenden `no-unused-vars`-Warnungen in `src/ui/planung.js`, `src/ui/woche.js`, `src/ui/unterrichtshilfen.js` u. a. entfernen. In `package.json` `lint` auf `eslint src --max-warnings 0` stellen.
- **Abnahme:** `npm run lint` ohne Ausgabe; `npm run check` grün; Verhalten unverändert (Tests und Rauchtest bleiben grün).

## A2 Handy-Prüfung in der CI
- **Was:** Rauchtest mit Viewport 390×844 (iPhone 13) für Woche, Kalender, Planung, Einrichtung (alle Unterbereiche), Dialoge „Klasse anlegen“ und „Themen hinzufügen“, mit Testdaten eines Nicht-WR/Inf-Fachs.
- **Prüft:** (a) kein seitliches Überlaufen (`scrollWidth <= innerWidth`); (b) kein festgepinntes Element höher als 30 % des Viewports; (c) Tabellen der Klasse `.stack` füllen ihren Container; (d) keine JavaScript-Fehler.
- **Dateien:** `tests/smoke.mjs` oder neu `tests/smoke-mobil.mjs`, `tests/run-smoke.mjs`, `tests/fixtures/testdaten.json`, `.github/workflows/ci.yml`.
- **Abnahme:** Test wird rot, wenn man die Regeln `.dndbar{position:static}` bzw. `.stack{display:block;width:100%}` testweise entfernt (einmal bewusst ausprobieren, dann zurücksetzen).

## A3 Ende-zu-Ende-Test „Neue Lehrkraft“
- **Was:** Leere App, Klasse „8a“ im Fach Deutsch mit Stundenplan und Themenliste anlegen (Regeln werden mit angelegt), Sequenz erzeugen, Woche zeigt die erste Stunde. Das Skript aus dieser Session wird zum festen Test.
- **Dateien:** `tests/smoke.mjs`.
- **Abnahme:** läuft in `npm run check` und in der CI.

## A4 Version 0.5.0 vorbereiten (erledigt 13.12.2026)
- **Was:** Änderungsliste in `CHANGELOG.md`. Die Versionsnummer wird beim Veröffentlichen vom Workflow „Desktop-App bauen“ gesetzt ([releases.md](releases.md)), eine manuelle Anhebung ist nicht nötig.
- **Abnahme:** `CHANGELOG.md` enthält alles seit 0.4.0; Veröffentlichen macht Merlin (B3).

## A5 Apple-Hinweis und Modellempfehlung
- **Was:** In Einstellungen › App und KI beim Anbieter „Apple Intelligence“ einen Hinweis: kleines Modell, für lange Themen Ollama oder Cloud-Anbieter nehmen, mit Verweis auf die Anleitung. In der Hilfe eine kleine Tabelle „Modell, Arbeitsspeicher, zu erwartende Qualität“ (zunächst mit den Angaben aus `ki-anleitungen.js`, später durch Testläufe B2 ergänzt).
- **Dateien:** `src/platform/ki-anbieter.js`, `src/platform/ki-anleitungen.js`, `src/hilfe.js`.
- **Abnahme:** Rauchtest findet den Hinweis bei gewähltem Apple-Anbieter (Anbieter-Auswahl wird dort schon geprüft).

## A6 Ersteinrichtungs-Assistent
- **Stand (erledigt 14.12.2026):** „Klasse anlegen“ und die Ersteinrichtung sind ein einziger vierstufiger Assistent „Klasse anlegen und planen“ (`src/ui/start.js`), der mit einer fertigen Sequenz endet.
- **Neu:** Beim ersten Start (keine Klassen) ein kurzer, überspringbarer Assistent: 1) Fach wählen oder eigenes anlegen, 2) Klasse mit Stundenplan, 3) Themen (Text, Datei, später KI aus A7), 4) Sequenz erzeugen. Über die Hilfe erneut startbar.
- **Dateien:** neu `src/ui/start.js`; Einbindung in `src/app.js`, `src/ui/planung.js` (Startseite); Texte `src/hilfe.js`.
- **Abnahme:** A3 deckt den Assistenten ab; Unit-Test für die Schrittlogik (welcher Schritt als Nächstes, wenn Daten fehlen); Handy-Prüfung A2 schließt ihn ein.

## A15 Lehrplan einfügen (Weg A, erledigt 14.12.2026)
- Parser `src/core/lehrplan.js` (Lernbereich, Stunden, Kompetenzen, Inhalte), Dialog „Lehrplan einfügen“ in Planung, Assistent und Einrichtung; gespeichert als Themen mit festen IDs (`lp-<Fach>-<Jgst>-<Kurs>-LB<n>`), daher gilt er für alle Klassen mit gleichem Fach, Jahrgangsstufe und Kursart und wird beim erneuten Einfügen aktualisiert.
- **Weitergeben (erledigt):** Gespeicherte Lehrpläne lassen sich auswählen und als `.sqlehrplan.json` (Datei/Teilen-Menü) oder Text exportieren; beim Einspielen werden fehlende Fächer und Kursarten angelegt.
- **B11 teilweise erledigt:** Der Parser wurde an einer echten Kopie (Informatik 10 NTG) geprüft und angepasst (Präfix „Inf10“, Stunden in der Folgezeile, Fußzeile, „Digital“); die Vorschau warnt, wenn Fach, Stufe oder Kursart im Text nicht zur Auswahl passen. Weitere Fächer (z. B. WR, Sprachen) stehen aus; Weg B (Schulbuch-Gliederung) folgt.

## A7 KI-Themenvorschläge
- **Stand 21.12.2026:** noch nicht begonnen (`kiThemen` existiert nicht). Vorher klären: Soll es den Weg „Prompt kopieren, Antwort einfügen“ (wie bei der Sequenz) oder den direkten KI-Aufruf geben?
- **Was:** Knopf „Themen vorschlagen“ im Dialog „Themen hinzufügen“ und im Assistenten. Eingabe: Fach, Jahrgangsstufe, Wochenstunden, optional Stichworte. Ausgabe: Themenliste mit Stundenansatz im Textfeld, vor dem Speichern bearbeitbar.
- **Pflicht:** Sichtbarer Hinweis „Vorschlag der KI, bitte mit dem LehrplanPLUS abgleichen“; keine erfundenen Kompetenzzitate, Themen bleiben `eigen: true`.
- **Technik:** `kiThemen(k)` in `src/ui/ki.js`; Antwortformat `{"themen":[{"titel","std","gruppe"}]}`; Prüfung: Stunden 1–40, Titel höchstens 90 Zeichen, Summe der Stunden wird gegen die verfügbaren Stunden der Klasse (`stunden()`) gespiegelt und bei Überschreitung gewarnt.
- **Abnahme:** Unit-Tests mit gefälschter KI (`tests/unit/ki.test.js`) für Parsen, Begrenzen und Warnung; Qualität der Vorschläge prüft Merlin (B2).

## A8 Kursarten und Fachvorlagen bereinigen
- **Was:** Standard-Kursarten auf „regulärer Unterricht, gA, eA“ verkleinern; „NTG“ und „spätbeginnend“ als hinzufügbare Vorschläge im Dialog „Kursart hinzufügen“. Bestehende Klassen behalten ihre Kursart (Migration: Kursarten, die von Klassen benutzt werden, bleiben in der Liste). Sinnvolle Standard-Akzentfarben je Fachgruppe. Hilfeabschnitt „So startest du mit deinem Fach“.
- **Dateien:** `src/core/zustand.js`, `src/core/fachvorlagen.js`, `src/ui/einrichtung.js`, `src/ui/ansichten.js`, `src/hilfe.js`.
- **Abnahme:** Unit-Test der Migration (Kursart in Benutzung bleibt erhalten); Rauchtest legt Klasse mit `NTG` über den Vorschlag an. Inhaltliche Richtigkeit der Regelnotizen prüft eine Lehrkraft (B4).

## A9 Schemas für alle KI-Aufrufe
- **Was:** Zu `stunden` die Schemas `punkte` (Lehrplan-Check), `phasen` (Verlaufsplan), `fragen` (Wiederholung) in `src-tauri/apple-ki/main.swift` ergänzen und in den Aufrufern mitgeben. Für OpenAI, Gemini und Mistral dieselben Formen als strukturierte Ausgabe nutzen, wo die Schnittstelle es erlaubt; sonst bleibt das tolerante Lesen.
- **Dateien:** `src-tauri/apple-ki/main.swift`, `src/platform/ki-openai.js`, `ki-gemini.js`, `src/ui/ki.js`, `src/ui/planung.js`, `src/ui/unterrichtshilfen.js`.
- **Abnahme:** JS-Teil per Unit-Tests mit gefälschten Antworten; Swift-Teil baut mit Rückfall (`OHNE_SCHEMA`) immer, ob das Schema aktiv ist, prüft Merlin (B1, B2).

## A10 Themenpakete
- **Stand 21.12.2026:** Lehrpläne (A15) lassen sich schon als `.sqlehrplan.json` weitergeben; A10 meint reine Themenlisten ohne Lehrplankopf und kann darauf aufsetzen oder entfallen.
- **Was:** Export einer Themenliste (Fach, Jgst., Kursart, Themen, Stunden, Inhalte) als `.sqthemen.json`; Import mit Vorschau („12 neu, 3 vorhanden“) und Zuordnung zu einer Klasse. Grundlage: `themenImport` in `src/ui/hilfe-tasten.js`.
- **Abnahme:** Roundtrip-Unit-Test (Export, Import ergibt gleiche Themen, IDs kollisionsfrei), Rauchtest für den Import.

## A11 Sequenz als Vorlage weitergeben
- **Was:** Export einer Sequenz ohne persönliche Daten (keine Termine, keine abgehakten Stunden, keine Notizen); Import legt sie als Plan für eine gewählte Klasse an. Nutzt die vorhandene Funktion „Sequenz übernehmen“.
- **Abnahme:** Unit-Test: Export enthält nachweislich keine Felder `gehalten`, `notiz`, Termine.

## A12 Assistent „Neues Schuljahr“
- **Stand 21.12.2026:** Schuljahre hinzufügen gibt es seit dem 14.12. (Issue #29).
- **Was:** Klassen übernehmen (vorhanden), Jgst. erhöhen, Themen und Regeln mitnehmen, Sequenzen als Vorlage aus dem Vorjahr vorschlagen, Rückmeldungen aus dem Vorjahr (`vorjahr`) sichtbar machen.
- **Dateien:** `src/ui/einrichtung.js` (`klassenKopieren`), `src/core/sequenz.js`.
- **Abnahme:** Unit-Tests für Übernahme und Jahrgangserhöhung (Klassennamen wie „8a“ → „9a“, Q-Phase beachten); Rauchtest.

## A13 Streaming und „Fortsetzen“-Knopf
- **Was:** Streaming für Anbieter, die es bieten (Anthropic, OpenAI, Ollama): fertige Stunden erscheinen sofort, Abbruch behält Teilergebnisse stundengenau. Dazu ein Knopf „Fortsetzen“ in der Fortschrittsleiste nach Abbruch oder Fehler.
- **Dateien:** `src/platform/ki-*.js` (neue Variante `jsonStrom`), `src/ui/ki.js`, `src/ui/planung.js`.
- **Abnahme:** Unit-Tests mit gefälschtem Datenstrom (Teilantworten, Abbruch mittendrin, defekte Stücke); echte Anbieter prüft Merlin (B2).

## A14 Bundesländer (erst nach Entscheidung B6)
| Schritt | Inhalt | Dateien |
| --- | --- | --- |
| 14.1 | Einstellung „Bundesland“ und „Schulart“ (Standard Bayern, Gymnasium), Migration: fehlend = Bayern | `src/core/zustand.js`, `src/ui/einstellungen.js` |
| 14.2 | Feiertage je Land, tabellengetrieben, Test je Land für zwei Jahre gegen amtliche Listen | `src/core/feiertage.js` |
| 14.3 | Ferien je Land über OpenHolidays; Bayern behält die amtliche Tabelle als Offline-Rückfall | `src/core/alltag.js`, `src/data/ferien-by.js` |
| 14.4 | Regelvorlagen je Land; ohne belegte Quelle nur leere Vorlage mit Hinweis, keine geratenen Paragraphen | `src/core/fachvorlagen.js` |
| 14.5 | Texte und KI-Prompts neutralisieren („bayerisches Gymnasium, LehrplanPLUS“ wird aus den Einstellungen gebaut) | `src/platform/ki-gemeinsam.js`, `src/ui/ki.js`, `src/ui/planung.js`, `src/ui/unterrichtshilfen.js`, `index.html` |

---

# B. Aufgaben, die nur Merlin erledigen kann

Reihenfolge nach Dringlichkeit. Claude kann hier nichts ersetzen, weil ein echter Mac, ein echtes Handy, Konten oder fachliches Urteil nötig sind.

| ID | Aufgabe | Blockiert | Abnahme |
| --- | --- | --- | --- |
| B1 | Mac-App lokal bauen (`npm run app:build`), im Build-Log auf „Schema-Ausgabe nicht übersetzbar“ achten; bei dem Hinweis Log an Claude. Der CI-Job `apple-ki` baut das Swift-Hilfsprogramm auf einem macOS-Runner und steht derselbe Hinweis im Log. Er läuft vorerst nur auf Knopfdruck (Actions › CI › Run workflow), weil die Mac-Runner lange brauchen | A9 (Swift-Teil) | Kein Hinweis, oder Log liegt vor |
| B2 | KI-Stichproben (auch für den neuen Weg „Mit KI erstellen“: Antwort eines Chatbots einfügen, wird jede Stunde dem richtigen Lernbereich zugeordnet?): Stundenthemen mit Apple Intelligence (ein Thema, mindestens 5 Stunden, drei Läufe) und mit je einem lokalen und einem Cloud-Modell; Ergebnisse knapp notieren (kein `bad_json`, Qualität, Dauer) | A5 (Tabelle), A7, A9, A13 (Qualität) | Notizen in `docs/ki-tests.md` oder als Nachricht |
| B3 | Neue Version veröffentlichen (Ablauf in [releases.md](releases.md)), Updater prüfen. **Jetzt fällig:** 0.5.0 ist inhaltlich groß (siehe A0) | Auslieferung von A1 bis A6, A15 und A0 | Release 0.5.0 mit .dmg und .msi, Updater bietet sie an |
| B4 | Regelvorlagen und Themenvorschläge mit einer Lehrkraft je Fachgruppe (Sprachen, MINT, Gesellschaft, Musisch/Sport/Religion) gegen GSO und Fachschaftsbeschlüsse prüfen; Korrekturen an Claude geben | A8 (Inhalt), A7 (Qualität) | Liste der Korrekturen |
| B5 | Einstieg mit zwei Kolleginnen oder Kollegen anderer Fächer testen, Zeit bis zur ersten Sequenz notieren (Ziel unter fünf Minuten) | Bewertung von A6 | Notizen zu Stolpersteinen |
| B6 | Entscheiden: Sollen Kolleginnen und Kollegen außerhalb Bayerns die App nutzen? | A14 | Ja oder Nein |
| B7 | Entscheiden: Apple-Entwicklerkonto für Notarisierung (kostet Geld; dann entfällt „Rechtsklick › Öffnen“) | Signatur in `desktop.yml` | Ja oder Nein |
| B8 | Pages-Quelle „GitHub Actions“ prüfen; Hinweis „zieht um“ im alten Artifact anbringen | Abschluss der Ablösung | Adresse öffnet auf dem Handy; Artifact verweist auf sie |
| B9 | Windows: .msi auf einem echten Windows-Rechner installieren, Updater prüfen | Windows-Support | Installation und Update laufen |
| B11 | Echten LehrplanPLUS-Text (ein Fach, ein bis zwei Lernbereiche, so wie er beim Kopieren herauskommt) einfügen und prüfen, ob alles richtig erkannt wird; sonst Text an Claude geben | Treffsicherheit (Informatik 10 NTG geprüft, weitere Fächer offen) des Parsers (A15) | Vorschau zeigt Lernbereiche, Stunden, Kompetenzen und Inhalte richtig |
| B10 | Auf dem iPhone prüfen: Fortschrittsbalken, Planung, Einrichtung (Handy-Layout); neu seit 14.12.: Woche, Stundenplan, „Stunden verteilen“, Popup „Mit KI erstellen“, Kalender | Bestätigung von A2 | Auffälligkeiten als Screenshot |

---

# C. Zuordnung zu Versionen

| Version | Inhalt | Voraussetzung |
| --- | --- | --- |
| 0.5.0 | A1 bis A6, A15 und A0 (Qualitätsnetz, Assistent, Lehrplan einfügen, Stunden verteilen, Stundenplan, App-Symbol, KI-Sequenz per Prompt) | B3 zum Veröffentlichen, B10 zur Abnahme |
| 0.6 | A7 und A8 (KI-Themenvorschläge, Vorlagen) | B4 und B5 für die Abnahme |
| 0.7 | A9, A13 (Schemas, Streaming) | B1 und B2 für die Abnahme |
| 0.8 | A10 bis A12 (Austausch in der Fachschaft, neues Schuljahr) | – |
| 1.0 | A14 (Bundesländer) | B6 = Ja |

## Laufende Themen (ohne feste Version)

| Thema | Aufgabe | Zuständig |
| --- | --- | --- |
| Barrierefreiheit | Tastaturbedienung der Planung, Kontraste im Dunkelmodus, Screenreader-Labels prüfen | Claude (Prüfung per Playwright und Kontrastrechnung), Merlin (Test mit VoiceOver) |
| Datensicherheit | Wiederherstellungstest (Sicherung erzeugen, Daten löschen, zurückholen) in `check` ausbauen; [datenformat.md](datenformat.md) pflegen | Claude |
| Handy-Abgleich | Auf dem iPhone läuft der Abgleich nur von Hand über die Datei in iCloud Drive; prüfen, ob ein Kurzbefehl die Reibung senkt | Merlin entscheidet, Claude liefert Anleitung |
| Dokumentation | README und Hilfe nach jeder Version aktualisieren | Claude |

## Risiken

| Risiko | Folge | Gegenmaßnahme |
| --- | --- | --- |
| Apple-Modell bleibt zu klein oder unzuverlässig | Stundenthemen mit Apple unzuverlässig | Schema (A9), Hinweis (A5), Teile-Logik, Ollama-Empfehlung |
| KI erfindet Lehrplaninhalte | Falsche Themenvorschläge im Unterricht | Pflichthinweis, keine Kompetenzzitate, Themen als „eigen“ (A7) |
| Regelvorlagen weichen von GSO oder Fachschaft ab | Falsche Anzahl Leistungsnachweise | Als Richtwert gekennzeichnet, Prüfung durch Lehrkräfte (B4) |
| Datenformat-Änderung ohne Migration | Datenverlust beim Update | Sicherung vor Update (vorhanden), Migrationstest je Änderung |
| Fehler nur am echten iPhone oder Windows sichtbar | Spätes Entdecken | A2 in der CI, Testaufträge B9 und B10 |

## Pflege dieser Datei

- Nach jeder erledigten Aufgabe hier das Datum eintragen (Spalte oder Zeile „erledigt am …“) und die README-Tabelle aktualisieren.
- Neue Wünsche zuerst hier einordnen (Abschnitt A oder B, Aufwand, Abnahme), dann bauen.

## Anhang: Stand der Meilensteine

Der Sequenzplaner lief früher als Claude-Artifact (eine einzelne HTML-Datei) und ist seit M5 in dieser
installierbaren App abgelöst (das Artifact bleibt nur als Archiv):

- **Desktop:** Tauri 2 (.dmg für macOS, .msi für Windows), Updates über GitHub Releases
- **Handy:** dieselbe App als PWA auf GitHub Pages

| Meilenstein | Inhalt | Status |
| --- | --- | --- |
| M0 | Repo, Ausgangsstand, Gesamtsicherung im Artifact | erledigt |
| M1 | Vite-Build, Aufteilung in Dateien, Plattform-Adapter (store, ai, files) | erledigt |
| M2 | Kernlogik nach `src/core`, Tests mit Vitest | erledigt |
| M3 | Tauri-App mit lokaler Speicherung, Import der Sicherung, KI mit eigenem Schlüssel | erledigt |
| M4 | CI und Releases mit Installern, Auto-Updater | erledigt |
| M5 | PWA fürs Handy (IndexedDB, offline, GitHub Pages), Ablösung der Artifact-Fassung | erledigt (Artifact-Fassung abgelöst, 13.12.2026) |

Details: [plan.md](plan.md) · Weiterentwicklung: siehe oben

## Anhang: Entwickeln und Ordnerstruktur

### Entwickeln

```bash
npm install
npm run dev              # Entwicklungsserver (Daten in IndexedDB des Browsers)
npm run build            # dist/ – Web-Fassung, alles offline gebündelt (Grundlage für Tauri)
npm run build:pwa        # dist-pwa/ – installierbare Web-App mit Service Worker (für GitHub Pages)
npm run build:artifact   # dist-artifact/index.html – eine Datei fürs Claude-Artifact
npm test                 # Unit-Tests der Kernlogik (Vitest)
npm run test:smoke       # Rauchtests im Browser (Web, nachgebildete Desktop-App, Web-App auf dem Handy)
npm run check            # Lint + Tests + Artifact-Build + Rauchtest (Web und Desktop)
npm run app:dev          # Desktop-App im Entwicklungsmodus (braucht Rust)
npm run app:build        # Installer für das eigene System bauen
```

Den Rauchtest braucht einmalig `npx playwright install chromium`.

### Ordner

- `index.html` – Grundgerüst der Oberfläche
- `src/app.js` – Einstieg: verbindet die Teile, registriert die zentralen Klick- und Änderungs-Verteiler, startet die App
- `src/ui/` – Oberfläche, nach Bereichen getrennt (jedes Modul exportiert Funktionen; Ereignis-Listener stehen in `init…()`-Funktionen, die `app.js` aufruft):
  - `helfer.js` gemeinsamer Zustand (`ui`, `app`) und kleine Hilfen · `speicher.js` Datenbank-Anbindung · `ansichten.js` Navigation
  - `woche.js` Wochenplan, To-dos, Ist gegen Soll · `planung.js` Sequenzplanung · `verschieben.js` Drag & Drop, Rückgängig · `ln.js` Leistungsnachweise
  - `einrichtung.js` Klassen, Termine, Regeln, Schuljahr, Ferienabgleich · `einstellungen.js` Zahnrad-Menü · `unterrichtshilfen.js` Vertretung, „Ich kann …“, Wiederholung
  - `ki.js` KI-Funktionen · `export.js` Excel/PDF/CSV · `ical.js` Kalender-Export · `material.js` Material zu Stunden · `sicherung.js` Sicherungen · `suche.js` ⌘K · `hilfe-tasten.js` Hilfe und Tastenkürzel
- `src/core/` – Rechenlogik ohne Oberfläche, mit Tests:
  - `datum.js` Datums- und Formathilfen · `feiertage.js` Feiertage Bayern · `schuljahr.js` Schuljahr und Tagesarten
  - `stunden.js` Unterrichtseinheiten mit Ausfällen · `sequenz.js` Sequenz erzeugen, zuordnen, verschieben
  - `alltag.js` Stundenausfall und seine Folgen, Ist-gegen-Soll-Ampel, Parallelklassen angleichen, Ferien aus OpenHolidays
  - `zustand.js` gemeinsamer Datenzustand `S` (vom Speicher befüllt) und Grundeinstellungen
- `src/data/ferien-by.js` – amtliche Ferien Bayern bis 2029/30 (spätere Schuljahre holt die App von openholidaysapi.org)
- `src/styles/app.css` – Stil
- `src/platform/` – Adapter zur Umgebung: `store` (Daten), `ai` (KI), `files` (Speichern); Umsetzungen für Desktop (`tauri.js`), Claude-Artifact (`claude.js`) und Web-App (`browser.js`, IndexedDB); gemeinsam: `kartenspeicher.js` und die KI-Anbieter (`ki-anbieter.js` mit Auswahl und Einstellungen, `ki-anthropic.js`, `ki-openai.js` für OpenAI/Mistral/eigene Server, `ki-gemini.js`, gemeinsamer Systemtext in `ki-gemeinsam.js`)
- `src-tauri/` – Desktop-Hülle (Rust): Dateien lesen/schreiben, Sicherungen, Schlüsselbund; `src-tauri/apple-ki/` kleines Swift-Hilfsprogramm für Apples lokales Sprachmodell (baut `build.rs` auf macOS, wird als `externalBin` mitgeliefert)
- `src/lib/` – Export-Bibliotheken (npm) bzw. CDN-Variante für das Artifact
- `tests/unit/` – Unit-Tests · `tests/smoke*.mjs` – Rauchtests im Browser (Web, nachgebildete Desktop-Umgebung, Web-App mit Service Worker) · `tests/fixtures/` – erfundene Testdaten
- `assets/app-icon.png` – App-Symbol (die Symbole stehen in `src/core/symbol.js`, `npm run icons` erzeugt daraus alle Dateien) · `public/icons/` – Symbole der Web-App
- `legacy/` – Artifact-Stand vor M1, nur zum Nachschlagen
- `docs/` – Plan, Datenformat, Veröffentlichen neuer Versionen

Neue Versionen veröffentlichen: siehe [releases.md](releases.md).

Web-App veröffentlichen: Der Workflow „Web-App (GitHub Pages)“ stellt sie bereit; einmalig nötig ist Settings › Pages › Source „GitHub Actions“ (kostenlos nur für öffentliche Repos).
