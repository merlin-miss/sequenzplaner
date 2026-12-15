/* Layout im echten Browser: gleiche Inhaltsbreite auf allen Seiten (1402, 1280, 390 px), Kennzahl-Karten
   (Akzentkante, Zahlenfarbe) und Klassenfilter (aktiver Chip) nach dem Entwurf „Meine Woche“.
   Aufruf: npm run test:smoke (startet vite preview auf Port 4173) */
import {chromium} from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const roh = JSON.parse(fs.readFileSync(new URL('./fixtures/testdaten.json', import.meta.url)));
const daten = Buffer.from(JSON.stringify(roh));
const fehler = [];
const pruefe = (ok, was) => { if (!ok) fehler.push(was); console.log((ok ? '✓ ' : '✗ ') + was); };
const ACCENT = 'rgb(224, 71, 91)'; /* #e0475b */
const LINIE = 'rgb(232, 223, 225)'; /* #e8dfe1 */
const SEITEN = ['woche', 'stundenplan', 'planung', 'kalender', 'einrichtung'];

const b = await chromium.launch();
const p = await b.newPage({viewport: {width: 1402, height: 900}});
const jsFehler = []; p.on('pageerror', e => jsFehler.push(e.message));
await p.addInitScript(() => { window.claude = {use: () => null}; });
await p.route(u => !u.href.startsWith(BASE), r => r.abort());

/* Testdaten einspielen (wie die Rauchtests über die Sicherung) */
await p.goto(BASE + '#einstellungen'); await p.waitForTimeout(600);
await p.click('[data-act=einst]'); await p.click('#einstNav [data-v=daten]'); await p.waitForTimeout(150);
await p.setInputFiles('#bkFile', {name: 'b.json', mimeType: 'application/json', buffer: daten}); await p.waitForTimeout(200);
await p.click('[data-act=bkRestore]'); await p.waitForTimeout(800);
await p.keyboard.press('Escape'); await p.waitForTimeout(150);

/* Inhaltsbreite: je Viewport dieselbe Breite und derselbe linke Rand auf allen Seiten */
for (const w of [1402, 1280, 390]) {
  await p.setViewportSize({width: w, height: 900});
  const maße = {};
  for (const v of SEITEN) {
    await p.goto(BASE + '#' + v); await p.waitForTimeout(250);
    maße[v] = await p.evaluate(v => {
      /* Inhaltsbreite ohne Seitenrand: das ist die Fläche, die die Seite wirklich nutzt */
      const el = document.querySelector('#v-' + v + ' > .wrap'), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const links = parseFloat(cs.paddingLeft), rechts = parseFloat(cs.paddingRight);
      return [Math.round(r.left + links), Math.round(r.width - links - rechts)];
    }, v);
  }
  const erste = maße.woche;
  const gleich = SEITEN.every(v => maße[v][0] === erste[0] && maße[v][1] === erste[1]);
  pruefe(gleich, `Inhaltsbreite bei ${w} px gleich auf allen Seiten (${erste[1]} px, Rand ${erste[0]} px)${gleich ? '' : ' – ' + JSON.stringify(maße)}`);
  if (w === 390) pruefe(erste[0] === 16 && erste[1] === 358, `Handy: Inhalt füllt die Breite mit 16 px Seitenrand (Inhalt ${erste[1]} px, Rand ${erste[0]} px)`);
}

/* Kennzahl-Karten auf der Woche bei 1402 px */
await p.setViewportSize({width: 1402, height: 900});
await p.goto(BASE + '#woche'); await p.waitForTimeout(300);
const kz = await p.evaluate(() => [...document.querySelectorAll('#wStats .kz')].map(k => ({
  kante: getComputedStyle(k, '::before').backgroundColor,
  kanteBreite: getComputedStyle(k, '::before').width,
  zahlFarbe: getComputedStyle(k.querySelector('b')).color,
  spalten: getComputedStyle(document.getElementById('wStats')).gridTemplateColumns.split(' ').length,
})));
pruefe(kz.length === 3, 'Woche: drei Kennzahl-Karten');
pruefe(kz[0]?.kante === ACCENT && kz[2]?.kante === ACCENT && kz[1]?.kante === LINIE, `Akzentkante: Karte 1 und 3 in Akzent, Karte 2 neutral (${kz.map(k => k.kante).join(' | ')})`);
pruefe(kz.every(k => k.kanteBreite === '3px'), 'Akzentkante ist 3 px breit');
pruefe(kz[2]?.zahlFarbe === ACCENT && kz[0]?.zahlFarbe !== ACCENT && kz[1]?.zahlFarbe !== ACCENT, 'Zahlenfarbe: nur „Noch nicht geplant“ in Akzent');
pruefe(kz.length === 3 && kz.every(k => k.spalten === 3), 'Kennzahlen: drei gleich breite Spalten');

/* Klassenfilter: aktiver Chip, „Alle Klassen“ ist ohne Auswahl aktiv, die Kopfzeile „Klasse“ ist weg */
const aktiv = async v => p.evaluate(v => [...document.querySelectorAll('.view.on .kwahl .chip[aria-pressed=true]')].map(c => c.dataset.v), v);
pruefe(await p.locator('#ctxRow').count() === 0, 'Keine Kopfzeile „Klasse“ mehr');
for (const v of ['woche', 'stundenplan', 'planung', 'kalender']) {
  await p.goto(BASE + '#' + v); await p.waitForTimeout(250);
  const a = await aktiv(v);
  pruefe(a.length === 1, `${v}: genau ein aktiver Chip (${JSON.stringify(a)})`);
}
await p.goto(BASE + '#stundenplan'); await p.waitForTimeout(250);
await p.click('.view.on .kwahl [data-v=k9a]'); await p.waitForTimeout(250);
pruefe((await aktiv('stundenplan')).join() === 'k9a', 'Stundenplan: nach Klick auf 9a ist genau dieser Chip aktiv');
const chip = await p.evaluate(() => {
  const c = document.querySelector('.view.on .kwahl .chip[aria-pressed=true]');
  const cs = getComputedStyle(c);
  return {hg: cs.backgroundColor, fs: cs.fontSize, fw: cs.fontWeight};
});
pruefe(chip.hg === ACCENT && chip.fs === '13px' && chip.fw === '600', `aktiver Chip: Akzent, 13 px, Gewicht 600 (${JSON.stringify(chip)})`);
const abstand = await p.evaluate(() => getComputedStyle(document.querySelector('.view.on .kwahl')).marginBottom);
pruefe(abstand === '20px', `Abstand Chips zum Titel 20 px (${abstand})`);

pruefe(jsFehler.length === 0, `keine JavaScript-Fehler${jsFehler.length ? ': ' + jsFehler.join('; ') : ''}`);
await b.close();
if (fehler.length) { console.log(`\n${fehler.length} Prüfung(en) fehlgeschlagen`); process.exit(1); }
console.log('\nLayout-Prüfung bestanden');
