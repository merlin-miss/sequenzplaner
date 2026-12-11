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
| M1 | Vite-Build, Aufteilung in Dateien, Plattform-Adapter (store, ai, files) | offen |
| M2 | Kernlogik nach `src/core`, Tests mit Vitest | offen |
| M3 | Tauri-App mit lokaler Speicherung, Import der Sicherung, KI mit eigenem Schlüssel | offen |
| M4 | CI und Releases mit Installern, Auto-Updater | offen |
| M5 | PWA fürs Handy, Ablösung der Artifact-Fassung | offen |

Details: [docs/plan.md](docs/plan.md)

## Ordner

- `legacy/index.html` – aktuelle Artifact-Fassung (Ausgangspunkt für M1)
- `legacy/redesign-prototyp.html` – statischer Redesign-Prototyp (Vorlage fürs Layout)
- `docs/` – Plan, Datenformat
