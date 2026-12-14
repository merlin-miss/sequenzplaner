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

- `schuljahre` enthält nur Abweichungen von den amtlichen Ferien. Von OpenHolidays übernommene Schuljahre tragen `quelle: "OpenHolidays"` und `abgeglichen` (Datum).
- `plaene` hat je Klasse einen Eintrag (`id` = Klassen-ID) mit `cfg` und `items[]` (`typ` stoff | uebung | puffer | sa | ka).
  - Gekoppelte Parallelklassen teilen eine Kennung `sync`; ihre Einheiten haben dieselben `id`s. Je Klasse eigen bleiben `gehalten`, `ist`, `istNotiz`, `fix`, `verbraucht`, `fb`, `fbNotiz`, `mat`, `ergebnis`, `ln`, `vertretung` sowie Einheiten mit `ist: "weg"`, `nach` oder `lokal` (siehe `src/core/alltag.js`).
  - Ein Ausfall ist eine Einheit `{typ: "puffer", ist: "weg", gehalten: "JJJJ-MM-TT|SS"}`; `vertretung` an einer Einheit enthält das Vertretungsblatt (`ziel`, `hinweis`, `info`, `material`).
- `themen` hat IDs wie `wr-12-ea-1-2` (Fach, Jahrgangsstufe, Kurs, Lernbereich).

Sicherungsdateien enthalten persönliche Planungsdaten und werden nicht eingecheckt (`.gitignore`).

## Abgleich zwischen Geräten

- Jeder beim Speichern geänderte Eintrag trägt `_g` (Zeitstempel in Millisekunden). Einträge ohne `_g` (ältere Daten) gelten als ältester Stand.
- Löschungen stehen in `einstellungen` im Eintrag `geloescht`: `{"id": "geloescht", "items": {"klassen/abc": 1799999999999}}`, 180 Tage lang.
- Der Abgleich (Einstellungen › Datensicherung) nimmt je Eintrag den neueren Stand; ein Eintrag, der nach seiner Löschung wieder bearbeitet wurde, bleibt erhalten. Die Abgleichsdatei hat das Format der Gesamtsicherung. Logik: `src/core/abgleich.js`.
