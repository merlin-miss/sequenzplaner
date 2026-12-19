/* Erzeugt alle Symbol-Dateien aus der Tabelle in src/core/symbol.js:
   - Web-App: public/icons/ (PNG in mehreren Größen, maskierbares Symbol, SVG)
   - Desktop-App: assets/app-icon.png (daraus erzeugt „tauri icon“ die Bundle-Symbole) und je Symbol src-tauri/icons/wahl/<id>.png,
     die die Desktop-Hülle einbettet, um das Symbol zur Laufzeit zu wechseln
   Aufruf: npm run icons (rendert mit Chromium über Playwright, Hintergrund bleibt transparent) */
import {chromium} from 'playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
import {SYMBOLE, symbolSvg} from '../src/core/symbol.js';

const wurzel = new URL('../', import.meta.url);
const pfad = p => new URL(p, wurzel).pathname;
const KACHEL = /<rect x="104" y="104" width="816" height="816" rx="190" fill="(#[0-9a-f]{6})"\/>/;

/* Fürs maskierbare Symbol und das Home-Bildschirm-Symbol von iOS: deckende Kachel über die ganze Fläche (iOS rundet selbst ab),
   Motiv verkleinert (maskierbar: Sicherheitszone 82 %) */
function maskierbar(svg, faktor = 0.82) {
  const m = svg.match(KACHEL);
  if (!m) throw new Error('Kachel im Pillen-SVG nicht gefunden');
  const rest = svg.replace(KACHEL, '').replace(/^(<svg [^>]*>)/, '').replace(/<\/svg>$/, '');
  const kopf = svg.match(/^<svg [^>]*>/)[0];
  return `${kopf}<rect width="1024" height="1024" fill="${m[1]}"/><g transform="translate(512 512) scale(${faktor}) translate(-512 -512)">${rest}</g></svg>`;
}

const pillen = symbolSvg('pillen');
const ZIELE = [
  [pillen, 'assets/app-icon.png', 1024],
  [pillen, 'public/icons/icon-512.png', 512],
  [pillen, 'public/icons/icon-192.png', 192],
  [maskierbar(pillen, 0.9), 'public/icons/apple-touch-icon.png', 180],
  [pillen, 'public/icons/favicon-48.png', 48],
  [maskierbar(pillen), 'public/icons/maskable-512.png', 512],
  ...SYMBOLE.map(s => [s.svg, `src-tauri/icons/wahl/${s.id}.png`, 512]),
];

mkdirSync(pfad('src-tauri/icons/wahl'), {recursive: true});
writeFileSync(pfad('public/icons/sequenzplaner-icon.svg'), pillen);
writeFileSync(pfad('public/icons/favicon.svg'), pillen);

const browser = await chromium.launch();
const seite = await browser.newPage();
for (const [svg, datei, px] of ZIELE) {
  await seite.setViewportSize({width: px, height: px});
  await seite.setContent(`<body style="margin:0;background:transparent"><img width="${px}" height="${px}" style="display:block" src="data:image/svg+xml,${encodeURIComponent(svg)}"></body>`);
  await seite.waitForFunction(() => document.images[0].complete);
  await seite.screenshot({path: pfad(datei), omitBackground: true, clip: {x: 0, y: 0, width: px, height: px}});
  console.log('✓ ' + datei);
}
await browser.close();
