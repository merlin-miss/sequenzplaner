# Plan: Sequenzplaner als installierbares Programm

Vollständiger Plan (mit Vergleich der Optionen): Claude-Doc „Sequenzplaner als installierbares Programm – Plan“.

## Entscheidungen (11.12.2026)

- Eine Web-Codebasis (Vite), Desktop mit **Tauri 2**, Handy als **PWA** auf GitHub Pages. Kein Electron.
- **Synchronisation:** Abgleich über eine Datei in iCloud Drive (Einstellungen › Datensicherung › Abgleich mit anderem Gerät), je Eintrag gilt der neuere Stand. Desktop-App: optional automatisch (Datei in iCloud Drive › Sequenzplaner, Rust-Befehle `abgleich_*`); Handy: Datei von Hand wählen, ein Abgleich im Hintergrund ist dort nicht möglich.
- **KI:** bleibt, mit eigenem Anthropic-API-Schlüssel (macOS-Schlüsselbund), abschaltbar. Ohne Schlüssel
  werden KI-Knöpfe ausgeblendet.
- **Apple-Entwicklerkonto:** vorerst nicht. Beim ersten Start „Rechtsklick › Öffnen“.
- **Aufgabenwerkstatt:** später nach demselben Muster; bis dahin Austausch per JSON-Datei.
- Repo privat.

## Was ersetzt wird

| Heute (Claude) | Neu |
| --- | --- |
| `claude.use('db')` – Firestore-artige API, Naht: `dbStore`, `put`, `del` | `store`-Adapter: SQLite/JSON-Datei (Tauri), IndexedDB (PWA) |
| `claude.use('sample')` – `ki.json(prompt)` | `ai`-Adapter: Anthropic Messages API mit eigenem Schlüssel |
| `claude.use('downloads')` – `speichern()` | `files`-Adapter: Speichern-Dialog (Tauri), Download (PWA) |
| jsPDF, SheetJS, Schriften per CDN | npm-Pakete, offline gebündelt |
| Ferien `AMTLICH` im Code | `src/data/ferien-by.json`, optional Abgleich mit OpenHolidays API |

## Meilensteine

1. **M0** Repo, Ausgangsstand, Gesamtsicherung im Artifact – erledigt
2. **M1** Vite-Build ohne Verhaltensänderung, Plattform-Adapter mit Claude-Umsetzung – erledigt
3. **M2** Kern nach `src/core`, Vitest (Feiertage, Schultage, Doppelstunden, Verschieben, LN) – erledigt
4. **M3** Tauri 2, lokale Speicherung, Import der Gesamtsicherung, KI-Schlüssel – erledigt (KI: claude-opus-5-5, Aufwand medium bzw. low für schnelle Anfragen, automatische Ausweichmodelle bei Ablehnung)
5. **M4** Auto-Updater, Versionen per Workflow, Installer unter Releases dieses Repos (11.12.2026 zunächst eigenes Release-Repo geplant; seit 12.12. ist das Repo öffentlich, daher hier) – erledigt
6. **M5** PWA (`pages.yml`) – erledigt: IndexedDB-Speicher, Service Worker, Pages-Workflow. Ferien-Abgleich mit OpenHolidays-API (Schuljahr › „Mit Online-Daten abgleichen“) erledigt. Ablösung der Artifact-Fassung erledigt am 13.12.2026: Datenumzug (Gesamtsicherung) auf Mac und Handy getestet, Alltagstest bestanden. Das Artifact bleibt als Archiv, `npm run build:artifact` baut die Datei weiterhin.
