/* Rauchtest der Desktop-Fassung im Browser: die Tauri-Schnittstelle wird nachgebildet
   (Dateien im Speicher, Speichern-Dialog, Schlüsselbund). Prüft Speicher-Adapter, Exporte und Einstellungen.
   Aufruf: npm run test:smoke (läuft nach dem Web-Rauchtest) */
import {chromium} from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const daten = fs.readFileSync(new URL('./fixtures/testdaten.json', import.meta.url), 'utf-8');
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + 'Desktop: ' + was); };

const b = await chromium.launch();
const ctx = await b.newContext({viewport: {width: 1300, height: 900}});
/* Nachbildung von window.__TAURI_INTERNALS__; Dateien bleiben über Neuladen erhalten (sessionStorage) */
await ctx.addInitScript(() => {
  const ls = k => JSON.parse(sessionStorage.getItem(k) || 'null');
  const ss = (k, v) => sessionStorage.setItem(k, JSON.stringify(v));
  const S = ['klassen', 'termine', 'regeln', 'schuljahre', 'einstellungen', 'themen', 'plaene', 'material'];
  let cb = 0;
  window.__TAURI_INTERNALS__ = {
    transformCallback: () => ++cb,
    metadata: {currentWindow: {label: 'main'}, currentWebview: {label: 'main'}},
    async invoke(cmd, args) {
      const f = ls('dateien') || {};
      if (cmd === 'daten_laden') return Object.fromEntries(S.map(s => [s, f[s] || []]));
      if (cmd === 'daten_speichern') { f[args.sammlung] = args.inhalt; ss('dateien', f); return null; }
      if (cmd === 'ordner_info') return '/Users/test/Library/Application Support/app.sequenzplaner.desktop';
      if (cmd === 'datei_schreiben') { const e = ls('exporte') || []; e.push([args.pfad, args.inhalt.length]); ss('exporte', e); return null; }
      if (cmd === 'ki_schluessel_lesen') return ls('schluessel');
      if (cmd === 'ki_schluessel_setzen') { ss('schluessel', args.schluessel); return null; }
      if (cmd === 'ki_schluessel_loeschen') { ss('schluessel', null); return null; }
      if (cmd === 'plugin:app|version') return '0.1.0';
      if (cmd === 'plugin:updater|check') return ls('update') ? {rid: 1, currentVersion: '0.1.0', version: '0.2.0', date: null, body: 'Neue Funktionen', rawJson: {}} : null;
      if (cmd === 'plugin:dialog|save') return '/Users/test/Desktop/' + (args.options?.defaultPath || 'export');
      throw new Error('unbekannter Befehl ' + cmd);
    },
  };
});
const p = await ctx.newPage();
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
await p.route(u => !u.href.startsWith(BASE), r => r.abort());

await p.goto(BASE + '#einrichtung'); await p.waitForTimeout(800);
await p.click('button[data-act=ein][data-v=allg]'); await p.waitForTimeout(200);
pruefe(!(await p.locator('#platOpt').isHidden()) && /Application Support/.test(await p.textContent('#platOpt')), 'Bereich „Desktop-App“ mit Datenordner');
pruefe(/braucht die App einen eigenen Anthropic-API-Schlüssel/.test(await p.textContent('#platOpt')), 'ohne Schlüssel: Hinweis auf eigenen API-Schlüssel');
await p.setInputFiles('#bkFile', {name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(daten)}); await p.waitForTimeout(300);
await p.click('[data-act=bkRestore]'); await p.waitForTimeout(700);
let dateien = await p.evaluate(() => JSON.parse(sessionStorage.getItem('dateien')));
pruefe(dateien?.klassen?.length === 2 && dateien?.themen?.length === 5, 'Sicherung landet in den Dateien');

await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(300);
await p.click('#kChips [data-v=k9a]'); await p.waitForTimeout(300);
await p.locator('main [data-act=sqGen]').first().click(); await p.waitForTimeout(900);
dateien = await p.evaluate(() => JSON.parse(sessionStorage.getItem('dateien')));
pruefe(dateien?.plaene?.[0]?.items?.length > 50, 'erzeugte Sequenz wird gespeichert');

await p.reload(); await p.waitForTimeout(900);
await p.evaluate(() => location.hash = '#planung'); await p.waitForTimeout(400);
await p.click('#kChips [data-v=k9a]'); await p.waitForTimeout(300);
pruefe(/Stunden in 72 Einheiten/.test(await p.innerText('main')), 'nach Neustart ist alles wieder da');
pruefe(/Synchronisiert/.test(await p.textContent('#state')), 'Statusanzeige „Synchronisiert“');

for (const v of ['pdf', 'xlsx', 'csv']) {
  const m = p.locator('main details.menu:has(summary:text("Exportieren"))').first();
  await m.locator('summary').click();
  await m.locator(`button[data-act=ex][data-v=${v}]`).click(); await p.waitForTimeout(1500);
}
const exporte = await p.evaluate(() => JSON.parse(sessionStorage.getItem('exporte')) || []);
for (const ext of ['pdf', 'xlsx', 'csv']) pruefe(exporte.some(([n, s]) => n.endsWith('.' + ext) && s > 1000), `Export ${ext} über Speichern-Dialog`);

await p.evaluate(() => location.hash = '#einrichtung'); await p.waitForTimeout(300);
await p.click('button[data-act=ein][data-v=allg]'); await p.waitForTimeout(200);
await p.fill('#plKey', 'sk-ant-test');
await Promise.all([p.waitForEvent('load'), p.click('[data-act="pl:keySet"]')]); await p.waitForTimeout(900);
await p.evaluate(() => location.hash = '#einrichtung'); await p.waitForTimeout(300);
await p.click('button[data-act=ein][data-v=allg]'); await p.waitForTimeout(200);
pruefe(/Schlüssel ist im Schlüsselbund hinterlegt/.test(await p.textContent('#platOpt')), 'Schlüssel speichern schaltet KI ein');
pruefe(/Version 0\.1\.0/.test(await p.textContent('#platOpt')), 'zeigt die installierte Version');
await p.click('[data-act="pl:updCheck"]'); await p.waitForTimeout(400);
pruefe(/neueste Version/.test(await p.textContent('#platOpt')), 'Update-Suche: aktuell');
await p.evaluate(() => sessionStorage.setItem('update', 'true'));
await p.click('[data-act="pl:updCheck"]'); await p.waitForTimeout(400);
pruefe(/Version 0\.2\.0 ist verfügbar/.test(await p.textContent('#platOpt')) && await p.locator('[data-act="pl:updInst"]').count() === 1, 'Update-Suche: neue Version wird angeboten');
pruefe(!jsFehler.length, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));

await b.close();
if (fehler.length) { console.error(`\n${fehler.length} Desktop-Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nAlle Desktop-Prüfungen bestanden.');
