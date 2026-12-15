/* Sequenzplaner – App-Symbol: Auswahl in den Einstellungen und Anwenden auf Favicon, Kopfzeilen-Logo und Desktop-Hülle.
   Die Symbole selbst stehen in core/symbol.js; die Wahl liegt je Gerät in ui.symbol. */
import {STANDARD_SYMBOL, SYMBOLE, faviconUrl, symbolHinweis, symbolId, symbolSetzenLeise, symbolSvg} from '../core/symbol.js';
import {platform} from '../platform/index.js';
import {esc, ui} from './helfer.js';
import {MAC} from './suche.js';

const mitAria = svg => svg.replace('<svg ', '<svg aria-hidden="true" ');

/* Kacheln der Auswahl (Einstellungen › Darstellung) */
export const symbolKnoepfe = () => SYMBOLE.map(s => `<button type="button" data-act="symbol" data-v="${s.id}" aria-pressed="${symbolId(ui.symbol) === s.id}" title="${esc(s.name)}">${mitAria(s.svg)}<span>${esc(s.name)}</span></button>`).join('');
export const symbolHinweisText = () => symbolHinweis(platform.name, MAC);

/* Icon-Links, die die Seite selbst mitbringt (Web-App): für das Standard-Symbol bleiben sie wie sie sind (PNG-Rückfall für Safari) */
let statisch = null;
function faviconSetzen(id) {
  if (statisch === null) statisch = [...document.querySelectorAll('link[rel~=icon]')];
  document.querySelectorAll('link[rel~=icon]').forEach(l => l.remove());
  if (id === STANDARD_SYMBOL && statisch.length) { document.head.append(...statisch); return; }
  const l = document.createElement('link');
  l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = faviconUrl(id);
  document.head.append(l);
}

/* Gewähltes Symbol überall anwenden: Favicon, Logo in der Kopfzeile, Dock bzw. Fenstersymbol der Desktop-App */
export async function symbolAnwenden() {
  const id = symbolId(ui.symbol);
  faviconSetzen(id);
  const marke = document.querySelector('.brand svg');
  if (marke) marke.outerHTML = mitAria(symbolSvg(id));
  await symbolSetzenLeise(platform.symbolSetzen, id);
}
