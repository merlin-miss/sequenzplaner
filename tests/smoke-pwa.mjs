/* Rauchtest der Web-App (PWA) wie auf dem Handy: Service Worker, Manifest, dauerhafte Speicherung in IndexedDB,
   Start ohne Internet, Export als Download, Daten auf dem Gerät löschen.
   Aufruf über npm run test:smoke (baut vorher dist-pwa und startet dafür eine eigene Vorschau). */
import {chromium, devices} from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_PWA || 'http://127.0.0.1:4174/';
const daten = fs.readFileSync(new URL('./fixtures/testdaten.json', import.meta.url));
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + was); };
const zahl = async (p, re) => Number((await p.textContent('#bkInfo')).match(re)?.[1] ?? -1);

const b = await chromium.launch();
const ctx = await b.newContext({...devices['Pixel 7'], acceptDownloads: true, serviceWorkers: 'allow'});
const p = await ctx.newPage();
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
const einst = async b => { if (!await p.locator('#einst').evaluate(d => d.open)) await p.click('[data-act=einst]'); await p.click(`#einstNav [data-v=${b}]`); await p.waitForTimeout(150); };
const einstZu = () => p.click('[data-act=einstZu]');
await ctx.addInitScript(() => { /* nur auf Wunsch: eine wartende neue Version vortäuschen */
  if (!sessionStorage.getItem('fakeupd')) return;
  const orig = Object.getOwnPropertyDescriptor(ServiceWorkerContainer.prototype, 'ready').get;
  Object.defineProperty(ServiceWorkerContainer.prototype, 'ready', {get() { return orig.call(this).then(reg => new Proxy(reg, {get: (t, k) => k === 'waiting' ? {postMessage: () => { window.__skip = 1; }} : typeof t[k] === 'function' ? t[k].bind(t) : t[k]})); }});
});
await ctx.route(u => !u.href.startsWith(BASE), r => r.abort()); /* nichts aus dem Netz außer der eigenen Seite */

await p.goto(BASE + '#einrichtung');
const swAktiv = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
pruefe(swAktiv, 'Service Worker aktiv');
pruefe(await p.locator('#buildNr').isVisible() && /^#(\d+|\?)$/.test((await p.innerText('#buildNr')).trim()) && /Branch:/.test(await p.getAttribute('#buildNr', 'title')), 'Versionsanzeige ist sichtbar (mit Branch im Tooltip)');
pruefe(/^PR #/.test((await p.innerText('#prNr')).trim()), 'PR-Nummer neben „Synchronisiert“ (oder „PR #?“ ohne Verbindung)');
const manifest = await p.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); return l ? (await fetch(l.href)).json() : null; });
pruefe(manifest?.display === 'standalone' && manifest.icons?.length >= 3, 'Manifest mit Symbolen');
const symbole = await p.evaluate(async m => (await Promise.all(m.icons.map(i => fetch(i.src).then(r => r.ok && r.headers.get('content-type')?.includes('png'))))).every(Boolean), manifest);
pruefe(symbole, 'Symbole abrufbar');
await p.waitForFunction(() => document.getElementById('state').textContent === 'Synchronisiert', null, {timeout: 5000}).catch(() => {});
pruefe(await p.textContent('#state') === 'Synchronisiert', 'Speicher bereit (IndexedDB)');

/* Willkommensfenster: erscheint von selbst bei ganz leerer App, bietet die drei Wege */
const lpDatei = Buffer.from(JSON.stringify({format: 'sequenzplaner-lehrplaene', version: 1, faecher: [{k: 'inf', n: 'Informatik'}], kurse: [], themen: [
  {id: 'lp-inf-10-NTG-LB1', fach: 'inf', jgst: 10, kurs: 'NTG', lernbereich: 'Lernbereich 1 (ca. 20 Std.)', titel: 'Modellierung', std: 20, lehrplan: true},
  {id: 'lp-inf-10-NTG-LB2', fach: 'inf', jgst: 10, kurs: 'NTG', lernbereich: 'Lernbereich 2 (ca. 14 Std.)', titel: 'Algorithmen', std: 14, lehrplan: true}]}));
await p.waitForSelector('dialog.willkommen[open]', {timeout: 4000}).catch(() => {});
pruefe(await p.locator('dialog.willkommen').evaluate(d => d.open), 'Willkommensfenster erscheint beim ersten Start');
pruefe(await p.locator('.wk-opt').count() === 2 && /Neu einrichten/.test(await p.innerText('.wk-opt.rec')) && await p.locator('.wk-link').count() === 1, 'Willkommen: zwei Karten und der Link für einen Lehrplan');
await p.click('[data-wk=lp]');
await p.setInputFiles('[data-datei=lp]', {name: 'x.sqlehrplan.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"sequenzplaner-backup","sammlungen":{}}')}); await p.waitForTimeout(200);
pruefe(await p.locator('.wk-res').count() === 0 && await p.locator('[data-datei=lp]').count() === 1, 'Willkommen: eine Sicherung als Lehrplan wird abgelehnt');
await p.setInputFiles('[data-datei=lp]', {name: 'x.sqlehrplan.json', mimeType: 'application/json', buffer: lpDatei}); await p.waitForTimeout(200);
pruefe(/2 Lernbereiche, ca\. 34 Stunden/.test(await p.innerText('.wk-res')) && /Jahrgangsstufe 10, NTG/.test(await p.innerText('.wk-res')), 'Willkommen: Vorschau der Lehrplan-Datei');
await p.click('[data-wk=lpok]'); await p.waitForSelector('dialog.wizard[open]', {timeout: 4000}).catch(() => {}); await p.waitForTimeout(300);
pruefe(await p.locator('dialog.wizard').evaluate(d => d.open) && await p.locator('dialog.wizard [name=jgst]').inputValue() === '10', 'Willkommen: Lehrplan gespeichert, Assistent öffnet mit Stufe 10');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
pruefe(await p.evaluate(() => JSON.parse(localStorage.getItem('sp-ui')).willkommen) === 'aus', 'Willkommen: kommt danach nicht von selbst wieder');

await einst('app');
pruefe(/Web-App auf diesem Gerät/.test(await p.innerText('#platOpt')), 'Bereich „Web-App“ in Einstellungen › App und KI');
await einst('daten');
await p.setInputFiles('#bkFile', {name: 'b.json', mimeType: 'application/json', buffer: daten}); await p.waitForTimeout(300);
await p.click('[data-act=bkRestore]'); await p.waitForTimeout(700);
pruefe(await zahl(p, /(\d+) Klassen/) === 2, 'Sicherung eingespielt');

/* neu laden: Daten müssen noch da sein */
await p.reload(); await p.waitForTimeout(800);
await einst('daten');
pruefe(await zahl(p, /(\d+) Klassen/) === 2, 'Daten nach Neuladen noch da');
/* neue Version: Hinweis erscheint, wenn eine fertig geladene Version wartet (hier nachgestellt; der echte Ablauf ist von Hand geprüft) */
await einstZu();
pruefe(await p.evaluate(() => !!navigator.serviceWorker.controller), 'Seite wird vom Service Worker gesteuert');
await p.evaluate(() => sessionStorage.setItem('fakeupd', '1')); await p.reload(); await p.waitForSelector('#updLeiste', {timeout: 5000}).catch(() => {});
pruefe(await p.locator('#updLeiste').isVisible() && /neue Version/.test(await p.innerText('#updLeiste')), 'Hinweis auf neue Version erscheint');
await p.click('#updLeiste [data-upd=jetzt]'); await p.waitForTimeout(200);
pruefe(await p.evaluate(() => window.__skip === 1), '„Jetzt neu laden“ gibt die neue Version frei (SKIP_WAITING)');
await p.evaluate(() => sessionStorage.removeItem('fakeupd')); await p.reload(); await p.waitForTimeout(800);
pruefe(await p.locator('#updLeiste').count() === 0, 'Ohne wartende Version kein Hinweis');
await einst('app'); await p.click('[data-act="pl:update"]'); await p.waitForTimeout(600);
pruefe(/neueste Version|neue Version/.test(await p.innerText('#toast')), 'Manuelle Suche nach einer neuen Version antwortet');
await einstZu();

/* Abgleich mit einer Datei vom anderen Gerät: neuere und neue Einträge kommen an */
{
  const o = JSON.parse(daten.toString()), k0 = o.sammlungen.klassen[0];
  o.sammlungen.klassen.push({...k0, id: 'abgl-neu', name: 'Neu vom Mac', _g: Date.now() + 5000});
  await p.setInputFiles('#abglFile', {name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(o))}); await p.waitForTimeout(400);
  pruefe(/Aus der Datei übernommen/.test(await p.innerText('#dlg')), 'Abgleich: Vorschau zeigt Änderungen');
  await p.click('[data-act=abglNurHier]'); await p.waitForTimeout(700);
  await einst('daten');
  pruefe(await zahl(p, /(\d+) Klassen/) === 3, 'Abgleich: neue Klasse übernommen');
  pruefe(/Zuletzt abgeglichen/.test(await p.textContent('#abglInfo')), 'Abgleich: Datum vermerkt');
}
await p.waitForTimeout(2200); await einst('daten');
pruefe(/beim Start/.test(await p.innerText('#sbOpt')), 'Sicherungsstand beim Öffnen angelegt');
await einstZu();

/* Sequenz erzeugen und ohne Internet neu starten */
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(400);
await p.click('.view.on [data-v=k9a]'); await p.waitForTimeout(300);
await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(600);
if (await p.locator('#dlg').evaluate(d => d.open)) await p.click('#dlg button[value=save]'); await p.waitForTimeout(600);
await ctx.setOffline(true);
await p.goto(BASE + '#planung'); await p.waitForTimeout(1000);
await p.click('.view.on [data-v=k9a]').catch(() => {}); await p.waitForTimeout(300);
pruefe(/Stunden in \d+ Einheiten|Stunden Unterricht/.test(await p.innerText('main')), 'Start ohne Internet mit gespeicherter Sequenz');
await ctx.setOffline(false);

/* Export kommt als Download an (Teilen-Menü gibt es im Testbrowser nicht) */
const m = p.locator('main details.menu:has(summary:text("Exportieren"))').first();
await m.locator('summary').click();
const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}).catch(() => null), m.locator('button[data-act=ex][data-v=csv]').click()]);
pruefe(!!dl && dl.suggestedFilename().endsWith('.csv'), 'Export als Download');

/* Sicherungsstand zurückholen: ältester Stand (vor der Sequenz), danach den „vorher“-Stand wieder zurück */
await einst('daten');
await p.locator('#sbOpt details').evaluate(d => { d.open = true; });
await p.locator('#sbOpt [data-act=sbHol]').last().click(); await p.waitForTimeout(300);
await p.click('[data-act=sbHolOk]'); await p.waitForTimeout(1200);
await einst('daten');
pruefe(await zahl(p, /(\d+) Sequenzen/) === 0, 'Stand zurückgeholt: Sequenz wieder weg');
await p.locator('#sbOpt details').evaluate(d => { d.open = true; });
pruefe(/vor dem Zurückholen/.test(await p.innerText('#sbOpt')), 'jetziger Stand vorher gesichert');
await p.locator('#sbOpt .sbz:has-text("vor dem Zurückholen") [data-act=sbHol]').first().click(); await p.waitForTimeout(300);
await p.click('[data-act=sbHolOk]'); await p.waitForTimeout(1200);
await einst('daten');
pruefe(await zahl(p, /(\d+) Sequenzen/) === 1, 'Zurückholen rückgängig gemacht: Sequenz wieder da');
await einstZu();

/* KI-Anbieter wechseln (OpenAI), Verbindung testen gegen eine nachgebildete API, speichern */
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS'};
let oaiAnfrage = null;
await p.route('https://api.openai.com/**', r => {
  if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
  oaiAnfrage = {url: r.request().url(), auth: r.request().headers().authorization, body: r.request().postDataJSON()};
  return r.fulfill({status: 200, headers: {...cors, 'content-type': 'application/json'}, body: JSON.stringify({choices: [{message: {content: '{"ok":true}'}, finish_reason: 'stop'}]})});
});
await einst('app');
pruefe(/braucht die App einen KI-Dienst/.test(await p.innerText('#platOpt')), 'KI: ohne Schlüssel Hinweis auf Anbieter-Auswahl');
await p.selectOption('#plAnbieter', 'openai'); await p.waitForTimeout(200);
pruefe(await p.inputValue('#plModell') === 'gpt-6-sol', 'KI: OpenAI schlägt GPT-6 Sol vor');
await p.fill('#plKey', 'sk-test-openai');
await p.click('[data-act="pl:kiTest"]'); await p.waitForTimeout(600);
pruefe(/Verbindung klappt/.test(await p.textContent('#plKiStatus')) && oaiAnfrage?.auth === 'Bearer sk-test-openai' && oaiAnfrage?.body?.response_format?.type === 'json_object', 'KI: Verbindung testen mit OpenAI');
await p.selectOption('#plAnbieter', 'mistral'); await p.waitForTimeout(200);
pruefe(/Mistral lässt Anfragen direkt aus dem Browser/.test(await p.innerText('#platOpt')), 'KI: Hinweis zu Mistral in der Web-App');
await p.selectOption('#plAnbieter', 'openai'); await p.waitForTimeout(200);
await Promise.all([p.waitForEvent('load'), p.click('[data-act="pl:keySet"]')]); await p.waitForTimeout(800);
await einst('app');
pruefe(/aktiv mit OpenAI/.test(await p.innerText('#platOpt')), 'KI: OpenAI ist nach dem Speichern aktiv');
pruefe(await p.evaluate(() => localStorage.getItem('sequenzplaner-ki-schluessel-openai')) === 'sk-test-openai', 'KI: Schlüssel je Anbieter im Browser');

/* Daten auf dem Gerät löschen: zweimal tippen, danach leer */
await einst('app');
await p.click('[data-act="pl:allesLoeschen"]');
pruefe(/Wirklich/.test(await p.textContent('[data-act="pl:allesLoeschen"]')), 'Löschen fragt nach');
await Promise.all([p.waitForEvent('load'), p.click('[data-act="pl:allesLoeschen"]')]); await p.waitForTimeout(800);
await einst('daten');
pruefe(await zahl(p, /(\d+) Klassen/) === 0, 'Daten auf dem Gerät gelöscht');

pruefe(!jsFehler.length, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));
await b.close();
if (fehler.length) { console.error(`\n${fehler.length} Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nAlle Prüfungen bestanden.');
