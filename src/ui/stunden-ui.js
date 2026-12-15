/* Sequenzplaner – Werkzeuge direkt an der Stundenliste: Art der Stunde (Etikett mit Menü, „Arten anpassen“) und Titel direkt in der Zeile ändern.
   Alles hängt an data-sw (nicht data-act), damit der zentrale Verteiler in app.js nicht eingreift. */
import {newId} from '../core/datum.js';
import {STANDARD_ARTEN, artFuer, artStandard, artenListe, ersteStunden} from '../core/stundenarten.js';
import {lbTitel, stundenTitel, zuordnen} from '../core/sequenz.js';
import {S, plan, thema} from '../core/zustand.js';
import {$, esc, pk, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {popZeig, popZu} from './popover.js';
import {put} from './speicher.js';
import {planSetzen} from './verschieben.js';

export const artenAktuell = () => artenListe(S.einstellungen.find(x => x.id === 'stundenarten')?.liste);

export const SVG_STIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
export const SVG_TONNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

/* ---------- Art der Stunde ---------- */
function artMenue(anker, id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const L = artenAktuell(), erste = ersteStunden(zuordnen(k, p).rows).has(id), jetzt = artFuer(it, L, erste).id;
  const el = popZeig(anker, L.map(a => `<button type="button" data-sw="artWahl" data-v="${esc(id)}" data-a="${esc(a.id)}" role="menuitemradio" aria-checked="${a.id === jetzt}">${esc(a.n)}${a.id === jetzt ? '<span class="vk" aria-hidden="true">✓</span>' : ''}</button>`).join('') + '<hr><button type="button" class="mut" data-sw="artenDlg">Arten anpassen …</button>', 'vp-menu');
  el.querySelector('[aria-checked=true]')?.focus();
}
async function artWahl(id, aid) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const erste = ersteStunden(zuordnen(k, p).rows).has(id), neu = {...it};
  if (aid === artStandard(it, erste)) delete neu.art; else neu.art = aid;
  if ((neu.art || '') !== (it.art || '')) await planSetzen(p, p.items.map(x => x.id === id ? neu : x));
}

/* ---------- Arten anpassen (Fenster) ---------- */
let AZ = null;
const nutzung = id => S.plaene.reduce((n, p) => n + p.items.filter(x => x.art === id).length, 0);
function artenZeichnen() {
  const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog" novalidate><h3>Arten anpassen</h3>
    <p class="hint" style="margin:0">So heißen die Etiketten der Unterrichtsstunden. Die Farbe kommt immer vom Lernbereich. Schulaufgabe, Kurzarbeit und Puffer bleiben fest.</p>
    <div class="arl">${AZ.L.map((a, i) => { const n = nutzung(a.id), sure = AZ.sure === i;
      return `<div class="ar"><input data-swn="${i}" value="${esc(a.n)}" aria-label="Name der Art" maxlength="30"><span class="hint">${n ? n + (n === 1 ? ' Stunde' : ' Stunden') : ''}</span>
        <button type="button" class="btn sm${sure ? ' red' : ''}" data-sw="arDel" data-v="${i}" ${AZ.L.length < 2 ? 'disabled' : ''} aria-label="${esc(a.n)} löschen">${sure ? 'Wirklich löschen?' : 'Löschen'}</button></div>${sure ? `<p class="hint ar-h">${n ? `Die ${n} ${n === 1 ? 'Stunde bekommt' : 'Stunden bekommen'} dafür wieder ihre Standardart.` : 'Keine Stunde nutzt diese Art.'}</p>` : ''}`; }).join('')}</div>
    <div class="acts"><button type="button" class="btn sm" data-sw="arNeu">+ Neue Art</button><button type="button" class="btn sm" data-sw="arStd">Standard wiederherstellen</button></div>
    <div class="acts"><button type="button" class="btn pri" data-sw="arOk">Fertig</button><button type="button" class="btn" data-sw="arAb">Abbrechen</button></div></form>`;
  if (!d.open) d.showModal();
}
function artenDlg() { popZu(); AZ = {L: artenAktuell().map(a => ({...a})), sure: null}; artenZeichnen(); }
async function artenSpeichern() {
  const L = artenListe(AZ.L.map(a => ({...a, n: String(a.n).trim()}))); AZ = null; closeDlg();
  if (await put('einstellungen', {id: 'stundenarten', liste: L})) toast('Arten gespeichert.');
}

/* ---------- Titel direkt in der Zeile ändern ---------- */
function titelEdit(id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const td = document.querySelector(`.seq [data-act=auf][data-v="${CSS.escape(id)}"]`)?.closest('tr')?.querySelector('.pl-th'), alt = it.titel || '';
  if (!td || td.querySelector('input.ti')) return;
  const wrap = td.querySelector('.pl-tr'), inp = document.createElement('input'); let fertig = false;
  inp.className = 'ti'; inp.value = alt; inp.maxLength = 120; inp.setAttribute('aria-label', 'Stundenthema');
  wrap.hidden = true; wrap.before(inp); inp.focus(); inp.select();
  const ende = async ok => {
    if (fertig) return; fertig = true; const v = inp.value.trim(); inp.remove(); wrap.hidden = false;
    if (!ok || v === alt.trim()) return;
    const cur = plan(k.id), x = cur?.items.find(y => y.id === id); if (!x) return;
    let neu = {...x, titel: v};
    if (!v) { /* leer = zurück auf das, was die Inhalte (oder der Lernbereich) hergeben */
      const t = thema(x.themaId); neu = {...x, titel: x.inhalte?.length ? stundenTitel(x.inhalte) : t ? lbTitel(t) : alt};
      if (t && !x.inhalte?.length && x.typ === 'stoff' && (t.inhalte || []).length) neu.verteilt = false;
    } else delete neu.verteilt;
    await planSetzen(cur, cur.items.map(y => y.id === id ? neu : y));
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ende(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ende(false); } });
  inp.addEventListener('blur', () => ende(true));
}

export function initStundenUi() {
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-sw]'); if (!b) return;
    const w = b.dataset.sw, v = b.dataset.v;
    if (w === 'art') { ev.stopPropagation(); artMenue(b, v); }
    else if (w === 'artWahl') { popZu(); await artWahl(v, b.dataset.a); }
    else if (w === 'artenDlg') artenDlg();
    else if (w === 'titel') titelEdit(v);
    else if (w === 'arNeu') { AZ.L.push({id: newId('a'), n: ''}); AZ.sure = null; artenZeichnen(); document.querySelector(`[data-swn="${AZ.L.length - 1}"]`)?.focus(); }
    else if (w === 'arDel') { const i = Number(v); if (AZ.sure === i) { AZ.L.splice(i, 1); AZ.sure = null; } else AZ.sure = i; artenZeichnen(); }
    else if (w === 'arStd') { AZ.L = STANDARD_ARTEN.map(a => ({...a})); AZ.sure = null; artenZeichnen(); }
    else if (w === 'arOk') await artenSpeichern();
    else if (w === 'arAb') { AZ = null; closeDlg(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset?.swn !== undefined) { ev.preventDefault(); artenSpeichern(); } });
  document.addEventListener('input', ev => { const i = ev.target.dataset?.swn; if (i !== undefined && AZ) AZ.L[Number(i)].n = ev.target.value; });
  $('dlg').addEventListener('close', () => { AZ = null; });
}
