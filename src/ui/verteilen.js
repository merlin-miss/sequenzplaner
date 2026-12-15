/* Sequenzplaner – Fenster „Stunden verteilen“: die Inhalte eines Lernbereichs auf seine Unterrichtsstunden legen.
   Inhalt antippen, dann die Stunde antippen. Das Stundenthema folgt den Inhalten, lässt sich aber überschreiben. Gespeichert wird erst mit „Fertig“. */
import {kurzD, stdLabel} from '../core/datum.js';
import {inhalteGleichmaessig, lbTitel, stundenTitel, verteilenAnwenden, zuordnen} from '../core/sequenz.js';
import {plan, thema} from '../core/zustand.js';
import {$, app, esc, pk, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {kiTitel} from './ki.js';
import {abdeckung} from './planung.js';
import {planSetzen} from './verschieben.js';

const istFb = x => /^fachbegriffe/i.test(x);
const kopf = x => String(x).split(':')[0].trim();
let VT = null;

/* Zustand aus dem Plan aufbauen. Inhalte werden als Nummern im Pool geführt, damit nichts doppelt oder verloren geht. */
export function vtOeffnen(tid) {
  const k = pk(), p = k && plan(k.id), t = thema(tid); if (!p || !t) return;
  const rows = zuordnen(k, p).rows.filter(r => r.it && r.it.typ === 'stoff' && r.it.themaId === tid);
  if (!rows.length) { toast('Zu diesem Lernbereich gibt es keine Unterrichtsstunden.'); return; }
  const pool = [...new Set((t.inhalte || []).filter(x => !istFb(x)))];
  const idx = x => { let i = pool.indexOf(x); if (i < 0) { pool.push(x); i = pool.length - 1; } return i; };
  const stunden = rows.map(r => {
    const inh = (r.it.inhalte || []).filter(x => !istFb(x)).map(idx), verteilt = r.it.verteilt !== false;
    return {id: r.it.id, d: r.d, label: `${kurzD(r.d)} ${stdLabel(r)}`, inh, gehalten: !!r.it.gehalten, titel: r.it.titel || '',
      eigen: verteilt && !!r.it.titel && r.it.titel !== stundenTitel(inh.map(i => pool[i]))};
  });
  VT = {kid: k.id, tid, stunden, pool, arm: null, sure: false, ki: !!app.ki};
  vtZeichnen();
}
const titelVon = s => s.eigen ? s.titel : s.inh.length ? stundenTitel(s.inh.map(i => VT.pool[i])) : '';
function vtZeichnen() {
  const t = thema(VT.tid), d = $('dlg'), arm = VT.arm !== null, nutz = VT.pool.map((_, i) => VT.stunden.filter(s => s.inh.includes(i)).length);
  const oben = d.querySelector('.vt-r')?.scrollTop || 0, obenL = d.querySelector('.vt-l')?.scrollTop || 0;
  const offen = nutz.filter(n => !n).length;
  d.className = 'vtdlg';
  d.innerHTML = `<form method="dialog" class="vtf" novalidate>
    <div class="vt-h"><h3>Stunden verteilen</h3><p class="hint">${esc(lbTitel(t))} · ${VT.stunden.length} ${VT.stunden.length === 1 ? 'Stunde' : 'Stunden'}, ${VT.pool.length} Inhalte</p></div>
    <div class="vt-tb"><button type="button" class="btn sm" data-sw="vtGleich">Gleichmäßig verteilen</button>${VT.ki ? '<button type="button" class="btn sm" data-sw="vtKi" title="Die KI verteilt die Inhalte und formuliert Thema und Lernziele. Sie ersetzt die Stunden dieses Lernbereichs.">Mit KI vorschlagen</button>' : ''}<button type="button" class="btn sm${VT.sure ? ' red' : ''}" data-sw="vtLeer">${VT.sure ? 'Wirklich leeren?' : 'Leeren'}</button>
      <span class="vt-hw" role="status">${arm ? 'Jetzt eine Stunde antippen, in die der Inhalt kommt.' : 'Inhalt antippen, dann die Stunde.'}</span></div>
    <div class="vt-b${arm ? ' armed' : ''}">
      <div class="vt-r"><h4>Inhalte</h4>${VT.pool.map((x, i) => `<button type="button" class="vt-c${VT.arm === i ? ' sel' : ''}${nutz[i] ? ' ok' : ''}" data-sw="vtArm" data-v="${i}" aria-pressed="${VT.arm === i}"><span>${esc(x)}</span><span class="n">${nutz[i] ? nutz[i] + '×' : ''}</span></button>`).join('')}
        ${(t.inhalte || []).some(istFb) ? '<p class="hint" style="margin:8px 0 0">Die Fachbegriffe des Lernbereichs stehen an der letzten Stunde.</p>' : ''}</div>
      <div class="vt-l"><h4>Stunden</h4>${VT.stunden.map((s, j) => `<div class="vt-s${s.gehalten ? ' done' : ''}" ${arm ? `data-sw="vtZu" data-v="${j}" role="button" tabindex="0" aria-label="Inhalt in die Stunde ${esc(s.label)} legen"` : ''}>
          <div class="vt-sh"><b>${esc(s.label)}</b>${s.gehalten ? '<span class="hint">gehalten</span>' : ''}</div>
          <input data-swt="${j}" value="${esc(titelVon(s))}" placeholder="${esc(lbTitel(t))}" aria-label="Stundenthema ${esc(s.label)}">
          <div class="vt-ch">${s.inh.map(i => `<button type="button" class="vt-x" data-sw="vtWeg" data-v="${j}" data-i="${i}" title="${esc(VT.pool[i])} entfernen" aria-label="${esc(kopf(VT.pool[i]))} entfernen">${esc(kopf(VT.pool[i]))}</button>`).join('')}</div></div>`).join('')}</div>
    </div>
    <div class="vt-f"><span class="${offen ? 'vt-w' : 'vt-ok'}">${offen ? `${offen} ${offen === 1 ? 'Inhalt hat' : 'Inhalte haben'} noch keine Stunde` : 'Alle Inhalte sind verteilt'}</span><span class="sp"></span><button type="button" class="btn" data-sw="vtAb">Abbrechen</button><button type="button" class="btn pri" data-sw="vtOk">Fertig</button></div></form>`;
  if (!d.open) d.showModal();
  const r = d.querySelector('.vt-r'), l = d.querySelector('.vt-l'); if (r) r.scrollTop = oben; if (l) l.scrollTop = obenL;
}
async function vtFertig() {
  const k = pk(), cur = plan(VT.kid), t = thema(VT.tid); if (!k || !cur || !t) { VT = null; closeDlg(); return; }
  const zuord = VT.stunden.map(s => ({id: s.id, inhalte: s.inh.map(i => VT.pool[i]), titel: s.eigen ? s.titel : '', eigen: s.eigen}));
  const items = verteilenAnwenden(cur.items, t, zuord), n = zuord.filter(z => z.inhalte.length || z.eigen).length;
  VT = null; closeDlg();
  await planSetzen(cur, items, `${n} von ${zuord.length} Stunden verteilt.`);
  abdeckung(k, {ohneKi: true, leise: true});
}
/* Klicks aus dem Verteiler in stunden-ui.js */
export async function vtKlick(w, v, b) {
  if (!VT) return false;
  const s = VT.stunden[Number(v)];
  if (w === 'vtArm') { VT.arm = VT.arm === Number(v) ? null : Number(v); vtZeichnen(); }
  else if (w === 'vtZu') { if (VT.arm !== null && !s.inh.includes(VT.arm)) s.inh.push(VT.arm); VT.arm = null; vtZeichnen(); }
  else if (w === 'vtWeg') { s.inh = s.inh.filter(i => i !== Number(b.dataset.i)); vtZeichnen(); }
  else if (w === 'vtGleich') {
    const t = thema(VT.tid), roh = inhalteGleichmaessig({inhalte: VT.pool.filter(x => (t.inhalte || []).includes(x))}, VT.stunden.length);
    VT.stunden.forEach((x, j) => { x.inh = roh[j].inhalte.map(c => VT.pool.indexOf(c)); }); VT.arm = null; VT.sure = false; vtZeichnen();
  }
  else if (w === 'vtLeer') { if (!VT.sure) { VT.sure = true; vtZeichnen(); return true; } VT.stunden.forEach(x => { x.inh = []; x.eigen = false; x.titel = ''; }); VT.sure = false; VT.arm = null; vtZeichnen(); }
  else if (w === 'vtKi') { const k = pk(), tid = VT.tid; VT = null; closeDlg(); if (k && plan(k.id)) kiTitel(k, plan(k.id), true, tid); }
  else if (w === 'vtAb') { VT = null; closeDlg(); }
  else if (w === 'vtOk') await vtFertig();
  else return false;
  return true;
}
export function vtInit() {
  document.addEventListener('input', ev => {
    const j = ev.target.dataset?.swt; if (j === undefined || !VT) return;
    const s = VT.stunden[Number(j)], v = ev.target.value; s.eigen = v.trim() !== '' && v.trim() !== (s.inh.length ? stundenTitel(s.inh.map(i => VT.pool[i])) : ''); s.titel = v.trim();
  });
  document.addEventListener('keydown', ev => { if (VT && ev.key === 'Enter' && ev.target.dataset?.swt !== undefined) { ev.preventDefault(); ev.target.blur(); return; }
    if (VT && (ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('.vt-s[data-sw=vtZu]')) { ev.preventDefault(); vtKlick('vtZu', ev.target.dataset.v, ev.target); } });
  $('dlg').addEventListener('close', () => { VT = null; });
}
