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
    "einstellungen": [], "themen": [], "plaene": [], "material": [], "operatoren": [], "dienste": []
  }
}
```

Jeder Eintrag einer Sammlung hat ein Feld `id`. Wiederherstellen ergänzt und überschreibt Einträge mit gleicher `id`, löscht aber nichts.

- `schuljahre` enthält nur Abweichungen von den amtlichen Ferien. Von OpenHolidays übernommene Schuljahre tragen `quelle: "OpenHolidays"` und `abgeglichen` (Datum).
- `plaene` hat je Klasse einen Eintrag (`id` = Klassen-ID) mit `cfg` und `items[]` (`typ` stoff | uebung | puffer | sa | ka).
  - Gekoppelte Parallelklassen teilen eine Kennung `sync`; ihre Einheiten haben dieselben `id`s. Je Klasse eigen bleiben `gehalten`, `ist`, `istNotiz`, `fix`, `verbraucht`, `fb`, `fbNotiz`, `mat`, `ergebnis`, `ln`, `vertretung` sowie Einheiten mit `ist: "weg"`, `nach` oder `lokal` (siehe `src/core/alltag.js`).
  - Ein Ausfall ist eine Einheit `{typ: "puffer", ist: "weg", gehalten: "JJJJ-MM-TT|SS"}`; `vertretung` an einer Einheit enthält das Vertretungsblatt (`ziel`, `hinweis`, `info`, `material`).
  - Neue Unterrichtsstunden tragen den Lernbereich als Titel und `verteilt: false`, solange die Inhalte noch nicht auf die Stunden verteilt sind („Stunden verteilen“); fehlt das Feld, gilt die Stunde als verteilt (ältere Pläne bleiben unverändert, eine Migration ist nicht nötig). Das Fenster entfernt das Feld, sobald die Stunde Inhalte oder einen eigenen Titel hat.
  - `art` (optional) ist die Bezeichnung der Stunde in der Anzeige (Einführung, Erarbeitung, Übung, …) als ID aus der Liste `stundenarten`. Fehlt sie oder gibt es die ID nicht mehr, gilt die Standardart: erste Unterrichtsstunde eines Lernbereichs Einführung, weitere Erarbeitung, Übung Übung, Wiederholung vor einer Schulaufgabe Wiederholung. Verhalten, Zählung und Export hängen weiter nur an `typ`. `art` zählt zum gemeinsamen Teil gekoppelter Klassen.
  - `geteilt` (optional, Liste von `"JJJJ-MM-TT|SS"`) nennt Doppelstunden dieser Klasse, die die Lehrkraft in zwei Einzelstunden geteilt hat (Schlüssel der ersten Stunde); sie zählen für diese Planung als zwei Einheiten. Die zweite Stunde ist eine eigene Einheit mit `lokal: true` und `teilVon` (ID der ersten), sie wird nicht mit Parallelklassen geteilt. Fehlt das Feld, bleibt es bei der Einstellung „Doppelstunden als eine Einheit planen“. Neu erzeugen setzt die Liste zurück.
- `einstellungen` enthält neben `allg`, `listen`, `zeiten` den Eintrag `{"id": "stundenarten", "liste": [{"id": "ein", "n": "Einführung"}, …]}` mit den Namen der Arten; fehlt er, gelten sechs Standardarten (`src/core/stundenarten.js`). Die Farbe einer Art kommt immer vom Lernbereich.
- `einstellungen` enthält je Fach einen Eintrag `{"id": "methode-<Fach>", "fach": "<Fach>", "text": "…"}` mit den Unterrichtsmethoden als Freitext (Einrichtung › Methoden). Pro Methode ein Absatz: Name in der ersten Zeile, darunter die Beschreibung; die Dauer steht als „Dauer: …“ in der Beschreibung, es gibt kein eigenes Zeitfeld. Der Text geht in den KI-Prompt der Sequenz. Nichts ist vorbelegt; eine Beispieldatei liegt unter `docs/beispiele/methoden-informatik.md`.
- `dienste` hat je Dienst (Aufsicht, Aufbau, Sprechtag …) einen Eintrag `{id, name, ort, typ: "einmalig" | "wiederholend", datum | start + ende, tage, pause, erstellt}`. `tage` sind Wochentage 1–5 (1 = Montag), `pause` ist die Stunde, nach der die Pause liegt (Pflichtangabe; 0 nur bei älteren Einträgen); die Uhrzeit der Pause kommt aus den Zeiteinstellungen. Die Termine werden nicht gespeichert, sondern aus Regel und Schuljahr berechnet (`src/core/dienste.js`): je gewähltem Wochentag zwischen Start und Ende (jeweils inklusive) ein Termin an jedem Schultag, also nicht in Ferien und nicht an Feiertagen. So bleiben sie richtig, wenn Ferien geändert werden. Fehlt die Sammlung, ist sie leer.
- `themen` hat IDs wie `wr-12-ea-1-2` (Fach, Jahrgangsstufe, Kurs, Lernbereich).
- Ein Thema kann ein optionales Feld `kurzname` haben (höchstens 24 Zeichen). Die Stundenliste zeigt es statt des vollen Namens; fehlt es oder ist es leer, gilt der volle Name (gekürzt, wenn nötig).
- Jede Stunde (`plaene[].items[]`) hat ein Feld `themaId`: die ID des Lernbereichs (Thema) oder `null`, wenn kein Lernbereich gewählt ist.
- `einstellungen` mit `{"id": "schema", "version": 3}` markiert den Datenstand. Version 2 ergänzt `themaId: null` bei allen Stunden, die das Feld noch nicht haben. Version 3 entfernt das Präfix „Lernbereich N: “ aus Stundennamen und kürzt „Übung und Sicherung: …“ auf „Übung und Sicherung“ (Migration in `src/core/lernbereich.js`). Bestehende Zuordnungen bleiben unverändert; es wird nichts automatisch zugewiesen. Die Migration läuft beim Laden einmal und ist danach ein No-op.

Sicherungsdateien enthalten persönliche Planungsdaten und werden nicht eingecheckt (`.gitignore`).

## Abgleich zwischen Geräten

- Jeder beim Speichern geänderte Eintrag trägt `_g` (Zeitstempel in Millisekunden). Einträge ohne `_g` (ältere Daten) gelten als ältester Stand.
- Löschungen stehen in `einstellungen` im Eintrag `geloescht`: `{"id": "geloescht", "items": {"klassen/abc": 1799999999999}}`, 180 Tage lang.
- Der Abgleich (Einstellungen › Datensicherung) nimmt je Eintrag den neueren Stand; ein Eintrag, der nach seiner Löschung wieder bearbeitet wurde, bleibt erhalten. Die Abgleichsdatei hat das Format der Gesamtsicherung. Logik: `src/core/abgleich.js`.
