/* Sequenzplaner – Ansicht „Woche“, Ist-Stand, Klassenbuch, Heute-Karte (aus app.js ausgelagert) */
import {ampel, ausfallEintragen, ausfallFolgen} from '../core/alltag.js';
import {P, add, heute, key, kurzD, kurzT, kw, langD, newId, stdLabel, wd} from '../core/datum.js';
import {pin, zuordnen} from '../core/sequenz.js';
import {klassenSj, stunden} from '../core/stunden.js';
import {dienstEintraege, jeTag} from '../core/dienste.js';
import {dienstHtml} from './dienste.js';
import {sjInfo, sjLabel, sjNachDatum, tage} from '../core/schuljahr.js';
import {todoAnsicht, todoFarbe, todoVorwahl} from '../core/todo.js';
import {S, allg, plan} from '../core/zustand.js';
import {$, an, app, esc, fachName, kLabel, opts, toast, ui} from './helfer.js';
import {fuelleKennzahlen, klassenfilter} from './bausteine.js';
import {openForm} from './ical.js';
import {verlaufDlg} from './ki.js';
import {lnWochen} from './ln.js';
import {themenVon} from './material.js';
import {TYPEN, WT, zeiten} from './planung.js';
import {aufsichtSchluessel, kennzahlenWoche, klassenFarbe, pausenAus, pauseZeit, planStatus, plusMinuten, tagKopf, wochenZusammenfassung} from '../core/meine-woche.js';
import {put} from './speicher.js';
import {merk, planSetzen} from './verschieben.js';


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
  /* Die Karte „Abgehakt bis heute“ entfällt in der Planung, es bleiben Ampel und nächster Leistungsnachweis */
  const b2 = an('ampel') ? ampelBox(k, p) : st.verzug ? `<div class="sb bad"><span class="lbl" style="margin:0">Hinter dem Plan</span><b>${st.verzug} ${st.verzug === 1 ? 'Einheit' : 'Einheiten'}</b>${st.puffer.length ? `<span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span><button class="btn sm" data-act="pufNutz" data-v="${esc(k.id)}">Puffer am ${esc(kurzD(st.puffer[0].d))} dafür nutzen</button>` : '<span class="hint">Kein Puffer mehr. Kürze ein Thema oder verschiebe einen Leistungsnachweis.</span>'}</div>`
    : `<div class="sb ok"><span class="lbl" style="margin:0">Zeitplan</span><b>Im Plan</b><span class="hint">Noch ${st.puffer.length} Puffer bis Schuljahresende.</span></div>`;
  const b3 = st.nLn ? `<div class="sb${st.verzug > st.pufVorLn.length ? ' bad' : ''}"><span class="lbl" style="margin:0">Nächster Leistungsnachweis</span><b style="font-size:20px">${esc(kurzD(st.nLn.d))}</b><span class="hint">${esc(st.nLn.it.titel.replace(/ \(.*$/, ''))} · davor ${st.pufVorLn.length} Puffer${st.verzug > st.pufVorLn.length ? '. Der Prüfungsstoff passt so nicht mehr ganz davor.' : ''}</span></div>` : '';
  return `<div class="stand">${b2}${b3}</div>`;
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
      items.splice(i + 1, 0, {id: newId('i'), typ: it.typ, themaId: it.themaId, titel: 'Fortsetzung: ' + it.titel.replace(/^Fortsetzung: /, ''), inhalte: it.inhalte || [], ziele: [], nach: true, vonId: it.id, ...(it.verteilt === false ? {verteilt: false} : {})});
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
/* neuer Wert für ui.woche, n Wochen weiter (begrenzt; die aktuelle Woche heißt ''), ohne ui zu ändern */
/* Die Woche ist ein Versatz zur aktuellen Woche, ohne Obergrenze. Die aktuelle Woche heißt ''. */
export function wocheSchritt(n) { const ziel = add(wocheStart(), 7 * n); return ziel === aktWoche() ? '' : ziel; }
/* Schuljahr einer Woche: Datum bestimmt das Schuljahr, nicht die Auswahl oben. Stunden, Ferien und Klassen kommen aus diesem Jahr. */
export const wocheSj = mo => sjNachDatum(mo);
/* „14.12. – 18.12.2026“ (über den Jahreswechsel mit beiden Jahren) */
export function zeitraum(mo) {
  const a = P(mo), b = P(add(mo, 4)), t = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.';
  return a.getFullYear() === b.getFullYear() ? `${t(a)} – ${t(b)}${b.getFullYear()}` : `${t(a)}${a.getFullYear()} – ${t(b)}${b.getFullYear()}`;
}
export function wocheDaten(mo, alle = false) {
  const ks = klassenSj(wocheSj(mo)), kSel = alle ? null : ks.find(k => k.id === ui.klasse), sel = kSel ? [kSel] : ks, bis = add(mo, 4), out = [];
  for (const k of sel) {
    const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id), alle = stunden(k, sj, T).filter(s => s.d >= mo && s.d <= bis);
    const voll = p ? zuordnen(k, p).rows : [];
    const rows = p ? voll.filter(r => r.d >= mo && r.d <= bis) : alle.filter(s => !s.grund).map(s => ({...s, it: undefined}));
    for (const r of rows) { const vor = p ? voll[voll.indexOf(r) - 1] : null; out.push({k, r, it: r.it, p, haVor: vor?.it?.ha ? {t: vor.it.ha, d: vor.d} : null}); }
    for (const s of alle.filter(s => s.grund)) out.push({k, r: s, aus: s.grund, tmId: s.tmId});
  }
  return {sel, kSel, out: out.sort((a, b) => a.r.d.localeCompare(b.r.d) || a.r.std - b.r.std || kLabel(a.k).localeCompare(kLabel(b.k)))};
}
/* Fokus über das Neuzeichnen retten (Tastaturbedienung) */
const fokusMerken = () => { const a = document.activeElement; return a?.closest?.('#v-woche') && a.dataset && (a.dataset.act || a.dataset.todo || a.dataset.todoAuto) ? {...a.dataset} : null; };
function fokusZurueck(f) {
  if (!f) return;
  const L = [...document.querySelectorAll('#v-woche [data-act], #v-woche [data-todo], #v-woche [data-todo-auto]')], gl = (a, b) => ['act', 'v', 'todo', 'todoAuto'].every(k => (a[k] ?? '') === (b[k] ?? ''));
  (L.find(x => gl(x.dataset, f)) || (f.act === 'wk' ? L.find(x => x.dataset.act === 'wk' && x.dataset.v === '0') : null))?.focus({preventScroll: true});
}
export function renderWoche() { const f = fokusMerken(); renderWocheInnen(); fokusZurueck(f); }
/* Klassenwahl als Segmentcontrol oben auf der Seite (filtert alles darunter) */
function klassenWahl(sj) {
  const ks = klassenSj(sj), el = $('wKlassen');
  el.innerHTML = ks.length ? klassenfilter({klassen: ks.map(k => ({id: k.id, text: kLabel(k)})), aktiv: ui.klasse, alle: true}) : '';
}
/* Eine Liste für Kennzahlen und Zusammenfassung: dieselben Stunden der angezeigten Woche */
const zahlenVon = out => kennzahlenWoche(out.map(o => ({aus: planAus(o), it: o.it, geplant: istGeplant(o), len: o.r.len || 1})));
/* Planungsstatus einer Stunde: geplant = Plan-Eintrag mit gesetztem Attribut `geplant` oder schon gehalten */
const planAus = o => !!o.aus || o.it?.ist === 'weg';
const istGeplant = o => !!(o.it && !planAus(o) && (o.it.geplant || o.it.gehalten));
const stdName = r => (r.len || 1) > 1 ? `${r.std}.–${r.bis}. Stunde` : `${r.std}. Stunde`;
function slotHtml(o, kSel) {
  const {k, r, it} = o, kl = kSel ? '' : esc(k.name);
  if (planAus(o)) { const g = o.aus || it.titel || 'Ausgefallen'; return `<div class="slot aus"><span class="sh">${esc(stdName(r))}</span><span class="ss">Fällt aus</span>${kl ? `<span class="sc">${kl}</span>` : ''}<span class="sti">${esc(kurzT(g, 60))}</span></div>`; }
  const ok = istGeplant(o), ln = !!it && (it.typ === 'sa' || it.typ === 'ka'), fach = fachName(k.fach), thema = it && it.titel && it.typ !== 'puffer' ? it.titel : '';
    const aria = `${stdName(r)}, ${fach}${kSel ? '' : ', Klasse ' + k.name}${ln ? ', ' + TYPEN[it.typ].n : ''}, ${ok ? 'geplant' : it ? 'nicht geplant' : 'nicht geplant, noch nicht verplant'}. Öffnet die Stundenplanung.`;
  return `<button type="button" class="slot ${ok ? 'ok' : 'no'}" data-act="wSlot" data-v="${esc(k.id + '|' + key(r))}" aria-label="${esc(aria)}"><span class="sh">${esc(stdName(r))}</span><span class="ss">${esc(fach)}</span>${kl ? `<span class="sc">${kl}</span>` : ''}${thema ? `<span class="sti">${esc(kurzT(thema, 60))}</span>` : ''}<span class="sst"><span aria-hidden="true">${ok ? '✓' : '!'}</span> ${ok ? 'Geplant' : 'Offen, nicht geplant'}</span>${ln ? '<span class="sln">Leistungsnachweis</span>' : ''}</button>`;
}
/* Eine Stunde im Raster: Klasse als Etikett, darunter Stundenthema, Farbe vom Lernbereich */
/* Stundenkarte im Entwurf: weiße Fläche, linker Rand in der Klassenfarbe, Klasse klein, Thema fett, Typ als Präfix.
   Geplant: grüner Punkt und grauer Text. Nicht geplant: roter Text, gestrichelter Rand, Titel „Thema fehlt“. */
function wzHtml(o, kSel) {
  const {k, r, it} = o, kl = kSel ? '' : esc(k.name), fach = fachName(k.fach), kc = klassenFarbe(k, klassenReihe(k));
  if (planAus(o)) return `<div class="wz aus" style="--kc:${kc}"><span class="wzk">${kl || esc(fach)}</span><b>${esc(o.aus || it?.titel || 'Fällt aus')}</b></div>`;
  const ok = istGeplant(o), ln = !!it && (it.typ === 'sa' || it.typ === 'ka');
  const typ = it && it.typ && it.typ !== 'stoff' && it.typ !== 'puffer' ? (TYPEN[it.typ]?.n || '') : '';
  const titel = ok && it?.titel && it.typ !== 'puffer' ? it.titel : 'Thema fehlt';
  const praefix = ok && typ ? typ + ' · ' : '';
  const aria = `${stdName(r)}, ${fach}${kSel ? '' : ', Klasse ' + k.name}${ln ? ', Leistungsnachweis' : ''}, ${ok ? 'geplant' : 'nicht geplant'}, ${titel}. Öffnet die Stundenplanung.`;
  return `<button type="button" class="wz ${ok ? 'ok' : 'no'}" style="--kc:${kc}" data-act="wSlot" data-v="${esc(k.id + '|' + key(r))}" aria-label="${esc(aria)}"><span class="wzk">${kl || esc(fach)}</span><b>${esc(kurzT(praefix + titel, 70))}</b>${ln ? '<span class="sln">Leistungsnachweis</span>' : ''}<span class="wzs"><span aria-hidden="true">${ok ? '●' : ''}</span>${ok ? 'geplant' : 'nicht geplant'}</span></button>`;
}
/* Position der Klasse im Schuljahr, für die Standardfarbe */
const klassenReihe = k => Math.max(0, klassenSj(k.sj).indexOf(k));
/* Pausenzeile im Raster: Zeitfenster links, je Tag die Aufsicht als Chip (nur lesen) */
function pauseZeile(p, mo, beginn, dauer) {
  const z = pauseZeit(beginn, dauer, p), tage5 = [0, 1, 2, 3, 4].map(i => add(mo, i)), hd = heute();
  const zellen = tage5.map(d => { const a = (S.einstellungen.find(x => x.id === 'aufsicht')?.map || {})[aufsichtSchluessel(d, p.nach)]; return `<td class="wr-pause${d === hd ? ' heute' : ''}">${a ? `<span class="wr-aufs">${esc(a)}</span>` : ''}</td>`; }).join('');
  return `<tr class="wr-p"><th scope="row" class="wr-z">Pause<span>${esc(z.von)}–${esc(z.bis)}</span></th>${zellen}</tr>`;
}
/* Wochenraster wie im Stundenplan: Zeilen Stunden mit Uhrzeit, Spalten Mo–Fr, oben Termine und Notizen */
function wochenRasterHtml(mo, out, kSel, T, dAm) {
  const hd = heute(), {beginn} = zeiten(), tage5 = [0, 1, 2, 3, 4].map(i => add(mo, i));
  const maxStd = Math.max(6, ...out.map(o => (o.r.std || 0) + (o.r.len || 1) - 1));
  const kopf = `<tr><th scope="col" class="wr-z"><span class="sr">Stunde</span></th>${tage5.map(d => { const x = T[d] || {t: 'vor'}, t5 = tagKopf(d, hd, x); return `<th scope="col"${t5.heute ? ' class="heute"' : ''}><b class="wd">${WT[wd(d)]}</b><span class="dt">${P(d).getDate()}.${P(d).getMonth() + 1}.</span>${t5.heute ? '<em class="wr-heute">heute</em>' : ''}${t5.ferien !== null ? `<em class="wr-ferien">${esc(t5.ferien)}</em>` : ''}</th>`; }).join('')}</tr>`;
  /* Dienste stehen oben, eine Zeile für die Woche (ohne feste Stunde). Pausen stehen als eigene Zeilen zwischen den Stunden. */
  const dienstZeile = Object.keys(dAm).length ? `<tr class="wr-dn"><th scope="row" class="wr-z"><b>Dienste</b></th>${tage5.map(d => `<td class="wr-tag wr-dn-z">${dAm[d] ? dienstHtml(dAm[d]) : ''}</td>`).join('')}</tr>` : '';
  const {dauer} = zeiten(), pausen = pausenAus(zeiten());
  const zeilen = dienstZeile + Array.from({length: maxStd}, (_, i) => i + 1).map(std => {
    const zeile = `<tr><th scope="row" class="wr-z"><b>${std}. Std.</b>${beginn[std - 1] ? `<span>${esc(beginn[std - 1])} – ${esc(plusMinuten(beginn[std - 1], dauer))}</span>` : ''}</th>${tage5.map(d => {
      const x = T[d] || {t: 'vor'}, l = x.t === 'sch' ? out.filter(o => o.r.d === d && o.r.std === std) : [], cls = ['wr-tag', (x.t === 'fe' || x.t === 'ft') ? 'ferien' : '', d === hd ? 'heute' : ''].filter(Boolean).join(' ');
      return `<td class="${cls}">${l.map(o => wzHtml(o, kSel)).join('')}</td>`;
    }).join('')}</tr>`;
    const nach = pausen.filter(p => p.nach === std).map(p => pauseZeile(p, mo, beginn, dauer)).join('');
    return zeile + nach;
  }).join('');
  return `<div class="wras"><table class="wr" aria-label="Wochenraster"><thead>${kopf}</thead><tbody>${zeilen}</tbody></table></div>`;
}
function wochenplanHtml(mo, out, kSel, T, dAm) {
  const hd = heute();
  const kopf = `<div class="wkopf"><button type="button" class="btn wpf" data-act="wk" data-v="-1" aria-label="Vorige Woche">‹</button><div class="wkw"><span class="kwl">KW ${kw(mo)}</span><span class="zr">${esc(zeitraum(mo))}</span></div><button type="button" class="btn wpf" data-act="wk" data-v="1" aria-label="Nächste Woche">›</button><button type="button" class="btn" data-act="wk" data-v="0" aria-label="Zur aktuellen Woche springen"${mo === aktWoche() ? ' aria-current="date"' : ''}>Heute</button></div>`;
  const leg = '<div class="wleg" aria-label="Legende"><span class="ok"><i></i>Geplant</span><span class="no"><i></i>Nicht geplant</span></div>';
  let cols = '';
  for (let i = 0; i < 5; i++) {
    const d = add(mo, i), x = T[d] || {t: 'vor'}, l = out.filter(o => o.r.d === d);
    const feiertag = x.t === 'fe' || x.t === 'ft' ? `<span class="wdf">${esc(x.n)}</span>` : '';
    const dienst = dAm[d] ? dienstHtml(dAm[d]) : '';
    const body = x.t === 'sch' && l.length ? `<div class="wslots">${l.map(o => slotHtml(o, kSel)).join('')}</div>` : '<div class="wleer">Kein Unterricht</div>';
    cols += `<section class="wcol${d === hd ? ' heute' : ''}" aria-label="${esc(WT[wd(d)])}, ${esc(langD(d))}"><div class="wdk"><b>${WT[wd(d)]}</b><span>${P(d).getDate()}.${P(d).getMonth() + 1}.</span>${d === hd ? '<span class="tag blue">heute</span>' : ''}${feiertag}</div>${dienst}${body}</section>`;
  }
  const zus = wochenZusammenfassung(zahlenVon(out));
  return `<section class="panel wplan" aria-label="Wochenplan">${kopf}<div class="wlegzeile">${leg}<p class="wsum${zus.leer ? ' leer' : ''}" aria-live="polite">${esc(zus.text)}</p></div><div class="wcols">${cols}</div>${wochenRasterHtml(mo, out, kSel, T, dAm)}</section>`;
}
function renderWocheInnen() {
  const mo = wocheStart(), sjW = wocheSj(mo), T = tage(sjInfo(sjW));
  klassenWahl(sjW);
  const {sel, kSel, out} = wocheDaten(mo);
  /* Dienste gelten für die ganze Schule, nicht für eine Klasse: sie erscheinen auch bei Klassenwahl */
  const dAm = jeTag(dienstEintraege(mo, add(mo, 4)));
  $('wHead').classList.add('neu'); $('wStats').hidden = false;
  $('wEyebrow').textContent = ''; $('wSub').textContent = '';
  $('wTitel').innerHTML = `Meine Woche <span class="range">${esc(zeitraum(mo))}</span>`;
  const zahl = zahlenVon(out);
  fuelleKennzahlen($('wStats'), [
    {wert: zahl.stunden, label: 'Wochenstunden', akzent: true},
    {wert: zahl.ln, label: 'Leistungsnachweise diese Woche'},
    {wert: zahl.offen, label: 'Noch nicht geplant', akzent: true, zahlAkzent: true},
  ]);
  /* Ohne Klassen in diesem Schuljahr bleibt der Wochenplan mit Pfeilen sichtbar, nur mit Leerzustand und Hinweis */
  const hinweis = sel.length ? '' : `<div class="panel wleerhinweis"><p class="hint" style="margin:0">Für das Schuljahr ${esc(sjLabel(sjW))} gibt es noch keine Klassen. Unter Einrichtung › Klassen lassen sie sich anlegen.</p></div>`;
  $('wBody').innerHTML = hinweis + ampelLeiste(sel) + wochenplanHtml(mo, out, kSel, T, dAm) + todoKarte(mo, sel, klassenSj(sjW));
}
/* Kopfbereich der Woche: Als Nächstes + To-dos */
export const TODO_AUTO = () => S.einstellungen.find(x => x.id === 'todoAuto')?.done || {};
export function autoTodos(mo, sel) {
  const fr = add(mo, 4), out = [];
  for (const k of sel) { const p = plan(k.id); if (!p) continue;
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d >= mo) { const ank = add(r.d, -(r.it.typ === 'ka' ? allg().ankuendigungKa : allg().ankuendigung)); if (ank <= fr && ank >= add(mo, -14)) out.push({key: `ank-${k.id}-${r.d}`, t: `Ankündigen: ${kLabel(k)}, ${r.it.titel.replace(/ \(.*$/, '')} am ${kurzD(r.d)} (spätestens ${kurzD(ank)})`, eilt: true, ank: k.id + '|' + key(r), kl: k.id}); }
    for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.d <= fr && add(r.d, 14) >= mo) { const bis = add(r.d, 14); out.push({key: `korr-${k.id}-${r.d}`, t: `Korrektur ${kLabel(k)}: ${r.it.titel.replace(/ \(.*$/, '')} zurückgeben bis ${kurzD(bis)}`, eilt: bis <= fr, kl: k.id}); }
  }
  return out;
}
/* ks: alle Klassen des Schuljahrs der Woche. Die Filterung übernimmt todoAnsicht, auch für die Zahl offener To-dos. */
function todoKarte(mo, sel, ks) {
  const doc = S.einstellungen.find(x => x.id === 'todo-' + mo) || {items: []}, adone = TODO_AUTO(), auto = autoTodos(mo, sel);
  const {sichtbar, offen, namen} = todoAnsicht([...auto.map(x => ({...x, id: x.key, done: !!adone[x.key], auto: true})), ...(doc.items || []).map(x => ({...x, auto: false}))], ui.klasse, ks);
  /* Etikett: Klassenname, bei Alle Klassen auch „Allgemein“; in einer Klassenansicht bleiben allgemeine To-dos ohne Etikett */
  const etikett = x => x.kl ? `<span class="todo-kl ${todoFarbe(ks.find(k => k.id === x.kl))}">${esc(namen.get(x.kl))}</span>` : ui.klasse ? '' : `<span class="todo-kl ${todoFarbe(null)}">Allgemein</span>`;
  const todos = sichtbar.map(x => x.auto
    ? `<li class="${x.done ? 'done' : ''}"><label><input type="checkbox" data-todo-auto="${esc(x.key)}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}${x.eilt && !x.done ? ' <span class="tag red">diese Woche</span>' : ''}</span></label>${etikett(x)}${x.ank && !x.done ? `<button class="x" style="width:auto;padding:0 8px;font-size:12px" data-act="ankKopie" data-v="${esc(x.ank)}" title="Ankündigungstext kopieren">Text</button>` : ''}</li>`
    : `<li class="${x.done ? 'done' : ''}"><label><input type="checkbox" data-todo="${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}</span></label>${etikett(x)}<details class="menu re"><summary class="x" title="Weitere Aktionen" aria-label="Weitere Aktionen für ${esc(x.t)}">⋯</summary><div class="pop"><button type="button" data-act="todoDel" data-v="${esc(x.id)}">Löschen</button></div></details></li>`).join('');
  const kName = ks.find(k => k.id === ui.klasse)?.name;
  const klVor = opts([['', 'Allgemein'], ...ks.map(k => [k.id, kLabel(k)])], todoVorwahl(ui.klasse, ks));
  return `<section class="panel wbox wtodo"><h3>To-dos dieser Woche${offen ? ` (${offen})` : ''}</h3><ul class="todo">${todos || `<li class="hint" style="padding:4px 0">${kName ? `Noch nichts für ${esc(kName)}.` : 'Noch nichts zu tun.'}</li>`}</ul>
      <div class="todoadd"><input id="todoNeu" type="text" placeholder="Neues To-do, z. B. Kopien für Mittwoch" aria-label="Neues To-do"><select id="todoKl" class="todokl" aria-label="Klasse für dieses To-do">${klVor}</select><button class="btn sm" data-act="todoAdd">Hinzufügen</button></div></section>`;
}
/* Ist gegen Soll: eine Zeile mit Ampel je Klasse */
function ampelLeiste(sel) {
  if (!an('ampel')) return '';
  if (!sel.length) return '';
  return `<div class="ampl" role="list" aria-label="Ist gegen Soll je Klasse">${sel.map(k => {
    const p = plan(k.id), st = planStatus(k, p);
    if (!st.im) return `<button class="ampc nicht" role="listitem" data-act="klPlan" data-v="${esc(k.id)}" title="Für ${esc(kLabel(k))} gibt es noch keinen Plan"><i class="amp rot" aria-hidden="true"></i><b>${esc(kLabel(k))}</b><span>nicht im Plan</span></button>`;
    const a = ampel(k, p, heute());
    return `<button class="ampc" role="listitem" data-act="klPlan" data-v="${esc(k.id)}" title="${esc(a.text)}. Noch ${a.stundenBis} Stunden bis ${a.grenzeArt === 'hj' ? 'zum Halbjahr' : 'zum Schuljahresende'}.">${ampelDot(a)}<b>${esc(kLabel(k))}</b><span>${esc(ampelKurz(a))} · ${a.stundenBis} Std. bis ${a.grenzeArt === 'hj' ? 'HJ' : 'SJ-Ende'}</span></button>`;
  }).join('')}</div>`;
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
    {k: 'typ', l: 'Typ', t: 'select', o: Object.entries(TYPEN).filter(([t]) => t !== 'frei').map(([t, x]) => [t, x.n])},
    {k: 'fix', l: 'Termin (nur für Schulaufgaben und Kurzarbeiten fest)', t: 'select', o: L},
    {k: 'titel', l: 'Stundenthema', full: true}, {k: 'ziele', l: 'Lernziele (eins pro Zeile)', t: 'area'}, {k: 'inhalte', l: 'Inhalte (eine pro Zeile)', t: 'area'}, {k: 'notiz', l: 'Notiz', t: 'area'}, {k: 'ha', l: 'Hausaufgabe', t: 'area'},
    {k: 'ex', l: 'Hier ist eine Stegreifaufgabe möglich', t: 'check', full: true},
    ...(an('material') ? [{k: 'material', l: 'Material', t: 'mat', th: themenVon(k, p, it)}] : [])
  ], {...it, material: it.material || [], fix: it.fix || (row ? key(row) : ''), inhalte: (it.inhalte || []).join('\n'), ziele: (it.ziele || []).join('\n'), ex: !!it.ex}, async v => {
    const neu = {...it, typ: v.typ, titel: v.titel.trim(), inhalte: v.inhalte.split('\n').map(x => x.trim()).filter(Boolean), ziele: v.ziele.split('\n').map(x => x.trim()).filter(Boolean), notiz: v.notiz.trim(), ha: v.ha.trim(), ex: v.ex, material: v.material ?? it.material ?? []};
    if (v.typ === 'sa' || v.typ === 'ka') neu.fix = v.fix; else delete neu.fix;
    if (neu.titel !== it.titel || neu.inhalte.length) delete neu.verteilt; /* selbst bearbeitet: nicht mehr „noch nicht verteilt“ */
    await planSetzen(p, p.items.map(x => x.id === id ? neu : x));
  }, async () => { await planSetzen(p, p.items.filter(x => x.id !== id), 'Gelöscht, alles Folgende rückt auf.'); },
  [...(app.ki && an('verlauf') && it.typ !== 'sa' && it.typ !== 'ka' && row ? [['Stundenverlauf (KI)', async () => { setTimeout(() => verlaufDlg(k.id + '|' + key(row)), 50); }]] : []), ['Puffer danach einfügen', async () => { const i = p.items.findIndex(x => x.id === id), items = [...p.items]; items.splice(i + 1, 0, {id: newId('i'), typ: 'puffer', titel: 'Puffer', inhalte: [], notiz: ''}); await planSetzen(p, items, 'Puffer eingefügt, alles Folgende rückt nach.'); }]]);
}

/* ---------- Heute-Karte ---------- */

/* Einheitliche Knöpfe und Menüs für eine Stunde */
