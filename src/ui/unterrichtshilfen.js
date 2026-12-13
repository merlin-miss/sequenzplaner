/* Sequenzplaner – Vertretung, „Ich kann …“-Checkliste, Wiederholung zum Einstieg (aus app.js ausgelagert) */
import {add, heute, key, kurzD, langD, stdLabel} from '../core/datum.js';
import {sjInfo, tage} from '../core/schuljahr.js';
import {zuordnen} from '../core/sequenz.js';
import {klassenSj, stunden} from '../core/stunden.js';
import {S, plan, thema} from '../core/zustand.js';
import * as libs from '../lib/libs.js';
import {speichern} from './export.js';
import {$, an, app, esc, fachName, kLabel, toast, ui} from './helfer.js';
import {openForm} from './ical.js';
import {lnKontext, matMin, pdfT} from './ln.js';
import {matById, themenVon} from './material.js';
import {zeiten} from './planung.js';
import {put} from './speicher.js';
import {planSetzen} from './verschieben.js';
import {stundeVon} from './woche.js';

/* ---------- Vertretung bei eigener Abwesenheit ---------- */
function vertretungStunden(tmId) {
  const out = [], hd = heute();
  for (const k of klassenSj(ui.sj)) { const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id), rows = p ? zuordnen(k, p).rows : [];
    for (const s of stunden(k, sj, T).filter(s => s.tmId === tmId)) { const vor = rows.filter(r => r.it && r.d < s.d && r.it.typ !== 'puffer' && r.it.ist !== 'weg').pop(); out.push({k, s, vor: vor?.it || null, key: k.id + '|' + key(s)}); } }
  return out.sort((a, b) => key(a.s).localeCompare(key(b.s)));
}
export function vertretungDlg(tmId) {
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
export async function vertretungPdf(tmId) {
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
export function vtStundeDlg(v) {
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
export function ichKannDlg(v) {
  const x = ichKannListe(v); if (!x) return; const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Selbsteinschätzung · ${esc(kLabel(x.c.k))} · ${esc(x.c.it.titel.replace(/ \(.*$/, ''))} am ${esc(kurzD(x.c.r.d))}</span><h3>„Ich kann …“-Checkliste</h3></div>
    ${x.grp.length ? `<div class="ichk">${x.grp.map(([t, l]) => `<h5>${esc(t)}</h5><ul>${l.map(z => `<li>${esc(z)}</li>`).join('')}</ul>`).join('')}</div><p class="hint" style="margin:0">Aus den Lernzielen der Stunden bis zum Leistungsnachweis. Fehlen Lernziele, ergänzt „Mit KI formulieren“ in der Planung sie.</p>` : '<p class="hint" style="margin:0">Für den Prüfungsstoff sind noch keine Lernziele oder Inhalte hinterlegt.</p>'}
    <div class="acts"><button class="btn pri" type="button" data-act="ichKannPdf" data-v="${esc(v)}" ${x.grp.length ? '' : 'disabled'}>PDF zum Austeilen</button><button class="btn" type="button" data-act="ichKannTxt" data-v="${esc(v)}" ${x.grp.length ? '' : 'disabled'}>Als Text kopieren (mebis)</button><button class="btn" value="x">Schließen</button></div></form>`;
  if (!d.open) d.showModal();
}
export function ichKannText(v) {
  const x = ichKannListe(v); if (!x) return '';
  return `Checkliste zur ${x.c.it.titel.replace(/ \(.*$/, '')} am ${langD(x.c.r.d)} (${fachName(x.c.k.fach)}, ${kLabel(x.c.k)})\nKreuze ehrlich an: sicher / teilweise / noch unsicher.\n\n` + x.grp.map(([t, l]) => `${t}\n` + l.map(z => `☐ ${z}`).join('\n')).join('\n\n');
}
export async function ichKannPdf(v) {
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
export function spiralHtml(k, rows, i, it, v) {
  if (!an('spiral')) return '';
  const q = spiralQuellen(rows, i, rows[i].d); if (!q.length) return '';
  const fr = it.einstieg?.length ? `<ul>${it.einstieg.map(f => `<li>${esc(f.frage)}${f.antwort ? `<div class="a">${esc(f.antwort)}</div>` : ''}</li>`).join('')}</ul>` : `<ul>${q.map(x => `<li><b>${esc(x.l)}:</b> ${esc(x.it.titel)}${(x.it.ziele || [])[0] ? ` <span class="a">· ${esc(ichKann(x.it.ziele[0]).replace(/^Ich kann /, '').replace(/\.$/, ''))}</span>` : ''}</li>`).join('')}</ul>`;
  return `<div class="spir"><h4>Wiederholung zum Einstieg · 5 min</h4>${fr}${app.ki ? `<button class="btn" data-act="spiral" data-v="${v}">${it.einstieg?.length ? 'Neue Fragen' : 'Fragen mit KI formulieren'}</button>` : ''}</div>`;
}
export async function spiralKi(v, btn) {
  if (!app.ki) return; const {k, r} = stundeVon(v); if (!r?.it) return;
  const p = plan(k.id), rows = zuordnen(k, p).rows, i = rows.findIndex(x => x.it?.id === r.it.id), q = spiralQuellen(rows, i, r.d); if (!q.length) return;
  if (btn) { btn.disabled = true; btn.textContent = 'KI formuliert …'; }
  const prompt = `Du bist Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium, Jahrgangsstufe ${k.jgst}. Formuliere für einen 5-minütigen Wiederholungseinstieg (Spiralprinzip) genau ${q.length} kurze, eindeutig beantwortbare Fragen, je eine zu diesen früheren Stunden:
${q.map((x, n) => `${n + 1}. ${x.l}: ${x.it.titel}${(x.it.ziele || []).length ? ' – Lernziele: ' + x.it.ziele.join('; ') : (x.it.inhalte || []).length ? ' – Inhalte: ' + x.it.inhalte.join('; ') : ''}`).join('\n')}
Die Fragen sollen in 1 Minute im Kopf oder mit Stichworten lösbar sein. Antworte nur mit JSON: [{"frage":"…","antwort":"knappe Musterantwort"}]`;
  try {
    const res = await app.ki.json(prompt, {modelTier: 'quick'}), arr = (Array.isArray(res) ? res : res?.fragen || []).filter(x => x?.frage).slice(0, 4).map(x => ({frage: String(x.frage).slice(0, 240), antwort: String(x.antwort || '').slice(0, 240)}));
    if (!arr.length) throw new Error('leer');
    const cur = plan(k.id); await planSetzen(cur, cur.items.map(x => x.id === r.it.id ? {...x, einstieg: arr} : x), 'Wiederholungsfragen gespeichert.');
  } catch (e) { toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : 'Die Fragen konnten nicht erstellt werden.'); if (btn) { btn.disabled = false; btn.textContent = 'Fragen mit KI formulieren'; } }
}
