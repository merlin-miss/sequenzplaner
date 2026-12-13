/* Sequenzplaner – Oberfläche und Abläufe. Rechenlogik liegt in src/core (getestet), Daten in src/data. */
/* global XLSX */
import {platform} from './platform/index.js';
import * as libs from './lib/libs.js';
import {TAGE, MONATE, P, D, add, wd, kurzD, langD, heute, MONLANG, kw, tageZw, key, sumL, stdLabel, kurzT, newId} from './core/datum.js';
import {COLL, ARTEN, S, listen, allg, thema, plan, LNT} from './core/zustand.js';
import {sjLabel, sjListe, sjAktuell, sjInfo, tage} from './core/schuljahr.js';
import {stunden, termineSj, betrifft, klassenSj, hatDoppel} from './core/stunden.js';
import {THEMEN, AKZENTE, GROESSEN, STARTS, ERINNERN, startAnsicht, groesse, sicherungFaellig, anwenden} from './core/einstellungen.js';
import {AUTO, BEHALTEN, TAGE as SB_TAGE, ARTEN as SB_ARTEN, autoMinuten, behalten, fingerabdruck, autoFaellig, ausStempel, aufraeumen} from './core/sicherung.js';
import {TASTEN, tasteText, aktionFuer} from './core/tasten.js';
import {HILFE} from './hilfe.js';
import {ANLEITUNG, anleitungHtml} from './platform/ki-anleitungen.js';
import {ausfallEintragen, ausfallFolgen, ampel, angleichen, partner, OH_URL, ohZeitraum, ferienAusOH, sjAusFerien, ferienUnterschiede} from './core/alltag.js';
import {AMTLICH} from './data/ferien-by.js';
import {zuordnen, themenFuer, stdVorschlag, hjsVon, lnStandard, regelFuer, erzeugen, pin, pruef, verschieben, diffVerschieben} from './core/sequenz.js';

/* ================================================================
   SEQUENZPLANER – Schritt 1: Kalender und Rahmen
   Datenmodell (Claude-db, reines JSON):
     klassen   {id, sj, name, fach, jgst, kurs, zeitraum: jahr|hj1|hj2, slots:[{tag 1–5, std 1–11}], notiz}
     termine   {id, sj, titel, art, von, bis, ganztags, stVon, stBis, klassen:[] (leer = alle meine Klassen)}
     regeln    {id, fach, jgst, kurs, sa, saDauer, ka, ex, abstand, notiz}
     schuljahre {id "2026-27", start, ende, hj, ferien:[{n,von,bis}], aus:[Feiertagsdaten, die nicht frei sind]}  (nur Abweichungen)
     material  {id (wie Aufgabe der Werkstatt), titel, art, afb, be, minuten, operator, themaIds[], text, erwartung, quelle}  · plaene.items[].material = [ids]
     einstellungen {id:"listen", faecher, kurse} · {id:"allg", schonfrist, maxTag, maxWoche, ankuendigung, zeugnisPuffer}
   ================================================================ */
const VIEWS = ['woche', 'planung', 'kalender', 'einrichtung'];
/* alte Adressen auf die neuen Bereiche umleiten */
const ALIAS = {sequenz: ['planung'], termine: ['kalender'], klassen: ['einrichtung', 'klassen'], regeln: ['einrichtung', 'ln'], schuljahr: ['einrichtung', 'sj']};
const EIN = [['klassen', 'Klassen'], ['ln', 'Leistungsnachweise'], ['sj', 'Schuljahr und Ferien'], ['lehrplan', 'Fächer und Lehrplan']];
/* Bereiche im Einstellungen-Menü (Zahnrad oben rechts) */
const ES = [['darst', 'Darstellung'], ['start', 'Start und Woche'], ['planung', 'Planung und Stundenzeiten'], ['funk', 'Funktionen'], ['tasten', 'Tastenkürzel'], ['app', 'App und KI'], ['daten', 'Datensicherung']];
const STD = 10;

const PRESETS = [['fahrt', 'Klassenfahrt', 5], ['tag', 'Wandertag', 1], ['frei', 'Unterrichtsfreier Tag', 1], ['ich', 'Fortbildung', 1], ['sperre', 'Keine Leistungsnachweise', 5], ['hinweis', 'Elternsprechtag', 1]];
const FUNKTIONEN = [['heute', 'Heute-Karte', 'Nächste Stunde groß oben in der Woche'], ['vorb', '„Vorbereitet?“-Haken', 'Markieren, welche Stunden fertig vorbereitet sind'], ['material', 'Material aus der Werkstatt', 'Aufgaben an Stunden hängen'], ['verlauf', 'Stundenverlauf mit KI', 'Phasen und Tafelbild'], ['spiral', 'Wiederholung zum Einstieg', 'Fragen zu früheren Stunden auf der Heute-Karte'], ['fb', 'Rückmeldung nach der Stunde', '„Wie lief’s?“ nach dem Abhaken'], ['ln', 'Werkzeuge für Leistungsnachweise', 'Zusammenstellen, Ankündigung, Checkliste, Ergebnis'], ['korr', 'Korrekturlast', 'Kasten im Kalender und Warnung bei der Terminwahl'], ['vertretung', 'Vertretungsblätter', 'bei eigener Abwesenheit und für einzelne Stunden'], ['ampel', 'Ist gegen Soll', 'Ampel je Klasse: hinter dem Plan, wie viele Stunden bis zum Halbjahr'], ['parallel', 'Parallelklassen koppeln', 'zwei Klassen teilen einen Plan, jede mit eigenem Kalender'], ['uebersicht', 'Wochenübersicht aller Klassen', 'Klassen × Tage auf einen Blick, Raster als PDF'], ['ferien', 'Ferien automatisch abgleichen', 'neue Schuljahre über OpenHolidays (Internet)']];
const an = f => allg()['f_' + f] !== false;

let store = null;
const loaded = new Set();
const ui = Object.assign({sj: '', klasse: '', tmQ: '', tmArt: '', ein: 'klassen'}, (() => { try { return JSON.parse(localStorage.getItem('sp-ui')) || {}; } catch { return {}; } })());
if (ui.ein === 'allg') ui.ein = 'lehrplan'; /* früher Einrichtung › Allgemein */
/* Grundpalette einmal merken, bevor eine Akzentfarbe sie überschreibt: Farbfeld „Standard“ zeigt sie dann immer richtig */
document.documentElement.style.setProperty('--akz-std', getComputedStyle(document.documentElement).getPropertyValue('--grad').trim() || 'var(--grad)');
anwenden(ui, document.documentElement);
ui.woche = ''; /* Wochenansicht startet immer bei der aktuellen Woche */
if (ui.seqK) { if (!ui.klasse) ui.klasse = ui.seqK; delete ui.seqK; }
const saveUi = () => { try { localStorage.setItem('sp-ui', JSON.stringify(ui)); } catch {} };
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const opts = (arr, sel) => arr.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let toastT;
/* extra: weitere Knöpfe [[act, v, Beschriftung]] (z. B. „Puffer nutzen“ nach einem Ausfall) */
function toast(m, undo, extra = []) { const t = $('toast'); t.innerHTML = `<span>${esc(m)}</span>${extra.map(([a, v, l]) => `<button class="tbtn" data-act="${esc(a)}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}${undo ? '<button class="tbtn" data-act="undo">Rückgängig</button>' : ''}`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, extra.length ? 10000 : undo ? 6500 : 3800); }


const kLabel = k => k.name + ' ' + k.fach;
function pk() { const ks = klassenSj(ui.sj); return ks.find(k => k.id === ui.klasse) || ks[0] || null; }

const fachName = k => (listen().faecher.find(f => f.k === k) || {n: k}).n;
const kursName = k => (listen().kurse.find(f => f.k === k) || {n: k}).n;

/* ---------- Speicher ---------- */
function dbStore(db, onChange, onError) {
  return {kind: 'db',
    start() { for (const c of COLL) db.collection(c).onSnapshot(snap => { S[c] = snap.docs.map(d => ({...d.data(), id: d.id})); if (!snap.metadata.fromCache) loaded.add(c); onChange(); }, e => onError(e)); },
    async save(c, o) { const {id, ...rest} = o; await db.collection(c).doc(id).set(JSON.parse(JSON.stringify(rest))); },
    async remove(c, id) { await db.collection(c).doc(id).delete(); }};
}
function memStore(onChange) {
  return {kind: 'memory', start() { onChange(); },
    async save(c, o) { const i = S[c].findIndex(x => x.id === o.id); S[c] = i >= 0 ? S[c].map((x, j) => j === i ? o : x) : [...S[c], o]; onChange(); },
    async remove(c, id) { S[c] = S[c].filter(x => x.id !== id); onChange(); }};
}
/* Gekoppelte Parallelklassen: nach jedem Speichern eines Plans die Partner angleichen (Inhalte und Reihenfolge, nicht Ist-Stand und Termine) */
let syncLauf = false;
function fixAbbild(k, p) {
  const sj = sjInfo(k.sj), L = stunden(k, sj, tage(sj)).filter(s => !s.grund), belegt = new Set(p.items.filter(x => x.fix).map(x => x.fix));
  return kk => { const s = L.find(x => key(x) >= kk && !belegt.has(key(x))); if (!s) return kk; belegt.add(key(s)); return key(s); };
}
async function syncPartner(o) {
  syncLauf = true;
  try {
    for (const q of partner(o)) {
      const kq = S.klassen.find(x => x.id === q.id); if (!kq) continue;
      const items = angleichen(o.items, q.items, fixAbbild(kq, q)), cfg = {...(q.cfg || {}), themen: o.cfg?.themen || q.cfg?.themen, uebung: o.cfg?.uebung ?? q.cfg?.uebung};
      if (JSON.stringify(items) !== JSON.stringify(q.items) || JSON.stringify(cfg) !== JSON.stringify(q.cfg)) await store.save('plaene', {...q, items, cfg});
    }
  } finally { syncLauf = false; }
}
async function put(c, o) {
  if (c === 'plaene' && !('sync' in o) && plan(o.id)?.sync) o = {...o, sync: plan(o.id).sync}; /* Kopplung bleibt, bis sie ausdrücklich gelöst wird (sync: null) */
  try { await store.save(c, o); if (c === 'plaene' && o.sync && !syncLauf && an('parallel')) await syncPartner(o); return true; } catch (e) { toast('Speichern fehlgeschlagen: ' + (e?.code || e?.message || 'Fehler')); return false; } }
async function del(c, id) { try { await store.remove(c, id); return true; } catch (e) { toast('Löschen fehlgeschlagen: ' + (e?.code || 'Fehler')); return false; } }

/* ---------- Ansichten ---------- */
function view() {
  const h = location.hash.slice(1);
  if (ALIAS[h]) { const [v, sub] = ALIAS[h]; if (sub) ui.ein = sub; try { history.replaceState(null, '', '#' + v); } catch {} return v; }
  return VIEWS.includes(h) ? h : startAnsicht(ui, klassenSj(ui.sj || sjAktuell()).some(k => plan(k.id)));
}
function render() {
  if (!ui.sj || !sjAlle().includes(ui.sj)) ui.sj = sjAktuell();
  const v = view(), ks = klassenSj(ui.sj);
  anwenden(ui, document.documentElement, aktFach(v));
  for (const n of VIEWS) $('v-' + n).classList.toggle('on', n === v);
  ui.letzte = v;
  document.querySelectorAll('.nav a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (document.activeElement !== $('selSj')) $('selSj').innerHTML = opts(sjAlle().map(id => [id, 'Schuljahr ' + sjLabel(id)]), ui.sj);
  /* Klassenwahl einmal oben: im Kalender mit „Alle“, in der Planung immer genau eine Klasse */
  if (ui.klasse && !ks.find(k => k.id === ui.klasse)) ui.klasse = '';
  $('ctxRow').hidden = v === 'einrichtung' || !ks.length;
  const aktiv = v === 'planung' ? pk()?.id : ui.klasse;
  $('kChips').innerHTML = ((v === 'kalender' || v === 'woche') && ks.length ? `<button class="chip" data-act="kl" data-v="" aria-pressed="${!ui.klasse}">Alle Klassen</button>` : '') + ks.map(k => `<button class="chip" data-act="kl" data-v="${esc(k.id)}" aria-pressed="${aktiv === k.id}">${v === 'planung' ? `<i class="cdot${plan(k.id) ? ' ok' : ''}" title="${plan(k.id) ? 'Sequenz vorhanden' : 'noch keine Sequenz'}"></i>` : ''}${esc(kLabel(k))}</button>`).join('') + (v === 'planung' || !ks.length ? `<button class="chip add" data-act="klNeu">+ Klasse</button>` : '');
  ({woche: renderWoche, planung: renderSequenz, kalender: renderKalender, einrichtung: renderEinrichtung})[v]();
  if ($('einst').open) renderEinst();
  hoehe();
  saveUi();
}
const THEMES = [['light', 'Hell', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'], ['dark', 'Dunkel', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'], ['', 'Automatisch (wie System bzw. Claude)', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>']];
/* Fach der gerade gezeigten Klasse (für die Fach-Akzentfarbe); leer = geteilter Bereich */
function aktFach(v = view()) {
  const k = v === 'planung' ? pk() : v === 'woche' || v === 'kalender' ? klassenSj(ui.sj).find(x => x.id === ui.klasse) : null;
  return k?.fach || '';
}
const akzKnoepfe = (wert, f) => AKZENTE.map(([v, n]) => (v = !v && f ? 'standard' : v, `<button data-act="${f ? 'akzFach' : 'akzent'}"${f ? ` data-f="${esc(f)}"` : ''} data-v="${v}" data-akz="${!v || v === 'standard' ? 'std' : v}" aria-pressed="${(wert || '') === v}" title="${esc(n)}" aria-label="Akzentfarbe ${esc(n)}"><i></i><span>${esc(n)}</span></button>`)).join('');
function darst_() {
  anwenden(ui, document.documentElement, $('einst').open ? '' : aktFach());
  $('thm').innerHTML = THEMES.map(([v, n, i]) => `<button data-act="theme" data-v="${v}" aria-pressed="${(ui.theme || '') === v}" title="${n}">${i}<span>${esc(THEMEN.find(t => t[0] === v)[1])}</span></button>`).join('');
  $('akz').innerHTML = akzKnoepfe(ui.akzent, '');
  const af = ui.akzFach || {};
  $('akzFach').innerHTML = listen().faecher.map(f => `<div class="akzf"><span class="lbl">${esc(f.n)}</span><div class="akz" role="group" aria-label="Akzentfarbe ${esc(f.n)}"><button data-act="akzFach" data-f="${esc(f.k)}" data-v="" data-akz="wie" aria-pressed="${!af[f.k]}" title="wie geteilte Bereiche"><i></i><span>wie geteilte Bereiche</span></button>${akzKnoepfe(af[f.k], f.k)}</div></div>`).join('');
  $('zoomSeg').innerHTML = GROESSEN.map(([v, n]) => `<button data-act="zoom" data-v="${v}" aria-pressed="${groesse(ui.zoom) === v}"><span style="font-size:${Math.round(13 * v)}px">${esc(n)}</span></button>`).join('');
  $('darstOpt').innerHTML = `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-uiopt="ruhig" ${ui.ruhig ? 'checked' : ''}><span>Bewegungen reduzieren<br><span class="hint">keine Animationen und Übergänge</span></span></label>`;
}
const hoehe = () => document.documentElement.style.setProperty('--hh', $('top').offsetHeight + 'px');
addEventListener('resize', hoehe);
function renderEinrichtung() {
  if (!EIN.some(([k]) => k === ui.ein)) ui.ein = 'klassen';
  $('einTabs').innerHTML = EIN.map(([k, n]) => `<button class="chip" role="tab" data-act="ein" data-v="${k}" aria-selected="${ui.ein === k}" aria-pressed="${ui.ein === k}">${esc(n)}</button>`).join('');
  document.querySelectorAll('#v-einrichtung .sub').forEach(x => x.classList.toggle('on', x.dataset.sub === ui.ein));
  ({klassen: renderKlassen, ln: renderRegeln, sj: renderSchuljahr, lehrplan: renderLehrplan})[ui.ein]();
}
/* ---------- Einstellungen (Zahnrad) ---------- */
function einstAuf(bereich) {
  menusZu(); if ($('cmdk').open) $('cmdk').close();
  if (bereich) ui.es = bereich;
  renderEinst();
  const d = $('einst'); if (!d.open) d.showModal();
  d.querySelector(`.einst-n [aria-current]`)?.focus();
}
function renderEinst() {
  const pl = platform.einstellungenHtml(), bereiche = ES.filter(([k]) => k !== 'app' || pl);
  if (!bereiche.some(([k]) => k === ui.es)) ui.es = 'darst';
  $('einstNav').innerHTML = bereiche.map(([k, n]) => `<button type="button" data-act="es" data-v="${k}" ${ui.es === k ? 'aria-current="true"' : ''}>${esc(n)}</button>`).join('');
  document.querySelectorAll('#einst .es').forEach(x => x.classList.toggle('on', x.dataset.es === ui.es));
  darst_();
  const a = allg();
  if (pl && !$('platOpt').contains(document.activeElement)) $('platOpt').innerHTML = pl;
  $('startOpt').innerHTML = STARTS.map(([v, n]) => `<label class="sw"><input type="radio" name="start" data-uiopt="start" value="${v}" ${(ui.start || '') === v ? 'checked' : ''}> ${esc(n)}</label>`).join('');
  $('wocheOpt').innerHTML = `<label class="sw"><input type="checkbox" data-uiopt="wVoll" ${ui.wVoll ? 'checked' : ''}> Immer die ganze Woche zeigen</label><p class="hint" style="margin:0">Sonst zeigt die Woche auf schmalen Bildschirmen nur die Heute-Karte und den nächsten Unterrichtstag.</p>`;
  $('bkErOpt').innerHTML = `<select data-uiopt="bkErinnern" aria-label="An die Sicherung erinnern">${opts(ERINNERN, Number(ui.bkErinnern) || 0)}</select><p class="hint" style="margin:6px 0 0">${ui.bkLetzt ? 'Letzte heruntergeladene Sicherung von diesem Gerät: ' + esc(langD(ui.bkLetzt)) + '.' : 'Von diesem Gerät wurde noch keine Sicherung heruntergeladen.'} Die Erinnerung gilt der Datei zum Herunterladen, die automatischen Sicherungsstände oben laufen davon unabhängig.</p>`;
  sbRender();
  $('tastenOpt').innerHTML = `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-uiopt="tasten" ${ui.tasten !== false ? 'checked' : ''}><span>Kürzel ohne Zusatztaste verwenden<br><span class="hint">W, P, K, E, Zahlen, Pfeiltasten, T, N und /. Aus, falls du oft versehentlich springst. Kürzel mit ${MAC ? '⌘' : 'Strg'} und ? gelten immer.</span></span></label>${tastenTabelle()}`;
  $('bkInfo').textContent = 'Aktuell: ' + COLL.map(c => `${S[c].length} ${BK_NAMEN[c] || c}`).join(', ') + '.';
  $('planOpt').innerHTML = `<label class="sw"><input type="checkbox" data-ag="doppel" ${a.doppel !== false ? 'checked' : ''}> Doppelstunden als eine Einheit planen</label>
    <p class="hint" style="margin:0">Zwei direkt aufeinanderfolgende Stunden einer Klasse am selben Tag bekommen ein gemeinsames Stundenthema, werden zusammen verschoben und zählen als ein Termin. Bestehende Sequenzen danach neu erzeugen.</p>` +
    (ki ? `<label class="sw" style="margin-top:8px"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> Beim Erzeugen gleich Stundenthemen und Lernziele mit KI formulieren</label>` : '');
  $('funkOpt').innerHTML = FUNKTIONEN.map(([f, n, h]) => `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-ag="f_${f}" ${an(f) ? 'checked' : ''}><span>${esc(n)}<br><span class="hint">${esc(h)}</span></span></label>`).join('');
  const z = zeiten();
  if (!$('zeitForm').contains(document.activeElement)) $('zeitForm').innerHTML = z.beginn.map((b, i) => `<div><label class="lbl" for="zt-${i}">${i + 1}. Stunde</label><input type="text" inputmode="numeric" pattern="[0-9]{1,2}:[0-9]{2}" id="zt-${i}" data-zt="${i}" value="${esc(b)}"></div>`).join('') + `<div><label class="lbl" for="zt-dauer">Dauer (min)</label><input type="number" id="zt-dauer" data-zt="dauer" value="${z.dauer}"></div>`;
}
function renderLehrplan() {
  const zahl = {}; for (const t of S.themen) { const x = t.fach + ' ' + t.jgst; zahl[x] = (zahl[x] || 0) + 1; }
  $('thInfo').textContent = (S.themen.length ? `${S.themen.length} Themen vorhanden: ` + Object.entries(zahl).sort().map(([x, n]) => `${x} (${n})`).join(', ') + '.' : 'Noch keine Lehrplanthemen vorhanden.') + (S.material.length ? ` ${S.material.length} Aufgaben als Material.` : ' Noch kein Material übernommen.');
  for (const [art, box] of [['faecher', 'lstFaecher'], ['kurse', 'lstKurse']]) {
    const arr = listen()[art];
    $(box).innerHTML = '<table class="t"><tbody>' + arr.map((x, i) => `<tr><td><strong>${esc(x.n)}</strong><br><span class="hint">Kürzel: ${esc(x.k)}</span></td><td class="n"><button class="btn sm" data-act="lstEdit" data-v="${art}" data-i="${i}">Ändern</button></td></tr>`).join('') + '</tbody></table>';
  }
}

let kTag = {};
function renderKalender() {
  const sj = sjInfo(ui.sj), T = tage(sj), ks = klassenSj(ui.sj), hjF = ui.kalHj || '';
  const kSel = ks.find(k => k.id === ui.klasse);
  $('kTitel').textContent = kSel ? kLabel(kSel) : 'Schuljahr ' + sjLabel(ui.sj);
  $('kEyebrow').textContent = kSel ? 'Kalender · Schuljahr ' + sjLabel(ui.sj) : 'Kalender · alle Klassen';
  const schultage = Object.values(T).filter(x => x.t === 'sch').length;
  const hj1 = Object.entries(T).filter(([d, x]) => x.t === 'sch' && d <= sj.hj).length;
  $('kSub').textContent = `${langD(sj.start)} bis ${langD(sj.ende)} · ${schultage} Schultage (${hj1} im 1., ${schultage - hj1} im 2. Halbjahr) · Zwischenzeugnis am ${langD(sj.hj)}`;
  const sel = kSel ? [kSel] : ks;
  const all = sel.flatMap(k => stunden(k, sj, T).map(s => ({...s, k})));
  const proTag = {};
  for (const s of all) { const p = proTag[s.d] || (proTag[s.d] = {ok: 0, weg: 0}); if (s.grund) p.weg += s.len; else p.ok += s.len; }
  const ok = all.filter(s => !s.grund), weg = all.filter(s => s.grund);
  const lnTag = {};
  /* Stunden je Tag mit Thema für den Hover-Tipp */
  kTag = {};
  for (const k of sel) { const p = plan(k.id); const rs = p ? [...zuordnen(k, p).rows, ...stunden(k, sj, T).filter(s => s.grund)] : stunden(k, sj, T); for (const r of rs) (kTag[r.d] || (kTag[r.d] = [])).push({k, r, it: p ? r.it || null : undefined}); }
  for (const l of Object.values(kTag)) l.sort((a, b) => a.r.std - b.r.std);
  for (const k of sel) { const p = plan(k.id); if (!p) continue; const {rows} = zuordnen(k, p); for (const r of rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka' || r.it.ex)) (lnTag[r.d] || (lnTag[r.d] = [])).push({typ: r.it.typ === 'stoff' ? 'ex' : r.it.typ, t: (sel.length > 1 ? kLabel(k) + ': ' : '') + (r.it.typ === 'stoff' ? 'Stegreifaufgabe möglich' : r.it.titel.replace(/ \(.*$/, ''))}); }
  $('kStats').innerHTML = [[sumL(ok), kSel ? 'Stunden verfügbar' : 'Stunden aller Klassen'], [sumL(ok.filter(s => s.hj === 1)), '1. Halbjahr'], [sumL(ok.filter(s => s.hj === 2)), '2. Halbjahr'], [sumL(weg), 'Stunden fallen aus']]
    .map(([n, l]) => `<div class="stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  $('kHj').innerHTML = [['', 'Ganzes Jahr'], ['1', '1. Halbjahr'], ['2', '2. Halbjahr']].map(([v, t]) => `<button data-act="kalHj" data-v="${v}" aria-pressed="${hjF === v}">${t}</button>`).join('');
  /* Monatskarten: nur Mo–Fr, mit Kalenderwoche und Notizen zum Monat */
  const tm = termineSj(ui.sj).filter(t => !kSel || betrifft(t, kSel)), heuteD = heute();
  const monate = []; for (let d = sj.start.slice(0, 8) + '01'; d <= sj.ende; d = D(new Date(P(d).getFullYear(), P(d).getMonth() + 1, 1, 12))) monate.push(d);
  const wt = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  let h = '';
  for (const m of monate) {
    const y = P(m).getFullYear(), mo = P(m).getMonth(), len = new Date(y, mo + 1, 0).getDate(), last = m.slice(0, 8) + String(len).padStart(2, '0');
    if (hjF === '1' && m > sj.hj) continue;
    if (hjF === '2' && last <= sj.hj) continue;
    let g = '<span></span>' + [1, 2, 3, 4, 5].map(i => `<span class="wh">${wt[i]}</span>`).join(''), std = 0;
    let mo1 = m; while (wd(mo1) !== 1) mo1 = add(mo1, -1);
    for (let w = mo1; w <= last; w = add(w, 7)) {
      const days = [0, 1, 2, 3, 4].map(i => add(w, i));
      if (!days.some(d => d.slice(0, 7) === m.slice(0, 7))) continue;
      g += `<span class="kw">${kw(w)}</span>`;
      for (const d of days) {
        if (d.slice(0, 7) !== m.slice(0, 7)) { g += '<span class="dd o"></span>'; continue; }
        const x = T[d] || {t: 'vor', n: ''}, p = proTag[d], tt = tm.filter(t => t.von <= d && (t.bis || t.von) >= d), lt = lnTag[d] || [];
        if (p) std += p.ok;
        const cls = ['dd', x.t, p?.ok ? 'u' : '', tt.some(t => ARTEN[t.art]?.aus) ? 'tm' : tt.length ? 'hw' : '', d === sj.hj ? 'hj' : '', d === heuteD ? 'heute' : ''].filter(Boolean).join(' ');
        const tip = [wt[wd(d)] + ', ' + langD(d), x.n, ...tt.map(t => t.titel), ...lt.map(l => l.t), p ? `${p.ok} Std.${p.weg ? ', ' + p.weg + ' fallen aus' : ''}` : ''].filter(Boolean).join(' · ');
        const inner = `<span class="n">${P(d).getDate()}</span>${p?.ok ? `<span class="c">${p.ok} Std.</span>` : p?.weg ? '<span class="c">aus</span>' : ''}${lt.length ? `<i class="ln ${lt.some(l => l.typ === 'sa') ? 'sa' : ''}"></i>` : ''}`;
        g += x.t === 'sch' ? `<button class="${cls}" data-act="tag" data-v="${d}" data-d="${d}" aria-label="${esc(tip)}">${inner}</button>` : `<span class="${cls}" data-d="${d}">${inner}</span>`;
      }
    }
    /* Notizen: Ferien, Feiertage, Termine, Leistungsnachweise dieses Monats */
    const notes = [];
    const inM = d => d.slice(0, 7) === m.slice(0, 7);
    for (const f of sj.ferien) { if (inM(f.von)) notes.push([f.von, 'fe', f.n, `${P(f.von).getDate()}.–${P(f.bis).getDate()}.${inM(f.bis) ? '' : (P(f.bis).getMonth() + 1) + '.'}`]); else if (inM(f.bis)) notes.push([m, 'fe', f.n + ' (Fortsetzung)', `bis ${P(f.bis).getDate()}.`]); }
    for (const f of sj.ft) if (f.aktiv && inM(f.d) && T[f.d]?.t === 'ft') notes.push([f.d, 'ft', f.n, P(f.d).getDate() + '.']);
    for (const t of tm) if (inM(t.von)) notes.push([t.von, ARTEN[t.art]?.aus ? 'tm' : 'hw', t.titel, P(t.von).getDate() + '.' + (t.bis && t.bis !== t.von ? '–' + P(t.bis).getDate() + '.' : '')]);
    for (const [d, lt] of Object.entries(lnTag)) if (inM(d)) for (const l of lt) notes.push([d, 'ln' + l.typ, l.t, P(d).getDate() + '.']);
    if (inM(sj.hj)) notes.push([sj.hj, 'hj', 'Zwischenzeugnis, Ende 1. Halbjahr', P(sj.hj).getDate() + '.']);
    notes.sort((a, b) => a[0].localeCompare(b[0]));
    h += `<article class="mon"><div class="monh"><b>${MONLANG[mo]}</b><span>${y}</span>${std ? `<em>${std} Std.</em>` : ''}</div><div class="mg">${g}</div>${notes.length ? `<ul class="mnotes">${notes.map(([, c, t, dt]) => `<li><i class="nd ${c}"></i><b>${esc(dt)}</b><span>${esc(t)}</span></li>`).join('')}</ul>` : ''}</article>`;
  }
  $('grid').innerHTML = h;
  /* Als Nächstes */
  const ab = heuteD < sj.start ? sj.start : heuteD, nx = [];
  for (const f of sj.ferien) if (f.von >= ab) nx.push([f.von, 'fe', f.n, 'bis ' + kurzD(f.bis)]);
  for (const f of sj.ft) if (f.aktiv && f.d >= ab && T[f.d]?.t === 'ft') nx.push([f.d, 'ft', f.n, 'Feiertag']);
  for (const t of tm) if ((t.bis || t.von) >= ab) nx.push([t.von, ARTEN[t.art]?.aus ? 'tm' : 'hw', t.titel, ARTEN[t.art]?.n || '']);
  for (const [d, lt] of Object.entries(lnTag)) if (d >= ab) for (const l of lt) if (l.typ !== 'ex') nx.push([d, 'ln' + l.typ, l.t, 'Leistungsnachweis']);
  nx.sort((a, b) => a[0].localeCompare(b[0]));
  const inT = d => { const n = tageZw(heuteD, d); return n <= 0 ? 'heute' : n === 1 ? 'morgen' : n < 14 ? `in ${n} Tagen` : `in ${Math.round(n / 7)} Wochen`; };
  $('kNext').innerHTML = nx.slice(0, 7).map(([d, c, t, s]) => `<li><div class="dchip ${c}"><span>${MONATE[P(d).getMonth()]}</span><b>${P(d).getDate()}</b></div><div><div class="t">${esc(t)}</div><div class="s">${esc(s)} · ${inT(d)}</div></div></li>`).join('') || '<li class="hint">Nichts mehr in diesem Schuljahr.</li>';
  $('kLast').innerHTML = korrLastHtml(); $('kLast').closest('.panel').hidden = !an('korr');
  /* Summen je Klasse */
  const rows = ks.map(k => { const st = stunden(k, sj, T), o = st.filter(s => !s.grund); return {k, h1: sumL(o.filter(s => s.hj === 1)), h2: sumL(o.filter(s => s.hj === 2)), ges: sumL(o), aus: sumL(st) - sumL(o)}; });
  const max = Math.max(1, ...rows.map(r => r.ges + r.aus));
  $('tSum').innerHTML = rows.length ? rows.map(r => `<div class="ksum${r.k.id === ui.klasse ? ' on' : ''}"><div class="ksh"><strong>${esc(kLabel(r.k))}</strong><b>${r.ges}</b></div><div class="bar"><i style="width:${(r.ges / max * 100).toFixed(1)}%"></i></div><div class="hint">${r.h1} im 1. · ${r.h2} im 2. Halbjahr${r.aus ? ` · ${r.aus} fallen aus` : ''}</div></div>`).join('')
    : '<div class="acts"><span class="hint">Noch keine Klassen.</span><button class="btn sm pri" data-act="klNeu">Erste Klasse anlegen</button></div>';
  /* Ausfallliste */
  $('ausTitel').textContent = `Ausfälle anzeigen (${sumL(weg)} Std.)`;
  const grp = {}; for (const s of weg) { const key = s.d + '|' + s.grund; (grp[key] || (grp[key] = {d: s.d, grund: s.grund, n: 0, k: new Set()})).n += s.len; grp[key].k.add(kLabel(s.k)); }
  const gl = Object.values(grp).sort((a, b) => a.d.localeCompare(b.d));
  $('ausList').innerHTML = gl.length ? '<table class="t"><tbody>' + gl.map(g => `<tr><td class="nw">${esc(kurzD(g.d))}</td><td>${esc(g.grund)}${kSel ? '' : `<br><span class="hint">${esc([...g.k].join(', '))}</span>`}</td><td class="n">${g.n} Std.</td></tr>`).join('') + '</tbody></table>' : '<p class="hint" style="margin:0">Keine Ausfälle.</p>';
  renderTermine();
}

/* ----- Klassen ----- */
function miniPlan(k) {
  const has = (t, s) => (k.slots || []).some(x => x.tag === t && x.std === s);
  const maxS = Math.max(6, ...(k.slots || []).map(s => s.std));
  let h = '<div class="mini"><b></b>' + [1, 2, 3, 4, 5].map(t => `<b>${TAGE[t]}</b>`).join('');
  for (let s = 1; s <= maxS; s++) h += `<b>${s}.</b>` + [1, 2, 3, 4, 5].map(t => `<span class="${has(t, s) ? 'on' : ''}"></span>`).join('');
  return h + '</div>';
}
function renderKlassen() {
  $('klTitel').textContent = 'Klassen und Kurse ' + sjLabel(ui.sj);
  const ks = klassenSj(ui.sj), sj = sjInfo(ui.sj), T = tage(sj);
  $('klList').innerHTML = ks.length ? ks.map(k => { const st = sumL(stunden(k, sj, T).filter(s => !s.grund)); return `<div class="panel kc">
    <h3>${esc(k.name)} <span class="tag blue">${esc(k.fach)}</span><span class="tag">Jgst. ${esc(k.jgst)}${k.kurs ? ' · ' + esc(k.kurs) : ''}</span></h3>
    <div class="hint">${esc(fachName(k.fach))} · ${(k.slots || []).length} Wochenstunden${k.wechsel ? ` (ab 2. HJ ${(k.slots2 || []).length})` : ''} · ${k.zeitraum === 'hj1' ? 'nur 1. Halbjahr' : k.zeitraum === 'hj2' ? 'nur 2. Halbjahr' : 'ganzes Schuljahr'} · <strong style="color:var(--ink)">${st} Stunden verfügbar</strong></div>
    ${miniPlan(k)}${k.notiz ? `<div class="hint">${esc(k.notiz)}</div>` : ''}
    <div class="acts"><button class="btn sm pri" data-act="klPlan" data-v="${esc(k.id)}">Planung öffnen</button><button class="btn sm" data-act="klEdit" data-v="${esc(k.id)}">Klasse bearbeiten</button><button class="btn sm" data-act="klKal" data-v="${esc(k.id)}">Kalender zeigen</button></div></div>`; }).join('')
    : `<div class="empty">Für ${sjLabel(ui.sj)} sind noch keine Klassen angelegt.</div>`;
}
function editKlasse(k) {
  const neu = !k, L = listen();
  k = k || {id: newId('k'), sj: ui.sj, name: '', fach: L.faecher[0].k, jgst: 9, kurs: L.kurse[0].k, zeitraum: 'jahr', slots: [], notiz: ''};
  openForm(neu ? 'Klasse anlegen' : 'Klasse bearbeiten', [
    {k: 'name', l: 'Klasse oder Kurs (z. B. 9a, Q12 inf1)'}, {k: 'fach', l: 'Fach', t: 'select', o: L.faecher.map(f => [f.k, f.n])},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'}, {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, f.n])},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'ganzes Schuljahr'], ['hj1', 'nur 1. Halbjahr'], ['hj2', 'nur 2. Halbjahr']], full: true},
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan (antippen)', t: 'plan'},
    {k: 'wechsel', l: 'Ab dem 2. Halbjahr gilt ein anderer Stundenplan', t: 'check', full: true},
    {k: 'slots2', l: 'Stundenplan ab dem 2. Halbjahr', t: 'plan', hide: !k.wechsel},
    {k: 'notiz', l: 'Notiz (optional)', t: 'area'}
  ], {...k, wechsel: !!k.wechsel, slots2: k.slots2 || k.slots || []}, async v => {
    if (!v.name.trim()) { toast('Bitte einen Namen angeben.'); return false; }
    if (neu) ui.klasse = k.id;
    await put('klassen', {...k, name: v.name.trim(), fach: v.fach, jgst: Number(v.jgst) || '', kurs: v.kurs, zeitraum: v.zeitraum, slots: v.slots, wechsel: v.wechsel && v.slots2.length > 0, slots2: v.wechsel ? v.slots2 : [], notiz: v.notiz.trim()});
  }, neu ? null : async () => { await del('klassen', k.id); });
}
/* Sequenz einer anderen Klasse (auch aus einem anderen Schuljahr) übernehmen */
function seqQuellen(k) {
  return S.plaene.map(p => ({p, q: S.klassen.find(x => x.id === p.id)})).filter(x => x.q && x.q.id !== k.id && x.q.fach === k.fach && x.p.items?.length)
    .sort((a, b) => (Math.abs(a.q.jgst - k.jgst) - Math.abs(b.q.jgst - k.jgst)) || String(b.q.sj).localeCompare(a.q.sj));
}
function seqUebernehmenDlg(k) {
  const Q = seqQuellen(k); if (!Q.length) { toast(`Es gibt noch keine andere Sequenz in ${fachName(k.fach)}.`); return; }
  openForm('Sequenz übernehmen · ' + kLabel(k), [
    {k: 'von', l: 'Von welcher Klasse?', t: 'select', o: Q.map(({q, p}) => [q.id, `${kLabel(q)} · Jgst. ${q.jgst} · Schuljahr ${sjLabel(q.sj)} (${p.items.length} Einheiten)`]), full: true},
    {k: 'ziele', l: 'Stundenthemen, Lernziele, Inhalte und Notizen mitnehmen', t: 'check', full: true},
    {k: 'ha', l: 'Hausaufgaben mitnehmen', t: 'check', full: true}
  ], {von: Q[0].q.id, ziele: true, ha: false}, async v => {
    const q = S.klassen.find(x => x.id === v.von), p = plan(q.id); if (!q || !p) return;
    if (plan(k.id)) merk(plan(k.id));
    const np = seqUebertragen(q, p, k, v);
    if (await put('plaene', np)) { delete cfgEdit[k.id]; toast(`Sequenz von ${kLabel(q)} übernommen: ${np.items.length} Einheiten. Leistungsnachweise liegen an der entsprechenden Stelle im Jahr, bitte Termine prüfen.`); }
  });
}
function seqUebertragen(q, p, k, o) {
  const Zs = zuordnen(q, p), src = Zs.rows.filter(r => r.it).map(r => r.it).concat(Zs.rest);
  const sjT = sjInfo(k.sj), Lt = stunden(k, sjT, tage(sjT)).filter(s => !s.grund), nS = Math.max(1, Zs.rows.length - 1), nT = Math.max(1, Lt.length - 1);
  const belegt = new Set(); let prevI = -9, prevJ = -9;
  const items = [];
  src.forEach(it => {
    if (it.verbraucht || it.ist === 'weg') return;
    const x = {id: newId('i'), typ: it.typ, titel: it.titel, themaId: it.themaId, ex: !!it.ex};
    if (o.ziele) Object.assign(x, {ziele: it.ziele || [], inhalte: it.inhalte || [], notiz: it.notiz || '', ki: it.ki});
    else { x.inhalte = it.inhalte || []; if (it.typ === 'stoff' && it.themaId) x.titel = it.titel; }
    if (o.ha && it.ha) x.ha = it.ha;
    if (it.fb || it.fbNotiz || it.istNotiz || it.vorjahr) x.vorjahr = it.fb || it.fbNotiz || it.istNotiz ? {fb: it.fb || '', notiz: [it.fbNotiz, it.istNotiz].filter(Boolean).join(' · '), sj: q.sj} : it.vorjahr;
    if (it.ln?.ids?.length) x.ln = it.ln;
    if (it.material?.length) x.material = it.material;
    if (it.fix) {
      const i = Zs.rows.findIndex(r => r.it === it);
      let j = i === prevI + 1 ? prevJ + 1 : Math.round(i / nS * nT);
      while (j < Lt.length && belegt.has(j)) j++;
      if (j >= Lt.length) { j = Lt.length - 1; while (j >= 0 && belegt.has(j)) j--; }
      if (j >= 0) { belegt.add(j); x.fix = key(Lt[j]); }
      prevI = i; prevJ = j;
    }
    items.push(x);
  });
  return {id: k.id, klasseId: k.id, sj: k.sj, erzeugt: heute(), einheiten: allg().doppel !== false, cfg: JSON.parse(JSON.stringify(p.cfg || {})), items, warn: [], von: q.id};
}
/* ---------- Parallelklassen koppeln ---------- */
const parallelZu = k => klassenSj(k.sj).filter(q => q.id !== k.id && q.fach === k.fach && Number(q.jgst) === Number(k.jgst));
const koppelText = p => partner(p).map(q => S.klassen.find(x => x.id === q.id)).filter(Boolean).map(kLabel).join(', ');
function koppelnDlg(k) {
  const kand = parallelZu(k).filter(q => !plan(k.id)?.sync || plan(q.id)?.sync !== plan(k.id).sync);
  if (!kand.length) { toast(`Es gibt keine weitere Klasse ${k.jgst} in ${fachName(k.fach)} in diesem Schuljahr.`); return; }
  const quellen = [...(plan(k.id) ? [[k.id, `Planung von ${kLabel(k)} gilt für beide`]] : []), ...kand.filter(q => plan(q.id)).map(q => [q.id, `Planung von ${kLabel(q)} gilt für beide`])];
  if (!quellen.length) { toast('Erzeuge zuerst in einer der beiden Klassen eine Sequenz.'); return; }
  openForm('Parallelklasse koppeln · ' + kLabel(k), [
    {k: 'mit', l: 'Mit welcher Klasse?', t: 'select', o: kand.map(q => [q.id, kLabel(q) + (plan(q.id) ? '' : ' (noch ohne Sequenz)')]), full: true},
    {k: 'von', l: 'Welche Planung gilt?', t: 'select', o: quellen, full: true},
    {k: 'info', l: 'So funktioniert es', t: 'info', full: true}
  ], {mit: kand[0].id, von: quellen[0][0], info: ['Stundenthemen, Lernziele, Material, Hausaufgaben und Reihenfolge gelten für beide Klassen. Was du in einer änderst, ändert sich in der anderen mit.', 'Jede Klasse behält ihren eigenen Kalender: Stundenplan, Ausfälle, Abhaken und die Termine der Leistungsnachweise.', 'Die Planung der anderen Klasse wird dabei ersetzt (Rückgängig ist möglich).']}, async v => {
    const q = S.klassen.find(x => x.id === v.mit); if (!q) return;
    if (v.von !== k.id && v.von !== q.id) return toast('Bitte die Planung einer der beiden gewählten Klassen wählen.');
    const [kSrc, kDst] = v.von === k.id ? [k, q] : [q, k], src = plan(kSrc.id), dst = plan(kDst.id); if (!src) return;
    const sync = src.sync || newId('g'), leer = {id: kDst.id, klasseId: kDst.id, sj: kDst.sj, items: []};
    if (dst) merk(dst);
    const items = angleichen(src.items, [], fixAbbild(kDst, leer));
    await put('plaene', {...src, sync});
    if (await put('plaene', {...(dst || {}), id: kDst.id, klasseId: kDst.id, sj: kDst.sj, erzeugt: heute(), einheiten: src.einheiten, cfg: JSON.parse(JSON.stringify(src.cfg || {})), items, warn: [], kiHinweis: src.kiHinweis, abdeckung: src.abdeckung, sync, von: kSrc.id}))
      toast(`${kLabel(k)} und ${kLabel(q)} sind gekoppelt. Termine der Leistungsnachweise bitte in ${kLabel(kDst)} prüfen.`);
  }, null, [], 'Koppeln');
}
async function entkoppeln(k) {
  const p = plan(k.id); if (!p?.sync) return; const t = koppelText(p);
  const rest = partner(p); if (await put('plaene', {...p, sync: null})) {
    if (rest.length === 1) await put('plaene', {...rest[0], sync: null});
    toast(`Kopplung mit ${t} gelöst. Beide Planungen bleiben, ändern sich aber nicht mehr gemeinsam.`);
  }
}

function klassenKopieren() {
  const andere = sjListe().filter(id => id !== ui.sj && S.klassen.some(k => k.sj === id));
  if (!andere.length) { toast('In anderen Schuljahren gibt es noch keine Klassen.'); return; }
  openForm('Klassen übernehmen', [{k: 'von', l: 'Aus Schuljahr', t: 'select', o: andere.map(id => [id, sjLabel(id)])}, {k: 'hoch', l: 'Jahrgangsstufe um eins erhöhen (Klassen ziehen mit)', t: 'check'}], {von: andere[andere.length - 1], hoch: false}, async v => {
    const src = S.klassen.filter(k => k.sj === v.von); let n = 0;
    for (const k of src) if (await put('klassen', {...k, id: newId('k'), sj: ui.sj, jgst: v.hoch && Number(k.jgst) ? Number(k.jgst) + 1 : k.jgst, name: v.hoch ? String(k.name).replace(/^(\d+)/, m => String(Number(m) + 1)) : k.name})) n++;
    toast(n + ' Klassen übernommen.');
  });
}
function lstEdit(art, i) {
  const L = listen(), arr = L[art].map(x => ({...x})), neu = i === null, x = neu ? {k: '', n: ''} : arr[i];
  openForm((neu ? 'Neu: ' : 'Ändern: ') + (art === 'faecher' ? 'Fach' : 'Kursart'), [...(neu ? [{k: 'k', l: 'Kürzel (wie in der Aufgabenwerkstatt)'}] : []), {k: 'n', l: 'Bezeichnung'}], x, async v => {
    const n = String(v.n || '').trim(), k = neu ? String(v.k || '').trim() : x.k;
    if (!n || !k) { toast('Bitte Kürzel und Bezeichnung angeben.'); return false; }
    if (neu && arr.some(y => y.k.toLowerCase() === k.toLowerCase())) { toast('Dieses Kürzel gibt es schon.'); return false; }
    if (neu) arr.push({k, n}); else arr[i] = {k, n};
    await put('einstellungen', {id: 'listen', ...L, [art]: arr});
  }, neu ? null : async () => {
    if (arr.length <= 1) { toast('Mindestens ein Eintrag muss bleiben.'); return false; }
    if (S.klassen.some(k => (art === 'faecher' ? k.fach : k.kurs) === x.k)) { toast('Wird noch von einer Klasse verwendet.'); return false; }
    arr.splice(i, 1); await put('einstellungen', {id: 'listen', ...L, [art]: arr});
  });
}

/* ----- Termine ----- */
function renderTermine() {
  $('presets').innerHTML = PRESETS.map(([a, t, n], i) => `<button data-act="preset" data-i="${i}">${esc(t)}<small>${esc(ARTEN[a].n)}${n > 1 ? ', ' + n + ' Tage' : ''}</small></button>`).join('') + '<hr><button data-act="tmNeu">Eigener Termin …</button><small style="padding:2px 12px 6px">Oder im Kalender auf einen Tag tippen.</small>';
  $('tmTitel').textContent = ui.klasse ? 'Termine ' + kLabel(S.klassen.find(k => k.id === ui.klasse) || {name: '', fach: ''}) : 'Termine';
  if (document.activeElement !== $('tmQ')) $('tmQ').value = ui.tmQ;
  $('tmArt').innerHTML = opts([['', 'alle Arten'], ...Object.entries(ARTEN).map(([k, a]) => [k, a.n])], ui.tmArt);
  const sj = sjInfo(ui.sj), T = tage(sj), ks = klassenSj(ui.sj);
  const kName = id => { const k = S.klassen.find(x => x.id === id); return k ? kLabel(k) : '?'; };
  const tl = termineSj(ui.sj).filter(t => (!ui.klasse || betrifft(t, {id: ui.klasse})) && (!ui.tmArt || t.art === ui.tmArt) && (!ui.tmQ || norm(t.titel + ' ' + (t.klassen || []).map(kName).join(' ')).includes(norm(ui.tmQ)))).sort((a, b) => a.von.localeCompare(b.von));
  const verlust = t => ARTEN[t.art]?.aus ? sumL(ks.filter(k => !ui.klasse || k.id === ui.klasse).flatMap(k => stunden(k, sj, T)).filter(s => s.grund === t.titel && s.d >= t.von && s.d <= (t.bis || t.von))) : 0;
  $('tTermine').innerHTML = tl.length ? `<thead><tr><th>Datum</th><th>Termin</th><th>Betrifft</th><th class="n">Ausfall</th><th></th></tr></thead><tbody>` + tl.map(t => `<tr>
    <td data-l="Datum" class="nw">${esc(kurzD(t.von))}${t.bis && t.bis !== t.von ? ' – ' + esc(kurzD(t.bis)) : ''}${t.ganztags === false ? `<br><span class="hint">${esc(t.stVon)}.–${esc(t.stBis)}. Std.</span>` : ''}</td>
    <td data-l="Termin"><strong>${esc(t.titel)}</strong><br><span class="tag ${ARTEN[t.art]?.c || ''}">${esc(ARTEN[t.art]?.n || t.art)}</span></td>
    <td data-l="Betrifft">${(t.klassen || []).length ? esc(t.klassen.map(kName).join(', ')) : 'alle meine Klassen'}</td>
    <td data-l="Ausfall" class="n">${ARTEN[t.art]?.aus ? verlust(t) + ' Std.' : '–'}</td>
    <td><button class="btn sm" data-act="tmEdit" data-v="${esc(t.id)}">Bearbeiten</button></td></tr>`).join('') + '</tbody>'
    : `<tbody><tr><td class="hint">${termineSj(ui.sj).length ? 'Kein Termin passt zur Suche.' : 'Noch keine Termine für ' + sjLabel(ui.sj) + '. Über „Termin eintragen“ oder per Tipp auf einen Tag im Kalender.'}</td></tr></tbody>`;
}
function editTermin(t, vorgabe) {
  const neu = !t, ks = klassenSj(ui.sj);
  t = t || {id: newId('t'), sj: ui.sj, titel: '', art: 'fahrt', von: heute(), bis: '', ganztags: true, stVon: 1, stBis: 6, klassen: [], ...vorgabe};
  openForm(neu ? 'Termin eintragen' : 'Termin bearbeiten', [
    {k: 'titel', l: 'Bezeichnung', full: true}, {k: 'art', l: 'Art', t: 'select', o: Object.entries(ARTEN).map(([k, a]) => [k, a.n]), full: true},
    {k: 'von', l: 'Von', t: 'date'}, {k: 'bis', l: 'Bis (leer = eintägig)', t: 'date'},
    {k: 'ganztags', l: 'Ganzer Tag', t: 'check', full: true}, {k: 'stVon', l: 'Sonst: von Stunde', t: 'num'}, {k: 'stBis', l: 'bis Stunde', t: 'num'},
    {k: 'klassen', l: 'Betroffene Klassen (keine Auswahl = alle meine Klassen)', t: 'multi', o: ks.map(k => [k.id, kLabel(k)])}
  ], t, async v => {
    if (!v.titel.trim() || !v.von) { toast('Bitte Bezeichnung und Datum angeben.'); return false; }
    if (v.bis && v.bis < v.von) { toast('Das Ende liegt vor dem Beginn.'); return false; }
    const sjNeu = sjListe().find(id => { const s = sjInfo(id); return v.von >= add(s.start, -60) && v.von <= s.ende; }) || ui.sj;
    await put('termine', {...t, sj: sjNeu, titel: v.titel.trim(), art: v.art, von: v.von, bis: v.bis || '', ganztags: v.ganztags, stVon: Number(v.stVon) || 1, stBis: Number(v.stBis) || Number(v.stVon) || 1, klassen: v.klassen});
    toast('Termin gespeichert.');
  }, neu ? null : async () => { await del('termine', t.id); });
}

/* ----- Regeln ----- */
function renderRegeln() {
  const rs = [...S.regeln].sort((a, b) => String(a.fach).localeCompare(b.fach) || String(a.jgst).localeCompare(String(b.jgst), 'de', {numeric: true}));
  $('tRegeln').innerHTML = rs.length ? `<thead><tr><th>Gilt für</th><th class="n">Schulaufg. / Jahr</th><th class="n">Dauer</th><th class="n">Kurzarb. / HJ</th><th class="n">Stegreif / HJ</th><th class="n">Abstand</th><th>Notiz</th><th></th></tr></thead><tbody>` + rs.map(r => `<tr>
    <td data-l="Gilt für"><strong>${esc(fachName(r.fach))}</strong><br><span class="hint">${r.jgst ? 'Jgst. ' + esc(r.jgst) : 'alle Jgst.'} · ${r.kurs ? esc(kursName(r.kurs)) : 'alle Kursarten'}</span></td>
    <td class="n" data-l="Schulaufgaben / Jahr">${esc(r.sa)}</td><td class="n" data-l="Dauer">${r.sa ? esc(r.saDauer) + ' min' : '–'}</td><td class="n" data-l="Kurzarbeiten / HJ">${esc(r.ka)}</td><td class="n" data-l="Stegreif / HJ">${esc(r.ex)}</td><td class="n" data-l="Mindestabstand">${esc(r.abstand)} Wo.</td>
    <td data-l="Notiz" class="hint">${esc(r.notiz)}</td><td><button class="btn sm" data-act="rgEdit" data-v="${esc(r.id)}">Bearbeiten</button></td></tr>`).join('') + '</tbody>'
    : '<tbody><tr><td><div class="acts"><span class="hint">Noch keine Regeln.</span><button class="btn sm" data-act="rgStd">Vorschläge nach GSO anlegen</button></div></td></tr></tbody>';
  const a = allg();
  const f = (k, l, h) => `<div><label class="lbl" for="ag-${k}">${esc(l)}</label><input type="number" min="0" id="ag-${k}" data-ag="${k}" value="${esc(a[k])}">${h ? `<p class="hint" style="margin:4px 0 0">${esc(h)}</p>` : ''}</div>`;
  $('allg').innerHTML = f('ankuendigung', 'Ankündigung großer Nachweise (Tage)', 'GSO: mindestens 7') + f('schonfrist', 'Schonfrist nach Ferien (Schultage)', 'Eigene Vorgabe: so lange kein angekündigter Nachweis') +
    f('maxTag', 'Große Nachweise pro Tag (Klasse)', 'GSO: höchstens 1') + f('maxWoche', 'Große Nachweise pro Woche (Klasse)', 'GSO: möglichst höchstens 2') + f('zeugnisPuffer', 'Puffer vor Zeugnissen (Schultage)', 'Eigene Vorgabe, 0 = keiner');
}
const STD_REGELN = [
  {fach: 'INF', jgst: '', kurs: 'NTG', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'INF NTG 9–11: kein Kernfach, keine SA (§ 16 Abs. 2 GSO). Üblich je HJ 1 KA + 1–2 Ex + mündlich; praktische Prüfung am Computer möglich (StMUK 18.06.2026).'},
  {fach: 'INF', jgst: 11, kurs: 'spätbeginnend', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'Spätbeginnende Informatik 11: keine SA. Üblich je HJ 1 KA + 1 Ex + mündlich.'},
  {fach: 'WR', jgst: '', kurs: '', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'WR 10/11 (nicht WWG): kein Kernfach, keine SA (§ 16 Abs. 2, § 22 GSO). Üblich je HJ 1 KA + 1 Ex + mündlich. Am WWG Kernfach: mind. 2 SA/Jahr.'},
  ...['INF', 'WR'].flatMap(fach => [
    {fach, jgst: '', kurs: 'gA', sa: 2, saDauer: 90, ka: 0, ex: 1, abstand: 3, notiz: 'Q12/13 gA: je HJ 1 Klausur (max. 90 min) + mind. 2 kleine LN, davon mind. 1 mündlich (§ 21 Abs. 3, § 22 Abs. 3 GSO).'},
    {fach, jgst: 13, kurs: 'gA', sa: 1, saDauer: 90, ka: 1, ex: 0, abstand: 3, notiz: 'Q13 gA: Klausur nur in 13/1; in 13/2 keine Klausur, mind. 1 schriftlicher + 1 mündlicher kleiner LN.'},
    {fach, jgst: '', kurs: 'eA', sa: 2, saDauer: 90, ka: 0, ex: 1, abstand: 3, notiz: 'Q12/13 eA: je HJ 1 Klausur (max. 90 min), auch 13/2, + mind. 2 kleine LN, davon mind. 1 mündlich.'}
  ])
];
function editRegel(r) {
  const neu = !r, L = listen();
  r = r || {id: newId('r'), fach: L.faecher[0].k, jgst: '', kurs: '', sa: 2, saDauer: 45, ka: 0, ex: 2, abstand: 3, notiz: ''};
  openForm(neu ? 'Regel anlegen' : 'Regel bearbeiten', [
    {k: 'fach', l: 'Fach', t: 'select', o: L.faecher.map(f => [f.k, f.n])}, {k: 'jgst', l: 'Jahrgangsstufe (leer = alle)', t: 'num'},
    {k: 'kurs', l: 'Kursart', t: 'select', o: [['', 'alle Kursarten'], ...L.kurse.map(f => [f.k, f.n])], full: true},
    {k: 'sa', l: 'Schulaufgaben pro Schuljahr', t: 'num'}, {k: 'saDauer', l: 'Dauer einer Schulaufgabe (min)', t: 'num'},
    {k: 'ka', l: 'Kurzarbeiten pro Halbjahr', t: 'num'}, {k: 'ex', l: 'Stegreifaufgaben pro Halbjahr (Planung)', t: 'num'},
    {k: 'abstand', l: 'Mindestabstand zwischen Nachweisen (Wochen)', t: 'num'}, {k: 'notiz', l: 'Notiz, z. B. Fachschaftsbeschluss', t: 'area'}
  ], r, async v => {
    await put('regeln', {...r, fach: v.fach, jgst: Number(v.jgst) || '', kurs: v.kurs, sa: Number(v.sa) || 0, saDauer: Number(v.saDauer) || 45, ka: Number(v.ka) || 0, ex: Number(v.ex) || 0, abstand: Number(v.abstand) || 0, notiz: v.notiz.trim()});
  }, neu ? null : async () => { await del('regeln', r.id); });
}

/* ----- Schuljahr ----- */
function renderSchuljahr() {
  const sj = sjInfo(ui.sj);
  $('sjTitel').textContent = 'Schuljahr ' + sjLabel(ui.sj);
  for (const [id, k] of [['sjStart', 'start'], ['sjEnde', 'ende'], ['sjHj', 'hj']]) if (document.activeElement !== $(id)) $(id).value = sj[k];
  $('sjHjHint').textContent = 'Quelle: ' + sj.hjArt;
  const o = S.schuljahre.find(x => x.id === ui.sj);
  $('ferOH').hidden = !an('ferien');
  $('ferOHInfo').textContent = !an('ferien') ? '' : o?.quelle === 'OpenHolidays' ? `Ferien von OpenHolidays übernommen am ${langD(o.abgeglichen)}.` : !AMTLICH[ui.sj] && !o?.ferien ? 'Für dieses Schuljahr gibt es noch keine Ferientermine. Abgleichen holt sie aus dem Internet.' : '';
  $('ferList').innerHTML = sj.ferien.map((f, i) => `<div class="fer"><input type="text" value="${esc(f.n)}" data-fer="${i}" data-f="n" aria-label="Name"><input type="date" value="${esc(f.von)}" data-fer="${i}" data-f="von" aria-label="erster Ferientag"><input type="date" value="${esc(f.bis)}" data-fer="${i}" data-f="bis" aria-label="letzter Ferientag"><button class="btn sm red" data-act="ferDel" data-i="${i}" aria-label="Ferien entfernen">Entfernen</button></div>`).join('');
  $('ftList').innerHTML = sj.ft.map(f => `<label><input type="checkbox" data-ft="${f.d}" ${f.aktiv ? 'checked' : ''}><span class="nw">${esc(kurzD(f.d))}${String(f.d).slice(2, 4)}</span><span>${esc(f.n)}${sj.ferien.some(x => f.d >= x.von && f.d <= x.bis) ? ' <span class="hint">(in den Ferien)</span>' : ''}</span></label>`).join('') || '<p class="hint">Keine Feiertage an Schultagen.</p>';
}
/* ---------- Ferien über OpenHolidays ---------- */
async function ohHolen(sjId) {
  const [von, bis] = ohZeitraum(sjId), res = await platform.abrufen(OH_URL(von, bis), {headers: {accept: 'application/json'}});
  if (!res.ok) throw new Error('OpenHolidays antwortet mit ' + res.status);
  const oh = ferienAusOH(await res.json(), sjId);
  if (!oh) throw new Error('Für ' + sjLabel(sjId) + ' sind dort noch nicht alle Ferien eingetragen');
  return sjAusFerien(oh);
}
/* Übernehmen: Halbjahr nur behalten, wenn es amtlich oder eigens eingetragen ist, sonst neu schätzen lassen */
async function ohSpeichern(sjId, neu) {
  const o = S.schuljahre.find(x => x.id === sjId) || {};
  return put('schuljahre', {...o, id: sjId, start: neu.start, ende: neu.ende, ferien: neu.ferien, aus: o.aus || [], ...(o.hj ? {hj: o.hj} : {}), quelle: 'OpenHolidays', abgeglichen: heute()});
}
async function ferOH() {
  const sjId = ui.sj, b = $('ferOH'); if (b) { b.disabled = true; b.textContent = 'Frage OpenHolidays …'; }
  try {
    const neu = await ohHolen(sjId), u = ferienUnterschiede(sjInfo(sjId), neu);
    if (!u.length) { toast(`Die Ferien ${sjLabel(sjId)} stimmen mit OpenHolidays überein.`); return; }
    openForm('Ferien ' + sjLabel(sjId) + ' abgleichen', [{k: 'info', l: 'OpenHolidays meldet Abweichungen', t: 'info', full: true}], {info: u}, async () => {
      if (await ohSpeichern(sjId, neu)) toast('Ferien übernommen. Sequenzen rücken automatisch nach, Leistungsnachweise bitte prüfen.');
    }, null, [], 'Übernehmen');
  } catch (e) { toast('Abgleich nicht möglich: ' + (e?.message || 'keine Verbindung')); }
  finally { if ($('ferOH')) { $('ferOH').disabled = false; $('ferOH').textContent = 'Mit OpenHolidays abgleichen'; } }
}
/* Beim Start still: aktuelles und nächstes Schuljahr ohne amtliche Tabelle von OpenHolidays holen (höchstens einmal pro Woche versuchen) */
const sjNaechstes = () => { const a = sjAktuell(), y = Number(a.slice(0, 4)) + 1; return y + '-' + String(y + 1).slice(2); };
const sjAlle = () => [...new Set([...sjListe(), sjAktuell(), ...(an('ferien') ? [sjNaechstes()] : [])])].sort();
async function ferienAuto() {
  if (!an('ferien')) return;
  for (const id of [...new Set([sjAktuell(), sjNaechstes()])]) {
    if (AMTLICH[id] || S.schuljahre.find(x => x.id === id)?.ferien) continue;
    const vers = ui.ohVersucht || {}; if (vers[id] && tageZw(vers[id], heute()) < 7) continue;
    ui.ohVersucht = {...vers, [id]: heute()}; saveUi();
    try { const neu = await ohHolen(id); if (await ohSpeichern(id, neu)) toast(`Ferien für ${sjLabel(id)} von OpenHolidays übernommen.`); } catch { /* still: beim nächsten Mal wieder */ }
  }
}
async function sjSpeichern(patch) { const s = sjInfo(ui.sj); await put('schuljahre', {id: ui.sj, start: s.start, ende: s.ende, hj: s.hj, ferien: s.ferien, aus: s.aus, ...patch}); }

/* ================= SEQUENZPLANUNG ================= */
const TYPEN = {stoff: {n: 'Unterricht', c: 'blue'}, uebung: {n: 'Übung / Wiederholung', c: 'lime'}, puffer: {n: 'Puffer', c: ''}, sa: {n: 'Schulaufgabe', c: 'red'}, ka: {n: 'Kurzarbeit', c: 'amber'}, frei: {n: 'noch nicht verplant', c: ''}};
const FARBEN = ['#e11d48', '#0891b2', '#7c3aed', '#0d9488', '#c026d3', '#65a30d', '#0284c7', '#9333ea'];
const WT = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DEF_ZEITEN = {beginn: ['08:00', '08:45', '09:45', '10:30', '11:30', '12:15', '13:15', '14:00', '14:45', '15:30'], dauer: 45};
const zeiten = () => { const z = S.einstellungen.find(x => x.id === 'zeiten') || {}; return {beginn: DEF_ZEITEN.beginn.map((b, i) => (z.beginn || [])[i] || b), dauer: Number(z.dauer) || DEF_ZEITEN.dauer}; };
let ki = null, downloads = null, ctl = null;
const cfgEdit = {};

function cfgFuer(k) {
  const p = plan(k.id), th = themenFuer(k), alt = (cfgEdit[k.id]?.themen || p?.cfg?.themen || []).filter(x => thema(x.id));
  let c = cfgEdit[k.id];
  if (!c || !th.every(t => alt.some(x => x.id === t.id))) {
    const neu = th.filter(t => !alt.some(x => x.id === t.id)).map(t => ({id: t.id, std: stdVorschlag(t, th), on: true}));
    c = cfgEdit[k.id] = {themen: [...alt.map(x => ({...x})), ...neu], uebung: c?.uebung ?? p?.cfg?.uebung ?? true, lnAuto: c ? c.lnAuto : !p?.cfg?.ln, ln: (c?.ln || p?.cfg?.ln || []).map(x => ({...x}))};
  }
  /* solange nicht angefasst, folgt die Planung der aktuellen Regel */
  if (c.lnAuto) c.ln = lnStandard(k);
  return c;
}

const FBC = new WeakMap();
const farbe = (k, id) => { const th = cfgFuer(k).themen; let m = FBC.get(th); if (!m) { m = new Map(th.map((x, i) => [x.id, i])); FBC.set(th, m); } const c = m.get(id) ?? -1; return FARBEN[(c < 0 ? 0 : c) % FARBEN.length]; };

/* Themenauswahl: Tabelle für Dialog oder Erstansicht */
function cfgInner(k) {
  const cfg = cfgFuer(k), th = themenFuer(k), sj = sjInfo(k.sj);
  const verf = sumL(stunden(k, sj, tage(sj)).filter(s => !s.grund)), lp = cfg.themen.filter(x => x.on).reduce((a, x) => a + (Number(x.std) || 0), 0);
  if (!th.length) return `<p class="hint">Für ${esc(fachName(k.fach))}, Jahrgangsstufe ${esc(k.jgst)} gibt es noch keine Lehrplanthemen. Hol sie dir mit einem Klick aus der Aufgabenwerkstatt, oder erzeuge eine Sequenz nur mit Leistungsnachweisen und Puffern.</p><button type="button" class="btn sm pri" data-act="thOpen">Lehrplan aus der Aufgabenwerkstatt holen</button>`;
  return `<div class="scroll"><table class="t cfg"><thead><tr><th></th><th>Thema</th><th class="n">Stunden</th><th></th></tr></thead><tbody>${cfg.themen.map((x, i) => { const t = thema(x.id); if (!t) return ''; return `<tr><td><input type="checkbox" data-cfg="on" data-i="${i}" ${x.on ? 'checked' : ''} aria-label="${esc(t.titel)} einplanen"></td><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${farbe(k, x.id)};margin-right:6px"></span><strong>${esc(t.titel)}</strong><div class="hint">${esc(t.lernbereich)}</div></td><td class="n"><input type="number" min="1" data-cfg="std" data-i="${i}" value="${esc(x.std)}" aria-label="Stunden für ${esc(t.titel)}"></td><td class="n nw"><button type="button" class="btn sm" data-act="cfgUp" data-i="${i}" aria-label="nach oben" ${i ? '' : 'disabled'}>↑</button> <button type="button" class="btn sm" data-act="cfgDown" data-i="${i}" aria-label="nach unten" ${i < cfg.themen.length - 1 ? '' : 'disabled'}>↓</button></td></tr>`; }).join('')}</tbody></table></div>
    <label class="sw"><input type="checkbox" data-cfg="uebung" ${cfg.uebung ? 'checked' : ''}> Nach jedem Thema eine Übungs- und Sicherungseinheit</label>
    <p class="hint" style="margin:0">Vorschlag aus den Stundenangaben des Lehrplans: ${lp} von ${verf} verfügbaren Stunden. Der Rest wird zu Übung, Puffer und Leistungsnachweisen.${allg().doppel !== false && hatDoppel(k) ? ' Doppelstunden werden als eine Einheit geplant.' : ''}</p>`;
}
/* Leistungsnachweise der Klasse planen: wie viele, welche, optional wann */
function lnInner(k) {
  const c = cfgFuer(k), r = regelFuer(k), sj = sjInfo(k.sj), anz = t => c.ln.filter(x => x.typ === t).length;
  const grenzen = {1: [sj.start, sj.hj], 2: [add(sj.hj, 1), sj.ende]};
  const spalte = hj => { const its = c.ln.map((x, i) => [x, i]).filter(([x]) => x.hj === hj).sort((a, b) => ({sa: 0, ka: 1, ex: 2}[a[0].typ] - {sa: 0, ka: 1, ex: 2}[b[0].typ]) || String(a[0].wunsch).localeCompare(b[0].wunsch));
    return `<div class="lnhj"><div class="lnh"><b>${hj}. Halbjahr</b><span class="hint">${esc(kurzD(grenzen[hj][0]))} – ${esc(kurzD(grenzen[hj][1]))}</span></div>
      ${its.map(([x, i]) => `<div class="lnit"><i class="cd ${x.typ}"></i><select data-ln="typ" data-i="${i}" aria-label="Art">${opts(Object.entries(LNT), x.typ)}</select><input type="date" data-ln="wunsch" data-i="${i}" value="${esc(x.wunsch || '')}" min="${grenzen[hj][0]}" max="${grenzen[hj][1]}" aria-label="Wunschtermin, leer = automatisch" title="Wunschtermin, leer = automatisch"><button type="button" class="x" data-act="lnDel" data-i="${i}" aria-label="entfernen">×</button></div>`).join('') || '<p class="hint" style="margin:2px 0">Keine Leistungsnachweise.</p>'}
      <div class="lnadd">${Object.entries(LNT).map(([t, n]) => `<button type="button" class="btn sm dash" data-act="lnAdd" data-v="${t}" data-hj="${hj}">+ ${n}</button>`).join('')}</div></div>`; };
  const pl = (n, e, m) => n + ' ' + (n === 1 ? e : m);
  return `<div class="lnsum"><span class="tag red">${pl(anz('sa'), 'Schulaufgabe', 'Schulaufgaben')}</span><span class="tag amber">${pl(anz('ka'), 'Kurzarbeit', 'Kurzarbeiten')}</span><span class="tag amber">${pl(anz('ex'), 'Stegreifaufgabe', 'Stegreifaufgaben')}</span></div>
    ${anz('sa') < (Number(r.sa) || 0) ? `<div class="warn">Deine Regel für ${esc(fachName(k.fach))} sieht ${r.sa} Schulaufgaben im Jahr vor (§ 22 GSO).</div>` : ''}
    <div class="lnwrap">${hjsVon(k).map(spalte).join('')}</div>
    <div class="acts" style="margin-top:10px"><button type="button" class="btn sm" data-act="lnReset">Vorgabe aus der Regel übernehmen</button><span class="hint">Ohne Datum verteilt der Planer automatisch und beachtet Schonfristen, Sperrtermine und den Mindestabstand von ${esc(r.abstand || 0)} Wochen. Mit Datum nimmt er die nächste Stunde ab diesem Tag.</span></div>`;
}
function cfgOpen(k) {
  const d = $('dlg'); d.className = 'wide';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Planung anpassen</span><h3>${esc(kLabel(k))}</h3></div>
    <section class="dsec"><h4><span class="mini-num">2</span>Lehrplanthemen</h4><div id="cfgBox">${cfgInner(k)}</div></section>
    <section class="dsec"><h4><span class="mini-num">3</span>Leistungsnachweise</h4><div id="lnBox">${lnInner(k)}</div></section>
    <div class="acts dfoot"><button type="button" class="btn pri" data-act="sqGen">Sequenz neu erzeugen</button>${seqQuellen(k).length ? '<button type="button" class="btn" data-act="seqVon">Von anderer Klasse übernehmen</button>' : ''}<button class="btn" value="x">Schließen</button>${ki ? `<label class="sw" style="min-height:0"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> mit KI-Stundenthemen</label>` : ''}<span class="hint">Überschreibt Änderungen an der Sequenz, „Rückgängig“ holt sie zurück.</span></div></form>`;
  if (!d.open) d.showModal();
}
let kiText = '';
const offen = new Set();
const busy = t => { kiText = t; if ($('kiBusy')) $('kiBusy').textContent = t; if ($('kiStop')) $('kiStop').hidden = !ctl; };
const EXPORTE = [['pdf', 'PDF', 'Stundenliste zum Drucken'], ['xlsx', 'Excel', 'Tabelle dieser Klasse'], ['doc', 'Word', 'Stundenliste als Dokument'], ['csv', 'CSV', 'für andere Programme'], ['ics', 'Mac-Kalender', 'jede Stunde als Termin (.ics)'], ['svp', 'Stoffverteilungsplan', 'für die Fachbetreuung (PDF)'], ['json', 'Sicherungsdatei', 'kompletter Plan als JSON'], ['txt', 'Als Text kopieren', 'Stundenliste in die Zwischenablage']];

function renderSequenz() {
  const k = pk();
  $('sqHead').hidden = !k;
  if (!k) { $('sqBody').innerHTML = `<div class="hero"><div><span class="eyebrow">Schuljahr ${sjLabel(ui.sj)}</span><h2>Deine Jahresplanung in vier Schritten</h2><p>Ferien, Feiertage und Lehrplan sind schon da. Du legst nur die Klasse an, der Planer macht daraus eine Sequenz bis zum letzten Schultag.</p><button class="btn pri lg" data-act="klNeu">Erste Klasse anlegen</button></div>
    <ol class="howto"><li><div><b>Klasse anlegen</b>Fach, Jahrgangsstufe und Stundenplan</div></li><li><div><b>Themen wählen</b>aus dem LehrplanPLUS, mit Stundenvorschlag</div></li><li><div><b>Leistungsnachweise festlegen</b>wie viele, welche und wann</div></li><li><div><b>Erzeugen und anpassen</b>verschieben, KI-Lernziele, Export</div></li></ol></div>`; return; }
  ui.klasse = k.id;
  const p = plan(k.id), cfg = cfgFuer(k), r = regelFuer(k), sj = sjInfo(k.sj), dop = allg().doppel !== false;
  $('sqTitel').textContent = `${k.name} · ${fachName(k.fach)}`;
  $('sqEyebrow').textContent = p ? 'Sequenz · erzeugt am ' + langD(p.erzeugt) : 'Neue Sequenz';
  $('sqSub').textContent = `Jgst. ${k.jgst}${k.kurs ? ', ' + kursName(k.kurs) : ''} · ${(k.slots || []).length} Wochenstunden${k.wechsel ? `, ab 2. Halbjahr ${(k.slots2 || []).length}` : ''}${dop && hatDoppel(k) ? ' (Doppelstunden als Einheit)' : ''} · Schuljahr ${sjLabel(k.sj)}`;
  const Z = p ? zuordnen(k, p) : null, rows = Z ? Z.rows : [];
  const n = t => sumL(rows.filter(x => x.it?.typ === t));
  const L = stunden(k, sj, tage(sj)).filter(s => !s.grund), verf = sumL(L);
  const lp = cfg.themen.filter(x => x.on).reduce((a, x) => a + (Number(x.std) || 0), 0);
  $('sqStats').innerHTML = [[verf, L.length !== verf ? `Stunden in ${L.length} Einheiten` : 'Stunden verfügbar'], [p ? n('stoff') : lp, p ? 'Stunden Unterricht' : 'Stunden laut Lehrplan'], [p ? n('uebung') + n('puffer') : Math.max(0, verf - lp), p ? 'Stunden Übung und Puffer' : 'Spielraum'], [p ? rows.filter(x => x.it && (x.it.typ === 'sa' || x.it.typ === 'ka' || x.it.ex)).length : '–', 'Leistungsnachweise']]
    .map(([v, l]) => `<div class="stat"><b>${v}</b><span>${esc(l)}</span></div>`).join('');
  if (!p) {
    const aus = sumL(stunden(k, sj, tage(sj)).filter(s => s.grund)), lnN = cfg.ln.length, thN = cfg.themen.filter(x => x.on && thema(x.id)).length;
    $('sqBody').innerHTML = `<ol class="steps">
      <li class="step ${(k.slots || []).length ? 'done' : ''}"><div class="num">1</div><div><h3>Rahmen prüfen</h3><p class="lead">So viel Unterricht hat die ${esc(k.name)} in diesem Schuljahr, nach Ferien, Feiertagen und eingetragenen Terminen.</p>
        <div class="facts"><span><b>${verf}</b>Stunden</span>${L.length !== verf ? `<span><b>${L.length}</b>Einheiten (Doppelstunden)</span>` : ''}<span><b>${aus}</b>fallen aus</span><span><b>${(k.slots || []).length}</b>pro Woche</span></div>
        <div class="acts"><button class="btn sm" data-act="klEdit" data-v="${esc(k.id)}">Stundenplan ändern</button><a class="btn sm" href="#kalender">Termine im Kalender eintragen</a></div></div></li>
      <li class="step ${thN ? 'done' : ''}"><div class="num">2</div><div><h3>Lehrplanthemen wählen</h3><p class="lead">Welche Themen, wie viele Stunden und in welcher Reihenfolge. Die Stunden sind aus dem LehrplanPLUS vorgeschlagen.</p><div id="cfgBox">${cfgInner(k)}</div></div></li>
      <li class="step done"><div class="num">3</div><div><h3>Leistungsnachweise festlegen</h3><p class="lead">Wie viele und welche, und wenn du willst, wann. Vorgeschlagen nach deiner Regel für ${esc(fachName(k.fach))}.</p><div id="lnBox">${lnInner(k)}</div></div></li>
      <li class="step go"><div class="num">4</div><div><h3>Sequenz erzeugen</h3><p class="lead">Der Planer verteilt ${thN} Themen und ${lnN} Leistungsnachweise auf ${L.length} Termine, mit Übung vor jeder Schulaufgabe und Puffern vor den Ferien. Danach prüft er, ob alle Lehrplaninhalte vorkommen.</p>
        ${ki ? `<label class="sw" style="margin-bottom:10px"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> Stundenthemen und Lernziele gleich mit KI formulieren <span class="hint">(dauert etwa eine halbe Minute je Thema)</span></label>` : ''}
        <div class="acts"><button class="btn pri lg" data-act="sqGen">Sequenz erzeugen</button>${seqQuellen(k).length ? `<button class="btn" data-act="seqVon" title="Fertige Sequenz einer Parallelklasse oder aus dem letzten Schuljahr kopieren und auf diesen Stundenplan umlegen">Oder von anderer Klasse übernehmen</button>` : ''}${an('parallel') && parallelZu(k).some(q => plan(q.id)) ? '<button class="btn" data-act="koppeln" title="Die Planung der Parallelklasse gilt dann auch hier, mit eigenem Kalender">Mit Parallelklasse koppeln</button>' : ''}</div></div></li></ol>`;
    return;
  }
  /* Band */
  const fTh = ui.fTh && cfg.themen.some(x => x.id === ui.fTh && x.on) ? ui.fTh : '';
  const band = rows.map((x, i) => { const it = x.it, c = !it ? 'f' : it.typ === 'uebung' ? 'u' : it.typ === 'puffer' ? 'p' : it.typ === 'sa' ? 'sa' : it.typ === 'ka' ? 'ka' : '';
    return `<i class="${c}${it?.ex ? ' ex' : ''}${i && rows[i - 1].hj !== x.hj ? ' hjg' : ''}${fTh && it?.themaId !== fTh ? ' dim' : ''}"${it?.typ === 'stoff' ? ` data-act="fTh" data-v="${esc(it.themaId)}"` : ''} style="flex-grow:${x.len || 1};${it?.typ === 'stoff' ? 'background:' + farbe(k, it.themaId) : ''}" title="${esc(kurzD(x.d) + ' ' + stdLabel(x) + ': ' + (it ? it.titel : 'nicht verplant'))}"></i>`; }).join('');
  const stoffR = rows.filter(y => y.it?.typ === 'stoff' || y.it?.typ === 'uebung'), gehG = sumL(stoffR.filter(y => y.it.gehalten && y.it.ist !== 'weg')), plG = sumL(stoffR);
  const legend = `${gehG ? `<p class="covsum">Bisher gehalten: <b>${gehG} von ${plG} Unterrichtsstunden</b> (${Math.round(gehG / Math.max(1, plG) * 100)} %). Die kräftige Farbe zeigt Gehaltenes, die blasse Geplantes.</p>` : ''}<div class="cov">${cfg.themen.filter(x => x.on && thema(x.id)).map(x => { const ist = sumL(rows.filter(y => y.it?.typ === 'stoff' && y.it.themaId === x.id)), geh = sumL(rows.filter(y => y.it?.typ === 'stoff' && y.it.themaId === x.id && y.it.gehalten && y.it.ist !== 'weg')), soll = Number(x.std) || 0, f = farbe(k, x.id), ba = Math.max(soll, ist, 1);
      return `<button data-act="fTh" data-v="${esc(x.id)}" aria-pressed="${fTh === x.id}" title="${geh} Std. gehalten, ${ist} geplant, ${soll} laut Lehrplan. ${fTh === x.id ? 'Tippen hebt den Filter auf.' : 'Tippen zeigt nur dieses Thema.'}"><i style="background:${f}"></i><span class="nm">${esc(thema(x.id).titel)}</span><span class="h${ist < soll ? ' warn' : ''}">${geh ? '<b style="color:var(--ink)">' + geh + '</b> · ' : ''}${ist} / ${soll} Std.</span><span class="m"><u style="width:${Math.min(100, ist / ba * 100)}%;background:${f}"></u><u class="g" style="width:${Math.min(100, geh / ba * 100)}%;background:${f}"></u></span></button>`; }).join('')}</div>
    <div class="thl"><span><i style="background:var(--lime)"></i>Übung</span><span><i style="background:var(--red)"></i>Schulaufgabe</span><span><i style="background:var(--amber)"></i>Kurzarbeit / Stegreif</span><span><i style="background:repeating-linear-gradient(135deg,var(--pan) 0 3px,color-mix(in srgb,var(--mut) 25%,var(--pan)) 3px 5px)"></i>Puffer</span></div>`;
  /* Liste */
  const hd = heute(), a = allg(), alle = [...rows.map((x, i) => ({...x, i})), ...Z.aus].filter(x => !fTh || x.it?.themaId === fTh).sort((x, y) => key(x).localeCompare(key(y)));
  let mon = '', prev = null, h = '';
  for (const x of alle) {
    const m = x.d.slice(0, 7);
    if (m !== mon) { mon = m; h += `<tr class="mh"><td colspan="3">${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][P(x.d).getMonth()]} ${P(x.d).getFullYear()}</td></tr>`; }
    if (prev) for (const f of sj.ferien) if (f.von > prev && f.von <= x.d) h += `<tr class="fr"><td colspan="3">${esc(f.n)} · ${esc(kurzD(f.von))} – ${esc(kurzD(f.bis))}</td></tr>`;
    if (prev && prev <= sj.hj && x.d > sj.hj) h += `<tr class="fr"><td colspan="3">Ende des 1. Halbjahres · ${esc(langD(sj.hj))}</td></tr>`;
    prev = x.d;
    const vorbei = x.d <= hd && x.it && !x.grund;
    const dt = `<td class="dt" data-l="Datum">${x.grund ? '' : vorbei ? ckBtn(k, x) : `<button class="grip" ${x.it && !x.it.gehalten ? `data-grip="${esc(x.it.id)}"` : 'disabled'} aria-label="Verschieben: ziehen oder Pfeiltasten" title="Ziehen zum Verschieben, oder fokussieren und Pfeiltasten">⠿</button>`}${esc(kurzD(x.d))}<div class="sm">${stdLabel(x)}</div></td>`;
    if (x.grund) { h += `<tr class="aus">${dt}<td data-l="Art"><span class="tag">fällt aus</span></td><td data-l="Inhalt">${esc(x.grund)}</td></tr>`; continue; }
    const it = x.it;
    if (!it) { h += `<tr data-k="${key(x)}">${dt}<td data-l="Art"><span class="tag">frei</span></td><td data-l="Inhalt" class="hint">Noch nicht verplant</td></tr>`; continue; }
    const th = thema(it.themaId), pr = pruef(rows, x.i), cls = it.typ === 'sa' ? 'lnr' : it.typ === 'ka' ? 'lnk' : it.typ === 'uebung' ? 'ueb' : '';
    const ank = (it.typ === 'sa' || it.typ === 'ka') ? `<div class="sm">Spätestens ankündigen: ${esc(kurzD(add(x.d, -a.ankuendigung)))}</div>` : '';
    const prH = pr && pr.length ? `<div class="pr"><b>${it.ex ? 'Stegreifaufgabe möglich, prüft' : 'Prüfungsstoff'}:</b> ${pr.map(g => `<b>${esc(g.titel)}</b>${g.inhalte.length ? ' – ' + esc(g.inhalte.map(c => c.split(':')[0]).join('; ')) : ''}`).join(' · ')}</div>` : '';
    if (it.ist === 'weg') { h += `<tr class="weg" data-k="${key(x)}">${dt}<td data-l="Art"><span class="tag">ausgefallen</span></td><td data-l="Inhalt"><span class="it">${esc(it.titel)}</span><div class="sm">Der geplante Stoff ist eine Einheit nach hinten gerückt.</div></td></tr>`; continue; }
    const istH = it.ist === 'teil' ? '<div style="margin-top:4px"><span class="tag amber">teilweise</span></div>' : '';
    const istA = vorbei && it.typ !== 'sa' && it.typ !== 'ka' ? (it.gehalten ? `<button class="btn sm" data-act="ist" data-a="reset" data-v="${esc(k.id + '|' + key(x))}">Abhaken zurücknehmen</button>` : `<button class="btn sm" data-act="ist" data-a="teil" data-v="${esc(k.id + '|' + key(x))}" title="Rest wird in der nächsten Stunde nachgeholt">Nur teilweise geschafft</button><button class="btn sm" data-act="ist" data-a="weg" data-v="${esc(k.id + '|' + key(x))}" title="Der geplante Stoff rückt eine Stunde nach hinten">Ist ausgefallen</button>`)
      : !vorbei && it.typ !== 'sa' && it.typ !== 'ka' && !it.fix ? `<button class="btn sm" data-act="ist" data-a="weg" data-v="${esc(k.id + '|' + key(x))}" title="Der geplante Stoff rückt eine Stunde nach hinten">Fällt aus</button>` : '';
    const vtB = an('vertretung') && it.typ !== 'sa' && it.typ !== 'ka' && it.typ !== 'puffer' ? `<button class="btn sm" data-act="vtStunde" data-v="${esc(k.id + '|' + key(x))}">Vertretungsblatt</button>` : '';
    h += `<tr class="${cls}${it.fix ? ' fix' : ''}${it.gehalten ? ' done' : ''}${offen.has(it.id) ? ' open' : ''}" data-k="${key(x)}">${dt}<td data-l="Art"><span class="tag ${TYPEN[it.typ]?.c || ''}" ${it.typ === 'stoff' && th ? `style="color:#fff;background:${farbe(k, it.themaId)}"` : ''}>${esc(TYPEN[it.typ]?.n || it.typ)}</span>${it.ex ? '<div style="margin-top:4px"><span class="tag amber">Stegreif</span></div>' : ''}${Z.konflikt.has(it.id) ? '<div style="margin-top:4px"><span class="tag red">verschoben, prüfen</span></div>' : ''}${istH}</td>
      <td data-l="Inhalt"><button class="tt" data-act="auf" data-v="${esc(it.id)}" aria-expanded="${offen.has(it.id)}"><span class="it">${esc(it.titel)}</span>${(it.ziele || []).length ? '<span class="mk" title="hat Lernziele">✓</span>' : ''}</button><div class="det">${th && it.typ === 'stoff' ? `<div class="sm">${esc(th.titel)}</div>` : ''}${(it.ziele || []).length ? `<ul class="lz">${it.ziele.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : (it.typ === 'stoff' || it.typ === 'uebung') && ki ? '<div class="leerz">Noch keine Lernziele.<button class="btn" data-act="kiTitel">Mit KI ergänzen</button></div>' : ''}${(it.inhalte || []).length ? `<div class="sm">${esc(it.inhalte.join(' · '))}</div>` : ''}${verlaufHtml(it)}${it.notiz ? `<div class="sm" style="color:var(--ink)">${esc(it.notiz)}</div>` : ''}${it.istNotiz ? `<div class="sm" style="color:var(--ink)"><b>Gemacht:</b> ${esc(it.istNotiz)}</div>` : ''}${it.ha ? `<div class="sm" style="color:var(--ink)"><b>Hausaufgabe:</b> ${esc(it.ha)}</div>` : ''}${matChips(it)}${vjHtml(it)}${ergHtml(it)}${it.fb || it.fbNotiz ? `<div class="sm"><b>Rückmeldung:</b> ${esc([FB[it.fb], it.fbNotiz].filter(Boolean).join(' · '))}</div>` : ''}${ank}${prH}<div class="acts" style="margin-top:8px"><button class="btn sm" data-act="itEdit" data-v="${esc(it.id)}">Stunde bearbeiten</button>${lnArt(it) ? `<details class="menu"><summary class="btn sm">${it.typ === 'sa' || it.typ === 'ka' ? 'Leistungsnachweis' : 'Stegreifaufgabe'}</summary><div class="pop">${lnMenu(k, x, it, esc(k.id + '|' + key(x)))}</div></details>` : ''}<button class="btn sm" data-act="kbIt" data-v="${esc(k.id + '|' + key(x))}" title="Stundenthema in die Zwischenablage, z. B. fürs digitale Klassenbuch">Thema kopieren</button>${vtB}${istA}</div></div></td></tr>`;
  }
  if (ui.flash) { const fid = ui.flash, dir = ui.flashDir instanceof Map ? ui.flashDir : new Map(); setTimeout(() => {
      const trOf = id => document.querySelector(`.seq [data-act=auf][data-v="${CSS.escape(id)}"]`)?.closest('tr');
      const tr = trOf(fid); if (tr) { tr.classList.add('moved'); const r = tr.getBoundingClientRect(); if (r.top < 120 || r.bottom > innerHeight - 40) tr.scrollIntoView({block: 'center', behavior: 'smooth'}); const sp = tr.querySelector('.it'); if (sp && !tr.querySelector('.pvb')) { const b = document.createElement('span'); b.className = 'pvb ziel fade'; b.textContent = 'verschoben'; sp.after(b); } }
      for (const [id, d] of dir) { const t = trOf(id); if (!t) continue; t.classList.add('chg'); const sp = t.querySelector('.it'); if (sp && !t.querySelector('.pvb')) { const b = document.createElement('span'); b.className = 'pvb fade ' + d; b.textContent = d === 'frueh' ? '↑ früher' : '↓ später'; sp.after(b); } }
    }, 0); setTimeout(() => { if (ui.flash === fid) { ui.flash = ''; ui.flashDir = null; } }, 4500); }
  if (ui.fokus) setTimeout(() => { document.querySelector(`[data-grip="${CSS.escape(ui.fokus)}"]`)?.focus(); ui.fokus = ''; }, 0);
  const warn = [...(p.warn || []), ...Object.entries(p.kiHinweis || {}).filter(([id, h]) => h && thema(id) && cfg.themen.some(x => x.id === id && x.on)).map(([id, h]) => `${thema(id).titel}: ${h}`), ...(Z.rest.length ? [`${Z.rest.length} geplante Einheiten passen nicht mehr ins Schuljahr: ${Z.rest.slice(0, 4).map(x => x.titel).join('; ')}${Z.rest.length > 4 ? ' …' : ''}`] : []), ...(Z.konflikt.size ? ['Ein Leistungsnachweis musste wegen eines neuen Termins verschoben werden. Bitte Datum prüfen.'] : [])];
  const umstellen = hatDoppel(k) && !!p.einheiten !== dop;
  const kiMenu = ki ? `<details class="menu"><summary class="btn sm">Mit KI formulieren</summary><div class="pop"><button data-act="kiTitel">Nur leere Stunden<small>Stundenthema und Lernziele für Stunden, die noch keine Lernziele haben</small></button>${fTh ? `<button data-act="kiThema" data-v="${esc(fTh)}">Nur dieses Thema neu<small>${esc(kurzT(thema(fTh)?.titel || '', 60))}</small></button>` : ''}<button data-act="kiAlle">Alle Stunden neu<small>überschreibt vorhandene Stundenthemen und Lernziele</small></button></div></details>` : '';
  const expMenu = `<details class="menu"><summary class="btn sm">Exportieren</summary><div class="pop">${EXPORTE.map(([v, t, s]) => `<button data-act="ex" data-v="${v}">${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}<hr><button data-act="ex" data-v="xlsxAll">Excel: alle Klassen<small>eine Tabelle je Klasse</small></button><button data-act="ex" data-v="svpAll">Stoffverteilungspläne: alle Klassen<small>ein PDF, eine Seite je Klasse</small></button></div></details>`;
  $('sqBody').innerHTML = `<div class="panel dndbar"><button class="btn sm pri" data-act="cfgOpen" title="Lehrplanthemen, Stundenzahlen und Leistungsnachweise ändern und die Sequenz neu erzeugen">Themen und Prüfungen ändern</button>${kiMenu}${expMenu}${an('parallel') && p.sync && partner(p).length ? `<details class="menu"><summary class="btn sm" title="Diese Planung gilt auch für die Parallelklasse">⇄ gekoppelt mit ${esc(koppelText(p))}</summary><div class="pop"><button data-act="entkoppeln">Kopplung lösen<small>beide Planungen bleiben, ändern sich danach getrennt</small></button></div></details>` : an('parallel') && parallelZu(k).length ? `<button class="btn sm" data-act="koppeln" title="Zwei Klassen der gleichen Stufe teilen einen Plan, jede mit eigenem Kalender">Mit Parallelklasse koppeln</button>` : ''}<button class="btn sm" data-act="undo" ${hist.some(h => h.kid === k.id) ? '' : 'disabled'} title="Letzte Änderung an dieser Sequenz zurücknehmen">↶ Rückgängig</button><span class="busy" id="kiBusy">${esc(kiText)}</span><button class="btn sm" data-act="kiStop" id="kiStop" ${ctl ? '' : 'hidden'}>KI anhalten</button></div>
    ${umstellen ? `<div class="warn">${dop ? 'Diese Sequenz wurde noch in Einzelstunden erzeugt. Neu erzeugen, damit Doppelstunden als eine Einheit geplant werden.' : 'Diese Sequenz wurde in Doppelstunden erzeugt, die Einstellung ist jetzt aus.'} <button class="btn sm" data-act="sqGen">Jetzt neu erzeugen</button></div>` : ''}
    ${standHtml(k, p, Z)}
    <div class="panel" style="margin-bottom:16px">
    <div class="row first" style="margin-bottom:8px"><h3 style="margin:0;margin-right:auto">Jahresverlauf</h3><span class="hint">Thema antippen, um nur seine Stunden zu zeigen</span></div>
    <div class="band" role="img" aria-label="Verlauf der Sequenz über das Schuljahr">${band}</div>${legend}
    ${warn.map(w => `<div class="warn">${esc(w)}</div>`).join('')}</div>
    ${abdHtml(k, p, Z)}${lnEntwHtml(k, p, Z)}
    <div class="panel scroll"><div class="row first" style="margin:0 0 4px"><h3 style="margin:0;margin-right:auto">Stunden${fTh ? ` <span class="tag" style="background:${farbe(k, fTh)};color:#fff;vertical-align:3px">${esc(thema(fTh).titel)}</span>` : ''}</h3>${fTh ? `<button class="btn sm" data-act="fTh" data-v="${esc(fTh)}">Alle Themen zeigen</button>` : ''}<span class="hint">⠿ ziehen zum Verschieben · Zeile anklicken für Details</span><button class="btn sm" data-act="alleAuf">${rows.some(x => x.it && !offen.has(x.it.id)) ? 'Alle Details zeigen' : 'Alle Details ausblenden'}</button></div><table class="t seq stack"><colgroup><col class="c1"><col class="c2"><col></colgroup><tbody>${h}</tbody></table></div>`;
}

/* ---------- Ist-Stand: abhaken, teilweise, ausgefallen ---------- */
const CKSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ckBtn = (k, r) => r.it.ist === 'weg' ? `<button class="ck" aria-pressed="false" disabled aria-label="ausgefallen"></button>` : `<button class="ck" data-act="ist" data-a="ok" data-v="${esc(k.id + '|' + key(r))}" aria-pressed="${!!r.it.gehalten}" title="${r.it.gehalten ? 'Abgehakt. Klicken zum Zurücknehmen' : 'Als gehalten abhaken'}" aria-label="${r.it.gehalten ? 'Abhaken zurücknehmen' : 'Als gehalten abhaken'}">${CKSVG}</button>`;
function istStand(k, p, Z) {
  Z = Z || zuordnen(k, p); const hd = heute();
  const vorbei = Z.rows.filter(r => r.d <= hd && r.it);
  const offenL = vorbei.filter(r => !r.it.gehalten);
  const verzug = Math.max(0, p.items.filter(x => x.ist === 'weg' || x.nach).length - p.items.filter(x => x.verbraucht).length);
  const zukunft = Z.rows.filter(r => r.d > hd);
  const nLn = zukunft.find(r => r.it && (r.it.typ === 'sa' || r.it.typ === 'ka'));
  const puffer = zukunft.filter(r => r.it?.typ === 'puffer' && !pin(r.it));
  const pufVorLn = nLn ? puffer.filter(r => key(r) < key(nLn)) : puffer;
  return {vorbei, offenL, verzug, puffer, pufVorLn, nLn};
}
/* Ampel-Punkt und Kurzfassung je Klasse (Ist gegen Soll) */
const AMPEL = {gruen: 'im Plan', gelb: 'Rückstand, aufholbar', rot: 'Stunden fehlen'};
const ampelKurz = a => a.farbe === 'gruen' ? 'im Plan' : a.fehlt ? `${a.fehlt} ${a.fehlt === 1 ? 'fehlt' : 'fehlen'}` : a.ueberhang ? `${a.ueberhang} zu viel` : a.verzug ? `${a.verzug} im Rückstand` : 'knapp vor LN';
const ampelDot = a => `<i class="amp ${a.farbe}" role="img" aria-label="${esc(AMPEL[a.farbe])}"></i>`;
function ampelBox(k, p) {
  const a = ampel(k, p, heute()), bis = a.grenzeArt === 'hj' ? 'zum Halbjahr' : 'zum Schuljahresende';
  const pu = a.verzug && a.pufG ? `<button class="btn sm" data-act="pufNutz" data-v="${esc(k.id)}">Nächsten Puffer dafür nutzen</button>` : '';
  return `<div class="sb amp-${a.farbe}"><span class="lbl" style="margin:0">Ist gegen Soll</span><b>${ampelDot(a)} ${esc(ampelKurz(a).replace(/^im/, 'Im'))}</b><span class="hint">${esc(a.text)}. Noch ${a.stundenBis} Stunden${a.einheitenBis !== a.stundenBis ? ` (${a.einheitenBis} Einheiten)` : ''} bis ${bis}, davon ${a.pufG} Puffer.</span>${pu}</div>`;
}
function standHtml(k, p, Z) {
  const st = istStand(k, p, Z); if (!st.vorbei.length) return an('ampel') ? `<div class="stand">${ampelBox(k, p)}</div>` : '';
  const gehalten = st.vorbei.length - st.offenL.length;
  const b1 = `<div class="sb ${st.offenL.length ? 'warnb' : 'ok'}"><span class="lbl" style="margin:0">Abgehakt bis heute</span><b>${gehalten} / ${st.vorbei.length}</b>${st.offenL.length ? `<span class="hint">${st.offenL.length} vergangene ${st.offenL.length === 1 ? 'Einheit ist' : 'Einheiten sind'} noch offen.</span><button class="btn sm" data-act="alleAb" data-v="${esc(k.id)}">Alle bis heute abhaken</button>` : '<span class="hint">Alles bestätigt.</span>'}</div>`;
  const b2 = an('ampel') ? ampelBox(k, p) : st.verzug ? `<div class="sb bad"><span class="lbl" style="margin:0">Hinter dem Plan</span><b>${st.verzug} ${st.verzug === 1 ? 'Einheit' : 'Einheiten'}</b>${st.puffer.length ? `<span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span><button class="btn sm" data-act="pufNutz" data-v="${esc(k.id)}">Puffer am ${esc(kurzD(st.puffer[0].d))} dafür nutzen</button>` : '<span class="hint">Kein Puffer mehr. Kürze ein Thema oder verschiebe einen Leistungsnachweis.</span>'}</div>`
    : `<div class="sb ok"><span class="lbl" style="margin:0">Zeitplan</span><b>Im Plan</b><span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span></div>`;
  const b3 = st.nLn ? `<div class="sb${st.verzug > st.pufVorLn.length ? ' bad' : ''}"><span class="lbl" style="margin:0">Nächster Leistungsnachweis</span><b style="font-size:20px">${esc(kurzD(st.nLn.d))}</b><span class="hint">${esc(st.nLn.it.titel.replace(/ \(.*$/, ''))} · davor ${st.pufVorLn.length} Puffer${st.verzug > st.pufVorLn.length ? '. Der Prüfungsstoff passt so nicht mehr ganz davor.' : ''}</span></div>` : '';
  return `<div class="stand">${b1}${b2}${b3}</div>`;
}
async function ist(kid, kk, art) {
  const k = S.klassen.find(x => x.id === kid), p = plan(kid); if (!k || !p) return;
  const r = zuordnen(k, p).rows.find(x => key(x) === kk); if (!r?.it) return;
  const items = p.items.map(x => ({...x})), it = items.find(x => x.id === r.it.id), i = items.indexOf(it);
  if (it.ist === 'weg') return planSetzen(p, items.filter(x => x !== it), 'Ausfall zurückgenommen. Der Stoff rückt wieder nach vorn.');
  if (art === 'reset' || (art === 'ok' && it.gehalten)) {
    const fort = items.find(x => x.vonId === it.id && !x.gehalten);
    delete it.gehalten; delete it.ist; delete it.istNotiz;
    return planSetzen(p, items.filter(x => x !== fort), fort ? 'Zurückgenommen, die Fortsetzungsstunde ist wieder entfernt.' : 'Haken entfernt.');
  }
  if (art === 'ok') { it.gehalten = kk; it.ist = 'ok'; return planSetzen(p, items, 'Als gehalten abgehakt.'); }
  if (art === 'weg') return ausfall(k, p, r);
  const teil = art === 'teil';
  openForm(teil ? 'Nur teilweise geschafft' : 'Ausgefallen oder anderes gemacht', [{k: 'notiz', l: teil ? 'Was wurde geschafft? (optional)' : 'Was war stattdessen? (optional, z. B. Vertretung, Klassenleiterstunde)', full: true}], {notiz: ''}, async v => {
    if (teil) {
      it.gehalten = kk; it.ist = 'teil'; it.istNotiz = v.notiz.trim();
      items.splice(i + 1, 0, {id: newId('i'), typ: it.typ, themaId: it.themaId, titel: 'Fortsetzung: ' + it.titel.replace(/^Fortsetzung: /, ''), inhalte: it.inhalte || [], ziele: [], nach: true, vonId: it.id});
      await planSetzen(p, items, 'Rest wird in der nächsten Stunde nachgeholt, alles danach rückt eine Einheit weiter.');
    } else {
      items.unshift({id: newId('i'), typ: 'puffer', titel: v.notiz.trim() || 'Ausgefallen / anderes gemacht', gehalten: kk, ist: 'weg'});
      await planSetzen(p, items, 'Eingetragen. Der geplante Stoff rückt eine Einheit nach hinten.');
    }
  });
}
/* Stundenausfall mit einem Klick: Platzhalter auf die Stunde, der Stoff rückt nach. Danach sofort zeigen, ob der nächste Leistungsnachweis noch passt. */
async function ausfall(k, p, r) {
  if (!r?.it || r.it.fix || r.it.typ === 'sa' || r.it.typ === 'ka') { toast('Leistungsnachweise und feste Termine verschiebst du in der Planung.'); return; }
  const items = ausfallEintragen(p.items, key(r)), f = ausfallFolgen(k, p, {...p, items}, r.d);
  merk(plan(p.id)); if (!await put('plaene', {...plan(p.id), items})) return;
  const ln = f.ln ? `${f.ln.titel.replace(/ \(.*$/, '')} am ${kurzD(f.ln.d)}` : '';
  if (!f.ln) return toast(`${kurzD(r.d)} fällt aus. Der Stoff rückt eine Einheit nach.`, true);
  if (!f.rutscht.length) return toast(`${kurzD(r.d)} fällt aus. ${ln}: Der Prüfungsstoff liegt weiterhin davor.`, true);
  const was = f.rutscht.map(x => '„' + kurzT(x.titel, 40) + '“').join(', ');
  const pu = f.puffer[f.puffer.length - 1];
  toast(`${kurzD(r.d)} fällt aus. ${ln}: ${was} rutscht dahinter.${pu ? ' Ein Puffer davor kann das auffangen.' : ' Davor ist kein Puffer mehr frei.'}`, true, pu ? [['ausPuf', k.id + '|' + pu.it.id, 'Puffer nutzen']] : []);
}
async function pufferNutzen(kid, id) {
  const p = plan(kid); if (!p) return; const pu = p.items.find(x => x.id === id); if (!pu) return;
  await planSetzen(p, p.items.map(x => x.id === id ? {...x, verbraucht: true} : x), `„${kurzT(pu.titel, 40)}“ genutzt, der Stoff rückt wieder eine Einheit nach vorn.`);
}
async function pufNutz(kid) {
  const k = S.klassen.find(x => x.id === kid), p = plan(kid); if (!k || !p) return;
  const st = istStand(k, p), r = st.puffer[0]; if (!r) return;
  await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, verbraucht: true} : x), `Puffer am ${kurzD(r.d)} genutzt, der Stoff rückt eine Einheit nach vorn.`);
}
async function alleAb(kids) {
  let n = 0;
  for (const kid of kids) {
    const k = S.klassen.find(x => x.id === kid), p = plan(kid); if (!k || !p) continue;
    const offenL = istStand(k, p).offenL; if (!offenL.length) continue;
    const m = new Map(offenL.filter(r => r.it.ist !== 'weg').map(r => [r.it.id, key(r)]));
    n += m.size; await planSetzen(p, p.items.map(x => m.has(x.id) ? {...x, gehalten: m.get(x.id), ist: 'ok'} : x), '');
  }
  toast(n ? `${n} ${n === 1 ? 'Einheit' : 'Einheiten'} als gehalten abgehakt.` : 'Nichts offen.');
}

/* ---------- Klassenbuch ---------- */
const kbText = it => !it ? '' : (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + String(it.titel || '').replace(/^Fortsetzung: /, '');
async function kopieren(text, was) {
  try { await navigator.clipboard.writeText(text); toast((was || 'Text') + ' kopiert.'); }
  catch { const d = $('dlg'); d.className = ''; d.innerHTML = `<form method="dialog"><h3>${esc(was || 'Text')} kopieren</h3><p class="hint" style="margin:0">Automatisches Kopieren ist hier nicht erlaubt. Text markieren und mit ⌘C kopieren.</p><textarea rows="10" readonly id="expTxt">${esc(text)}</textarea><div class="acts"><button class="btn pri" type="button" data-act="copyExp">Kopieren</button><button class="btn" value="x">Schließen</button></div></form>`; d.showModal(); $('expTxt').select(); }
}
function stundeVon(v) { const [kid, kk] = v.split(/\|(.+)/), k = S.klassen.find(x => x.id === kid), p = plan(kid); const r = k && p ? zuordnen(k, p).rows.find(x => key(x) === kk) : null; return {k, r}; }

/* ---------- Ansicht „Woche“ ---------- */
const montag = d => { let m = d; while (wd(m) !== 1) m = add(m, -1); return m; };
const wocheStart = () => ui.woche || (wd(heute()) >= 6 ? add(montag(heute()), 7) : montag(heute()));
function wocheDaten(mo, alle = false) {
  const ks = klassenSj(ui.sj), kSel = alle ? null : ks.find(k => k.id === ui.klasse), sel = kSel ? [kSel] : ks, bis = add(mo, 4), out = [];
  for (const k of sel) {
    const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id), alle = stunden(k, sj, T).filter(s => s.d >= mo && s.d <= bis);
    const voll = p ? zuordnen(k, p).rows : [];
    const rows = p ? voll.filter(r => r.d >= mo && r.d <= bis) : alle.filter(s => !s.grund).map(s => ({...s, it: undefined}));
    for (const r of rows) { const vor = p ? voll[voll.indexOf(r) - 1] : null; out.push({k, r, it: r.it, p, haVor: vor?.it?.ha ? {t: vor.it.ha, d: vor.d} : null}); }
    for (const s of alle.filter(s => s.grund)) out.push({k, r: s, aus: s.grund, tmId: s.tmId});
  }
  return {sel, kSel, out: out.sort((a, b) => a.r.d.localeCompare(b.r.d) || a.r.std - b.r.std || kLabel(a.k).localeCompare(kLabel(b.k)))};
}
const lesFarbe = (k, it) => !it ? 'var(--line)' : it.typ === 'stoff' ? farbe(k, it.themaId) : it.typ === 'sa' ? 'var(--red)' : it.typ === 'ka' ? 'var(--amber)' : it.typ === 'uebung' ? 'var(--lime)' : 'var(--mut)';
function renderWoche() {
  const mo = wocheStart(), fr = add(mo, 4), hd = heute(), z = zeiten(), sj = sjInfo(ui.sj), T = tage(sj);
  const {sel, kSel, out} = wocheDaten(mo);
  $('wEyebrow').textContent = `Woche · KW ${kw(mo)}${kSel ? ' · ' + kLabel(kSel) : ''}`;
  $('wTitel').textContent = mo <= hd && hd <= add(mo, 6) ? 'Diese Woche' : mo > hd && mo <= add(hd, 7) ? 'Nächste Woche' : `${P(mo).getDate()}. ${MONLANG[P(mo).getMonth()]}`;
  $('wSub').textContent = `${langD(mo)} bis ${langD(fr)}`;
  const les = out.filter(x => !x.aus), plN = les.filter(x => x.it), ab = plN.filter(x => x.it.gehalten).length, ln = les.filter(x => x.it && (x.it.typ === 'sa' || x.it.typ === 'ka'));
  const offenAlle = sel.reduce((a, k) => a + (plan(k.id) ? istStand(k, plan(k.id)).offenL.length : 0), 0);
  $('wStats').innerHTML = [[sumL(les.map(x => x.r)), 'Stunden'], [`${ab}/${plN.filter(x => x.r.d <= hd).length}`, 'bis heute abgehakt'], [ln.length, ln.length === 1 ? 'Leistungsnachweis' : 'Leistungsnachweise'], [offenAlle, 'offen insgesamt']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const tool = `<div class="panel wtool"><div class="seg2" role="group" aria-label="Woche wählen"><button data-act="wk" data-v="-1" aria-label="Vorige Woche">‹ Vorige</button><button data-act="wk" data-v="0" aria-pressed="${!ui.woche}">Heute</button><button data-act="wk" data-v="1" aria-label="Nächste Woche">Nächste ›</button></div>
    ${offenAlle ? `<button class="btn sm" data-act="alleAb" data-v="" title="Alle vergangenen Stunden als wie geplant gehalten markieren">Bisherige Stunden abhaken (${offenAlle})</button>` : ''}<div class="seg2" role="group" aria-label="Darstellung der Woche" style="margin-left:auto"><button data-act="wRaster" data-v="" aria-pressed="${!ui.wRaster}">Karten</button><button data-act="wRaster" data-v="1" aria-pressed="${ui.wRaster === '1'}">Stundenplan</button>${an('uebersicht') ? `<button data-act="wRaster" data-v="kl" aria-pressed="${ui.wRaster === 'kl'}" title="Alle Klassen dieser Woche auf einen Blick">Alle Klassen</button>` : ''}</div><details class="menu re"><summary class="btn sm">Exportieren</summary><div class="pop"><button data-act="wDruck">Als PDF zum Ausdrucken<small>A4 mit Stunden, Hausaufgaben, Material und To-dos</small></button>${an('uebersicht') ? '<button data-act="wRasterPdf">Stundenplan-Raster als PDF<small>A4 quer für die Mappe, alle Klassen</small></button>' : ''}<button data-act="kbWoche">Als Text kopieren<small>alle Stunden mit Lernzielen</small></button></div></details></div>`;
  if (!sel.length) { $('wBody').innerHTML = '<div class="panel"><div class="acts"><span class="hint">Noch keine Klassen für dieses Schuljahr.</span><button class="btn sm pri" data-act="klNeu">Erste Klasse anlegen</button></div></div>'; return; }
  const tm = termineSj(ui.sj).filter(t => !kSel || betrifft(t, kSel));
  let h = ''; const tagH = [];
  for (let i = 0; i < 5; i++) {
    const d = add(mo, i), x = T[d] || {t: 'vor'}, l = out.filter(o => o.r.d === d), tt = tm.filter(t => t.von <= d && (t.bis || t.von) >= d);
    const notes = [x.t === 'fe' || x.t === 'ft' ? `<span class="tag ${x.t === 'ft' ? 'red' : ''}">${esc(x.n)}</span>` : '', ...tt.map(t => `<span class="tag ${ARTEN[t.art]?.aus ? 'red' : 'amber'}">${esc(t.titel)}</span>`), d === sj.hj ? '<span class="tag blue">Zwischenzeugnis</span>' : ''].filter(Boolean).join('');
    const karten = l.map(o => {
      const {k, r, it} = o, zeit = z.beginn[r.std - 1] || '', kl = kSel ? '' : ' · ' + kLabel(k);
      if (o.aus) { const tmx = o.tmId && S.termine.find(t => t.id === o.tmId); return `<div class="les aus"><div class="lt">${esc(zeit)} · ${esc(stdLabel(r))}${esc(kl)}</div><div class="lh">fällt aus</div><div class="lth">${esc(o.aus)}</div>${tmx && tmx.art === 'ich' && an('vertretung') ? `<div class="la"><button class="btn" data-act="vertretung" data-v="${esc(tmx.id)}">${tmx.vertretung ? 'Vertretung ansehen' : 'Vertretung vorbereiten'}</button></div>` : ''}</div>`; }
      if (it === undefined) return `<div class="les"><div class="lt">${esc(zeit)} · ${esc(stdLabel(r))}${esc(kl)}</div><div class="leerz">Noch keine Sequenz geplant.<button class="btn" data-act="klPlan" data-v="${esc(k.id)}">Sequenz planen</button></div></div>`;
      if (!it) return `<div class="les"><div class="lt">${esc(zeit)} · ${esc(stdLabel(r))}${esc(kl)}</div><div class="lth">Noch nicht verplant.</div></div>`;
      const v = esc(k.id + '|' + key(r)), th = it.themaId ? thema(it.themaId) : null, lnS = it.typ === 'sa', lnK = it.typ === 'ka';
      if (it.ist === 'weg') return `<div class="les aus"><div class="lt">${esc(zeit)} · ${esc(stdLabel(r))}${esc(kl)}</div><div class="lh">${esc(it.titel)}</div><div class="la"><button class="btn" data-act="ist" data-a="reset" data-v="${v}">Zurücknehmen</button></div></div>`;
      const mehr = mehrMenu(k, r, it, v);
      const matB = r.d >= hd && !it.gehalten && it.typ !== 'puffer' ? vorbB(it, v) : '';
      const acts = matB + (r.d <= hd ? `<button class="btn okb" data-act="ist" data-a="ok" data-v="${v}" aria-pressed="${!!it.gehalten}" title="${it.gehalten ? 'Haken zurücknehmen' : 'Diese Stunde wurde wie geplant gehalten'}">${it.gehalten ? '✓ Gehalten' : 'Als gehalten abhaken'}</button>` : '') + `<details class="menu re"><summary class="btn" aria-label="Weitere Aktionen">Mehr</summary><div class="pop">${mehr}</div></details>`;
      return `<div class="les${it.gehalten ? ' done' : ''}${lnS ? ' lnS' : lnK ? ' lnK' : ''}" style="--lc:${lesFarbe(k, it)}"><div class="lt">${esc(zeit)} · ${esc(stdLabel(r))}${esc(kl)}${it.ist === 'teil' ? ' · teilweise' : ''}${it.ex ? ' · <span style="color:var(--amber)">Stegreif möglich</span>' : ''}</div>
        <div class="lh">${lnS || lnK ? `<span style="color:${lnS ? 'var(--red)' : 'var(--amber)'}">${esc(TYPEN[it.typ].n)}: </span>` : ''}${esc(it.titel)}</div>${th && !lnS && !lnK ? `<div class="lth">${esc(th.titel)}</div>` : ''}
        ${(it.ziele || []).length ? `<ul>${it.ziele.map(zz => `<li>${esc(zz)}</li>`).join('')}</ul>` : ''}${(it.inhalte || []).length && !(it.ziele || []).length ? `<div class="lin">${esc(it.inhalte.join(' · '))}</div>` : ''}${it.notiz ? `<div class="lin" style="color:var(--ink)">${esc(it.notiz)}</div>` : ''}${it.istNotiz ? `<div class="lin" style="color:var(--ink)"><b>Gemacht:</b> ${esc(it.istNotiz)}</div>` : ''}${o.haVor ? `<div class="hab kon"><b>HA kontrollieren</b> (vom ${esc(kurzD(o.haVor.d))}): ${esc(o.haVor.t)}</div>` : ''}${it.ha ? `<div class="hab"><b>Hausaufgabe:</b> ${esc(it.ha)}</div>` : ''}${matChips(it)}${verlaufHtml(it)}${vjHtml(it)}${ergHtml(it)}${it.gehalten && it.typ !== 'sa' && it.typ !== 'ka' ? fbHtml(it, v) : ''}
        <div class="la">${acts}</div></div>`;
    }).join('');
    const body = x.t === 'fe' ? `<div class="wfrei">Ferien</div>` : x.t === 'ft' ? `<div class="wfrei">Feiertag, kein Unterricht</div>` : x.t !== 'sch' ? `<div class="wfrei">Kein Schultag</div>` : karten || '<div class="wfrei" style="background:none">Kein Unterricht</div>';
    tagH.push({d, has: l.some(o => o.it), sch: x.t === 'sch', html: `<section class="wday${d === hd ? ' heute' : ''}"><div class="wdh"><b>${WT[wd(d)]}</b><span>${P(d).getDate()}.${P(d).getMonth() + 1}.</span>${d === hd ? '<span class="tag blue">heute</span>' : ''}${l.some(o => o.it) ? `<button class="btn" data-act="kbTag" data-v="${d}" title="Stundenthemen aller Stunden dieses Tages in die Zwischenablage, z. B. fürs Klassenbuch">Kopieren</button>` : ''}</div>${notes ? `<div class="wdn">${notes}</div>` : ''}${body}</section>`}); h += tagH[tagH.length - 1].html;
  }
  const dieseW = mo <= hd && hd <= add(mo, 6), kompakt = dieseW && !ui.wVoll && matchMedia('(max-width: 640px)').matches;
  $('wStats').hidden = kompakt;
  if (kompakt) { const t = tagH.find(x => x.d >= hd && x.has) || tagH.find(x => x.d === hd);
    $('wBody').innerHTML = (an('heute') ? fokusHtml(sel) : '') + `<div class="kmp">${t ? `<h3 class="kmph">${t.d === hd ? 'Heute' : WT[wd(t.d)] + ', ' + kurzD(t.d).replace(/^\w+, /, '')}</h3>${t.html}` : '<p class="hint">Diese Woche kein Unterricht mehr.</p>'}<button class="btn" data-act="wVoll" data-v="1" style="width:100%">Ganze Woche anzeigen</button></div>` + wocheOben(mo, sel, out); return; }
  $('wBody').innerHTML = (dieseW && ui.wVoll && matchMedia('(max-width: 640px)').matches ? '<button class="btn" data-act="wVoll" data-v="" style="width:100%;margin-bottom:12px">Nur heute anzeigen</button>' : '') + (an('heute') && dieseW ? fokusHtml(sel) : '') + tool + wocheOben(mo, sel, out) + (ui.wRaster === 'kl' && an('uebersicht') ? uebersichtHtml(mo) : ui.wRaster === '1' ? rasterHtml(mo, out, kSel, T, tm) : `<div class="wk">${h}</div>`);
}
/* Kopfbereich der Woche: Als Nächstes + To-dos */
const TODO_AUTO = () => S.einstellungen.find(x => x.id === 'todoAuto')?.done || {};
function autoTodos(mo, sel) {
  const fr = add(mo, 4), out = [];
  for (const k of sel) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d >= mo) { const ank = add(r.d, -allg().ankuendigung); if (ank <= fr && ank >= add(mo, -14)) out.push({key: `ank-${k.id}-${r.d}`, t: `Ankündigen: ${kLabel(k)}, ${r.it.titel.replace(/ \(.*$/, '')} am ${kurzD(r.d)} (spätestens ${kurzD(ank)})`, eilt: true, ank: k.id + '|' + key(r)}); }
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d <= fr && add(r.d, 14) >= mo) { const bis = add(r.d, 14); out.push({key: `korr-${k.id}-${r.d}`, t: `Korrektur ${kLabel(k)}: ${r.it.titel.replace(/ \(.*$/, '')} zurückgeben bis ${kurzD(bis)}`, eilt: bis <= fr}); }
  }
  return out;
}
function wocheOben(mo, sel, out) {
  const hd = heute(), fr = add(mo, 4), sj = sjInfo(ui.sj), T = tage(sj), a = allg(), nx = [];
  const ab = hd > mo ? hd : mo;
  for (const k of sel) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d >= ab && r.d <= add(fr, 14)) { const ank = add(r.d, -a.ankuendigung); nx.push({d: r.d, c: r.it.typ === 'sa' ? 'lnsa' : 'lnka', t: `${kLabel(k)}: ${r.it.titel.replace(/ \(.*$/, '')}`, s: ank < hd ? 'angekündigt sein seit ' + kurzD(ank) : ank >= mo && ank <= fr ? `<b class="eilt">diese Woche ankündigen</b> (bis ${esc(kurzD(ank))})` : 'ankündigen bis ' + esc(kurzD(ank))}); } }
  const fe = sj.ferien.find(f => f.von > hd); if (fe) { const n = Object.entries(T).filter(([d, x]) => x.t === 'sch' && d >= hd && d < fe.von).length; nx.push({d: fe.von, c: 'fe', t: fe.n, s: `noch ${n} Schultag${n === 1 ? '' : 'e'}`}); }
  nx.sort((x, y) => x.d.localeCompare(y.d));
  const unvor = out.filter(o => o.it && o.r.d >= hd && !o.it.gehalten && !o.it.mat && o.it.typ !== 'puffer' && o.it.ist !== 'weg').length;
  const haK = out.filter(o => o.haVor && o.it).length;
  const doc = S.einstellungen.find(x => x.id === 'todo-' + mo) || {items: []}, adone = TODO_AUTO(), auto = autoTodos(mo, sel);
  const todos = [...auto.map(x => `<li class="${adone[x.key] ? 'done' : ''}"><label><input type="checkbox" data-todo-auto="${esc(x.key)}" ${adone[x.key] ? 'checked' : ''}><span>${esc(x.t)}${x.eilt && !adone[x.key] ? ' <span class="tag red">diese Woche</span>' : ''}</span></label>${x.ank && !adone[x.key] ? `<button class="x" style="width:auto;padding:0 8px;font-size:12px" data-act="ankKopie" data-v="${esc(x.ank)}" title="Ankündigungstext kopieren">Text</button>` : ''}</li>`),
    ...(doc.items || []).map(x => `<li class="${x.done ? 'done' : ''}"><label><input type="checkbox" data-todo="${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}</span></label><button class="x" data-act="todoDel" data-v="${esc(x.id)}" aria-label="To-do löschen">×</button></li>`)].join('');
  return ampelLeiste(sel) + `<div class="wtop"><section class="panel wbox"><h3>Demnächst</h3>
      <div class="wkpi">${!an('vorb') ? '' : unvor ? `<span class="tag amber">${unvor} Stunde${unvor === 1 ? '' : 'n'} noch nicht vorbereitet</span>` : out.some(o => o.it && o.r.d >= hd) ? '<span class="tag lime">Alle Stunden vorbereitet</span>' : ''}${haK ? `<span class="tag blue">${haK}× Hausaufgaben kontrollieren</span>` : ''}</div>
      <ul class="wnx">${nx.slice(0, 6).map(x => `<li><div class="dchip ${x.c}"><span>${MONATE[P(x.d).getMonth()]}</span><b>${P(x.d).getDate()}</b></div><div><div class="t">${esc(x.t)}</div><div class="s">${x.s}</div></div></li>`).join('') || '<li class="hint">Keine Leistungsnachweise in den nächsten drei Wochen.</li>'}</ul></section>
    <section class="panel wbox"><h3>To-dos dieser Woche</h3><ul class="todo">${todos || '<li class="hint" style="padding:4px 0">Noch nichts zu tun.</li>'}</ul>
      <div class="todoadd"><input id="todoNeu" type="text" placeholder="Neues To-do, z. B. Kopien für Mittwoch" aria-label="Neues To-do"><button class="btn sm" data-act="todoAdd">Hinzufügen</button></div></section></div>`;
}
/* Ist gegen Soll: eine Zeile mit Ampel je Klasse */
function ampelLeiste(sel) {
  if (!an('ampel')) return '';
  const L = sel.filter(k => plan(k.id)).map(k => ({k, a: ampel(k, plan(k.id), heute())}));
  if (!L.length) return '';
  return `<div class="ampl" role="list" aria-label="Ist gegen Soll je Klasse">${L.map(({k, a}) => `<button class="ampc" role="listitem" data-act="klPlan" data-v="${esc(k.id)}" title="${esc(a.text)}. Noch ${a.stundenBis} Stunden bis ${a.grenzeArt === 'hj' ? 'zum Halbjahr' : 'zum Schuljahresende'}.">${ampelDot(a)}<b>${esc(kLabel(k))}</b><span>${esc(ampelKurz(a))} · ${a.stundenBis} Std. bis ${a.grenzeArt === 'hj' ? 'HJ' : 'SJ-Ende'}</span></button>`).join('')}</div>`;
}
/* Wochenübersicht: Klassen × Tage, unabhängig von der Klassenwahl */
function uebersichtHtml(mo) {
  const {sel, out} = wocheDaten(mo, true), z = zeiten(), hd = heute(), T = tage(sjInfo(ui.sj));
  const tageW = [0, 1, 2, 3, 4].map(i => add(mo, i));
  const kopf = `<tr><th>Klasse</th>${tageW.map(d => `<th class="${d === hd ? 'heute' : ''}">${WT[wd(d)]} <span>${P(d).getDate()}.${P(d).getMonth() + 1}.</span></th>`).join('')}</tr>`;
  const zeilen = sel.map(k => {
    const p = plan(k.id), a = p && an('ampel') ? ampel(k, p, hd) : null;
    const zellen = tageW.map(d => {
      const x = T[d] || {t: 'vor'}; if (x.t !== 'sch') return `<td class="ufrei">${esc(x.n || '')}</td>`;
      const l = out.filter(o => o.k === k && o.r.d === d);
      return `<td>${l.map(o => { const it = o.it, t = o.aus ? 'fällt aus: ' + o.aus : it === undefined ? 'noch keine Sequenz' : !it ? 'nicht verplant' : it.ist === 'weg' ? it.titel : (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + it.titel;
        const cls = o.aus || it?.ist === 'weg' ? 'aus' : it?.typ === 'sa' ? 'lnS' : it?.typ === 'ka' ? 'lnK' : '';
        return `<div class="uc ${cls}${it?.gehalten ? ' done' : ''}" style="--lc:${o.aus ? 'var(--line)' : lesFarbe(k, it)}"><span class="ut">${esc(z.beginn[o.r.std - 1] || '')} · ${esc(stdLabel(o.r))}${it?.gehalten ? ' · ✓' : ''}</span>${esc(kurzT(t, 70))}${it?.ha ? `<span class="ut">HA: ${esc(kurzT(it.ha, 50))}</span>` : ''}</div>`; }).join('') || '<span class="hint">–</span>'}</td>`;
    }).join('');
    return `<tr><th><button class="lnk" data-act="klPlan" data-v="${esc(k.id)}">${esc(kLabel(k))}</button>${a ? `<div class="ust">${ampelDot(a)} ${esc(ampelKurz(a))}</div>` : ''}</th>${zellen}</tr>`;
  }).join('');
  return `<div class="panel scroll" style="padding:12px"><table class="uebers"><thead>${kopf}</thead><tbody>${zeilen}</tbody></table><p class="hint" style="margin:8px 4px 0">Alle Klassen, unabhängig von der Auswahl oben. Klasse antippen öffnet ihre Planung.</p></div>`;
}
/* Stundenplan-Raster der Woche als PDF (A4 quer) für die Mappe */
async function wocheRasterPdf(mo) {
  try {
    toast('PDF wird erstellt …');
    await libs.jspdf(); await libs.autotable();
    const {out} = wocheDaten(mo, true), z = zeiten(), T = tage(sjInfo(ui.sj)), fr = add(mo, 4), tageW = [0, 1, 2, 3, 4].map(i => add(mo, i));
    const max = Math.max(6, ...out.map(o => o.r.bis || o.r.std)), cell = {}, skip = new Set();
    for (const o of out) (cell[o.r.d + '|' + o.r.std] ||= []).push(o);
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4', orientation: 'landscape'});
    doc.setFontSize(15); doc.text(`Wochenplan KW ${kw(mo)}`, 14, 14);
    doc.setFontSize(9); doc.setTextColor(90); doc.text(`${langD(mo)} bis ${langD(fr)} - Stand ${langD(heute())}`, 14, 20); doc.setTextColor(0);
    const body = [], typ = {};
    for (let s = 1; s <= max; s++) {
      const row = [`${s}.\n${z.beginn[s - 1] || ''}`];
      tageW.forEach((d, i) => {
        if (skip.has(d + '|' + s)) return;
        const x = T[d] || {t: 'vor'};
        if (x.t !== 'sch') { if (s === 1) row.push({content: pdfT(x.n || 'kein Schultag'), rowSpan: max, styles: {halign: 'center', valign: 'middle', textColor: [150, 150, 150]}}); return; }
        const os = cell[d + '|' + s] || [];
        if (!os.length) { row.push(''); return; }
        const len = Math.max(...os.map(o => (o.r.bis || o.r.std) - o.r.std + 1)); for (let j = 1; j < len; j++) skip.add(d + '|' + (s + j));
        const txt = os.map(o => { const it = o.it; const t = o.aus ? 'fällt aus: ' + o.aus : it === undefined ? 'noch keine Sequenz' : !it ? 'nicht verplant' : (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + it.titel;
          return `${kLabel(o.k)}\n${t}${it?.ha ? '\nHA: ' + it.ha : ''}${o.haVor ? '\nHA kontrollieren' : ''}`; }).join('\n\n');
        typ[`${s}|${i}`] = os.some(o => o.it?.typ === 'sa') ? 'sa' : os.some(o => o.it?.typ === 'ka') ? 'ka' : os.every(o => o.aus || o.it?.ist === 'weg') ? 'aus' : '';
        row.push(len > 1 ? {content: pdfT(txt), rowSpan: len} : pdfT(txt));
      });
      body.push(row);
    }
    doc.autoTable({startY: 24, head: [['Std.', ...tageW.map(d => `${WT[wd(d)]}, ${P(d).getDate()}.${P(d).getMonth() + 1}.`)]], body, theme: 'grid',
      styles: {fontSize: 7.5, cellPadding: 1.6, lineColor: [220, 224, 235], valign: 'top', minCellHeight: 14}, headStyles: {fillColor: [61, 90, 254], textColor: 255, minCellHeight: 0}, columnStyles: {0: {cellWidth: 14, fontStyle: 'bold'}, 1: {cellWidth: 51}, 2: {cellWidth: 51}, 3: {cellWidth: 51}, 4: {cellWidth: 51}, 5: {cellWidth: 51}},
      didParseCell: c => { if (c.section !== 'body' || c.column.index === 0) return; const t = typ[`${c.row.index + 1}|${c.column.index - 1}`]; if (t === 'sa') c.cell.styles.fillColor = [255, 228, 230]; else if (t === 'ka') c.cell.styles.fillColor = [254, 243, 199]; else if (t === 'aus') c.cell.styles.textColor = [150, 150, 150]; }});
    await speichern(`Wochenplan_KW${kw(mo)}_${mo}.pdf`, doc.output('blob'), null);
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || e?.code || 'Fehler')); }
}
/* Stundenplan-Raster: Tage × Stunden */
function rasterHtml(mo, out, kSel, T, tm) {
  const z = zeiten(), hd = heute(), belegt = out.map(o => (o.r.bis || o.r.std)), max = Math.max(6, ...belegt);
  const cell = {}; for (const o of out) cell[o.r.d + '|' + o.r.std] = o;
  let h = '<thead><tr><th></th>' + [0, 1, 2, 3, 4].map(i => { const d = add(mo, i); return `<th class="${d === hd ? 'heute' : ''}">${WT[wd(d)]} <span>${P(d).getDate()}.${P(d).getMonth() + 1}.</span></th>`; }).join('') + '</tr></thead><tbody>';
  const skip = new Set();
  for (let s = 1; s <= max; s++) {
    h += `<tr><th class="rz"><b>${s}.</b><span>${esc(z.beginn[s - 1] || '')}</span></th>`;
    for (let i = 0; i < 5; i++) {
      const d = add(mo, i), x = T[d] || {t: 'vor'};
      if (skip.has(d + '|' + s)) continue;
      if (x.t !== 'sch') { if (s === 1) h += `<td rowspan="${max}" class="rfrei"><span>${esc(x.n || 'kein Schultag')}</span></td>`; continue; }
      const o = cell[d + '|' + s];
      if (!o) { h += '<td></td>'; continue; }
      const len = (o.r.bis || o.r.std) - o.r.std + 1; for (let j = 1; j < len; j++) skip.add(d + '|' + (s + j));
      const it = o.it, kl = kSel ? '' : `<span class="rk">${esc(kLabel(o.k))}</span>`;
      const t = o.aus ? 'fällt aus: ' + o.aus : it === undefined ? 'noch keine Sequenz' : !it ? 'nicht verplant' : (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + it.titel;
      const cls = o.aus || it?.ist === 'weg' ? 'aus' : it?.typ === 'sa' ? 'lnS' : it?.typ === 'ka' ? 'lnK' : '';
      h += `<td rowspan="${len}"><div class="rc ${cls}${it?.gehalten ? ' done' : ''}" style="--lc:${o.aus ? 'var(--line)' : lesFarbe(o.k, it)}" title="${esc(t + (it?.ha ? ' · HA: ' + it.ha : ''))}">${kl}<span class="rt">${esc(t)}</span><span class="rm">${it?.gehalten ? '✓ gehalten' : ''}${it?.mat && !it?.gehalten && an('vorb') ? '✓ vorbereitet' : ''}${(it?.material || []).length ? ' · ' + it.material.length + ' Aufg.' : ''}${o.haVor ? ' · HA kontrollieren' : ''}</span></div></td>`;
    }
    h += '</tr>';
  }
  return `<div class="panel scroll" style="padding:12px"><table class="raster">${h}</tbody></table><p class="hint" style="margin:8px 4px 0">Zum Abhaken und Bearbeiten auf „Karten“ umschalten.</p></div>`;
}
function wocheText(mo, nurTag) {
  const {out} = wocheDaten(mo), z = zeiten(); let t = '';
  for (let i = 0; i < 5; i++) {
    const d = add(mo, i); if (nurTag && d !== nurTag) continue;
    const l = out.filter(o => o.r.d === d && o.it && o.it.ist !== 'weg'); if (!l.length) continue;
    if (!nurTag) t += `${WT[wd(d)]}, ${langD(d)}\n`;
    for (const {k, r, it} of l) {
      t += `${nurTag ? '' : '  '}${kLabel(k)}, ${stdLabel(r)}${!nurTag && z.beginn[r.std - 1] ? ' (' + z.beginn[r.std - 1] + ')' : ''}: ${kbText(it)}\n`;
      if (!nurTag) for (const zz of it.ziele || []) t += `     · ${zz}\n`;
    }
    if (!nurTag) t += '\n';
  }
  return t.trim();
}

function editItem(k, p, id) {
  const it = p.items.find(x => x.id === id); if (!it) return;
  const {rows} = zuordnen(k, p), row = rows.find(x => x.it === it);
  const lw = an('korr') ? lnWochen(it.id) : {}, L = rows.map(x => { const n = lw[montag(x.d)] || []; return [key(x), kurzD(x.d) + ' ' + stdLabel(x) + (n.length ? ` · ⚠ ${n.length} weitere${n.length === 1 ? 'r' : ''} LN: ${n.join(', ')}` : '')]; });
  openForm(row && row.len > 1 ? 'Doppelstunde bearbeiten' : 'Stunde bearbeiten', [
    {k: 'typ', l: 'Art', t: 'select', o: Object.entries(TYPEN).filter(([t]) => t !== 'frei').map(([t, x]) => [t, x.n])},
    {k: 'fix', l: 'Termin (nur für Schulaufgaben und Kurzarbeiten fest)', t: 'select', o: L},
    {k: 'titel', l: 'Stundenthema', full: true}, {k: 'ziele', l: 'Lernziele (eins pro Zeile)', t: 'area'}, {k: 'inhalte', l: 'Inhalte (eine pro Zeile)', t: 'area'}, {k: 'notiz', l: 'Notiz', t: 'area'}, {k: 'ha', l: 'Hausaufgabe', t: 'area'},
    {k: 'ex', l: 'Hier ist eine Stegreifaufgabe möglich', t: 'check', full: true},
    ...(an('material') ? [{k: 'material', l: 'Material aus der Aufgabenwerkstatt', t: 'mat', th: themenVon(k, p, it)}] : [])
  ], {...it, material: it.material || [], fix: it.fix || (row ? key(row) : ''), inhalte: (it.inhalte || []).join('\n'), ziele: (it.ziele || []).join('\n'), ex: !!it.ex}, async v => {
    const neu = {...it, typ: v.typ, titel: v.titel.trim(), inhalte: v.inhalte.split('\n').map(x => x.trim()).filter(Boolean), ziele: v.ziele.split('\n').map(x => x.trim()).filter(Boolean), notiz: v.notiz.trim(), ha: v.ha.trim(), ex: v.ex, material: v.material ?? it.material ?? []};
    if (v.typ === 'sa' || v.typ === 'ka') neu.fix = v.fix; else delete neu.fix;
    await planSetzen(p, p.items.map(x => x.id === id ? neu : x));
  }, async () => { await planSetzen(p, p.items.filter(x => x.id !== id), 'Gelöscht, alles Folgende rückt auf.'); },
  [...(ki && an('verlauf') && it.typ !== 'sa' && it.typ !== 'ka' && row ? [['Stundenverlauf (KI)', async () => { setTimeout(() => verlaufDlg(k.id + '|' + key(row)), 50); }]] : []), ['Puffer danach einfügen', async () => { const i = p.items.findIndex(x => x.id === id), items = [...p.items]; items.splice(i + 1, 0, {id: newId('i'), typ: 'puffer', titel: 'Puffer', inhalte: [], notiz: ''}); await planSetzen(p, items, 'Puffer eingefügt, alles Folgende rückt nach.'); }]]);
}

/* ---------- KI: Stundenthemen ---------- */
async function kiTitel(k, p, alle, nurTh) {
  const reihe = [...new Set(p.items.filter(x => x.typ === 'stoff' && x.themaId).map(x => x.themaId))];
  const gruppen = reihe
    .filter(tid => !nurTh || tid === nurTh).filter(tid => alle || p.items.some(x => x.themaId === tid && (x.typ === 'stoff' || x.typ === 'uebung') && !(x.ziele || []).length));
  if (!gruppen.length) { toast(alle ? 'Keine Unterrichtsstunden mit Lehrplanthema.' : 'Alle Stunden haben schon Lernziele. „Alle neu formulieren“ überschreibt sie.'); return; }
  merk(p);
  const lenId = new Map(zuordnen(k, p).rows.filter(r => r.it).map(r => [r.it.id, r.len || 1]));
  const dauer = x => (lenId.get(x.id) || 1) > 1 ? 'Doppelstunde (90 min)' : 'Einzelstunde (45 min)';
  ctl = new AbortController(); busy('KI startet …');
  /* kleine Modelle (z. B. Apple Intelligence) bekommen große Themen in Teilen */
  const maxE = ki.limits ? Number((await ki.limits().catch(() => null))?.maxEinheiten) || 0 : 0;
  let items = p.items.map(x => ({...x})), ok = 0;
  themen: for (const [gi, tid] of gruppen.entries()) {
    if (ctl.signal.aborted) break;
    const t = thema(tid), alleSt = items.filter(x => (x.typ === 'stoff' || x.typ === 'uebung') && x.themaId === tid);
    const teile = maxE && alleSt.length > maxE ? Array.from({length: Math.ceil(alleSt.length / maxE)}, (_, i) => alleSt.slice(i * maxE, (i + 1) * maxE)) : [alleSt];
    const hinwTeile = []; let teilOk = false;
    for (const [ti, st] of teile.entries()) {
    if (ctl.signal.aborted) break;
    const teilInfo = teile.length > 1 ? `\nDas Thema hat insgesamt ${alleSt.length} Unterrichtseinheiten. Hier geht es nur um die Einheiten ${ti * maxE + 1} bis ${ti * maxE + st.length} (Teil ${ti + 1} von ${teile.length}).${ti ? ' Die Einheiten davor sind schon geplant: ' + items.filter(x => alleSt.slice(0, ti * maxE).some(y => y.id === x.id)).map(x => x.titel).filter(Boolean).join('; ') + '. Wiederhole sie nicht.' : ''} Verteile die Lehrplaninhalte so, dass über alle Teile hinweg alles behandelt wird.` : '';
    busy(`Thema ${gi + 1} von ${gruppen.length}: ${t.titel}${teile.length > 1 ? ` (Teil ${ti + 1} von ${teile.length})` : ''} …`);
    const ri = reihe.indexOf(tid), vorher = reihe[ri - 1] ? thema(reihe[ri - 1])?.titel : '', danach = reihe[ri + 1] ? thema(reihe[ri + 1])?.titel : '';
    const prompt = `Du bist erfahrene Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium (LehrplanPLUS) und planst eine Unterrichtssequenz für die Jahrgangsstufe ${k.jgst}${k.kurs ? ' (' + kursName(k.kurs) + ')' : ''}.
Thema: ${t.titel} (${t.lernbereich})${vorher ? '\nDavor behandelt: ' + vorher : ''}${danach ? '\nDanach folgt: ' + danach : ''}
Kompetenzerwartungen laut Lehrplan (die Schülerinnen und Schüler …):
${(t.kompetenzen || []).map(x => '- ' + x).join('\n')}
Inhalte laut Lehrplan:
${(t.inhalte || []).map(x => '- ' + x).join('\n')}

Für dieses Thema stehen ${st.length} Unterrichtseinheiten zur Verfügung, in dieser Reihenfolge:${teilInfo}
${st.map((x, i) => `${i + 1}. ${dauer(x)}, ${x.typ === 'uebung' ? 'Übung und Sicherung' : 'Erarbeitung'}${(x.inhalte || []).length ? ' (bisher: ' + x.inhalte.join('; ') + ')' : ''}${x.vorjahr ? ' [Rückmeldung aus dem Vorjahr: ' + [FB[x.vorjahr.fb], x.vorjahr.notiz].filter(Boolean).join(', ') + ']' : ''}`).join('\n')}

Plane die Stunden in sinnvoller didaktischer Reihenfolge vom Einfachen zum Komplexen. Übungs- und Sicherungsstunden bleiben an ihrer Stelle und wiederholen, üben und sichern das Thema.

Plane REALISTISCH für eine durchschnittliche Klasse der Jahrgangsstufe ${k.jgst}: Jede Stunde braucht Zeit für Einstieg, Erarbeitung, Übung und Sicherung (Hefteintrag); von 45 Minuten bleiben für neuen Stoff etwa 25 bis 30 Minuten. Daher:
- Einzelstunde (45 min): genau ein inhaltlicher Schwerpunkt, höchstens 2 Lernziele, höchstens 3 Inhalte.
- Doppelstunde (90 min): höchstens zwei eng zusammenhängende Schwerpunkte, höchstens 3 Lernziele, höchstens 4 Inhalte, mit einer echten Übungsphase.
- Jedes Lernziel muss in dieser Stunde tatsächlich erreicht und überprüft werden können. Ein neuer Fachbegriff, ein Rechenverfahren oder ein Modell ist jeweils schon ein eigener Schwerpunkt.
Verteile die Lehrplaninhalte gleichmäßig auf die Erarbeitungsstunden. Passt nicht alles realistisch hinein, dann quetsche es NICHT in eine Stunde: Setze Schwerpunkte, behandle Randaspekte nur kurz in einer passenden Stunde (Inhalt mit "kurz:" beginnen) oder verlagere Wiederholung in die Übungsstunde, und beschreibe das im Feld "hinweis" (z. B. "Für X und Y wären 2 Stunden mehr gut."). Passt alles, ist "hinweis" leer.
Gib für jede Stunde an:
- "titel": prägnantes Stundenthema, höchstens 70 Zeichen
- "lernziele": überprüfbare Lernziele (Anzahl siehe oben), jeweils als Satz, der mit einem Operator-Verb endet und ohne "Die Schülerinnen und Schüler" beginnt, z. B. "erläutern den Unterschied zwischen relativem und absolutem Zellbezug."
- "inhalte": die behandelten Inhalte als kurze Stichpunkte
Antworte nur mit JSON: {"stunden":[genau ${st.length} Einträge {"titel":"…","lernziele":["…"],"inhalte":["…"]}],"hinweis":"…"}`;
    try {
      const res = await ki.json(prompt, {signal: ctl.signal, modelTier: 'default'});
      const arr = Array.isArray(res) ? res : (res?.stunden || []);
      st.forEach((x, i) => { const r = arr[i]; if (!r || !r.titel) return; const j = items.findIndex(y => y.id === x.id);
        items[j] = {...items[j], titel: kurzT(r.titel, 90), ziele: (Array.isArray(r.lernziele) ? r.lernziele : []).map(String).filter(Boolean).slice(0, (lenId.get(x.id) || 1) > 1 ? 3 : 2), inhalte: Array.isArray(r.inhalte) && r.inhalte.length ? r.inhalte.map(String) : items[j].inhalte, ki: true}; });
      teilOk = true;
      const cur = plan(k.id), byId = new Map(items.map(y => [y.id, y])); items = cur.items.map(x => byId.get(x.id)?.ki ? {...x, ...pick(byId.get(x.id))} : x);
      if (!Array.isArray(res) && typeof res?.hinweis === 'string' && res.hinweis.trim()) hinwTeile.push(res.hinweis.trim());
      const hinw = {...(cur.kiHinweis || {})}; if (hinwTeile.length) hinw[tid] = hinwTeile.join(' ').slice(0, 400); else delete hinw[tid];
      await put('plaene', {...cur, items, kiHinweis: hinw});
    } catch (e) { if (e?.code === 'cancelled' || e?.name === 'AbortError') break themen; toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : e?.code === 'not_granted' ? 'Die KI wurde nicht freigegeben' + (e?.message ? ': ' + e.message : '.') : 'KI-Anfrage fehlgeschlagen' + (e?.message ? ': ' + e.message : '.')); if (e?.code === 'rate_limited' || e?.code === 'not_granted') break themen; }
    }
    if (teilOk) ok++;
  }
  ctl = null; busy('');
  toast(ok + ' von ' + gruppen.length + ' Themen ausformuliert.');
}
/* ---------- Lehrplan-Abdeckung ---------- */
const normT = x => String(x || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
async function abdeckung(k, manuell) {
  const p = plan(k?.id); if (!p) return;
  const Z = zuordnen(k, p), platziert = new Set(Z.rows.filter(r => r.it).map(r => r.it.id));
  const ids = [...new Set(p.items.filter(x => x.themaId && x.typ === 'stoff').map(x => x.themaId))].filter(thema);
  const res = {datum: heute(), ki: !!ki, themen: [], ohne: themenFuer(k).filter(t => !ids.includes(t.id)).map(t => t.id)};
  if (ki) { ctl = new AbortController(); }
  for (const [gi, tid] of ids.entries()) {
    const t = thema(tid), st = p.items.filter(x => x.themaId === tid && (x.typ === 'stoff' || x.typ === 'uebung') && platziert.has(x.id));
    const punkte = [...(t.inhalte || []).map(x => ({t: x, a: 'i'})), ...(ki ? (t.kompetenzen || []).map(x => ({t: x, a: 'k'})) : [])];
    let erg = null;
    if (ki && st.length && !ctl.signal.aborted) {
      busy(`Lehrplan-Check ${gi + 1} von ${ids.length}: ${t.titel} …`);
      const prompt = `Prüfe für eine Unterrichtssequenz (${fachName(k.fach)}, Jahrgangsstufe ${k.jgst}, bayerisches Gymnasium, LehrplanPLUS), ob jeder Lehrplanpunkt in mindestens einer geplanten Stunde behandelt wird.
Thema: ${t.titel}

Lehrplanpunkte:
${punkte.map((x, i) => `${i + 1}. [${x.a === 'i' ? 'Inhalt' : 'Kompetenz'}] ${x.t}`).join('\n')}

Geplante Stunden:
${st.map((x, i) => `${i + 1}. ${x.titel}${(x.inhalte || []).length ? ' | Inhalte: ' + x.inhalte.join('; ') : ''}${(x.ziele || []).length ? ' | Lernziele: ' + x.ziele.join(' ') : ''}`).join('\n')}

Ein Punkt gilt als abgedeckt, wenn er in einer Stunde erkennbar erarbeitet oder geübt wird. Sei streng, aber nicht pedantisch.
Antworte nur mit einem JSON-Array mit genau ${punkte.length} Einträgen in derselben Reihenfolge: [{"nr":1,"abgedeckt":true,"stunden":[2,3]}]`;
      try { const r = await ki.json(prompt, {signal: ctl.signal, modelTier: 'default'}); erg = Array.isArray(r) ? r : (r?.punkte || null); }
      catch (e) { if (e?.code === 'cancelled' || e?.name === 'AbortError') break; if (e?.code === 'rate_limited' || e?.code === 'not_granted') { toast('KI nicht verfügbar, der Lehrplan-Check nutzt den Textvergleich.'); } }
    }
    res.themen.push({id: tid, punkte: punkte.map((x, i) => {
      const e = erg?.find(y => Number(y.nr) === i + 1) || erg?.[i];
      if (e && typeof e.abgedeckt === 'boolean') return {...x, ok: e.abgedeckt, wo: (e.stunden || []).map(n => st[Number(n) - 1]?.titel).filter(Boolean).slice(0, 3)};
      if (x.a === 'k') return null;
      const kern = normT(String(x.t).split(':')[0]), hit = st.filter(y => normT([y.titel, ...(y.inhalte || [])].join(' ')).includes(kern));
      return {...x, ok: !!hit.length, wo: hit.map(y => y.titel).slice(0, 3)};
    }).filter(Boolean)});
  }
  ctl = null; busy('');
  const cur = plan(k.id); if (!cur) return;
  await put('plaene', {...cur, abdeckung: res});
  const f = res.themen.reduce((a, t) => a + t.punkte.filter(x => !x.ok).length, 0);
  toast(f || res.ohne.length ? `Lehrplan-Check: ${f} ${f === 1 ? 'Punkt fehlt' : 'Punkte fehlen'}${res.ohne.length ? ', ' + res.ohne.length + ' Thema(s) nicht eingeplant' : ''}.` : 'Lehrplan-Check: alles abgedeckt.');
}
function abdHtml(k, p, Z) {
  const a = p.abdeckung;
  if (!a) return `<div class="panel abd"><div class="abdh"><div><h3>Lehrplan-Abdeckung</h3><p class="hint" style="margin:2px 0 0">Prüft, ob jeder Inhalt${ki ? ' und jede Kompetenzerwartung' : ''} aus dem LehrplanPLUS in einer Stunde vorkommt.</p></div><button class="btn sm" data-act="abd">Jetzt prüfen</button></div></div>`;
  const alle = a.themen.flatMap(t => t.punkte.map(x => ({...x, tid: t.id}))), ok = alle.filter(x => x.ok).length, fehlt = alle.filter(x => !x.ok);
  const rest = Z.rest.filter(x => x.typ === 'stoff').length, gut = !fehlt.length && !a.ohne.length && !rest;
  const pct = alle.length ? Math.round(ok / alle.length * 100) : 100;
  const liste = a.themen.filter(t => t.punkte.some(x => !x.ok) && thema(t.id)).map(t => `<li><b>${esc(thema(t.id).titel)}</b><ul>${t.punkte.filter(x => !x.ok).map(x => `<li><span class="tag ${x.a === 'k' ? 'blue' : ''}">${x.a === 'k' ? 'Kompetenz' : 'Inhalt'}</span> ${esc(x.t)}</li>`).join('')}</ul></li>`).join('');
  return `<div class="panel abd ${gut ? 'gut' : 'luecke'}"><div class="abdh"><div class="abdz"><b>${pct}%</b><span>${ok} von ${alle.length}</span></div><div style="flex:1"><h3>Lehrplan-Abdeckung</h3><p class="hint" style="margin:2px 0 0">${gut ? 'Alle Lehrplaninhalte kommen in mindestens einer Stunde vor.' : [fehlt.length ? `${fehlt.length} ${fehlt.length === 1 ? 'Lehrplanpunkt kommt' : 'Lehrplanpunkte kommen'} in keiner Stunde vor` : '', a.ohne.length ? `nicht eingeplant: ${a.ohne.map(id => thema(id)?.titel).filter(Boolean).join(', ')}` : '', rest ? `${rest} Unterrichtsstunden passen nicht mehr ins Schuljahr` : ''].filter(Boolean).join(' · ') + '.'} Geprüft am ${esc(kurzD(a.datum))}${a.ki ? ' mit KI' : ' per Textvergleich'}.</p></div><button class="btn sm" data-act="abd" title="Lehrplan-Abdeckung mit dem aktuellen Stand erneut prüfen">Erneut prüfen</button></div>
    ${liste ? `<details class="abdl"><summary>Fehlende Punkte anzeigen</summary><ul>${liste}</ul><p class="hint">Tipp: Stunde bearbeiten und den Punkt bei „Inhalte“ ergänzen, oder unter „Themen und Prüfungen ändern“ mehr Stunden geben.</p></details>` : ''}</div>`;
}
/* nur die von der KI geänderten Felder übernehmen, damit Verschiebungen während der Anfrage erhalten bleiben */
const pick = x => ({titel: x.titel, ziele: x.ziele, inhalte: x.inhalte, ki: x.ki});

/* ---------- Verschieben, Rückgängig ---------- */
const hist = [];
let drag = null;
function merk(p) { if (!p) return; hist.push({kid: p.id, items: JSON.parse(JSON.stringify(p.items))}); if (hist.length > 60) hist.shift(); }
async function planSetzen(p, items, msg) { merk(plan(p.id)); if (await put('plaene', {...plan(p.id), items}) && msg) toast(msg, true); }
async function rueckgaengig() {
  const h = hist.pop(); if (!h) { toast('Nichts zum Rückgängigmachen.'); return; }
  const p = plan(h.kid); if (!p) return;
  if (view() === 'planung') ui.klasse = h.kid; $('toast').hidden = true; await put('plaene', {...p, items: h.items}); toast('Rückgängig gemacht.');
}
function pvAus() { document.querySelectorAll('.seq tr.pv, .seq tr.pvZiel').forEach(tr => { tr.classList.remove('pv', 'pvZiel'); const s = tr.querySelector('.it'); if (s?.dataset.orig != null) { s.textContent = s.dataset.orig; delete s.dataset.orig; } tr.querySelectorAll('.pvb').forEach(b => b.remove()); const art = tr.querySelector('td[data-l=Art]'); if (art?.dataset.orig != null) { art.innerHTML = art.dataset.orig; delete art.dataset.orig; } }); }
function pvZeig() {
  pvAus(); if (!drag?.ziel) { drag && (drag.hint.textContent = 'Auf eine andere Stunde ziehen'); return; }
  const k = pk(), p = plan(k.id), items = verschieben(k, p, drag.id, drag.ziel); if (!items) return;
  const D = diffVerschieben(k, p, items, drag.id), it = p.items.find(x => x.id === drag.id);
  for (const tr of document.querySelectorAll('.seq tr[data-k]')) {
    const neu = D.nach.get(tr.dataset.k), alt = D.vor.get(tr.dataset.k); if (!neu || neu.id === alt?.id) continue;
    const sp = tr.querySelector('.it'); if (!sp) continue;
    if (sp.dataset.orig == null) sp.dataset.orig = sp.textContent; sp.textContent = neu.titel;
    const art = tr.querySelector('td[data-l=Art]'); if (art) { if (art.dataset.orig == null) art.dataset.orig = art.innerHTML; art.innerHTML = `<span class="tag ${TYPEN[neu.typ]?.c || ''}" ${neu.typ === 'stoff' && thema(neu.themaId) ? `style="color:#fff;background:${farbe(k, neu.themaId)}"` : ''}>${esc(TYPEN[neu.typ]?.n || neu.typ)}</span>`; }
    const z = neu.id === drag.id; tr.classList.add(z ? 'pvZiel' : 'pv');
    const b = document.createElement('span'); b.className = 'pvb ' + (z ? 'ziel' : D.dir.get(neu.id) || ''); b.textContent = z ? 'hierher' : D.dir.get(neu.id) === 'frueh' ? '↑ früher' : '↓ später'; sp.after(b);
  }
  const zk = D.ziel?.split('|')[0];
  drag.hint.textContent = `„${it.titel}“ → ${zk ? kurzD(zk) : '?'}` + (D.spaet ? ` · ${D.spaet} Stunde${D.spaet === 1 ? ' rückt' : 'n rücken'} nach hinten` : '') + (D.frueh ? ` · ${D.frueh} Stunde${D.frueh === 1 ? ' rückt' : 'n rücken'} nach vorn` : '');
}
/* nach dem Ablegen: was hat sich getan? */
async function verschiebenAnwenden(k, p, id, items) {
  const D = diffVerschieben(k, p, items, id), it = p.items.find(x => x.id === id);
  ui.flash = id; ui.flashDir = D.dir;
  const z = D.ziel?.split('|')[0], v = D.von?.split('|')[0];
  const teile = [`„${kurzT(it.titel, 40)}“: ${v ? kurzD(v) + ' → ' : ''}${z ? kurzD(z) : ''}`];
  if (D.spaet) teile.push(`${D.spaet} Stunde${D.spaet === 1 ? ' rückt' : 'n rücken'} nach hinten`); if (D.frueh) teile.push(`${D.frueh} Stunde${D.frueh === 1 ? ' rückt' : 'n rücken'} nach vorn`);
  await planSetzen(p, items, teile.join(' · '));
}
function dragEnde(ausfuhren) {
  const d = drag; drag = null; if (!d) return;
  d.ghost?.remove(); d.line?.remove(); d.hint?.remove(); pvAus(); d.tr?.classList.remove('dragging'); document.body.classList.remove('dnd');
  cancelAnimationFrame(d.raf);
  if (ausfuhren && d.ziel && d.ziel !== d.tr.dataset.k) { const k = pk(), p = plan(k.id), items = verschieben(k, p, d.id, d.ziel); if (items) verschiebenAnwenden(k, p, d.id, items); else render(); } else if (d.moved) render();
}
/* Ziel bestimmen: nur Unterrichtszeilen, über Monats- und Ferienzeilen bleibt das letzte Ziel stehen (kein Flackern) */
function dragZiel(x, y) {
  const el = document.elementFromPoint(x, y), tab = drag.tr.closest('table');
  if (!el || !tab.contains(el)) return;
  const tr = el.closest('tr[data-k]'); if (!tr) return;
  const r = tr.getBoundingClientRect(), tb = tab.getBoundingClientRect();
  if (tr === drag.tr) { if (drag.ziel) { drag.ziel = null; pvZeig(); } drag.line.style.opacity = 0; return; }
  const oben = !!(drag.tr.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_PRECEDING);
  if (drag.ziel !== tr.dataset.k) { drag.ziel = tr.dataset.k; pvZeig(); }
  Object.assign(drag.line.style, {opacity: 1, left: tb.left + 'px', width: tb.width + 'px', top: (oben ? r.top - 2 : r.bottom - 1) + 'px'});
}
document.addEventListener('pointerdown', ev => {
  const g = ev.target.closest('[data-grip]'); if (!g || ev.button > 0) return;
  ev.preventDefault();
  drag = {id: g.dataset.grip, tr: g.closest('tr'), y0: ev.clientY, x: ev.clientX, y: ev.clientY, moved: false, ziel: null};
  try { g.setPointerCapture(ev.pointerId); } catch {}
});
document.addEventListener('pointermove', ev => {
  if (!drag) return;
  drag.x = ev.clientX; drag.y = ev.clientY;
  if (!drag.moved) {
    if (Math.abs(ev.clientY - drag.y0) < 5) return;
    drag.moved = true; drag.tr.classList.add('dragging'); document.body.classList.add('dnd');
    const gh = document.createElement('div'); gh.className = 'ghost'; const tag = drag.tr.querySelector('td[data-l=Art] .tag');
    gh.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis">${esc(drag.tr.querySelector('.it')?.textContent || 'Stunde')}</span><small style="font-weight:500;color:var(--mut)">bisher ${esc(kurzD(drag.tr.dataset.k.split('|')[0]) + ', ' + (drag.tr.querySelector('td.dt .sm')?.textContent || ''))} · loslassen zum Ablegen</small>`;
    if (tag?.style.background) gh.style.setProperty('--gc', tag.style.background);
    document.body.append(gh); drag.ghost = gh;
    const ln = document.createElement('div'); ln.className = 'dropline'; ln.style.opacity = 0; document.body.append(ln); drag.line = ln;
    const hi = document.createElement('div'); hi.className = 'dndhint'; hi.textContent = 'Auf eine andere Stunde ziehen · Esc bricht ab'; document.body.append(hi); drag.hint = hi; $('toast').hidden = true;
    const loop = () => { if (!drag) return; const m = 80; if (drag.y < m) scrollBy(0, -12); else if (drag.y > innerHeight - m) scrollBy(0, 12); dragZiel(drag.x, drag.y); drag.raf = requestAnimationFrame(loop); };
    drag.raf = requestAnimationFrame(loop);
  }
  drag.ghost.style.transform = `translate(${ev.clientX + 18}px,${ev.clientY + 14}px)`;
  dragZiel(ev.clientX, ev.clientY);
});
document.addEventListener('pointerup', () => { if (drag) dragEnde(drag.moved); });
document.addEventListener('pointercancel', () => dragEnde(false));
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && drag?.moved) { ev.preventDefault(); dragEnde(false); render(); } });
/* Tastatur: Griff fokussieren, Pfeiltasten verschieben um eine Stunde */
document.addEventListener('keydown', async ev => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && (view() === 'planung' || view() === 'woche') && !ev.target.matches('input,textarea') && !$('dlg').open) { ev.preventDefault(); rueckgaengig(); return; }
  const g = ev.target.closest?.('[data-grip]'); if (!g || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
  ev.preventDefault();
  const trs = [...document.querySelectorAll('.seq tr[data-k]')], i = trs.indexOf(g.closest('tr')), z = trs[i + (ev.key === 'ArrowUp' ? -1 : 1)];
  if (!z) return;
  const k = pk(), p = plan(k.id), items = verschieben(k, p, g.dataset.grip, z.dataset.k);
  if (items) { ui.fokus = g.dataset.grip; await verschiebenAnwenden(k, p, g.dataset.grip, items); }
});

/* ---------- Leistungsnachweise: zusammenstellen, ankündigen, nachbereiten ---------- */
const lnArt = it => !it ? null : it.typ === 'sa' ? 'sa' : it.typ === 'ka' ? 'ka' : it.ex && it.typ !== 'puffer' ? 'ex' : null;
const LN_ART = {sa: ['Schulaufgabe', 'Klausur'], ka: ['Kurzarbeit'], ex: ['Stegreifaufgabe']};
const LN_N = {sa: 'Schulaufgabe', ka: 'Kurzarbeit', ex: 'Stegreifaufgabe'};
const FB = {gut: 'lief gut', viel: 'zu viel Stoff', wenig: 'zu wenig Stoff', uebung: 'mehr Übung nötig'};
function lnMenu(k, r, it, v) {
  if (!an('ln')) return '';
  const a = lnArt(it); if (!a) return '';
  const ln = a !== 'ex', vorbei = r.d <= heute();
  return `<button data-act="lnBau" data-v="${v}">${it.ln?.ids?.length ? `${LN_N[a]}: Aufgaben (${it.ln.ids.length})` : LN_N[a] + ' zusammenstellen'}<small>Aufgaben aus der Werkstatt, Zeit, BE und AFB im Blick</small></button>${ln ? `<button data-act="ankKopie" data-v="${v}">Ankündigung kopieren<small>Termin und Prüfungsstoff für die Klasse</small></button><button data-act="ichKann" data-v="${v}">„Ich kann …“-Checkliste<small>Selbsteinschätzung für die Schüler</small></button>` : ''}${ln && vorbei ? `<button data-act="ergebnis" data-v="${v}">${it.ergebnis ? 'Ergebnis ändern' : 'Ergebnis eintragen'}<small>Notenspiegel, schwache Themen, Wiederholung</small></button>` : ''}`;
}
function lnKontext(v) {
  const {k, r} = stundeVon(v); if (!r?.it) return null;
  const p = plan(k.id), rows = zuordnen(k, p).rows, i = rows.findIndex(x => x.it?.id === r.it.id), it = rows[i].it, a = lnArt(it);
  const pr = pruef(rows, i) || [], ids = pr.map(g => g.id).filter(Boolean);
  if (a === 'ex' && it.themaId && !ids.includes(it.themaId)) ids.push(it.themaId);
  return {k, p, r: rows[i], it, a, pr, ids, rows, i};
}
const matMin = m => Number(m.minuten) || Number(m.be) || 5;
const afbN = m => { const x = String(m.afb || '').toUpperCase(); return x.includes('III') ? 3 : x.includes('II') ? 2 : x.includes('I') ? 1 : 0; };
let lnSt = null;
function lnBau(v) {
  const c = lnKontext(v); if (!c) return;
  const reg = regelFuer(c.k), ziel = c.it.ln?.ziel || (c.a === 'sa' ? Number(reg.saDauer) || 45 : c.a === 'ka' ? 30 : 20);
  lnSt = {v, ids: new Set(c.it.ln?.ids || []), ziel, q: ''};
  if (!lnSt.ids.size) lnAuto();
  lnDlgRender(true);
}
function lnKand() {
  const c = lnKontext(lnSt.v), th = new Set(c.ids), arten = LN_ART[c.a];
  const rang = m => (arten.includes(m.art) ? 0 : m.art === 'Übung' ? 1 : m.art === 'Arbeitsblatt' ? 3 : 2);
  return {c, list: S.material.filter(m => lnSt.ids.has(m.id) || (m.themaIds || []).some(x => th.has(x))).sort((a, b) => rang(a) - rang(b) || afbN(a) - afbN(b) || a.titel.localeCompare(b.titel, 'de')), rang};
}
function lnAuto() {
  const {list, rang} = lnKand(), ziel = lnSt.ziel, soll = {1: .3, 2: .4, 3: .3};
  const pool = list.filter(m => rang(m) <= 1), sel = new Set(); let sum = 0;
  for (let g = 0; g < 30; g++) {
    const ist = {1: 0, 2: 0, 3: 0}; for (const id of sel) { const m = matById(id); ist[afbN(m) || 2] += matMin(m); }
    const def = [1, 2, 3].sort((a, b) => (ist[a] - soll[a] * ziel) - (ist[b] - soll[b] * ziel));
    let nimm = null;
    for (const f of def) { nimm = pool.find(m => !sel.has(m.id) && (afbN(m) || 2) === f && sum + matMin(m) <= ziel * 1.05); if (nimm) break; }
    if (!nimm) nimm = pool.find(m => !sel.has(m.id) && sum + matMin(m) <= ziel * 1.05);
    if (!nimm) break; sel.add(nimm.id); sum += matMin(nimm);
  }
  lnSt.ids = sel;
}
function lnSumHtml() {
  const sel = [...lnSt.ids].map(matById).filter(Boolean);
  const min = sel.reduce((a, m) => a + matMin(m), 0), be = sel.reduce((a, m) => a + (Number(m.be) || 0), 0), af = {1: 0, 2: 0, 3: 0};
  for (const m of sel) af[afbN(m) || 2] += Number(m.be) || matMin(m);
  const afS = af[1] + af[2] + af[3] || 1, AFC = {1: 'var(--lime)', 2: 'var(--blue)', 3: 'var(--violet)'};
  const geschaetzt = sel.some(m => !Number(m.minuten));
  const sumH = `<div class="lnsum"><div><span>Bearbeitungszeit</span><b class="${min > lnSt.ziel * 1.1 ? 'warnT' : ''}">${geschaetzt ? '~' : ''}${min} / ${lnSt.ziel} min</b><div class="bar"><i style="width:${Math.min(100, min / lnSt.ziel * 100)}%;background:${min > lnSt.ziel * 1.1 ? 'var(--red)' : 'var(--blue)'}"></i></div></div>
    <div><span>Bewertungseinheiten</span><b>${be} BE</b><span>${sel.length} Aufgabe${sel.length === 1 ? '' : 'n'}</span></div>
    <div><span>Anforderungsbereiche</span><b>${[1, 2, 3].map(f => Math.round(af[f] / afS * 100)).join(' · ')} %</b><div class="bar">${[1, 2, 3].map(f => `<i style="width:${af[f] / afS * 100}%;background:${AFC[f]}"></i>`).join('')}</div><div class="afbl"><span><i style="background:${AFC[1]}"></i>I</span><span><i style="background:${AFC[2]}"></i>II</span><span><i style="background:${AFC[3]}"></i>III</span><span>Richtwert 30 · 40 · 30</span></div></div></div>`;
  return sumH;
}
function lnDlgRender(neu) {
  const {c, list} = lnKand(), d = $('dlg'), sel = list.filter(m => lnSt.ids.has(m.id)), sumH = lnSumHtml();
  const listH = list.length ? `<div class="matpick"><div class="ml" style="max-height:340px">${list.map(m => `<label><input type="checkbox" data-lnm="${esc(m.id)}" ${lnSt.ids.has(m.id) ? 'checked' : ''}><span><b style="color:var(--blue)">${esc(artK(m.art))}</b> · ${esc(m.titel)}</span><small>${esc([m.afb ? 'AFB ' + m.afb : '', m.be !== '' ? m.be + ' BE' : '', (Number(m.minuten) ? m.minuten : '~' + matMin(m)) + ' min', m.operator].filter(Boolean).join(' · '))}</small></label>`).join('')}</div></div>`
    : `<p class="hint" style="margin:0">${S.material.length ? 'Zu diesem Prüfungsstoff gibt es in der Werkstatt noch keine Aufgaben.' : 'Noch kein Material übernommen.'} <button type="button" class="btn sm" data-act="thOpen">Material übernehmen</button></p>`;
  const body = `<div class="dlgh"><span class="eyebrow">${esc(LN_N[c.a])} · ${esc(kLabel(c.k))} · ${esc(kurzD(c.r.d))}, ${esc(stdLabel(c.r))}</span><h3>${esc(c.a === 'ex' ? 'Stegreifaufgabe zusammenstellen' : c.it.titel.replace(/ \(.*$/, '') + ' zusammenstellen')}</h3></div>
    <p class="hint" style="margin:0"><b>Prüfungsstoff:</b> ${esc(c.pr.map(g => g.titel).join(' · ') || 'kein Stoff gefunden')}</p>
    <div class="row first" style="gap:10px;align-items:center"><label class="lbl" for="lnZiel" style="margin:0">Bearbeitungszeit (min)</label><input id="lnZiel" type="number" min="5" max="240" value="${lnSt.ziel}" style="width:90px"><button type="button" class="btn sm" data-act="lnAuto" style="margin-left:auto">Automatisch vorschlagen</button></div>
    <div id="lnSum">${sumH}</div>${listH}
    <div class="acts"><button class="btn pri" type="button" data-act="lnSave">Speichern</button><button class="btn" type="button" data-act="lnPdf" data-v="${esc(lnSt.v)}" ${sel.length ? '' : 'disabled'}>PDF mit Erwartungshorizont</button><button class="btn" type="button" data-act="lnKopie" data-v="${esc(lnSt.v)}" ${sel.length ? '' : 'disabled'}>Als Text kopieren</button>${c.a !== 'ex' ? `<button class="btn" type="button" data-act="ankKopie" data-v="${esc(lnSt.v)}">Ankündigung kopieren</button>` : ''}<button class="btn" value="x">Schließen</button></div>`;
  if (neu || !d.open || !$('lnSum')) { d.className = ''; d.innerHTML = `<form method="dialog" class="lnk">${body}</form>`; if (!d.open) d.showModal(); }
  else { const sc = d.querySelector('.ml')?.scrollTop; d.querySelector('form').innerHTML = body; if (sc) d.querySelector('.ml').scrollTop = sc; }
}
document.addEventListener('change', ev => {
  if (!lnSt || !$('dlg').open) return;
  if (ev.target.dataset?.lnm) { ev.target.checked ? lnSt.ids.add(ev.target.dataset.lnm) : lnSt.ids.delete(ev.target.dataset.lnm); $('lnSum').innerHTML = lnSumHtml(); $('dlg').querySelectorAll('[data-act=lnPdf],[data-act=lnKopie]').forEach(x => { x.disabled = !lnSt.ids.size; }); }
  else if (ev.target.id === 'lnZiel') { lnSt.ziel = Math.max(5, Number(ev.target.value) || lnSt.ziel); $('lnSum').innerHTML = lnSumHtml(); }
});
async function lnSpeichern(still) {
  const c = lnKontext(lnSt.v); if (!c) return;
  const ln = {ids: [...lnSt.ids], ziel: lnSt.ziel};
  if (JSON.stringify(c.it.ln || {}) === JSON.stringify(ln)) { if (!still) closeDlg(); return; }
  await planSetzen(c.p, c.p.items.map(x => x.id === c.it.id ? {...x, ln} : x), still ? '' : `${ln.ids.length} Aufgaben gespeichert.`);
  if (!still) closeDlg();
}
const pdfT = t => String(t || '').replace(/[→⇒]/g, '->').replace(/[←]/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=').replace(/[✓✔]/g, 'x').replace(/[^\x00-\xFF€„“”‘’–—•…]/g, '?');
function lnAufgaben(v) { const c = lnKontext(v); return c ? {c, ms: (c.it.ln?.ids || [...(lnSt?.ids || [])]).map(matById).filter(Boolean)} : null; }
function lnText(v) {
  const x = lnAufgaben(v); if (!x) return ''; const {c, ms} = x;
  return `${LN_N[c.a]} ${fachName(c.k.fach)} · ${kLabel(c.k)} · ${langD(c.r.d)}\nBearbeitungszeit: ${c.it.ln?.ziel || lnSt?.ziel || ''} min\n\n` + ms.map((m, i) => `${i + 1}. ${m.text}${m.be !== '' ? ` (${m.be} BE)` : ''}`).join('\n\n') + `\n\nErwartungshorizont\n` + ms.map((m, i) => `${i + 1}. ${m.erwartung || '–'}`).join('\n\n');
}
async function lnPdf(v) {
  const x = lnAufgaben(v); if (!x?.ms.length) return; const {c, ms} = x;
  try {
    await libs.jspdf();
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'}), W = 182; let y = 16;
    const zeile = (t, sz = 10, st = 'normal', ab = 1.5) => { doc.setFont('helvetica', st); doc.setFontSize(sz); for (const l of doc.splitTextToSize(pdfT(t), W)) { if (y > 282) { doc.addPage(); y = 16; } doc.text(l, 14, y); y += sz * 0.42; } y += ab; };
    const kopf = titel => { doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(pdfT(titel), 14, y); y += 7; doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      doc.text(pdfT(`${fachName(c.k.fach)} · Klasse ${c.k.name} · ${langD(c.r.d)} · Bearbeitungszeit ${c.it.ln?.ziel || ''} min · ${ms.reduce((a, m) => a + (Number(m.be) || 0), 0)} BE`), 14, y); y += 6;
      doc.setDrawColor(200); doc.line(14, y, 196, y); y += 7; };
    const be = ms.reduce((a, m) => a + (Number(m.be) || 0), 0), tit = `${c.it.titel.replace(/ \(.*$/, '').replace(/^Stegreif.*$/, '') || LN_N[c.a]}`;
    kopf(c.a === 'ex' ? 'Stegreifaufgabe' : tit);
    doc.setFontSize(10); doc.text('Name: ______________________________', 14, y); doc.text(`Punkte: ______ / ${be}     Note: ______`, 120, y); y += 10;
    ms.forEach((m, i) => { zeile(`Aufgabe ${i + 1}${m.be !== '' ? `  (${m.be} BE)` : ''}`, 11, 'bold', 1); zeile(m.text, 10, 'normal', 6); });
    doc.addPage(); y = 16; kopf('Erwartungshorizont');
    ms.forEach((m, i) => { zeile(`Aufgabe ${i + 1}${m.be !== '' ? `  (${m.be} BE)` : ''}${m.afb ? ' · AFB ' + m.afb : ''}`, 11, 'bold', 1); zeile(m.erwartung || 'Kein Erwartungshorizont in der Werkstatt hinterlegt.', 10, 'normal', 6); });
    await speichern(`${LN_N[c.a]}_${c.k.name}_${c.r.d}.pdf`.replace(/[^\wäöüÄÖÜß.-]+/g, '_'), doc.output('blob'), lnText(v));
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || 'Fehler')); }
}
function ankText(k, r) {
  const rows = zuordnen(k, plan(k.id)).rows, i = rows.findIndex(x => x.it?.id === r.it.id), pr = pruef(rows, i) || [], it = rows[i].it, z = zeiten();
  const WTL = {Mo: 'Montag', Di: 'Dienstag', Mi: 'Mittwoch', Do: 'Donnerstag', Fr: 'Freitag'}, dauer = it.ln?.ziel || (it.typ === 'sa' ? Number(regelFuer(k).saDauer) || 45 : 30);
  return `Ankündigung ${TYPEN[it.typ].n} in ${fachName(k.fach)} (${kLabel(k)})\n\nTermin: ${WTL[WT[wd(r.d)]] || WT[wd(r.d)]}, ${langD(r.d)}, ${stdLabel(r)}${z.beginn[r.std - 1] ? ' (ab ' + z.beginn[r.std - 1] + ' Uhr)' : ''}\nBearbeitungszeit: ${dauer} Minuten\n\nPrüfungsstoff:\n` + pr.map(g => { const inh = (thema(g.id)?.inhalte || g.inhalte).map(x => x.split(':')[0].trim()).filter(x => x && !/^fachbegriffe/i.test(x)); return `- ${g.titel}${inh.length ? ': ' + [...new Set(inh)].join(', ') : ''}`; }).join('\n') + `\n\nZur Vorbereitung eignen sich eure Hefteinträge, Arbeitsblätter und die Übungsaufgaben aus dem Unterricht.`;
}
/* Ergebnis eintragen */
function ergebnisDlg(v) {
  const c = lnKontext(v); if (!c) return; const e = c.it.ergebnis || {};
  const f = [1, 2, 3, 4, 5, 6].map(n => ({k: 'n' + n, l: `Anzahl Note ${n}`, t: 'num'}));
  openForm(`Ergebnis · ${c.it.titel.replace(/ \(.*$/, '')} · ${kLabel(c.k)}`, [...f, {k: 'schnitt', l: 'Notenschnitt (leer = aus dem Notenspiegel)'},
    {k: 'schwach', l: 'Wo gab es Schwierigkeiten?', t: 'multi', o: c.pr.map(g => [g.id || g.titel, g.titel])}, {k: 'notiz', l: 'Notiz (z. B. Aufgabe 3 kaum gelöst)', t: 'area'},
    ...(c.it.wdhId ? [] : [{k: 'wdh', l: 'Wiederholungsstunde zu den schwachen Themen einplanen', t: 'check', full: true}])],
    {...Object.fromEntries((e.spiegel || []).map((n, i) => ['n' + (i + 1), n || ''])), schnitt: e.schnitt || '', schwach: e.schwach || [], notiz: e.notiz || '', wdh: false}, async val => {
      const sp = [1, 2, 3, 4, 5, 6].map(n => Math.max(0, Number(val['n' + n]) || 0)), anz = sp.reduce((a, b) => a + b, 0);
      const schnitt = val.schnitt.trim() || (anz ? (sp.reduce((a, b, i) => a + b * (i + 1), 0) / anz).toFixed(2).replace('.', ',') : '');
      const erg = {spiegel: sp, schnitt, schwach: val.schwach, notiz: val.notiz.trim()};
      let items = c.p.items.map(x => x.id === c.it.id ? {...x, ergebnis: erg} : x);
      if (val.wdh) { const tt = c.pr.filter(g => val.schwach.includes(g.id || g.titel)), wid = newId('i'), idx = items.findIndex(x => x.id === c.it.id);
        items.splice(idx + 1, 0, {id: wid, typ: 'uebung', themaId: tt[0]?.id || '', titel: 'Wiederholung: ' + (tt.map(g => g.titel).join(', ') || 'Fehlerschwerpunkte der ' + TYPEN[c.it.typ].n), inhalte: tt.flatMap(g => g.inhalte).slice(0, 6), ziele: [], notiz: erg.notiz});
        items = items.map(x => x.id === c.it.id ? {...x, wdhId: wid} : x); }
      await planSetzen(c.p, items, val.wdh ? 'Ergebnis gespeichert, Wiederholungsstunde eingeplant.' : 'Ergebnis gespeichert.');
    });
}
function ergHtml(it) {
  const e = it?.ergebnis; if (!e) return '';
  const mx = Math.max(1, ...e.spiegel), sw = (e.schwach || []).map(id => thema(id)?.titel || id);
  return `<div class="erg"><b>Ergebnis:</b> Ø ${esc(e.schnitt || '–')}<span class="spg" title="Notenspiegel ${e.spiegel.join(' / ')}">${e.spiegel.map(n => `<i style="height:${Math.max(2, n / mx * 22)}px"></i>`).join('')}</span>${sw.length ? ` · schwach: ${esc(sw.join(', '))}` : ''}${e.notiz ? ` · ${esc(e.notiz)}` : ''}</div>`;
}
function lnEntwHtml(k, p, Z) {
  const l = Z.rows.filter(r => r.it?.ergebnis?.schnitt); if (!l.length) return '';
  const n = x => Number(String(x).replace(',', '.')) || 0;
  return `<div class="panel" style="margin-bottom:16px"><h3 style="margin:0 0 8px">Leistungsentwicklung</h3><table class="t"><tbody>${l.map((r, i) => { const s = n(r.it.ergebnis.schnitt), vor = i ? n(l[i - 1].it.ergebnis.schnitt) : 0, d = vor ? s - vor : 0;
    return `<tr><td class="nw">${esc(kurzD(r.d))}</td><td>${esc(r.it.titel.replace(/ \(.*$/, ''))}${(r.it.ergebnis.schwach || []).length ? `<br><span class="hint">schwach: ${esc(r.it.ergebnis.schwach.map(id => thema(id)?.titel || id).join(', '))}</span>` : ''}</td><td class="n"><b>Ø ${esc(r.it.ergebnis.schnitt)}</b>${d ? ` <span class="tag ${d < 0 ? 'lime' : 'red'}">${d < 0 ? '▲ besser' : '▼ schwächer'} ${Math.abs(d).toFixed(1).replace('.', ',')}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}
/* Rückmeldung nach der Stunde */
function fbHtml(it, v) { if (!an('fb')) return ''; return `<div class="fb">Wie lief's?${Object.entries(FB).map(([a, t]) => `<button data-act="fb" data-a="${a}" data-v="${v}" aria-pressed="${it.fb === a}">${esc(t)}</button>`).join('')}<button data-act="fb" data-a="notiz" data-v="${v}" aria-pressed="${!!it.fbNotiz}">${it.fbNotiz ? 'Notiz ✓' : '+ Notiz'}</button></div>`; }
function vjHtml(it) { const vj = it?.vorjahr; if (!vj || (!vj.fb && !vj.notiz)) return ''; return `<div class="vj"><b>Letztes Jahr${vj.sj ? ' (' + esc(sjLabel(vj.sj)) + ')' : ''}:</b> ${esc([FB[vj.fb], vj.notiz].filter(Boolean).join(' · '))}</div>`; }
/* Korrekturlast */
function lnAlle() {
  const out = [];
  for (const k of klassenSj(ui.sj)) { const p = plan(k.id); if (!p) continue; for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka')) out.push({k, d: r.d, typ: r.it.typ, id: r.it.id}); }
  return out;
}
function lnWochen(ohneId) { const w = {}; for (const l of lnAlle()) if (l.id !== ohneId) (w[montag(l.d)] ||= []).push(`${kLabel(l.k)} ${l.typ === 'sa' ? 'SA' : 'KA'}`); return w; }
function korrLastHtml() {
  const L = lnAlle(), mo0 = montag(heute()), out = [];
  for (let i = 0; i < 10; i++) { const mo = add(mo0, i * 7), fr = add(mo, 4);
    const offen = L.filter(l => l.d <= fr && add(l.d, 14) >= mo), last = offen.reduce((a, l) => a + (l.typ === 'sa' ? 2 : 1), 0);
    out.push({mo, last, offen}); }
  const mx = Math.max(4, ...out.map(x => x.last));
  if (!L.length) return '<p class="hint" style="margin:0">Noch keine Schulaufgaben oder Kurzarbeiten geplant.</p>';
  return out.map(x => `<div class="kr ${x.last >= 5 ? 'hoch' : x.last >= 3 ? 'mittel' : ''}" title="${esc(x.offen.map(l => kLabel(l.k) + ' ' + (l.typ === 'sa' ? 'Schulaufgabe' : 'Kurzarbeit') + ' vom ' + kurzD(l.d)).join(', ') || 'keine Korrekturen')}"><span>KW ${kw(x.mo)}</span><div class="bb"><i style="width:${x.last / mx * 100}%"></i></div><b>${x.offen.length || ''}</b>${x.offen.length ? `<small>${esc(x.offen.map(l => kLabel(l.k) + ' ' + (l.typ === 'sa' ? 'SA' : 'KA')).join(', '))}</small>` : ''}</div>`).join('') + '<p class="hint" style="margin:4px 0 0">Schulaufgaben zählen doppelt. Orange ab 3, rot ab 5 Punkten.</p>';
}
/* ---------- Vertretung bei eigener Abwesenheit ---------- */
function vertretungStunden(tmId) {
  const out = [], hd = heute();
  for (const k of klassenSj(ui.sj)) { const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id), rows = p ? zuordnen(k, p).rows : [];
    for (const s of stunden(k, sj, T).filter(s => s.tmId === tmId)) { const vor = rows.filter(r => r.it && r.d < s.d && r.it.typ !== 'puffer' && r.it.ist !== 'weg').pop(); out.push({k, s, vor: vor?.it || null, key: k.id + '|' + key(s)}); } }
  return out.sort((a, b) => key(a.s).localeCompare(key(b.s)));
}
function vertretungDlg(tmId) {
  const tm = S.termine.find(t => t.id === tmId); if (!tm) return;
  const L = vertretungStunden(tmId), vt = tm.vertretung || {}, z = Number(zeiten().dauer) || 45;
  if (!L.length) { toast('In diesem Zeitraum fällt bei dir kein Unterricht aus.'); return; }
  const fields = [], val = {};
  L.forEach((x, i) => { const th = x.vor?.themaId ? [x.vor.themaId] : [], alt = vt[x.key];
    let mat = alt?.material; if (!mat) { let sum = 0; mat = S.material.filter(m => (m.themaIds || []).some(t => th.includes(t)) && ['Übung', 'Arbeitsblatt'].includes(m.art)).filter(m => (sum += matMin(m)) <= z * (x.s.len || 1)).map(m => m.id); }
    fields.push({k: 'h' + i, l: `${kLabel(x.k)} · ${kurzD(x.s.d)}, ${stdLabel(x.s)} · Stand: ${x.vor ? x.vor.titel : 'noch kein Unterricht'}`, t: 'area'}, {k: 'm' + i, l: 'Aufgaben für diese Stunde', t: 'mat', th});
    val['h' + i] = alt?.hinweis ?? `Bitte bearbeitet die Aufgaben in Einzel- oder Partnerarbeit im Heft. Wir besprechen die Ergebnisse in der nächsten Stunde.${x.vor ? '\nThema zuletzt: ' + x.vor.titel : ''}`; val['m' + i] = mat; });
  openForm(`Vertretung · ${tm.titel} (${kurzD(tm.von)}${tm.bis && tm.bis !== tm.von ? ' – ' + kurzD(tm.bis) : ''})`, fields, val, async v => {
    const vtN = {}; L.forEach((x, i) => { vtN[x.key] = {hinweis: v['h' + i].trim(), material: v['m' + i]}; });
    await put('termine', {...tm, vertretung: vtN}); toast('Vertretung gespeichert. PDF wird erstellt …'); setTimeout(() => vertretungPdf(tmId), 50);
  }, null, [], 'Speichern und PDF erstellen');
}
async function vertretungPdf(tmId) {
  const tm = S.termine.find(t => t.id === tmId); if (!tm?.vertretung) return;
  const L = vertretungStunden(tmId), z = zeiten();
  try {
    await libs.jspdf();
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'}), W = 182; let y = 16, txt = '';
    const zeile = (t, sz = 10, st = 'normal', ab = 1.5) => { doc.setFont('helvetica', st); doc.setFontSize(sz); for (const l of doc.splitTextToSize(pdfT(t), W)) { if (y > 282) { doc.addPage(); y = 16; } doc.text(l, 14, y); y += sz * 0.42; } y += ab; };
    L.forEach((x, i) => { const vt = tm.vertretung[x.key] || {}, ms = (vt.material || []).map(matById).filter(Boolean);
      if (i) doc.addPage(); y = 16;
      zeile(`Vertretung ${fachName(x.k.fach)} · Klasse ${x.k.name}`, 15, 'bold', 1);
      zeile(`${langD(x.s.d)} · ${stdLabel(x.s)}${z.beginn[x.s.std - 1] ? ' · ab ' + z.beginn[x.s.std - 1] + ' Uhr' : ''}`, 10, 'normal', 4);
      if (x.vor) zeile(`Stand des Unterrichts: ${x.vor.titel}`, 10, 'italic', 3);
      zeile('Arbeitsauftrag', 11, 'bold', 1); zeile(vt.hinweis || '', 10, 'normal', 5);
      ms.forEach((m, j) => { zeile(`Aufgabe ${j + 1}${Number(m.minuten) ? '  (ca. ' + m.minuten + ' min)' : ''}`, 11, 'bold', 1); zeile(m.text, 10, 'normal', 5); });
      if (!ms.length) zeile('Keine Aufgaben aus der Werkstatt ausgewählt.', 10, 'italic', 3);
      txt += `${kLabel(x.k)} · ${langD(x.s.d)}, ${stdLabel(x.s)}\n${vt.hinweis || ''}\n${ms.map((m, j) => `${j + 1}. ${m.text}`).join('\n')}\n\n`; });
    await speichern(`Vertretung_${tm.von}.pdf`, doc.output('blob'), txt);
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || 'Fehler')); }
}

/* Vertretungsblatt für eine einzelne Stunde: Ziel, Arbeitsauftrag, Material und Aufgaben auf einer Seite */
function vtStundeDlg(v) {
  const {k, r} = stundeVon(v), p = k && plan(k.id); if (!r?.it || !p) return;
  const it = r.it, rows = zuordnen(k, p).rows, i = rows.indexOf(r), vor = rows.slice(0, i).filter(x => x.it && x.it.typ !== 'puffer' && x.it.ist !== 'weg').pop()?.it || null;
  const alt = it.vertretung || {}, th = it.themaId ? [it.themaId] : themenVon(k, p, it);
  const auftrag = alt.hinweis ?? [(it.inhalte || []).length ? 'Inhalte: ' + it.inhalte.join('; ') : '', 'Bitte bearbeitet die Aufgaben in Einzel- oder Partnerarbeit im Heft. Wir besprechen die Ergebnisse in der nächsten Stunde.'].filter(Boolean).join('\n');
  openForm(`Vertretungsblatt · ${kLabel(k)} · ${kurzD(r.d)}, ${stdLabel(r)}`, [
    {k: 'ziel', l: 'Ziel der Stunde (eins pro Zeile)', t: 'area'},
    {k: 'hinweis', l: 'Arbeitsauftrag', t: 'area'},
    {k: 'info', l: 'Hinweise für die Vertretung (optional, z. B. Raum, Sitzplan, Material im Fach)', t: 'area'},
    ...(an('material') ? [{k: 'material', l: 'Aufgaben aus der Werkstatt', t: 'mat', th}] : [])
  ], {ziel: alt.ziel ?? (it.ziele || []).join('\n'), hinweis: auftrag, info: alt.info || '', material: alt.material || it.material || []}, async val => {
    const vt = {ziel: val.ziel.trim(), hinweis: val.hinweis.trim(), info: val.info.trim(), material: val.material || []};
    const cur = plan(k.id); await put('plaene', {...cur, items: cur.items.map(x => x.id === it.id ? {...x, vertretung: vt} : x)});
    setTimeout(() => vtStundePdf(k, r, it, vt, vor), 50);
  }, null, [], 'Speichern und PDF erstellen');
}
async function vtStundePdf(k, r, it, vt, vor) {
  const z = zeiten();
  try {
    await libs.jspdf();
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'}), W = 182; let y = 16;
    const zeile = (t, sz = 10, st = 'normal', ab = 1.5) => { doc.setFont('helvetica', st); doc.setFontSize(sz); for (const l of doc.splitTextToSize(pdfT(t), W)) { if (y > 282) { doc.addPage(); y = 16; } doc.text(l, 14, y); y += sz * 0.42; } y += ab; };
    const ms = (vt.material || []).map(matById).filter(Boolean);
    zeile(`Vertretung ${fachName(k.fach)} · Klasse ${k.name}`, 15, 'bold', 1);
    zeile(`${langD(r.d)} · ${stdLabel(r)}${z.beginn[r.std - 1] ? ' · ab ' + z.beginn[r.std - 1] + ' Uhr' : ''}`, 10, 'normal', 4);
    if (vor) zeile(`Stand des Unterrichts: ${vor.titel}`, 10, 'italic', 3);
    zeile('Thema', 11, 'bold', 1); zeile(it.titel, 10, 'normal', 4);
    const ziele = vt.ziel ? vt.ziel.split('\n').filter(Boolean) : [];
    if (ziele.length) { zeile('Ziel der Stunde', 11, 'bold', 1); ziele.forEach(x => zeile('• ' + x, 10, 'normal', 0.5)); y += 3; }
    zeile('Arbeitsauftrag', 11, 'bold', 1); zeile(vt.hinweis || '', 10, 'normal', 4);
    if (vt.info) { zeile('Hinweise für die Vertretung', 11, 'bold', 1); zeile(vt.info, 10, 'normal', 4); }
    if (ms.length) { zeile('Material', 11, 'bold', 1); zeile(ms.map(m => `${m.art || 'Aufgabe'}: ${m.titel}`).join('\n'), 10, 'normal', 4); }
    ms.forEach((m, j) => { zeile(`Aufgabe ${j + 1}${Number(m.minuten) ? '  (ca. ' + m.minuten + ' min)' : ''}`, 11, 'bold', 1); zeile(m.text, 10, 'normal', 5); });
    if (it.ha) { zeile('Hausaufgabe', 11, 'bold', 1); zeile(it.ha, 10, 'normal', 4); }
    zeile('Rückmeldung der Vertretung (Anwesenheit, Besonderheiten)', 11, 'bold', 3);
    for (let j = 0; j < 4; j++) { if (y > 282) { doc.addPage(); y = 16; } doc.setDrawColor(200); doc.line(14, y, 196, y); y += 8; }
    const txt = `Vertretung ${kLabel(k)} · ${langD(r.d)}, ${stdLabel(r)}\nThema: ${it.titel}\n${ziele.map(x => '· ' + x).join('\n')}\n${vt.hinweis}\n${ms.map((m, j) => `${j + 1}. ${m.text}`).join('\n')}`;
    await speichern(`Vertretung_${k.name}_${r.d}.pdf`.replace(/[^\wäöüÄÖÜß.-]+/g, '_'), doc.output('blob'), txt);
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || 'Fehler')); }
}

/* ---------- „Ich kann …“-Checkliste ---------- */
const PARTIKEL = ['an', 'ab', 'auf', 'aus', 'bei', 'dar', 'ein', 'fest', 'her', 'hin', 'mit', 'nach', 'vor', 'weg', 'zu', 'zusammen', 'zurück', 'um', 'gegenüber', 'heraus', 'hervor', 'gegen', 'durch', 'wieder'];
function ichKann(z) {
  let t = String(z || '').trim().replace(/^(die )?schülerinnen und schüler\s+/i, '').replace(/[.;]+$/, ''); if (!t) return '';
  const w = t.split(/\s+/);
  if (!/^[a-zäöü]/.test(w[0]) || w.length < 2) return `Ich kann: ${t}.`;
  let verb = w.shift(); const last = w[w.length - 1].toLowerCase();
  if (w.length > 1 && PARTIKEL.includes(last)) verb = w.pop().toLowerCase() + verb;
  return `Ich kann ${w.join(' ')} ${verb}.`;
}
function ichKannListe(v) {
  const c = lnKontext(v); if (!c) return null;
  const von = c.pr.von ?? 0, grp = new Map();
  for (const r of c.rows.slice(von, c.i)) { const x = r.it; if (!x || (x.typ !== 'stoff' && x.typ !== 'uebung')) continue;
    const t = thema(x.themaId)?.titel || 'Weitere Inhalte', l = grp.get(t) || [];
    const neu = (x.ziele || []).length ? x.ziele.map(ichKann) : (x.typ === 'stoff' ? (x.inhalte || []).filter(y => !/^fachbegriffe/i.test(y)).map(y => `Ich kann „${y.split(':')[0].trim()}“ erklären.`) : []);
    for (const n of neu) if (n && !l.includes(n)) l.push(n); grp.set(t, l); }
  return {c, grp: [...grp.entries()].filter(([, l]) => l.length)};
}
function ichKannDlg(v) {
  const x = ichKannListe(v); if (!x) return; const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Selbsteinschätzung · ${esc(kLabel(x.c.k))} · ${esc(x.c.it.titel.replace(/ \(.*$/, ''))} am ${esc(kurzD(x.c.r.d))}</span><h3>„Ich kann …“-Checkliste</h3></div>
    ${x.grp.length ? `<div class="ichk">${x.grp.map(([t, l]) => `<h5>${esc(t)}</h5><ul>${l.map(z => `<li>${esc(z)}</li>`).join('')}</ul>`).join('')}</div><p class="hint" style="margin:0">Aus den Lernzielen der Stunden bis zum Leistungsnachweis. Fehlen Lernziele, ergänzt „Mit KI formulieren“ in der Planung sie.</p>` : '<p class="hint" style="margin:0">Für den Prüfungsstoff sind noch keine Lernziele oder Inhalte hinterlegt.</p>'}
    <div class="acts"><button class="btn pri" type="button" data-act="ichKannPdf" data-v="${esc(v)}" ${x.grp.length ? '' : 'disabled'}>PDF zum Austeilen</button><button class="btn" type="button" data-act="ichKannTxt" data-v="${esc(v)}" ${x.grp.length ? '' : 'disabled'}>Als Text kopieren (mebis)</button><button class="btn" value="x">Schließen</button></div></form>`;
  if (!d.open) d.showModal();
}
function ichKannText(v) {
  const x = ichKannListe(v); if (!x) return '';
  return `Checkliste zur ${x.c.it.titel.replace(/ \(.*$/, '')} am ${langD(x.c.r.d)} (${fachName(x.c.k.fach)}, ${kLabel(x.c.k)})\nKreuze ehrlich an: sicher / teilweise / noch unsicher.\n\n` + x.grp.map(([t, l]) => `${t}\n` + l.map(z => `☐ ${z}`).join('\n')).join('\n\n');
}
async function ichKannPdf(v) {
  const x = ichKannListe(v); if (!x?.grp.length) return;
  try {
    await libs.jspdf();
    await libs.autotable();
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'});
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(pdfT(`Was kann ich schon? - ${x.c.it.titel.replace(/ \(.*$/, '')}`), 14, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.text(pdfT(`${fachName(x.c.k.fach)} · Klasse ${x.c.k.name} · Termin: ${langD(x.c.r.d)}     Name: ______________________`), 14, 22);
    const body = [], typ = [];
    for (const [t, l] of x.grp) { body.push([{content: pdfT(t), colSpan: 4}]); typ.push('h'); for (const z of l) { body.push([pdfT(z), '', '', '']); typ.push('z'); } }
    doc.autoTable({startY: 27, head: [['Ich kann …', 'sicher', 'teilweise', 'noch unsicher']], body, theme: 'grid', styles: {fontSize: 9.5, cellPadding: 2, lineColor: [220, 224, 235], valign: 'middle'}, headStyles: {fillColor: [61, 90, 254], textColor: 255},
      columnStyles: {1: {cellWidth: 18, halign: 'center'}, 2: {cellWidth: 20, halign: 'center'}, 3: {cellWidth: 26, halign: 'center'}},
      didParseCell: c => { if (c.section === 'body' && typ[c.row.index] === 'h') { c.cell.styles.fillColor = [238, 241, 250]; c.cell.styles.fontStyle = 'bold'; } },
      didDrawCell: c => { if (c.section === 'body' && typ[c.row.index] === 'z' && c.column.index > 0) { const s = 4; doc.setDrawColor(90); doc.rect(c.cell.x + c.cell.width / 2 - s / 2, c.cell.y + c.cell.height / 2 - s / 2, s, s); } }});
    const y = Math.min(doc.lastAutoTable.finalY + 10, 280); doc.setFontSize(9); doc.setTextColor(90);
    doc.text(pdfT('Tipp: Bei „teilweise“ und „noch unsicher“ Hefteintrag und Übungsaufgaben dazu wiederholen.'), 14, y);
    await speichern(`Checkliste_${x.c.k.name}_${x.c.r.d}.pdf`.replace(/[^\wäöüÄÖÜß.-]+/g, '_'), doc.output('blob'), ichKannText(v));
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || 'Fehler')); }
}
/* ---------- Wiederholung zum Einstieg (Spiralprinzip) ---------- */
function spiralQuellen(rows, i, d) {
  const out = [], seen = new Set();
  for (const [tage, l] of [[7, 'vor 1 Woche'], [21, 'vor 3 Wochen'], [42, 'vor 6 Wochen']]) {
    const grenze = add(d, -tage + 2); let j = -1;
    for (let x = i - 1; x >= 0; x--) { const it = rows[x].it; if (rows[x].d <= grenze && it && it.typ === 'stoff' && it.ist !== 'weg' && !seen.has(it.themaId + '|' + it.titel)) { j = x; break; } }
    if (j < 0) continue; const it = rows[j].it; seen.add(it.themaId + '|' + it.titel);
    if (out.some(o => o.it.id === it.id)) continue;
    out.push({l, it, d: rows[j].d});
  }
  return out;
}
function spiralHtml(k, rows, i, it, v) {
  if (!an('spiral')) return '';
  const q = spiralQuellen(rows, i, rows[i].d); if (!q.length) return '';
  const fr = it.einstieg?.length ? `<ul>${it.einstieg.map(f => `<li>${esc(f.frage)}${f.antwort ? `<div class="a">${esc(f.antwort)}</div>` : ''}</li>`).join('')}</ul>` : `<ul>${q.map(x => `<li><b>${esc(x.l)}:</b> ${esc(x.it.titel)}${(x.it.ziele || [])[0] ? ` <span class="a">· ${esc(ichKann(x.it.ziele[0]).replace(/^Ich kann /, '').replace(/\.$/, ''))}</span>` : ''}</li>`).join('')}</ul>`;
  return `<div class="spir"><h4>Wiederholung zum Einstieg · 5 min</h4>${fr}${ki ? `<button class="btn" data-act="spiral" data-v="${v}">${it.einstieg?.length ? 'Neue Fragen' : 'Fragen mit KI formulieren'}</button>` : ''}</div>`;
}
async function spiralKi(v, btn) {
  if (!ki) return; const {k, r} = stundeVon(v); if (!r?.it) return;
  const p = plan(k.id), rows = zuordnen(k, p).rows, i = rows.findIndex(x => x.it?.id === r.it.id), q = spiralQuellen(rows, i, r.d); if (!q.length) return;
  if (btn) { btn.disabled = true; btn.textContent = 'KI formuliert …'; }
  const prompt = `Du bist Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium, Jahrgangsstufe ${k.jgst}. Formuliere für einen 5-minütigen Wiederholungseinstieg (Spiralprinzip) genau ${q.length} kurze, eindeutig beantwortbare Fragen, je eine zu diesen früheren Stunden:
${q.map((x, n) => `${n + 1}. ${x.l}: ${x.it.titel}${(x.it.ziele || []).length ? ' – Lernziele: ' + x.it.ziele.join('; ') : (x.it.inhalte || []).length ? ' – Inhalte: ' + x.it.inhalte.join('; ') : ''}`).join('\n')}
Die Fragen sollen in 1 Minute im Kopf oder mit Stichworten lösbar sein. Antworte nur mit JSON: [{"frage":"…","antwort":"knappe Musterantwort"}]`;
  try {
    const res = await ki.json(prompt, {modelTier: 'quick'}), arr = (Array.isArray(res) ? res : res?.fragen || []).filter(x => x?.frage).slice(0, 4).map(x => ({frage: String(x.frage).slice(0, 240), antwort: String(x.antwort || '').slice(0, 240)}));
    if (!arr.length) throw new Error('leer');
    const cur = plan(k.id); await planSetzen(cur, cur.items.map(x => x.id === r.it.id ? {...x, einstieg: arr} : x), 'Wiederholungsfragen gespeichert.');
  } catch (e) { toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : 'Die Fragen konnten nicht erstellt werden.'); if (btn) { btn.disabled = false; btn.textContent = 'Fragen mit KI formulieren'; } }
}
/* ---------- Stoffverteilungsplan (PDF) ---------- */
async function svpPdf(ks) {
  if (!ks.length) { toast('Noch keine Sequenz vorhanden.'); return; }
  try {
    toast('Stoffverteilungsplan wird erstellt …');
    await libs.jspdf();
    await libs.autotable();
    const doc = new window.jspdf.jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4'});
    ks.forEach((k, n) => {
      if (n) doc.addPage();
      const p = plan(k.id), cfg = cfgFuer(k), rows = zuordnen(k, p).rows, sj = sjInfo(k.sj), wst = (k.slots || []).length;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(pdfT(`Stoffverteilungsplan ${fachName(k.fach)} · Klasse ${k.name}`), 14, 15);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(80);
      doc.text(pdfT(`Schuljahr ${sjLabel(k.sj)} · Jahrgangsstufe ${k.jgst}${k.kurs ? ' (' + kursName(k.kurs) + ')' : ''} · ${wst} Wochenstunden${k.wechsel ? ' (2. HJ: ' + (k.slots2 || []).length + ')' : ''} · Grundlage: LehrplanPLUS Gymnasium Bayern · Lehrkraft: ____________________`), 14, 21); doc.setTextColor(0);
      const ths = [], pos = new Map();
      rows.forEach((r, j) => { const t = r.it?.typ === 'stoff' || r.it?.typ === 'uebung' ? r.it.themaId : null; if (!t || !thema(t)) return; if (!pos.has(t)) { pos.set(t, ths.length); ths.push({id: t, von: r.d, bis: r.d, std: 0}); } const e = ths[pos.get(t)]; e.bis = r.d; e.std += r.len || 1; });
      const lnL = rows.filter(r => r.it && (r.it.typ === 'sa' || r.it.typ === 'ka'));
      const lnTh = new Map(); for (const r of lnL) { const ids = (pruef(rows, rows.indexOf(r)) || []).map(g => g.id), kand = ths.filter(e => ids.includes(e.id) && e.von <= r.d).sort((x, y) => y.bis.localeCompare(x.bis)); const ziel = kand[0] || [...ths].filter(e => e.von <= r.d).pop(); if (ziel) (lnTh.get(ziel.id) || lnTh.set(ziel.id, []).get(ziel.id)).push(r); }
      const body = ths.map(e => { const t = thema(e.id), soll = Number(cfg.themen.find(x => x.id === e.id)?.std) || '', ln = lnTh.get(e.id) || [];
        return [pdfT(t.lernbereich.replace(/\s*\(ca\..*\)$/, '')), pdfT(t.titel) + ((t.inhalte || []).length ? '\n' + pdfT(t.inhalte.map(x => x.split(':')[0].trim()).filter(x => !/^fachbegriffe/i.test(x)).join(', ')) : ''), `${soll}`, `${e.std}`, `${kurzD(e.von)} –\n${kurzD(e.bis)}\n(KW ${kw(e.von)}–${kw(e.bis)})`, pdfT(ln.map(r => `${TYPEN[r.it.typ].n} ${kurzD(r.d)}`).join('\n'))]; });
      doc.autoTable({startY: 26, head: [['Lernbereich', 'Thema und Inhalte', 'Std. LP', 'Std. geplant', 'Zeitraum', 'Leistungsnachweise']], body, theme: 'grid', styles: {fontSize: 8, cellPadding: 1.6, lineColor: [220, 224, 235], valign: 'top'}, headStyles: {fillColor: [61, 90, 254], textColor: 255},
        columnStyles: {0: {cellWidth: 52}, 2: {cellWidth: 16, halign: 'center'}, 3: {cellWidth: 18, halign: 'center'}, 4: {cellWidth: 32}, 5: {cellWidth: 40}}});
      let y = doc.lastAutoTable.finalY + 7; if (y > 185) { doc.addPage(); y = 16; }
      const puf = sumL(rows.filter(r => r.it?.typ === 'puffer')), frei = sumL(rows.filter(r => !r.it));
      doc.setFontSize(8.5); doc.setTextColor(80);
      doc.text(pdfT(`Leistungsnachweise: ${lnL.map(r => `${TYPEN[r.it.typ].n} ${kurzD(r.d)}`).join(' · ') || 'keine'} · Puffer: ${puf} Std.${frei ? ' · nicht verplant: ' + frei + ' Std.' : ''} · Stand ${langD(heute())}`), 14, y, {maxWidth: 268}); doc.setTextColor(0);
    });
    await speichern(ks.length === 1 ? dateiName(ks[0], 'pdf').replace('Sequenz_', 'Stoffverteilungsplan_') : `Stoffverteilungsplaene_${ui.sj}.pdf`, doc.output('blob'), null);
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || 'Fehler')); }
}
/* ---------- Stundenplan per Foto (KI) ---------- */
async function bildKlein(file) {
  const url = URL.createObjectURL(file); try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const f = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
document.addEventListener('change', async ev => {
  const inp = ev.target.closest?.('[data-foto]'); if (!inp || !inp.files?.[0]) return;
  const form = inp.closest('form'), info = form.querySelector('[data-fotoinfo]'), name = form.elements.name?.value.trim(), fach = form.elements.fach?.value;
  if (!name) { info.textContent = 'Bitte zuerst oben den Namen der Klasse eintragen, z. B. 9a.'; inp.value = ''; return; }
  info.textContent = 'Die KI liest den Stundenplan …';
  try {
    if (ki.limits && !(await ki.limits())?.images) throw {code: 'noimg'};
    const blob = await bildKlein(inp.files[0]);
    const res = await ki.json(`Das Bild zeigt den Stundenplan einer Lehrkraft an einem Gymnasium (Tage Montag bis Freitag, Stunden 1 bis 11). Finde alle Unterrichtsstunden der Klasse oder des Kurses „${name}“ im Fach ${fachName(fach)} (Kürzel ${fach}). Achte auf Schreibweisen wie ${name}, ${name.toUpperCase()} oder Kombinationen mit dem Fachkürzel. Doppelstunden zählen als zwei Stunden.
Antworte nur mit JSON: {"stunden":[{"tag":1,"std":3}],"hinweis":"kurz, falls etwas unsicher ist"} mit tag 1=Montag … 5=Freitag.`, {images: [blob], modelTier: 'default'});
    const st = (res?.stunden || []).map(x => ({tag: Number(x.tag), std: Number(x.std)})).filter(x => x.tag >= 1 && x.tag <= 5 && x.std >= 1 && x.std <= STD);
    if (!st.length) { info.textContent = 'Keine Stunden für „' + name + '“ erkannt.' + (res?.hinweis ? ' ' + res.hinweis : ' Bitte von Hand ankreuzen.'); return; }
    form.querySelectorAll(`input[name="${inp.dataset.foto}"][data-plan]`).forEach(c => { const [t, s2] = c.value.split('-').map(Number); c.checked = st.some(x => x.tag === t && x.std === s2); });
    form.dispatchEvent(new Event('change'));
    info.textContent = `${st.length} Stunden erkannt und angekreuzt. Bitte kurz prüfen.${res?.hinweis ? ' Hinweis: ' + res.hinweis : ''}`;
  } catch (e) { info.textContent = e?.code === 'noimg' ? 'Bilder kann die KI in dieser Ansicht nicht lesen.' : e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : 'Das Bild konnte nicht gelesen werden. Bitte von Hand ankreuzen.'; }
  finally { inp.value = ''; }
});

/* Wischen in der Woche: links/rechts = nächste/vorige Woche */
let wisch = null;
document.addEventListener('touchstart', ev => { if (view() !== 'woche' || ev.touches.length !== 1 || ev.target.closest('button,a,input,textarea,select,details,.menu')) { wisch = null; return; } wisch = {x: ev.touches[0].clientX, y: ev.touches[0].clientY}; }, {passive: true});
document.addEventListener('touchend', ev => { if (!wisch) return; const t = ev.changedTouches[0], dx = t.clientX - wisch.x, dy = t.clientY - wisch.y; wisch = null;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { ui.woche = add(wocheStart(), dx < 0 ? 7 : -7); render(); toast(dx < 0 ? 'Nächste Woche' : 'Vorige Woche'); } }, {passive: true});
matchMedia('(max-width: 640px)').addEventListener?.('change', () => { if (view() === 'woche') renderWoche(); });

/* ---------- Heute-Karte ---------- */
function minVon(hhmm) { const [h, m] = String(hhmm || '0:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); }
function naechsteStunde(sel) {
  const hd = heute(), z = zeiten(), jetzt = new Date(), nun = jetzt.getHours() * 60 + jetzt.getMinutes();
  let best = null, letzte = null;
  for (const k of sel) { const p = plan(k.id); if (!p) continue; const rows = zuordnen(k, p).rows;
    rows.forEach((r, i) => { if (!r.it || r.it.ist === 'weg' || r.d < add(hd, -10)) return;
      const beg = minVon(z.beginn[r.std - 1]), ende = beg + (Number(z.dauer) || 45) * (r.len || 1), e = {k, p, r, i, beg, ende, rows};
      if (r.d > hd || (r.d === hd && ende > nun)) { if (!best || r.d < best.r.d || (r.d === best.r.d && beg < best.beg)) best = e; }
      else if (!r.it.gehalten && r.it.typ !== 'sa' && r.it.typ !== 'ka') { if (!letzte || r.d > letzte.r.d || (r.d === letzte.r.d && beg > letzte.beg)) letzte = e; } }); }
  return {best, letzte, nun};
}
function fokusHtml(sel) {
  const {best, letzte, nun} = naechsteStunde(sel), hd = heute(), z = zeiten();
  const offen = letzte ? `<div class="fk-l"><span>Noch nicht abgehakt: <b>${esc(kLabel(letzte.k))}, ${esc(kurzD(letzte.r.d))}</b> · ${esc(letzte.r.it.titel)}</span><button class="btn okb" data-act="ist" data-a="ok" data-v="${esc(letzte.k.id + '|' + key(letzte.r))}">Als gehalten abhaken</button><button class="btn" data-act="ist" data-a="teil" data-v="${esc(letzte.k.id + '|' + key(letzte.r))}">Nur teilweise</button></div>` : '';
  if (!best) return sel.some(k => plan(k.id)) ? `<section class="panel fokus leer"><span class="eyebrow">Als Nächstes</span><p class="hint" style="margin:0">Keine weiteren Stunden geplant.</p>${offen}</section>` : '';
  const {k, r, i, rows, beg} = best, it = r.it, v = esc(k.id + '|' + key(r)), th = it.themaId ? thema(it.themaId) : null, ln = it.typ === 'sa' || it.typ === 'ka';
  const morgen = add(hd, 1), bis = beg - nun;
  const label = r.d === hd ? (bis <= 0 ? 'Läuft gerade' : bis <= 90 ? `Heute · in ${bis} min` : 'Heute') : r.d === morgen ? 'Morgen' : 'Als Nächstes';
  const vor = rows[i - 1]?.it?.ha ? rows[i - 1] : null;
  return `<section class="panel fokus" style="--lc:${lesFarbe(k, it)}" aria-label="Nächste Stunde"><div class="fk-h"><span class="eyebrow">${esc(label)}</span><span class="fk-z">${esc(kurzD(r.d))} · ${esc(z.beginn[r.std - 1] || '')} · ${esc(stdLabel(r))} · ${esc(kLabel(k))}</span>${it.ex ? '<span class="tag amber">Stegreif möglich</span>' : ''}</div>
    <h3>${ln ? `<span style="color:${it.typ === 'sa' ? 'var(--red)' : 'var(--amber)'}">${esc(TYPEN[it.typ].n)}: </span>` : ''}${esc(it.titel)}</h3>${th && !ln ? `<div class="lth">${esc(th.titel)}</div>` : ''}
    ${!ln && (it.typ === 'stoff' || it.typ === 'uebung') ? spiralHtml(k, rows, i, it, v) : ''}${vor ? `<div class="hab kon"><b>Zuerst HA kontrollieren</b> (vom ${esc(kurzD(vor.d))}): ${esc(vor.it.ha)}</div>` : ''}
    ${(it.ziele || []).length ? `<ul class="fz">${it.ziele.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : (it.inhalte || []).length ? `<div class="lth">${esc(it.inhalte.join(' · '))}</div>` : ''}
    ${it.notiz ? `<div class="lth" style="color:var(--ink)">${esc(it.notiz)}</div>` : ''}${it.ha ? `<div class="hab"><b>Hausaufgabe aufgeben:</b> ${esc(it.ha)}</div>` : ''}${matChips(it)}${verlaufHtml(it)}${vjHtml(it)}
    <div class="la">${vorbB(it, v)}<button class="btn" data-act="itEditV" data-v="${v}">Bearbeiten</button><details class="menu"><summary class="btn" aria-label="Weitere Aktionen">Mehr</summary><div class="pop">${mehrMenu(k, r, it, v)}</div></details></div>${offen}</section>`;
}

/* Einheitliche Knöpfe und Menüs für eine Stunde */
function vorbB(it, v) { if (!an('vorb')) return ''; return `<button class="btn matb" data-act="mat" data-v="${v}" aria-pressed="${!!it.mat}" title="${it.mat ? 'Als nicht vorbereitet markieren' : 'Material und Vorbereitung für diese Stunde sind fertig'}">${it.mat ? '✓ Vorbereitet' : 'Vorbereitet?'}</button>`; }
function mehrMenu(k, r, it, v) {
  const hd = heute(), ln = it.typ === 'sa' || it.typ === 'ka', b = (act, t, sm, extra = '') => `<button data-act="${act}" data-v="${v}"${extra}>${t}<small>${sm}</small></button>`;
  return lnMenu(k, r, it, v)
    + b('haEdit', it.ha ? 'Hausaufgabe ändern' : 'Hausaufgabe eintragen', 'erscheint in der nächsten Stunde zum Kontrollieren')
    + (an('material') && !ln ? b('matWahl', (it.material || []).length ? 'Material ändern' : 'Material zuordnen', 'Aufgaben aus der Aufgabenwerkstatt') : '')
    + (ki && an('verlauf') && !ln ? b('verlauf', it.verlauf ? 'Stundenverlauf ansehen' : 'Stundenverlauf mit KI', 'Phasen mit Minuten und Tafelbild') : '')
    + (r.d <= hd && !it.gehalten && !ln ? b('ist', 'Nur teilweise geschafft', 'Rest wird in der nächsten Stunde nachgeholt', ' data-a="teil"') : '')
    + (!it.gehalten && !ln && !it.fix ? b('ist', r.d <= hd ? 'Ist ausgefallen' : 'Fällt aus', 'mit einem Klick: der Stoff rückt eine Stunde nach', ' data-a="weg"') : '')
    + (an('vertretung') && !ln && it.typ !== 'puffer' ? b('vtStunde', 'Vertretungsblatt', 'eine Seite mit Ziel, Material und Aufgaben') : '')
    + b('kbIt', 'Thema kopieren', 'z. B. fürs digitale Klassenbuch');
}
/* ---------- KI: Stundenverlauf ---------- */
function verlaufHtml(it) {
  if (!an('verlauf')) return '';
  const vl = it?.verlauf; if (!vl?.phasen?.length) return '';
  const sum = vl.phasen.reduce((a, x) => a + (Number(x.min) || 0), 0);
  return `<details class="vl"><summary>Stundenverlauf · ${vl.phasen.length} Phasen, ${sum} min</summary>${verlaufTab(vl)}</details>`;
}
function verlaufTab(vl) {
  return `<table class="vtab"><tbody>${vl.phasen.map(x => `<tr><td>${esc(x.min)}′</td><td><span class="ph">${esc(x.phase)}</span>${x.sozialform ? ` <span class="so">· ${esc(x.sozialform)}</span>` : ''}<div>${esc(x.was)}</div>${x.material ? `<div class="so">Material: ${esc(x.material)}</div>` : ''}</td></tr>`).join('')}</tbody></table>${vl.tafel ? `<div class="lbl" style="margin:8px 0 0">Tafelbild</div><pre class="tafel">${esc(vl.tafel)}</pre>` : ''}`;
}
function verlaufText(it) {
  const vl = it.verlauf; if (!vl) return '';
  return `${kbText(it)}\n\n` + vl.phasen.map(x => `${x.min} min · ${x.phase}${x.sozialform ? ' (' + x.sozialform + ')' : ''}: ${x.was}${x.material ? ' [Material: ' + x.material + ']' : ''}`).join('\n') + (vl.tafel ? `\n\nTafelbild:\n${vl.tafel}` : '');
}
function verlaufDlg(v) {
  const {k, r} = stundeVon(v); if (!r?.it) return; const it = r.it, d = $('dlg'); d.className = '';
  if (!it.verlauf) { verlaufErzeugen(v); return; }
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Stundenverlauf · ${esc(kLabel(k))}, ${esc(kurzD(r.d))}, ${esc(stdLabel(r))}</span><h3>${esc(it.titel)}</h3></div>${verlaufTab(it.verlauf)}
    <div class="acts"><button class="btn pri" type="button" data-act="verlaufKopie" data-v="${esc(v)}">Kopieren</button><button class="btn" type="button" data-act="verlaufNeu" data-v="${esc(v)}">Neu erzeugen</button><button class="btn" value="x">Schließen</button></div></form>`;
  if (!d.open) d.showModal();
}
async function verlaufErzeugen(v) {
  if (!ki) { toast('Die KI ist in dieser Ansicht nicht verfügbar.'); return; }
  const {k, r} = stundeVon(v); if (!r?.it) return; const it = r.it, p = plan(k.id), d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Stundenverlauf mit KI</span><h3>${esc(it.titel)}</h3></div><p class="hint" style="margin:0" aria-live="polite">Die KI plant Einstieg, Erarbeitung und Sicherung … das dauert etwa 15 Sekunden.</p><div class="acts"><button class="btn" value="x">Abbrechen</button></div></form>`;
  if (!d.open) d.showModal();
  const rows = zuordnen(k, p).rows, i = rows.indexOf(r), th = thema(it.themaId), min = (Number(zeiten().dauer) || 45) * (r.len || 1);
  const vor = rows.slice(Math.max(0, i - 2), i).filter(x => x.it).map(x => x.it.titel), nach = rows.slice(i + 1, i + 3).filter(x => x.it).map(x => x.it.titel);
  const mats = (it.material || []).map(matById).filter(Boolean);
  const prompt = `Du bist erfahrene Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium (LehrplanPLUS), Jahrgangsstufe ${k.jgst}${k.kurs ? ' (' + kursName(k.kurs) + ')' : ''}.
Plane den Verlauf dieser ${r.len > 1 ? 'Doppelstunde' : 'Stunde'} mit genau ${min} Minuten.
Stundenthema: ${it.titel}${th ? '\nLehrplanthema: ' + th.titel + ' (' + th.lernbereich + ')' : ''}
${(it.ziele || []).length ? 'Lernziele (die Schülerinnen und Schüler …):\n' + it.ziele.map(x => '- ' + x).join('\n') : ''}
${(it.inhalte || []).length ? 'Inhalte: ' + it.inhalte.join('; ') : ''}
${vor.length ? 'Vorherige Stunden: ' + vor.join(' | ') : ''}${nach.length ? '\nFolgende Stunden: ' + nach.join(' | ') : ''}
${rows[i - 1]?.it?.ha ? 'Zu Beginn Hausaufgabe kontrollieren: ' + rows[i - 1].it.ha : ''}${it.ha ? '\nAm Ende Hausaufgabe aufgeben: ' + it.ha : ''}${it.ex ? '\nIn dieser Stunde ist eine Stegreifaufgabe möglich.' : ''}
${mats.length ? 'Vorhandenes Material, bitte sinnvoll einbauen:\n' + mats.map(m => `- ${m.art}: ${m.titel} (${m.minuten !== '' ? m.minuten + ' min, ' : ''}${m.text.slice(0, 300).replace(/\s+/g, ' ')})`).join('\n') : ''}
${it.notiz ? 'Notiz der Lehrkraft: ' + it.notiz : ''}

Gliedere in 4 bis 7 Phasen (z. B. Einstieg, Erarbeitung, Sicherung, Übung, Ausblick). Die Minuten müssen zusammen genau ${min} ergeben. Nenne konkrete Impulse, Aufgaben und Methoden, knapp formuliert.
Antworte nur mit JSON: {"phasen":[{"phase":"Einstieg","min":5,"was":"konkreter Ablauf in 1–2 Sätzen","sozialform":"UG|EA|PA|GA|LV","material":"optional"}],"tafelbild":"kompaktes Tafelbild als Text mit Zeilenumbrüchen, höchstens 12 Zeilen"}`;
  try {
    const res = await ki.json(prompt, {modelTier: 'default'});
    const ph = (Array.isArray(res?.phasen) ? res.phasen : []).filter(x => x && x.phase).slice(0, 9).map(x => ({phase: String(x.phase).slice(0, 40), min: Math.max(1, Math.round(Number(x.min) || 0)), was: String(x.was || '').slice(0, 500), sozialform: String(x.sozialform || '').slice(0, 20), material: String(x.material || '').slice(0, 160)}));
    if (!ph.length) throw new Error('leer');
    const cur = plan(k.id);
    await planSetzen(cur, cur.items.map(x => x.id === it.id ? {...x, verlauf: {phasen: ph, tafel: String(res.tafelbild || '').slice(0, 1500), erstellt: heute()}} : x), 'Stundenverlauf gespeichert.');
    if ($('dlg').open) verlaufDlg(v);
  } catch (e) { if ($('dlg').open) closeDlg(); toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : e?.code === 'not_granted' ? 'Die KI wurde nicht freigegeben.' : 'Der Stundenverlauf konnte nicht erstellt werden.'); }
}

/* ---------- Druckansicht „Meine Woche“ (PDF) ---------- */
async function wocheDruck(mo) {
  try {
    toast('PDF wird erstellt …');
    await libs.jspdf();
    await libs.autotable();
    const {sel, kSel, out} = wocheDaten(mo), z = zeiten(), T = tage(sjInfo(ui.sj)), fr = add(mo, 4);
    const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'});
    doc.setFontSize(15); doc.text(`Meine Woche - KW ${kw(mo)}${kSel ? ' - ' + kLabel(kSel) : ''}`, 14, 15);
    doc.setFontSize(9); doc.setTextColor(90); doc.text(`${langD(mo)} bis ${langD(fr)} - Stand ${langD(heute())}`, 14, 21); doc.setTextColor(0);
    const body = [], typ = [];
    for (let i = 0; i < 5; i++) {
      const d = add(mo, i), x = T[d] || {}, l = out.filter(o => o.r.d === d);
      body.push([{content: `${WT[wd(d)]}, ${langD(d)}${x.t === 'fe' || x.t === 'ft' ? ' - ' + x.n : ''}`, colSpan: 4}]); typ.push('tag');
      if (!l.length) { body.push(['', '', x.t === 'sch' ? 'Kein Unterricht' : 'Kein Schultag', '']); typ.push('leer'); continue; }
      for (const o of l) { const it = o.it, sp = [];
        if (o.aus) { body.push([`${z.beginn[o.r.std - 1] || ''}\n${stdLabel(o.r)}`, kLabel(o.k), 'fällt aus: ' + o.aus, '']); typ.push('aus'); continue; }
        if (!it) { body.push([`${z.beginn[o.r.std - 1] || ''}\n${stdLabel(o.r)}`, kLabel(o.k), it === undefined ? 'noch keine Sequenz' : 'nicht verplant', '']); typ.push('leer'); continue; }
        if (o.haVor) sp.push('HA kontrollieren: ' + o.haVor.t);
        for (const zz of it.ziele || []) sp.push('• ' + zz);
        if (!(it.ziele || []).length && (it.inhalte || []).length) sp.push(it.inhalte.join(' · '));
        if (it.verlauf) sp.push('Verlauf: ' + it.verlauf.phasen.map(p => `${p.phase} ${p.min}'`).join(' / '));
        if (it.ha) sp.push('HA aufgeben: ' + it.ha);
        const ms = (it.material || []).map(matById).filter(Boolean); if (ms.length) sp.push('Material: ' + ms.map(m => m.art + ' "' + m.titel + '"').join('; '));
        if (it.notiz) sp.push(it.notiz);
        body.push([`${z.beginn[o.r.std - 1] || ''}\n${stdLabel(o.r)}`, kLabel(o.k), (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + it.titel + (sp.length ? '\n' + sp.join('\n') : ''), it.gehalten ? 'gehalten' : '']); typ.push(it.typ);
      }
    }
    doc.autoTable({startY: 25, head: [['Zeit', 'Klasse', 'Stunde', 'Notizen']], body, theme: 'grid', styles: {fontSize: 8, cellPadding: 1.6, lineColor: [220, 224, 235], valign: 'top'}, headStyles: {fillColor: [61, 90, 254], textColor: 255},
      columnStyles: {0: {cellWidth: 18}, 1: {cellWidth: 20}, 3: {cellWidth: 42}},
      didParseCell: c => { if (c.section !== 'body') return; const t = typ[c.row.index]; if (t === 'tag') { c.cell.styles.fillColor = [238, 241, 250]; c.cell.styles.fontStyle = 'bold'; c.cell.styles.fontSize = 9; } else if (t === 'sa') c.cell.styles.fillColor = [255, 228, 230]; else if (t === 'ka') c.cell.styles.fillColor = [254, 243, 199]; else if (t === 'aus' || t === 'leer') c.cell.styles.textColor = [150, 150, 150]; }});
    let y = doc.lastAutoTable.finalY + 8;
    const todo = S.einstellungen.find(x => x.id === 'todo-' + mo)?.items || [], adone = TODO_AUTO(), auto = autoTodos(mo, sel);
    const tl = [...auto.map(x => (adone[x.key] ? '[x] ' : '[  ] ') + x.t), ...todo.map(x => (x.done ? '[x] ' : '[  ] ') + x.t)];
    if (y > 260) { doc.addPage(); y = 18; }
    doc.setFontSize(11); doc.text('To-dos', 14, y); doc.setFontSize(9); y += 6;
    for (const t of (tl.length ? tl : ['[  ] ', '[  ] ', '[  ] '])) { const lines = doc.splitTextToSize(t, 180); if (y + lines.length * 4.5 > 285) { doc.addPage(); y = 18; } doc.text(lines, 14, y); y += lines.length * 4.5 + 1.5; }
    await speichern(`Woche_KW${kw(mo)}_${mo}.pdf`, doc.output('blob'), null);
  } catch (e) { toast('PDF fehlgeschlagen: ' + (e?.message || e?.code || 'Fehler')); }
}

/* ---------- Suche und Befehle (⌘K) ---------- */
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const cmd = {q: '', i: 0, list: []};
function cmdTun(act, v) { const b = document.createElement('button'); b.hidden = true; b.dataset.act = act; if (v != null) b.dataset.v = v; document.body.append(b); b.click(); b.remove(); }
const geh = (hash, f) => { if (location.hash.slice(1) !== hash) location.hash = hash; else render(); if (f) setTimeout(f, 60); };
function stundeZeigen(k, it) {
  ui.klasse = k.id; ui.fTh = ''; offen.add(it.id); saveUi();
  geh('planung', () => { const tr = document.querySelector(`.seq tr[data-k] [data-act=auf][data-v="${CSS.escape(it.id)}"]`)?.closest('tr'); if (tr) { tr.scrollIntoView({block: 'center', behavior: 'smooth'}); tr.classList.add('moved'); } });
}
function cmdEintraege() {
  const E = [], ks = klassenSj(ui.sj), hd = heute(), kA = pk();
  const ICO = {v: '→', k: 'Kl', s: 'St', t: 'Th', m: 'Mat', a: '⚡', tm: 'Te'};
  const add = (g, ic, t, sub, run, such = '', rt = '') => E.push({g, ic: ICO[ic] || ic, t, sub, run, s: normS(t + ' ' + sub + ' ' + such), rt});
  for (const [h, t, sub] of [['woche', 'Woche', 'Stunden dieser Woche, Ist-Stand, To-dos'], ['planung', 'Planung', 'Sequenz der gewählten Klasse'], ['kalender', 'Kalender', 'Monate, Termine, Ferien']]) add('Gehe zu', 'v', t, sub, () => geh(h));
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
  const A = [['Neuer Termin', 'Ausfall, Klassenfahrt, Sperrzeit …', () => geh('kalender', () => cmdTun('tmNeu'))], ['Neue Klasse anlegen', 'Fach, Jahrgangsstufe, Stundenplan', () => cmdTun('klNeu')],
    ['Wochenplan kopieren', 'alle Stunden der Woche als Text', () => geh('woche', () => cmdTun('kbWoche'))], ['Woche als PDF drucken', 'A4 mit Stunden, HA, Material, To-dos', () => wocheDruck(wocheStart())], ['In den Mac-Kalender übernehmen', 'Stunden als .ics-Datei', () => cmdTun('macOpen')],
    ['Material und Lehrplan aus der Werkstatt übernehmen', 'Export-Datei einspielen', () => cmdTun('thOpen')]];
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
  $('cmdL').innerHTML = h || `<div class="leer">Nichts gefunden für „${esc(cmd.q)}“.${S.material.length ? '' : '<br><span class="hint">Material aus der Werkstatt ist noch nicht übernommen.</span>'}</div>`;
  $('cmdQ').setAttribute('aria-activedescendant', cmd.list.length ? 'ci-' + cmd.i : '');
}
function cmdkAuf() {
  const d = $('cmdk'); if (d.open) { d.close(); return; }
  menusZu(); if ($('dlg').open) closeDlg(); tipWeg?.();
  cmd.q = ''; cmd.i = 0; cmdRender(true); d.showModal(); $('cmdQ').focus();
}
function cmdGo(i) { const e = cmd.list[i]; if (!e) return; $('cmdk').close(); e.run(); }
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

/* ---------- Export ---------- */
const KOPF = [['datum', 'Datum'], ['tag', 'Tag'], ['std', 'Stunde'], ['zeit', 'Uhrzeit'], ['hj', 'Halbjahr'], ['art', 'Art'], ['lernbereich', 'Lernbereich'], ['thema', 'Thema'], ['stundenthema', 'Stundenthema'], ['ziele', 'Lernziele'], ['inhalte', 'Inhalte'], ['prueft', 'Prüfungsstoff'], ['notiz', 'Notiz']];
function exportZeilen(k) {
  const p = plan(k.id); if (!p) return [];
  const {rows, aus} = zuordnen(k, p), z = zeiten();
  const out = rows.map((r, i) => { const it = r.it || {typ: 'frei', titel: 'noch nicht verplant'}, th = thema(it.themaId), pr = pruef(rows, i);
    return {k: key(r), datum: langD(r.d), iso: r.d, tag: WT[wd(r.d)], std: r.len > 1 ? r.std + '–' + r.bis : r.std, stdL: stdLabel(r), bis: r.bis || r.std, zeit: z.beginn[r.std - 1] || '', hj: r.hj, typ: it.typ, art: (TYPEN[it.typ]?.n || it.typ) + (it.ex ? ' (Stegreifaufgabe möglich)' : ''), lernbereich: th?.lernbereich || '', thema: th?.titel || '', stundenthema: it.titel || '', ziele: (it.ziele || []).join('\n'), inhalte: (it.inhalte || []).join('; '), prueft: pr && pr.length ? pr.map(g => g.titel + (g.inhalte.length ? ' (' + g.inhalte.map(c => c.split(':')[0]).join('; ') + ')' : '')).join(' | ') : '', notiz: it.notiz || ''}; });
  for (const r of aus) out.push({k: key(r), datum: langD(r.d), iso: r.d, tag: WT[wd(r.d)], std: r.len > 1 ? r.std + '–' + r.bis : r.std, stdL: stdLabel(r), bis: r.bis || r.std, zeit: z.beginn[r.std - 1] || '', hj: r.hj, typ: 'aus', art: 'fällt aus', lernbereich: '', thema: '', stundenthema: r.grund, ziele: '', inhalte: '', prueft: '', notiz: ''});
  return out.sort((a, b) => a.k.localeCompare(b.k));
}
const dateiName = (k, ext) => `Sequenz_${k.name}_${k.fach}_${k.sj}.${ext}`.replace(/[^\wäöüÄÖÜß.-]+/g, '_');
async function speichern(name, blob, text) {
  if (downloads) { try { await downloads.save({filename: name, data: blob}); return; } catch (e) { if (e?.code === 'cancelled' || e?.code === 'declined') return; } }
  if (text != null) { const d = $('dlg'); d.innerHTML = `<form method="dialog"><h3>${esc(name)}</h3><p class="hint" style="margin:0">Herunterladen ist in dieser Ansicht nicht möglich. Text kopieren und als Datei speichern.</p><textarea rows="14" readonly id="expTxt">${esc(text)}</textarea><div class="acts"><button class="btn pri" type="button" data-act="copyExp">Kopieren</button><button class="btn" value="x">Schließen</button></div></form>`; d.showModal(); }
  else toast('Herunterladen ist in dieser Ansicht nicht möglich.');
}
function xlsxSheet(k) {
  const z = exportZeilen(k), ws = XLSX.utils.aoa_to_sheet([KOPF.map(x => x[1]), ...z.map(r => KOPF.map(([c]) => r[c]))]);
  ws['!cols'] = [12, 5, 7, 8, 9, 22, 30, 30, 40, 60, 50, 50, 30].map(w => ({wch: w}));
  ws['!autofilter'] = {ref: 'A1:M1'};
  return ws;
}
async function exportieren(art) {
  if (art === 'svpAll') return svpPdf(klassenSj(ui.sj).filter(k => plan(k.id)));
  const k = pk(); if (!k || !plan(k.id)) return;
  if (art === 'svp') return svpPdf([k]);
  const z = exportZeilen(k), titel = `Sequenzplanung ${k.name} ${fachName(k.fach)} · Schuljahr ${sjLabel(k.sj)}`;
  try {
    if (art === 'csv') { const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const t = [KOPF.map(x => q(x[1])).join(';'), ...z.map(r => KOPF.map(([c]) => q(r[c])).join(';'))].join('\r\n'); await speichern(dateiName(k, 'csv'), new Blob(['\ufeff' + t], {type: 'text/csv;charset=utf-8'}), t); }
    else if (art === 'json') { const t = JSON.stringify({format: 'sequenzplaner', version: 1, klasse: k, plan: plan(k.id), stunden: z}, null, 2); await speichern(dateiName(k, 'json'), new Blob([t], {type: 'application/json'}), t); }
    else if (art === 'ics') macOpen([k.id]);
    else if (art === 'txt') {
      let t = titel + '\n'; let m = '';
      for (const r of z) { const mm = r.iso.slice(0, 7); if (mm !== m) { m = mm; t += '\n' + ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][Number(mm.slice(5)) - 1] + ' ' + mm.slice(0, 4) + '\n'; } t += `- ${r.tag} ${r.datum}, ${r.stdL}: ${r.typ === 'stoff' ? '' : r.art + ': '}${r.stundenthema}${r.prueft ? ' [Prüfungsstoff: ' + r.prueft + ']' : ''}\n${r.ziele ? r.ziele.split('\n').map(z => '    · ' + z).join('\n') + '\n' : ''}`; }
      try { await navigator.clipboard.writeText(t); toast('Sequenz als Text kopiert.'); } catch { await speichern(dateiName(k, 'txt'), new Blob([t], {type: 'text/plain'}), t); }
    }
    else if (art === 'doc') {
      const rowsH = z.map(r => `<tr style="${r.typ === 'sa' ? 'background:#ffe4e6' : r.typ === 'ka' ? 'background:#fef3c7' : r.typ === 'aus' ? 'color:#888' : ''}"><td>${esc(r.tag)} ${esc(r.datum)}</td><td>${esc(r.stdL)}</td><td>${esc(r.art)}</td><td><b>${esc(r.stundenthema)}</b><br>${esc(r.thema)}${r.ziele ? '<ul style="margin:4px 0 0 14px;padding:0">' + r.ziele.split('\n').map(z => '<li>' + esc(z) + '</li>').join('') + '</ul>' : ''}</td><td>${esc(r.inhalte)}${r.prueft ? '<br><i>Prüfungsstoff: ' + esc(r.prueft) + '</i>' : ''}</td><td>${esc(r.notiz)}</td></tr>`).join('');
      const t = `<html><head><meta charset="utf-8"><title>${esc(titel)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:10pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:4px;vertical-align:top}th{background:#e11d48;color:#fff}</style></head><body><h2>${esc(titel)}</h2><table><tr><th>Datum</th><th>Std.</th><th>Art</th><th>Stundenthema</th><th>Inhalte</th><th>Notiz</th></tr>${rowsH}</table></body></html>`;
      await speichern(dateiName(k, 'doc'), new Blob(['\ufeff' + t], {type: 'application/msword'}), null);
    }
    else if (art === 'xlsx' || art === 'xlsxAll') {
      toast('Excel wird erstellt …');
      await libs.xlsx();
      const wb = XLSX.utils.book_new(), ks = art === 'xlsx' ? [k] : klassenSj(ui.sj).filter(x => plan(x.id));
      ks.forEach((x, i) => XLSX.utils.book_append_sheet(wb, xlsxSheet(x), (kLabel(x).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 28) + (ks.filter(y => kLabel(y) === kLabel(x)).length > 1 ? ' ' + (i + 1) : '')).trim()));
      const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
      await speichern(art === 'xlsx' ? dateiName(k, 'xlsx') : `Sequenzen_${k.sj}.xlsx`, new Blob([out], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), null);
    }
    else if (art === 'pdf') {
      toast('PDF wird erstellt …');
      await libs.jspdf();
      await libs.autotable();
      const doc = new window.jspdf.jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4'}), r = regelFuer(k);
      doc.setFontSize(15); doc.text(titel.replace('·', '-'), 14, 15);
      doc.setFontSize(9); doc.setTextColor(90); doc.text(`Jgst. ${k.jgst}${k.kurs ? ', ' + kursName(k.kurs) : ''} - ${(k.slots || []).length} Wochenstunden - ${r.sa} Schulaufgaben, je Halbjahr ${r.ka} Kurzarbeiten und ${r.ex} Stegreifaufgaben - Stand ${langD(heute())}`, 14, 21);
      const body = z.map(x => [`${x.tag} ${x.datum}\n${x.stdL}`, x.art, x.stundenthema + (x.thema && x.typ === 'stoff' ? '\n' + x.thema : '') + (x.ziele ? '\n' + x.ziele.split('\n').map(z => '\u2022 ' + z).join('\n') : ''), x.inhalte + (x.prueft ? (x.inhalte ? '\n' : '') + 'Prüfungsstoff: ' + x.prueft : ''), x.notiz]);
      doc.autoTable({startY: 25, head: [['Datum', 'Art', 'Stundenthema', 'Inhalte / Prüfungsstoff', 'Notiz']], body, theme: 'grid', styles: {fontSize: 7.5, cellPadding: 1.4, lineColor: [220, 224, 235]}, headStyles: {fillColor: [61, 90, 254], textColor: 255},
        columnStyles: {0: {cellWidth: 24}, 1: {cellWidth: 24}, 2: {cellWidth: 95}, 4: {cellWidth: 45}},
        didParseCell: d => { if (d.section !== 'body') return; const t = z[d.row.index].typ; if (t === 'sa') d.cell.styles.fillColor = [255, 228, 230]; else if (t === 'ka') d.cell.styles.fillColor = [254, 243, 199]; else if (t === 'uebung') d.cell.styles.fillColor = [242, 252, 206]; else if (t === 'aus') d.cell.styles.textColor = [150, 150, 150]; },
        didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(140); doc.text('Seite ' + doc.internal.getNumberOfPages(), 283, 204, {align: 'right'}); }});
      await speichern(dateiName(k, 'pdf'), doc.output('blob'), null);
    }
  } catch (e) { toast('Export fehlgeschlagen: ' + (e?.message || e?.code || 'Fehler')); }
}

/* ---------- Formular-Dialog ---------- */
/* ---------- Kalender-Export (iCal) für Apple Kalender, Outlook, Google ---------- */
const VTZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:MESZ', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:MEZ', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const icsE = v => String(v ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function icsFold(l) { /* Zeilen nach 75 Bytes umbrechen (UTF-8) */
  const enc = new TextEncoder(), out = []; let cur = '', n = 0;
  for (const ch of l) { const b = enc.encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n ');
}
const icsD = d => d.replace(/-/g, '');
const hm = (t, plus = 0) => { const [h, m] = t.split(':').map(Number), x = h * 60 + m + plus; return String(Math.floor(x / 60)).padStart(2, '0') + String(x % 60).padStart(2, '0') + '00'; };
function icsStunden(k) {
  const sj = sjInfo(k.sj), z = zeiten();
  if (plan(k.id)) return exportZeilen(k).filter(r => r.typ !== 'aus');
  return stunden(k, sj, tage(sj)).filter(s => !s.grund).map(s => ({k: key(s), iso: s.d, std: s.std, bis: s.bis || s.std, stdL: stdLabel(s), zeit: z.beginn[s.std - 1] || '', typ: 'frei', art: '', stundenthema: '', thema: '', ziele: '', inhalte: '', prueft: '', notiz: ''}));
}
function icsEvents(k, o, stamp) {
  const zt = zeiten(), ev = [];
  for (const r of icsStunden(k)) {
    if (!r.zeit) continue;
    const ln = r.typ === 'sa' || r.typ === 'ka', frei = r.typ === 'frei';
    const sum = (ln ? (r.typ === 'sa' ? 'Schulaufgabe' : 'Kurzarbeit') + ' · ' : '') + kLabel(k) + (frei || !r.stundenthema ? '' : ': ' + r.stundenthema);
    const desc = [r.stdL, r.thema && 'Lehrplanthema: ' + r.thema, r.art && r.typ !== 'stoff' && !frei && 'Art: ' + r.art, r.ziele && 'Lernziele:\n' + r.ziele.split('\n').map(x => '• ' + x).join('\n'), r.inhalte && 'Inhalte: ' + r.inhalte, r.prueft && 'Prüfungsstoff: ' + r.prueft, r.notiz && 'Notiz: ' + r.notiz].filter(Boolean).join('\n');
    const e = ['BEGIN:VEVENT', `UID:${k.id}-${r.iso}-${r.std}@sequenzplaner`, 'DTSTAMP:' + stamp, `DTSTART;TZID=Europe/Berlin:${icsD(r.iso)}T${hm(r.zeit)}`, `DTEND;TZID=Europe/Berlin:${icsD(r.iso)}T${hm(zt.beginn[r.bis - 1] || r.zeit, zt.dauer)}`, 'SUMMARY:' + icsE(sum), 'CATEGORIES:' + icsE(ln ? 'Leistungsnachweis' : 'Unterricht')];
    if (desc) e.push('DESCRIPTION:' + icsE(desc));
    if (Number(o.alarm)) e.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsE(sum), `TRIGGER:-PT${Number(o.alarm)}M`, 'END:VALARM');
    if (ln && o.lnAlarm) e.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsE(sum + ' (in einer Woche)'), 'TRIGGER:-P7D', 'END:VALARM');
    e.push('END:VEVENT'); ev.push(e);
  }
  return ev;
}
function icsGanztags(ks, sj, stamp) {
  const ev = [], add1 = d => icsD(add(d, 1)), mk = (uid, von, bis, t, cat) => ['BEGIN:VEVENT', `UID:${uid}@sequenzplaner`, 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + icsD(von), 'DTEND;VALUE=DATE:' + add1(bis), 'SUMMARY:' + icsE(t), 'CATEGORIES:' + cat, 'TRANSP:TRANSPARENT', 'END:VEVENT'];
  for (const f of sj.ferien) ev.push(mk(`fe-${f.von}`, f.von, f.bis, f.n, 'Ferien'));
  for (const f of sj.ft) if (f.aktiv) ev.push(mk(`ft-${f.d}`, f.d, f.d, f.n, 'Feiertag'));
  for (const t of termineSj(ui.sj)) if (ks.some(k => betrifft(t, k))) ev.push(mk(`tm-${t.id}`, t.von, t.bis || t.von, t.titel + ((t.klassen || []).length ? ' (' + ks.filter(k => t.klassen.includes(k.id)).map(kLabel).join(', ') + ')' : ''), 'Termin'));
  return ev;
}
const icsCal = (name, farbe, evs) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sequenzplaner//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsE(name), 'X-WR-TIMEZONE:Europe/Berlin', ...(farbe ? ['X-APPLE-CALENDAR-COLOR:' + farbe] : []), ...VTZ, ...evs.flat(), 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
function macOpen(sel) {
  const ks = klassenSj(ui.sj); if (!ks.length) { toast('Lege zuerst Klassen an.'); return; }
  const o = Object.assign({datei: 'je', alarm: '0', lnAlarm: true, ganz: true}, ui.mac || {}), an = sel || (ui.klasse ? [ui.klasse] : ks.map(k => k.id));
  const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog" id="macForm"><div class="dlgh"><span class="eyebrow">Kalender-Export · Schuljahr ${esc(sjLabel(ui.sj))}</span><h3>In den Mac-Kalender übernehmen</h3></div>
    <p class="hint" style="margin:0">Jede Unterrichtsstunde wird ein Termin mit Uhrzeit, Stundenthema und Lernzielen. Funktioniert genauso mit iPhone, Outlook und Google Kalender.</p>
    <section class="dsec"><h4>Klassen</h4><div class="checks">${ks.map(k => `<label><input type="checkbox" name="kl" value="${esc(k.id)}" ${an.includes(k.id) ? 'checked' : ''}> ${esc(kLabel(k))}${plan(k.id) ? '' : ' <span class="hint">(ohne Sequenz: nur Stunden)</span>'}</label>`).join('')}</div></section>
    <section class="dsec"><h4>Aufteilung</h4><div class="checks" style="display:grid">
      <label><input type="radio" name="datei" value="je" ${o.datei === 'je' ? 'checked' : ''}> Eine Datei je Klasse <span class="hint">– eigener Kalender mit eigener Farbe (empfohlen)</span></label>
      <label><input type="radio" name="datei" value="eine" ${o.datei === 'eine' ? 'checked' : ''}> Alles in einer Datei <span class="hint">– ein gemeinsamer Kalender „Unterricht“</span></label></div></section>
    <section class="dsec"><h4>Inhalt und Erinnerungen</h4><div class="checks" style="display:grid">
      <label><input type="checkbox" name="ganz" ${o.ganz ? 'checked' : ''}> Ferien, Feiertage und Termine als ganztägige Einträge</label>
      <label><input type="checkbox" name="lnAlarm" ${o.lnAlarm ? 'checked' : ''}> Eine Woche vor jeder Schulaufgabe und Kurzarbeit erinnern</label>
      <label>Erinnerung vor jeder Stunde <select name="alarm" style="width:auto">${opts([['0', 'keine'], ['5', '5 Min.'], ['10', '10 Min.'], ['15', '15 Min.'], ['30', '30 Min.']], o.alarm)}</select></label></div></section>
    <section class="dsec"><h4>So kommt es in den Kalender</h4><ol class="hint" style="margin:0;padding-left:20px;display:grid;gap:4px">
      <li>„Kalenderdatei laden“ klicken, die .ics-Datei landet in „Downloads“.</li>
      <li>Datei doppelklicken. Kalender fragt, wohin: <b>„Neuer Kalender“</b> wählen.</li>
      <li>Ändert sich die Planung: den Kalender im Mac-Kalender löschen (Rechtsklick › Löschen) und die neue Datei genauso importieren. So entstehen keine doppelten Stunden.</li>
      <li>Synchronisiert dein Mac mit iCloud, sind die Stunden auch auf iPhone und iPad.</li></ol></section>
    <div class="acts dfoot"><button type="button" class="btn pri" data-act="macGo">Kalenderdatei laden</button><button class="btn" value="x">Abbrechen</button><span class="hint" id="macInfo"></span></div></form>`;
  if (!d.open) d.showModal();
  macInfo();
}
function macWahl() { const f = $('macForm'); return {kl: [...f.querySelectorAll('[name=kl]:checked')].map(x => x.value), datei: f.querySelector('[name=datei]:checked')?.value || 'je', alarm: f.alarm.value, lnAlarm: f.lnAlarm.checked, ganz: f.ganz.checked}; }
function macInfo() { if (!$('macForm')) return; const o = macWahl(), ks = klassenSj(ui.sj).filter(k => o.kl.includes(k.id)); const n = ks.reduce((a, k) => a + icsStunden(k).filter(r => r.zeit).length, 0); $('macInfo').textContent = ks.length ? `${n} Termine${o.datei === 'je' && ks.length > 1 ? ' in ' + ks.length + ' Dateien' : ''}` : 'Bitte mindestens eine Klasse wählen.'; $('dlg').querySelector('[data-act=macGo]').disabled = !ks.length; }
async function macGo() {
  const o = macWahl(), {kl, ...rest} = o; ui.mac = rest; saveUi();
  const ks = klassenSj(ui.sj).filter(k => kl.includes(k.id)); if (!ks.length) return;
  const sj = sjInfo(ui.sj), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), lbl = sjLabel(ui.sj).replace('/', '-');
  const files = [];
  if (!downloads) o.datei = 'eine'; /* ohne Download-Funktion nur eine Datei zum Kopieren */
  if (o.datei === 'eine') files.push([`Unterricht_${lbl}.ics`, icsCal(`Unterricht ${sjLabel(ui.sj)}`, '#3D5AFE', [...ks.flatMap(k => icsEvents(k, o, stamp)), ...(o.ganz ? icsGanztags(ks, sj, stamp) : [])])]);
  else { ks.forEach(k => files.push([`${kLabel(k)}_${lbl}.ics`.replace(/[^\wäöüÄÖÜß.-]+/g, '_'), icsCal(`${kLabel(k)} ${sjLabel(ui.sj)}`, FARBEN[ks.indexOf(k) % FARBEN.length].toUpperCase(), icsEvents(k, o, stamp))]));
    if (o.ganz) files.push([`Schuljahr_${lbl}_Ferien_Termine.ics`, icsCal(`Schuljahr ${sjLabel(ui.sj)}`, '#8E8E93', icsGanztags(ks, sj, stamp))]); }
  closeDlg();
  for (const [name, t] of files) await speichern(name, new Blob([t], {type: 'text/calendar;charset=utf-8'}), t);
  if (downloads) toast(files.length > 1 ? `${files.length} Kalenderdateien gespeichert. Jede doppelklicken und als neuen Kalender importieren.` : 'Kalenderdatei gespeichert. Doppelklicken und als neuen Kalender importieren.');
}
function closeDlg() { const d = $('dlg'); if (d.open) d.close(); }
function openForm(title, fields, val, onSave, onDelete, extras = [], saveL = 'Speichern') {
  const d = $('dlg'); d.className = '';
  const feld = f => {
    const v = val[f.k] ?? '', id = 'f-' + f.k, cls = f.full || ['area', 'plan', 'multi'].includes(f.t) ? 'full' : '';
    if (f.t === 'mat') return matPickHtml(f, v);
    if (f.t === 'foto') return ki ? `<div class="full fotoz"><label class="btn sm"><input type="file" accept="image/*" data-foto="${f.ziel}" hidden>Stundenplan-Foto auswählen</label><span class="hint" data-fotoinfo>${esc(f.l)}</span></div>` : '';
    if (f.t === 'info') return `<div class="full"><span class="lbl">${esc(f.l)}</span><ul class="infol">${(v || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    if (f.t === 'select') return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><select id="${id}" name="${f.k}">${opts(f.o, v)}</select></div>`;
    if (f.t === 'check') return `<div class="${cls}"><label class="sw"><input type="checkbox" id="${id}" name="${f.k}" ${v !== false && v ? 'checked' : ''}> ${esc(f.l)}</label></div>`;
    if (f.t === 'area') return `<div class="full"><label class="lbl" for="${id}">${esc(f.l)}</label><textarea id="${id}" name="${f.k}" rows="3">${esc(v)}</textarea></div>`;
    if (f.t === 'multi') return `<fieldset class="full" style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)}</legend><div class="checks">${f.o.map(([ov, ot]) => `<label><input type="checkbox" name="${f.k}" value="${esc(ov)}" ${(v || []).includes(ov) ? 'checked' : ''}> ${esc(ot)}</label>`).join('') || '<span class="hint">Noch keine Klassen angelegt.</span>'}</div></fieldset>`;
    if (f.t === 'plan') { let h = '<b></b>' + [1, 2, 3, 4, 5].map(t => `<b>${TAGE[t]}</b>`).join(''); for (let s = 1; s <= STD; s++) h += `<b>${s}.</b>` + [1, 2, 3, 4, 5].map(t => `<label title="${TAGE[t]} ${s}. Stunde"><input type="checkbox" name="${f.k}" data-plan="1" value="${t}-${s}" ${(v || []).some(x => x.tag === t && x.std === s) ? 'checked' : ''} aria-label="${TAGE[t]} ${s}. Stunde"></label>`).join(''); return `<fieldset class="full" data-k="${f.k}" ${f.hide ? 'hidden' : ''} style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)} <span class="planN" data-for="${f.k}"></span></legend><div class="plan">${h}</div></fieldset>`; }
    return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><input id="${id}" name="${f.k}" type="${f.t === 'num' ? 'number' : f.t === 'date' ? 'date' : 'text'}" value="${esc(v)}"></div>`;
  };
  d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><div class="gen">${fields.map(feld).join('')}</div><div class="acts"><button class="btn pri" value="save">${esc(saveL)}</button><button class="btn" value="x">Abbrechen</button>${extras.map(([l], i) => `<button class="btn" value="extra${i}">${esc(l)}</button>`).join('')}${onDelete ? '<button class="btn red" value="del" style="margin-left:auto">Löschen</button>' : ''}</div></form>`;
  const form = d.querySelector('form');
  const planN = () => { form.querySelectorAll('.planN').forEach(sp => { sp.textContent = '· ' + form.querySelectorAll(`input[name="${sp.dataset.for}"]:checked`).length + ' Wochenstunden'; }); const w = form.elements.wechsel, fs = form.querySelector('fieldset[data-k=slots2]'); if (w && fs) fs.hidden = !w.checked; };
  form.addEventListener('change', planN); planN(); matPickWire(form);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const act = ev.submitter?.value;
    if (act === 'del') { if (!form.dataset.sure) { form.dataset.sure = '1'; ev.submitter.textContent = 'Wirklich löschen?'; return; } if (await onDelete() !== false) closeDlg(); return; }
    if (act?.startsWith('extra')) { await extras[Number(act.slice(5))][1](); closeDlg(); return; }
    if (act !== 'save') { closeDlg(); return; }
    const out = {};
    for (const f of fields) {
      if (f.t === 'foto' || f.t === 'info') continue;
      if (f.t === 'multi' || f.t === 'mat') out[f.k] = [...form.querySelectorAll(`input[name="${f.k}"]:checked`)].map(c => c.value);
      else if (f.t === 'plan') out[f.k] = [...form.querySelectorAll(`input[name="${f.k}"]:checked`)].map(c => { const [t, s] = c.value.split('-').map(Number); return {tag: t, std: s}; });
      else if (f.t === 'check') out[f.k] = form.elements[f.k].checked;
      else out[f.k] = form.elements[f.k].value;
    }
    if (await onSave(out) !== false) { closeDlg(); render(); }
  };
  if (!d.open) d.showModal();
}

/* ---------- Material aus der Aufgabenwerkstatt ---------- */
const matById = id => S.material.find(m => m.id === id);
const ART_K = {Stegreifaufgabe: 'Ex', Kurzarbeit: 'KA', Schulaufgabe: 'SA', Klausur: 'Klausur', Kolloquium: 'Koll.', 'Übung': 'Übung', Arbeitsblatt: 'AB', Abiturvorbereitung: 'Abi'};
const artK = a => ART_K[a] || (a ? a.slice(0, 6) : 'Aufgabe');
const matSuch = m => normS([m.titel, m.art, m.operator, m.afb ? 'AFB ' + m.afb : '', m.text.slice(0, 400), ...(m.themaIds || []).map(id => thema(id)?.titel || '')].join(' '));
function normS(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss'); }
function matChips(it) {
  if (!an('material')) return '';
  const ms = (it.material || []).map(matById).filter(Boolean); if (!ms.length) return '';
  return `<div class="mats">${ms.map(m => `<button class="mchip" data-act="matZeig" data-v="${esc(m.id)}" title="${esc(m.art + ': ' + m.titel)}"><b>${esc(artK(m.art))}</b><span>${esc(m.titel)}</span></button>`).join('')}</div>`;
}
/* Themen, zu denen eine Stunde passt: eigenes Thema oder (bei Leistungsnachweisen) der Prüfungsstoff */
function themenVon(k, p, it) {
  if (it.themaId) return [it.themaId];
  const {rows} = zuordnen(k, p), i = rows.findIndex(r => r.it === it), pr = i >= 0 ? pruef(rows, i) : null;
  return pr ? pr.map(g => g.id).filter(Boolean) : [];
}
function matPickHtml(f, v) {
  const sel = new Set(v || []), th = new Set(f.th || []);
  if (!S.material.length) return `<div class="full"><span class="lbl">${esc(f.l)}</span><p class="hint" style="margin:0">Noch kein Material vorhanden. In der Aufgabenwerkstatt „Alles exportieren“ und die Datei unter Einrichtung › Fächer und Lehrplan ablegen. <button type="button" class="btn sm" data-act="thOpen">Dorthin</button></p></div>`;
  const ms = [...S.material].sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || ((b.themaIds || []).some(x => th.has(x)) - (a.themaIds || []).some(x => th.has(x))) || a.titel.localeCompare(b.titel, 'de'));
  const zuTh = ms.filter(m => (m.themaIds || []).some(x => th.has(x))).length;
  return `<fieldset class="full matpick" data-k="${f.k}" style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)} <span class="mpN"></span></legend>
    <input type="search" class="mq" placeholder="In allen ${S.material.length} Aufgaben suchen …" aria-label="Material suchen">
    <div class="ml">${ms.map(m => { const passt = (m.themaIds || []).some(x => th.has(x)); return `<label data-s="${esc(matSuch(m))}" data-th="${passt ? 1 : ''}" ${sel.has(m.id) || passt ? '' : 'hidden'}><input type="checkbox" name="${f.k}" value="${esc(m.id)}" ${sel.has(m.id) ? 'checked' : ''}><span><b style="color:var(--blue)">${esc(artK(m.art))}</b> · ${esc(m.titel)}</span><small>${esc([m.afb ? 'AFB ' + m.afb : '', m.be !== '' ? m.be + ' BE' : '', m.minuten !== '' ? m.minuten + ' min' : '', m.operator, (m.themaIds || []).map(x => thema(x)?.titel).filter(Boolean)[0] || ''].filter(Boolean).join(' · '))}</small></label>`; }).join('')}
    <p class="mh" ${zuTh ? 'hidden' : ''}>${th.size ? 'Zu diesem Thema gibt es in der Werkstatt noch keine Aufgaben. Oben in allen suchen.' : 'Oben suchen, um Aufgaben zu finden.'}</p></div></fieldset>`;
}
function matPickWire(form) {
  form.querySelectorAll('.matpick').forEach(fs => {
    const q = fs.querySelector('.mq'), ls = [...fs.querySelectorAll('.ml label')], hint = fs.querySelector('.mh'), n = fs.querySelector('.mpN');
    const zahl = () => { const c = fs.querySelectorAll('input[type=checkbox]:checked').length; n.textContent = c ? `· ${c} gewählt` : ''; };
    const filt = () => { const w = normS(q.value).split(/\s+/).filter(Boolean); let sicht = 0;
      for (const l of ls) { const an = l.querySelector('input').checked, zeig = w.length ? w.every(x => l.dataset.s.includes(x)) && sicht < 80 : an || !!l.dataset.th; l.hidden = !(zeig || an); if (zeig) sicht++; }
      hint.hidden = w.length ? sicht > 0 : ls.some(l => l.dataset.th); if (w.length && !sicht) hint.textContent = 'Keine Aufgabe passt zur Suche.'; };
    q.addEventListener('input', filt); q.addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.preventDefault(); });
    fs.addEventListener('change', zahl); zahl();
  });
}
function matZeig(id) {
  const m = matById(id); if (!m) { toast('Diese Aufgabe gibt es nicht mehr. Material neu aus der Werkstatt übernehmen.'); return; }
  const d = $('dlg'); d.className = '';
  const meta = [m.art, m.afb ? 'AFB ' + m.afb : '', m.be !== '' ? m.be + ' BE' : '', m.minuten !== '' ? m.minuten + ' min' : '', m.operator].filter(Boolean).map(x => `<span class="tag blue">${esc(x)}</span>`).join('');
  const th = (m.themaIds || []).map(x => thema(x)?.titel).filter(Boolean);
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Material aus der Aufgabenwerkstatt</span><h3>${esc(m.titel)}</h3></div><div class="mmeta">${meta}</div>${th.length ? `<p class="hint" style="margin:0">${esc(th.join(' · '))}</p>` : ''}
    <pre class="mtext">${esc(m.text || 'Kein Aufgabentext.')}</pre>${m.erwartung ? `<details><summary class="lbl" style="cursor:pointer">Erwartungshorizont</summary><pre class="mtext" style="margin-top:8px">${esc(m.erwartung)}</pre></details>` : ''}${m.quelle ? `<p class="hint" style="margin:0">Quelle: ${esc(m.quelle)}</p>` : ''}
    <div class="acts"><button class="btn pri" type="button" data-act="matKopie" data-v="${esc(m.id)}">Aufgabentext kopieren</button><button class="btn" value="x">Schließen</button></div></form>`;
  d.showModal();
}
/* nur Material zuordnen, z. B. aus der Woche */
function matWahl(k, p, it) {
  openForm('Material zuordnen', [{k: 'material', l: (it.titel || 'Stunde') + ' · Aufgaben aus der Werkstatt', t: 'mat', th: themenVon(k, p, it)}], {material: it.material || []}, async v => {
    await planSetzen(p, p.items.map(x => x.id === it.id ? {...x, material: v.material} : x), v.material.length ? `${v.material.length} Material zugeordnet.` : 'Material entfernt.');
  });
}

/* ---------- Ereignisse ---------- */
/* Lehrplanthemen aus dem Export der Aufgabenwerkstatt übernehmen */
function findArr(o, n) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (Array.isArray(o[n])) return o[n];
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v[n])) return v[n];
  return null;
}
/* Aufgabe der Werkstatt → kompaktes Material */
function matDoc(a) {
  if (a && a.data && typeof a.data === 'object' && !a.text) a = {...a.data, id: a.id};
  if (!a || !a.id) return null;
  const t = String(a.text || '').trim(), erste = t.split('\n').map(x => x.replace(/^[#>*\-\s]+/, '').trim()).find(Boolean) || '';
  return {id: String(a.id), titel: String(a.titel || erste || 'Aufgabe').slice(0, 140), art: a.art || '', afb: a.afb || '', be: a.be ?? '', minuten: a.minuten ?? '', operator: a.operator || '',
    themaIds: [...new Set([...(Array.isArray(a.themaIds) ? a.themaIds : []), a.themaId].filter(Boolean))], text: t.slice(0, 2500), erwartung: String(a.erwartung || '').trim().slice(0, 2500),
    quelle: [a.quelle, a.seite ? 'S. ' + a.seite : '', a.nr ? 'Nr. ' + a.nr : ''].filter(Boolean).join(', '), status: a.status || ''};
}
/* ---------- Gesamtsicherung (Umzug in die installierbare App) ---------- */
const BK_NAMEN = {klassen: 'Klassen', termine: 'Termine', regeln: 'Regeln', schuljahre: 'Schuljahre', einstellungen: 'Einstellungen', themen: 'Themen', plaene: 'Sequenzen', material: 'Material'};
let bkWartet = null;
const sammlungenJetzt = () => { const o = {}; for (const c of COLL) o[c] = JSON.parse(JSON.stringify(S[c])); return o; };
const bkObjekt = (sammlungen, erstellt = new Date()) => ({format: 'sequenzplaner-backup', version: 1, schema: 1, erstellt: erstellt.toISOString(), quelle: platform.name === 'claude' ? 'claude-artifact' : platform.name, anzahl: Object.fromEntries(COLL.map(c => [c, (sammlungen[c] || []).length])), sammlungen});
async function bkExport() {
  const o = bkObjekt(sammlungenJetzt());
  const t = JSON.stringify(o, null, 2), d = heute();
  await speichern(`Sequenzplaner_Sicherung_${d}.json`, new Blob([t], {type: 'application/json'}), t);
  ui.bkLetzt = d; saveUi(); if ($('einst').open) renderEinst();
}
function bkPruefen(text) {
  let o; try { o = JSON.parse(text); } catch { toast('Die Datei ist keine gültige Sicherung.'); return; }
  if (o?.format !== 'sequenzplaner-backup' || !o.sammlungen || typeof o.sammlungen !== 'object') { toast('Das ist keine Gesamtsicherung des Sequenzplaners.'); return; }
  if (Number(o.version) > 1) { toast('Diese Sicherung stammt aus einer neueren Version und kann hier nicht eingespielt werden.'); return; }
  const daten = {}; for (const c of COLL) daten[c] = (Array.isArray(o.sammlungen[c]) ? o.sammlungen[c] : []).filter(x => x && x.id);
  const sum = COLL.reduce((a, c) => a + daten[c].length, 0);
  if (!sum) { toast('Die Sicherung enthält keine Einträge.'); return; }
  bkWartet = daten;
  const zeilen = COLL.map(c => `<tr><td>${esc(BK_NAMEN[c])}</td><td class="n">${daten[c].length}</td><td class="n">${S[c].length}</td></tr>`).join('');
  const dl = $('dlg'); dl.className = '';
  dl.innerHTML = `<form method="dialog"><h3>Sicherung wiederherstellen?</h3><p class="hint" style="margin:0">Erstellt ${o.erstellt ? esc(new Date(o.erstellt).toLocaleString('de-DE')) : 'unbekannt'}. Einträge mit gleicher Kennung werden überschrieben, alles andere bleibt.</p>
    <table class="t"><thead><tr><th>Bereich</th><th class="n">in der Sicherung</th><th class="n">jetzt vorhanden</th></tr></thead><tbody>${zeilen}</tbody></table>
    <div class="acts"><button class="btn pri" type="button" data-act="bkRestore">${sum} Einträge einspielen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.showModal();
}
async function bkRestore(b) {
  const daten = bkWartet; if (!daten) return; bkWartet = null;
  b.disabled = true; let ok = 0, fehler = 0; const jobs = [];
  for (const c of COLL) for (const doc of daten[c]) jobs.push(() => put(c, doc).then(r => r ? ok++ : fehler++));
  for (let i = 0; i < jobs.length; i += 20) { b.textContent = `Wird eingespielt … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`; await Promise.all(jobs.slice(i, i + 20).map(f => f())); }
  if ($('dlg').open) closeDlg();
  toast(fehler ? `${ok} Einträge eingespielt, ${fehler} fehlgeschlagen.` : `Sicherung eingespielt: ${ok} Einträge.`);
  render();
}
/* ---------- Automatische Sicherungsstände (Desktop: Ordner sicherungen/, Web-App: eigene IndexedDB) ---------- */
const sb = {letzte: 0, fp: '', liste: null, laeuft: false, wartet: null};
const sbBereit = () => platform.sicherungen && loaded.size === COLL.length;
const sbZeit = st => st.zeit.toLocaleString('de-DE', {weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
/* Stand anlegen. Ohne immer: nur, wenn sich seit dem letzten Stand etwas geändert hat. Gibt den Namen zurück, '' = unverändert, null = Fehler */
async function sbAnlegen(art, {immer = false} = {}) {
  const P_ = platform.sicherungen; if (!sbBereit() || sb.laeuft) return null;
  const daten = sammlungenJetzt(), fp = fingerabdruck(daten, COLL);
  if (!immer && fp === sb.fp) return '';
  if (!COLL.some(c => daten[c].length)) return ''; /* noch keine Daten */
  sb.laeuft = true;
  try {
    const name = await P_.anlegen(art, daten, {immer});
    sb.fp = fp; sb.letzte = Date.now(); ui.bkFp = fp; ui.bkAutoZeit = sb.letzte; saveUi();
    await sbAufraeumen();
    return name || '';
  } catch (e) { console.warn('Sicherung fehlgeschlagen', e); return null; }
  finally { sb.laeuft = false; }
}
async function sbAufraeumen() {
  const P_ = platform.sicherungen; if (!P_) return;
  try {
    const namen = await P_.liste(), weg = new Set(aufraeumen(namen, behalten(ui), heute(), SB_TAGE));
    for (const n of weg) await P_.loeschen(n);
    sb.liste = namen.filter(n => !weg.has(n));
  } catch (e) { console.warn('Aufräumen der Sicherungen fehlgeschlagen', e); }
  if ($('einst').open && ui.es === 'daten') sbRender();
}
/* regelmäßig, solange die App offen ist */
async function sbAuto() {
  if (!sbBereit() || document.hidden && platform.name !== 'browser') return;
  const minuten = autoMinuten(ui); if (!minuten) return;
  const fp = fingerabdruck(sammlungenJetzt(), COLL);
  if (autoFaellig({minuten, jetzt: Date.now(), letzte: sb.letzte, fp, letzterFp: sb.fp})) await sbAnlegen('auto');
}
/* einmal nach dem Laden aller Daten */
let sbGestartet = false;
async function sbStart() {
  if (sbGestartet || !sbBereit()) return; sbGestartet = true;
  const P_ = platform.sicherungen;
  if (P_.beimStartSchon) { sb.fp = fingerabdruck(sammlungenJetzt(), COLL); sb.letzte = Date.now(); } /* Desktop: hat beim Start schon gesichert */
  else { sb.fp = ui.bkFp || ''; sb.letzte = Number(ui.bkAutoZeit) || 0; if (autoMinuten(ui)) await sbAnlegen('start'); }
  await sbAufraeumen();
  setInterval(sbAuto, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sbAuto(); });
}
async function sbJetzt() {
  if (!platform.sicherungen) { bkExport(); return; }
  if (!sbBereit()) { toast('Die Daten werden noch geladen.'); return; }
  const n = await sbAnlegen('hand');
  toast(n === null ? 'Sicherung fehlgeschlagen.' : n === '' ? 'Der aktuelle Stand ist schon gesichert.' : 'Stand gesichert.');
}
function sbRender() {
  const box = $('sbOpt'); if (!box) return;
  const P_ = platform.sicherungen;
  if (!P_) { box.innerHTML = ''; return; }
  if (!sb.liste) { box.innerHTML = '<h4 class="eh">Automatische Sicherung</h4><p class="hint">Sicherungsstände werden geladen …</p>'; P_.liste().then(l => { sb.liste = l; sbRender(); }).catch(() => { sb.liste = []; sbRender(); }); return; }
  const ort = P_.ort === 'desktop' ? 'Die Stände liegen im Datenordner der App unter „sicherungen“. Beim Start legt die App immer einen an, wenn sich etwas geändert hat.'
    : 'Die Stände liegen in diesem Browser. Sie helfen bei Versehen, nicht wenn das Gerät verloren geht. Dafür oben die Gesamtsicherung herunterladen.';
  const staende = sb.liste.map(ausStempel).filter(Boolean);
  const zeilen = staende.map(st => `<div class="sbz"><div><strong>${esc(sbZeit(st))}</strong><br><span class="hint">${esc(SB_ARTEN[st.art])}</span></div><div class="sbk"><button class="btn sm" data-act="sbDl" data-v="${esc(st.id)}" title="Als Sicherungsdatei herunterladen">Herunterladen</button><button class="btn sm" data-act="sbHol" data-v="${esc(st.id)}">Zurückholen</button></div></div>`).join('');
  box.innerHTML = `<h4 class="eh">Automatische Sicherung</h4>
    <div class="gen" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr));margin-bottom:8px">
      <div><label class="lbl" for="sbAuto">Sichern, solange die App offen ist</label><select id="sbAuto" data-uiopt="bkAuto">${opts(AUTO, autoMinuten(ui))}</select></div>
      <div><label class="lbl" for="sbBeh">Aufbewahren</label><select id="sbBeh" data-uiopt="bkBehalten">${opts(BEHALTEN, behalten(ui))}</select></div>
    </div>
    <p class="hint" style="margin:0 0 8px">Gesichert wird nur, wenn sich etwas geändert hat${autoMinuten(ui) && !P_.beimStartSchon ? ', und beim Öffnen' : ''}. Zusätzlich bleibt für jeden der letzten ${SB_TAGE} Tage der letzte Stand des Tages. ${esc(ort)}</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><button class="btn" data-act="sbJetzt">Jetzt einen Stand sichern</button><span class="hint nurmaus">${MAC ? '⌘' : 'Strg'}+S</span></div>
    ${staende.length ? `<details${staende.length <= 5 ? ' open' : ''}><summary class="hint" style="cursor:pointer;font-weight:600">${staende.length} ${staende.length === 1 ? 'Stand' : 'Stände'}, neuester: ${esc(sbZeit(staende[0]))}</summary><div class="sbl">${zeilen}</div></details>` : '<p class="hint">Noch kein Stand gesichert.</p>'}`;
}
async function sbHol(name) {
  const P_ = platform.sicherungen, st = ausStempel(name); if (!P_ || !st) return;
  let roh; try { roh = await P_.lesen(name); } catch (e) { toast('Stand nicht lesbar: ' + (e?.message || e)); return; }
  const daten = {}; for (const c of COLL) daten[c] = (Array.isArray(roh?.[c]) ? roh[c] : []).filter(x => x && x.id);
  sb.wartet = {name, daten};
  const zeilen = COLL.map(c => `<tr><td>${esc(BK_NAMEN[c])}</td><td class="n">${daten[c].length}</td><td class="n">${S[c].length}</td></tr>`).join('');
  if ($('einst').open) $('einst').close();
  const dl = $('dlg'); dl.className = '';
  dl.innerHTML = `<form method="dialog"><h3>Stand vom ${esc(sbZeit(st))} zurückholen?</h3><p class="hint" style="margin:0">Der Stand ersetzt alle Daten: Was seitdem dazugekommen ist, verschwindet, Gelöschtes kommt zurück. Vorher wird der jetzige Stand gesichert, so kannst du es rückgängig machen.</p>
    <table class="t"><thead><tr><th>Bereich</th><th class="n">im Stand</th><th class="n">jetzt</th></tr></thead><tbody>${zeilen}</tbody></table>
    <div class="acts"><button class="btn pri" type="button" data-act="sbHolOk">Stand zurückholen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.showModal();
}
async function sbHolOk(b) {
  const w = sb.wartet; if (!w) return; sb.wartet = null;
  b.disabled = true; b.textContent = 'Jetziger Stand wird gesichert …';
  if (await sbAnlegen('vorher', {immer: true}) === null) { b.disabled = false; b.textContent = 'Stand zurückholen'; toast('Der jetzige Stand ließ sich nicht sichern. Nichts geändert.'); sb.wartet = w; return; }
  const jobs = [];
  for (const c of COLL) {
    const neu = new Map(w.daten[c].map(d => [String(d.id), d])), alt = new Map(S[c].map(d => [String(d.id), d]));
    for (const id of alt.keys()) if (!neu.has(id)) jobs.push(() => del(c, id));
    for (const [id, d] of neu) { const a = alt.get(id); if (!a || JSON.stringify({...a, id}) !== JSON.stringify({...d, id})) jobs.push(() => put(c, d)); }
  }
  let fehler = 0;
  for (let i = 0; i < jobs.length; i += 20) { b.textContent = `Wird zurückgeholt … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`; for (const r of await Promise.all(jobs.slice(i, i + 20).map(f => f()))) if (!r) fehler++; }
  if ($('dlg').open) closeDlg();
  toast(fehler ? `Zurückgeholt, aber ${fehler} Änderungen schlugen fehl.` : `Stand vom ${sbZeit(ausStempel(w.name))} zurückgeholt. Der vorherige Stand ist gesichert.`);
  render();
}
async function sbDl(name) {
  const P_ = platform.sicherungen, st = ausStempel(name); if (!P_ || !st) return;
  try {
    const roh = await P_.lesen(name), t = JSON.stringify(bkObjekt(roh, st.zeit), null, 2);
    await speichern(`Sequenzplaner_Sicherung_${name.replace(/-[a-z]+$/, '')}.json`, new Blob([t], {type: 'application/json'}), t);
  } catch (e) { if (e?.code !== 'cancelled') toast('Nicht möglich: ' + (e?.message || e)); }
}

/* ---------- Hilfe ---------- */
/* Anleitungen aller KI-Anbieter, die es auf diesem Gerät gibt (Apple nur in der Mac-App) */
const KI_NAMEN = {anthropic: 'Anthropic (Claude)', openai: 'OpenAI (GPT)', gemini: 'Google Gemini', mistral: 'Mistral (Europa)', eigener: 'Eigener Server (Ollama, LM Studio)', apple: 'Apple Intelligence (lokal auf dem Mac)'};
function hilfeKi() {
  const web = platform.name === 'browser';
  return Object.keys(ANLEITUNG).filter(id => id !== 'apple' || platform.appleKi)
    .map(id => `<details class="anl-box"><summary>${esc(KI_NAMEN[id] || id)}</summary>${anleitungHtml(id, {web, origin: location.origin})}</details>`).join('');
}
/* Wege wie „Einrichtung › Klassen“ oder „Einstellungen › App und KI“ in der Hilfe → Sprungziel */
const ANSICHTEN = {Woche: 'woche', Planung: 'planung', Kalender: 'kalender', Einrichtung: 'einrichtung'};
function hilfeZiel(text) {
  const teile = text.replace(/\s*\(Zahnrad\)/, '').split('›').map(x => x.trim()).filter(Boolean);
  if (!teile.length) return null;
  if (teile[0] === 'Einstellungen') { const b = teile[1] && ES.find(([, n]) => n === teile[1]); return b ? 'es:' + b[0] : teile.length === 1 ? 'es:' : null; }
  const v = ANSICHTEN[teile[0]];
  if (!v) return null;
  if (v === 'einrichtung' && teile[1]) { const e = EIN.find(([, n]) => n === teile[1]); return e ? 'v:einrichtung:' + e[0] : null; }
  return 'v:' + v;
}
function hilfeLinks(el) {
  for (const i of el.querySelectorAll('i')) {
    const z = hilfeZiel(i.textContent);
    if (z) i.outerHTML = `<a href="#" class="hlink" data-act="hilfeGeh" data-v="${esc(z)}" title="Direkt dorthin">${i.innerHTML}</a>`;
  }
}
function hilfeGeh(z) {
  $('hilfe').close();
  const [art, a, b] = z.split(':');
  if (art === 'es') { einstAuf(a || undefined); return; }
  if (b) ui.ein = b;
  geh(a);
}
function tastenTabelle() {
  let g = '', h = '';
  for (const x of TASTEN) {
    if (x.g !== g) { if (g) h += '</tbody></table>'; g = x.g; h += `<h4 class="eh" style="font-size:14px">${esc(g)}</h4><table class="t tasten"><tbody>`; }
    const k = x.k.map(t => `<kbd>${esc(tasteText(t, MAC))}</kbd>`).join(x.k[0] === 'mod' ? '+' : ' ');
    h += `<tr${x.einfach && ui.tasten === false ? ' class="aus"' : ''}><td style="width:120px;white-space:nowrap">${k}</td><td>${esc(x.t)}</td></tr>`;
  }
  return h + '</tbody></table>';
}
function hilfeSicherung() {
  const P_ = platform.sicherungen;
  const auto = P_ ? `<p><b>Automatisch:</b> ${P_.ort === 'desktop' ? 'Die Desktop-App' : 'Die Web-App'} legt Sicherungsstände an, beim Öffnen und regelmäßig, solange sie offen ist (nur wenn sich etwas geändert hat). Unter <i>Einstellungen › Datensicherung</i> stellst du ein, wie oft und wie viele, und holst einen Stand mit einem Klick zurück. Vorher wird der jetzige Stand gesichert, nichts geht verloren.</p>
    ${P_.ort === 'browser' ? '<p class="hint">Diese Stände liegen im Browser. Wenn das Gerät verloren geht oder der Browser die Daten löscht, sind sie mit weg. Deshalb ab und zu die Gesamtsicherung herunterladen.</p>' : ''}` : '';
  return `${auto}<p><b>Gesamtsicherung:</b> <i>Einstellungen › Datensicherung › Gesamtsicherung herunterladen</i> speichert alles in einer Datei. Damit bringst du deine Daten auf ein anderes Gerät, etwa vom Mac aufs Handy: Datei übertragen (AirDrop, iCloud Drive) und dort „Sicherung wiederherstellen“ wählen. Wiederherstellen ergänzt und überschreibt Einträge mit gleicher Kennung, löscht aber nichts.</p>
    <p>Auf Wunsch erinnert dich die App regelmäßig ans Herunterladen. ${MAC ? '⌘' : 'Strg'}+S legt jederzeit einen Stand an.</p>`;
}
function hilfeAuf(thema) {
  menusZu(); if ($('cmdk').open) $('cmdk').close(); if ($('einst').open) $('einst').close();
  if (thema) ui.hilfe = thema;
  if (!HILFE.some(([k]) => k === ui.hilfe)) ui.hilfe = 'start';
  $('hilfeNav').innerHTML = HILFE.map(([k, n]) => `<button type="button" data-act="hilfeT" data-v="${k}" ${ui.hilfe === k ? 'aria-current="true"' : ''}>${esc(n)}</button>`).join('');
  const [, titel, html] = HILFE.find(([k]) => k === ui.hilfe);
  $('hilfeText').innerHTML = `<h4 class="eh" style="font-size:18px">${esc(titel)}</h4>${html}`;
  for (const ziel of $('hilfeText').querySelectorAll('[data-hilfe]')) {
    const art = ziel.dataset.hilfe;
    ziel.outerHTML = art === 'tasten' ? `<p class="hint" style="margin-top:-4px">${MAC ? '⌘ ist die Befehlstaste.' : 'Strg ist die Steuerungstaste.'} Kürzel ohne Zusatztaste lassen sich unter <i>Einstellungen › Tastenkürzel</i> abschalten.</p>${tastenTabelle()}` : art === 'ki' ? hilfeKi() : hilfeSicherung();
  }
  hilfeLinks($('hilfeText'));
  $('hilfeText').scrollTop = 0;
  const d = $('hilfe'); if (!d.open) { d.showModal(); d.querySelector('.einst-n [aria-current]')?.focus(); }
}

/* ---------- Tastenkürzel ---------- */
document.addEventListener('keydown', ev => {
  if (ev.isComposing || ev.repeat && !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
  const tippen = !!ev.target.closest?.('input,textarea,select,[contenteditable]'), offen = $('dlg').open || $('einst').open || $('hilfe').open || $('cmdk').open;
  const a = aktionFuer(ev, {tippen, einfach: ui.tasten !== false});
  if (!a) return;
  if (a === 'suche') { ev.preventDefault(); if ($('hilfe').open) $('hilfe').close(); cmdkAuf(); return; }
  if (a === 'einst') { ev.preventDefault(); if ($('hilfe').open) $('hilfe').close(); $('einst').open ? $('einst').close() : einstAuf(); return; }
  if (a === 'sichern') { ev.preventDefault(); sbJetzt(); return; }
  if (a === 'hilfe') { if ($('cmdk').open || $('dlg').open) return; ev.preventDefault(); $('hilfe').open ? $('hilfe').close() : hilfeAuf(); return; }
  if (offen || drag) return;
  const v = view();
  if (['woche', 'planung', 'kalender', 'einrichtung'].includes(a)) { ev.preventDefault(); geh(a); return; }
  if (a.startsWith('klasse:')) {
    const n = Number(a.slice(7)), k = klassenSj(ui.sj)[n - 1];
    if (v === 'einrichtung' || (n === 0 ? v === 'planung' : !k)) return;
    ev.preventDefault(); ui.klasse = n === 0 ? '' : k.id; ui.fTh = ''; saveUi(); render(); return;
  }
  if ((a === 'vor' || a === 'zurueck') && v === 'woche') { ev.preventDefault(); ui.woche = add(wocheStart(), a === 'vor' ? 7 : -7); render(); return; }
  if (a === 'heute') {
    ev.preventDefault();
    if (v === 'planung') { const z = [...document.querySelectorAll('.seq tr[data-k]')].find(tr => tr.dataset.k.slice(0, 10) >= heute()); if (z) { z.scrollIntoView({block: 'center', behavior: 'smooth'}); z.classList.add('moved'); } return; }
    ui.woche = ''; geh('woche'); return;
  }
  if (a === 'termin') { ev.preventDefault(); geh('kalender', () => cmdTun('tmNeu')); }
});
async function themenImport(text) {
  let o; try { o = JSON.parse(text); } catch { toast('Das ist kein gültiger Export der Aufgabenwerkstatt.'); return; }
  const arr = Array.isArray(o) ? o : (findArr(o, 'themen') || []), auf = Array.isArray(o) ? [] : (findArr(o, 'aufgaben') || []);
  if (!arr.length && !auf.length) { toast('Im Export sind weder Lehrplanthemen noch Aufgaben.'); return; }
  let neu = 0, akt = 0, gleich = 0;
  for (const t of arr) {
    if (!t || !t.id || !t.titel) continue;
    const doc = {id: t.id, fach: t.fach, jgst: t.jgst, kurs: t.kurs, lernbereich: t.lernbereich || '', titel: t.titel, kompetenzen: t.kompetenzen || [], inhalte: t.inhalte || []}, alt = thema(t.id);
    if (alt && JSON.stringify({...alt, id: doc.id}) === JSON.stringify({...doc})) { gleich++; continue; }
    if (await put('themen', doc)) alt ? akt++ : neu++;
  }
  /* Material: neue und geänderte schreiben, in der Werkstatt gelöschte entfernen */
  let mN = 0, mA = 0, mW = 0;
  if (auf.length) {
    const docs = auf.map(matDoc).filter(Boolean), ids = new Set(docs.map(d => d.id)), jobs = [];
    for (const d of docs) { const alt = S.material.find(x => x.id === d.id); if (alt && JSON.stringify({...alt, id: d.id}) === JSON.stringify(d)) continue; jobs.push(() => put('material', d).then(ok => { if (ok) alt ? mA++ : mN++; })); }
    for (const m of S.material) if (!ids.has(m.id)) jobs.push(() => del('material', m.id).then(ok => { if (ok) mW++; }));
    for (let i = 0; i < jobs.length; i += 20) { if (jobs.length > 40) toast(`Material wird übernommen … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`); await Promise.all(jobs.slice(i, i + 20).map(f => f())); }
  }
  for (const x in cfgEdit) delete cfgEdit[x];
  if ($('thJson')) $('thJson').value = '';
  const teile = [];
  if (arr.length) teile.push(`Lehrplan: ${neu} neu, ${akt} aktualisiert${gleich ? ', ' + gleich + ' unverändert' : ''}`);
  if (auf.length) teile.push(`Material: ${mN} neu, ${mA} aktualisiert${mW ? ', ' + mW + ' entfernt' : ''}`);
  else teile.push('keine Aufgaben im Export (in der Werkstatt „Alles exportieren“ wählen)');
  toast(teile.join(' · ') + '.');
}
document.addEventListener('dragover', ev => { const z = ev.target.closest?.('#drop'); if (z) { ev.preventDefault(); z.classList.add('over'); } });
document.addEventListener('dragleave', ev => ev.target.closest?.('#drop')?.classList.remove('over'));
document.addEventListener('drop', async ev => { const z = ev.target.closest?.('#drop'); if (!z) return; ev.preventDefault(); z.classList.remove('over'); const f = ev.dataTransfer?.files?.[0]; if (f) themenImport(await f.text()); });
document.addEventListener('paste', ev => { if (ev.target.id !== 'thJson') return; setTimeout(() => themenImport(ev.target.value), 0); });
/* Hover-Tipp im Kalender: was an diesem Tag unterrichtet wird */
function tipHtml(d) {
  const sj = sjInfo(ui.sj), T = tage(sj), x = T[d] || {}, wt = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const kSel = klassenSj(ui.sj).find(k => k.id === ui.klasse), tt = termineSj(ui.sj).filter(t => (!kSel || betrifft(t, kSel)) && t.von <= d && (t.bis || t.von) >= d);
  const kopf = [x.n, ...tt.map(t => t.titel + (ARTEN[t.art]?.aus ? ' (Ausfall)' : ''))].filter(Boolean);
  const l = kTag[d] || [];
  const farbeIt = (k, it) => !it ? 'var(--line)' : it.typ === 'stoff' ? farbe(k, it.themaId) : it.typ === 'sa' ? 'var(--red)' : it.typ === 'ka' ? 'var(--amber)' : it.typ === 'uebung' ? 'var(--lime)' : 'var(--mut)';
  const li = l.map(({k, r, it}) => {
    const kl = kSel ? '' : kLabel(k) + ' · ';
    if (r.grund) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">fällt aus: ${esc(r.grund)}</div></div></li>`;
    if (it === undefined) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">Noch keine Sequenz geplant</div></div></li>`;
    if (!it) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">noch nicht verplant</div></div></li>`;
    const th = it.themaId ? thema(it.themaId) : null, art = it.typ === 'stoff' ? '' : (TYPEN[it.typ]?.n || '') + ': ';
    return `<li><i style="background:${farbeIt(k, it)}"></i><div><div class="st">${esc(kl + stdLabel(r))}${it.ex ? ' · <span class="ln0">Stegreifaufgabe möglich</span>' : ''}</div><div class="ti">${it.typ === 'sa' || it.typ === 'ka' ? '<span class="ln0">' + esc(art) + '</span>' : esc(art)}${esc(it.titel)}</div>${th && it.typ !== 'sa' && it.typ !== 'ka' ? `<div class="th">${esc(th.titel)}</div>` : ''}</div></li>`;
  }).join('');
  return `<h5>${esc(wt[wd(d)] + ', ' + langD(d))}</h5>${kopf.length ? `<div class="kn">${esc(kopf.join(' · '))}</div>` : ''}${li ? `<ul>${li}</ul>` : kopf.length ? '' : '<div class="kn">Kein Unterricht</div>'}`;
}
let tipD = '';
function tipZeig(el) {
  const d = el.dataset.d, tp = $('ktip'); if (!d) return;
  if (tipD !== d) { tp.innerHTML = tipHtml(d); tipD = d; }
  const r = el.getBoundingClientRect(), w = tp.offsetWidth, h = tp.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
  x = Math.max(12, Math.min(x, innerWidth - w - 12));
  if (y + h > innerHeight - 12) y = Math.max(12, r.top - h - 8);
  tp.style.left = x + 'px'; tp.style.top = y + 'px'; tp.classList.add('on');
}
const tipWeg = () => { $('ktip').classList.remove('on'); tipD = ''; };
document.addEventListener('mouseover', ev => { const el = ev.target.closest?.('#grid .dd[data-d]'); el ? tipZeig(el) : tipWeg(); });
document.addEventListener('focusin', ev => { const el = ev.target.closest?.('#grid .dd[data-d]'); el ? tipZeig(el) : tipWeg(); });
addEventListener('scroll', tipWeg, {passive: true});
const menusZu = keep => document.querySelectorAll('details.menu[open]').forEach(m => { if (m !== keep) m.open = false; });
const cfgNeu = k => { if ($('dlg').open && $('cfgBox')) { $('cfgBox').innerHTML = cfgInner(k); $('lnBox').innerHTML = lnInner(k); } else renderSequenz(); };
document.addEventListener('click', async ev => {
  menusZu(ev.target.closest('details.menu'));
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, v = b.dataset.v;
  if (b.closest('.pop') && !(act === 'kiAlle' && !b.dataset.sure)) menusZu();
  if (act === 'kl') { ui.klasse = v; ui.fTh = ''; render(); }
  else if (act === 'fTh') { ui.fTh = ui.fTh === v ? '' : v; renderSequenz(); }
  else if (act === 'ein') { ui.ein = v; if ($('dlg').open) closeDlg(); if ($('einst').open) $('einst').close(); if (view() === 'einrichtung') render(); }
  else if (act === 'cfgOpen') cfgOpen(pk());
  else if (act === 'theme') { ui.theme = v; saveUi(); darst_(); }
  else if (act === 'akzent') { ui.akzent = v; saveUi(); darst_(); }
  else if (act === 'akzFach') { ui.akzFach = {...(ui.akzFach || {}), [b.dataset.f]: v}; if (!v) delete ui.akzFach[b.dataset.f]; saveUi(); darst_(); anwenden(ui, document.documentElement, b.dataset.f); /* Vorschau */ }
  else if (act === 'zoom') { ui.zoom = groesse(v); saveUi(); darst_(); hoehe(); }
  else if (act === 'einst') einstAuf(v);
  else if (act === 'einstZu') $('einst').close();
  else if (act === 'es') { ui.es = v; saveUi(); renderEinst(); }
  else if (act === 'bkErSpaeter') { $('toast').hidden = true; }
  else if (act === 'bkErJetzt') { $('toast').hidden = true; einstAuf('daten'); }
  else if (act === 'kalHj') { ui.kalHj = v; renderKalender(); saveUi(); }
  else if (act === 'thOpen') { ui.ein = 'lehrplan'; closeDlg(); if ($('einst').open) $('einst').close(); location.hash = 'einrichtung'; render(); setTimeout(() => $('drop')?.scrollIntoView({block: 'center'}), 50); }
  else if (act === 'auf') { const tr = b.closest('tr'), auf = !offen.has(v); auf ? offen.add(v) : offen.delete(v); tr.classList.toggle('open', auf); b.setAttribute('aria-expanded', auf); }
  else if (act === 'alleAuf') { const k = pk(), ids = zuordnen(k, plan(k.id)).rows.filter(x => x.it).map(x => x.it.id); if (ids.some(id => !offen.has(id))) ids.forEach(id => offen.add(id)); else offen.clear(); renderSequenz(); }
  else if (act === 'lnAdd') { const k = pk(), c = cfgFuer(k); c.ln.push({id: newId('l'), typ: v, hj: Number(b.dataset.hj), wunsch: ''}); c.lnAuto = false; cfgNeu(k); }
  else if (act === 'lnDel') { const k = pk(), c = cfgFuer(k); c.ln.splice(Number(b.dataset.i), 1); c.lnAuto = false; cfgNeu(k); }
  else if (act === 'lnReset') { const k = pk(); cfgFuer(k).lnAuto = true; cfgNeu(k); }
  else if (act === 'cfgUp' || act === 'cfgDown') { const k = pk(), c = cfgFuer(k), i = Number(b.dataset.i), j = i + (act === 'cfgUp' ? -1 : 1); [c.themen[i], c.themen[j]] = [c.themen[j], c.themen[i]]; cfgNeu(k); }
  else if (act === 'sqGen') { const k = pk(); if (!k) return; if (plan(k.id) && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = plan(k.id).items.some(x => x.gehalten) ? 'Abgehakte Stunden gehen verloren. Trotzdem?' : 'Wirklich neu erzeugen?'; return; } merk(plan(k.id)); const p = erzeugen(k, cfgFuer(k)), war = plan(k.id)?.sync ? koppelText(plan(k.id)) : ''; if (war) { p.sync = null; const r = partner(plan(k.id)); if (r.length === 1) await put('plaene', {...r[0], sync: null}); } closeDlg(); if (await put('plaene', p)) { delete cfgEdit[k.id]; toast('Sequenz erzeugt: ' + p.items.length + (p.einheiten && hatDoppel(k) ? ' Einheiten.' : ' Stunden.') + (war ? ` Die Kopplung mit ${war} ist gelöst, bei Bedarf neu koppeln.` : '')); if (ki && ui.kiAuto !== false && !ctl) { await kiTitel(k, plan(k.id), true); } if (!ctl) await abdeckung(k); } }
  else if (act === 'itEdit') { const k = pk(); editItem(k, plan(k.id), v); }
  else if (act === 'ex') exportieren(v);
  else if (act === 'macOpen') macOpen();
  else if (act === 'ist') { const [kid, kk] = v.split(/\|(.+)/); ist(kid, kk, b.dataset.a); }
  else if (act === 'pufNutz') pufNutz(v);
  else if (act === 'ausPuf') { const [kid, id] = v.split('|'); $('toast').hidden = true; pufferNutzen(kid, id); }
  else if (act === 'vtStunde') vtStundeDlg(v);
  else if (act === 'koppeln') { const k = pk(); if (k) koppelnDlg(k); }
  else if (act === 'entkoppeln') { const k = pk(); if (k) entkoppeln(k); }
  else if (act === 'ferOH') ferOH();
  else if (act === 'wRasterPdf') wocheRasterPdf(wocheStart());
  else if (act === 'seqVon') { const k = pk(); if (k) { closeDlg(); seqUebernehmenDlg(k); } }
  else if (act === 'wRaster') { ui.wRaster = v; renderWoche(); saveUi(); }
  else if (act === 'wVoll') { ui.wVoll = v; renderWoche(); saveUi(); scrollTo({top: 0}); }
  else if (act === 'mat' || act === 'haEdit') { const {k, r} = stundeVon(v); if (!r?.it) return; const p = plan(k.id);
    if (act === 'mat') await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, mat: !x.mat} : x), r.it.mat ? 'Als nicht vorbereitet markiert.' : 'Als vorbereitet markiert.');
    else openForm('Hausaufgabe · ' + kLabel(k) + ', ' + kurzD(r.d), [{k: 'ha', l: 'Hausaufgabe bis zur nächsten Stunde (leer lassen zum Entfernen)', t: 'area'}], {ha: r.it.ha || ''}, async f => { await planSetzen(plan(k.id), plan(k.id).items.map(x => x.id === r.it.id ? {...x, ha: f.ha.trim()} : x), f.ha.trim() ? 'Hausaufgabe gespeichert. Sie erscheint in der nächsten Stunde.' : 'Hausaufgabe entfernt.'); }); }
  else if (act === 'todoAdd') todoNeu();
  else if (act === 'todoDel') { const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id); if (d) await put('einstellungen', {...d, items: d.items.filter(x => x.id !== v)}); }
  else if (act === 'alleAb') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alle abhaken?'; return; } const ks = klassenSj(ui.sj); alleAb(v ? [v] : (ui.klasse ? [ui.klasse] : ks.map(k => k.id))); }
  else if (act === 'wk') { ui.woche = v === '0' ? '' : add(wocheStart(), Number(v) * 7); render(); }
  else if (act === 'matZeig') matZeig(v);
  else if (act === 'verlauf') verlaufDlg(v);
  else if (act === 'lnBau') lnBau(v);
  else if (act === 'ichKann') ichKannDlg(v);
  else if (act === 'ichKannPdf') ichKannPdf(v);
  else if (act === 'ichKannTxt') { closeDlg(); kopieren(ichKannText(v), 'Checkliste'); }
  else if (act === 'spiral') spiralKi(v, b);
  else if (act === 'lnAuto') { lnAuto(); lnDlgRender(); }
  else if (act === 'lnSave') lnSpeichern();
  else if (act === 'lnPdf') { await lnSpeichern(true); lnPdf(v); }
  else if (act === 'lnKopie') { await lnSpeichern(true); kopieren(lnText(v), 'Aufgaben'); }
  else if (act === 'ankKopie') { const {k, r} = stundeVon(v); if (r?.it) kopieren(ankText(k, r), 'Ankündigung'); }
  else if (act === 'fb') { const {k, r} = stundeVon(v); if (!r?.it) return; const p = plan(k.id), a = b.dataset.a;
    if (a === 'notiz') openForm('Rückmeldung zur Stunde', [{k: 'fbNotiz', l: 'Was soll nächstes Jahr anders laufen?', t: 'area'}], {fbNotiz: r.it.fbNotiz || ''}, async f => { await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, fbNotiz: f.fbNotiz.trim()} : x), 'Rückmeldung gespeichert.'); });
    else await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, fb: x.fb === a ? '' : a} : x), 'Rückmeldung gespeichert. Sie erscheint, wenn du die Sequenz nächstes Jahr übernimmst.'); }
  else if (act === 'ergebnis') ergebnisDlg(v);
  else if (act === 'vertretung') vertretungDlg(v);
  else if (act === 'vertPdf') vertretungPdf(v);
  else if (act === 'verlaufNeu') verlaufErzeugen(v);
  else if (act === 'verlaufKopie') { const {r} = stundeVon(v); if (r?.it?.verlauf) kopieren(verlaufText(r.it), 'Stundenverlauf'); }
  else if (act === 'itEditV') { const {k, r} = stundeVon(v); if (r?.it) editItem(k, plan(k.id), r.it.id); }
  else if (act === 'wDruck') wocheDruck(wocheStart());
  else if (act === 'matKopie') { const m = matById(v); if (m) { closeDlg(); kopieren(m.text, 'Aufgabentext'); } }
  else if (act === 'matWahl') { const {k, r} = stundeVon(v); if (r?.it) matWahl(k, plan(k.id), r.it); }
  else if (act === 'cmdk') cmdkAuf();
  else if (act === 'kbIt') { const {r} = stundeVon(v); if (r?.it) kopieren(kbText(r.it), 'Stundenthema'); }
  else if (act === 'kbTag') kopieren(wocheText(wocheStart(), v), 'Klassenbuch-Text');
  else if (act === 'kbWoche') kopieren(wocheText(wocheStart()), 'Wochenübersicht');
  else if (act === 'macGo') macGo();
  else if (act === 'copyExp') { try { await navigator.clipboard.writeText($('expTxt').value); toast('Kopiert.'); } catch { $('expTxt').select(); toast('Bitte mit Strg+C kopieren.'); } }
  else if (act === 'kiThema') { const k = pk(); kiTitel(k, plan(k.id), true, v); }
  else if (act === 'kiTitel' || act === 'kiAlle') { const k = pk(); if (act === 'kiAlle' && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alle überschreiben?'; return; } kiTitel(k, plan(k.id), act === 'kiAlle'); }
  else if (act === 'undo') rueckgaengig();
  else if (act === 'abd') abdeckung(pk(), true);
  else if (act === 'kiStop') ctl?.abort();
  else if (act === 'thImport') themenImport($('thJson').value);
  else if (act.startsWith('pl:')) platform.aktion(act, {toast, neu: () => { $('platOpt').innerHTML = platform.einstellungenHtml(); }});
  else if (act === 'bkExport') bkExport();
  else if (act === 'sbJetzt') sbJetzt();
  else if (act === 'sbHol') sbHol(v);
  else if (act === 'sbHolOk') sbHolOk(b);
  else if (act === 'sbDl') sbDl(v);
  else if (act === 'hilfe') $('hilfe').open ? $('hilfe').close() : hilfeAuf(v);
  else if (act === 'hilfeT') hilfeAuf(v);
  else if (act === 'hilfeGeh') { ev.preventDefault(); hilfeGeh(v); }
  else if (act === 'hilfeZu') $('hilfe').close();
  else if (act === 'bkRestore') bkRestore(b);
  else if (act === 'tag') editTermin(null, {von: v, art: 'tag'});
  else if (act === 'klNeu') editKlasse(null);
  else if (act === 'klEdit') editKlasse(S.klassen.find(k => k.id === v));
  else if (act === 'klKal') { ui.klasse = v; location.hash = 'kalender'; }
  else if (act === 'klPlan') { ui.klasse = v; location.hash = 'planung'; }
  else if (act === 'klCopy') klassenKopieren();
  else if (act === 'lstNeu') lstEdit(v, null);
  else if (act === 'lstEdit') lstEdit(v, Number(b.dataset.i));
  else if (act === 'tmNeu') editTermin(null);
  else if (act === 'tmEdit') editTermin(S.termine.find(t => t.id === v));
  else if (act === 'preset') { const [art, titel, tage] = PRESETS[Number(b.dataset.i)]; let von = heute(); while (wd(von) > 5) von = add(von, 1); editTermin(null, {art, titel, von, bis: tage > 1 ? add(von, tage - 1) : ''}); }
  else if (act === 'rgNeu') editRegel(null);
  else if (act === 'rgEdit') editRegel(S.regeln.find(r => r.id === v));
  else if (act === 'rgStd') { for (const r of STD_REGELN) await put('regeln', {id: newId('r'), ...r}); toast('Vorschläge angelegt. Bitte prüfen.'); }
  else if (act === 'ferNeu') { const s = sjInfo(ui.sj); await sjSpeichern({ferien: [...s.ferien, {n: 'Zusätzlich frei', von: s.start, bis: s.start}]}); }
  else if (act === 'ferDel') { const s = sjInfo(ui.sj); await sjSpeichern({ferien: s.ferien.filter((_, i) => i !== Number(b.dataset.i))}); }
  else if (act === 'sjReset') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich zurücksetzen?'; return; } delete b.dataset.sure; b.textContent = 'Amtliche Termine wiederherstellen'; if (S.schuljahre.find(x => x.id === ui.sj)) await del('schuljahre', ui.sj); toast('Amtliche Termine wiederhergestellt.'); }
});
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('td[data-act]')) { ev.preventDefault(); ev.target.click(); } });
let tippT;
document.addEventListener('input', ev => { if (ev.target.id === 'tmQ') { clearTimeout(tippT); tippT = setTimeout(() => { ui.tmQ = ev.target.value; renderTermine(); }, 150); } });
async function todoNeu() { const inp = $('todoNeu'), t = inp?.value.trim(); if (!t) return; const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id) || {id, items: []}; await put('einstellungen', {...d, items: [...(d.items || []), {id: newId('t'), t, done: false}]}); setTimeout(() => $('todoNeu')?.focus(), 50); }
document.addEventListener('keydown', ev => { if (ev.target.id === 'todoNeu' && ev.key === 'Enter') { ev.preventDefault(); todoNeu(); } });
document.addEventListener('change', async ev => {
  if (ev.target.dataset?.todo) { const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id); if (d) await put('einstellungen', {...d, items: d.items.map(x => x.id === ev.target.dataset.todo ? {...x, done: ev.target.checked} : x)}); return; }
  if (ev.target.dataset?.todoAuto) { const d = S.einstellungen.find(x => x.id === 'todoAuto') || {id: 'todoAuto', done: {}}; await put('einstellungen', {...d, done: {...d.done, [ev.target.dataset.todoAuto]: ev.target.checked}}); return; }
  if (ev.target.dataset?.uiopt) { const t = ev.target, k = t.dataset.uiopt; ui[k] = t.type === 'checkbox' ? t.checked : ['bkErinnern', 'bkAuto', 'bkBehalten'].includes(k) ? Number(t.value) || 0 : t.value; saveUi();
    if (k === 'ruhig') darst_(); else if (k === 'wVoll' && view() === 'woche') renderWoche(); else if (k === 'bkErinnern' || k === 'bkAuto') renderEinst(); else if (k === 'bkBehalten') sbAufraeumen();
    toast(k === 'start' ? 'Gilt beim nächsten Öffnen.' : 'Gespeichert.'); return; }
  if (ev.target.dataset?.plchg) { platform.aktion(ev.target.dataset.plchg, {toast, neu: () => { $('platOpt').innerHTML = platform.einstellungenHtml(); }}); return; }
  if (ev.target.dataset?.ui === 'kiAuto') { ui.kiAuto = ev.target.checked; saveUi(); document.querySelectorAll('[data-ui=kiAuto]').forEach(x => x.checked = ev.target.checked); return; }
  if (ev.target.closest?.('#macForm')) { macInfo(); return; }
  const t = ev.target;
  if (t.id === 'thFile' && t.files[0]) { themenImport(await t.files[0].text()); t.value = ''; }
  if (t.id === 'bkFile' && t.files[0]) { bkPruefen(await t.files[0].text()); t.value = ''; }
  if (t.id === 'selSj') { ui.sj = t.value; ui.klasse = ''; t.blur(); render(); }
  if (t.id === 'tmArt') { ui.tmArt = t.value; renderTermine(); }
  if (t.dataset.sjf && t.value) await sjSpeichern({[t.dataset.sjf]: t.value});
  if (t.dataset.fer !== undefined) { const s = sjInfo(ui.sj), f = s.ferien.map(x => ({...x})); f[Number(t.dataset.fer)][t.dataset.f] = t.value; await sjSpeichern({ferien: f}); }
  if (t.dataset.ft) { const s = sjInfo(ui.sj); await sjSpeichern({aus: t.checked ? s.aus.filter(d => d !== t.dataset.ft) : [...s.aus, t.dataset.ft]}); }
  if (t.dataset.ln) { const k = pk(), c = cfgFuer(k), x = c.ln[Number(t.dataset.i)]; c.lnAuto = false; if (t.dataset.ln === 'typ') x.typ = t.value; else { x.wunsch = t.value; if (t.value) x.hj = t.value <= sjInfo(k.sj).hj ? 1 : 2; } cfgNeu(k); }
  if (t.dataset.cfg) { const k = pk(), c = cfgFuer(k); if (t.dataset.cfg === 'uebung') c.uebung = t.checked; else if (t.dataset.cfg === 'on') c.themen[Number(t.dataset.i)].on = t.checked; else c.themen[Number(t.dataset.i)].std = Math.max(1, Number(t.value) || 1); cfgNeu(k); }
  if (t.dataset.zt) { const z = zeiten(); if (t.dataset.zt === 'dauer') z.dauer = Number(t.value) || 45; else if (/^\d{1,2}:\d{2}$/.test(t.value)) z.beginn[Number(t.dataset.zt)] = t.value.padStart(5, '0'); else { toast('Bitte Uhrzeit als hh:mm eingeben.'); return; } await put('einstellungen', {id: 'zeiten', ...z}); toast('Gespeichert.'); }
  if (t.dataset.ag) { await put('einstellungen', {...allg(), id: 'allg', [t.dataset.ag]: t.type === 'checkbox' ? t.checked : Number(t.value) || 0}); toast(t.dataset.ag === 'doppel' ? (t.checked ? 'Doppelstunden zählen jetzt als eine Einheit.' : 'Jede Stunde wird einzeln geplant.') + ' Sequenzen bitte neu erzeugen.' : t.dataset.ag.startsWith('f_') ? (t.checked ? 'Eingeblendet.' : 'Ausgeblendet.') : 'Gespeichert.'); }
});
window.addEventListener('hashchange', () => { menusZu(); render(); });
$('dlg').addEventListener('close', () => render());
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') menusZu(); });
$('einst').addEventListener('click', ev => { if (ev.target === $('einst')) $('einst').close(); }); /* Klick neben das Menü schließt es */
$('hilfe').addEventListener('click', ev => { if (ev.target === $('hilfe')) $('hilfe').close(); });
$('einst').addEventListener('close', () => { saveUi(); render(); });

/* ---------- Start ---------- */
let ohGestartet = false;
render();
(async () => {
  /* Plattform-Adapter: Claude-Artifact heute, später Tauri und Browser (PWA) */
  const {store: db, ai: sm, files: dl} = await platform.init();
  ki = sm || null; downloads = dl || null;
  let timer;
  const onChange = () => { if (loaded.size === COLL.length) { clearTimeout(timer); if (!sbGestartet) setTimeout(sbStart, 1500); if (!ohGestartet) { ohGestartet = true; setTimeout(ferienAuto, 4000); } $('state').textContent = 'Synchronisiert'; $('state').title = 'Mit der Datenbank synchronisiert'; $('state').className = 'state ok'; } if (!$('dlg').open && !drag) render(); };
  if (db) {
    store = dbStore(db, onChange, e => { clearTimeout(timer); $('state').textContent = 'Datenbank nicht erreichbar (' + (e?.code || 'Fehler') + ')'; $('state').className = 'state err'; });
    timer = setTimeout(() => { $('state').textContent = 'Datenbank antwortet noch nicht'; }, 10000);
  } else { store = memStore(render); $('state').textContent = 'Ohne Datenbank: Änderungen bleiben nur bis zum Schließen'; $('state').className = 'state err'; }
  store.start();
  platform.start({toast});
  if (sicherungFaellig(ui, heute())) setTimeout(() => { ui.bkErinnert = heute(); saveUi();
    const t = $('toast'); t.innerHTML = `<span>${ui.bkLetzt ? 'Deine letzte Datensicherung ist vom ' + esc(kurzD(ui.bkLetzt)) + '.' : 'Du hast noch keine Datensicherung heruntergeladen.'}</span><button class="tbtn" data-act="bkErJetzt">Jetzt sichern</button><button class="tbtn" data-act="bkErSpaeter">Später</button>`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 12000); }, 2500);
})();
