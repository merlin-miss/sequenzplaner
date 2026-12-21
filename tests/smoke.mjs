/* Rauchtest im echten Browser: Testdaten einspielen, Sequenzen erzeugen, alle Ansichten öffnen, Exporte erzeugen.
   Aufruf: npm run test:smoke  (baut vorher, startet vite preview auf Port 4173) */
import {chromium} from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
/* Testdaten plus eine Parallelklasse 9b (gleiche Stufe wie 9a, anderer Stundenplan) zum Koppeln */
const roh = JSON.parse(fs.readFileSync(new URL('./fixtures/testdaten.json', import.meta.url)));
roh.sammlungen.klassen.push({...roh.sammlungen.klassen.find(k => k.id === 'k9a'), id: 'k9b', name: '9b', slots: [{tag: 1, std: 2}, {tag: 3, std: 5}, {tag: 3, std: 6}]});
const daten = Buffer.from(JSON.stringify(roh));
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + was); };

const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 1300, height: 900}});
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
const einst = async b => { if (!await p.locator('#einst').evaluate(d => d.open)) await p.click('[data-act=einst]'); await p.click(`#einstNav [data-v=${b}]`); await p.waitForTimeout(150); };
const einstZu = () => p.click('[data-act=einstZu]');
await p.addInitScript(() => {
  /* nur Downloads simulieren, damit Exporte als Datei ankommen */
  window.__saved = [];
  window.claude = {use: n => n === 'downloads' ? {save: async ({filename, data}) => { window.__saved.push([filename, data.size]); }} : null};
});
await p.route(u => !u.href.startsWith(BASE), r => r.abort()); /* offline: alles muss gebündelt sein */

/* leerer Start: der große Knopf im Begrüßungsbild darf nicht zusammenfallen (Bug: Klasse .lg der Kalender-Legende) */
await p.goto(BASE + '#planung'); await p.waitForTimeout(800);
const heroKnopf = await p.locator('.hero .btn.lg').boundingBox();
pruefe(heroKnopf && heroKnopf.width > 150 && heroKnopf.height < 70, `Knopf „Erste Klasse anlegen“ einzeilig (${heroKnopf ? Math.round(heroKnopf.width) + '×' + Math.round(heroKnopf.height) : 'fehlt'})`);

await p.goto(BASE + '#einrichtung'); await p.waitForTimeout(800);
pruefe(!(await p.locator('#einTabs').innerText()).includes('Allgemein') && await p.locator('#einTabs [data-v=lehrplan]').count() === 1, 'Einrichtung ohne „Allgemein“, mit „Fächer und Lehrplan“');
await p.click('header [data-act=einst]'); await p.waitForTimeout(200);
pruefe(await p.locator('#einst').evaluate(d => d.open), 'Zahnrad öffnet die Einstellungen');
pruefe(await p.locator('#einstNav button').count() === 6, 'sechs Bereiche (ohne „App und KI“ im Artifact-Modus)');
await p.click('#thm [data-v=dark]'); await p.click('#akz [data-v=petrol]'); await p.click('#zoomSeg [data-v="1.1"]');
const wurzel = await p.evaluate(() => [document.documentElement.dataset.sp, document.documentElement.dataset.akzent, getComputedStyle(document.body).zoom]);
pruefe(wurzel[0] === 'dark' && wurzel[1] === 'petrol' && Number(wurzel[2]) === 1.1, `Farbmodus, Akzentfarbe, Schriftgröße greifen (${wurzel.join(', ')})`);
await p.check('[data-uiopt=ruhig]');
pruefe(await p.evaluate(() => document.documentElement.dataset.ruhig === '1'), 'Bewegungen reduzieren');
await einst('start'); await p.check('[data-uiopt=start][value=kalender]');
await einst('funk');
pruefe(await p.locator('#funkOpt [data-ag^=f_]').count() >= 9, 'Funktions-Schalter im Menü');
await einst('daten');
await p.setInputFiles('#bkFile', {name: 'b.json', mimeType: 'application/json', buffer: daten}); await p.waitForTimeout(300);
await p.click('[data-act=bkRestore]'); await p.waitForTimeout(700);
pruefe(/3 Klassen, 2 Termine, 1 Regeln/.test(await p.textContent('#bkInfo')), 'Sicherung eingespielt');
await p.keyboard.press('Escape'); await p.waitForTimeout(150);
pruefe(!(await p.locator('#einst').evaluate(d => d.open)), 'Escape schließt die Einstellungen');
await p.keyboard.press('Control+,'); await p.waitForTimeout(150);
pruefe(await p.locator('#einst').evaluate(d => d.open), 'Strg/⌘+Komma öffnet die Einstellungen');
await einstZu();

await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(400);
for (const kid of ['k9a', 'k10b']) {
  await p.click(`.view.on [data-v=${kid}]`); await p.waitForTimeout(300);
  await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
  if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]'); await p.waitForTimeout(500);
  pruefe(/Stunden in \d+ Einheiten|Stunden Unterricht/.test(await p.innerText('main')), `Sequenz erzeugt (${kid})`);
}
/* Planung: Stunden verteilen, Art der Stunde, Stift, Leistungsnachweise (Klasse 9a; am Ende alles mit Rückgängig zurücknehmen) */
{
  await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
  const offenN = () => p.locator('.seq tr.offen-v').count();
  const n0 = await offenN();
  pruefe(n0 > 0 && await p.locator('.seq tr.offen-v .it').first().evaluate(e => !/Lernbereich/.test(e.textContent)), 'Neue Sequenz: Stundennamen enthalten keinen Lernbereich, „noch nicht verteilt“');
  pruefe(/noch nichts verteilt/.test(await p.innerText('.abd')), 'Abdeckung: noch nichts verteilt, keine Lücken gemeldet');
  const pille = p.locator('.seq .vt:visible').first(); await pille.scrollIntoViewIfNeeded(); await pille.click(); await p.waitForTimeout(300);
  pruefe(await p.locator('dialog.vtdlg[open]').count() === 1 && await p.locator('.vt-c').count() > 0, 'Fenster „Stunden verteilen“ öffnet mit den Inhalten des Lernbereichs');
  await p.locator('.vt-c').first().click(); await p.locator('.vt-s').nth(1).click(); await p.waitForTimeout(100);
  pruefe(await p.locator('.vt-s').nth(1).locator('.vt-x').count() === 1, 'Inhalt antippen, dann Stunde antippen legt ihn in die Stunde');
  pruefe(await p.locator('.vt-s').nth(1).locator('input').inputValue() !== '', 'Das Stundenthema folgt den Inhalten');
  await p.click('[data-sw=vtGleich]'); await p.waitForTimeout(100);
  pruefe(/Alle Inhalte sind verteilt/.test(await p.innerText('.vt-f')), '„Gleichmäßig verteilen“ verteilt alle Inhalte');
  await p.click('[data-sw=vtOk]'); await p.waitForTimeout(900);
  pruefe(await offenN() < n0, 'Fertig: verteilte Stunden verlieren die Markierung „noch nicht verteilt“');
  /* Art der Stunde: Klick auf den Stundentyp öffnet ein Auswahlfenster (Stundentyp links, Lernbereich rechts), Wahl wird sofort gespeichert */
  const tag = p.locator('.seq tr.pl-r:not(.lk) button.tag[data-sw=art]:visible:text-matches("^(Erarbeitung|Übung)$")').first(); await tag.scrollIntoViewIfNeeded();
  const zk = await tag.evaluate(e => e.closest('tr').dataset.k); const vorher = await tag.textContent(); await tag.click(); await p.waitForTimeout(200);
  pruefe(await p.locator('.vp.lwpop [data-sw=lwTyp]').count() === 6 && await p.locator('.vp.lwpop .lw-rechts [data-sw=lwThema].lw-kein').count() === 1 && await p.locator('.vp.lwpop [data-sw=artenDlg]').count() === 1, 'Stundentyp öffnet das Auswahlfenster mit sechs Arten, Lernbereich rechts und „Arten anpassen“');
  await p.locator('.vp.lwpop [data-sw=lwTyp]', {hasText: 'Projekt'}).click(); await p.waitForTimeout(600);
  pruefe(await p.locator('.vp.lwpop').count() === 1, 'Auswahl im Fenster speichert, das Fenster bleibt offen');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  pruefe((await p.locator(`.seq tr[data-k="${zk}"] button.tag[data-sw=art]:visible`).first().textContent()) === 'Projekt' && vorher !== 'Projekt', `Art „Projekt“ gewählt (vorher ${vorher})`);
  await p.locator(`.seq tr[data-k="${zk}"] button.tag[data-sw=art]:visible`).first().click(); await p.waitForTimeout(200); await p.click('.vp.lwpop [data-sw=artenDlg]'); await p.waitForTimeout(250);
  await p.locator('#dlg input[data-swn]').first().fill('Einstieg'); await p.click('#dlg [data-sw=arOk]'); await p.waitForTimeout(600);
  pruefe(await p.locator('.seq button.tag[data-sw=art]', {hasText: 'Einstieg'}).count() > 0, 'Arten anpassen: umbenannte Art erscheint im Etikett');
  /* Stift: Titel in der Zeile ändern, ohne Fenster */
  await p.locator('.seq [data-sw=titel]:visible').first().click(); await p.waitForTimeout(150);
  pruefe(await p.locator('.seq input.ti').count() === 1 && await p.locator('dialog[open]').count() === 0, 'Stift öffnet ein Eingabefeld in der Zeile, kein Fenster');
  await p.fill('.seq input.ti', 'Mein eigenes Stundenthema'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  pruefe((await p.locator('.seq .it', {hasText: 'Mein eigenes Stundenthema'}).count()) === 1, 'Enter speichert das neue Stundenthema');
  /* Leistungsnachweise */
  const lnN = () => p.locator('.seq tr.lk').count();
  const l0 = await lnN();
  await p.locator('[data-sw=lnPop]').scrollIntoViewIfNeeded(); await p.click('[data-sw=lnPop]'); await p.waitForTimeout(250);
  pruefe(await p.locator('.vp .ol label').count() > 5 && await p.locator('.vp [data-sw=lnOk]').isDisabled(), 'Leistungsnachweis hinzufügen: Terminliste, Knopf erst nach Wahl aktiv');
  await p.click('.vp [data-v=ka]');
  pruefe(await p.locator('.vp [data-wh]').isHidden(), 'Kurzarbeit hat keine Wiederholungsstunde davor');
  await p.locator('.vp .ol label:not(.w) input').nth(8).check(); await p.click('.vp [data-sw=lnOk]'); await p.waitForTimeout(800);
  pruefe(await lnN() === l0 + 1 && await p.locator('.seq tr.lk', {hasText: 'Kurzarbeit'}).count() === 1, 'Kurzarbeit eingefügt');
  await p.locator('.seq tr.lk', {hasText: 'Kurzarbeit'}).locator('[data-sw=lnWeg]').click(); await p.waitForTimeout(200);
  pruefe(/entfernen\?/.test(await p.innerText('.vp')), 'Tonne fragt nach');
  await p.click('.vp [data-sw=lnWegJa]'); await p.waitForTimeout(800);
  pruefe(await lnN() === l0, 'Kurzarbeit entfernt');
  /* alles zurücknehmen, damit die folgenden Prüfungen den ursprünglichen Plan sehen */
  for (let i = 0; i < 5; i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(450); }
  pruefe(await offenN() === n0 && await p.locator('.seq tr.lk').count() === l0, 'Rückgängig stellt die Planung wieder her');
  /* Doppelstunde teilen und wieder zusammenlegen (9a hat dienstags die Stunden 3–4) */
  const zeilen = () => p.locator('.seq tr.pl-r[data-k]').count(), tbtn = p.locator('.seq [data-sw=teilen]');
  const z0 = await zeilen(), nT = await tbtn.count();
  pruefe(nT > 0, 'Doppelstunden haben ein Teilen-Symbol');
  await tbtn.first().evaluate(e => e.click()); await p.waitForTimeout(700);
  pruefe(await zeilen() === z0 + 1 && await tbtn.count() === nT - 1 && await p.locator('.seq [data-sw=zusammen]').count() === 1, 'Doppelstunde in zwei Einzelstunden geteilt');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  pruefe(await zeilen() === z0 && await p.locator('.seq [data-sw=zusammen]').count() === 0, 'Rückgängig macht das Teilen zurück');
  await tbtn.first().evaluate(e => e.click()); await p.waitForTimeout(700);
  await p.locator('.seq [data-sw=zusammen]').first().evaluate(e => e.click()); await p.waitForTimeout(700);
  pruefe(await zeilen() === z0 && await tbtn.count() === nT, 'Zusammenlegen stellt die Doppelstunde wieder her');
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  await p.locator('.seq button.tag[data-sw=art]:visible').first().click(); await p.click('.vp.lwpop [data-sw=artenDlg]'); await p.waitForTimeout(250);
  await p.click('#dlg [data-sw=arStd]'); await p.click('#dlg [data-sw=arOk]'); await p.waitForTimeout(500);
  pruefe(await p.locator('.seq button.tag[data-sw=art]', {hasText: 'Einstieg'}).count() === 0, 'Standard wiederherstellen setzt die Namen der Arten zurück');
}
for (const v of ['woche', 'kalender', 'einrichtung']) {
  await p.evaluate(v => location.hash = '#' + v, v); await p.waitForTimeout(400);
  pruefe((await p.innerText('main')).length > 200, `Ansicht ${v}`);
}

await einst('darst'); await p.click('#akzFach [data-f=WR][data-v=blau]'); await einstZu(); await p.waitForTimeout(150);

/* App-Symbol: Auswahl unter Einstellungen › Darstellung wechselt Favicon und Kopfzeilen-Logo, die Wahl bleibt gespeichert */
await einst('darst');
pruefe(await p.locator('#symbolSeg button').count() === 3, 'App-Symbol: drei Kacheln');
pruefe(await p.locator('#symbolSeg button[data-v=pillen]').getAttribute('aria-pressed') === 'true', 'App-Symbol: Pillen ist voreingestellt');
const favicons = () => p.evaluate(() => [...document.querySelectorAll('link[rel~=icon]')].map(l => decodeURIComponent(l.href)));
for (const [id, merkmal] of [['strasse', '>4</text>'], ['verlauf', '#fb923c'], ['pillen', '#7a1420'], ['strasse', '>4</text>']]) {
  await p.click(`#symbolSeg [data-v=${id}]`);
  const links = await favicons();
  pruefe(links.length === 1 && links[0].includes(merkmal), `App-Symbol ${id}: genau ein Favicon mit dem richtigen Symbol`);
  pruefe((await p.locator('.brand svg').evaluate(s => s.outerHTML)).includes(merkmal), `App-Symbol ${id}: Kopfzeilen-Logo wechselt mit`);
}
pruefe(JSON.parse(await p.evaluate(() => localStorage.getItem('sp-ui'))).symbol === 'strasse', 'App-Symbol: Wahl liegt in sp-ui');
pruefe(/Kopfzeile/.test(await p.locator('#symbolHint').innerText()), 'App-Symbol: Hinweis unter der Auswahl');
await einstZu();
/* gespeicherte und kaputte Werte beim Start, auf frischen Seiten */
for (const [wert, merkmal, was] of [['verlauf', '#fb923c', 'gespeicherte Wahl wird beim Start angewendet'], ['quatsch', '#7a1420', 'kaputter Wert fällt auf Pillen zurück']]) {
  const q = await b.newPage(); const qFehler = []; q.on('pageerror', e => qFehler.push(e.message));
  await q.route(u => !u.href.startsWith(BASE), r => r.abort());
  await q.addInitScript(w => localStorage.setItem('sp-ui', JSON.stringify({symbol: w})), wert);
  await q.goto(BASE); await q.waitForTimeout(300);
  const l = await q.evaluate(() => [...document.querySelectorAll('link[rel~=icon]')].map(x => decodeURIComponent(x.href)));
  pruefe(l.length === 1 && l[0].includes(merkmal) && !qFehler.length, `App-Symbol: ${was}`);
  await q.close();
}
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
pruefe(await p.evaluate(() => document.documentElement.dataset.akzent) === 'blau', 'Fach-Akzentfarbe (WR) in der Planung');
await p.evaluate(() => location.hash = '#einrichtung'); await p.waitForTimeout(300);
pruefe(await p.evaluate(() => document.documentElement.dataset.akzent) === 'petrol', 'geteilte Akzentfarbe in der Einrichtung');
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
for (const v of ['pdf', 'xlsx', 'doc', 'csv', 'json']) {
  const m = p.locator('main details.menu:has(summary:text("Exportieren"))').first();
  await m.locator('summary').click();
  await m.locator(`button[data-act=ex][data-v=${v}]`).click(); await p.waitForTimeout(1500);
}
const saved = await p.evaluate(() => window.__saved);
for (const ext of ['pdf', 'xlsx', 'doc', 'csv', 'json']) pruefe(saved.some(([n, s]) => n.endsWith('.' + ext) && s > 1000), `Export ${ext}`);
/* Alltagsfunktionen: Ausfall mit einem Klick, Ampel, Wochenübersicht, Raster-PDF, Parallelklassen */
await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
pruefe(await p.locator('main .stand .sb[class*=amp-]').count() === 1, 'Planung zeigt die Ampel „Ist gegen Soll“');
await p.locator('main tr:not(.done) [data-act=ist][data-a=weg]').first().evaluate(b => b.click()); await p.waitForTimeout(400);
pruefe(!await p.locator('#dlg').evaluate(d => d.open) && /fällt aus/.test(await p.textContent('#toast')) && await p.locator('main tr.weg').count() === 1, 'Stundenausfall mit einem Klick, Meldung zum nächsten Leistungsnachweis');
await p.click('#toast [data-act=undo]'); await p.waitForTimeout(400);
pruefe(await p.locator('main tr.weg').count() === 0, 'Ausfall lässt sich rückgängig machen');
/* Parallelklasse 9b mit 9a koppeln, dann ändert eine Stunde in 9a auch 9b */
await p.click('.view.on [data-v=k9b]'); await p.waitForTimeout(300);
await p.locator('main [data-act=koppeln]').first().click(); await p.waitForTimeout(300);
await p.locator('#dlg button:text("Koppeln")').click(); await p.waitForTimeout(600);
pruefe(/gekoppelt mit 9a/.test(await p.innerText('main')) && /Stunden Unterricht/.test(await p.innerText('main')), '9b mit 9a gekoppelt');
await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
await p.locator('main [data-act=itEdit]').nth(2).evaluate(b => b.click()); await p.waitForTimeout(300);
await p.fill('#dlg textarea[aria-label="Text für Einstieg"]', 'Synchron-Test Parallelklasse'); await p.locator('#dlg button:text("Speichern")').first().click(); await p.waitForTimeout(600);
await p.click('.view.on [data-v=k9b]'); await p.waitForTimeout(300);
await p.locator('main [data-act=itEdit]').nth(2).evaluate(b => b.click()); await p.waitForTimeout(300);
pruefe((await p.inputValue('#dlg textarea[aria-label="Text für Einstieg"]')) === 'Synchron-Test Parallelklasse', 'Änderung in 9a erscheint in der gekoppelten 9b');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
/* Gekoppelte Klassen: Leistungsnachweis in 9a einfügen und entfernen wirkt auch in 9b (Termin je Klasse fest, Puffer gleich viele wie in 9a) */
{
  await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
  const zaehl = async kid => { await p.click(`.view.on [data-v=${kid}]`); await p.waitForTimeout(350); return {ka: await p.locator('.seq tr.lk', {hasText: 'Kurzarbeit'}).count(), kaFix: await p.locator('.seq tr.lk.fix', {hasText: 'Kurzarbeit'}).count(), puf: await p.locator('.seq tr.pl-r td.pl-t .tag', {hasText: /^Puffer$/}).count(), alle: await p.locator('.seq tr.pl-r').count()}; };
  const b0 = await zaehl('k9b'), a0 = await zaehl('k9a');
  await p.locator('[data-sw=lnPop]').scrollIntoViewIfNeeded(); await p.click('[data-sw=lnPop]'); await p.waitForTimeout(250);
  await p.click('.vp [data-v=ka]'); await p.locator('.vp .ol label:not(.w) input').nth(8).check(); await p.click('.vp [data-sw=lnOk]'); await p.waitForTimeout(900);
  const a1 = await zaehl('k9a'), b1 = await zaehl('k9b');
  pruefe(a1.ka === a0.ka + 1 && b1.ka === b0.ka + 1 && b1.kaFix === b0.kaFix + 1, `Gekoppelt: eingefügte Kurzarbeit erscheint in 9b mit festem Termin (9a ${a0.ka}→${a1.ka}, 9b ${b0.ka}→${b1.ka})`);
  pruefe(b1.puf === b0.puf - 1 && a1.puf === a0.puf - 1 && b1.alle === b0.alle, `Gekoppelt: ein Puffer wird aufgebraucht, die Stundenzahl bleibt (9b Puffer ${b0.puf}→${b1.puf})`);
  await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(350);
  await p.locator('.seq tr.lk', {hasText: 'Kurzarbeit'}).locator('[data-sw=lnWeg]').click(); await p.click('.vp [data-sw=lnWegJa]'); await p.waitForTimeout(900);
  const b2 = await zaehl('k9b'), a2 = await zaehl('k9a');
  pruefe(a2.ka === a0.ka && b2.ka === b0.ka && b2.puf === b0.puf && a2.puf === a0.puf && b2.alle === b0.alle, `Gekoppelt: entfernte Kurzarbeit verschwindet auch in 9b, Puffer wie vorher (9b Puffer ${b2.puf})`);
  await p.evaluate(() => location.hash = '#woche'); await p.waitForTimeout(300);
}
await p.evaluate(() => location.hash = '#woche'); await p.waitForTimeout(400);
await p.click('#wKlassen [data-v=""]'); await p.waitForTimeout(300);
pruefe(await p.locator('.ampl .ampc').count() === 3, 'Woche: Ampel je Klasse');
/* Wochenplan (Redesign): Kennzahlen, Navigation mit Grenzen, Stundenblöcke umschalten, To-dos */
pruefe(await p.locator('#wStats .kz').count() === 3 && /Meine Woche/.test(await p.textContent('#wTitel')), 'Woche: Überschrift „Meine Woche“ und drei Kennzahlen');
pruefe(/^KW \d+$/.test(await p.textContent('.wplan .kwl')) && /^\d\d\.\d\d\. – \d\d\.\d\d\.\d{4}$/.test(await p.textContent('.wplan .zr')), 'Woche: Kopfleiste mit KW und Zeitraum');
if (process.env.SCREENSHOTS) await p.screenshot({path: process.env.SCREENSHOTS + '/woche-alle.png', fullPage: true});
/* Navigation ohne Grenze: weit in die Zukunft und Vergangenheit, Leerzustand statt Fehler */
const zr = () => p.textContent('.wplan .zr');
const vor = await zr();
await p.evaluate(n => { for (let i = 0; i < n; i++) document.querySelector('.wplan [data-act="wk"][data-v="1"]').click(); }, 45);
pruefe(await p.locator('.wplan [data-act=wk][data-v="1"]').isEnabled() && /2027/.test(await zr()), `Woche: Pfeil vorwärts ohne Grenze (${vor} → ${await zr()})`);
pruefe(/Für das Schuljahr 2027\/28 gibt es noch keine Klassen|Kein Unterricht|Stunden|Klassen/.test(await p.textContent('#wBody')), 'Woche: Leerzustand im Schuljahr ohne Daten, kein Fehler');
await p.evaluate(n => { for (let i = 0; i < n; i++) document.querySelector('.wplan [data-act="wk"][data-v="-1"]').click(); }, 120);
pruefe(/2025/.test(await zr()) && await p.locator('.wplan [data-act=wk][data-v="-1"]').isEnabled(), `Woche: Pfeil rückwärts ohne Grenze (${await zr()})`);
await p.click('.wplan [data-act=wk][data-v="0"]'); await p.waitForTimeout(200);
pruefe(await p.locator('.wplan [data-act=wk][data-v="-1"]').isEnabled(), 'Woche: „Heute“ springt zurück');
const slot = p.locator('.wplan .wras button.wz').first();
if (await slot.count()) {
  /* Klick öffnet das Stundenpopup, Status wechselt erst mit „Stunde fertig geplant“ */
  await slot.click(); await p.waitForTimeout(300);
  pruefe(await p.locator('dialog.stunde[open]').count() === 1, 'Woche: Klick auf eine Stunde öffnet das Stundenpopup');
  pruefe(await p.locator('dialog.stunde[open] [role=dialog], dialog.stunde[open]').first().isVisible(), 'Popup ist sichtbar');
  if (await p.locator('dialog.stunde button', {hasText: 'Planung ergänzen'}).count()) {
    pruefe(await p.locator('dialog.stunde input[data-sp=status]').count() === 0, 'Leerzustand: nur Text und „Planung ergänzen“, kein Haken');
    await p.click('dialog.stunde button:has-text("Planung ergänzen")'); await p.waitForTimeout(200);
    await p.fill('dialog.stunde textarea[aria-label="Text für Einstieg"]', 'Kopfrechnen zum Einstieg');
    await p.click('dialog.stunde button:has-text("Speichern")'); await p.waitForTimeout(500);
    pruefe(await p.locator('dialog.stunde[open]').count() === 0, 'Speichern schließt das Popup');
    await slot.click(); await p.waitForTimeout(300);
    pruefe(await p.locator('dialog.stunde input[data-sp=status]').isEnabled(), 'Mit Inhalt ist der Haken aktiv');
    await p.click('dialog.stunde input[data-sp=status]'); await p.waitForTimeout(400);
    pruefe(await p.locator('dialog.stunde input[data-sp=status]').isChecked(), 'Haken „fertig geplant“ ist gesetzt');
    await p.click('dialog.stunde button:has-text("Bearbeiten")'); await p.waitForTimeout(200);
    pruefe(await p.locator('dialog.stunde textarea[aria-label="Text für Einstieg"]').count() === 1, 'Fertig geplante Stunde bleibt bearbeitbar');
    await p.click('dialog.stunde button:has-text("Abbrechen")'); await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    pruefe(await p.locator('dialog.stunde[open]').count() === 0, 'Esc schließt das Popup');
    pruefe((await p.locator('.wplan .wras button.wz').first().getAttribute('class')).includes('ok'), 'Der Block wird nach dem Abschluss grün');
  } else console.log('(erste Stunde hat schon Inhalt, Leerzustand nicht geprüft)');
} else console.log('(kein Stundenblock in dieser Woche, Popup nicht geprüft)');
await p.fill('#todoNeu', 'Smoke-To-do'); await p.click('[data-act=todoAdd]'); await p.waitForTimeout(400);
pruefe((await p.innerText('.wtodo')).includes('Smoke-To-do'), 'Woche: To-do hinzufügen');
await p.check('.wtodo [data-todo]'); await p.waitForTimeout(300);
pruefe(await p.locator('.wtodo li.done').count() === 1, 'Woche: To-do abhaken (durchgestrichen)');
pruefe(await p.locator('#todoKl').count() === 1 && await p.locator('.wtodo details.menu').count() >= 1, 'Woche: Klassenwahl bei der Eingabe, Klassenetikett und Menü ⋯');
await p.evaluate(() => location.hash = '#einrichtung'); await p.waitForTimeout(300);
await p.click('#einTabs [data-v=sj]'); await p.waitForTimeout(200);
pruefe(await p.locator('#ferOH').isVisible(), 'Schuljahr: Knopf „Mit OpenHolidays abgleichen“');
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
/* Tastenkürzel und Hilfe */
await p.keyboard.press('k'); await p.waitForTimeout(250);
pruefe(await p.evaluate(() => location.hash) === '#kalender', 'Taste K öffnet den Kalender');
const rand = p.locator('#v-kalender .dd.rand');
pruefe(await rand.count() === 2 && (await rand.first().getAttribute('aria-label')).includes('erster Schultag') && (await rand.last().getAttribute('aria-label')).includes('letzter Schultag') && await rand.first().evaluate(e => getComputedStyle(e).outlineStyle) === 'dashed', 'Kalender: erster und letzter Schultag sind gestrichelt umrandet und benannt');
await p.keyboard.press('w'); await p.waitForTimeout(250);
const kw0 = await p.textContent('#wTitel');
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
pruefe(await p.evaluate(() => location.hash) === '#woche' && await p.textContent('#wTitel') !== kw0, 'Taste W und Pfeil rechts: nächste Woche');
await p.keyboard.press('t'); await p.waitForTimeout(250);
pruefe(await p.textContent('#wTitel') === kw0, 'Taste T: zurück zu heute');
await p.keyboard.press('2'); await p.waitForTimeout(250);
pruefe(await p.locator('.view.on [data-v=k9b][aria-pressed=true], .view.on [data-v=k9b].on').count() === 1, 'Taste 2 wählt die zweite Klasse');
await p.keyboard.press('Shift+?'); await p.waitForTimeout(250);
pruefe(await p.locator('#hilfe').evaluate(d => d.open) && /Erste Schritte/.test(await p.innerText('#hilfe')), 'Fragezeichen öffnet die Hilfe');
await p.click('#hilfeNav [data-v=tasten]'); await p.waitForTimeout(150);
pruefe(await p.locator('#hilfeText table.tasten tr').count() >= 12, 'Hilfe zeigt die Tastenkürzel');
await p.keyboard.press('p'); await p.waitForTimeout(150);
pruefe(await p.evaluate(() => location.hash) === '#woche', 'in der Hilfe springen Buchstaben nicht');
await p.keyboard.press('Escape'); await p.waitForTimeout(150);
await einst('tasten'); await p.uncheck('[data-uiopt=tasten]'); await einstZu();
await p.keyboard.press('k'); await p.waitForTimeout(250);
pruefe(await p.evaluate(() => location.hash) === '#woche', 'Kürzel ohne Zusatztaste abschaltbar');
await einst('tasten'); await p.check('[data-uiopt=tasten]'); await einstZu();
await p.evaluate(() => location.hash = '#einrichtung'); await p.waitForTimeout(300);
await p.click('#einTabs [data-v=lehrplan]'); await p.waitForTimeout(200);
pruefe(await p.locator('#drop').isVisible() && await p.locator('#flGesT').count() === 1, 'Datei-Import unter Einrichtung › Fächer und Lehrplan');
/* Methoden je Fach (eigener Reiter): nichts ist vorbelegt, Datei einlesen, speichern, Tabelle wird zu Text */
await p.click('#einTabs [data-v=methoden]'); await p.waitForTimeout(200);
const inf = () => p.locator('#meList details.fl-fach', {has: p.locator('summary span:text-is("Informatik")')});
pruefe(/noch keine/.test(await inf().locator(':scope > summary').innerText()) && await p.locator('#meList details.lv-lb').count() === 0, 'Methoden: ohne Eingabe ist nichts vorbelegt');
await inf().locator('[data-me=text]').click(); await p.waitForTimeout(250);
pruefe(await p.locator('dialog.medlg[open]').count() === 1 && (await p.inputValue('#meText')) === '', 'Methoden-Textfenster öffnet leer');
await p.setInputFiles('#meFile', 'docs/beispiele/methoden-informatik.md'); await p.waitForTimeout(400);
pruefe(/Interaktiver Einstieg \(Quiz\)\nDauer: 5–10 Min\nZweck:/.test(await p.inputValue('#meText')) && /Ticket to the Door/.test(await p.inputValue('#meText')), 'Datei eingelesen, Dauer steht in der Beschreibung');
await p.click('#dlg [data-me=ok]'); await p.waitForTimeout(500);
pruefe(/16 Methoden/.test(await inf().locator(':scope > summary').innerText()) && await inf().locator('details.lv-lb').count() === 16, 'Methoden gespeichert, jede einzeln in der Liste');
const m1 = inf().locator('details.lv-lb').first();
pruefe(!(await m1.evaluate(e => e.open)) && /5–10 Min/.test(await m1.locator('summary').innerText()), 'Methode ist zugeklappt, die Dauer steht in der Zeile');
await m1.locator('summary .lv-tt').click(); await p.waitForTimeout(150);
pruefe(/Zweck: Vorwissen aktivieren/.test(await m1.locator('.lv-in').innerText()), 'Aufklappen zeigt die Beschreibung');
await m1.locator('[data-me=bearb]').click(); await p.waitForTimeout(250);
pruefe(await p.inputValue('#me-n') === 'Interaktiver Einstieg (Quiz)' && /^Dauer: 5–10 Min/.test(await p.inputValue('#me-b')), 'Methode einzeln bearbeiten: Name und Beschreibung getrennt');
await p.fill('#me-n', 'Quiz-Einstieg'); await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe(await inf().locator('details.lv-lb').count() === 16 && /Quiz-Einstieg/.test(await inf().locator('details.lv-lb').first().locator('summary').innerText()), 'Geänderter Name erscheint, Anzahl bleibt');
await inf().locator('[data-me=neu]').click(); await p.waitForTimeout(250);
await p.fill('#me-n', 'Blitzlicht'); await p.fill('#me-b', 'Dauer: 3 Min\nZweck: Stimmung abfragen.'); await p.click('#dlg button[value=save]'); await p.waitForTimeout(400);
pruefe(await inf().locator('details.lv-lb').count() === 17 && /Blitzlicht/.test(await inf().locator('details.lv-lb').last().innerText()), 'Neue Methode hinzugefügt');
await inf().locator('details.lv-lb').last().locator('[data-me=weg]').click(); await p.waitForTimeout(250);
pruefe(/Blitzlicht/.test(await p.innerText('#dlg')), 'Löschen fragt nach');
await p.click('#dlg [data-ja]'); await p.waitForTimeout(400);
pruefe(await inf().locator('details.lv-lb').count() === 16, 'Methode gelöscht');
await p.locator('[data-sub=methoden] > .acts [data-me=format]').click(); await p.waitForTimeout(250);
pruefe(/Format für die KI kopiert|Kopieren hat nicht/.test(await p.textContent('#toast')), 'Knopf „Format für KI kopieren“ meldet sich');
await inf().locator('[data-me=text]').click(); await p.waitForTimeout(250);
await p.fill('#meText', '| Methode | Zeit | Beschreibung |\n|---|---|---|\n| Blitzlicht | 3 Min | **Zweck:** Stimmung abfragen. |'); await p.click('#dlg [data-me=ok]'); await p.waitForTimeout(400);
await inf().locator('details.lv-lb').first().locator('summary .lv-tt').click(); await p.waitForTimeout(150);
pruefe(/1 Methode/.test(await inf().locator(':scope > summary').innerText()) && /Dauer: 3 Min/.test(await inf().locator('details.lv-lb').first().innerText()), 'Eingefügte Tabelle wird zu einer Methode mit Dauer');
/* zuletzt: Gerät-Einstellungen überstehen das Neuladen (Daten nicht, hier ohne Speicher) */
await p.goto(BASE); await p.waitForTimeout(800);
pruefe(await p.locator('#v-kalender').evaluate(e => e.classList.contains('on')), 'Startansicht „Kalender“ gilt nach dem Neuladen');
pruefe(await p.evaluate(() => document.documentElement.dataset.akzent === 'petrol'), 'Akzentfarbe bleibt nach dem Neuladen');
pruefe(!jsFehler.length, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));

await b.close();
if (fehler.length) { console.error(`\n${fehler.length} Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nAlle Prüfungen bestanden.');
