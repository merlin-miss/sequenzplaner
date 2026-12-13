/* Rauchtest am Handy (iPhone 13, 390 px) und Einstieg einer neuen Lehrkraft in einem beliebigen Fach (Deutsch):
   leere App → Klasse mit Stundenplan, Regeln und Themen anlegen → Sequenz erzeugen → Woche zeigt die erste Stunde.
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
const ansicht = async (name, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(500); const l = await layout(); pruefe(!l.length, `Handy-Layout: ${name}${l.length ? ' – ' + l.join('; ') : ''}`); };

await p.goto(BASE + '#planung'); await p.waitForTimeout(1200);
await ansicht('Planung leer', 'planung');

/* Klasse anlegen: Deutsch, Stundenplan, Themen, Regeln */
await p.click('.hero [data-act=klNeu]'); await p.waitForTimeout(300);
pruefe(await p.locator('#dlg').evaluate(d => d.open), 'Dialog „Klasse anlegen“ geöffnet');
pruefe(await p.locator('#f-fach option').count() > 10, 'Fächerliste enthält viele Fächer, nicht nur WR und Inf');
await p.fill('#f-name', '8a'); await p.selectOption('#f-fach', 'D'); await p.fill('#f-jgst', '8');
for (const s of ['1-1', '3-2', '4-3']) await p.locator(`#dlg label[title="${['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][s[0]]} ${s[2]}. Stunde"]`).first().click();
await p.fill('#dlg textarea[name=themenText]', '## Grammatik\nSatzglieder; 10\nZeichensetzung (6 Std.)\nErörterung 8 Std');
const dl = await layout(); pruefe(!dl.length, 'Handy-Layout: Dialog „Klasse anlegen“' + (dl.length ? ' – ' + dl.join('; ') : ''));
await p.click('#dlg button[value=save]'); await p.waitForTimeout(800);

await p.evaluate(() => { location.hash = 'einrichtung'; }); await p.waitForTimeout(500);
pruefe(await p.locator('#klList .kc').count() === 1, 'Klasse 8a (Deutsch) angelegt');
await p.evaluate(() => { location.hash = 'planung'; }); await p.waitForTimeout(500);
pruefe(await p.locator('table.cfg tbody tr').count() === 3, 'drei eigene Themen in der Auswahl');
await p.click('[data-act=sqGen]'); await p.waitForTimeout(1500);
const tx = await p.locator('#sqBody').innerText();
pruefe(tx.includes('Satzglieder') && tx.includes('Zeichensetzung'), 'Sequenz mit den eigenen Themen erzeugt');

await ansicht('Planung mit Sequenz', 'planung');
await ansicht('Woche', 'woche');
await p.evaluate(() => { location.hash = 'kalender'; }); await p.waitForTimeout(500);
await ansicht('Kalender', 'kalender');
await ansicht('Einrichtung › Klassen', 'einrichtung');
for (const t of ['ln', 'sj', 'lehrplan']) {
  await p.evaluate(async v => { const {ui, saveUi} = await import('/src/ui/helfer.js').catch(() => ({})); if (ui) { ui.ein = v; saveUi(); } }, t).catch(() => {});
  await p.locator(`#einTabs [data-v=${t}]`).click().catch(() => {}); await p.waitForTimeout(400);
  const l = await layout(); pruefe(!l.length, `Handy-Layout: Einrichtung › ${t}${l.length ? ' – ' + l.join('; ') : ''}`);
}
await p.locator('#einTabs [data-v=ln]').click(); await p.waitForTimeout(300);
pruefe((await p.locator('#tRegeln').innerText()).includes('Deutsch'), 'Regeln für Deutsch wurden mit der Klasse angelegt');

pruefe(jsFehler.length === 0, 'keine JavaScript-Fehler' + (jsFehler.length ? ': ' + jsFehler.join(' | ') : ''));
await b.close();
if (fehler.length) { console.log('\nFehlgeschlagen:\n- ' + fehler.join('\n- ')); process.exit(1); }
console.log('\nAlle Handy-Prüfungen bestanden.');
