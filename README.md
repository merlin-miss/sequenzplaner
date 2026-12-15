# Sequenzplaner

Lehrplankonforme Sequenzplanung für den Unterricht am bayerischen Gymnasium (alle Fächer, von Deutsch bis Informatik):
Schuljahr mit Ferien und Feiertagen, Klassen und Stundenplan, Sequenzen mit Leistungsnachweisen,
Drag & Drop, Exporte (PDF, Excel, Word, CSV, iCal, JSON).

## Stand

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

Details: [docs/plan.md](docs/plan.md) · Weiterentwicklung: [docs/roadmap.md](docs/roadmap.md)

## Mac-App installieren

1. Die neueste `.dmg` von [Releases](https://github.com/merlin-miss/sequenzplaner/releases/latest) laden.
2. (Neue Versionen veröffentlichen: siehe [docs/releases.md](docs/releases.md).)
3. `.dmg` öffnen, den Sequenzplaner in „Programme“ ziehen.
4. Beim ersten Start: Rechtsklick auf die App › **Öffnen** › **Öffnen** (die App ist nicht von Apple notarisiert).
5. In der App unter **Einstellungen (Zahnrad) › Datensicherung** die Gesamtsicherung aus dem Claude-Artifact einspielen.
6. Für KI-Funktionen unter **Einstellungen (Zahnrad) › App und KI** einen Anbieter wählen und den eigenen API-Schlüssel eintragen: Anthropic (Standard), OpenAI, Google Gemini, Mistral oder ein eigener OpenAI-kompatibler Server wie Ollama oder LM Studio (ohne Schlüssel, lokal). Auf Macs mit Apple-Chip und macOS 26 geht auch Apple Intelligence direkt auf dem Gerät. Schritt-für-Schritt-Anleitungen stehen in der App (Hilfe › KI-Unterstützung). Die Schlüssel liegen im Schlüsselbund, je Anbieter ein Eintrag.

Daten liegen in `~/Library/Application Support/app.sequenzplaner.desktop/daten/` (eine JSON-Datei je Bereich),
Sicherungsstände liegen in `sicherungen/`: beim Start, regelmäßig während der Arbeit (Standard: stündlich) und mit ⌘S,
jeweils nur bei Änderungen. Es bleiben die 10 neuesten (einstellbar) und je einer für die letzten 14 Tage; zurückholen unter
**Einstellungen › Datensicherung**. Neue Versionen bietet die App selbst an (Einstellungen › App und KI › Nach Updates suchen).
Die Hilfe (Fragezeichen oben rechts oder Taste `?`) erklärt die Ansichten und listet alle Tastenkürzel.

## Auf dem Handy nutzen

Die Web-App liegt nach dem ersten Lauf des Workflows „Web-App (GitHub Pages)“ unter
**https://merlin-miss.github.io/sequenzplaner/** (einmalig nötig: Settings › Pages › Source „GitHub Actions“;
GitHub Pages gibt es kostenlos nur für öffentliche Repos).

1. Die Adresse in Safari öffnen, dann Teilen › **Zum Home-Bildschirm**. Danach startet der Sequenzplaner wie eine App und läuft auch ohne Internet.
2. Am Rechner unter **Einstellungen (Zahnrad) › Datensicherung** „Herunterladen“, die Datei aufs Handy schicken (AirDrop, iCloud Drive).
3. Auf dem Handy unter **Einstellungen › Datensicherung** die Sicherung wiederherstellen. Für einen sauberen Neustart vorher „Daten auf diesem Gerät löschen“.

Die Daten liegen nur in diesem Browser auf dem Handy (IndexedDB), dazu automatische Sicherungsstände in einer eigenen Datenbank. Ein Abgleich mit dem Rechner läuft über eine Datei in iCloud Drive (**Einstellungen › Datensicherung › Mit Datei abgleichen**; je Eintrag gilt der neuere Stand, auch Löschungen kommen an), aber auf dem Handy nicht automatisch im Hintergrund (die Desktop-App kann es: Einstellungen › Datensicherung › Automatisch abgleichen);
der Rechner bleibt das Hauptgerät. Neue Versionen lädt die Web-App im Hintergrund und nutzt sie ab dem nächsten Start.

## Entwickeln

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

## Ordner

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
