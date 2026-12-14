/* Sequenzplaner – Stundenpopup: eine gemeinsame Komponente für Wochenansicht und Planung.
   Lesemodus zeigt Lernziele und Ablauf; der Bearbeitungsmodus speichert über planSetzen (keine zweite Datenhaltung).
   Der Status „fertig geplant“ (Feld geplant) ist getrennt von den Texten. */
import {kurzD, stdLabel, key} from '../core/datum.js';
import {zuordnen} from '../core/sequenz.js';
import {ABLAUF, ablaufBereinigen, hatPlanung, stundenStatus} from '../core/stunde.js';
import {S, plan} from '../core/zustand.js';
import {$, esc, fachName, toast} from './helfer.js';
import {planSetzen} from './verschieben.js';
import {editItem} from './woche.js';

let offen = null; // {kid, slot, modus, ausloeser, start} solange das Pop-up offen ist
let live = null;  // Ansage für Bildschirmleser (bleibt beim Neuzeichnen erhalten)

const zeilen = v => String(v ?? '').split('\n').map(x => x.trim()).filter(Boolean);
const text = v => String(v ?? '').trim();
const ansagen = t => { if (live) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 50); } };

/* Stunde zu einem Slot finden; v = "Klassen-ID|Slot" wie im Wochenraster */
function stunde(v) {
  const [kid, slot] = v.split(/\|(.+)/), k = S.klassen.find(x => x.id === kid), p = plan(kid);
  const row = k && p ? zuordnen(k, p).rows.find(x => key(x) === slot) : null;
  return {k, p, row, it: row?.it, kid, slot};
}

const kopfText = (k, row) => `${kurzD(row.d).replace(', ', ' ')} · ${stdLabel(row)} · ${k.name} · ${fachName(k.fach)}`;

function formular(it) {
  const a = it.ablauf || {};
  return `<form method="dialog" class="sp-form">
    <label class="sp-feld"><span class="lbl">Stundenthema</span><input name="titel" type="text" value="${esc(it.titel || '')}"></label>
    <label class="sp-feld"><span class="lbl">Lernziele (eins pro Zeile)</span><textarea name="ziele" rows="3">${esc((it.ziele || []).join('\n'))}</textarea></label>
    ${ABLAUF.map(([k, n]) => `<label class="sp-feld"><span class="lbl">${n}</span><textarea name="${k}" rows="3">${esc(a[k] || '')}</textarea></label>`).join('')}
    <p class="sp-weiter"><button type="button" class="btn sm" data-sp="weiter">Weitere Angaben (Art, Termin, Hausaufgabe …)</button></p>
    <div class="sp-acts"><button type="submit" class="btn pri" data-sp="speichern">Speichern</button><button type="button" class="btn" data-sp="abbrechen">Abbrechen</button></div>
  </form>`;
}

function lesen(it) {
  const a = it.ablauf || {}, lz = (it.ziele || []).filter(x => text(x));
  const abschn = [
    lz.length ? `<section class="sp-abs"><h4>Lernziele</h4><ul>${lz.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : '',
    ...ABLAUF.filter(([k]) => text(a[k])).map(([k, n]) => `<section class="sp-abs"><h4>${n}</h4><p>${esc(a[k]).replace(/\n/g, '<br>')}</p></section>`),
  ].join('');
  return abschn || `<div class="sp-leer"><p class="hint">Für diese Stunde ist noch keine Planung hinterlegt.</p><button type="button" class="btn pri" data-sp="bearb">Planung ergänzen</button></div>`;
}

function aktionen(it) {
  const mit = hatPlanung(it), fertig = !!(it.geplant || it.gehalten);
  const haken = it.gehalten
    ? '<label class="sp-haken"><input type="checkbox" checked disabled aria-describedby="sp-hinweis"> Stunde fertig geplant (schon gehalten)</label>'
    : `<label class="sp-haken"><input type="checkbox" data-sp="status"${fertig ? ' checked' : ''}${mit || fertig ? '' : ' disabled aria-describedby="sp-hinweis"'}> Stunde fertig geplant</label>`;
  const hinweis = !mit && !fertig ? 'Zuerst mindestens einen Abschnitt mit Inhalt ausfüllen, dann kann der Haken gesetzt werden.' : '';
  return `<div class="sp-acts">${mit ? '<button type="button" class="btn" data-sp="bearb">Bearbeiten</button>' : ''}${haken}</div>${hinweis ? `<p class="hint sp-hinweis" id="sp-hinweis">${hinweis}</p>` : ''}`;
}

function zeichnen() {
  const d = $('dlg'), s = stunde(`${offen.kid}|${offen.slot}`);
  if (!s.k || !s.row) return;
  const it = s.it, fertig = !!it && stundenStatus(it) === 'fertig';
  const statusText = fertig ? '✓ Geplant' : '! Offen, nicht geplant';
  const kopf = `<div class="sp-kopf"><p class="eyebrow" id="sp-kopf">${esc(kopfText(s.k, s.row))}</p><h3 id="sp-titel">${esc(it?.titel || 'Nicht verplant')}</h3><p class="sst sp-status">${statusText}</p></div>`;
  let body;
  if (!it) body = '<p class="hint">Diese Stunde ist noch nicht verplant. Das geht unter „Planung“.</p>';
  else if (offen.modus === 'bearbeiten') body = formular(it);
  else body = lesen(it);
  d.className = 'stunde';
  d.setAttribute('aria-labelledby', 'sp-kopf sp-titel');
  d.innerHTML = `<div class="sp-rahmen"><button type="button" class="kbtn sp-zu" data-sp="zu" aria-label="Schließen" title="Schließen (Esc)">✕</button>${kopf}<div class="sp-body">${body}</div>${it && offen.modus !== 'bearbeiten' ? aktionen(it) : ''}</div>`;
}

const aktuelleWerte = () => { const f = $('dlg').querySelector('form.sp-form'); return f ? JSON.stringify(Object.fromEntries(new FormData(f))) : null; };
const ungespeichert = () => offen?.start != null && aktuelleWerte() !== offen.start;

/* Rückfrage im Pop-up, wenn ungespeicherte Änderungen verworfen würden */
let frageDanach = null;
function frage(danach) {
  const box = $('dlg').querySelector('.sp-body'); if (!box) { danach(); return; }
  box.querySelector('.sp-frage')?.remove();
  frageDanach = danach;
  box.insertAdjacentHTML('afterbegin', '<div class="sp-frage" role="group" aria-labelledby="sp-fr"><p id="sp-fr"><b>Ungespeicherte Änderungen verwerfen?</b></p><div class="sp-acts"><button type="button" class="btn" data-sp="fragweiter">Weiter bearbeiten</button><button type="button" class="btn pri" data-sp="fragverwerfen">Verwerfen</button></div></div>');
  box.querySelector('[data-sp=fragweiter]').focus();
}

function schliesseJetzt() {
  const d = $('dlg'), aus = offen?.ausloeser; offen = null; frageDanach = null;
  if (d.open) d.close();
  if (aus && document.contains(aus)) aus.focus();
}

export function schliessen() {
  if (ungespeichert()) { frage(schliesseJetzt); return; }
  schliesseJetzt();
}

function bearbeitenStart() {
  const s = stunde(`${offen.kid}|${offen.slot}`); if (!s.it) return;
  offen.modus = 'bearbeiten';
  zeichnen();
  offen.start = aktuelleWerte();
  $('dlg').querySelector('input[name=titel]')?.focus();
}

async function speichern(ev) {
  ev.preventDefault();
  const s = stunde(`${offen.kid}|${offen.slot}`); if (!s.it) return;
  const f = new FormData(ev.target), it = s.it;
  const neu = {...it, titel: text(f.get('titel')) || it.titel, ziele: zeilen(f.get('ziele')), ablauf: ablaufBereinigen(Object.fromEntries(ABLAUF.map(([k]) => [k, f.get(k)])))};
  const p = plan(offen.kid);
  await planSetzen(p, p.items.map(x => x.id === it.id ? neu : x), 'Stunde gespeichert.');
  schliesseJetzt();
}

async function statusWechseln() {
  const s = stunde(`${offen.kid}|${offen.slot}`), it = s.it; if (!it || it.gehalten) return;
  const fertig = !it.geplant;
  if (fertig && !hatPlanung(it)) { toast('Zuerst einen Abschnitt mit Inhalt ausfüllen.'); return; }
  const p = plan(offen.kid);
  await planSetzen(p, p.items.map(x => x.id === it.id ? {...x, geplant: fertig} : x), null);
  ansagen(fertig ? 'Stunde als fertig geplant markiert' : 'Stunde als offen markiert');
  zeichnen();
}

/* Öffnen: modus 'lesen' (Klick auf den Stundenblock) oder 'bearbeiten' (Aktion „Stunde bearbeiten“ in der Planung) */
export function stundeOeffnen(v, modus = 'lesen') {
  const s = stunde(v); if (!s.k || !s.row) return;
  offen = {kid: s.kid, slot: s.slot, modus: 'lesen', ausloeser: document.activeElement, start: null};
  zeichnen();
  const d = $('dlg'); if (!d.open) d.showModal();
  if (modus === 'bearbeiten') bearbeitenStart();
}

/* Ereignisse einmal am Dialog bündeln */
export function initStundenpopup() {
  const d = $('dlg');
  live = document.createElement('div');
  live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);

  d.addEventListener('click', ev => {
    if (!offen) return;
    if (ev.target === d) { schliessen(); return; } // Klick außerhalb des Pop-ups
    const b = ev.target.closest('[data-sp]'); if (!b) return;
    const a = b.dataset.sp;
    if (a === 'zu') schliessen();
    else if (a === 'bearb') bearbeitenStart();
    else if (a === 'status') statusWechseln();
    else if (a === 'fragverwerfen') { const f = frageDanach; frageDanach = null; f?.(); }
    else if (a === 'fragweiter') { frageDanach = null; b.closest('.sp-frage')?.remove(); }
    else if (a === 'abbrechen') {
      const zurueck = () => { offen.modus = 'lesen'; offen.start = null; zeichnen(); };
      if (ungespeichert()) frage(zurueck); else zurueck();
    }
    else if (a === 'weiter') {
      const s = stunde(`${offen.kid}|${offen.slot}`); if (!s.it) return;
      const weiter = () => { const kid = offen.kid; schliesseJetzt(); editItem(s.k, plan(kid), s.it.id); };
      if (ungespeichert()) frage(weiter); else weiter();
    }
  });
  d.addEventListener('submit', ev => { if (offen && ev.target.matches('form.sp-form')) speichern(ev); });
  d.addEventListener('cancel', ev => { if (ungespeichert()) { ev.preventDefault(); frage(schliesseJetzt); } });
  d.addEventListener('close', () => {
    if (!offen) return;
    const aus = offen.ausloeser; offen = null; frageDanach = null;
    if (aus && document.contains(aus)) aus.focus();
  });
}

/* Aus der Planung: Stunde über ihre Eintrags-ID öffnen (im Bearbeitungsmodus oder zum Lesen) */
export function stundeOeffnenNachId(kid, itemId, modus = 'bearbeiten') {
  const k = S.klassen.find(x => x.id === kid), p = plan(kid);
  const row = k && p ? zuordnen(k, p).rows.find(x => x.it?.id === itemId) : null;
  if (row) stundeOeffnen(`${kid}|${key(row)}`, modus);
}
