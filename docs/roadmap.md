# Roadmap und Entwicklungsplan

Stand: 13.12.2026, nach Version 0.4.0 und der Ablösung der Artifact-Fassung (M5, siehe [plan.md](plan.md)).
Diese Datei ist die Arbeitsgrundlage für die nächsten Versionen: erst die Reihenfolge und Ziele, dann je Phase die genauen Aufgaben mit Dateien und Abnahmekriterien.

## Leitlinien

1. **Alle Fächer gleichberechtigt.** Kein Fach (auch nicht WR/Inf) bekommt Sonderwege in der Oberfläche. Fachwissen steckt in Vorlagen (`src/core/fachvorlagen.js`), nicht im Code.
2. **Ohne Reibung starten.** Eine neue Lehrkraft soll in unter fünf Minuten von der leeren App zur ersten Sequenz kommen, ohne Werkstatt und ohne KI.
3. **KI ist Zugabe, nie Voraussetzung.** Alles muss auch ohne KI funktionieren; KI-Fehler dürfen nie Daten kosten.
4. **Daten sind heilig.** Jede Änderung am Datenformat bekommt eine Migration, einen Test und eine Sicherung vorher.
5. **Mac und Handy gleich gut.** Jede neue Ansicht wird bei 390 px Breite geprüft (ab Phase 1 automatisch).

## Überblick

| Phase | Version | Thema | Aufwand | Abhängigkeit |
| --- | --- | --- | --- | --- |
| 0 | 0.5.0 | Auslieferung und Verifikation des aktuellen Stands | S | Mac-Test durch Merlin |
| 1 | 0.5.x | Qualitätsnetz: Handy-Prüfung und Ende-zu-Ende-Tests in der CI | M | – |
| 2 | 0.6 | Fachunabhängigkeit vertiefen: Einstieg, KI-Themenvorschläge, Vorlagen | M–L | Phase 0 |
| 3 | 0.7 | KI-Komfort: Schemas für alle Aufrufe, Streaming, Modellwahl | M–L | Phase 0 |
| 4 | 0.8 | Zusammenarbeit in der Fachschaft: Austausch von Sequenzen und Themen | M | Phase 2 |
| 5 | 1.0 | Weitere Bundesländer | L | Entscheidung, ob nötig |
| – | laufend | Technische Schulden, Barrierefreiheit, Distribution | S je Punkt | – |

Phasen 2 und 3 sind unabhängig und können parallel oder in beliebiger Reihenfolge laufen.

---

## Phase 0: Auslieferung und Verifikation (0.5.0)

**Ziel:** Was in dieser Session gebaut wurde, kommt sicher bei den Nutzern an.

| # | Aufgabe | Wer | Abnahme |
| --- | --- | --- | --- |
| 0.1 | Mac-App lokal bauen (`npm run app:build`), im Build-Log auf „Schema-Ausgabe nicht übersetzbar“ achten | Merlin | Entweder kein Hinweis (Schema aktiv) oder Log an Claude zur Korrektur |
| 0.2 | Stundenthemen mit Apple Intelligence erzeugen (ein Thema, mind. 5 Stunden) | Merlin | Kein „Antwort war kein JSON“ in drei Läufen; sonst Phase 3.1 vorziehen |
| 0.3 | Pull Request für die Doku-Änderung (M5) mergen | Merlin | `main` enthält M5 als erledigt |
| 0.4 | Version auf 0.5.0 heben (`package.json`, `src-tauri/tauri.conf.json`, `Cargo.toml`), Release-Workflow starten ([releases.md](releases.md)) | Claude + Merlin | Release mit .dmg und .msi unter Releases; Updater bietet 0.5.0 an |
| 0.5 | Pages-Quelle „GitHub Actions“ prüfen, Handy-App einmal neu laden | Merlin | https://merlin-miss.github.io/sequenzplaner/ zeigt den neuen Stand |
| 0.6 | Hinweis „zieht um“ im alten Artifact | Merlin | Link zur neuen Adresse im Artifact |

---

## Phase 1: Qualitätsnetz (0.5.x)

**Ziel:** Fehler wie die festgepinnte Leiste und die schmale Tabelle am Handy fallen in der CI auf, nicht erst beim Benutzen.

### 1.1 Handy-Prüfung automatisieren
- **Was:** Neuer Rauchtest-Abschnitt in `tests/smoke.mjs` (oder `tests/smoke-mobil.mjs`): Viewport 390×844 (iPhone 13), Testdaten laden, Ansichten Woche, Kalender, Planung, Einrichtung (alle Unterbereiche), Dialoge „Klasse anlegen“ und „Themen hinzufügen“ öffnen.
- **Prüft je Ansicht:** (a) `document.documentElement.scrollWidth <= innerWidth`; (b) kein Element mit `position: sticky/fixed`, das höher als 30 % des Viewports ist; (c) keine JavaScript-Fehler; (d) Tabellen der Klasse `.stack` haben die Breite ihres Containers.
- **Dateien:** `tests/smoke.mjs`, `tests/run-smoke.mjs`, ggf. `tests/fixtures/testdaten.json` um ein Nicht-WR/Inf-Fach erweitern.
- **Abnahme:** Test schlägt fehl, wenn man `.dndbar{position:static}` oder die Breitenregel für `.stack` entfernt (einmal bewusst ausprobieren). Aufwand: M.

### 1.2 Ende-zu-Ende-Test für den Einstieg
- **Was:** Test „Neue Lehrkraft“: leere App, Klasse Deutsch 8a mit Themenliste anlegen, Regeln werden vorgeschlagen, Sequenz erzeugen, Woche zeigt die erste Stunde. Das Skript aus dieser Session (`e2e`) wird zum festen Test.
- **Abnahme:** läuft in `npm run check` und in `ci.yml`. Aufwand: S.

### 1.3 Aufräumen
- Die 7 bestehenden Lint-Warnungen (`no-unused-vars` in `planung.js`, `woche.js`, `unterrichtshilfen.js` u. a.) beseitigen und `eslint` in der CI auf `--max-warnings 0` stellen. Aufwand: S.
- `src/app.js` (zentraler Klick-Verteiler) in Gruppen aufteilen, wenn er weiter wächst; nur bei Bedarf, nicht auf Vorrat.

---

## Phase 2: Fachunabhängigkeit vertiefen (0.6)

**Ziel:** Eine Lehrkraft beliebigen Fachs richtet sich in unter fünf Minuten ein und hat realistische Vorschläge.

### 2.1 Ersteinrichtung als Assistent
- **Stand:** „Klasse anlegen“ kann bereits Regeln und Themen mitanlegen.
- **Neu:** Beim allerersten Start (keine Klassen, keine Einstellungen) ein kurzer Assistent: 1) Fach(er) wählen oder eigenes anlegen, 2) Klasse mit Stundenplan, 3) Themen (Text, Datei, später KI), 4) Sequenz erzeugen. Überspringbar, jederzeit über die Hilfe erneut startbar.
- **Dateien:** neues `src/ui/start.js`, Einbindung in `src/app.js` und `src/ui/planung.js` (Startseite), Texte in `src/hilfe.js`.
- **Abnahme:** E2E-Test 1.2 deckt den Assistenten ab; ein Testlauf mit einer Kollegin oder einem Kollegen anderer Fächer (Zeit bis zur ersten Sequenz notieren, Ziel unter 5 Minuten). Aufwand: M.

### 2.2 KI-Themenvorschläge
- **Was:** Knopf „Themen vorschlagen“ im Dialog „Themen hinzufügen“ und im Assistenten. Eingabe: Fach, Jahrgangsstufe, Wochenstunden (aus der Klasse), optional Stichworte. Ausgabe: Themenliste mit Stundenansatz, die in das Textfeld geschrieben wird und vor dem Speichern bearbeitet werden kann.
- **Pflichtteil:** Sichtbarer Hinweis „Vorschlag der KI, bitte mit dem LehrplanPLUS abgleichen“. Die Themen werden als `eigen: true` ohne Lehrplanzitate gespeichert (keine erfundenen Kompetenzerwartungen).
- **Technik:** Neue Funktion `kiThemen(k)` in `src/ui/ki.js`; Prompt nennt Fach, Jgst., Wochenstunden und das Stundenbudget (`stunden()`), Antwortformat `{"themen":[{"titel","std","gruppe"}]}`; Ergebnis über `jsonAusText` und `parseThemen`-ähnliche Prüfung (Stunden 1–40, Titel ≤ 90 Zeichen). Schema `themen` für Apple (siehe 3.1).
- **Abnahme:** Unit-Test für Parsing und Begrenzung mit gefälschter KI (`ki.test.js`), manueller Test mit zwei Anbietern. Aufwand: M.

### 2.3 Vorlagen und Fachdaten prüfen
- Regelvorlagen (`regelVorlage`) sind Richtwerte. Aufgabe: Mit einer Lehrkraft je Fachgruppe (Sprachen, MINT, Gesellschaft, Musisch/Sport/Religion) gegen die GSO und Fachschaftsbeschlüsse prüfen und die Notizen korrigieren. Typ je Fach (`kern`/`neben`) um Sonderfälle ergänzen (Wahlfächer, Seminare, P-/W-Seminar).
- Kursarten: Liste ist teils INF/NTG-geprägt (`spätbeginnend`, `NTG`). Aufgabe: Standard auf „regulärer Unterricht, gA, eA“ verkleinern, weitere (NTG, spätbeginnend) als „hinzufügbare Vorschläge“. Achtung: bestehende Klassen behalten ihre Kursart. Aufwand: S–M.

### 2.4 Kleine Reibungspunkte
- Akzentfarbe je Fach mit sinnvollen Standardfarben statt 21 leeren Einstellungen.
- Fach-Kürzel in der Klassenkarte durch die Langbezeichnung ergänzen, wenn das Kürzel nicht selbsterklärend ist.
- Hilfe: Abschnitt „So startest du mit deinem Fach“ mit Screenshots. Aufwand: S.

---

## Phase 3: KI-Komfort (0.7)

### 3.1 Schemas für alle KI-Aufrufe
- **Stand:** Nur Stundenthemen (`schema: 'stunden'`) nutzen die Schema-Ausgabe (Apple).
- **Aufgabe:** Schemas für `punkte` (Lehrplan-Check), `phasen` (Verlaufsplan), `fragen` (Wiederholung) in `src-tauri/apple-ki/main.swift` ergänzen, in den Aufrufern `schema:` mitgeben. Für OpenAI/Gemini/Mistral dieselben Schemas als „structured output“/`response_format` nutzen, wo die Schnittstelle es kann; sonst bleibt das tolerante Lesen.
- **Abnahme:** Kein `bad_json` in je zehn Läufen pro Anbieter (manuelle Stichprobe, Ergebnis in `docs/ki-tests.md` festhalten). Aufwand: M.

### 3.2 Fortschritt und Fortsetzen
- Fortschrittsbalken ist da. **Neu:** Streaming für Anbieter, die es bieten (Anthropic, OpenAI, Ollama): fertige Stunden erscheinen sofort in der Liste; Abbruch behält Teilergebnisse stundengenau (heute je Thema/Teil).
- „Fortsetzen“ als eigener Knopf in der Fortschrittsleiste nach Abbruch oder Fehler, statt nur der Hinweis im Toast.
- **Dateien:** `src/platform/ki-*.js` (Streaming-Variante `jsonStrom`), `src/ui/ki.js`, `src/ui/planung.js`. Aufwand: L.

### 3.3 Modellwahl und Hinweise
- Beim Wählen von Apple Intelligence einen Hinweis zeigen: „kleines Modell, für lange Themen besser Ollama oder Cloud-Anbieter“, mit Direktlink zur Anleitung.
- Empfehlungstabelle in der Hilfe (Modell, Arbeitsspeicher, erwartete Qualität), gepflegt aus den Testläufen von 3.1. Aufwand: S.

---

## Phase 4: Zusammenarbeit in der Fachschaft (0.8)

**Ziel:** Kolleginnen und Kollegen tauschen Themenlisten und Sequenzen, ohne Server.

### 4.1 Themenpakete
- Export einer Themenliste (Fach, Jgst., Themen, Stunden, Inhalte) als kleine JSON-Datei (`.sqthemen.json`) und Import mit Vorschau („12 neu, 3 bereits vorhanden“). Bestehende Werkstatt-Importlogik (`themenImport` in `src/ui/hilfe-tasten.js`) als Grundlage.
- **Abnahme:** Roundtrip-Test (Export → Import ergibt gleiche Themen, IDs kollisionsfrei). Aufwand: M.

### 4.2 Sequenz teilen
- „Als Vorlage weitergeben“: Sequenz ohne persönliche Daten (keine Termine, keine abgehakten Stunden) exportieren; Import legt sie als Plan für eine gewählte Klasse an (nutzt die vorhandene Funktion „Sequenz übernehmen“).
- **Abnahme:** Test, dass im Export keine Notizen/Termine/Gehalten-Stände enthalten sind. Aufwand: M.

### 4.3 Schuljahreswechsel
- Assistent „Neues Schuljahr“: Klassen übernehmen (gibt es), Jgst. erhöhen, Themen und Regeln mitnehmen, Sequenzen als Vorlage aus dem Vorjahr vorschlagen, Rückmeldungen aus dem Vorjahr (`vorjahr`) anzeigen. Aufwand: M.

---

## Phase 5: Weitere Bundesländer (1.0)

**Vorab entscheiden (Merlin):** Nutzen weitere Kolleginnen und Kollegen außerhalb Bayerns die App? Wenn nein, entfällt diese Phase; sie ist die größte Änderung am Datenmodell.

| # | Aufgabe | Dateien | Hinweis |
| --- | --- | --- | --- |
| 5.1 | Einstellung „Bundesland“ (Standard Bayern), gespeichert in `einstellungen/allg` | `src/core/zustand.js`, `src/ui/einstellungen.js` | Migration: fehlendes Land = Bayern |
| 5.2 | Feiertage je Land (gesetzlich, Sonderfälle wie Reformationstag, Fronleichnam, Buß- und Bettag) | `src/core/feiertage.js` | Tabellengetrieben, Test je Land für zwei Jahre gegen amtliche Listen |
| 5.3 | Ferien je Land über OpenHolidays (Subdivision je Land) statt fest hinterlegter bayerischer Tabelle | `src/core/alltag.js`, `src/data/ferien-by.js` | Bayern behält die amtliche Tabelle als Rückfall offline |
| 5.4 | Regelvorlagen je Land (Schulaufgaben, Klassenarbeiten, Begriffe wie Klassenarbeit/Klausur) | `src/core/fachvorlagen.js` | Ohne gesicherte Vorgaben nur leere Vorlagen mit Hinweis |
| 5.5 | Texte und KI-Prompts neutralisieren („bayerisches Gymnasium, LehrplanPLUS“ → Land und Schulart aus Einstellung) | `src/platform/ki-gemeinsam.js`, `src/ui/ki.js`, `src/ui/planung.js`, `src/ui/unterrichtshilfen.js`, `index.html` | Schulart ebenfalls einstellbar |

Risiko: Rechtliche Angaben (GSO-Paragraphen) dürfen nicht für andere Länder „geraten“ werden; ohne belegte Quelle bleibt das Feld leer.

---

## Laufend: technische Schulden, Zugänglichkeit, Verteilung

| Thema | Aufgabe | Aufwand |
| --- | --- | --- |
| Notarisierung | Apple-Entwicklerkonto prüfen, damit „Rechtsklick › Öffnen“ beim ersten Start entfällt; Signatur in `desktop.yml` | M (kostet Geld, Entscheidung Merlin) |
| Windows | Installer (.msi) auf einem echten Windows-Rechner testen, Updater prüfen | S |
| Barrierefreiheit | Tastaturbedienung der Planung, Kontraste im Dunkelmodus, Screenreader-Labels der Fortschrittsanzeige (bereits `role=progressbar`) prüfen | M |
| Datensicherheit | Wiederherstellungstest in `check` (Sicherung erzeugen, löschen, zurückholen) ausbauen; Datenformat in [datenformat.md](datenformat.md) bei jeder Änderung nachführen | S |
| Handy-Hintergrundabgleich | Auf dem iPhone nicht möglich (Browser-Grenze); prüfen, ob ein Kurzbefehl oder eine Erinnerung „Abgleichen“ die Reibung senkt | S |
| Dokumentation | README-Funktionsliste und Hilfe nach jeder Phase aktualisieren | S |

---

## Risiken

| Risiko | Folge | Gegenmaßnahme |
| --- | --- | --- |
| Apple-Modell bleibt zu klein/unzuverlässig | Stundenthemen mit Apple unzuverlässig | Schema (3.1), Hinweis und Ollama-Empfehlung (3.3), Teile-Logik beibehalten |
| KI erfindet Lehrplaninhalte | Falsche Themenvorschläge im Unterricht | Pflichthinweis, keine Kompetenzzitate, Themen als „eigen“ markiert (2.2) |
| Regelvorlagen weichen von GSO/Fachschaft ab | Falsche Anzahl Leistungsnachweise | Als Richtwert gekennzeichnet; Prüfung durch Lehrkräfte (2.3) |
| Datenformat-Änderung ohne Migration | Datenverlust beim Update | Sicherung vor Update (vorhanden), Migrationstest je Änderung |
| Alleinentwicklung ohne Testgeräte | Fehler nur am echten iPhone/Windows sichtbar | Phase 1 (Mobile-CI), Testliste in 0.x und „Laufend“ |

## Pflege dieser Datei

- Nach jeder Phase: Status hier und in der README-Tabelle aktualisieren, abgeschlossene Aufgaben mit Datum abhaken.
- Neue Wünsche zuerst hier einordnen (Phase, Aufwand, Abnahmekriterium), dann bauen.
