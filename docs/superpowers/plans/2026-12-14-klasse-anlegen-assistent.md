# Klasse anlegen und planen (Assistent) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** „Klasse anlegen“ und die Ersteinrichtung sind ein einziger vierstufiger Assistent, der mit einer fertigen Sequenz endet.

**Architecture:** `src/ui/start.js` wird zum einzigen Assistenten (Dialogfolge mit „Zurück“, Zustand im Objekt `d`, gespeichert wird erst im letzten Schritt). `editKlasse(null)` ruft ihn auf; `editKlasse(k)` bleibt der Bearbeiten-Dialog. Neue reine Hilfsfunktionen im Kern (`regelAus`, `lnAusAnzahl`, `lehrplanLage`) tragen die testbare Logik, die UI bleibt dünn.

**Tech Stack:** Vanilla-JS (ES-Module), Vite, Vitest (`npx vitest run`), ESLint (`npm run lint`), Playwright-Smoke-Tests (`npm run build:pwa && npm run test:smoke`).

**Spec:** `docs/superpowers/specs/2026-12-14-klasse-anlegen-assistent-design.md` (Mockup: `docs/mockups/klasse-anlegen-assistent.html`)

## Global Constraints

- Sprache der Oberfläche und Kommentare: Deutsch; Du-Form („du“), keine Gedankenstriche als Satzzeichen.
- Branch `claude/klasse-anlegen-assistent`; nie Verlauf umschreiben; Commit-Nachrichten enden mit den zwei Zeilen `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` und `Claude-Session: https://claude.ai/code/session_01VwDWh9mgMNX6GB3CmxGqyS`.
- Kein Knopf „Nur Klasse anlegen, später planen“; eine neue Klasse entsteht nur zusammen mit ihrer Planung.
- Abbrechen in irgendeinem Schritt speichert nichts (keine Klasse, keine Regeln, keine Themen).
- Gespeichert wird erst bei „Anlegen und planen“ (Schritt 4), über `put` aus `src/ui/speicher.js`.
- Pflichtfelder mit `req` im `openForm`-Feld markieren (Stern und Fehlermeldung am Feld).
- Keine Lehrbuchdaten im Repo; `npm run lint` ohne Warnungen (`--max-warnings 0`).
- Nichts an `legacy/index.html` ändern.

## Review Focus

- Abbrechen oder Schließen nach Schritt 2 oder 3 hinterlässt keine Klasse, keine Regel und keine Themen (gespeichert wird erst am Ende).
- „Zurück“ aus Schritt 3 oder 4 behält alle bisherigen Eingaben (Stundenplan, Lehrplantext, Anzahlen).
- „Anderes Fach …“ mit leerem Namen blockiert Schritt 1 mit Fehlermeldung am Feld; ein neues Fach taucht danach in der Fächerliste auf und im KI-Prompt mit seinem Namen.
- Ungültiger Lehrplantext (keine Lernbereiche erkannt) hält den Assistenten in Schritt 2 mit Hinweis am Feld, ohne etwas zu speichern.
- Klasse mit Zeitraum „nur 1. Halbjahr“: Anzahlen aus Schritt 3 erzeugen nur Leistungsnachweise im 1. Halbjahr (`hjsVon`).
- Sequenz einer anderen Klasse übernehmen überspringt Schritt 3, die Leistungsnachweise kommen aus der Quelle.
- Handy (390 px): alle vier Schritte ohne waagerechtes Scrollen, Knöpfe erreichbar.

---

### Task 1: Reine Hilfsfunktionen im Kern

**Files:**
- Modify: `src/core/sequenz.js` (`regelFuer`, `lnStandard`)
- Modify: `src/core/lehrplan.js`
- Test: `tests/unit/sequenz.test.js` (bestehende Datei, sonst die Datei, die `lnStandard` testet; per `grep -ln lnStandard tests/unit`), `tests/unit/lehrplan.test.js`

**Interfaces:**
- Produces: `regelAus(regeln: Regel[], k: {fach, jgst, kurs}) -> Regel` (Auswahlregel wie bisher, Rückfall `{sa: 0, ka: 0, ex: 0, abstand: 2, saDauer: 45}`); `regelFuer(k)` ruft `regelAus(S.regeln, k)`.
- Produces: `lnAusAnzahl(k, {sa, ka, ex}) -> Array<{id, typ: 'sa'|'ka'|'ex', hj: 1|2, wunsch: ''}>`; `lnStandard(k)` ruft `lnAusAnzahl(k, regelFuer(k))`. Verteilung unverändert: Schulaufgaben `[ceil(sa/2), floor(sa/2)]` auf die Halbjahre aus `hjsVon(k)`, Kurzarbeiten und Stegreifaufgaben je Halbjahr in voller Anzahl.
- Produces: `lehrplanLage(themen: Thema[]) -> 'da' | 'eigen' | 'fehlt'` in `src/core/lehrplan.js`: `'fehlt'` bei leerer Liste, `'da'` sobald ein Thema `istLehrplan` ist, sonst `'eigen'`.

- [ ] **Step 1: Failing tests schreiben.** `regelAus` wählt die spezifischste passende Regel und liefert ohne Treffer den Rückfall; `lnAusAnzahl(k, {sa: 3, ka: 1, ex: 0})` für eine Ganzjahresklasse ergibt 2 `sa` im 1. und 1 `sa` im 2. Halbjahr plus je 1 `ka`; für `zeitraum: 'hj1'` nur Einträge mit `hj === 1` (3 `sa`); `lnStandard(k)` liefert weiter das Ergebnis wie vorher (bestehender Test bleibt grün); `lehrplanLage([])` ist `'fehlt'`, `lehrplanLage([{lehrplan: true}])` und `lehrplanLage([{}])` (Altdaten ohne `eigen`) sind `'da'`, `lehrplanLage([{eigen: true}])` ist `'eigen'`.
- [ ] **Step 2: Tests ausführen:** `npx vitest run tests/unit/sequenz.test.js tests/unit/lehrplan.test.js`. Erwartet: FAIL (Funktionen fehlen).
- [ ] **Step 3: Implementieren** wie in Interfaces; `regelAus` und `lnAusAnzahl` aus dem bisherigen Rumpf von `regelFuer`/`lnStandard` herausziehen, keine Verhaltensänderung.
- [ ] **Step 4: Tests ausführen** wie in Step 2. Erwartet: PASS; danach `npx vitest run` komplett grün.
- [ ] **Step 5: Commit** (`git add src/core tests/unit`, Nachricht „Kern: regelAus, lnAusAnzahl und lehrplanLage als reine Funktionen“ mit den zwei Pflichtzeilen).

### Task 2: Assistent-Gerüst mit vier Schritten und gemeinsamem Speichern

**Files:**
- Modify: `src/ui/start.js` (vollständig neu aufbauen)
- Modify: `src/ui/einrichtung.js` (`editKlasse`: Neu-Zweig ruft den Assistenten; Neu-Felder `regelnAnl`, `lehrplanText`, `themenText` und ihre Verarbeitung entfallen; `lehrplanHinweis` und `dateiLaden` bleiben exportiert)
- Modify: `src/app.js` (`klNeu` und `start` rufen `startAssistent()`; ungenutzte Importe entfernen)
- Test: `tests/smoke-mobil.mjs`, `tests/smoke.mjs`, `tests/smoke-tauri.mjs`, `tests/smoke-pwa.mjs` (Stellen mit `klNeu`/`data-act=start`/„Einrichtung · Schritt“ auf den neuen Ablauf umstellen; per `grep -n "klNeu\|act=start\|Schritt . von" tests/*.mjs` finden)

**Interfaces:**
- Consumes: aus Task 1 `regelAus`, `lnAusAnzahl`, `lehrplanLage`.
- Produces: `startAssistent(): void` (bleibt der Einstieg, auch für „Klasse anlegen“). Zustand `d = {fach, fachNeu, jgst, kurs, name, zeitraum, slots, wechsel, slots2, lehrplanText, themenText, von: null, ln: {sa, ka, ex}, erzeugen: true}`.
- Produces: Funktion `speichern(d): Promise<false | void>` in `start.js`, die in dieser Reihenfolge anlegt: neues Fach (`einstellungen`/`listen`, wie heute), Klasse, Regeln (`stdRegeln([fach], S.regeln)`, nur wenn es für das Fach noch keine gibt), Lehrplan (`lehrplanSpeichern`), eigene Themen (`themenSpeichern`), dann Plan: bei `d.von` Sequenz übernehmen, sonst `erzeugen(kl, cfgFuer(kl))`; zum Schluss `toast(...)` und `location.hash = 'planung'`, `ui.klasse = kl.id`.

- [ ] **Step 1: Failing Smoke-Test schreiben** (in `tests/smoke-mobil.mjs`, Block „Klasse anlegen“): „Klasse anlegen“ öffnet einen Dialog mit Titel, der „Klasse anlegen und planen“ und „1 von 4“ enthält; Weiter ohne Namen zeigt die Fehlermeldung am Feld; nach den vier Schritten steht die Klasse in der Klassenliste und `plan` existiert (Planungsseite zeigt Einheiten). Abbrechen im Schritt 2 hinterlässt keine neue Klasse (Anzahl `.kc` unverändert).
- [ ] **Step 2: `npm run build:pwa` und Smoke-Test ausführen** (siehe Befehl in der Skizze unten). Erwartet: FAIL.
- [ ] **Step 3: `start.js` neu aufbauen.** Vier Dialoge nacheinander mit `openForm` (Titel „Klasse anlegen und planen · Schritt n von 4: …“, Weiter-Text „Weiter“, im letzten „Anlegen und planen“, „Zurück“ als `extras`). Schritt 1: Felder wie heute (Fach mit „Anderes Fach …“, Jahrgangsstufe, Kursart, Name mit `req`) plus Stundenplan (`foto`, `plan` mit `req`), Zeitraum, `wechsel`, `slots2`. Schritt 2: Inhalt des heutigen Schritts 3 (Lehrplantext, Themen, `lehrplanHinweis`, `dateiLaden`), Prüfung des Lehrplantexts mit `parseLehrplan` wie heute. Schritt 3: Platzhalter-Dialog mit den drei Zahlenfeldern aus Task 4 (hier bereits mit den Standardwerten aus `regelAus`). Schritt 4: Zusammenfassung als `info`-Feld plus Checkbox `erzeugen` (nur wenn `app.ki`; sonst entfällt sie). `editKlasse(null)` ruft `startAssistent()`; die Hero-/„Erste Klasse“-Knöpfe tun es ebenfalls.
- [ ] **Step 4: Smoke-Tests ausführen und die alten Smoke-Stellen anpassen** (`npm run lint`, `npx vitest run`, `npm run build:pwa`, `npm run test:smoke`). Erwartet: alle vier „Alle … bestanden“.
- [ ] **Step 5: Commit** („Klasse anlegen als Assistent in vier Schritten“).

### Task 3: Schritt 2 passt sich dem Lehrplan an

**Files:**
- Modify: `src/ui/start.js`, `src/ui/einrichtung.js` (`seqQuellen`, `seqUebertragen` als Export verfügbar machen; `lehrplanHinweis` zeigt die Lernbereiche des vorhandenen Lehrplans in der Box)
- Test: `tests/smoke-mobil.mjs`

**Interfaces:**
- Consumes: aus Task 1 `lehrplanLage(themenFuer_(draft))`; `seqQuellen(draft) -> Array<{p, q}>`.
- Produces: `export function seqUebertragen(q, p, k, o) -> Plan` (bisher privat in `einrichtung.js`, Signatur unverändert).

- [ ] **Step 1: Failing Smoke-Tests:** (a) Mathematik 9 mit gespeichertem Lehrplan (Testdaten des Tests): Schritt 2 zeigt „Lehrplan gespeichert“ mit den Lernbereichen und lässt „Weiter“ ohne Eingabe zu; (b) Wirtschaft und Recht 9 mit nur eigenen Themen: Knopf „Als Lehrplan übernehmen“ wandelt sie um (`istLehrplan` danach wahr); (c) Fach ohne Lehrplan: Wege „Lehrplantext einfügen“ (mit „KI-Prompt kopieren“), „Sequenz einer anderen Klasse übernehmen“, „Themen selbst eintragen“ sind sichtbar.
- [ ] **Step 2: Smoke ausführen.** Erwartet: FAIL.
- [ ] **Step 3: Umsetzen.** Zustand der Box aus `lehrplanLage`; neues Auswahlfeld `von` (select, erste Option „keine, Themen und Leistungsnachweise neu planen“) nur wenn `seqQuellen(draft)` nicht leer ist. Ist `von` gesetzt, überspringt „Weiter“ Schritt 3, und `speichern` ruft `seqUebertragen(q, p, kl, {ziele: true, ha: false})` statt `erzeugen`. Die Zusammenfassung in Schritt 4 nennt dann „Sequenz von <Klasse> übernommen“.
- [ ] **Step 4: Alle Prüfungen laufen lassen** (lint, vitest, build:pwa, test:smoke). Erwartet: grün.
- [ ] **Step 5: Commit** („Assistent: Lehrplan-Schritt passt sich an, Sequenz übernehmen“).

### Task 4: Schritt 3 Leistungsnachweise bestätigen oder ändern

**Files:**
- Modify: `src/ui/start.js`
- Test: `tests/smoke-mobil.mjs`, `tests/unit/sequenz.test.js`

**Interfaces:**
- Consumes: `regelAus([...S.regeln, ...stdRegeln([fach], S.regeln)], draft)` für die Vorbelegung `{sa, ka, ex}`; `lnAusAnzahl`.
- Produces: beim Speichern, wenn die Anzahlen von der Vorbelegung abweichen: `const c = cfgFuer(kl); c.ln = lnAusAnzahl(kl, v.ln); c.lnAuto = false;` vor `erzeugen(kl, cfgFuer(kl))`; sonst bleibt `lnAuto` an.

- [ ] **Step 1: Failing Tests:** Unit-Test: die Vorbelegung für ein Fach ohne gespeicherte Regel entspricht dem ersten passenden Vorschlag aus `stdRegeln` (z. B. Deutsch 9: gleiche `sa`, `ka`, `ex` wie `regelVorlage`). Smoke: Schritt 3 zeigt drei Zahlenfelder (Schulaufgaben, Kurzarbeiten, Stegreifaufgaben) mit Werten; wird Kurzarbeiten auf 0 gesetzt, hat die erzeugte Sequenz keine Kurzarbeit (Planungsseite zählt „0 Kurzarbeiten“).
- [ ] **Step 2: Tests ausführen.** Erwartet: FAIL.
- [ ] **Step 3: Umsetzen** wie in Interfaces. Zahlenfelder `num`, 0 bis 9; ein Hinweis „Termine legst du später in der Planung fest“. Bei Zeitraum „nur ein Halbjahr“ steht der Hinweis „gilt nur für das 1. (2.) Halbjahr“.
- [ ] **Step 4: Alle Prüfungen laufen lassen.** Erwartet: grün.
- [ ] **Step 5: Commit** („Assistent: Leistungsnachweise bestätigen“).

### Task 5: Aufräumen, Hilfe und Doku

**Files:**
- Modify: `src/hilfe.js`, `CHANGELOG.md`, `src/ui/planung.js` (Text im Leerzustand „Klasse anlegen“ → „Klasse anlegen und planen“), `docs/roadmap.md` falls dort die Aufgabe steht
- Test: vorhandene

- [ ] **Step 1: Ungenutzte Exporte und Importe finden** (`npm run lint`, `grep -rn "regelnAnl\|themenText" src`) und entfernen.
- [ ] **Step 2: Hilfetext „Erste Schritte“ und `CHANGELOG.md` (0.5.0) auf den neuen Ablauf umstellen**, in den Planungs-Leerzustand „Klasse anlegen und planen“ schreiben.
- [ ] **Step 3: Gesamtprüfung:** `npm run lint`, `npx vitest run`, `npm run build:pwa`, `npm run test:smoke`. Erwartet: lint ohne Warnungen, alle Tests und „Alle … bestanden“ viermal.
- [ ] **Step 4: Commit und Push** auf `claude/klasse-anlegen-assistent` (`git push -u origin claude/klasse-anlegen-assistent`, keine Pull-Request ohne Auftrag).
