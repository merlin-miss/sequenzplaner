/* Sequenzplaner – Verschieben per Drag & Drop, Rückgängig (aus app.js ausgelagert) */
import {kurzD, kurzT} from '../core/datum.js';
import {themaFuerSegmente} from '../core/planung-ansicht.js';
import {diffVerschieben, lnNachVerschieben, verschieben, zuordnen} from '../core/sequenz.js';
import {plan} from '../core/zustand.js';
import {render, view} from './ansichten.js';
import {$, esc, pk, toast, ui} from './helfer.js';
import {cfgEdit, monatZu, tagFuer} from './planung.js';
import {put} from './speicher.js';

/* ---------- Verschieben, Rückgängig ---------- */
export const hist = [];
export let drag = null;
export function merk(p) { if (!p) return; hist.push({kid: p.id, items: JSON.parse(JSON.stringify(p.items)), ln: p.cfg?.ln ? JSON.parse(JSON.stringify(p.cfg.ln)) : null, gt: [...(p.geteilt || [])]}); if (hist.length > 60) hist.shift(); }
/* items speichern; cfgLn (die Leistungsnachweise der Planung) und geteilt (geteilte Doppelstunden) nur, wenn sie sich mit ändern */
export async function planSetzen(p, items, msg, cfgLn, geteilt) {
  const cur = plan(p.id); merk(cur);
  const neu = {...cur, items}; if (cfgLn && cur.cfg) { neu.cfg = {...cur.cfg, ln: cfgLn}; delete cfgEdit[cur.id]; }
  if (geteilt) { if (geteilt.length) neu.geteilt = geteilt; else delete neu.geteilt; }
  if (await put('plaene', neu) && msg) toast(msg, true);
}
export async function rueckgaengig() {
  const h = hist.pop(); if (!h) { toast('Nichts zum Rückgängigmachen.'); return; }
  const p = plan(h.kid); if (!p) return;
  if (view() === 'planung') ui.klasse = h.kid; $('toast').hidden = true; const alt = {...p, items: h.items, ...(h.ln && p.cfg ? {cfg: {...p.cfg, ln: h.ln}} : {})}; if (h.gt?.length) alt.geteilt = h.gt; else delete alt.geteilt; await put('plaene', alt); delete cfgEdit[p.id]; toast('Rückgängig gemacht.');
}
function pvAus() { document.querySelectorAll('.seq tr.pv, .seq tr.pvZiel').forEach(tr => { tr.classList.remove('pv', 'pvZiel'); const s = tr.querySelector('.it'); if (s?.dataset.orig != null) { s.textContent = s.dataset.orig; delete s.dataset.orig; } tr.querySelectorAll('.pvb').forEach(b => b.remove()); const art = tr.querySelector('td[data-l=Art]'); if (art?.dataset.orig != null) { art.innerHTML = art.dataset.orig; delete art.dataset.orig; } }); }
function pvZeig() {
  pvAus(); if (!drag?.ziel) { drag && (drag.hint.textContent = 'Auf eine andere Stunde ziehen'); return; }
  const k = pk(), p = plan(k.id), items = verschieben(k, p, drag.id, drag.ziel); if (!items) return;
  const D = diffVerschieben(k, p, items, drag.id), it = p.items.find(x => x.id === drag.id);
  const zn = zuordnen(k, {...p, items}).rows, tn = themaFuerSegmente(zn), tidVon = new Map(zn.map((r, i) => [r.it?.id, tn[i]]));
  for (const tr of document.querySelectorAll('.seq tr[data-k]')) {
    const neu = D.nach.get(tr.dataset.k), alt = D.vor.get(tr.dataset.k); if (!neu || neu.id === alt?.id) continue;
    const sp = tr.querySelector('.it'); if (!sp) continue;
    if (sp.dataset.orig == null) sp.dataset.orig = sp.textContent; sp.textContent = neu.titel;
    const art = tr.querySelector('td[data-l=Art]'); if (art) { if (art.dataset.orig == null) art.dataset.orig = art.innerHTML; const [txt, stil] = tagFuer(k, p, neu, tidVon.get(neu.id)); art.innerHTML = `<span class="tag" style="${stil}">${esc(txt)}</span>`; }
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
  /* Schulaufgabe oder Kurzarbeit: Wunschtermin in der Planung nachziehen, Nummern neu vergeben */
  let ausgabe = items, cfgLn;
  if (it.typ === 'sa' || it.typ === 'ka') { const r = lnNachVerschieben(k, p, items, id, v); ausgabe = r.items; cfgLn = r.cfgLn; }
  await planSetzen(p, ausgabe, teile.join(' · '), cfgLn);
}
function dragEnde(ausfuhren) {
  const d = drag; drag = null; if (!d) return;
  d.ghost?.remove(); d.line?.remove(); d.hint?.remove(); pvAus(); d.tr?.classList.remove('dragging'); document.body.classList.remove('dnd');
  cancelAnimationFrame(d.raf);
  if (ausfuhren && d.ziel && d.ziel !== d.tr.dataset.k) { const k = pk(), p = plan(k.id), items = verschieben(k, p, d.id, d.ziel); if (items) { monatZu.set(d.ziel.slice(0, 7), true); verschiebenAnwenden(k, p, d.id, items); } else render(); } else if (d.moved) render();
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
export function initVerschieben1() {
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
  /* Tastatur: Enter nimmt die Stunde auf, Pfeiltasten wählen die Stelle (nur sichtbare Zeilen), Enter legt ab, Esc bricht ab */
  let kb = null;
  const sichtbar = () => [...document.querySelectorAll('.seq tr[data-k]:not([hidden])')];
  const kbMarkiere = () => {
    document.querySelectorAll('.seq tr.kbziel').forEach(t => t.classList.remove('kbziel'));
    document.querySelector(`.seq tr[data-k="${CSS.escape(kb.ziel)}"]`)?.classList.add('kbziel');
    kb.hint.textContent = `„${kurzT(kb.titel, 40)}“: Pfeiltasten wählen die Stelle, Enter bestätigt, Esc bricht ab`;
  };
  const kbEnde = () => { if (!kb) return; kb.hint.remove(); document.querySelectorAll('.seq tr.kbziel, .seq tr.kbaktiv').forEach(t => t.classList.remove('kbziel', 'kbaktiv')); kb = null; };
  document.addEventListener('keydown', async ev => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && (view() === 'planung' || view() === 'woche') && !ev.target.matches('input,textarea') && !$('dlg').open) { ev.preventDefault(); rueckgaengig(); return; }
    if (kb) {
      if (ev.key === 'Escape') { ev.preventDefault(); kbEnde(); return; }
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        const trs = sichtbar(), i = trs.findIndex(t => t.dataset.k === kb.ziel), z = trs[Math.max(0, Math.min(trs.length - 1, i + (ev.key === 'ArrowUp' ? -1 : 1)))];
        if (z) { kb.ziel = z.dataset.k; kbMarkiere(); }
        return;
      }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const {id, von, ziel} = kb; kbEnde();
        if (ziel === von) return;
        const k = pk(), p = plan(k.id), items = verschieben(k, p, id, ziel);
        if (items) { monatZu.set(ziel.slice(0, 7), true); ui.fokus = id; await verschiebenAnwenden(k, p, id, items); } else render();
      }
      return;
    }
    const g = ev.target.closest?.('[data-grip]'); if (!g || ev.key !== 'Enter') return;
    ev.preventDefault();
    const tr = g.closest('tr');
    kb = {id: g.dataset.grip, von: tr.dataset.k, ziel: tr.dataset.k, titel: tr.querySelector('.it')?.textContent || 'Stunde', hint: document.createElement('div')};
    kb.hint.className = 'dndhint'; document.body.append(kb.hint); tr.classList.add('kbaktiv'); kbMarkiere();
  });

}

