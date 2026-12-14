# Klasse anlegen als Planungsassistent (Entwurf)

Mockup: `docs/mockups/klasse-anlegen-assistent.html`

## Warum
Eine Klasse ohne Planung ist selten sinnvoll. Heute sind „Klasse anlegen“ (ein langer Dialog) und die Planung (Schritte 2–4) getrennte Welten: Lehrplan-Hinweis, KI-Prompt und Themen-Eingabe tauchen doppelt auf, und eine Klasse ohne Sequenz bleibt als halbfertige Karte stehen.

## Ziel
Ein geführter Ablauf „Klasse anlegen und planen“, der mit einer fertigen Sequenz endet.

Nicht-Ziele: Die Planung selbst (Themenreihenfolge, Termine der Leistungsnachweise) wird nicht verändert. „Klasse bearbeiten“ bleibt ein normaler Dialog.
Anti-Ziel: Der Assistent darf nicht länger dauern als heute Klasse anlegen plus Planung zusammen. Alles, was schon da ist, wird übersprungen oder vorbelegt.

## Ablauf (vier Schritte, siehe Mockup)
1. **Klasse:** Name, Fach (mit „Anderes Fach …“ wie im Einrichtungsassistenten), Jahrgangsstufe, Kursart, Stundenplan (antippen oder Foto), Zeitraum, optional anderer Stundenplan im 2. Halbjahr.
2. **Lehrplan:** passt sich an: (a) Lehrplan liegt vor: Lernbereiche anzeigen, alle vorgewählt; (b) nur eigene Themen: Knopf „Als Lehrplan übernehmen“ oder echten Lehrplan einfügen; (c) nichts da: Lehrplantext einfügen (mit KI-Prompt), Sequenz einer anderen Klasse übernehmen oder Themen selbst eintragen. Zusätzlich immer: „Sequenz einer anderen Klasse übernehmen“.
3. **Leistungsnachweise:** Vorschläge nach der Fachregel, bestätigen oder ändern. Termine legt man später in der Planung fest. Entfällt, wenn die Sequenz einer anderen Klasse übernommen wird.
4. **Fertig:** Zusammenfassung (Stunden, Ausfälle, Themen, Leistungsnachweise), Option „Stundenthemen mit KI formulieren“, Knopf „Anlegen und planen“.

Eine Klasse ohne Planung gibt es im neuen Ablauf nicht mehr: Es gibt keinen Knopf „Nur Klasse anlegen, später planen“ (Entscheidung von Merlin). Bereits ohne Planung angelegte Klassen bleiben bestehen und werden über „Planung öffnen“ geplant.

## Entscheidungen
- **Ansatz:** der vorhandene Einrichtungsassistent (`src/ui/start.js`) wird zu *einem* Assistenten ausgebaut und ersetzt sowohl die Ersteinrichtung als auch „Klasse anlegen“ (`editKlasse(null)`). Er läuft als Dialogfolge mit „Zurück“ wie bisher. Abbrechen speichert nichts.
- **Wiederverwendung:** Lehrplan-Hinweis/-Prompt (`lehrplanHinweis`, `promptKopieren`), `eigeneUebernehmen`, `lehrplanSpeichern`, `themenSpeichern`, `seqUebernehmenDlg`/`seqUebertragen`, `stdRegeln`, `erzeugen`, `lnInner`.
- **Gespeichert wird erst am Ende** („Anlegen und planen“): Klasse, Regeln, Lehrplan/Themen, Plan. Die Leistungsnachweise aus Schritt 3 gehen in die Planungs-Konfiguration der neuen Klasse.
- **Bearbeiten und die Planungsseite bleiben:** „Planung öffnen“ und die vier Schritte auf der Planungsseite funktionieren weiter, auch für Klassen, die ohne Planung angelegt wurden.

## Prüfen
- Smoke-Test für alle drei Lehrplan-Zustände, für „Nur Klasse anlegen“, Abbruch (nichts gespeichert) und Handy-Breite (390 px).
- Bestehende Tests des Einrichtungsassistenten werden auf den neuen Ablauf angepasst.

## Offen für den Plan (Baumeister klärt)
- Ob `lnInner`/`cfgFuer` mit einer noch ungespeicherten Klasse arbeiten kann, sonst wird ein Entwurfsobjekt übergeben.
- Wo das Foto-Einlesen des Stundenplans im Dialog bleibt (Schritt 1).
