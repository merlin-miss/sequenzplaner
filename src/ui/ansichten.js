/* Sequenzplaner – Ansichten: Navigation, Kopfzeile und Rahmen der vier Bereiche (aus app.js ausgelagert) */
import {AKZENTE, GROESSEN, THEMEN, anwenden, groesse, startAnsicht} from '../core/einstellungen.js';
import {sjAktuell, sjLabel} from '../core/schuljahr.js';
import {klassenSj} from '../core/stunden.js';
import {listen, plan} from '../core/zustand.js';
import {renderKlassen, renderRegeln, renderSchuljahr, sjAlle} from './einrichtung.js';
import {renderEinst, renderKalender, renderLehrplan} from './einstellungen.js';
import {$, ALIAS, EIN, VIEWS, esc, kLabel, opts, pk, saveUi, ui} from './helfer.js';
import {renderSequenz} from './planung.js';
import {renderStundenplan} from './stundenplan.js';
import {renderWoche} from './woche.js';

/* ---------- Ansichten ---------- */
export function view() {
  const h = location.hash.slice(1);
  if (ALIAS[h]) { const [v, sub] = ALIAS[h]; if (sub) ui.ein = sub; try { history.replaceState(null, '', '#' + v); } catch {} return v; }
  return VIEWS.includes(h) ? h : startAnsicht(ui, klassenSj(ui.sj || sjAktuell()).some(k => plan(k.id)));
}
export function render() {
  if (!ui.sj || !sjAlle().includes(ui.sj)) ui.sj = sjAktuell();
  const v = view(), ks = klassenSj(ui.sj);
  anwenden(ui, document.documentElement, aktFach(v));
  for (const n of VIEWS) $('v-' + n).classList.toggle('on', n === v);
  ui.letzte = v;
  document.querySelectorAll('.nav a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (document.activeElement !== $('selSj')) $('selSj').innerHTML = opts(sjAlle().map(id => [id, 'Schuljahr ' + sjLabel(id)]), ui.sj);
  /* Klassenwahl einmal oben: im Kalender mit „Alle“, in der Planung immer genau eine Klasse */
  if (ui.klasse && !ks.find(k => k.id === ui.klasse)) ui.klasse = '';
  $('ctxRow').hidden = v === 'einrichtung' || v === 'woche' || v === 'kalender' || !ks.length; /* in der Woche und im Kalender sitzt die Klassenwahl auf der Seite selbst */
  const aktiv = v === 'planung' ? pk()?.id : ui.klasse;
  $('kChips').innerHTML = ((v === 'woche' || v === 'stundenplan') && ks.length ? `<button class="chip" data-act="kl" data-v="" aria-pressed="${!ui.klasse}">Alle Klassen</button>` : '') + ks.map(k => `<button class="chip" data-act="kl" data-v="${esc(k.id)}" aria-pressed="${aktiv === k.id}">${v === 'planung' ? `<i class="cdot${plan(k.id) ? ' ok' : ''}" title="${plan(k.id) ? 'Sequenz vorhanden' : 'noch keine Sequenz'}"></i>` : ''}${esc(kLabel(k))}</button>`).join('') + (v === 'planung' || !ks.length ? `<button class="chip add" data-act="klNeu">+ Klasse</button>` : '');
  ({woche: renderWoche, stundenplan: renderStundenplan, planung: renderSequenz, kalender: renderKalender, einrichtung: renderEinrichtung})[v]();
  if ($('einst').open) renderEinst();
  hoehe();
  saveUi();
}
const THEMES = [['light', 'Hell', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'], ['dark', 'Dunkel', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'], ['', 'Automatisch (wie System bzw. Claude)', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>']];
/* Fach der gerade gezeigten Klasse (für die Fach-Akzentfarbe); leer = geteilter Bereich */
function aktFach(v = view()) {
  const k = v === 'planung' ? pk() : v === 'woche' || v === 'kalender' || v === 'stundenplan' ? klassenSj(ui.sj).find(x => x.id === ui.klasse) : null;
  return k?.fach || '';
}
const akzKnoepfe = (wert, f) => AKZENTE.map(([v, n]) => (v = !v && f ? 'standard' : v, `<button data-act="${f ? 'akzFach' : 'akzent'}"${f ? ` data-f="${esc(f)}"` : ''} data-v="${v}" data-akz="${!v || v === 'standard' ? 'std' : v}" aria-pressed="${(wert || '') === v}" title="${esc(n)}" aria-label="Akzentfarbe ${esc(n)}"><i></i><span>${esc(n)}</span></button>`)).join('');
export function darst_() {
  anwenden(ui, document.documentElement, $('einst').open ? '' : aktFach());
  $('thm').innerHTML = THEMES.map(([v, n, i]) => `<button data-act="theme" data-v="${v}" aria-pressed="${(ui.theme || '') === v}" title="${n}">${i}<span>${esc(THEMEN.find(t => t[0] === v)[1])}</span></button>`).join('');
  $('akz').innerHTML = akzKnoepfe(ui.akzent, '');
  const af = ui.akzFach || {};
  $('akzFach').innerHTML = listen().faecher.map(f => `<div class="akzf"><span class="lbl">${esc(f.n)}</span><div class="akz" role="group" aria-label="Akzentfarbe ${esc(f.n)}"><button data-act="akzFach" data-f="${esc(f.k)}" data-v="" data-akz="wie" aria-pressed="${!af[f.k]}" title="wie geteilte Bereiche"><i></i><span>wie geteilte Bereiche</span></button>${akzKnoepfe(af[f.k], f.k)}</div></div>`).join('');
  $('zoomSeg').innerHTML = GROESSEN.map(([v, n]) => `<button data-act="zoom" data-v="${v}" aria-pressed="${groesse(ui.zoom) === v}"><span style="font-size:${Math.round(13 * v)}px">${esc(n)}</span></button>`).join('');
  $('darstOpt').innerHTML = `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-uiopt="ruhig" ${ui.ruhig ? 'checked' : ''}><span>Bewegungen reduzieren<br><span class="hint">keine Animationen und Übergänge</span></span></label>`;
}
export const hoehe = () => document.documentElement.style.setProperty('--hh', $('top').offsetHeight + 'px');
export function initAnsichten1() {
  addEventListener('resize', hoehe);
}

function renderEinrichtung() {
  if (!EIN.some(([k]) => k === ui.ein)) ui.ein = 'klassen';
  $('einTabs').innerHTML = EIN.map(([k, n]) => `<button class="chip" role="tab" data-act="ein" data-v="${k}" aria-selected="${ui.ein === k}" aria-pressed="${ui.ein === k}">${esc(n)}</button>`).join('');
  document.querySelectorAll('#v-einrichtung .sub').forEach(x => x.classList.toggle('on', x.dataset.sub === ui.ein));
  ({klassen: renderKlassen, ln: renderRegeln, sj: renderSchuljahr, lehrplan: renderLehrplan})[ui.ein]();
}
