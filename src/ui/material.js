/* Sequenzplaner – Material aus der Aufgabenwerkstatt (aus app.js ausgelagert) */
import {pruef, zuordnen} from '../core/sequenz.js';
import {S, thema} from '../core/zustand.js';
import {$, an, esc, toast} from './helfer.js';
import {openForm} from './ical.js';
import {planSetzen} from './verschieben.js';

/* ---------- Material aus der Aufgabenwerkstatt ---------- */
export const matById = id => S.material.find(m => m.id === id);
const ART_K = {Stegreifaufgabe: 'Ex', Kurzarbeit: 'KA', Schulaufgabe: 'SA', Klausur: 'Klausur', Kolloquium: 'Koll.', 'Übung': 'Übung', Arbeitsblatt: 'AB', Abiturvorbereitung: 'Abi'};
export const artK = a => ART_K[a] || (a ? a.slice(0, 6) : 'Aufgabe');
export const matSuch = m => normS([m.titel, m.art, m.operator, m.afb ? 'AFB ' + m.afb : '', m.text.slice(0, 400), ...(m.themaIds || []).map(id => thema(id)?.titel || '')].join(' '));
export function normS(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss'); }
export function matChips(it) {
  if (!an('material')) return '';
  const ms = (it.material || []).map(matById).filter(Boolean); if (!ms.length) return '';
  return `<div class="mats">${ms.map(m => `<button class="mchip" data-act="matZeig" data-v="${esc(m.id)}" title="${esc(m.art + ': ' + m.titel)}"><b>${esc(artK(m.art))}</b><span>${esc(m.titel)}</span></button>`).join('')}</div>`;
}
/* Themen, zu denen eine Stunde passt: eigenes Thema oder (bei Leistungsnachweisen) der Prüfungsstoff */
export function themenVon(k, p, it) {
  if (it.themaId) return [it.themaId];
  const {rows} = zuordnen(k, p), i = rows.findIndex(r => r.it === it), pr = i >= 0 ? pruef(rows, i) : null;
  return pr ? pr.map(g => g.id).filter(Boolean) : [];
}
export function matPickHtml(f, v) {
  const sel = new Set(v || []), th = new Set(f.th || []);
  if (!S.material.length) return `<div class="full"><span class="lbl">${esc(f.l)}</span><p class="hint" style="margin:0">Noch kein Material vorhanden. In der Aufgabenwerkstatt „Alles exportieren“ und die Datei unter Einrichtung › Fächer und Lehrplan ablegen. <button type="button" class="btn sm" data-act="thOpen">Dorthin</button></p></div>`;
  const ms = [...S.material].sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || ((b.themaIds || []).some(x => th.has(x)) - (a.themaIds || []).some(x => th.has(x))) || a.titel.localeCompare(b.titel, 'de'));
  const zuTh = ms.filter(m => (m.themaIds || []).some(x => th.has(x))).length;
  return `<fieldset class="full matpick" data-k="${f.k}" style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)} <span class="mpN"></span></legend>
    <input type="search" class="mq" placeholder="In allen ${S.material.length} Aufgaben suchen …" aria-label="Material suchen">
    <div class="ml">${ms.map(m => { const passt = (m.themaIds || []).some(x => th.has(x)); return `<label data-s="${esc(matSuch(m))}" data-th="${passt ? 1 : ''}" ${sel.has(m.id) || passt ? '' : 'hidden'}><input type="checkbox" name="${f.k}" value="${esc(m.id)}" ${sel.has(m.id) ? 'checked' : ''}><span><b style="color:var(--blue)">${esc(artK(m.art))}</b> · ${esc(m.titel)}</span><small>${esc([m.afb ? 'AFB ' + m.afb : '', m.be !== '' ? m.be + ' BE' : '', m.minuten !== '' ? m.minuten + ' min' : '', m.operator, (m.themaIds || []).map(x => thema(x)?.titel).filter(Boolean)[0] || ''].filter(Boolean).join(' · '))}</small></label>`; }).join('')}
    <p class="mh" ${zuTh ? 'hidden' : ''}>${th.size ? 'Zu diesem Thema gibt es in der Werkstatt noch keine Aufgaben. Oben in allen suchen.' : 'Oben suchen, um Aufgaben zu finden.'}</p></div></fieldset>`;
}
export function matPickWire(form) {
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
export function matZeig(id) {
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
export function matWahl(k, p, it) {
  openForm('Material zuordnen', [{k: 'material', l: (it.titel || 'Stunde') + ' · Aufgaben aus der Werkstatt', t: 'mat', th: themenVon(k, p, it)}], {material: it.material || []}, async v => {
    await planSetzen(p, p.items.map(x => x.id === it.id ? {...x, material: v.material} : x), v.material.length ? `${v.material.length} Material zugeordnet.` : 'Material entfernt.');
  });
}

/* ---------- Ereignisse ---------- */
/* Lehrplanthemen aus dem Export der Aufgabenwerkstatt übernehmen */
export function findArr(o, n) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (Array.isArray(o[n])) return o[n];
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v[n])) return v[n];
  return null;
}
/* Aufgabe der Werkstatt → kompaktes Material */
export function matDoc(a) {
  if (a && a.data && typeof a.data === 'object' && !a.text) a = {...a.data, id: a.id};
  if (!a || !a.id) return null;
  const t = String(a.text || '').trim(), erste = t.split('\n').map(x => x.replace(/^[#>*\-\s]+/, '').trim()).find(Boolean) || '';
  return {id: String(a.id), titel: String(a.titel || erste || 'Aufgabe').slice(0, 140), art: a.art || '', afb: a.afb || '', be: a.be ?? '', minuten: a.minuten ?? '', operator: a.operator || '',
    themaIds: [...new Set([...(Array.isArray(a.themaIds) ? a.themaIds : []), a.themaId].filter(Boolean))], text: t.slice(0, 2500), erwartung: String(a.erwartung || '').trim().slice(0, 2500),
    quelle: [a.quelle, a.seite ? 'S. ' + a.seite : '', a.nr ? 'Nr. ' + a.nr : ''].filter(Boolean).join(', '), status: a.status || ''};
}
