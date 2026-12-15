/* Sequenzplaner – Einstellungen (Zahnrad) (aus app.js ausgelagert) */
import {MONLANG, P, heute, langD} from '../core/datum.js';
import {ERINNERN, STARTS} from '../core/einstellungen.js';
import {hjZeitraum, imHalbjahr, kurzDatumZ, monatsListe, relativ, tagMarkierung, wochenRaster} from '../core/kalender.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {lehrplanGruppen} from '../core/lehrplan.js';
import {zuordnen} from '../core/sequenz.js';
import {betrifft, klassenSj, stunden, termineSj} from '../core/stunden.js';
import {COLL, S, allg, listen, plan} from '../core/zustand.js';
import {platform} from '../platform/index.js';
import {abglOrdnerNamen, abglStatus} from './abgleich.js';
import {darst_} from './ansichten.js';
import {lpWahl, renderTermine} from './einrichtung.js';
import {lvInfo, lvKlick, lvKnoepfe} from './lehrplan-verwalten.js';
import {$, ES, FUNKTIONEN, an, app, esc, kLabel, opts, ui} from './helfer.js';
import {menusZu, tastenTabelle} from './hilfe-tasten.js';
import {zeiten} from './planung.js';
import {BK_NAMEN, sbRender} from './sicherung.js';
import {MAC} from './suche.js';

/* ---------- Einstellungen (Zahnrad) ---------- */
export function einstAuf(bereich) {
  menusZu(); if ($('cmdk').open) $('cmdk').close();
  if (bereich) ui.es = bereich;
  renderEinst();
  const d = $('einst'); if (!d.open) d.showModal();
  d.querySelector(`.einst-n [aria-current]`)?.focus();
}
export function renderEinst() {
  const pl = platform.einstellungenHtml(), bereiche = ES.filter(([k]) => k !== 'app' || pl);
  if (!bereiche.some(([k]) => k === ui.es)) ui.es = 'darst';
  $('einstNav').innerHTML = bereiche.map(([k, n]) => `<button type="button" data-act="es" data-v="${k}" ${ui.es === k ? 'aria-current="true"' : ''}>${esc(n)}</button>`).join('');
  document.querySelectorAll('#einst .es').forEach(x => x.classList.toggle('on', x.dataset.es === ui.es));
  darst_();
  const a = allg();
  if (pl && !$('platOpt').contains(document.activeElement)) $('platOpt').innerHTML = pl;
  $('startOpt').innerHTML = STARTS.map(([v, n]) => `<label class="sw"><input type="radio" name="start" data-uiopt="start" value="${v}" ${(ui.start || '') === v ? 'checked' : ''}> ${esc(n)}</label>`).join('');
  $('bkErOpt').innerHTML = `<select data-uiopt="bkErinnern" aria-label="An die Sicherung erinnern">${opts(ERINNERN, Number(ui.bkErinnern) || 0)}</select><p class="hint" style="margin:6px 0 0">${ui.bkLetzt ? 'Letzte heruntergeladene Sicherung von diesem Gerät: ' + esc(langD(ui.bkLetzt)) + '.' : 'Von diesem Gerät wurde noch keine Sicherung heruntergeladen.'} Die Erinnerung gilt der Datei zum Herunterladen, die automatischen Sicherungsstände oben laufen davon unabhängig.</p>`;
  sbRender();
  $('tastenOpt').innerHTML = `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-uiopt="tasten" ${ui.tasten !== false ? 'checked' : ''}><span>Kürzel ohne Zusatztaste verwenden<br><span class="hint">W, P, K, E, Zahlen, Pfeiltasten, T, N und /. Aus, falls du oft versehentlich springst. Kürzel mit ${MAC ? '⌘' : 'Strg'} und ? gelten immer.</span></span></label>${tastenTabelle()}`;
  $('abglInfo').textContent = abglStatus();
  $('abglAutoOpt').innerHTML = platform.abgleichDatei ? `<label class="chk" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-uiopt="abglAuto" ${ui.abglAuto ? 'checked' : ''}><span>Automatisch abgleichen (beim Start, nach Änderungen und beim Zurückkehren zur App)</span></label>
    <p class="hint" style="margin:6px 0 0">Ordner: ${esc(abglOrdnerNamen())} <button class="btn sm" type="button" data-act="abglOrdner">Ordner wählen …</button></p>` : '';
  $('bkInfo').textContent = 'Aktuell: ' + COLL.map(c => `${S[c].length} ${BK_NAMEN[c] || c}`).join(', ') + '.';
  $('planOpt').innerHTML = `<label class="sw"><input type="checkbox" data-ag="doppel" ${a.doppel !== false ? 'checked' : ''}> Doppelstunden als eine Einheit planen</label>
    <p class="hint" style="margin:0">Zwei direkt aufeinanderfolgende Stunden einer Klasse am selben Tag bekommen ein gemeinsames Stundenthema, werden zusammen verschoben und zählen als ein Termin. Bestehende Sequenzen danach neu erzeugen.</p>` +
    (app.ki ? `<label class="sw" style="margin-top:8px"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> Beim Erzeugen gleich Stundenthemen und Lernziele mit KI formulieren</label>` : '');
  $('funkOpt').innerHTML = FUNKTIONEN.map(([f, n, h]) => `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-ag="f_${f}" ${an(f) ? 'checked' : ''}><span>${esc(n)}<br><span class="hint">${esc(h)}</span></span></label>`).join('');
  const z = zeiten();
  if (!$('zeitForm').contains(document.activeElement)) $('zeitForm').innerHTML = z.beginn.map((b, i) => `<div><label class="lbl" for="zt-${i}">${i + 1}. Stunde</label><input type="text" inputmode="numeric" pattern="[0-9]{1,2}:[0-9]{2}" id="zt-${i}" data-zt="${i}" value="${esc(b)}"></div>`).join('') + `<div><label class="lbl" for="zt-dauer">Dauer (min)</label><input type="number" id="zt-dauer" data-zt="dauer" value="${z.dauer}"></div>`;
}
export function renderLehrplan() {
  lpListe();
  const zahl = {}; for (const t of S.themen) { const x = t.fach + ' ' + t.jgst; zahl[x] = (zahl[x] || 0) + 1; }
  $('thInfo').textContent = (S.themen.length ? `${S.themen.length} Themen vorhanden: ` + Object.entries(zahl).sort().map(([x, n]) => `${x} (${n})`).join(', ') + '.' : 'Noch keine Lehrplanthemen vorhanden.') + (S.material.length ? ` ${S.material.length} Aufgaben als Material.` : ' Noch kein Material eingespielt.');
  for (const [art, box] of [['faecher', 'lstFaecher'], ['kurse', 'lstKurse']]) {
    const arr = listen()[art];
    $(box).innerHTML = '<table class="t"><tbody>' + arr.map((x, i) => `<tr><td><strong>${esc(x.n)}</strong><br><span class="hint">Kürzel: ${esc(x.k)}</span></td><td class="n"><button class="btn sm" data-act="lstEdit" data-v="${art}" data-i="${i}">Ändern</button></td></tr>`).join('') + '</tbody></table>';
  }
}

export let kTag = {};
/* CSS-Klasse der Tageskachel je Art (Farben und Schraffur stehen in app.css) */
const KACHEL = {unterricht: 'u', ausfall: 'aus', ferien: 'fe', feiertag: 'ft', schultag: 'sch', frei: 'vor'};
/* Tageskachel: Zahl oben links, Beschriftung und Stunden darunter, Punkt für den Leistungsnachweis. Screenreader hört das Label. */
function tagKachel(mk, d, heuteTag = false) {
  const inner = `<span class="n">${P(d).getDate()}</span>${mk.caption ? `<span class="cap">${esc(mk.caption)}</span>` : ''}`
    + (mk.art === 'unterricht' ? `<span class="c">${mk.std} Std.${mk.ausStd ? ` <span class="aus">−${mk.ausStd}</span>` : ''}</span>` : mk.art === 'ausfall' ? `<span class="c aus">${mk.ausStd} Std.</span>` : '')
    + (mk.lnTyp ? `<i class="lnp ${mk.lnTyp}" aria-hidden="true"></i>` : '');
  const cls = `dd ${KACHEL[mk.art]}${heuteTag ? ' heute' : ''}`, label = heuteTag ? 'Heute, ' + mk.label : mk.label;
  return mk.art === 'frei' ? `<span class="${cls}" data-d="${d}" aria-hidden="true">${inner}</span>`
    : `<button type="button" class="${cls}" data-act="tag" data-v="${d}" data-d="${d}" aria-label="${esc(label)}">${inner}</button>`;
}
export function renderKalender() {
  const sj = sjInfo(ui.sj), T = tage(sj), ks = klassenSj(ui.sj), hjF = ui.kalHj || '', heuteD = heute();
  const kSel = ks.find(k => k.id === ui.klasse), sel = kSel ? [kSel] : ks;
  /* Kopf: Überschrift und Zeitraum links, Klassenwahl rechts (Alle Klassen, dann jede Klasse) */
  $('kTitel').textContent = kSel ? kLabel(kSel) : 'Alle Klassen';
  $('kEyebrow').textContent = 'Kalender · Schuljahr ' + sjLabel(ui.sj);
  const [von, bis] = hjZeitraum(sj, hjF);
  $('kSub').textContent = `${langD(von)} bis ${langD(bis)} · Zwischenzeugnis am ${langD(sj.hj)}`;
  $('kKlassen').hidden = !ks.length;
  $('kKlassen').innerHTML = [['', 'Alle Klassen'], ...ks.map(k => [k.id, kLabel(k)])].map(([v, t]) => `<button type="button" class="chip" data-act="kl" data-v="${esc(v)}" aria-pressed="${(ui.klasse || '') === v}">${esc(t)}</button>`).join('');
  $('kHj').innerHTML = [['', 'Ganzes Jahr'], ['1', '1. Halbjahr'], ['2', '2. Halbjahr']].map(([v, t]) => `<button type="button" data-act="kalHj" data-v="${v}" aria-pressed="${hjF === v}">${t}</button>`).join('');
  const tm = termineSj(ui.sj).filter(t => !kSel || betrifft(t, kSel));
  /* Stunden je Tag: Unterricht, und Ausfall mit Grund */
  const std = {}, aus = {}, grund = {};
  for (const k of sel) for (const s of stunden(k, sj, T)) {
    if (!s.grund) { std[s.d] = (std[s.d] || 0) + s.len; continue; }
    aus[s.d] = (aus[s.d] || 0) + s.len;
    (grund[s.d] || (grund[s.d] = new Set())).add(s.grund);
  }
  /* Leistungsnachweise je Tag, Stunden mit Thema für den Hover-Tipp */
  const lnTag = {};
  kTag = {};
  for (const k of sel) { const p = plan(k.id); const rs = p ? [...zuordnen(k, p).rows, ...stunden(k, sj, T).filter(s => s.grund)] : stunden(k, sj, T); for (const r of rs) (kTag[r.d] || (kTag[r.d] = [])).push({k, r, it: p ? r.it || null : undefined}); }
  for (const l of Object.values(kTag)) l.sort((a, b) => a.r.std - b.r.std);
  for (const k of sel) { const p = plan(k.id); if (!p) continue; const {rows} = zuordnen(k, p); for (const r of rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka' || r.it.ex)) (lnTag[r.d] || (lnTag[r.d] = [])).push({typ: r.it.typ === 'stoff' ? 'ex' : r.it.typ, t: (sel.length > 1 ? kLabel(k) + ': ' : '') + (r.it.typ === 'stoff' ? 'Stegreifaufgabe möglich' : r.it.titel.replace(/ \(.*$/, ''))}); }
  /* Monatskacheln, nach Halbjahr gefiltert */
  let h = '';
  for (const m of monatsListe(sj).filter(x => imHalbjahr(x, hjF))) {
    const p = P(m), id = 'mon-' + m.slice(0, 7);
    let g = ['Mo', 'Di', 'Mi', 'Do', 'Fr'].map(w => `<span class="wh" aria-hidden="true">${w}</span>`).join(''), sum = 0;
    for (const w of wochenRaster(m)) for (const d of w.tage) {
      if (!d) { g += '<span class="dd leer" aria-hidden="true"></span>'; continue; }
      const mk = tagMarkierung(d, T[d] || {t: 'vor', n: ''}, {std: std[d] || 0, ausStd: aus[d] || 0, ausGrund: [...(grund[d] || [])], termine: tm.filter(t => t.von <= d && (t.bis || t.von) >= d).map(t => t.titel), leistung: lnTag[d] || []});
      sum += mk.std;
      g += tagKachel(mk, d, d === heuteD);
    }
    /* Der Monatsname öffnet später die Einzelansicht des Monats */
    h += `<article class="mon"><header class="monh"><button type="button" class="monname" id="${id}" data-act="kalMonat" data-v="${m}">${MONLANG[p.getMonth()]}</button><span class="monsum">${sum} Std.</span></header><div class="mg">${g}</div></article>`;
  }
  $('grid').innerHTML = h;
  /* Als Nächstes: Ferien, Feiertage, Termine und Leistungsnachweise ab heute */
  const ab = heuteD < sj.start ? sj.start : heuteD, nx = [];
  for (const f of sj.ferien) if (f.von >= ab) nx.push([f.von, f.n, relativ(f.von, heuteD)]);
  for (const f of sj.ft) if (f.aktiv && f.d >= ab && T[f.d]?.t === 'ft') nx.push([f.d, f.n, 'Feiertag']);
  for (const t of tm) if ((t.bis || t.von) >= ab) nx.push([t.von, t.titel, relativ(t.von, heuteD)]);
  for (const [d, lt] of Object.entries(lnTag)) if (d >= ab) for (const l of lt) if (l.typ !== 'ex') nx.push([d, l.t, relativ(d, heuteD)]);
  nx.sort((a, b) => a[0].localeCompare(b[0]));
  $('kNext').innerHTML = nx.slice(0, 5).map(([d, t, r]) => `<li><time datetime="${d}">${kurzDatumZ(d)}</time><span class="t">${esc(t)}</span><span class="s">${esc(r)}</span></li>`).join('') || '<li class="hint">Nichts mehr in diesem Schuljahr.</li>';
  renderTermine();
}

/* Liste der gespeicherten Lehrpläne zum Auswählen und Weitergeben */
function lpListe() {
  const box = $('lpListe'); if (!box) return;
  const g = lehrplanGruppen(S.themen), L = listen(), nm = (a, k) => (a.find(x => x.k === k) || {}).n || k;
  for (const k of [...lpWahl]) if (!g.some(x => x.key === k)) lpWahl.delete(k);
  box.innerHTML = g.length ? g.map(x => {
    const i = lvInfo(x.key), kl = i.klassen.length ? ` · genutzt von ${esc(i.klassen.join(', '))}` : '';
    return `<div class="lpzr"><label class="chk lpz"><input type="checkbox" data-lpw="${esc(x.key)}" ${lpWahl.has(x.key) ? 'checked' : ''}><span><b>${esc(nm(L.faecher, x.fach))} · Jahrgangsstufe ${esc(x.jgst)}${x.kurs ? ' · ' + esc(nm(L.kurse, x.kurs)) : ''}</b><br><span class="hint">${x.n} ${x.eigen ? (x.n === 1 ? 'Thema' : 'Themen') : (x.n === 1 ? 'Lernbereich' : 'Lernbereiche')}${x.std ? `, zusammen ca. ${x.std} Std.` : ''}${x.eigen ? ` · davon ${x.eigen} selbst eingetragen` : ''}${kl}</span></span></label>${i.lernbereiche ? lvKnoepfe(x.key) : ''}</div>`;
  }).join('')
    : '<p class="hint" style="margin:0">Noch keine Lehrpläne gespeichert. Mit „Lehrplan einfügen …“ geht es los.</p>';
  box.onclick = ev => lvKlick(ev, lpListe);
  const wand = g.filter(x => x.eigen);
  if (wand.length) box.insertAdjacentHTML('beforeend', `<div class="lpstat" style="margin-top:10px"><p class="hint" style="margin:0 0 6px">Selbst eingetragene Themen kannst du als Lehrplan übernehmen, wenn sie einer sind. Sie lassen sich dann wie die anderen Lehrpläne auswählen und weitergeben.</p>${wand.map(x => `<button type="button" class="btn sm" data-act="lpWandeln" data-v="${esc(x.key)}">${esc(nm(L.faecher, x.fach))} ${esc(x.jgst)}${x.kurs ? ' · ' + esc(nm(L.kurse, x.kurs)) : ''}: ${x.eigen} ${x.eigen === 1 ? 'Thema' : 'Themen'} als Lehrplan übernehmen</button>`).join(' ')}</div>`);
  const n = lpWahl.size, aus = n ? '' : ' disabled';
  $('lpAkt').innerHTML = g.length ? `<button class="btn sm" type="button" data-act="lpAlle">${n === g.length ? 'Auswahl aufheben' : 'Alle auswählen'}</button>
    <button class="btn pri" type="button" data-act="lpExp" data-v="datei"${aus}>${n ? `${n} ${n === 1 ? 'Lehrplan' : 'Lehrpläne'} als Datei speichern` : 'Als Datei speichern'}</button>
    <button class="btn" type="button" data-act="lpExp" data-v="kopie"${aus}>Text kopieren</button>` : '';
}
