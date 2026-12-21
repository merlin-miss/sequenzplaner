# Sequenzplaner

Lehrplankonforme Sequenzplanung für den Unterricht am bayerischen Gymnasium (alle Fächer, von Deutsch bis Informatik):
Schuljahr mit Ferien und Feiertagen, Klassen und Stundenplan, Sequenzen mit Leistungsnachweisen,
Drag & Drop, Exporte (PDF, Excel, Word, CSV, iCal, JSON).

Die Mac- und Windows-App und die Web-App fürs Handy sind dieselbe Anwendung. Was sich in welcher Version geändert hat, steht im [CHANGELOG](CHANGELOG.md), was geplant ist, in der [Roadmap](docs/roadmap.md).

## Mac-App installieren

1. Die neueste `.dmg` von [Releases](https://github.com/merlin-miss/sequenzplaner/releases/latest) laden.
2. `.dmg` öffnen, den Sequenzplaner in „Programme“ ziehen.
3. Beim ersten Start: Rechtsklick auf die App › **Öffnen** › **Öffnen** (die App ist nicht von Apple notarisiert).
4. Hast du schon eine Sicherung (z. B. von einem anderen Gerät), spielst du sie unter **Einstellungen (Zahnrad) › Datensicherung** ein.
5. Für KI-Funktionen unter **Einstellungen (Zahnrad) › App und KI** einen Anbieter wählen und den eigenen API-Schlüssel eintragen: Anthropic (Standard), OpenAI, Google Gemini, Mistral oder ein eigener OpenAI-kompatibler Server wie Ollama oder LM Studio (ohne Schlüssel, lokal). Auf Macs mit Apple-Chip und macOS 26 geht auch Apple Intelligence direkt auf dem Gerät. Schritt-für-Schritt-Anleitungen stehen in der App (Hilfe › KI-Unterstützung). Die Schlüssel liegen im Schlüsselbund, je Anbieter ein Eintrag.

Daten liegen in `~/Library/Application Support/app.sequenzplaner.desktop/daten/` (eine JSON-Datei je Bereich),
Sicherungsstände liegen in `sicherungen/`: beim Start, regelmäßig während der Arbeit (Standard: stündlich) und mit ⌘S,
jeweils nur bei Änderungen. Es bleiben die 10 neuesten (einstellbar) und je einer für die letzten 14 Tage; zurückholen unter
**Einstellungen › Datensicherung**. Neue Versionen bietet die App selbst an (Einstellungen › App und KI › Nach Updates suchen).
Die Hilfe (Fragezeichen oben rechts oder Taste `?`) erklärt die Ansichten und listet alle Tastenkürzel.

## Auf dem Handy nutzen

Die Web-App liegt unter **https://merlin-miss.github.io/sequenzplaner/**.

1. Die Adresse in Safari öffnen, dann Teilen › **Zum Home-Bildschirm**. Danach startet der Sequenzplaner wie eine App und läuft auch ohne Internet.
2. Am Rechner unter **Einstellungen (Zahnrad) › Datensicherung** „Herunterladen“, die Datei aufs Handy schicken (AirDrop, iCloud Drive).
3. Auf dem Handy unter **Einstellungen › Datensicherung** die Sicherung wiederherstellen. Für einen sauberen Neustart vorher „Daten auf diesem Gerät löschen“.

Die Daten liegen nur in diesem Browser auf dem Handy (IndexedDB), dazu automatische Sicherungsstände in einer eigenen Datenbank. Ein Abgleich mit dem Rechner läuft über eine Datei in iCloud Drive (**Einstellungen › Datensicherung › Mit Datei abgleichen**; je Eintrag gilt der neuere Stand, auch Löschungen kommen an), aber auf dem Handy nicht automatisch im Hintergrund (die Desktop-App kann es: Einstellungen › Datensicherung › Automatisch abgleichen);
der Rechner bleibt das Hauptgerät. Neue Versionen lädt die Web-App im Hintergrund und nutzt sie ab dem nächsten Start.
