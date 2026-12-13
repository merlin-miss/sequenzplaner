/* Sequenzplaner – Leistungsnachweise: zusammenstellen, ankündigen, nachbereiten (aus app.js ausgelagert) */
import {add, heute, kurzD, kw, langD, newId, stdLabel, wd} from '../core/datum.js';
import {sjLabel} from '../core/schuljahr.js';
import {pruef, regelFuer, zuordnen} from '../core/sequenz.js';
import {klassenSj} from '../core/stunden.js';
import {S, plan, thema} from '../core/zustand.js';
import * as libs from '../lib/libs.js';
import {speichern} from './export.js';
import {$, an, esc, fachName, kLabel, toast, ui} from './helfer.js';
import {closeDlg, openForm} from './ical.js';
import {artK, matById} from './material.js';
import {TYPEN, WT, zeiten} from './planung.js';
import {planSetzen} from './verschieben.js';
import {montag, stundeVon} from './woche.js';

/* ---------- Leistungsnachweise: zusammenstellen, ankündigen, nachbereiten ---------- */
export const lnArt = it => !it ? null : it.typ === 'sa' ? 'sa' : it.typ === 'ka' ? 'ka' : it.ex && it.typ !== 'puffer' ? 'ex' : null;
const LN_ART = {sa: ['Schulaufgabe', 'Klausur'], ka: ['Kurzarbeit'], ex: ['Stegreifaufgabe']};
const LN_N = {sa: 'Schulaufgabe', ka: 'Kurzarbeit', ex: 'Stegreifaufgabe'};
export const FB = {gut: 'lief gut', viel: 'zu viel Stoff', wenig: 'zu wenig Stoff', uebung: 'mehr Übung nötig'};
export function lnMenu(k, r, it, v) {
  if (!an('ln')) return '';
  const a = lnArt(it); if (!a) return '';
  const ln = a !== 'ex', vorbei = r.d <= heute();
  return `<button data-act="lnBau" data-v="${v}">${it.ln?.ids?.length ? `${LN_N[a]}: Aufgaben (${it.ln.ids.length})` : LN_N[a] + ' zusammenstellen'}<small>Aufgaben aus der Werkstatt, Zeit, BE und AFB im Blick</small></button>${ln ? `<button data-act="ankKopie" data-v="${v}">Ankündigung kopieren<small>Termin und Prüfungsstoff für die Klasse</small></button><button data-act="ichKann" data-v="${v}">„Ich kann …“-Checkliste<small>Selbsteinschätzung für die Schüler</small></button>` : ''}${ln && vorbei ? `<button data-act="ergebnis" data-v="${v}">${it.ergebnis ? 'Ergebnis ändern' : 'Ergebnis eintragen'}<small>Notenspiegel, schwache Themen, Wiederholung</small></button>` : ''}`;
}
export function lnKontext(v) {
  const {k, r} = stundeVon(v); if (!r?.it) return null;
  const p = plan(k.id), rows = zuordnen(k, p).rows, i = rows.findIndex(x => x.it?.id === r.it.id), it = rows[i].it, a = lnArt(it);
  const pr = pruef(rows, i) || [], ids = pr.map(g => g.id).filter(Boolean);
  if (a === 'ex' && it.themaId && !ids.includes(it.themaId)) ids.push(it.themaId);
  return {k, p, r: rows[i], it, a, pr, ids, rows, i};
}
export const matMin = m => Number(m.minuten) || Number(m.be) || 5;
const afbN = m => { const x = String(m.afb || '').toUpperCase(); return x.includes('III') ? 3 : x.includes('II') ? 2 : x.includes('I') ? 1 : 0; };
let lnSt = null;
export function lnBau(v) {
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
export function lnAuto() {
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
export function lnDlgRender(neu) {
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
export function initLn1() {
  document.addEventListener('change', ev => {
    if (!lnSt || !$('dlg').open) return;
    if (ev.target.dataset?.lnm) { ev.target.checked ? lnSt.ids.add(ev.target.dataset.lnm) : lnSt.ids.delete(ev.target.dataset.lnm); $('lnSum').innerHTML = lnSumHtml(); $('dlg').querySelectorAll('[data-act=lnPdf],[data-act=lnKopie]').forEach(x => { x.disabled = !lnSt.ids.size; }); }
    else if (ev.target.id === 'lnZiel') { lnSt.ziel = Math.max(5, Number(ev.target.value) || lnSt.ziel); $('lnSum').innerHTML = lnSumHtml(); }
  });
}

export async function lnSpeichern(still) {
  const c = lnKontext(lnSt.v); if (!c) return;
  const ln = {ids: [...lnSt.ids], ziel: lnSt.ziel};
  if (JSON.stringify(c.it.ln || {}) === JSON.stringify(ln)) { if (!still) closeDlg(); return; }
  await planSetzen(c.p, c.p.items.map(x => x.id === c.it.id ? {...x, ln} : x), still ? '' : `${ln.ids.length} Aufgaben gespeichert.`);
  if (!still) closeDlg();
}
export const pdfT = t => String(t || '').replace(/[→⇒]/g, '->').replace(/[←]/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=').replace(/[✓✔]/g, 'x').replace(/[^\x00-\xFF€„“”‘’–—•…]/g, '?');
function lnAufgaben(v) { const c = lnKontext(v); return c ? {c, ms: (c.it.ln?.ids || [...(lnSt?.ids || [])]).map(matById).filter(Boolean)} : null; }
export function lnText(v) {
  const x = lnAufgaben(v); if (!x) return ''; const {c, ms} = x;
  return `${LN_N[c.a]} ${fachName(c.k.fach)} · ${kLabel(c.k)} · ${langD(c.r.d)}\nBearbeitungszeit: ${c.it.ln?.ziel || lnSt?.ziel || ''} min\n\n` + ms.map((m, i) => `${i + 1}. ${m.text}${m.be !== '' ? ` (${m.be} BE)` : ''}`).join('\n\n') + `\n\nErwartungshorizont\n` + ms.map((m, i) => `${i + 1}. ${m.erwartung || '–'}`).join('\n\n');
}
export async function lnPdf(v) {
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
export function ankText(k, r) {
  const rows = zuordnen(k, plan(k.id)).rows, i = rows.findIndex(x => x.it?.id === r.it.id), pr = pruef(rows, i) || [], it = rows[i].it, z = zeiten();
  const WTL = {Mo: 'Montag', Di: 'Dienstag', Mi: 'Mittwoch', Do: 'Donnerstag', Fr: 'Freitag'}, dauer = it.ln?.ziel || (it.typ === 'sa' ? Number(regelFuer(k).saDauer) || 45 : 30);
  return `Ankündigung ${TYPEN[it.typ].n} in ${fachName(k.fach)} (${kLabel(k)})\n\nTermin: ${WTL[WT[wd(r.d)]] || WT[wd(r.d)]}, ${langD(r.d)}, ${stdLabel(r)}${z.beginn[r.std - 1] ? ' (ab ' + z.beginn[r.std - 1] + ' Uhr)' : ''}\nBearbeitungszeit: ${dauer} Minuten\n\nPrüfungsstoff:\n` + pr.map(g => { const inh = (thema(g.id)?.inhalte || g.inhalte).map(x => x.split(':')[0].trim()).filter(x => x && !/^fachbegriffe/i.test(x)); return `- ${g.titel}${inh.length ? ': ' + [...new Set(inh)].join(', ') : ''}`; }).join('\n') + `\n\nZur Vorbereitung eignen sich eure Hefteinträge, Arbeitsblätter und die Übungsaufgaben aus dem Unterricht.`;
}
/* Ergebnis eintragen */
export function ergebnisDlg(v) {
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
export function ergHtml(it) {
  const e = it?.ergebnis; if (!e) return '';
  const mx = Math.max(1, ...e.spiegel), sw = (e.schwach || []).map(id => thema(id)?.titel || id);
  return `<div class="erg"><b>Ergebnis:</b> Ø ${esc(e.schnitt || '–')}<span class="spg" title="Notenspiegel ${e.spiegel.join(' / ')}">${e.spiegel.map(n => `<i style="height:${Math.max(2, n / mx * 22)}px"></i>`).join('')}</span>${sw.length ? ` · schwach: ${esc(sw.join(', '))}` : ''}${e.notiz ? ` · ${esc(e.notiz)}` : ''}</div>`;
}
export function lnEntwHtml(k, p, Z) {
  const l = Z.rows.filter(r => r.it?.ergebnis?.schnitt); if (!l.length) return '';
  const n = x => Number(String(x).replace(',', '.')) || 0;
  return `<div class="panel" style="margin-bottom:16px"><h3 style="margin:0 0 8px">Leistungsentwicklung</h3><table class="t"><tbody>${l.map((r, i) => { const s = n(r.it.ergebnis.schnitt), vor = i ? n(l[i - 1].it.ergebnis.schnitt) : 0, d = vor ? s - vor : 0;
    return `<tr><td class="nw">${esc(kurzD(r.d))}</td><td>${esc(r.it.titel.replace(/ \(.*$/, ''))}${(r.it.ergebnis.schwach || []).length ? `<br><span class="hint">schwach: ${esc(r.it.ergebnis.schwach.map(id => thema(id)?.titel || id).join(', '))}</span>` : ''}</td><td class="n"><b>Ø ${esc(r.it.ergebnis.schnitt)}</b>${d ? ` <span class="tag ${d < 0 ? 'lime' : 'red'}">${d < 0 ? '▲ besser' : '▼ schwächer'} ${Math.abs(d).toFixed(1).replace('.', ',')}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}
/* Rückmeldung nach der Stunde */
export function fbHtml(it, v) { if (!an('fb')) return ''; return `<div class="fb">Wie lief's?${Object.entries(FB).map(([a, t]) => `<button data-act="fb" data-a="${a}" data-v="${v}" aria-pressed="${it.fb === a}">${esc(t)}</button>`).join('')}<button data-act="fb" data-a="notiz" data-v="${v}" aria-pressed="${!!it.fbNotiz}">${it.fbNotiz ? 'Notiz ✓' : '+ Notiz'}</button></div>`; }
export function vjHtml(it) { const vj = it?.vorjahr; if (!vj || (!vj.fb && !vj.notiz)) return ''; return `<div class="vj"><b>Letztes Jahr${vj.sj ? ' (' + esc(sjLabel(vj.sj)) + ')' : ''}:</b> ${esc([FB[vj.fb], vj.notiz].filter(Boolean).join(' · '))}</div>`; }
/* Korrekturlast */
function lnAlle() {
  const out = [];
  for (const k of klassenSj(ui.sj)) { const p = plan(k.id); if (!p) continue; for (const r of zuordnen(k, p).rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka')) out.push({k, d: r.d, typ: r.it.typ, id: r.it.id}); }
  return out;
}
export function lnWochen(ohneId) { const w = {}; for (const l of lnAlle()) if (l.id !== ohneId) (w[montag(l.d)] ||= []).push(`${kLabel(l.k)} ${l.typ === 'sa' ? 'SA' : 'KA'}`); return w; }
export function korrLastHtml() {
  const L = lnAlle(), mo0 = montag(heute()), out = [];
  for (let i = 0; i < 10; i++) { const mo = add(mo0, i * 7), fr = add(mo, 4);
    const offen = L.filter(l => l.d <= fr && add(l.d, 14) >= mo), last = offen.reduce((a, l) => a + (l.typ === 'sa' ? 2 : 1), 0);
    out.push({mo, last, offen}); }
  const mx = Math.max(4, ...out.map(x => x.last));
  if (!L.length) return '<p class="hint" style="margin:0">Noch keine Schulaufgaben oder Kurzarbeiten geplant.</p>';
  return out.map(x => `<div class="kr ${x.last >= 5 ? 'hoch' : x.last >= 3 ? 'mittel' : ''}" title="${esc(x.offen.map(l => kLabel(l.k) + ' ' + (l.typ === 'sa' ? 'Schulaufgabe' : 'Kurzarbeit') + ' vom ' + kurzD(l.d)).join(', ') || 'keine Korrekturen')}"><span>KW ${kw(x.mo)}</span><div class="bb"><i style="width:${x.last / mx * 100}%"></i></div><b>${x.offen.length || ''}</b>${x.offen.length ? `<small>${esc(x.offen.map(l => kLabel(l.k) + ' ' + (l.typ === 'sa' ? 'SA' : 'KA')).join(', '))}</small>` : ''}</div>`).join('') + '<p class="hint" style="margin:4px 0 0">Schulaufgaben zählen doppelt. Orange ab 3, rot ab 5 Punkten.</p>';
}
