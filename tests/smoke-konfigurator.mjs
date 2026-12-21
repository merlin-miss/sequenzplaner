/* Rauchtest „Stunde mit KI erstellen“: Knopf, Schritte, Balken, Weiter-Sperre, Phasen, Zeitprüfung, Übernehmen,
   Methoden-Datei in der Einrichtung. Screenshots der drei Schritte landen in SCREENSHOTS (Standard: Systemtemp-Ordner des Laufs).
   Aufruf: BASE=http://127.0.0.1:4173/ node tests/smoke-konfigurator.mjs */
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const SCREENSHOTS = process.env.SCREENSHOTS || '';
const roh = fs.readFileSync(new URL('./fixtures/testdaten.json', import.meta.url));
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + was); };

const b = await chromium.launch();
const kontext = await b.newContext({viewport: {width: 1300, height: 900}, deviceScaleFactor: 2});
const p = await kontext.newPage();
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
await p.route(u => !u.href.startsWith(BASE), r => r.abort()); /* offline: alles muss gebündelt sein */
const foto = async (name) => { if (SCREENSHOTS) await p.locator('#dlg').screenshot({path: path.join(SCREENSHOTS, name)}); };

/* Testdaten einspielen (wie im Rauchtest der Sicherung) */
await p.goto(BASE + '#planung'); await p.waitForTimeout(800);
if (await p.locator('dialog.willkommen[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); } /* „Später“ */
await p.click('header [data-act=einst]'); await p.waitForTimeout(200);
await p.click('#einstNav [data-v=daten]'); await p.waitForTimeout(150);
await p.setInputFiles('#bkFile', {name: 'b.json', mimeType: 'application/json', buffer: roh}); await p.waitForTimeout(300);
await p.click('[data-act=bkRestore]'); await p.waitForTimeout(700);
await p.click('[data-act=einstZu]'); await p.waitForTimeout(150);

/* Sequenz für 9a erzeugen (wie im Rauchtest), danach Stunde 3 im Modus „Stunde bearbeiten“ öffnen */
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(400);
await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]');
await p.waitForTimeout(500);
const stundeBearbeiten = async () => {
  await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
  await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
  await p.locator('main [data-act=itEdit]').nth(2).evaluate(x => x.click()); await p.waitForTimeout(300);
};
const oeffneKi = async () => { await p.locator('#dlg button:has-text("Mit KI erstellen")').click(); await p.waitForTimeout(150); };
/* textContent statt innerText: die Kopfzeile ist per CSS in Großbuchstaben */
const titel = () => p.locator('#dlg .kp-top').textContent().catch(() => '');
const antwortMit = obj => '```json\n' + JSON.stringify(obj) + '\n```';

await stundeBearbeiten();
pruefe(await p.locator('#dlg textarea[aria-label="Text für Einstieg"]').count() === 1, 'Stunde bearbeiten ist offen');
const minuten = Number(String(await p.locator('#dlg #sp-summe').innerText()).match(/\/ (\d+) Min/)?.[1]) || 45;

/* 1. Knopf im Fußbereich öffnet Schritt 1 im selben Modal */
await foto('ausgangsfenster.png');
await oeffneKi();
pruefe((await titel()).includes('Schritt 1 von 3') && await p.locator('#dlg #kp-ideen').count() === 1, 'Knopf „Mit KI erstellen“ öffnet Schritt 1 im selben Fenster');
pruefe(await p.locator('#dlg #kp-weiter').isEnabled(), 'Weiter in Schritt 1 ist aktiv');
const gz = await p.locator('#dlg .kp-gz .kp-ok').innerText();
pruefe(gz.includes(`${minuten} Min.`), `Gesamtzeit ${gz} stimmt mit der Stunde überein`);
await p.fill('#dlg #kp-ideen', 'Start mit einem kaputten Datenbankbeispiel, dann selbst Tabellen ausprobieren lassen');
await foto('schritt-1-ideen.png');

/* 2. Balken springt, Weiter ohne Antwort ist gesperrt */
await p.locator('#dlg .kp-bar[data-n="2"]').click(); await p.waitForTimeout(120);
pruefe((await titel()).includes('Schritt 2 von 3') && await p.locator('#dlg .kp-bar.on').count() === 2, 'Klick auf Balken 2 springt zu Schritt 2, zwei Balken in Akzentfarbe');
pruefe(await p.locator('#dlg #kp-weiter').isDisabled(), 'Weiter ist ohne KI-Antwort deaktiviert');
pruefe(await p.locator('#dlg #kp-ideen').count() === 0 && await p.locator('#dlg button:has-text("Prompt erstellen")').count() === 1, 'Schritt 2 zeigt „Prompt erstellen“, nicht den Prompt');
await foto('schritt-2-prompt.png');
await p.locator('#dlg .kp-bar[data-n="1"]').click(); await p.waitForTimeout(100);
pruefe(await p.inputValue('#dlg #kp-ideen') === 'Start mit einem kaputten Datenbankbeispiel, dann selbst Tabellen ausprobieren lassen', 'Zurück zu Schritt 1 behält die Ideen');
await p.locator('#dlg .kp-bar[data-n="2"]').click(); await p.waitForTimeout(100);

/* 3. Kaputte Antwort: Fehler in Klartext, Übernehmen aus */
await p.fill('#dlg #kp-antwort', '```json\n{"phasen":[{"name":"Einstieg",}]\n```');
await p.locator('#dlg #kp-weiter').click(); await p.waitForTimeout(120);
pruefe((await p.locator('#dlg .kp-fehler').innerText()).includes('nicht lesbar') && await p.locator('#dlg #kp-weiter').isDisabled(), 'Kaputtes JSON: Fehler in Schritt 3, Übernehmen ist aus');

/* 4. Falsche Summe: Zu viel bleibt rot, Übernehmen aus */
const zuViel = {phasen: [{name: 'Einstieg', minuten: 10, sozialform: 'Plenum', ziel: 'Vorwissen aktivieren', methode: 'Impuls', ablauf: ['Datenbankbeispiel zeigen'], material: 'Beamer', ergebnis: 'Tafelnotiz'}, {name: 'Erarbeitung', minuten: minuten, sozialform: 'Einzelarbeit', ziel: 'Tabellen verstehen', methode: 'PRIMM', ablauf: ['Vorhersage notieren', 'Ausführen'], material: 'Arbeitsblatt', ergebnis: 'Skizze'}]};
await p.locator('#dlg .kp-bar[data-n="2"]').click(); await p.waitForTimeout(100);
await p.fill('#dlg #kp-antwort', antwortMit(zuViel));
await p.locator('#dlg #kp-weiter').click(); await p.waitForTimeout(120);
const statusRot = await p.locator('#dlg .kp-status.kp-rot').count();
pruefe(statusRot === 1 && (await p.locator('#dlg .kp-status').innerText()).includes('Zu viel') && await p.locator('#dlg #kp-weiter').isDisabled(), 'Falsche Summe: Abweichung in Rot, Übernehmen bleibt aus');

/* 5. Passende Antwort: Phasen erscheinen, Übernehmen aktiv */
const passend = {phasen: [{name: 'Einstieg', minuten: 10, sozialform: 'Plenum', ziel: 'Vorwissen aktivieren', methode: 'Impuls', ablauf: ['Datenbankbeispiel zeigen', 'Frage stellen'], material: 'Beamer, Datei kaputt_db.sql', ergebnis: 'Tafelnotiz: Redundanz'}, {name: 'Erarbeitung', minuten: minuten - 10, sozialform: 'Einzelarbeit', ziel: 'Tabellen verstehen', methode: 'PRIMM', ablauf: ['Vorhersage notieren', 'Ausführen', 'Schlüssel ergänzen'], material: 'Arbeitsblatt 1', ergebnis: 'Eigene Skizze'}]};
await p.locator('#dlg .kp-bar[data-n="2"]').click(); await p.waitForTimeout(100);
await p.fill('#dlg #kp-antwort', antwortMit(passend));
await p.locator('#dlg #kp-weiter').click(); await p.waitForTimeout(150);
pruefe((await titel()).includes('Schritt 3 von 3') && await p.locator('#dlg .kp-ph').count() === 2 && await p.locator('#dlg #kp-weiter').isEnabled(), 'Gültige Antwort: zwei Phasen, Übernehmen aktiv');
pruefe((await p.locator('#dlg #kp-weiter').innerText()).trim() === 'Übernehmen', 'Der letzte Schritt heißt „Übernehmen“');
pruefe((await p.locator('#dlg .kp-sum').innerText()).startsWith('Summe:'), 'Summenzeile unter den Phasen');
await foto('schritt-3-pruefen.png');
await p.locator('#dlg .kp-ph').nth(1).locator('summary').click(); await p.waitForTimeout(80);
await foto('schritt-3-zugeklappt-offen.png');

/* 6. Übernehmen trägt die Phasen in den Entwurf, erst „Speichern“ schreibt */
await p.locator('#dlg #kp-weiter').click(); await p.waitForTimeout(200);
pruefe(await p.locator('#dlg #sp-form').count() === 1 && await p.inputValue('#dlg textarea[aria-label="Text für Einstieg"]') === 'Datenbankbeispiel zeigen\nFrage stellen', 'Übernehmen: Ablauf steht im Bearbeiten-Fenster');
await p.locator('#dlg button:text("Speichern")').first().click(); await p.waitForTimeout(600);
pruefe(!(await p.locator('#dlg').evaluate(d => d.open)), 'Speichern schließt das Fenster');

/* 7. Abbrechen verwirft nur den Konfigurator */
await stundeBearbeiten();
await oeffneKi();
await p.locator('#dlg .kp-abbr').click(); await p.waitForTimeout(150);
pruefe(await p.locator('#dlg #sp-form').count() === 1 && await p.locator('#dlg .kp-top').count() === 0, 'Abbrechen im Konfigurator bringt das Bearbeiten-Fenster zurück');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
pruefe(!(await p.locator('#dlg').evaluate(d => d.open)), 'Escape schließt das Bearbeiten-Fenster ohne Rückfrage, wenn nichts geändert wurde');

/* 8. Methoden-Datei: ohne Datei führt der Link zur Einrichtung › Fächer, dort lässt sich die Datei pflegen */
await stundeBearbeiten();
await oeffneKi();
const fachName = (await p.locator('#dlg .kp-methode b').innerText()).trim();
pruefe((await p.locator('#dlg .kp-methode').innerText()).includes('Keine Methoden-Datei hinterlegt'), `Ohne Methoden-Datei steht der Hinweis bei ${fachName}`);
await p.locator('#dlg button:has-text("Einrichtung › Fächer")').click(); await p.waitForTimeout(400);
pruefe(await p.evaluate(() => location.hash) === '#einrichtung', 'Link führt zur Einrichtung');
await p.click('#einTabs [data-v=lehrplan]'); await p.waitForTimeout(250);
const det = p.locator('#lstMethoden details.meth', {has: p.locator(`.meth-n:text-is("${fachName}")`)}).first();
await det.locator('summary').click(); await p.waitForTimeout(80);
const methodenText = 'PRIMM: Predict, Run, Investigate, Modify, Make.\nThink-Pair-Share: erst allein, dann zu zweit.';
await det.locator('textarea').fill(methodenText);
await det.locator('[data-methsave]').click(); await p.waitForTimeout(300);
pruefe((await det.locator('.meth-s').innerText()).includes('Zeichen'), 'Methoden-Datei gespeichert, Status zeigt die Zeichen');
await p.reload(); await p.waitForTimeout(800);
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
await stundeBearbeiten();
await oeffneKi();
pruefe((await p.locator('#dlg .kp-methode').innerText()).includes('wird dem Prompt beigelegt'), 'Mit Methoden-Datei: Zeile „wird dem Prompt beigelegt“');
await p.locator('#dlg .kp-link', {hasText: 'Ansehen'}).click(); await p.waitForTimeout(120);
pruefe((await p.inputValue('#dlg textarea[readonly]')) === methodenText, '„Ansehen“ zeigt die Methoden-Datei nur lesend');
await foto('schritt-1-methoden.png');

await b.close();
const ohneFehler = jsFehler.length === 0;
pruefe(ohneFehler, `keine Fehler im Browser ${ohneFehler ? '' : '(' + jsFehler.join('; ') + ')'}`);
if (fehler.length) { console.log('\n' + fehler.length + ' Prüfung(en) fehlgeschlagen.'); process.exit(1); }
console.log('\nKonfigurator-Rauchtest bestanden.');
