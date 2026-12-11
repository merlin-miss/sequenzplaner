# Datenformat der Gesamtsicherung

Erzeugt im Artifact unter Einrichtung › Allgemein › Datensicherung. Die installierbare App liest dieses Format beim Umzug ein.

```json
{
  "format": "sequenzplaner-backup",
  "version": 1,
  "schema": 1,
  "erstellt": "2026-12-11T20:15:00.000Z",
  "quelle": "claude-artifact",
  "anzahl": { "klassen": 0, "termine": 0, "...": 0 },
  "sammlungen": {
    "klassen": [], "termine": [], "regeln": [], "schuljahre": [],
    "einstellungen": [], "themen": [], "plaene": [], "material": []
  }
}
```

Jeder Eintrag einer Sammlung hat ein Feld `id`. Wiederherstellen ergänzt und überschreibt Einträge mit gleicher `id`, löscht aber nichts.

- `schuljahre` enthält nur Abweichungen von den amtlichen Ferien.
- `plaene` hat je Klasse einen Eintrag (`id` = Klassen-ID) mit `cfg` und `items[]` (`typ` stoff | uebung | puffer | sa | ka).
- `themen` nutzt dieselben IDs wie die Aufgabenwerkstatt (z. B. `wr-12-ea-1-2`).

Sicherungsdateien enthalten persönliche Planungsdaten und werden nicht eingecheckt (`.gitignore`).
