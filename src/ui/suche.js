/* Sequenzplaner – Suche und Befehle (⌘K) (aus app.js ausgelagert) */
import {P, heute, kurzD, stdLabel} from '../core/datum.js';
import {THEMEN} from '../core/einstellungen.js';
import {zuordnen} from '../core/sequenz.js';
import {klassenSj, termineSj} from '../core/stunden.js';
import {ARTEN, S, plan, thema} from '../core/zustand.js';
import {HILFE} from '../hilfe.js';
import {platform} from '../platform/index.js';
import {render, view} from './ansichten.js';
import {einstAuf} from './einstellungen.js';
import {wocheDruck} from './export.js';
import {$, EIN, ES, an, esc, fachName, kLabel, pk, saveUi, ui} from './helfer.js';
import {hilfeAuf, menusZu, tipWeg} from './hilfe-tasten.js';
import {closeDlg} from './ical.js';
import {artK, matSuch, matZeig, normS} from './material.js';
import {EXPORTE, TYPEN, cfgFuer, offen} from './planung.js';
import {sbJetzt} from './sicherung.js';
import {vertretungDlg} from './unterrichtshilfen.js';
import {wocheStart} from './woche.js';

/* ---------- Suche und Befehle (⌘K) ---------- */
export const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const cmd = {q: '', i: 0, list: []};
export function cmdTun(act, v) { const b = document.createElement('button'); b.hidden = true; b.dataset.act = act; if (v != null) b.dataset.v = v; document.body.append(b); b.click(); b.remove(); }
export const geh = (hash, f) => { if (location.hash.slice(1) !== hash) location.hash = hash; else render(); if (f) setTimeout(f, 60); };
function stundeZeigen(k, it) {
  ui.klasse = k.id; ui.fTh = ''; offen.add(it.id); saveUi();
  geh('planung', () => { const tr = document.querySelector(`.seq tr[data-k] [data-act=auf][data-v="${CSS.escape(it.id)}"]`)?.closest('tr'); if (tr) { tr.scrollIntoView({block: 'center', behavior: 'smooth'}); tr.classList.add('moved'); } });
}
function cmdEintraege() {
  const E = [], ks = klassenSj(ui.sj), hd = heute(), kA = pk();
  const ICO = {v: '→', k: 'Kl', s: 'St', t: 'Th', m: 'Mat', a: '⚡', tm: 'Te'};
  const add = (g, ic, t, sub, run, such = '', rt = '') => E.push({g, ic: ICO[ic] || ic, t, sub, run, s: normS(t + ' ' + sub + ' ' + such), rt});
  for (const [h, t, sub] of [['woche', 'Woche', 'Stunden dieser Woche, Ist-Stand, To-dos'], ['stundenplan', 'Stundenplan', 'Wochenraster der Klassen oder aller Klassen'], ['planung', 'Planung', 'Sequenz der gewählten Klasse'], ['kalender', 'Kalender', 'Monate, Termine, Ferien']]) add('Gehe zu', 'v', t, sub, () => geh(h));
  for (const [id, t] of EIN) add('Gehe zu', 'v', 'Einrichtung › ' + t, 'Klassen, Regeln, Schuljahr, Lehrplan', () => { ui.ein = id; geh('einrichtung'); });
  for (const [id, t] of ES) if (id !== 'app' || platform.einstellungenHtml()) add('Gehe zu', 'v', 'Einstellungen › ' + t, 'Zahnrad oben rechts', () => einstAuf(id), id === 'daten' ? 'backup sicherung' : id === 'app' ? 'ki schlüssel update' : id === 'darst' ? 'farbe dunkel hell schrift' : '');
  for (const [id, t] of HILFE) add('Hilfe', '?', 'Hilfe › ' + t, id === 'tasten' ? 'alle Kürzel auf einen Blick' : 'kurz erklärt', () => hilfeAuf(id), id === 'tasten' ? 'shortcuts tastatur kürzel' : id === 'sicherung' ? 'backup' : '');
  for (const k of ks) add('Klassen', 'k', kLabel(k), `${fachName(k.fach)} · Jgst. ${k.jgst}${plan(k.id) ? ' · Sequenz vorhanden' : ' · noch keine Sequenz'}`, () => { ui.klasse = k.id; ui.fTh = ''; saveUi(); const v = view(); geh(v === 'einrichtung' ? 'planung' : v); }, k.name);
  /* nächste Stunden (ohne Suchbegriff) */
  const naechste = [];
  for (const k of ks) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) { if (!r.it) continue; const th = thema(r.it.themaId);
      const sub = `${kLabel(k)} · ${kurzD(r.d)}, ${stdLabel(r)}${th && r.it.typ === 'stoff' ? ' · ' + th.titel : ''}`;
      const e = {g: 'Stunden', ic: ICO.s, t: (TYPEN[r.it.typ] && r.it.typ !== 'stoff' ? TYPEN[r.it.typ].n + ': ' : '') + r.it.titel, sub, run: () => stundeZeigen(k, r.it), s: normS(r.it.titel + ' ' + sub + ' ' + (r.it.ziele || []).join(' ') + ' ' + (r.it.inhalte || []).join(' ') + ' ' + (r.it.notiz || '') + ' ' + (r.it.ha || '')), rt: r.d === hd ? 'heute' : '', d: r.d};
      E.push(e); if (r.d >= hd) naechste.push(e); } }
  /* Themen der Klassen-Sequenz */
  if (kA && plan(kA.id)) for (const x of cfgFuer(kA).themen.filter(x => x.on && thema(x.id))) add('Lehrplanthemen', 't', thema(x.id).titel, `${kLabel(kA)} · nur dieses Thema in der Planung zeigen`, () => { ui.klasse = kA.id; ui.fTh = x.id; saveUi(); geh('planung'); }, thema(x.id).lernbereich);
  if (an('material')) for (const m of S.material) E.push({g: 'Material', ic: artK(m.art).slice(0, 3), t: m.titel, sub: [m.art, m.afb ? 'AFB ' + m.afb : '', (m.themaIds || []).map(x => thema(x)?.titel).filter(Boolean)[0] || ''].filter(Boolean).join(' · '), run: () => matZeig(m.id), s: matSuch(m), mat: 1});
  for (const t of termineSj(ui.sj)) add('Termine', 'tm', t.titel, `${kurzD(t.von)}${t.bis && t.bis !== t.von ? ' – ' + kurzD(t.bis) : ''} · ${ARTEN[t.art]?.n || t.art || 'Termin'}`, () => { geh('kalender', () => cmdTun('tmEdit', t.id)); });
  /* Aktionen */
  const A = [['Neuer Termin', 'Ausfall, Klassenfahrt, Sperrzeit …', () => geh('kalender', () => cmdTun('tmNeu'))], ['Klasse anlegen und planen', 'Stundenplan, Lehrplan, Leistungsnachweise, Sequenz', () => cmdTun('klNeu')],
    ['Wochenplan kopieren', 'alle Stunden der Woche als Text', () => geh('woche', () => cmdTun('kbWoche'))], ['Woche als PDF drucken', 'A4 mit Stunden, HA, Material, To-dos', () => wocheDruck(wocheStart())], ['In den Mac-Kalender übernehmen', 'Stunden als .ics-Datei', () => cmdTun('macOpen')],
    ['Themen und Material aus Datei einspielen', 'Export-Datei einspielen', () => cmdTun('thOpen')]];
  if (kA && plan(kA.id)) A.push(['Themen und Prüfungen ändern', kLabel(kA), () => geh('planung', () => cmdTun('cfgOpen'))], ['KI: fehlende Lernziele ergänzen', kLabel(kA), () => geh('planung', () => cmdTun('kiTitel'))], ['Letzte Änderung rückgängig', kLabel(kA), () => geh('planung', () => cmdTun('undo'))],
    ...EXPORTE.map(([v, t, sub]) => ['Exportieren: ' + t, kLabel(kA) + ' · ' + sub, () => geh('planung', () => cmdTun('ex', v))]));
  for (const [v, t] of THEMEN) A.push(['Darstellung: ' + t, 'Farbmodus', () => cmdTun('theme', v)]);
  if (platform.sicherungen) A.push(['Jetzt einen Sicherungsstand anlegen', (MAC ? '⌘' : 'Strg') + '+S', () => sbJetzt()]);
  for (const t of termineSj(ui.sj).filter(t => an('vertretung') && t.art === 'ich' && (t.bis || t.von) >= hd)) A.push(['Vertretung vorbereiten: ' + t.titel, kurzD(t.von), () => vertretungDlg(t.id)]);
  for (const [t, sub, run] of A) add('Aktionen', 'a', t, sub, run);
  return {E, naechste: naechste.sort((a, b) => a.d.localeCompare(b.d)).slice(0, 4)};
}
function cmdFilter() {
  const {E, naechste} = cmdEintraege(), w = normS(cmd.q).split(/\s+/).filter(Boolean);
  if (!w.length) return [...naechste.map(e => ({...e, g: 'Als Nächstes'})), ...E.filter(e => e.g === 'Gehe zu' || e.g === 'Klassen'), ...E.filter(e => e.g === 'Aktionen').slice(0, 5)];
  const score = e => { const t = normS(e.t); let sc = 0; for (const x of w) { if (!e.s.includes(x) && !t.includes(x)) return -1; sc += t.startsWith(x) ? 6 : new RegExp('\\b' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t) ? 4 : t.includes(x) ? 3 : 1; } return sc; };
  const LIM = {Stunden: 8, Material: 8, Termine: 5, Lehrplanthemen: 6};
  const grp = new Map();
  for (const e of E) { const sc = score(e); if (sc < 0) continue; (grp.get(e.g) || grp.set(e.g, []).get(e.g)).push({...e, sc}); }
  const ORD = ['Gehe zu', 'Klassen', 'Aktionen', 'Lehrplanthemen', 'Stunden', 'Material', 'Termine', 'Hilfe'];
  const gs = [...grp.entries()].map(([g, l]) => { l.sort((a, b) => b.sc - a.sc || (a.d && b.d ? Math.abs(P(a.d) - P(heute())) - Math.abs(P(b.d) - P(heute())) : 0)); return [g, l.slice(0, LIM[g] || 6), Math.max(...l.map(x => x.sc))]; });
  gs.sort((a, b) => b[2] - a[2] || ORD.indexOf(a[0]) - ORD.indexOf(b[0]));
  return gs.flatMap(([, l]) => l);
}
function cmdRender(neu) {
  const d = $('cmdk');
  if (neu) {
    d.innerHTML = `<div class="cq"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="cmdQ" type="text" autocomplete="off" spellcheck="false" placeholder="Klasse, Stunde, Thema, Material oder Aktion …" aria-label="Suchen" role="combobox" aria-expanded="true" aria-controls="cmdL"><kbd>esc</kbd></div><div class="cl" id="cmdL" role="listbox"></div><div class="cf"><span><kbd>↑</kbd> <kbd>↓</kbd> wählen</span><span><kbd>↵</kbd> öffnen</span><span><kbd>${MAC ? '⌘' : 'Strg'}</kbd> <kbd>K</kbd> schließen</span></div>`;
    $('cmdQ').value = cmd.q;
  }
  cmd.list = cmdFilter(); cmd.i = Math.min(cmd.i, Math.max(0, cmd.list.length - 1));
  let g = '', h = '';
  cmd.list.forEach((e, i) => { if (e.g !== g) { g = e.g; h += `<div class="cg">${esc(g)}</div>`; } h += `<button type="button" class="ci${i === cmd.i ? ' on' : ''}" role="option" aria-selected="${i === cmd.i}" data-ci="${i}" id="ci-${i}"><span class="ic">${esc(e.ic)}</span><span class="tx"><b>${esc(e.t)}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</span><span class="rt">${esc(e.rt || '')}</span></button>`; });
  $('cmdL').innerHTML = h || `<div class="leer">Nichts gefunden für „${esc(cmd.q)}“.${S.material.length ? '' : '<br><span class="hint">Noch kein Material eingespielt.</span>'}</div>`;
  $('cmdQ').setAttribute('aria-activedescendant', cmd.list.length ? 'ci-' + cmd.i : '');
}
export function cmdkAuf() {
  const d = $('cmdk'); if (d.open) { d.close(); return; }
  menusZu(); if ($('dlg').open) closeDlg(); tipWeg?.();
  cmd.q = ''; cmd.i = 0; cmdRender(true); d.showModal(); $('cmdQ').focus();
}
function cmdGo(i) { const e = cmd.list[i]; if (!e) return; $('cmdk').close(); e.run(); }
export function initSuche1() {
  document.addEventListener('keydown', ev => {
    if (!$('cmdk').open || ev.target.id !== 'cmdQ') return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); const n = cmd.list.length; if (!n) return; cmd.i = (cmd.i + (ev.key === 'ArrowDown' ? 1 : -1) + n) % n;
      $('cmdL').querySelectorAll('.ci').forEach((b, j) => { b.classList.toggle('on', j === cmd.i); b.setAttribute('aria-selected', j === cmd.i); }); $('ci-' + cmd.i)?.scrollIntoView({block: 'nearest'}); $('cmdQ').setAttribute('aria-activedescendant', 'ci-' + cmd.i); }
    else if (ev.key === 'Enter') { ev.preventDefault(); cmdGo(cmd.i); }
  });
  document.addEventListener('input', ev => { if (ev.target.id === 'cmdQ') { cmd.q = ev.target.value; cmd.i = 0; cmdRender(false); } });
  document.addEventListener('click', ev => {
    const c = ev.target.closest?.('#cmdk .ci'); if (c) { cmdGo(Number(c.dataset.ci)); return; }
    if (ev.target.id === 'cmdk') $('cmdk').close();
  });
  document.addEventListener('mousemove', ev => { const c = ev.target.closest?.('#cmdk .ci'); if (c && Number(c.dataset.ci) !== cmd.i) { cmd.i = Number(c.dataset.ci); $('cmdL').querySelectorAll('.ci').forEach((b, j) => b.classList.toggle('on', j === cmd.i)); } });
  if ($('kbdK')) $('kbdK').textContent = MAC ? '⌘K' : 'Strg K';
}

