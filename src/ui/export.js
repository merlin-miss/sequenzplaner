/* Sequenzplaner – Exporte: Excel, PDF, CSV, Stoffverteilungsplan, Druckansicht (aus app.js ausgelagert) */
/* global XLSX */
import {add, heute, key, kurzD, kw, langD, stdLabel, sumL, wd} from '../core/datum.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {pruef, regelFuer, zuordnen} from '../core/sequenz.js';
import {klassenSj} from '../core/stunden.js';
import {S, plan, thema} from '../core/zustand.js';
import * as libs from '../lib/libs.js';
import {$, app, esc, fachName, kLabel, kursName, pk, toast, ui} from './helfer.js';
import {macOpen} from './ical.js';
import {pdfT} from './ln.js';
import {matById} from './material.js';
import {TYPEN, WT, cfgFuer, zeiten} from './planung.js';
import {TODO_AUTO, autoTodos, wocheDaten} from './woche.js';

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

/* ---------- Druckansicht „Meine Woche“ (PDF) ---------- */
export async function wocheDruck(mo) {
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

/* ---------- Export ---------- */
const KOPF = [['datum', 'Datum'], ['tag', 'Tag'], ['std', 'Stunde'], ['zeit', 'Uhrzeit'], ['hj', 'Halbjahr'], ['art', 'Art'], ['lernbereich', 'Lernbereich'], ['thema', 'Thema'], ['stundenthema', 'Stundenthema'], ['ziele', 'Lernziele'], ['inhalte', 'Inhalte'], ['prueft', 'Prüfungsstoff'], ['notiz', 'Notiz']];
export function exportZeilen(k) {
  const p = plan(k.id); if (!p) return [];
  const {rows, aus} = zuordnen(k, p), z = zeiten();
  const out = rows.map((r, i) => { const it = r.it || {typ: 'frei', titel: 'noch nicht verplant'}, th = thema(it.themaId), pr = pruef(rows, i);
    return {k: key(r), datum: langD(r.d), iso: r.d, tag: WT[wd(r.d)], std: r.len > 1 ? r.std + '–' + r.bis : r.std, stdL: stdLabel(r), bis: r.bis || r.std, zeit: z.beginn[r.std - 1] || '', hj: r.hj, typ: it.typ, art: (TYPEN[it.typ]?.n || it.typ) + (it.ex ? ' (Stegreifaufgabe möglich)' : ''), lernbereich: th?.lernbereich || '', thema: th?.titel || '', stundenthema: it.titel || '', ziele: (it.ziele || []).join('\n'), inhalte: (it.inhalte || []).join('; '), prueft: pr && pr.length ? pr.map(g => g.titel + (g.inhalte.length ? ' (' + g.inhalte.map(c => c.split(':')[0]).join('; ') + ')' : '')).join(' | ') : '', notiz: it.notiz || ''}; });
  for (const r of aus) out.push({k: key(r), datum: langD(r.d), iso: r.d, tag: WT[wd(r.d)], std: r.len > 1 ? r.std + '–' + r.bis : r.std, stdL: stdLabel(r), bis: r.bis || r.std, zeit: z.beginn[r.std - 1] || '', hj: r.hj, typ: 'aus', art: 'fällt aus', lernbereich: '', thema: '', stundenthema: r.grund, ziele: '', inhalte: '', prueft: '', notiz: ''});
  return out.sort((a, b) => a.k.localeCompare(b.k));
}
const dateiName = (k, ext) => `Sequenz_${k.name}_${k.fach}_${k.sj}.${ext}`.replace(/[^\wäöüÄÖÜß.-]+/g, '_');
export async function speichern(name, blob, text) {
  if (app.downloads) { try { await app.downloads.save({filename: name, data: blob}); return; } catch (e) { if (e?.code === 'cancelled' || e?.code === 'declined') return; } }
  if (text != null) { const d = $('dlg'); d.innerHTML = `<form method="dialog"><h3>${esc(name)}</h3><p class="hint" style="margin:0">Herunterladen ist in dieser Ansicht nicht möglich. Text kopieren und als Datei speichern.</p><textarea rows="14" readonly id="expTxt">${esc(text)}</textarea><div class="acts"><button class="btn pri" type="button" data-act="copyExp">Kopieren</button><button class="btn" value="x">Schließen</button></div></form>`; d.showModal(); }
  else toast('Herunterladen ist in dieser Ansicht nicht möglich.');
}
function xlsxSheet(k) {
  const z = exportZeilen(k), ws = XLSX.utils.aoa_to_sheet([KOPF.map(x => x[1]), ...z.map(r => KOPF.map(([c]) => r[c]))]);
  ws['!cols'] = [12, 5, 7, 8, 9, 22, 30, 30, 40, 60, 50, 50, 30].map(w => ({wch: w}));
  ws['!autofilter'] = {ref: 'A1:M1'};
  return ws;
}
export async function exportieren(art) {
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
