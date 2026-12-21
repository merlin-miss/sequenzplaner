/* Sequenzplaner – Einrichtung: Klassen, Termine, Regeln, Schuljahr und Ferienabgleich (aus app.js ausgelagert) */
import {OH_URL, angleichen, ferienAusOH, ferienUnterschiede, ohZeitraum, partner, sjAusFerien} from '../core/alltag.js';
import {TAGE, add, heute, key, kurzD, langD, newId, sumL, tageZw} from '../core/datum.js';
import {wochentagDatum} from '../core/kalender.js';
import {sjAktuell, sjId, sjInfo, sjLabel, sjListe, tage} from '../core/schuljahr.js';
import {parseThemen} from '../core/fachvorlagen.js';
import {lehrplanKopf, lehrplanLage, lehrplanVonLink, lehrplanPaket, lehrplanPasst, eigeneAlsLehrplan, istLehrplan, lehrplanPrompt, lehrplanThemen, lpSchluessel, lehrplanUebersicht, parseLehrplan} from '../core/lehrplan.js';
import {faecherDerRegeln, regelDoppelt, regelnFiltern, regelnNachFach} from '../core/lnregeln.js';
import {themenFuer_, zuordnen} from '../core/sequenz.js';
import {betrifft, klassenSj, stunden, termineSj} from '../core/stunden.js';
import {ARTEN, S, allg, listen, plan} from '../core/zustand.js';
import {AMTLICH} from '../data/ferien-by.js';
import {platform} from '../platform/index.js';
import {speichern} from './export.js';
import {$, PRESETS, an, esc, fachName, kLabel, kursName, norm, opts, saveUi, toast, ui} from './helfer.js';
import {openForm} from './ical.js';
import {cfgEdit} from './planung.js';
import {PALETTE_NAMEN} from '../core/planung-farben.js';
import {KURZ_MAX} from '../core/lernbereich.js';
import {del, fixAbbild, put} from './speicher.js';
import {merk} from './verschieben.js';

/* ----- Klassen ----- */
function miniPlan(k) {
  const has = (t, s) => (k.slots || []).some(x => x.tag === t && x.std === s);
  const maxS = Math.max(6, ...(k.slots || []).map(s => s.std));
  let h = '<div class="mini"><b></b>' + [1, 2, 3, 4, 5].map(t => `<b>${TAGE[t]}</b>`).join('');
  for (let s = 1; s <= maxS; s++) h += `<b>${s}.</b>` + [1, 2, 3, 4, 5].map(t => `<span class="${has(t, s) ? 'on' : ''}"></span>`).join('');
  return h + '</div>';
}
export function renderKlassen() {
  $('klTitel').textContent = 'Klassen und Kurse ' + sjLabel(ui.sj);
  const ks = klassenSj(ui.sj), sj = sjInfo(ui.sj), T = tage(sj);
  $('klList').innerHTML = ks.length ? ks.map(k => { const st = sumL(stunden(k, sj, T).filter(s => !s.grund)); return `<div class="panel kc">
    <h3>${esc(k.name)} <span class="tag blue">${esc(k.fach)}</span><span class="tag">Jgst. ${esc(k.jgst)}${k.kurs ? ' · ' + esc(k.kurs) : ''}</span></h3>
    <div class="hint">${esc(fachName(k.fach))} · ${(k.slots || []).length} Wochenstunden${k.wechsel ? ` (ab 2. HJ ${(k.slots2 || []).length})` : ''} · ${k.zeitraum === 'hj1' ? 'nur 1. Halbjahr' : k.zeitraum === 'hj2' ? 'nur 2. Halbjahr' : 'ganzes Schuljahr'} · <strong style="color:var(--ink)">${st} Stunden verfügbar</strong></div>
    ${miniPlan(k)}${k.notiz ? `<div class="hint">${esc(k.notiz)}</div>` : ''}
    <div class="acts"><button class="btn sm pri" data-act="klPlan" data-v="${esc(k.id)}">Planung öffnen</button><button class="btn sm" data-act="klEdit" data-v="${esc(k.id)}">Klasse bearbeiten</button><button class="btn sm" data-act="klKal" data-v="${esc(k.id)}">Kalender zeigen</button></div></div>`; }).join('')
    : `<div class="empty">Für ${sjLabel(ui.sj)} sind noch keine Klassen angelegt.</div>`;
}
export function editKlasse(k) {
  if (!k) return; /* z. B. veraltete Kennung; neue Klassen legt der Assistent an */
  const L = listen();
  openForm('Klasse bearbeiten', [
    {k: 'name', l: 'Klasse oder Kurs (z. B. 9a, Q12 inf1)', req: 'Bitte einen Namen für die Klasse eintragen, z. B. 9a.'}, {k: 'fach', l: 'Fach', t: 'select', o: L.faecher.map(f => [f.k, f.n])},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'}, {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, f.n])},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'ganzes Schuljahr'], ['hj1', 'nur 1. Halbjahr'], ['hj2', 'nur 2. Halbjahr']], full: true},
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan (antippen)', t: 'plan'},
    {k: 'wechsel', l: 'Ab dem 2. Halbjahr gilt ein anderer Stundenplan', t: 'check', full: true},
    {k: 'slots2', l: 'Stundenplan ab dem 2. Halbjahr', t: 'plan', hide: !k.wechsel},
    {k: 'notiz', l: 'Notiz (optional)', t: 'area'}
  ], {...k, wechsel: !!k.wechsel, slots2: k.slots2 || k.slots || []}, async v => {
    const kl = {...k, name: v.name.trim(), fach: v.fach, jgst: Number(v.jgst) || '', kurs: v.kurs, zeitraum: v.zeitraum, slots: v.slots, wechsel: v.wechsel && v.slots2.length > 0, slots2: v.wechsel ? v.slots2 : [], notiz: v.notiz.trim()};
    await put('klassen', kl);
  }, async () => { await del('klassen', k.id); });
}
/* Sequenz einer anderen Klasse (auch aus einem anderen Schuljahr) übernehmen */
export function seqQuellen(k) {
  return S.plaene.map(p => ({p, q: S.klassen.find(x => x.id === p.id)})).filter(x => x.q && x.q.id !== k.id && x.q.fach === k.fach && x.p.items?.length)
    .sort((a, b) => (Math.abs(a.q.jgst - k.jgst) - Math.abs(b.q.jgst - k.jgst)) || String(b.q.sj).localeCompare(a.q.sj));
}
export function seqUebernehmenDlg(k) {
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
export function seqUebertragen(q, p, k, o) {
  const Zs = zuordnen(q, p), src = Zs.rows.filter(r => r.it).map(r => r.it).concat(Zs.rest);
  const sjT = sjInfo(k.sj), Lt = stunden(k, sjT, tage(sjT)).filter(s => !s.grund), nS = Math.max(1, Zs.rows.length - 1), nT = Math.max(1, Lt.length - 1);
  const belegt = new Set(); let prevI = -9, prevJ = -9;
  const items = [];
  src.forEach(it => {
    if (it.verbraucht || it.ist === 'weg') return;
    const x = {id: newId('i'), typ: it.typ, titel: it.titel, themaId: it.themaId, ex: !!it.ex};
    if (it.verteilt === false) x.verteilt = false;
    if (it.art) x.art = it.art;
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
export const parallelZu = k => klassenSj(k.sj).filter(q => q.id !== k.id && q.fach === k.fach && Number(q.jgst) === Number(k.jgst));
export const koppelText = p => partner(p).map(q => S.klassen.find(x => x.id === q.id)).filter(Boolean).map(kLabel).join(', ');
export function koppelnDlg(k) {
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
export async function entkoppeln(k) {
  const p = plan(k.id); if (!p?.sync) return; const t = koppelText(p);
  const rest = partner(p); if (await put('plaene', {...p, sync: null})) {
    if (rest.length === 1) await put('plaene', {...rest[0], sync: null});
    toast(`Kopplung mit ${t} gelöst. Beide Planungen bleiben, ändern sich aber nicht mehr gemeinsam.`);
  }
}

export function klassenKopieren() {
  const andere = sjListe().filter(id => id !== ui.sj && S.klassen.some(k => k.sj === id));
  if (!andere.length) { toast('In anderen Schuljahren gibt es noch keine Klassen.'); return; }
  openForm('Klassen übernehmen', [{k: 'von', l: 'Aus Schuljahr', t: 'select', o: andere.map(id => [id, sjLabel(id)])}, {k: 'hoch', l: 'Jahrgangsstufe um eins erhöhen (Klassen ziehen mit)', t: 'check'}], {von: andere[andere.length - 1], hoch: false}, async v => {
    const src = S.klassen.filter(k => k.sj === v.von); let n = 0;
    for (const k of src) if (await put('klassen', {...k, id: newId('k'), sj: ui.sj, jgst: v.hoch && Number(k.jgst) ? Number(k.jgst) + 1 : k.jgst, name: v.hoch ? String(k.name).replace(/^(\d+)/, m => String(Number(m) + 1)) : k.name})) n++;
    toast(n + ' Klassen übernommen.');
  });
}
export function lstEdit(art, i) {
  const L = listen(), arr = L[art].map(x => ({...x})), neu = i === null, x = neu ? {k: '', n: ''} : arr[i];
  openForm((neu ? 'Neu: ' : 'Ändern: ') + (art === 'faecher' ? 'Fach' : 'Kursart'), [...(neu ? [{k: 'k', l: art === 'faecher' ? 'Kürzel (z. B. D, Ph, Geo)' : 'Kürzel'}] : []), {k: 'n', l: 'Bezeichnung'}], x, async v => {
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
export function renderTermine() {
  $('presets').innerHTML = PRESETS.map(([a, t, n], i) => `<button data-act="preset" data-i="${i}">${esc(t)}<small>${esc(ARTEN[a].n)}${n > 1 ? ', ' + n + ' Tage' : ''}</small></button>`).join('') + '<hr><button data-act="tmNeu">Eigener Termin …</button><small style="padding:2px 12px 6px">Oder im Kalender auf einen Tag tippen.</small>';
  $('tmTitel').textContent = ui.klasse ? 'Termine ' + kLabel(S.klassen.find(k => k.id === ui.klasse) || {name: '', fach: ''}) : 'Termine';
  if (document.activeElement !== $('tmQ')) $('tmQ').value = ui.tmQ;
  /* Auswahl: alle Arten, nur Termine oder nur Ausfälle. Ältere Einzelwerte fallen auf „alle“ zurück. */
  if (!['', 'termin', 'aus'].includes(ui.tmArt)) ui.tmArt = '';
  $('tmArt').innerHTML = opts([['', 'Alle Arten'], ['termin', 'Termine'], ['aus', 'Ausfälle']], ui.tmArt);
  const sj = sjInfo(ui.sj), T = tage(sj), ks = klassenSj(ui.sj);
  const kName = id => { const k = S.klassen.find(x => x.id === id); return k ? kLabel(k) : '?'; };
  const artPasst = t => !ui.tmArt || (ui.tmArt === 'aus' ? !!ARTEN[t.art]?.aus : !ARTEN[t.art]?.aus);
  const tl = termineSj(ui.sj).filter(t => (!ui.klasse || betrifft(t, {id: ui.klasse})) && artPasst(t) && (!ui.tmQ || norm(t.titel + ' ' + (t.klassen || []).map(kName).join(' ')).includes(norm(ui.tmQ)))).sort((a, b) => a.von.localeCompare(b.von));
  const verlust = t => ARTEN[t.art]?.aus ? sumL(ks.filter(k => !ui.klasse || k.id === ui.klasse).flatMap(k => stunden(k, sj, T)).filter(s => s.grund === t.titel && s.d >= t.von && s.d <= (t.bis || t.von))) : 0;
  /* Eine Zeile je Termin: Datum, Termin mit Art und Klassen, Ausfall in Stunden, Menü. Auf dem Handy entfallen Ausfall und Art. */
  $('tTermine').innerHTML = tl.length ? `<thead><tr><th>Datum</th><th>Termin</th><th class="n h-m">Ausfall</th><th><span class="sr">Aktionen</span></th></tr></thead><tbody>` + tl.map(t => {
    const betr = (t.klassen || []).length ? t.klassen.map(kName).join(', ') : '';
    return `<tr>
    <td class="nw">${esc(wochentagDatum(t.von))}${t.bis && t.bis !== t.von ? ' – ' + esc(wochentagDatum(t.bis)) : ''}${t.ganztags === false ? `<br><span class="hint">${esc(t.stVon)}.–${esc(t.stBis)}. Std.</span>` : ''}</td>
    <td><strong>${esc(t.titel)}</strong><span class="hint h-m"> · ${esc(ARTEN[t.art]?.n || t.art)}</span>${betr ? `<br><span class="hint">${esc(betr)}</span>` : ''}</td>
    <td class="n h-m">${ARTEN[t.art]?.aus ? verlust(t) + ' Std.' : '–'}</td>
    <td class="n"><details class="menu re"><summary class="btn sm" aria-label="Aktionen für ${esc(t.titel)}">⋯</summary><div class="pop"><button type="button" data-act="tmEdit" data-v="${esc(t.id)}">Bearbeiten</button><button type="button" class="red" data-act="tmDel" data-v="${esc(t.id)}">Löschen</button></div></details></td></tr>`;
  }).join('') + '</tbody>'
    : `<tbody><tr><td class="hint">${termineSj(ui.sj).length ? 'Kein Termin passt zur Suche.' : 'Noch keine Termine für ' + sjLabel(ui.sj) + '. Über „Termin eintragen“ oder per Tipp auf einen Tag im Kalender.'}</td></tr></tbody>`;
}

export function editTermin(t, vorgabe) {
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
const lnF = {fach: '', jgst: 'alle'}, lnOffen = new Set();
const STIFT = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1-1 4z"/></svg>';
const lnKarte = r => `<article class="lnregel">
    <div class="lnzeile">
      <div class="lngilt"><strong>${r.jgst ? 'Jgst. ' + esc(r.jgst) : 'Alle Jahrgänge'}</strong><span>${r.kurs ? esc(kursName(r.kurs)) : 'Alle Kursarten'}</span></div>
      <div class="lnwerte">
        <div class="lnwert"><b>${esc(r.sa)}</b><small>SA / Jahr</small></div>
        <div class="lnwert"><b>${r.sa ? esc(r.saDauer) + ' min' : '–'}</b><small>Dauer je SA</small></div>
        <div class="lnwert"><b>${esc(r.ka)}</b><small>KA / Halbjahr</small></div>
        <div class="lnwert"><b>${esc(r.ex)}</b><small>Stegreif / Halbjahr</small></div>
      </div>
      <button type="button" class="lnstift" data-act="rgEdit" data-v="${esc(r.id)}" aria-label="Regel bearbeiten: ${esc(fachName(r.fach))}, ${r.jgst ? 'Jgst. ' + esc(r.jgst) : 'alle Jahrgänge'}">${STIFT}</button>
    </div>
    <button type="button" class="lnlink" data-lnhinweis="${esc(r.id)}" aria-expanded="${lnOffen.has(r.id)}" aria-controls="lnh-${esc(r.id)}">${lnOffen.has(r.id) ? 'Hinweis ausblenden' : 'Hinweis anzeigen'}</button>
    <div class="lnhinweis" id="lnh-${esc(r.id)}"${lnOffen.has(r.id) ? '' : ' hidden'}>${r.notiz ? esc(r.notiz) : 'Kein Hinweis hinterlegt.'}</div>
  </article>`;
let lnBunden = false;
export function renderRegeln() {
  const alle = S.regeln, faecher = faecherDerRegeln(alle, fachName);
  if (lnF.fach && !faecher.includes(lnF.fach)) lnF.fach = '';
  $('lnFilter').hidden = !alle.length;
  $('lnFach').innerHTML = [['', 'Alle'], ...faecher.map(f => [f, fachName(f)])].map(([v, n]) => `<button type="button" class="lnchip" data-lnfach="${esc(v)}" aria-pressed="${lnF.fach === v}">${esc(n)}</button>`).join('');
  $('lnJgst').value = lnF.jgst;
  const gruppen = regelnNachFach(regelnFiltern(alle, lnF), fachName);
  const fehlt = listen().faecher.filter(f => S.klassen.some(k => k.fach === f.k) && !S.regeln.some(r => r.fach === f.k));
  $('lnRegeln').innerHTML = !alle.length
    ? `<div class="acts"><span class="hint">Noch keine Regeln.</span><button class="btn sm" data-act="rgStd">Vorschläge für meine Fächer anlegen</button></div>`
    : (gruppen.length ? gruppen.map(g => `<section class="lngruppe" aria-label="${esc(g.name)}">
        <h3 class="lnfach">${esc(g.name)} <span class="lnkuerzel">${esc(g.fach)}</span></h3>
        ${g.regeln.map(lnKarte).join('')}</section>`).join('') : '<p class="hint">Für diese Auswahl gibt es keine Regel.</p>')
      + (fehlt.length ? `<div class="acts" style="margin-top:14px"><span class="hint">Noch ohne Regel (dann keine Schulaufgaben, Kurzarbeiten oder Stegreifaufgaben): ${esc(fehlt.map(f => f.n).join(', '))}</span><button class="btn sm" data-act="rgStd">Vorschläge für diese Fächer anlegen</button></div>` : '');
  if (!lnBunden) {
    lnBunden = true;
    $('lnFach').addEventListener('click', e => { const b = e.target.closest('[data-lnfach]'); if (!b) return; lnF.fach = b.dataset.lnfach; renderRegeln(); });
    $('lnJgst').addEventListener('change', e => { lnF.jgst = e.target.value; renderRegeln(); });
    $('lnRegeln').addEventListener('click', e => {
      const b = e.target.closest('[data-lnhinweis]'); if (!b) return;
      const id = b.dataset.lnhinweis; lnOffen.has(id) ? lnOffen.delete(id) : lnOffen.add(id); renderRegeln();
    });
  }
  const a = allg();
  const f = (k, l, h) => `<div class="lnfeld"><label class="lnlabel" for="ag-${k}">${esc(l)}</label><input type="number" min="0" id="ag-${k}" data-ag="${k}" value="${esc(a[k])}"><p class="lnhint">${esc(h)}</p></div>`;
  $('allg').innerHTML = f('ankuendigung', 'Ankündigung großer Nachweise (Tage)', 'GSO: mindestens 7') + f('ankuendigungKa', 'Ankündigung Kurzarbeiten (Tage)', 'GSO: eine Woche vorher') + f('zeugnisPuffer', 'Puffer vor Zeugnissen (Schultage)', '0 = kein Puffer');
}
export function editRegel(r) {
  const neu = !r, L = listen();
  r = r || {id: newId('r'), fach: L.faecher[0].k, jgst: '', kurs: '', sa: 2, saDauer: 45, ka: 0, ex: 2, abstand: 3, notiz: ''};
  openForm(neu ? 'Regel anlegen' : 'Regel bearbeiten', [
    {k: 'fach', l: 'Fach', t: 'select', o: L.faecher.map(f => [f.k, f.n])}, {k: 'jgst', l: 'Jahrgangsstufe (leer = alle)', t: 'num'},
    {k: 'kurs', l: 'Kursart', t: 'select', o: [['', 'alle Kursarten'], ...L.kurse.map(f => [f.k, f.n])], full: true},
    {k: 'sa', l: 'Schulaufgaben pro Schuljahr', t: 'num'}, {k: 'saDauer', l: 'Dauer einer Schulaufgabe (min)', t: 'num'},
    {k: 'ka', l: 'Kurzarbeiten pro Halbjahr', t: 'num'}, {k: 'ex', l: 'Stegreifaufgaben pro Halbjahr (Planung)', t: 'num'},
    {k: 'abstand', l: 'Mindestabstand zwischen Nachweisen (Wochen)', t: 'num'}, {k: 'notiz', l: 'Notiz, z. B. Fachschaftsbeschluss', t: 'area'}
  ], r, async v => {
    const neu = {...r, fach: v.fach, jgst: Number(v.jgst) || '', kurs: v.kurs, sa: Number(v.sa) || 0, saDauer: Number(v.saDauer) || 45, ka: Number(v.ka) || 0, ex: Number(v.ex) || 0, abstand: Number(v.abstand) || 0, notiz: v.notiz.trim()};
    if (regelDoppelt(S.regeln, neu)) { toast(`Für ${fachName(neu.fach)}${neu.jgst ? ', Jgst. ' + neu.jgst : ', alle Jahrgänge'}${neu.kurs ? ', ' + kursName(neu.kurs) : ', alle Kursarten'} gibt es schon eine Regel.`); return false; }
    await put('regeln', neu);
  }, neu ? null : async () => { await del('regeln', r.id); });
}

/* ----- Schuljahr ----- */
export function renderSchuljahr() {
  const sj = sjInfo(ui.sj);
  $('sjTitel').textContent = 'Schuljahr ' + sjLabel(ui.sj);
  for (const [id, k] of [['sjStart', 'start'], ['sjEnde', 'ende'], ['sjHj', 'hj']]) if (document.activeElement !== $(id)) $(id).value = sj[k];
  $('sjHjHint').textContent = 'Quelle: ' + sj.hjArt;
  const o = S.schuljahre.find(x => x.id === ui.sj);
  $('ferOH').hidden = !an('ferien');
  $('ferOHInfo').textContent = !an('ferien') ? '' : o?.quelle === 'OpenHolidays' ? `Ferien von OpenHolidays übernommen am ${langD(o.abgeglichen)}.` : !AMTLICH[ui.sj] && !o?.ferien ? 'Für dieses Schuljahr gibt es noch keine Ferientermine. Abgleichen holt sie aus dem Internet.' : '';
  $('ferList').innerHTML = sj.ferien.map((f, i) => `<div class="fer"><input type="text" value="${esc(f.n)}" data-fer="${i}" data-f="n" aria-label="Name"><input type="date" value="${esc(f.von)}" data-fer="${i}" data-f="von" aria-label="erster Ferientag"><input type="date" value="${esc(f.bis)}" data-fer="${i}" data-f="bis" aria-label="letzter Ferientag"><button type="button" class="x" data-act="ferDel" data-i="${i}" aria-label="Ferien entfernen" title="Ferien entfernen">✕</button></div>`).join('');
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
export async function ferOH() {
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
export const sjAlle = () => [...new Set([...sjListe(), sjAktuell(), ...(an('ferien') ? [sjNaechstes()] : [])])].sort();
export async function ferienAuto() {
  if (!an('ferien')) return;
  for (const id of [...new Set([sjAktuell(), sjNaechstes()])]) {
    if (AMTLICH[id] || S.schuljahre.find(x => x.id === id)?.ferien) continue;
    const vers = ui.ohVersucht || {}; if (vers[id] && tageZw(vers[id], heute()) < 7) continue;
    ui.ohVersucht = {...vers, [id]: heute()}; saveUi();
    try { const neu = await ohHolen(id); if (await ohSpeichern(id, neu)) toast(`Ferien für ${sjLabel(id)} von OpenHolidays übernommen.`); } catch { /* still: beim nächsten Mal wieder */ }
  }
}
/* Schuljahr hinzufügen (z. B. ein vergangenes oder ein weiter entferntes): nur das Beginnjahr angeben, Beginn und Ende sind vorbelegt,
   die Ferien kommen auf Wunsch von OpenHolidays, sonst trägt man sie selbst ein */
export function sjHinzufuegen() {
  const spaet = Math.max(...sjAlle().map(id => Number(id.slice(0, 4))));
  openForm('Schuljahr hinzufügen', [
    {k: 'jahr', l: 'Das Schuljahr beginnt im Jahr', t: 'num', req: true, full: true},
    ...(an('ferien') ? [{k: 'oh', l: 'Ferien von OpenHolidays holen', t: 'check', full: true}] : [])
  ], {jahr: spaet + 1, oh: true}, async v => {
    const y = Math.round(Number(v.jahr)), id = sjId(y);
    if (!(y >= 2000 && y <= 2099)) { toast('Bitte ein Jahr zwischen 2000 und 2099 angeben.'); return false; }
    if (sjAlle().includes(id)) { ui.sj = id; ui.klasse = ''; saveUi(); toast(`Das Schuljahr ${sjLabel(id)} gibt es schon, es ist jetzt geöffnet.`); return; }
    const s = sjInfo(id); ui.sj = id; ui.klasse = ''; saveUi();
    if (!(await put('schuljahre', {id, start: s.start, ende: s.ende, ferien: [], aus: []}))) return;
    toast(`Schuljahr ${sjLabel(id)} hinzugefügt. Prüfe Beginn, Ende und Ferien.`);
    if (v.oh) { try { await ohSpeichern(id, await ohHolen(id)); toast(`Schuljahr ${sjLabel(id)} hinzugefügt, die Ferien kommen von OpenHolidays.`); } catch { toast(`Schuljahr ${sjLabel(id)} hinzugefügt. Die Ferien gibt es online noch nicht, bitte selbst eintragen.`); } }
  }, null, [], 'Hinzufügen');
}
export async function sjSpeichern(patch) { const s = sjInfo(ui.sj); await put('schuljahre', {id: ui.sj, start: s.start, ende: s.ende, hj: s.hj, ferien: s.ferien, aus: s.aus, ...patch}); }


/* ----- Eigene Lehrplanthemen (für jedes Fach) ----- */
export const eigenThemen = k => S.themen.filter(t => t.eigen && t.fach === k.fach && Number(t.jgst) === Number(k.jgst) && (t.kurs || '') === (k.kurs || ''));
export async function themenSpeichern(k, text) {
  const neu = parseThemen(text), basis = Date.now().toString(36); let n = 0;
  for (const [i, t] of neu.entries()) if (await put('themen', {id: `eigen-${basis}-${String(i).padStart(3, '0')}`, eigen: true, fach: k.fach, jgst: Number(k.jgst) || '', kurs: k.kurs || '', lernbereich: t.lernbereich || 'Eigene Themen', titel: t.titel, std: t.std || 6, kompetenzen: [], inhalte: []})) n++;
  return n;
}
/* Textdatei (.txt, .csv) in ein Textfeld laden */
export function dateiLaden(ta) {
  if (!ta || ta.parentNode.querySelector('[data-datei]')) return;
  const l = document.createElement('label'); l.className = 'btn sm'; l.style.marginTop = '6px'; l.innerHTML = 'Aus Datei laden (.txt, .csv)<input type="file" accept=".txt,.csv,text/plain,text/csv" data-datei hidden>';
  l.querySelector('input').addEventListener('change', async ev => { const f = ev.target.files[0]; if (f) ta.value = (ta.value ? ta.value.trimEnd() + '\n' : '') + await f.text(); });
  ta.after(l);
}
export function themenAnlegen(k, danach) {
  openForm('Themen hinzufügen · ' + fachName(k.fach) + ', Jgst. ' + k.jgst, [
    {k: 'liste', l: 'Ein Thema pro Zeile, optional mit Stunden: „Bruchrechnen; 12“ oder „Bruchrechnen (12 Std.)“. Eine Zeile „## Gruppe“ fasst die folgenden Themen zusammen. Ohne Angabe sind es 6 Stunden.', t: 'area'}
  ], {liste: ''}, async v => {
    const n = await themenSpeichern(k, v.liste); if (!n) { toast('Bitte mindestens ein Thema eintragen.'); return false; }
    toast(n + (n === 1 ? ' Thema' : ' Themen') + ' angelegt.');
    danach?.();
  });
  const ta = $('dlg').querySelector('textarea'); dateiLaden(ta); if (ta) { ta.rows = 8; ta.placeholder = '## Zahlen\nBruchrechnen; 12\nProzentrechnung (8 Std.)'; }
}
export function themaBearbeiten(id, danach) {
  const t = S.themen.find(x => x.id === id); if (!t) return;
  const farbOpt = PALETTE_NAMEN.map((n, i) => [String(i), n]);
  openForm('Thema bearbeiten', [{k: 'titel', l: 'Thema'}, {k: 'kurzname', l: 'Kurzname für die Stundenliste (leer = voller Name)', max: 24}, {k: 'std', l: 'Stunden (Vorschlag)', t: 'num'}, {k: 'lernbereich', l: 'Gruppe / Lernbereich'}, {k: 'inh', l: 'Inhalte, einer pro Zeile (für Lehrplan-Abdeckung und KI)', t: 'area'}, {k: 'farbe', l: 'Farbe in der Planung', t: 'select', o: farbOpt}],
    {titel: t.titel, kurzname: t.kurzname || '', std: t.std || 6, lernbereich: t.lernbereich, inh: (t.inhalte || []).join('\n'), farbe: Number.isInteger(t.farbe) ? String(t.farbe) : ''}, async v => {
      const titel = String(v.titel || '').trim(); if (!titel) { toast('Bitte einen Titel angeben.'); return false; }
      const kurzname = String(v.kurzname || '').trim().slice(0, KURZ_MAX);
      const rest = {...t}; delete rest.kurzname;
      await put('themen', {...rest, ...(kurzname ? {kurzname} : {}), titel, std: Number(v.std) || 6, lernbereich: String(v.lernbereich || '').trim() || 'Eigene Themen', inhalte: String(v.inh || '').split('\n').map(x => x.trim()).filter(Boolean), farbe: v.farbe === '' || v.farbe == null ? undefined : Number(v.farbe)}); danach?.();
    }, t.eigen ? async () => { await del('themen', t.id); danach?.(t.id); } : null);
}

/* ----- Lehrplan einfügen (Weg A): Text von lehrplanplus.bayern.de einfügen, Lernbereiche prüfen, speichern ----- */
export const LEHRPLAN_URL = 'https://www.lehrplanplus.bayern.de';
export async function lehrplanSpeichern(ziel, text) {
  const lb = parseLehrplan(text); if (!lb.length) return 0;
  const neu = lehrplanThemen(lb, ziel), ids = new Set(neu.map(t => t.id));
  let n = 0; for (const t of neu) if (await put('themen', t)) n++;
  /* ein neuer Text ersetzt den bisherigen Lehrplan dieser Gruppe, übrig gebliebene alte Lernbereiche fallen weg */
  for (const t of S.themen.filter(t => istLehrplan(t) && t.fach === ziel.fach && Number(t.jgst) === Number(ziel.jgst) && (t.kurs || '') === (ziel.kurs || '') && !ids.has(t.id))) await del('themen', t.id);
  for (const x in cfgEdit) delete cfgEdit[x];
  return n;
}
const ziele = ziel => `${fachName(ziel.fach)}, Jgst. ${ziel.jgst}${ziel.kurs ? ' (' + kursName(ziel.kurs) + ')' : ''}`;
export function lehrplanEinfuegen(vorgabe, danach) {
  const L = listen(), d = {fach: vorgabe?.fach || L.faecher[0].k, jgst: vorgabe?.jgst || 8, kurs: vorgabe?.kurs ?? '', text: vorgabe?.text || '', alle: false};
  const dialog1 = () => {
    openForm('Lehrplan einfügen', [
      ...(vorgabe ? [] : [{k: 'fach', l: 'Fach', t: 'select', o: L.faecher.map(f => [f.k, f.n]), full: true}, {k: 'jgst', l: 'Jahrgangsstufe', t: 'num', req: true}, {k: 'kurs', l: 'Kursart', t: 'select', o: [['', 'alle Kursarten'], ...L.kurse.map(f => [f.k, f.n])]}]),
      {k: 'text', l: `${vorgabe ? ziele(vorgabe) + ': ' : ''}Lehrplantext hier einfügen. Auf ${LEHRPLAN_URL.replace('https://www.', '')} das Fach und die Jahrgangsstufe öffnen, den Text ab „Lernbereich 1“ markieren, kopieren und hier einfügen (Strg+V bzw. ⌘V). Mehrere Lernbereiche auf einmal sind in Ordnung.`, t: 'area', req: 'Bitte den kopierten Lehrplantext einfügen.'},
      ...(vorgabe && vorgabe.kurs ? [{k: 'alle', l: 'Für alle Kursarten dieses Fachs und dieser Jahrgangsstufe verwenden', t: 'check', full: true}] : [])
    ], d, async v => {
      const ziel = {fach: vorgabe?.fach || v.fach, jgst: vorgabe?.jgst || Number(v.jgst), kurs: vorgabe ? (v.alle ? '' : vorgabe.kurs) : v.kurs};
      const lb = parseLehrplan(v.text);
      if (!lb.length) {
        const ta = $('f-text'); ta.classList.add('ungueltig'); ta.setAttribute('aria-invalid', 'true');
        ta.insertAdjacentHTML('afterend', '<p class="fehl" role="alert">Keine Lernbereiche gefunden. Der Text muss Zeilen wie „Lernbereich 1: … (ca. 20 Std.)“ enthalten; bitte ab dem ersten Lernbereich kopieren.</p>');
        ta.focus(); return false;
      }
      Object.assign(d, {text: v.text, fach: ziel.fach, jgst: ziel.jgst, kurs: ziel.kurs}); setTimeout(() => dialog2(ziel, lb), 60);
    }, null, [], 'Weiter');
    const ta = $('f-text'); if (ta) ta.rows = 9;
    const f = $('dlg').querySelector('form');
    linkKnopf(ta);
    promptKnopf(ta, () => vorgabe ? {fach: vorgabe.fach, jgst: vorgabe.jgst, kurs: vorgabe.kurs || ''} : {fach: f.elements.fach.value, jgst: Number(f.elements.jgst.value) || '', kurs: f.elements.kurs.value});
  };
  const dialog2 = (ziel, lb) => {
    const vorhanden = S.themen.filter(t => istLehrplan(t) && t.fach === ziel.fach && Number(t.jgst) === Number(ziel.jgst) && (t.kurs || '') === (ziel.kurs || '')).length;
    const L2 = listen(), name = (a, k) => (a.find(x => x.k === k) || {}).n || k;
    const warn = lehrplanPasst(lehrplanKopf(d.text), {jgst: ziel.jgst, fachName: name(L2.faecher, ziel.fach), kurs: ziel.kurs, kursName: name(L2.kurse, ziel.kurs)});
    openForm('Lehrplan prüfen · ' + ziele(ziel), [
      {k: 'info', t: 'info', l: `${lb.length} ${lb.length === 1 ? 'Lernbereich' : 'Lernbereiche'} erkannt${vorhanden ? ` (ersetzt ${vorhanden} bereits gespeicherte)` : ''}${warn.length ? ' · ⚠ ' + warn.join(' ') + ' Bitte „Zurück“ wählen und Fach, Stufe oder Kursart prüfen.' : ''}`,
        o: null}
    ], {info: lb.map(x => `Lernbereich ${x.nr}: ${x.titel || '(ohne Titel)'} · ${x.std ? 'ca. ' + x.std + ' Std.' : 'ohne Stundenangabe (6 Std. Vorschlag)'} · ${x.kompetenzen.length} Kompetenzen, ${x.inhalte.length} Inhalte`)}, async () => {
      const n = await lehrplanSpeichern(ziel, d.text); if (!n) return false;
      toast(`Lehrplan gespeichert: ${n} ${n === 1 ? 'Lernbereich' : 'Lernbereiche'} für ${ziele(ziel)}. Er gilt für alle Klassen dieses Fachs und dieser Jahrgangsstufe, auch in späteren Schuljahren.`);
      danach?.();
    }, null, [['Zurück', () => setTimeout(dialog1, 60)]], 'Lehrplan speichern');
  };
  dialog1();
}

/* ----- Lehrpläne weitergeben: gewählte Lehrpläne als Datei speichern/teilen oder in die Zwischenablage kopieren ----- */
export const lpWahl = new Set();
export async function lehrplanExport(art) {
  const keys = [...lpWahl];
  if (!keys.length) { toast('Bitte zuerst mindestens einen Lehrplan auswählen.'); return; }
  const paket = lehrplanPaket(S.themen, keys, listen(), heute()), text = JSON.stringify(paket, null, 1);
  if (!paket.themen.length) { toast('Die Auswahl enthält keine Themen mehr.'); return; }
  if (art === 'kopie') { try { await navigator.clipboard.writeText(text); toast(`Kopiert (${paket.themen.length} Themen). Der Empfänger fügt den Text unter Einrichtung › Fächer und Lehrplan bei „Themen und Material aus Datei“ ein.`); } catch { toast('Kopieren hat nicht geklappt. Bitte stattdessen „Als Datei speichern“ wählen.'); } return; }
  const namen = [...new Set(paket.themen.map(t => `${fachName(t.fach)} ${t.jgst}${t.kurs ? ' ' + t.kurs : ''}`))], roh = namen.length === 1 ? namen[0] : `${namen.length} Lehrpläne`;
  const name = 'Lehrplan_' + roh.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^\w.-]+/g, '_') + '.sqlehrplan.json';
  await speichern(name, new Blob([text], {type: 'application/json'}), text);
}

/* ----- Hinweis beim Anlegen einer Klasse: liegt für Fach, Stufe und Kursart schon ein Lehrplan vor? -----
   Der Textkasten „Lehrplantext einfügen“ (Feld lehrplanText) bleibt hinter einem Knopf. Ist schon ein Lehrplan gespeichert,
   steht das oben mit den Lernbereichen und wird für die Klasse einfach verwendet; der Knopf ersetzt ihn dann bewusst.
   o.vormerken {ist(), setzen(an)}: „Als Lehrplan übernehmen“ wird nur vorgemerkt statt sofort gespeichert (Assistent, speichert erst am Ende). */
export function lehrplanHinweis(form, holeZiel, o = {}) {
  const ta = form.querySelector('textarea[name=lehrplanText]'); if (!ta) return;
  const wrap = ta.closest('div'), box = document.createElement('div');
  box.className = 'full lpstat'; wrap.before(box); wrap.hidden = !ta.value.trim();
  const zeige = () => {
    const z = holeZiel(), th = z.fach && z.fach !== '__neu' ? themenFuer_({fach: z.fach, jgst: z.jgst, kurs: z.kurs}) : [], u = lehrplanUebersicht(th), lage = lehrplanLage(th), offen = !wrap.hidden;
    const wo = `${z.fachName || fachName(z.fach)} · Jahrgangsstufe ${z.jgst || '?'}${z.kurs ? ' · ' + kursName(z.kurs) : ''}`;
    let h;
    if (lage === 'da') h = `<p class="lpok"><b>✓ Für ${esc(wo)} ist schon ein Lehrplan gespeichert.</b> Er wird für diese Klasse verwendet.</p><ul class="infol">${u.titel.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${u.eigen ? `<p class="hint">Dazu ${u.eigen} selbst eingetragene${u.eigen === 1 ? 's Thema' : ' Themen'}.</p>` : ''}`;
    else if (lage === 'eigen' && o.vormerken?.ist()) h = `<p class="lpok"><b>✓ ${u.eigen === 1 ? 'Das selbst eingetragene Thema wird' : `Die ${u.eigen} selbst eingetragenen Themen werden`} beim Anlegen als Lehrplan übernommen.</b> Bis dahin ist nichts gespeichert.</p><p style="margin:6px 0 0"><button type="button" class="btn sm" data-lpbehalten>Doch nicht als Lehrplan übernehmen</button></p>`;
    else if (lage === 'eigen') h = `<p class="lpok"><b>Für ${esc(wo)} sind ${u.eigen} selbst eingetragene ${u.eigen === 1 ? 'Thema' : 'Themen'} gespeichert, aber noch kein Lehrplan.</b></p><p class="hint" style="margin:4px 0 0">Passen sie als Lehrplan, kannst du sie als solchen übernehmen. Dann gelten sie wie ein eingefügter Lehrplan.</p><p style="margin:6px 0 0"><button type="button" class="btn sm" data-lpwandeln>${u.eigen === 1 ? 'Dieses Thema' : 'Diese ' + u.eigen + ' Themen'} als Lehrplan übernehmen</button></p>`;
    else h = `<p class="lpnein"><b>Für ${esc(wo)} gibt es noch keinen Lehrplan.</b> Am schnellsten ist es, ihn von lehrplanplus.bayern.de zu kopieren und einzufügen. Er gilt dann auch für alle späteren Klassen.</p>`;
    h += `<p style="margin:6px 0 0"><button type="button" class="btn sm${u.lehrplan || offen ? '' : ' pri'}" data-lpknopf>${offen ? 'Eingabefeld ausblenden' : u.lehrplan ? 'Anderen Lehrplantext einfügen (ersetzt den gespeicherten) …' : 'Lehrplantext einfügen …'}</button> <button type="button" class="btn sm" data-lpprompt title="Legt eine fertige Anweisung in die Zwischenablage, mit der eine beliebige KI den Lehrplan recherchiert und im passenden Format ausgibt">KI-Prompt kopieren</button></p>`;
    if (offen && u.lehrplan) h += '<p class="hint" style="margin:6px 0 0">Der eingefügte Text ersetzt den gespeicherten Lehrplan für dieses Fach, diese Stufe und Kursart.</p>';
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; } /* unveränderten Inhalt nicht ersetzen: sonst geht ein Klick verloren, der gerade ein Feld verlässt */
  };
  box.addEventListener('click', async ev => {
    if (ev.target.closest('[data-lpwandeln]')) {
      if (o.vormerken) o.vormerken.setzen(true);
      else { const z = holeZiel(); await eigeneUebernehmen(lpSchluessel({fach: z.fach, jgst: z.jgst, kurs: z.kurs})); }
      zeige(); return;
    }
    if (ev.target.closest('[data-lpbehalten]')) { o.vormerken?.setzen(false); zeige(); return; }
    if (ev.target.closest('[data-lpprompt]')) { promptKopieren(holeZiel(), ev.target.closest('[data-lpprompt]')); return; }
    if (!ev.target.closest('[data-lpknopf]')) return; wrap.hidden = !wrap.hidden; zeige(); if (!wrap.hidden) ta.focus(); });
  form.addEventListener('change', ev => { if (['fach', 'jgst', 'kurs'].includes(ev.target.name)) zeige(); });
  form.addEventListener('input', ev => { if (ev.target.name === 'jgst') zeige(); });
  zeige();
}

/* Selbst eingetragene Themen einer Gruppe (Fach, Jahrgangsstufe, Kursart) als Lehrplan übernehmen */
export async function eigeneUebernehmen(key) {
  const docs = eigeneAlsLehrplan(S.themen, key); let n = 0;
  for (const d of docs) if (await put('themen', d)) n++;
  for (const x in cfgEdit) delete cfgEdit[x];
  if (n) toast(`${n} ${n === 1 ? 'Thema' : 'Themen'} als Lehrplan übernommen. Sie gelten wie ein eingefügter Lehrplan für alle Klassen dieses Fachs und dieser Stufe.`);
  return n;
}

/* ----- KI-Prompt für den Lehrplan in die Zwischenablage ----- */
export const PROMPT_HINWEIS = 'Prompt kopiert. In eine KI mit Internetzugang einfügen (z. B. Claude oder ChatGPT), die Antwort kopieren und hier als Lehrplantext einfügen.';
/* Prompt in die Zwischenablage; fehlen Fach oder Jahrgangsstufe, fragt ein kleines Popup sie ab (nie Platzhalter im Text).
   ziel: {fach, jgst, kurs, fachName?} mit Kürzeln oder null; nach: Element, hinter dem im Notfall der Text zum Kopieren erscheint */
export async function promptKopieren(ziel, nach) {
  if (ziel && (ziel.fach || ziel.fachName) && Number(ziel.jgst)) return promptSchreiben(ziel, nach);
  if ($('dlg').open) {
    toast('Bitte erst Fach und Jahrgangsstufe eintragen, dann den Prompt kopieren.');
    $('dlg').querySelector('input[name=jgst]')?.focus();
    return false;
  }
  const L = listen();
  openForm('KI-Prompt für den Lehrplan', [
    {k: 'fach', l: 'Für welches Fach?', t: 'select', o: L.faecher.map(f => [f.k, f.n]), full: true},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num', req: 'Bitte die Jahrgangsstufe eintragen.'},
    {k: 'kurs', l: 'Kursart (nur falls der Lehrplan sich unterscheidet)', t: 'select', o: [['', 'keine Angabe'], ...L.kurse.map(f => [f.k, f.n])]}
  ], {fach: ziel?.fach || L.faecher[0].k, jgst: ziel?.jgst || '', kurs: ziel?.kurs || ''}, async v => {
    const ok = await promptSchreiben({fach: v.fach, jgst: Number(v.jgst), kurs: v.kurs}, $('dlg').querySelector('.gen'));
    if (!ok) return false;
  }, null, [], 'Prompt kopieren');
  return true;
}
async function promptSchreiben(ziel, nach) {
  const text = lehrplanPrompt({fach: ziel.fachName || fachName(ziel.fach), jgst: ziel.jgst, kurs: ziel.kurs ? kursName(ziel.kurs) : ''});
  try { await navigator.clipboard.writeText(text); toast(PROMPT_HINWEIS); return true; }
  catch {
    if (!nach) { toast('Kopieren hat nicht geklappt.'); return false; }
    let ta = nach.parentNode.querySelector('textarea[data-promptnotfall]');
    if (!ta) { ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 6; ta.dataset.promptnotfall = '1'; ta.setAttribute('aria-label', 'Prompt zum Kopieren'); nach.after(ta); }
    ta.value = text; ta.focus(); ta.select(); toast('Kopieren ging nicht automatisch. Der Text ist markiert: bitte mit Strg+C bzw. ⌘C kopieren.');
    return false;
  }
}
/* Lehrplan per Link laden (nur Desktop-App, die Seite erlaubt keinen Abruf aus dem Browser): Link-Feld über dem Textfeld.
   Der geladene Text kommt ins Textfeld, Fach, Jahrgangsstufe und Kursart werden, wenn die Seite sie nennt, im Formular vorgewählt. */
export function linkKnopf(ta) {
  if (!ta || ta.closest('div').parentNode.querySelector('[data-lplink]')) return;
  const wrap = ta.closest('div'), box = document.createElement('div'); box.className = 'full'; box.dataset.lplink = '1';
  if (platform.name !== 'tauri') {
    box.innerHTML = '<p class="hint" style="margin:0">Den Lehrplan per Link laden geht in der Mac- und Windows-App. Hier den Text der Seite kopieren und einfügen.</p>';
    wrap.before(box); return;
  }
  box.innerHTML = '<label class="lbl" for="f-lplink">Oder per Link laden (Seite des Fachlehrplans auf lehrplanplus.bayern.de)</label><div class="acts" style="flex-wrap:nowrap"><input id="f-lplink" type="url" placeholder="https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/10/informatik" style="flex:1"><button type="button" class="btn sm">Laden</button></div>';
  wrap.before(box);
  const inp = box.querySelector('input'), b = box.querySelector('button'), form = ta.closest('form');
  const fehler = t => { box.querySelector('.fehl')?.remove(); if (t) { inp.classList.add('ungueltig'); inp.insertAdjacentHTML('afterend', `<p class="fehl" role="alert">${esc(t)}</p>`); } else inp.classList.remove('ungueltig'); };
  const laden = async () => {
    fehler(''); if (!inp.value.trim()) return fehler('Bitte den Link der Lehrplan-Seite einfügen.');
    b.disabled = true; const alt = b.textContent; b.textContent = 'Lädt …';
    try {
      const r = await lehrplanVonLink(inp.value, (u, o) => platform.abrufen(u, o));
      ta.value = r.text; ta.dispatchEvent(new Event('input', {bubbles: true}));
      const k = lehrplanKopf(r.text), L = listen(), el = n => form?.elements?.[n];
      const nach = (sel, liste, w) => { const o = liste.find(x => String(x.n).toLowerCase() === String(w || '').toLowerCase()); if (sel && o) sel.value = o.k; };
      if (el('fach')) { nach(el('fach'), L.faecher, k.fach); if (k.jgst) el('jgst').value = k.jgst; nach(el('kurs'), L.kurse, k.kurs); }
      toast(`${r.lb.length} ${r.lb.length === 1 ? 'Lernbereich' : 'Lernbereiche'} geladen. Mit „Weiter“ prüfen.`);
    } catch (e) { fehler(e.message); } finally { b.disabled = false; b.textContent = alt; }
  };
  b.addEventListener('click', laden);
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); laden(); } });
  inp.addEventListener('input', () => fehler(''));
}
/* Knopf „KI-Prompt kopieren“ hinter einem Eingabefeld für Lehrplantext; holeZiel liefert {fach, jgst, kurs} */
export function promptKnopf(ta, holeZiel) {
  if (!ta || ta.parentNode.querySelector('[data-lpprompt]')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.style.marginTop = '6px'; b.dataset.lpprompt = '1';
  b.textContent = 'KI-Prompt kopieren'; b.title = 'Legt eine fertige Anweisung in die Zwischenablage, mit der eine beliebige KI den Lehrplan recherchiert und im passenden Format ausgibt';
  b.addEventListener('click', () => promptKopieren(holeZiel(), b));
  ta.after(b);
}
