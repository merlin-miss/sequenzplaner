/* Sequenzplaner – Ansicht „Woche“, Ist-Stand, Klassenbuch, Heute-Karte (aus app.js ausgelagert) */
import {ampel, ausfallEintragen, ausfallFolgen} from '../core/alltag.js';
import {MONATE, MONLANG, P, add, heute, key, kurzD, kurzT, kw, langD, newId, stdLabel, sumL, wd} from '../core/datum.js';
import {sjInfo, tage} from '../core/schuljahr.js';
import {pin, zuordnen} from '../core/sequenz.js';
import {betrifft, klassenSj, stunden, termineSj} from '../core/stunden.js';
import {ARTEN, S, allg, plan, thema} from '../core/zustand.js';
import * as libs from '../lib/libs.js';
import {speichern} from './export.js';
import {$, an, app, esc, fachName, kLabel, toast, ui} from './helfer.js';
import {openForm} from './ical.js';
import {verlaufDlg, verlaufHtml} from './ki.js';
import {ergHtml, fbHtml, lnMenu, lnWochen, pdfT, vjHtml} from './ln.js';
import {matChips, themenVon} from './material.js';
import {TYPEN, WT, farbe, zeiten} from './planung.js';
import {put} from './speicher.js';
import {spiralHtml} from './unterrichtshilfen.js';
import {merk, planSetzen} from './verschieben.js';

/* ---------- Wochenwahl: aktuelle Woche und Grenzen (4 Wochen zurück, 3 voraus, z. B. KW 47 bis KW 1) ---------- */
const WOCHEN_ZURUECK = 4, WOCHEN_VORAUS = 3;

/* ---------- Ist-Stand: abhaken, teilweise, ausgefallen ---------- */
const CKSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
export const ckBtn = (k, r) => r.it.ist === 'weg' ? `<button class="ck" aria-pressed="false" disabled aria-label="ausgefallen"></button>` : `<button class="ck" data-act="ist" data-a="ok" data-v="${esc(k.id + '|' + key(r))}" aria-pressed="${!!r.it.gehalten}" title="${r.it.gehalten ? 'Abgehakt. Klicken zum Zurücknehmen' : 'Als gehalten abhaken'}" aria-label="${r.it.gehalten ? 'Abhaken zurücknehmen' : 'Als gehalten abhaken'}">${CKSVG}</button>`;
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
export function standHtml(k, p, Z) {
  const st = istStand(k, p, Z); if (!st.vorbei.length) return an('ampel') ? `<div class="stand">${ampelBox(k, p)}</div>` : '';
  const gehalten = st.vorbei.length - st.offenL.length;
  const b1 = `<div class="sb ${st.offenL.length ? 'warnb' : 'ok'}"><span class="lbl" style="margin:0">Abgehakt bis heute</span><b>${gehalten} / ${st.vorbei.length}</b>${st.offenL.length ? `<span class="hint">${st.offenL.length} vergangene ${st.offenL.length === 1 ? 'Einheit ist' : 'Einheiten sind'} noch offen.</span><button class="btn sm" data-act="alleAb" data-v="${esc(k.id)}">Alle bis heute abhaken</button>` : '<span class="hint">Alles bestätigt.</span>'}</div>`;
  const b2 = an('ampel') ? ampelBox(k, p) : st.verzug ? `<div class="sb bad"><span class="lbl" style="margin:0">Hinter dem Plan</span><b>${st.verzug} ${st.verzug === 1 ? 'Einheit' : 'Einheiten'}</b>${st.puffer.length ? `<span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span><button class="btn sm" data-act="pufNutz" data-v="${esc(k.id)}">Puffer am ${esc(kurzD(st.puffer[0].d))} dafür nutzen</button>` : '<span class="hint">Kein Puffer mehr. Kürze ein Thema oder verschiebe einen Leistungsnachweis.</span>'}</div>`
    : `<div class="sb ok"><span class="lbl" style="margin:0">Zeitplan</span><b>Im Plan</b><span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span></div>`;
  const b3 = st.nLn ? `<div class="sb${st.verzug > st.pufVorLn.length ? ' bad' : ''}"><span class="lbl" style="margin:0">Nächster Leistungsnachweis</span><b style="font-size:20px">${esc(kurzD(st.nLn.d))}</b><span class="hint">${esc(st.nLn.it.titel.replace(/ \(.*$/, ''))} · davor ${st.pufVorLn.length} Puffer${st.verzug > st.pufVorLn.length ? '. Der Prüfungsstoff passt so nicht mehr ganz davor.' : ''}</span></div>` : '';
  return `<div class="stand">${b1}${b2}${b3}</div>`;
}
export async function ist(kid, kk, art) {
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
export async function pufferNutzen(kid, id) {
  const p = plan(kid); if (!p) return; const pu = p.items.find(x => x.id === id); if (!pu) return;
  await planSetzen(p, p.items.map(x => x.id === id ? {...x, verbraucht: true} : x), `„${kurzT(pu.titel, 40)}“ genutzt, der Stoff rückt wieder eine Einheit nach vorn.`);
}
export async function pufNutz(kid) {
  const k = S.klassen.find(x => x.id === kid), p = plan(kid); if (!k || !p) return;
  const st = istStand(k, p), r = st.puffer[0]; if (!r) return;
  await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, verbraucht: true} : x), `Puffer am ${kurzD(r.d)} genutzt, der Stoff rückt eine Einheit nach vorn.`);
}
export async function alleAb(kids) {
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
export const kbText = it => !it ? '' : (it.typ === 'sa' || it.typ === 'ka' ? TYPEN[it.typ].n + ': ' : '') + String(it.titel || '').replace(/^Fortsetzung: /, '');
export async function kopieren(text, was) {
  try { await navigator.clipboard.writeText(text); toast((was || 'Text') + ' kopiert.'); }
  catch { const d = $('dlg'); d.className = ''; d.innerHTML = `<form method="dialog"><h3>${esc(was || 'Text')} kopieren</h3><p class="hint" style="margin:0">Automatisches Kopieren ist hier nicht erlaubt. Text markieren und mit ⌘C kopieren.</p><textarea rows="10" readonly id="expTxt">${esc(text)}</textarea><div class="acts"><button class="btn pri" type="button" data-act="copyExp">Kopieren</button><button class="btn" value="x">Schließen</button></div></form>`; d.showModal(); $('expTxt').select(); }
}
export function stundeVon(v) { const [kid, kk] = v.split(/\|(.+)/), k = S.klassen.find(x => x.id === kid), p = plan(kid); const r = k && p ? zuordnen(k, p).rows.find(x => key(x) === kk) : null; return {k, r}; }

/* ---------- Ansicht „Woche“ ---------- */
export const montag = d => { let m = d; while (wd(m) !== 1) m = add(m, -1); return m; };
export const aktWoche = () => wd(heute()) >= 6 ? add(montag(heute()), 7) : montag(heute());
export const wocheStart = () => ui.woche || aktWoche();
export const wocheGrenzen = () => ({min: add(aktWoche(), -7 * WOCHEN_ZURUECK), max: add(aktWoche(), 7 * WOCHEN_VORAUS)});
/* neuer Wert für ui.woche, n Wochen weiter (begrenzt; die aktuelle Woche heißt ''), ohne ui zu ändern */
export function wocheSchritt(n) { const {min, max} = wocheGrenzen(), ziel = add(wocheStart(), 7 * n), g = ziel < min ? min : ziel > max ? max : ziel; return g === aktWoche() ? '' : g; }
/* „14.12. – 18.12.2026“ (über den Jahreswechsel mit beiden Jahren) */
export function zeitraum(mo) {
  const a = P(mo), b = P(add(mo, 4)), t = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.';
  return a.getFullYear() === b.getFullYear() ? `${t(a)} – ${t(b)}${b.getFullYear()}` : `${t(a)}${a.getFullYear()} – ${t(b)}${b.getFullYear()}`;
}
export function wocheDaten(mo, alle = false) {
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
/* Fokus über das Neuzeichnen retten (Tastaturbedienung) */
const fokusMerken = () => { const a = document.activeElement; return a?.closest?.('#v-woche') && a.dataset && (a.dataset.act || a.dataset.todo || a.dataset.todoAuto) ? {...a.dataset} : null; };
function fokusZurueck(f) {
  if (!f) return;
  const L = [...document.querySelectorAll('#v-woche [data-act], #v-woche [data-todo], #v-woche [data-todo-auto]')], gl = (a, b) => ['act', 'v', 'todo', 'todoAuto'].every(k => (a[k] ?? '') === (b[k] ?? ''));
  (L.find(x => gl(x.dataset, f)) || (f.act === 'wk' ? L.find(x => x.dataset.act === 'wk' && x.dataset.v === '0') : null))?.focus({preventScroll: true});
}
export function renderWoche() { const f = fokusMerken(); renderWocheInnen(); fokusZurueck(f); }
/* Klassenwahl als Segmentcontrol oben auf der Seite (filtert alles darunter) */
function klassenWahl() {
  const ks = klassenSj(ui.sj), el = $('wKlassen');
  el.innerHTML = ks.length ? `<div class="seg2 wseg" role="group" aria-label="Klasse wählen"><button type="button" data-act="kl" data-v="" aria-pressed="${!ui.klasse}">Alle Klassen</button>${ks.map(k => `<button type="button" data-act="kl" data-v="${esc(k.id)}" aria-pressed="${ui.klasse === k.id}">${esc(kLabel(k))}</button>`).join('')}</div>` : '';
}
/* Planungsstatus einer Stunde: geplant = Plan-Eintrag vorhanden und als vorbereitet markiert (it.mat) oder schon gehalten */
const planAus = o => !!o.aus || o.it?.ist === 'weg';
const istGeplant = o => !!(o.it && !planAus(o) && (o.it.mat || o.it.gehalten));
const stdName = r => (r.len || 1) > 1 ? `${r.std}.–${r.bis}. Stunde` : `${r.std}. Stunde`;
function slotHtml(o, kSel) {
  const {k, r, it} = o, kl = kSel ? '' : esc(k.name);
  if (planAus(o)) { const g = o.aus || it.titel || 'Ausgefallen'; return `<div class="slot aus"><span class="sh">${esc(stdName(r))}</span><span class="ss">Fällt aus</span>${kl ? `<span class="sc">${kl}</span>` : ''}<span class="sti">${esc(kurzT(g, 60))}</span></div>`; }
  const ok = istGeplant(o), ln = !!it && (it.typ === 'sa' || it.typ === 'ka'), fach = fachName(k.fach), thema = it && it.titel && it.typ !== 'puffer' ? it.titel : '';
  const aria = `${stdName(r)}, ${fach}${kSel ? '' : ', Klasse ' + k.name}${ln ? ', ' + TYPEN[it.typ].n : ''}, ${ok ? 'geplant' : it ? 'nicht geplant' : 'nicht geplant, noch nicht verplant'}. Klicken, um den Planungsstatus umzuschalten.`;
  return `<button type="button" class="slot ${ok ? 'ok' : 'no'}" data-act="wSlot" data-v="${esc(k.id + '|' + key(r))}" aria-label="${esc(aria)}"><span class="sh">${esc(stdName(r))}</span><span class="ss">${esc(fach)}</span>${kl ? `<span class="sc">${kl}</span>` : ''}${thema ? `<span class="sti">${esc(kurzT(thema, 60))}</span>` : ''}<span class="sst"><span aria-hidden="true">${ok ? '✓' : '!'}</span> ${ok ? 'Geplant' : 'Offen, nicht geplant'}</span>${ln ? '<span class="sln">Leistungsnachweis</span>' : ''}</button>`;
}
/* Klick auf einen Stundenblock: Planungsstatus umschalten (speichert wie „Vorbereitet?“ in plan.items[].mat) */
export async function slotUmschalten(v) {
  const {k, r} = stundeVon(v); if (!k || !r) return;
  const p = plan(k.id), it = r.it;
  if (!p) { toast('Für diese Klasse gibt es noch keine Sequenz. Lege sie unter „Planung“ an.'); return; }
  if (!it) { toast('Diese Stunde ist noch nicht verplant. Das geht unter „Planung“.'); return; }
  if (it.ist === 'weg') return;
  if (it.gehalten) { toast('Diese Stunde ist schon als gehalten abgehakt und gilt damit als geplant.'); return; }
  await planSetzen(p, p.items.map(x => x.id === it.id ? {...x, mat: !x.mat} : x), it.mat ? 'Als nicht geplant markiert.' : 'Als geplant markiert.');
}
function wochenplanHtml(mo, out, kSel, T, tm) {
  const hd = heute(), sj = sjInfo(ui.sj), {min, max} = wocheGrenzen(), ersteW = mo <= min, letzteW = mo >= max;
  const kopf = `<div class="wkopf"><button type="button" class="btn wpf" data-act="wk" data-v="-1" aria-label="Vorige Woche"${ersteW ? ' disabled' : ''}>‹</button><div class="wkw"><span class="kwl">KW ${kw(mo)}</span><span class="zr">${esc(zeitraum(mo))}</span></div><button type="button" class="btn wpf" data-act="wk" data-v="1" aria-label="Nächste Woche"${letzteW ? ' disabled' : ''}>›</button><button type="button" class="btn" data-act="wk" data-v="0" aria-label="Zur aktuellen Woche springen"${mo === aktWoche() ? ' aria-current="date"' : ''}>Heute</button></div>`;
  const leg = '<div class="wleg" aria-label="Legende"><span class="ok"><i></i>Geplant</span><span class="no"><i></i>Nicht geplant</span></div>';
  let cols = '';
  for (let i = 0; i < 5; i++) {
    const d = add(mo, i), x = T[d] || {t: 'vor'}, l = out.filter(o => o.r.d === d), tt = tm.filter(t => t.von <= d && (t.bis || t.von) >= d);
    const notes = [x.t === 'fe' || x.t === 'ft' ? `<span class="tag ${x.t === 'ft' ? 'red' : ''}">${esc(x.n)}</span>` : '', ...tt.map(t => `<span class="tag ${ARTEN[t.art]?.aus ? 'red' : 'amber'}">${esc(t.titel)}</span>`), d === sj.hj ? '<span class="tag blue">Zwischenzeugnis</span>' : ''].filter(Boolean).join(' ');
    const body = x.t === 'sch' && l.length ? `<div class="wslots">${l.map(o => slotHtml(o, kSel)).join('')}</div>` : '<div class="wleer">Kein Unterricht</div>';
    cols += `<section class="wcol${d === hd ? ' heute' : ''}" aria-label="${esc(WT[wd(d)])}, ${esc(langD(d))}"><div class="wdk"><b>${WT[wd(d)]}</b><span>${P(d).getDate()}.${P(d).getMonth() + 1}.</span>${d === hd ? '<span class="tag blue">heute</span>' : ''}</div>${notes ? `<div class="wdn">${notes}</div>` : ''}${body}</section>`;
  }
  return `<section class="panel wplan" aria-label="Wochenplan">${kopf}${leg}<div class="wcols">${cols}</div></section>`;
}
function renderWocheInnen() {
  klassenWahl();
  const mo = wocheStart(), fr = add(mo, 4), hd = heute(), z = zeiten(), sj = sjInfo(ui.sj), T = tage(sj);
  const {sel, kSel, out} = wocheDaten(mo), neu = !ui.wRaster;
  $('wHead').classList.toggle('neu', neu); $('wStats').classList.toggle('kpis', neu);
  $('wEyebrow').textContent = neu ? '' : `Woche · KW ${kw(mo)}${kSel ? ' · ' + kLabel(kSel) : ''}`;
  const wt = mo <= hd && hd <= add(mo, 6) ? 'Diese Woche' : mo > hd && mo <= add(hd, 7) ? 'Nächste Woche' : `${P(mo).getDate()}. ${MONLANG[P(mo).getMonth()]}`;
  if (neu) $('wTitel').innerHTML = `Meine Woche <span class="range">${esc(zeitraum(mo))}</span>`; else $('wTitel').textContent = wt;
  $('wSub').textContent = neu ? '' : `${langD(mo)} bis ${langD(fr)}`;
  const les = out.filter(x => !x.aus), plN = les.filter(x => x.it), ab = plN.filter(x => x.it.gehalten).length, ln = les.filter(x => x.it && (x.it.typ === 'sa' || x.it.typ === 'ka'));
  const offenAlle = sel.reduce((a, k) => a + (plan(k.id) ? istStand(k, plan(k.id)).offenL.length : 0), 0);
  const zaehl = out.filter(o => !planAus(o)), kpi = [[sumL(zaehl.map(o => o.r)), 'Wochenstunden', ''], [sumL(zaehl.filter(o => o.it && (o.it.typ === 'sa' || o.it.typ === 'ka')).map(o => o.r)), 'Leistungsnachweise diese Woche', ''], [sumL(zaehl.filter(o => !istGeplant(o)).map(o => o.r)), 'Noch nicht geplant', ' offen']];
  if (neu) $('wStats').innerHTML = kpi.map(([n, l, c]) => `<div class="stat${c}"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  else $('wStats').innerHTML = [[sumL(les.map(x => x.r)), 'Stunden'], [`${ab}/${plN.filter(x => x.r.d <= hd).length}`, 'bis heute abgehakt'], [ln.length, ln.length === 1 ? 'Leistungsnachweis' : 'Leistungsnachweise'], [offenAlle, 'offen insgesamt']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const tool = `<div class="panel wtool">${neu ? '' : `<div class="seg2" role="group" aria-label="Woche wählen"><button data-act="wk" data-v="-1" aria-label="Vorige Woche"${mo <= wocheGrenzen().min ? ' disabled' : ''}>‹ Vorige</button><button data-act="wk" data-v="0" aria-pressed="${!ui.woche}">Heute</button><button data-act="wk" data-v="1" aria-label="Nächste Woche"${mo >= wocheGrenzen().max ? ' disabled' : ''}>Nächste ›</button></div>`}
    ${offenAlle ? `<button class="btn sm" data-act="alleAb" data-v="" title="Alle vergangenen Stunden als wie geplant gehalten markieren">Bisherige Stunden abhaken (${offenAlle})</button>` : ''}<div class="seg2" role="group" aria-label="Darstellung der Woche" style="margin-left:auto"><button data-act="wRaster" data-v="" aria-pressed="${!ui.wRaster}">Wochenplan</button><button data-act="wRaster" data-v="k" aria-pressed="${ui.wRaster === 'k'}" title="Jede Stunde als Karte mit Abhaken, Hausaufgabe und weiteren Aktionen">Karten</button><button data-act="wRaster" data-v="1" aria-pressed="${ui.wRaster === '1'}">Stundenplan</button>${an('uebersicht') ? `<button data-act="wRaster" data-v="kl" aria-pressed="${ui.wRaster === 'kl'}" title="Alle Klassen dieser Woche auf einen Blick">Alle Klassen</button>` : ''}</div><details class="menu re"><summary class="btn sm">Exportieren</summary><div class="pop"><button data-act="wDruck">Als PDF zum Ausdrucken<small>A4 mit Stunden, Hausaufgaben, Material und To-dos</small></button>${an('uebersicht') ? '<button data-act="wRasterPdf">Stundenplan-Raster als PDF<small>A4 quer für die Mappe, alle Klassen</small></button>' : ''}<button data-act="kbWoche">Als Text kopieren<small>alle Stunden mit Lernzielen</small></button></div></details></div>`;
  if (!sel.length) { $('wBody').innerHTML = '<div class="panel"><div class="acts"><span class="hint">Noch keine Klassen für dieses Schuljahr.</span><button class="btn sm pri" data-act="klNeu">Erste Klasse anlegen</button></div></div>'; return; }
  const tm = termineSj(ui.sj).filter(t => !kSel || betrifft(t, kSel));
  if (neu) {
    $('wStats').hidden = false;
    $('wBody').innerHTML = wochenplanHtml(mo, out, kSel, T, tm) + todoKarte(mo, sel) + `<div class="wmehr">${tool}${an('heute') && mo <= hd && hd <= add(mo, 6) ? fokusHtml(sel) : ''}${wocheOben(mo, sel, out, true)}</div>`;
    return;
  }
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
  $('wBody').innerHTML = (dieseW && ui.wVoll && matchMedia('(max-width: 640px)').matches ? '<button class="btn" data-act="wVoll" data-v="" style="width:100%;margin-bottom:12px">Nur heute anzeigen</button>' : '') + (an('heute') && dieseW ? fokusHtml(sel) : '') + tool + wocheOben(mo, sel, out) + (ui.wRaster === 'kl' && an('uebersicht') ? uebersichtHtml(mo) : ui.wRaster === '1' ? rasterHtml(mo, out, kSel, T) : `<div class="wk">${h}</div>`);
}
/* Kopfbereich der Woche: Als Nächstes + To-dos */
export const TODO_AUTO = () => S.einstellungen.find(x => x.id === 'todoAuto')?.done || {};
export function autoTodos(mo, sel) {
  const fr = add(mo, 4), out = [];
  for (const k of sel) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d >= mo) { const ank = add(r.d, -allg().ankuendigung); if (ank <= fr && ank >= add(mo, -14)) out.push({key: `ank-${k.id}-${r.d}`, t: `Ankündigen: ${kLabel(k)}, ${r.it.titel.replace(/ \(.*$/, '')} am ${kurzD(r.d)} (spätestens ${kurzD(ank)})`, eilt: true, ank: k.id + '|' + key(r)}); }
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d <= fr && add(r.d, 14) >= mo) { const bis = add(r.d, 14); out.push({key: `korr-${k.id}-${r.d}`, t: `Korrektur ${kLabel(k)}: ${r.it.titel.replace(/ \(.*$/, '')} zurückgeben bis ${kurzD(bis)}`, eilt: bis <= fr}); }
  }
  return out;
}
function todoKarte(mo, sel) {
  const doc = S.einstellungen.find(x => x.id === 'todo-' + mo) || {items: []}, adone = TODO_AUTO(), auto = autoTodos(mo, sel);
  const todos = [...auto.map(x => `<li class="${adone[x.key] ? 'done' : ''}"><label><input type="checkbox" data-todo-auto="${esc(x.key)}" ${adone[x.key] ? 'checked' : ''}><span>${esc(x.t)}${x.eilt && !adone[x.key] ? ' <span class="tag red">diese Woche</span>' : ''}</span></label>${x.ank && !adone[x.key] ? `<button class="x" style="width:auto;padding:0 8px;font-size:12px" data-act="ankKopie" data-v="${esc(x.ank)}" title="Ankündigungstext kopieren">Text</button>` : ''}</li>`),
    ...(doc.items || []).map(x => `<li class="${x.done ? 'done' : ''}"><label><input type="checkbox" data-todo="${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}</span></label><button class="x" data-act="todoDel" data-v="${esc(x.id)}" aria-label="To-do löschen">×</button></li>`)].join('');
  return `<section class="panel wbox wtodo"><h3>To-dos dieser Woche</h3><ul class="todo">${todos || '<li class="hint" style="padding:4px 0">Noch nichts zu tun.</li>'}</ul>
      <div class="todoadd"><input id="todoNeu" type="text" placeholder="Neues To-do, z. B. Kopien für Mittwoch" aria-label="Neues To-do"><button class="btn sm" data-act="todoAdd">Hinzufügen</button></div></section>`;
}
function wocheOben(mo, sel, out, ohneTodo = false) {
  const hd = heute(), fr = add(mo, 4), sj = sjInfo(ui.sj), T = tage(sj), a = allg(), nx = [];
  const ab = hd > mo ? hd : mo;
  for (const k of sel) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d >= ab && r.d <= add(fr, 14)) { const ank = add(r.d, -a.ankuendigung); nx.push({d: r.d, c: r.it.typ === 'sa' ? 'lnsa' : 'lnka', t: `${kLabel(k)}: ${r.it.titel.replace(/ \(.*$/, '')}`, s: ank < hd ? 'angekündigt sein seit ' + kurzD(ank) : ank >= mo && ank <= fr ? `<b class="eilt">diese Woche ankündigen</b> (bis ${esc(kurzD(ank))})` : 'ankündigen bis ' + esc(kurzD(ank))}); } }
  const fe = sj.ferien.find(f => f.von > hd); if (fe) { const n = Object.entries(T).filter(([d, x]) => x.t === 'sch' && d >= hd && d < fe.von).length; nx.push({d: fe.von, c: 'fe', t: fe.n, s: `noch ${n} Schultag${n === 1 ? '' : 'e'}`}); }
  nx.sort((x, y) => x.d.localeCompare(y.d));
  const unvor = out.filter(o => o.it && o.r.d >= hd && !o.it.gehalten && !o.it.mat && o.it.typ !== 'puffer' && o.it.ist !== 'weg').length;
  const haK = out.filter(o => o.haVor && o.it).length;
  return ampelLeiste(sel) + `<div class="wtop${ohneTodo ? ' solo' : ''}"><section class="panel wbox"><h3>Demnächst</h3>
      <div class="wkpi">${!an('vorb') ? '' : unvor ? `<span class="tag amber">${unvor} Stunde${unvor === 1 ? '' : 'n'} noch nicht vorbereitet</span>` : out.some(o => o.it && o.r.d >= hd) ? '<span class="tag lime">Alle Stunden vorbereitet</span>' : ''}${haK ? `<span class="tag blue">${haK}× Hausaufgaben kontrollieren</span>` : ''}</div>
      <ul class="wnx">${nx.slice(0, 6).map(x => `<li><div class="dchip ${x.c}"><span>${MONATE[P(x.d).getMonth()]}</span><b>${P(x.d).getDate()}</b></div><div><div class="t">${esc(x.t)}</div><div class="s">${x.s}</div></div></li>`).join('') || '<li class="hint">Keine Leistungsnachweise in den nächsten drei Wochen.</li>'}</ul></section>${ohneTodo ? '' : todoKarte(mo, sel)}</div>`;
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
export async function wocheRasterPdf(mo) {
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
function rasterHtml(mo, out, kSel, T) {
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
export function wocheText(mo, nurTag) {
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

export function editItem(k, p, id) {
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
  [...(app.ki && an('verlauf') && it.typ !== 'sa' && it.typ !== 'ka' && row ? [['Stundenverlauf (KI)', async () => { setTimeout(() => verlaufDlg(k.id + '|' + key(row)), 50); }]] : []), ['Puffer danach einfügen', async () => { const i = p.items.findIndex(x => x.id === id), items = [...p.items]; items.splice(i + 1, 0, {id: newId('i'), typ: 'puffer', titel: 'Puffer', inhalte: [], notiz: ''}); await planSetzen(p, items, 'Puffer eingefügt, alles Folgende rückt nach.'); }]]);
}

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
    + (app.ki && an('verlauf') && !ln ? b('verlauf', it.verlauf ? 'Stundenverlauf ansehen' : 'Stundenverlauf mit KI', 'Phasen mit Minuten und Tafelbild') : '')
    + (r.d <= hd && !it.gehalten && !ln ? b('ist', 'Nur teilweise geschafft', 'Rest wird in der nächsten Stunde nachgeholt', ' data-a="teil"') : '')
    + (!it.gehalten && !ln && !it.fix ? b('ist', r.d <= hd ? 'Ist ausgefallen' : 'Fällt aus', 'mit einem Klick: der Stoff rückt eine Stunde nach', ' data-a="weg"') : '')
    + (an('vertretung') && !ln && it.typ !== 'puffer' ? b('vtStunde', 'Vertretungsblatt', 'eine Seite mit Ziel, Material und Aufgaben') : '')
    + b('kbIt', 'Thema kopieren', 'z. B. fürs digitale Klassenbuch');
}
