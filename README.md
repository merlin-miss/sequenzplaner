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
| M2 | Kernlogik nach `src/core`, Tests mit Vitest | offen |
| M3 | Tauri-App mit lokaler Speicherung, Import der Sicherung, KI mit eigenem Schlüssel | offen |
| M4 | CI und Releases mit Installern, Auto-Updater | offen |
| M5 | PWA fürs Handy, Ablösung der Artifact-Fassung | offen |

Details: [docs/plan.md](docs/plan.md)

## Entwickeln

```bash
npm install
npm run dev              # Entwicklungsserver (ohne Claude: Daten nur im Arbeitsspeicher)
npm run build            # dist/ – Web-Fassung, alles offline gebündelt (Grundlage für PWA und Tauri)
npm run build:artifact   # dist-artifact/index.html – eine Datei fürs Claude-Artifact
npm run test:smoke       # Rauchtest im Browser (Testdaten, Sequenzen, Ansichten, Exporte)
npm run check            # Lint + beide Builds + Rauchtest
```

Den Rauchtest braucht einmalig `npx playwright install chromium`.

## Ordner

- `index.html` – Grundgerüst der Oberfläche
- `src/app.js` – App-Code (noch eine Datei; Aufteilung in Module folgt in M2)
- `src/styles/app.css` – Stil
- `src/platform/` – Adapter zur Umgebung: `store` (Daten), `ai` (KI), `files` (Speichern); heute Claude und Browser, später Tauri
- `src/lib/` – Export-Bibliotheken (npm) bzw. CDN-Variante für das Artifact
- `tests/` – Rauchtest und Testdaten (erfunden, keine echten Daten)
- `legacy/` – Artifact-Stand vor M1 und Redesign-Prototyp, nur zum Nachschlagen
- `docs/` – Plan, Datenformat
