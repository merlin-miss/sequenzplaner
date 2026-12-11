# Sequenzplaner

Lehrplankonforme Sequenzplanung für den Unterricht am bayerischen Gymnasium (WR, Informatik):
Schuljahr mit Ferien und Feiertagen, Klassen und Stundenplan, Sequenzen mit Leistungsnachweisen,
Drag & Drop, Exporte (PDF, Excel, Word, CSV, iCal, JSON).

## Stand

Der Sequenzplaner läuft derzeit als Claude-Artifact (eine einzelne HTML-Datei). Dieses Repo
überführt ihn in eine installierbare App:

- **Desktop:** Tauri 2 (.dmg für macOS, .msi für Windows), Updates über GitHub Releases
- **Handy:** dieselbe App als PWA auf GitHub Pages

| Meilenstein | Inhalt | Status |
| --- | --- | --- |
| M0 | Repo, Ausgangsstand, Gesamtsicherung im Artifact | erledigt |
| M1 | Vite-Build, Aufteilung in Dateien, Plattform-Adapter (store, ai, files) | erledigt |
| M2 | Kernlogik nach `src/core`, Tests mit Vitest | erledigt |
| M3 | Tauri-App mit lokaler Speicherung, Import der Sicherung, KI mit eigenem Schlüssel | erledigt |
| M4 | CI und Releases mit Installern, Auto-Updater | erledigt |
| M5 | PWA fürs Handy, Ablösung der Artifact-Fassung | offen |

Details: [docs/plan.md](docs/plan.md)

## Mac-App installieren

1. Die neueste `.dmg` von [sequenzplaner-releases](https://github.com/merlin-miss/sequenzplaner-releases/releases/latest) laden.
2. (Neue Versionen veröffentlichen: siehe [docs/releases.md](docs/releases.md).)
3. `.dmg` öffnen, den Sequenzplaner in „Programme“ ziehen.
4. Beim ersten Start: Rechtsklick auf die App › **Öffnen** › **Öffnen** (die App ist nicht von Apple notarisiert).
5. In der App unter **Einrichtung › Allgemein › Datensicherung** die Gesamtsicherung aus dem Claude-Artifact einspielen.
6. Für KI-Funktionen dort einen eigenen Anthropic-API-Schlüssel eintragen (console.anthropic.com › API Keys).

Daten liegen in `~/Library/Application Support/app.sequenzplaner.desktop/daten/` (eine JSON-Datei je Bereich),
bei jedem Start entsteht ein Sicherungsstand in `sicherungen/` (die letzten 10 bleiben).
Neue Versionen bietet die App selbst an (Einrichtung › Allgemein › Nach Updates suchen).

## Entwickeln

```bash
npm install
npm run dev              # Entwicklungsserver (ohne Claude: Daten nur im Arbeitsspeicher)
npm run build            # dist/ – Web-Fassung, alles offline gebündelt (Grundlage für PWA und Tauri)
npm run build:artifact   # dist-artifact/index.html – eine Datei fürs Claude-Artifact
npm test                 # Unit-Tests der Kernlogik (Vitest)
npm run test:smoke       # Rauchtest im Browser (Testdaten, Sequenzen, Ansichten, Exporte)
npm run check            # Lint + Tests + Artifact-Build + Rauchtest (Web und Desktop)
npm run app:dev          # Desktop-App im Entwicklungsmodus (braucht Rust)
npm run app:build        # Installer für das eigene System bauen
```

Den Rauchtest braucht einmalig `npx playwright install chromium`.

## Ordner

- `index.html` – Grundgerüst der Oberfläche
- `src/app.js` – Oberfläche und Abläufe (Ansichten, Dialoge, Exporte, KI)
- `src/core/` – Rechenlogik ohne Oberfläche, mit Tests:
  - `datum.js` Datums- und Formathilfen · `feiertage.js` Feiertage Bayern · `schuljahr.js` Schuljahr und Tagesarten
  - `stunden.js` Unterrichtseinheiten mit Ausfällen · `sequenz.js` Sequenz erzeugen, zuordnen, verschieben
  - `zustand.js` gemeinsamer Datenzustand `S` (vom Speicher befüllt) und Grundeinstellungen
- `src/data/ferien-by.js` – amtliche Ferien Bayern bis 2029/30
- `src/styles/app.css` – Stil
- `src/platform/` – Adapter zur Umgebung: `store` (Daten), `ai` (KI), `files` (Speichern); Umsetzungen für Desktop (`tauri.js`, `ki-anthropic.js`), Claude-Artifact und Browser
- `src-tauri/` – Desktop-Hülle (Rust): Dateien lesen/schreiben, Sicherungen, Schlüsselbund
- `src/lib/` – Export-Bibliotheken (npm) bzw. CDN-Variante für das Artifact
- `tests/unit/` – Unit-Tests · `tests/smoke.mjs` / `tests/smoke-tauri.mjs` – Rauchtests im Browser (Web und nachgebildete Desktop-Umgebung) · `tests/fixtures/` – erfundene Testdaten
- `assets/app-icon.png` – App-Symbol (daraus erzeugt `npx tauri icon` alle Größen)
- `legacy/` – Artifact-Stand vor M1 und Redesign-Prototyp, nur zum Nachschlagen
- `docs/` – Plan, Datenformat, Veröffentlichen neuer Versionen
