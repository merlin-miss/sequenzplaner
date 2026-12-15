# Lehrplan per Link laden (Entwurf)

## Warum
Den Lehrplantext kopiert man heute von Hand aus lehrplanplus.bayern.de. In der Desktop-App kann die App die Seite selbst laden.

## Befunde (am 14.12.2026 geprüft)
- Die Fachlehrplan-Seiten (`/fachlehrplan/gymnasium/<Jgst>/<Fach>`) liefern den vollständigen Lehrplan als normalen HTML-Text, ohne JavaScript.
- Es gibt keinen CORS-Header: Der Browser (Web-App, PWA) darf die Seite nicht abrufen, die Desktop-App (Tauri-HTTP-Plugin, `https://*` erlaubt) schon. Kein neuer Rust-Code nötig.
- Der vorhandene Parser liest den Seitentext, zählte aber „Übergreifende Ziele“, „Prozessbezogene Kompetenzen“ und „Gegenstandsbereiche“ als Kompetenzen und Inhalte mit.

## Entscheidungen
- Nur Desktop-App: Feld „Oder per Link laden“ im Dialog „Lehrplan einfügen“ (Lehrplan-Seite, Planung). In der Web-App steht dort nur der Hinweis. Der Nutzer gibt den Link selbst ein, das Programm rät keine Adressen.
- Erlaubt sind nur `https://(www.)lehrplanplus.bayern.de/fachlehrplan/…` ohne Zugangsdaten und Port; alles andere wird vor dem Abruf abgelehnt.
- Pfad: Link prüfen, Seite laden, HTML in Text wandeln (`htmlZuText`, ohne Browser-Schnittstellen), `parseLehrplan`, Text ins Textfeld; Fach, Jahrgangsstufe und Kursart aus der Seite vorwählen, dann der bekannte Weg („Weiter“, Vorschau, Speichern).
- Parser: Beiwerk der Seite wird übersprungen (auch beim Einfügen aus dem Browser).

## Nicht-Ziele
Kein Raten von Adressen, kein Mitliefern von Lehrplänen, keine Web-App-Variante über fremde Proxys. Der Assistent „Klasse anlegen und planen“ (PR #43) bekommt das Feld in einem Folgeschritt, sobald er gemergt ist.
