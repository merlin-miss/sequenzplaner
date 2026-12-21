/* Rauchtest am Handy (iPhone 13, 390 px) und Einstieg einer neuen Lehrkraft in einem beliebigen Fach (Deutsch):
   leere App → Assistent „Klasse anlegen und planen“ (Klasse mit Stundenplan, Lehrplan und Themen, Leistungsnachweise) → Sequenz → Woche.
   Prüft in jeder Ansicht: kein seitliches Überlaufen, nichts Festgepinntes außer Kopfzeile und Meldungen,
   gestapelte Tabellen füllen ihre Karte, keine JavaScript-Fehler.
   Aufruf über npm run test:smoke (Web-App-Vorschau auf Port 4174). */
import {chromium, devices} from 'playwright';

const BASE = process.env.BASE_PWA || 'http://127.0.0.1:4174/';
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + was); };

const b = await chromium.launch();
const ctx = await b.newContext({...devices['iPhone 13']});
const p = await ctx.newPage();
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());

/* Layoutprüfung der gerade sichtbaren Ansicht */
const layout = () => p.evaluate(() => {
  const W = innerWidth, schlecht = [];
  const sichtbar = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('dialog:not([open])'); };
  for (const e of document.querySelectorAll('body *')) {
    if (!sichtbar(e)) continue;
    const r = e.getBoundingClientRect(); if (r.right <= W + 1) continue;
    let a = e.parentElement, geklemmt = false;
    while (a && a !== document.body) { if (getComputedStyle(a).overflowX !== 'visible') { geklemmt = true; break; } a = a.parentElement; }
    if (!geklemmt) schlecht.push(`ragt über den Rand: ${e.tagName}.${e.className}`);
  }
  for (const e of document.querySelectorAll('body *')) {
    const pos = getComputedStyle(e).position;
    if ((pos === 'sticky' || pos === 'fixed') && sichtbar(e) && !e.closest('dialog') && !/\b(top|toast|ktip)\b/.test(e.className)) schlecht.push(`festgepinnt: ${e.tagName}.${e.className}`);
  }
  for (const t of document.querySelectorAll('table.stack')) {
    if (!sichtbar(t)) continue;
    const el = t.parentElement, cs = getComputedStyle(el), inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const zelle = t.querySelector('tbody tr:not(.mh) td:not([colspan])');
    const w = zelle ? zelle.getBoundingClientRect().width : t.getBoundingClientRect().width;
    if (w < inner - 2) schlecht.push(`schmale Tabelle: ${t.id || t.className} (Zelle ${Math.round(w)} von ${Math.round(inner)})`);
  }
  if (document.documentElement.scrollWidth > W) schlecht.push(`Seite breiter als der Bildschirm (${document.documentElement.scrollWidth} > ${W})`);
  return schlecht;
});
const location_ok = h => h === '#planung';
const ansicht = async (name, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(500); const l = await layout(); pruefe(!l.length, `Handy-Layout: ${name}${l.length ? ' – ' + l.join('; ') : ''}`); };

/* Erster Start: das Willkommensfenster erscheint von selbst, auch am Handy ohne Überlaufen */
await p.goto(BASE + '#planung'); await p.waitForSelector('dialog.willkommen[open]', {timeout: 4000}).catch(() => {}); await p.waitForTimeout(300);
pruefe(await p.locator('dialog.willkommen').evaluate(d => d.open), 'Willkommensfenster am Handy sichtbar');
for (const [name, klick] of [['Willkommen', null], ['Willkommen: Lehrplan importieren', '[data-wk=lp]'], ['Willkommen: Sicherung wiederherstellen', '[data-wk=bk]']]) {
  if (klick) { if (await p.locator('[data-wk=wahl]').count()) await p.locator('[data-wk=wahl]').first().click(); await p.click(klick); await p.waitForTimeout(150); }
  const l = await layout(); pruefe(!l.length, `Handy-Layout: ${name}${l.length ? ' – ' + l.join('; ') : ''}`);
}
await p.click('[data-wk=spaeter]'); await p.waitForTimeout(200);
pruefe(!await p.locator('dialog.willkommen').evaluate(d => d.open) && await p.locator('.wk-hinweis').count() === 1, '„Später“ schließt das Fenster, in der Planung bleibt der Hinweis');
await ansicht('Planung leer', 'planung');

/* Assistent „Klasse anlegen und planen“: Deutsch, Klasse 8a, Stundenplan, Lehrplan, Themen, Leistungsnachweise, Sequenz */
const dlgLayout = async name => { const l = await layout(); pruefe(!l.length, `Handy-Layout: ${name}${l.length ? ' – ' + l.join('; ') : ''}`); };
const titel = () => p.locator('#dlg .wzkopf').textContent();
await p.click('.wk-hinweis [data-act=willkommen]'); await p.waitForTimeout(200); await p.click('[data-wk=neu]'); await p.waitForTimeout(300);
pruefe(await p.locator('#dlg').evaluate(d => d.open) && (await titel()).includes('Klasse anlegen und planen') && (await titel()).includes('1 von 4'), 'Assistent, Schritt 1 von 4 geöffnet');
pruefe(await p.locator('#f-fach option').count() > 10, 'Fächerliste enthält viele Fächer, nicht nur WR und Inf');
await p.selectOption('#f-fach', 'D'); await p.fill('#f-jgst', '8'); await p.fill('#f-name', ''); /* Standard ist „a“ (8a) */
pruefe(!await p.locator('#f-fachNeu').isVisible(), 'Feld „Name des neuen Fachs“ nur bei „Anderes Fach“ sichtbar');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(300);
pruefe((await titel()).includes('1 von 4') && await p.locator('#f-name.ungueltig').count() === 1 && (await p.locator('#f-name + .fehl').innerText()).includes('Namen'), 'fehlender Klassenname: Feld umrandet, Hinweis am Feld, Dialog bleibt offen');
pruefe(await p.locator('#dlg fieldset[data-k=slots].ungueltig').count() === 1, 'ohne Stundenplan geht es nicht weiter, Stundenplan ist markiert');
await p.locator('#f-name').scrollIntoViewIfNeeded();
pruefe(await p.evaluate(() => { const r = document.getElementById('f-name').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'fehlendes Feld liegt im sichtbaren Bereich');
await p.fill('#f-name', 'a'); pruefe(await p.locator('#f-name + .fehl').count() === 0 && await p.locator('#f-name.ungueltig').count() === 0, 'Fehlermarkierung verschwindet bei Eingabe');
for (const s of ['1-1', '3-2', '4-3']) await p.locator(`#dlg label[title="${['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][s[0]]} ${s[2]}. Stunde"]`).first().click();
await dlgLayout('Assistent Schritt 1');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('2 von 4'), 'Assistent, Schritt 2 (Lehrplan)');
pruefe((await p.locator('#dlg .lpkarte').innerText()).includes('Noch kein Lehrplan') && !(await p.locator('#dlg textarea[name=lehrplanText]').isVisible()), 'Schritt 2: ohne gespeicherten Lehrplan steht die Karte da, das Textfeld ist hinter einem Knopf');
await p.click('#dlg [data-lpeinf]'); await p.waitForTimeout(150);
pruefe(await p.locator('#dlg textarea[name=lehrplanText]').isVisible(), 'Knopf „Lehrplantext einfügen“ zeigt das Textfeld');
await p.fill('#dlg textarea[name=lehrplanText]', 'kaputt ohne Gliederung');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(300);
pruefe((await titel()).includes('2 von 4') && (await p.locator('#dlg .fehl').innerText()).includes('Keine Lernbereiche'), 'Lehrplantext ohne Lernbereiche wird am Feld beanstandet');
await p.fill('#dlg textarea[name=lehrplanText]', 'Lernbereich 1: Sprache und Sprachgebrauch (ca. 20 Std.)\nKompetenzerwartungen\nDie Schülerinnen und Schüler\n● erkennen Satzglieder\nInhalte zu den Kompetenzen\n● Subjekt, Prädikat\nLernbereich 2: Lesen (ca. 10 Std.)\n● lesen Texte');
await p.fill('#dlg textarea[name=themenText]', '## Grammatik\nSatzglieder; 10\nZeichensetzung (6 Std.)\nErörterung 8 Std');
await dlgLayout('Assistent Schritt 2');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('3 von 4'), 'Assistent, Schritt 3 (Leistungsnachweise)');
pruefe(await p.inputValue('#f-sa') === '3' && await p.inputValue('#f-ka') === '0' && await p.inputValue('#f-ex') === '2', 'Schritt 3: Anzahlen nach der Fachregel für Deutsch vorbelegt');
await p.fill('#f-ka', '1');
await dlgLayout('Assistent Schritt 3');
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
pruefe((await titel()).includes('2 von 4') && (await p.inputValue('#dlg textarea[name=themenText]')).includes('Satzglieder') && (await p.inputValue('#dlg textarea[name=lehrplanText]')).includes('Lernbereich 1'), 'Zurück aus Schritt 3 behält Lehrplantext und Themen');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('3 von 4') && await p.inputValue('#f-ka') === '1', 'Geänderte Anzahl bleibt nach Zurück und Weiter erhalten');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('4 von 4') && (await p.locator('#dlg button[value=save]').innerText()).includes('Anlegen'), 'Assistent, Schritt 4 mit „Anlegen“');
const zs = await p.locator('#dlg .wzschritt[data-n="4"] .infol').innerText();
pruefe(zs.includes('8a') && zs.includes('Stunden') && zs.includes('1 Kurzarbeit je Halbjahr'), 'Schritt 4 fasst Klasse, Stunden und Leistungsnachweise zusammen');
await dlgLayout('Assistent Schritt 4');
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
pruefe((await titel()).includes('3 von 4') && await p.inputValue('#f-ka') === '1', 'Zurück aus Schritt 4 behält die Anzahlen');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(500);
pruefe(await p.locator('#toast').isVisible() && (await p.locator('#toast').innerText()).includes('angelegt'), 'Zusammenfassung „… angelegt“ bleibt nach „Anlegen und planen“ sichtbar');
await p.waitForTimeout(1000);
pruefe(location_ok(await p.evaluate(() => location.hash)), 'Assistent führt in die Planung');
/* Stunden nach Lehrplan aufbauen (eigener Knopf in der Planung), danach die Terminfrage bestätigen */
await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(500);
await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]'); await p.waitForTimeout(500);
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(500);
pruefe(await p.locator('#klList .kc').count() === 1, 'Klasse 8a (Deutsch) angelegt');
await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(500);
const tx = await p.locator('#sqBody').innerText();
pruefe(tx.includes('Satzglieder') && tx.includes('Zeichensetzung') && tx.includes('Sprache und Sprachgebrauch'), 'Sequenz mit eigenen Themen und eingefügtem Lehrplan erzeugt');
/* Leistungsnachweise der erzeugten Sequenz: im Dialog „Themen und Prüfungen ändern“ (zeigt die Konfiguration des gespeicherten Plans) */
const lnSumme = async (halbjahre = false) => {
  await p.click('[data-act=cfgOpen]'); await p.waitForTimeout(300);
  const t = (await p.locator('#lnBox .lnsum span').allTextContents()).join(' ');
  const hj = (await p.locator('#lnBox .lnh b').allTextContents()).join('+');
  await p.click('#dlg button[value=x]'); await p.waitForTimeout(200);
  return halbjahre ? hj : t;
};
const ln8a = await lnSumme();
pruefe(ln8a === '3 Schulaufgaben 2 Kurzarbeiten 4 Stegreifaufgaben', 'Schritt 3 geändert (Kurzarbeiten 1): die Sequenz hat 3 SA, 2 KA, 4 Ex, nicht die Fachregel: ' + await lnSumme());

/* spätere Klasse im selben Fach und derselben Jahrgangsstufe: Lehrplan ist schon da */
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
/* Stundenplan: zuerst Stunde 1 bis 6, weitere hinter einem Pfeil; belegte Stunden darunter halten ihn offen */
const mehr = p.locator('#dlg fieldset[data-k=slots] [data-planmehr]'), tief = () => p.locator('#dlg fieldset[data-k=slots] label[title="Mo 8. Stunde"]');
pruefe(await mehr.isVisible() && await p.locator('#dlg fieldset[data-k=slots] label[title="Mo 6. Stunde"]').isVisible() && !(await tief().isVisible()) && (await mehr.getAttribute('aria-expanded')) === 'false', 'Assistent: Stundenplan zeigt zuerst 1 bis 6, dahinter ein Pfeil');
await mehr.click(); await p.waitForTimeout(150);
pruefe(await tief().isVisible() && (await mehr.getAttribute('aria-expanded')) === 'true', 'Pfeil klappt die Stunden 7 bis 10 auf');
await tief().click(); await mehr.click(); await p.waitForTimeout(150);
pruefe(await tief().isVisible(), 'Pfeil klappt nicht zu, solange unten Stunden angekreuzt sind');
await tief().click(); await mehr.click(); await p.waitForTimeout(150);
pruefe(!(await tief().isVisible()), 'Pfeil klappt wieder zu');
await p.selectOption('#f-fach', 'D'); await p.fill('#f-jgst', '8'); await p.fill('#f-name', 'b');
await p.locator('#dlg label[title="Fr 4. Stunde"]').first().click();
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
const st = await p.locator('#dlg .lpkarte').innerText();
pruefe(st.includes('ist gespeichert') && st.includes('Sprache und Sprachgebrauch') && !(await p.locator('#dlg textarea[name=lehrplanText]').isVisible()) && await p.locator('#dlg [data-lpbearb]').count() === 1, 'Schritt 2 meldet den schon gespeicherten Lehrplan mit Stift zum Bearbeiten');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(1500);
await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(500);
/* Stunden nach Lehrplan aufbauen, danach die Terminfrage bestätigen */
await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]'); await p.waitForTimeout(500);
pruefe((await p.locator('#sqBody').innerText()).includes('Sprache und Sprachgebrauch'), 'Klasse 8b nutzt den gespeicherten Lehrplan ohne erneute Eingabe');
/* Stunden verteilen am Handy: Titel und Etikett sichtbar, Markierung „noch nicht verteilt“, Fenster und Popover passen auf den Bildschirm */
{
  const pille = p.locator('.seq .vt:visible').first();
  pruefe(await p.locator('.seq .pl-th:visible').first().evaluate(e => e.getBoundingClientRect().width) > 80, 'Handy: Stundenthema in der Planung hat Platz (Spalte rutscht nicht weg)');
  pruefe(await pille.count() === 1, 'Handy: „noch nicht verteilt“ steht an den neuen Stunden');
  await pille.scrollIntoViewIfNeeded(); await pille.click(); await p.waitForTimeout(300);
  const dr = await p.locator('dialog.vtdlg[open]').boundingBox();
  pruefe(!!dr && dr.x >= 0 && dr.x + dr.width <= 391 && dr.y >= 0 && dr.y + dr.height <= 845, 'Handy: Fenster „Stunden verteilen“ passt auf den Bildschirm');
  await p.locator('.vt-c').first().click(); await p.locator('.vt-s').first().click(); await p.waitForTimeout(100);
  pruefe(await p.locator('.vt-s').first().locator('.vt-x').count() === 1, 'Handy: Inhalt antippen, dann Stunde antippen legt ihn in die Stunde');
  await p.click('[data-sw=vtAb]'); await p.waitForTimeout(200);
  await p.locator('[data-sw=lnPop]').scrollIntoViewIfNeeded(); await p.click('[data-sw=lnPop]'); await p.waitForTimeout(300);
  const pr = await p.locator('.vp').boundingBox();
  pruefe(!!pr && pr.x >= 0 && pr.x + pr.width <= 391 && pr.y >= 0 && pr.y + pr.height <= 845, 'Handy: Popover „Leistungsnachweis hinzufügen“ passt auf den Bildschirm');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  pruefe(await p.locator('.vp').count() === 0, 'Handy: Esc schließt das Popover');
}
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#einTabs [data-v=lehrplan]'); await p.waitForTimeout(300);
await p.click('[data-act=lpNeu]'); await p.waitForTimeout(300);
pruefe((await p.locator('#dlg [data-lplink]').innerText()).includes('Mac- und Windows-App') && !(await p.locator('#f-lplink').count()), 'Lehrplan einfügen: Link-Laden nur als Hinweis auf die Desktop-App (Web-App)');
await p.selectOption('#f-fach', 'M'); await p.fill('#f-jgst', '9');
await p.fill('#f-text', 'Lernbereich 1: Zahlen (ca. 15 Std.)\n● rechnen\nLernbereich 2: Geometrie (ca. 25 Std.)\n● zeichnen');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await p.locator('#dlg').innerText()).includes('2 Lernbereiche erkannt') && (await p.locator('#dlg').innerText()).includes('ca. 25 Std.'), 'Lehrplan-Vorschau zeigt erkannte Lernbereiche');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(600);
pruefe(await p.locator('#lpListe .fl-fach[data-fach=M]').count() === 1, 'Lehrplan für Mathematik 9 gespeichert');
/* KI-Prompt für den Lehrplan */
await p.evaluate(() => { window.__prompt = ''; Object.defineProperty(navigator, 'clipboard', {value: {writeText: async t => { window.__prompt = t; }}, configurable: true}); });
await p.click('[data-act=lpPrompt][data-v=leer]'); await p.waitForTimeout(300);
pruefe((await p.locator('#dlg').innerText()).includes('KI-Prompt für den Lehrplan'), 'Lehrplan-Seite: Mini-Popup fragt Fach und Jahrgangsstufe ab');
await p.selectOption('#f-fach', 'M');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(200);
pruefe((await p.evaluate(() => window.__prompt)) === '' && await p.locator('#dlg').evaluate(d => d.open), 'Mini-Popup: ohne Jahrgangsstufe wird nichts kopiert und der Dialog bleibt offen');
await p.fill('#f-jgst', '8');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(300);
const pp = await p.evaluate(() => window.__prompt);
pruefe(pp.includes('- Fach: Mathematik') && pp.includes('- Jahrgangsstufe: 8') && !pp.includes('eintragen]') && !(await p.locator('#dlg').evaluate(d => d.open)), 'Mini-Popup: Prompt ohne Platzhalter in der Zwischenablage, Dialog schließt');
await p.click('[data-act=lpNeu]'); await p.waitForTimeout(300);
await p.selectOption('#f-fach', 'M'); await p.fill('#f-jgst', '7');
await p.click('#dlg [data-lpprompt]'); await p.waitForTimeout(200);
const pr = await p.evaluate(() => window.__prompt);
pruefe(pr.includes('- Fach: Mathematik') && pr.includes('- Jahrgangsstufe: 7') && pr.includes('Lernbereich 1:'), 'Dialog „Lehrplan einfügen“: KI-Prompt passt zu Fach und Jahrgangsstufe');
await p.click('#dlg button[value=x]'); await p.waitForTimeout(200);
/* Klasse anlegen öffnet denselben Assistenten; der Lehrplan-Hinweis in Schritt 2 folgt Fach und Jahrgangsstufe aus Schritt 1 */
await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
const kcVorher = await p.locator('#klList .kc').count();
await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
pruefe((await p.locator('#dlg .wzkopf').textContent()).includes('Klasse anlegen und planen') && (await p.locator('#dlg .wzkopf').textContent()).includes('1 von 4'), 'Klasse anlegen öffnet den Assistenten (Schritt 1 von 4)');
await p.selectOption('#f-fach', 'M'); await p.fill('#f-jgst', '9'); await p.fill('#f-name', 'x');
await p.locator('#dlg label[title="Mo 2. Stunde"]').first().click();
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
const lp9 = await p.locator('#dlg .lpkarte').innerText();
pruefe(lp9.includes('ist gespeichert') && lp9.includes('Zahlen') && lp9.includes('Geometrie') && !(await p.locator('#dlg textarea[name=lehrplanText]').isVisible()), 'Klasse anlegen: Schritt 2 meldet „Lehrplan gespeichert“ für Mathematik 9 mit seinen Lernbereichen');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('3 von 4'), 'Mit gespeichertem Lehrplan geht „Weiter“ ohne jede Eingabe');
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
pruefe((await titel()).includes('2 von 4'), 'Zurück aus Schritt 3 führt wieder in Schritt 2');
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
pruefe(await p.inputValue('#f-name') === 'x' && await p.locator('#dlg input[name=slots]:checked').count() === 1, 'Zurück zu Schritt 1 behält Name und Stundenplan');
await p.fill('#f-jgst', '5');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await p.locator('#dlg .lpkarte').innerText()).includes('Noch kein Lehrplan'), 'Klasse anlegen: Karte wechselt mit der Jahrgangsstufe');
await p.evaluate(() => { window.__prompt = ''; });
await p.click('#dlg [data-lpprompt]'); await p.waitForTimeout(200);
pruefe((await p.evaluate(() => window.__prompt)).includes('- Jahrgangsstufe: 5'), 'Klasse anlegen: KI-Prompt folgt der gewählten Jahrgangsstufe');
await p.click('#dlg button[value=x]'); await p.waitForTimeout(300);
pruefe(await p.locator('#klList .kc').count() === kcVorher, 'Abbrechen in Schritt 2 legt keine Klasse an');
/* selbst eingetragene Themen als Lehrplan übernehmen */
const anlegen = async (name, jgst, themen, fach = 'M') => {
  await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
  await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
  await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
  await p.selectOption('#f-fach', fach); await p.fill('#f-jgst', jgst); await p.fill('#f-name', name.slice(jgst.length));
  await p.locator('#dlg label[title="Mi 5. Stunde"]').first().click();
  await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
  if (themen) await p.fill('#dlg textarea[name=themenText]', themen);
};
await anlegen('6a', '6', 'Brüche; 10\nDezimalzahlen; 8');
for (let i = 0; i < 3; i++) { await p.click('#dlg button[value=save]'); await p.waitForTimeout(i === 2 ? 1200 : 400); }
await anlegen('6b', '6');
pruefe((await p.locator('#dlg .lpkarte').innerText()).includes('Noch kein Lehrplan'), 'Klasse anlegen: eigene Themen ersetzen keinen Lehrplan');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
const zs6b = await p.locator('#dlg .infol').innerText();
pruefe((await titel()).includes('4 von 4') && zs6b.includes('2 eigene Themen werden übernommen') && !zs6b.includes('Noch keine Themen'), 'Schritt 4 nennt die schon gespeicherten eigenen Themen, die in die Sequenz kommen');
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
await p.click('#dlg button:has-text("Zurück")'); await p.waitForTimeout(400);
await p.click('#dlg button[value=x]'); await p.waitForTimeout(200);
/* Wirtschaft und Recht 9 mit nur eigenen Themen: im Assistenten als Lehrplan übernehmen */
await anlegen('9a', '9', 'Markt und Preis; 10\nKaufvertrag; 12', 'WR');
for (let i = 0; i < 3; i++) { await p.click('#dlg button[value=save]'); await p.waitForTimeout(i === 2 ? 1200 : 400); }
await anlegen('9b', '9', null, 'WR');
pruefe((await p.locator('#dlg .lpkarte').innerText()).includes('Noch kein Lehrplan') && await p.locator('#dlg [data-lpwandeln]').count() === 0, 'Wirtschaft und Recht 9: nur eigene Themen, noch kein Lehrplan');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await titel()).includes('3 von 4'), 'Nach „Als Lehrplan übernehmen“ geht es mit Schritt 3 weiter');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await p.locator('#dlg .infol').innerText()).includes('2 eigene Themen werden übernommen'), 'Schritt 4 nennt die eigenen Themen');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(1200);
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#einTabs [data-v=lehrplan]'); await p.waitForTimeout(300);
const wr9 = p.locator('#lpListe .fl-fach', {hasText: 'Wirtschaft und Recht'}).locator('.fl-eintrag', {hasText: 'Jahrgangsstufe 9'});
pruefe(await wr9.count() === 1 && (await wr9.innerText()).includes('selbst eingetragen'), 'Anlegen und planen macht die eigenen Themen nicht zum Lehrplan');
/* Fach ohne Lehrplan (Deutsch 10): drei Wege, Sequenz einer anderen Klasse übernehmen überspringt Schritt 3 */
await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
await p.selectOption('#f-fach', 'D'); await p.fill('#f-jgst', '10'); await p.fill('#f-name', 'a');
await p.locator('#dlg label[title="Do 1. Stunde"]').first().click();
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe((await p.locator('#dlg .lpkarte').innerText()).includes('Noch kein Lehrplan') && (await p.locator('#dlg [data-lpeinf]').innerText()).includes('Lehrplantext einfügen') && await p.locator('#dlg [data-lpprompt]').isVisible(), 'Ohne Lehrplan: Weg „Lehrplantext einfügen“ mit „KI-Prompt kopieren“');
pruefe(await p.locator('#f-von').count() === 0 && await p.locator('#dlg .lpkarte').innerText().then(t => !t.includes('Sequenz')), 'Ohne Lehrplan: keine Sequenz-Auswahl (Entwurf)');
pruefe(await p.locator('#dlg textarea[name=themenText]').isVisible() && (await p.locator('label[for=f-themenText]').innerText()) === 'Themen', 'Ohne Lehrplan: Feld „Themen“');
await dlgLayout('Assistent Schritt 2 ohne Lehrplan');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(1200);
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#einTabs [data-v=lehrplan]'); await p.waitForTimeout(300);
/* Lehrpläne weitergeben: auswählen, kopieren, bei jemand anderem einspielen */
await p.evaluate(() => { window.__kopie = ''; Object.defineProperty(navigator, 'clipboard', {value: {writeText: async t => { window.__kopie = t; }}, configurable: true}); });
pruefe(await p.locator('[data-act=lpExp][data-v=datei]').count() === 1 && !(await p.locator('[data-act=lpExp][data-v=datei]').isDisabled()), 'Export ist ohne Auswahl sichtbar und nicht gesperrt');
await p.locator('#lpListe .fl-cb').first().click(); await p.waitForTimeout(150);
pruefe(await p.locator('[data-act=lpExp][data-v=datei]').count() === 1 && !(await p.locator('[data-act=lpExp][data-v=datei]').isDisabled()), 'Auswahl: Export-Knopf ist da');
await p.click('[data-act=lpAlle]'); await p.waitForTimeout(150);
pruefe(await p.locator('#lpListe .fl-cb:checked').count() === await p.locator('#lpListe .fl-cb').count(), '„Alle auswählen“ wählt jeden Lehrplan');
const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}).catch(() => null), p.click('[data-act=lpExp][data-v=datei]')]);
pruefe(!!dl && dl.suggestedFilename().endsWith('.sqlehrplan.json'), 'Export als Datei: ' + (dl ? dl.suggestedFilename() : 'kein Download'));
await p.click('[data-act=lpExp][data-v=kopie]'); await p.waitForTimeout(300);
const kopie = JSON.parse(await p.evaluate(() => window.__kopie));
pruefe(kopie.format === 'sequenzplaner-lehrplaene' && kopie.themen.some(t => t.fach === 'M' && t.jgst === 9 && t.lehrplan), 'Kopierter Export enthält die Lehrpläne');
const fremd = {...kopie, faecher: [{k: 'ZZZ', n: 'Zeichnen'}], kurse: [], themen: kopie.themen.filter(t => t.fach === 'M' && t.jgst === 9 && t.lehrplan).map(t => ({...t, id: t.id.replace('-M-', '-ZZZ-'), fach: 'ZZZ'}))};
await p.setInputFiles('#thFile', {name: 'zeichnen.sqlehrplan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fremd))}); await p.waitForTimeout(700);
pruefe((await p.locator('#lpListe').innerText()).includes('Zeichnen') && (await p.locator('#lstFaecher').innerText()).includes('Zeichnen'), 'Eingespielte Datei legt unbekanntes Fach und dessen Lehrplan an');
await p.locator('#lpListe .fl-fach[data-fach=ZZZ] .fl-eintrag').locator('.fl-cb').click(); await p.waitForTimeout(150);
pruefe(!(await p.locator('[data-act=lpExp][data-v=datei]').isDisabled()), 'Eingespielter Lehrplan lässt sich wieder auswählen');

/* Gespeicherte Lehrpläne: ansehen, Lernbereiche ändern, löschen (jeweils mit Rückfrage) */
const lvZ = () => p.locator('#lpListe .fl-fach[data-fach=ZZZ] .fl-eintrag');
const lvLb = () => p.locator('#dlg details.lv-lb');
pruefe(await p.locator('#lpListe .fl-eintrag').count() >= 2 && await lvZ().count() === 1 && await lvZ().locator('input[type=checkbox]').count() === 1 && await p.locator('#lvListe').count() === 0, 'Ein Bereich „Gespeicherte Lehrpläne“: Häkchen zum Weitergeben und Auge/Mülltonne in derselben Zeile');
pruefe(await lvZ().locator('[data-lv=auf]').count() === 1 && await lvZ().locator('[data-lv=weg]').count() === 1 && await lvZ().locator('[data-lv=bearb]').count() === 0, 'Zeile hat Auge und Mülltonne, aber keinen Stift');
await lvZ().locator('[data-lv=auf]').click(); await p.waitForTimeout(250);
pruefe(await lvLb().count() === 2 && await p.locator('#dlg details.lv-lb[open]').count() === 0 && (await p.locator('#dlg').innerText()).includes('Zeichnen'), 'Auge öffnet den Lehrplan mit zugeklappten Lernbereichen');
await p.click('#dlg [data-lv=alle]'); await p.waitForTimeout(100);
pruefe(await p.locator('#dlg details.lv-lb[open]').count() === 2 && (await p.locator('#dlg').innerText()).includes('rechnen'), '„Alle aufklappen“ zeigt Kompetenzen und Inhalte');
await lvLb().first().locator('[data-lv=bearb]').click(); await p.waitForTimeout(200);
await p.fill('#lv-t', 'Zahlen neu'); await p.fill('#lv-s', '12'); await p.fill('#lv-k', 'erste\nzweite');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
const lvT = await p.locator('#dlg').innerText();
pruefe(lvT.includes('Zahlen neu') && lvT.includes('ca. 12 Std.') && await lvLb().count() === 2, 'Lernbereich ändern: Titel und Stunden stehen sofort im Dialog');
await p.click('#dlg [data-lv=neu]'); await p.waitForTimeout(200);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(200);
pruefe((await p.locator('#dlg h3').innerText()).includes('Neuer Lernbereich'), 'Neuer Lernbereich ohne Titel wird nicht gespeichert');
await p.fill('#lv-t', 'Statistik'); await p.fill('#lv-s', '8');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe(await lvLb().count() === 3 && (await p.locator('#dlg').innerText()).includes('Statistik'), 'Neuer Lernbereich erscheint als dritter');
await lvLb().nth(2).locator('[data-lv=lbweg]').click(); await p.waitForTimeout(200);
pruefe((await p.locator('#dlg').innerText()).includes('wirklich löschen') && (await p.locator('#dlg').innerText()).includes('Statistik'), 'Lernbereich löschen fragt nach');
await p.click('#dlg [data-lv=nein]'); await p.waitForTimeout(250);
pruefe(await lvLb().count() === 3, 'Abbrechen lässt den Lernbereich stehen');
await lvLb().nth(2).locator('[data-lv=lbweg]').click(); await p.waitForTimeout(200);
await p.click('#dlg [data-lv=ja]'); await p.waitForTimeout(400);
pruefe(await lvLb().count() === 2 && !(await p.locator('#dlg').innerText()).includes('Statistik'), '„Ja, löschen“ entfernt den Lernbereich');
await p.click('#dlg [data-lv=text]'); await p.waitForTimeout(400);
pruefe((await p.locator('#f-text').inputValue()).includes('Lernbereich 1: Zahlen neu (ca. 12 Std.)') && (await p.locator('#f-text').inputValue()).includes('* erste'), 'Als Text bearbeiten: der Lehrplan steht im Einfüge-Format im Feld');
await p.fill('#f-text', (await p.locator('#f-text').inputValue()).replace('Zahlen neu', 'Zahlen per Text'));
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.click('#dlg button[value=save]'); await p.waitForTimeout(800);
pruefe((await p.locator('#dlg').innerText()).includes('Zahlen per Text') && await lvLb().count() === 2, 'Als Text gespeichert, danach wieder die Lehrplan-Ansicht');
await p.click('#dlg [data-lv=zu]'); await p.waitForTimeout(300);
pruefe((await lvZ().innerText()).includes('2 Lernbereiche') && !(await p.locator('#dlg').evaluate(d => d.open)), 'Schließen: die Liste ist aktuell');
await lvZ().locator('[data-lv=weg]').click(); await p.waitForTimeout(250);
pruefe((await p.locator('#dlg').innerText()).includes('Diesen Lehrplan wirklich löschen?'), 'Lehrplan löschen fragt nach');
await p.click('#dlg [data-lv=nein]'); await p.waitForTimeout(250);
pruefe(await lvZ().count() === 1, 'Abbrechen lässt den Lehrplan stehen');
await lvZ().locator('[data-lv=weg]').click(); await p.waitForTimeout(250);
await p.click('#dlg [data-lv=ja]'); await p.waitForTimeout(500);
pruefe(await lvZ().count() === 0 && await p.locator('#lpListe .fl-fach[data-fach=ZZZ] .fl-eintrag').count() === 0, 'Ja, löschen entfernt den Lehrplan überall');


/* zweites Fach, das es nicht in der Liste gibt */
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
await p.selectOption('#f-fach', '__neu'); await p.fill('#f-jgst', '11'); await p.fill('#f-name', 'pug');
await p.locator('#dlg label[title="Di 2. Stunde"]').first().click();
await p.click('#dlg button[value=save]'); await p.waitForTimeout(300);
pruefe((await p.locator('#dlg .wzkopf').textContent()).includes('1 von 4') && (await p.locator('#f-fachNeu + .fehl').innerText()).includes('neuen Fachs'), '„Anderes Fach“ ohne Namen hält Schritt 1 mit Hinweis am Feld');
await p.fill('#f-fachNeu', 'Politik und Gesellschaft');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
await p.evaluate(() => { window.__prompt = ''; Object.defineProperty(navigator, 'clipboard', {value: {writeText: async t => { window.__prompt = t; }}, configurable: true}); });
await p.click('#dlg [data-lpprompt]'); await p.waitForTimeout(200);
pruefe((await p.evaluate(() => window.__prompt)).includes('- Fach: Politik und Gesellschaft'), 'KI-Prompt nennt das neue Fach mit seinem Namen');
for (let i = 0; i < 3; i++) { await p.click('#dlg button[value=save]'); await p.waitForTimeout(i === 2 ? 1200 : 400); }
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(500);
pruefe(await p.locator('#klList .kc').count() === 7 && (await p.locator('#klList').innerText()).includes('Politik und Gesellschaft'), 'Assistent legt ein neues Fach samt Klasse an');
await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(400);
await ansicht('Planung (Klasse Politik und Gesellschaft)', 'planung');
await ansicht('Woche', 'woche');
await p.evaluate(() => { location.hash = 'kalender'; }); await p.waitForTimeout(500);
await ansicht('Kalender', 'kalender');
await ansicht('Einrichtung › Klassen', 'einrichtung');
for (const t of ['ln', 'sj', 'lehrplan', 'operatoren', 'methoden']) {
  await p.locator(`#einTabs [data-v=${t}]`).click().catch(() => {}); await p.waitForTimeout(400);
  const l = await layout(); pruefe(!l.length, `Handy-Layout: Einrichtung › ${t}${l.length ? ' – ' + l.join('; ') : ''}`);
}
/* Schuljahr hinzufügen */
await p.locator('#einTabs [data-v=sj]').click(); await p.waitForTimeout(300);
await p.click('[data-act=sjNeu]'); await p.waitForTimeout(300);
await p.fill('#f-jahr', '2031'); if (await p.locator('#f-oh').count()) await p.uncheck('#f-oh');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(700);
pruefe(await p.locator('#selSj').inputValue() === '2031-32' && (await p.locator('#sjTitel').innerText()).includes('2031/32') && (await p.locator('#selSj option[value="2031-32"]').count()) === 1, 'Schuljahr hinzufügen: 2031/32 steht in der Auswahl und ist geöffnet');
await p.click('[data-act=sjNeu]'); await p.waitForTimeout(300);
await p.fill('#f-jahr', '2026');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(700);
pruefe(await p.locator('#selSj').inputValue() === '2026-27' && !(await p.locator('#dlg').evaluate(d => d.open)), 'Schuljahr hinzufügen: ein vorhandenes Schuljahr wird nur geöffnet');
await p.click('[data-act=sjNeu]'); await p.waitForTimeout(300);
await p.fill('#f-jahr', '1999');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(300);
pruefe(await p.locator('#dlg').evaluate(d => d.open) && await p.locator('#selSj option[value="1999-00"]').count() === 0, 'Schuljahr hinzufügen: unsinniges Jahr wird abgelehnt, Dialog bleibt offen');
await p.click('#dlg button[value=x]'); await p.waitForTimeout(200);
await p.locator('#einTabs [data-v=ln]').click(); await p.waitForTimeout(300);
pruefe((await p.locator('#lnRegeln').innerText()).includes('Deutsch'), 'Regeln für Deutsch wurden mit der Klasse angelegt');
/* Reiterleiste und Seite Leistungsnachweise (Entwurf) */
pruefe(await p.locator('#einTabs [role=tab]').count() === 7 && await p.locator('#einTabs [aria-selected=true]').innerText() === 'Leistungsnachweise', 'Reiterleiste: sieben Reiter, „Leistungsnachweise“ aktiv');
pruefe(await p.locator('.lnfach').first().evaluate(e => getComputedStyle(e).fontSize) === '18px', 'Fach-Überschrift in 18 px');
await p.evaluate(() => document.querySelector('#einTabs [data-v=klassen]').click()); await p.waitForTimeout(300);
pruefe(await p.locator('#einTabs [data-v=ln]').getAttribute('aria-selected') === 'false' && await p.locator('#lnRegeln').isHidden(), 'Reiterwechsel: Ansicht wechselt, „Leistungsnachweise“ ist inaktiv');
await p.evaluate(() => document.querySelector('#einTabs [data-v=ln]').click()); await p.waitForTimeout(300);
pruefe(await p.locator('#lnRegeln').isVisible(), 'Zurück auf „Leistungsnachweise“ zeigt die Regeln');

/* Schritt 3 bestimmt die Leistungsnachweise der erzeugten Sequenz (Musik 5: Regel 0 SA, 1 KA, 1 Ex je Halbjahr) */
const lnKlasse = async (name, fach, jgst, {zeitraum, aendern = {}, hinweis} = {}) => {
  await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
  await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
  await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(300);
  await p.selectOption('#f-fach', fach); await p.fill('#f-jgst', jgst); await p.fill('#f-name', name.slice(jgst.length));
  if (zeitraum) await p.selectOption('#f-zeitraum', zeitraum);
  await p.locator('#dlg label[title="Fr 2. Stunde"]').first().click();
  await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
  await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
  pruefe((await titel()).includes('3 von 4'), `Schritt 3 für ${name} erreicht`);
  const hint = await p.locator('#dlg .wzschritt[data-n="3"] .wzeinl').innerText();
  pruefe(hint.includes('Termine legst du später in der Planung fest'), `Schritt 3 (${name}): Hinweis auf die spätere Terminplanung`);
  pruefe(hinweis ? hint.includes(hinweis) : !hint.includes('gilt nur für das'), `Schritt 3 (${name}): ${hinweis || 'kein Halbjahreshinweis bei ganzem Schuljahr'}`);
  for (const [k, v] of Object.entries(aendern)) await p.fill('#f-' + k, String(v));
  await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
  await p.click('#dlg button[value=save]'); await p.waitForTimeout(1200);
  await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(600);
  /* Stunden nach Lehrplan aufbauen, danach die Terminfrage bestätigen (Leistungsnachweise nach Fachregel) */
  await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
  if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]'); await p.waitForTimeout(500);
};
await lnKlasse('5m', 'Mu', '5');
pruefe(await lnSumme() === '0 Schulaufgaben 2 Kurzarbeiten 2 Stegreifaufgaben', 'Unverändert: die Sequenz folgt der Fachregel (Musik 0/1/1 je Halbjahr): ' + await lnSumme());
pruefe(await p.locator('#sqBody i.ka').count() === 2, 'Unverändert: das Band zeigt die zwei Kurzarbeiten der Regel');
await lnKlasse('5n', 'Mu', '5', {aendern: {ka: 0}});
pruefe(await lnSumme() === '0 Schulaufgaben 0 Kurzarbeiten 2 Stegreifaufgaben', 'Kurzarbeiten auf 0: die Sequenz hat keine Kurzarbeit: ' + await lnSumme());
const lnStat = async () => (await p.locator('#sqStats .kz', {hasText: 'Leistungsnachweise'}).locator('b').innerText());
pruefe(await p.locator('#sqBody i.ka').count() === 0 && await lnStat() === '0', 'Kurzarbeiten auf 0: im Band der Sequenz liegt keine Kurzarbeit, 0 Leistungsnachweise');
await lnKlasse('5o', 'Mu', '5', {aendern: {sa: 2}});
pruefe(await lnSumme() === '2 Schulaufgaben 2 Kurzarbeiten 2 Stegreifaufgaben', 'Schulaufgaben auf 2 geändert: 2 SA in der Sequenz: ' + await lnSumme());
await lnKlasse('5p', 'Mu', '5', {zeitraum: 'hj1', hinweis: 'gilt nur für das 1. Halbjahr'});
pruefe(await lnSumme() === '0 Schulaufgaben 1 Kurzarbeit 1 Stegreifaufgabe' && await lnSumme(true) === '1. Halbjahr', 'Zeitraum „nur 1. Halbjahr“: Leistungsnachweise nur im 1. Halbjahr: ' + await lnSumme());
await lnKlasse('5q', 'Mu', '5', {zeitraum: 'hj2', hinweis: 'gilt nur für das 2. Halbjahr', aendern: {ka: 2}});
pruefe(await lnSumme() === '0 Schulaufgaben 2 Kurzarbeiten 1 Stegreifaufgabe' && await lnSumme(true) === '2. Halbjahr', 'Zeitraum „nur 2. Halbjahr“ mit geänderter Anzahl: nur im 2. Halbjahr: ' + await lnSumme());

/* Bedienung des Assistenten: Pfeiltasten gehen durch die Schritte, „Anlegen und planen“ wird zu „Angelegt“ */
await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(400);
await p.click('#einTabs [data-v=klassen]'); await p.waitForTimeout(300);
await p.click('#klTitel ~ [data-act=klNeu]'); await p.waitForTimeout(400);
await p.selectOption('#f-fach', 'D'); await p.fill('#f-jgst', '7'); await p.fill('#f-name', 'x');
await p.locator('#dlg label[title="Fr 4. Stunde"]').first().click();
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450);
pruefe((await titel()).includes('2 von 4'), 'Pfeiltaste rechts führt zu Schritt 2');
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(450);
pruefe((await titel()).includes('1 von 4'), 'Pfeiltaste links führt zurück zu Schritt 1');
for (let i = 0; i < 3; i++) { await p.click('#dlg button[value=save]'); await p.waitForTimeout(400); }
pruefe((await titel()).includes('4 von 4') && (await p.locator('#dlg button[value=save]').innerText()).includes('Anlegen'), 'Schritt 4 mit „Anlegen“ erreicht');
await p.click('#dlg button[value=save]'); await p.waitForTimeout(200);
pruefe((await p.locator('#dlg button[value=save]').innerText()).includes('Angelegt') && await p.locator('#dlg button[value=save]').isDisabled(), 'Nach dem Anlegen steht der Knopf auf „Angelegt“ und ist deaktiviert');
await p.waitForTimeout(1200);
pruefe(!(await p.locator('#dlg').evaluate(d => d.open)), 'Nach dem Anlegen schließt der Assistent');

pruefe(jsFehler.length === 0, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));
await b.close();
if (fehler.length) { console.log('\nFehlgeschlagen:\n- ' + fehler.join('\n- ')); process.exit(1); }
console.log('\nAlle Handy-Prüfungen bestanden.');
