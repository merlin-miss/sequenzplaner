/* Sequenzplaner – Stundenpopup: eine gemeinsame Komponente für Wochenansicht und Planung.
   Modi: leer (keine Planung), lesen, bearbeiten. Daten: plan.items[] (ziele, phasen, geplant).
   Der Bearbeitungsentwurf liegt im Speicher und wird erst mit „Speichern“ über planSetzen geschrieben. */
import {kurzD, stdLabel, key} from '../core/datum.js';
import {zuordnen} from '../core/sequenz.js';
import {hatPlanung, phaseEinfuegen, phaseLoeschen, phasenBereinigen, phasenVon, summe, summenFarbe} from '../core/stunde.js';
import {S, plan} from '../core/zustand.js';
import {$, esc, fachName} from './helfer.js';
import {planSetzen} from './verschieben.js';
import {zeiten} from './planung.js';
import {editItem} from './woche.js';

let offen = null;   // {kid, slot, modus, ausloeser, entwurf, start, neuOffen} solange das Pop-up offen ist
let live = null;    // Ansage für Bildschirmleser (bleibt beim Neuzeichnen erhalten)
let frageDanach = null;

const zeilen = v => String(v ?? '').split('\n').map(x => x.trim()).filter(Boolean);
const text = v => String(v ?? '').trim();
const ansagen = t => { if (live) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 50); } };
const neueId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* Stunde zu einem Slot finden; v = "Klassen-ID|Slot" wie im Wochenraster */
function stunde(v) {
  const [kid, slot] = v.split(/\|(.+)/), k = S.klassen.find(x => x.id === kid), p = plan(kid);
  const row = k && p ? zuordnen(k, p).rows.find(x => key(x) === slot) : null;
  return {k, p, row, it: row?.it, kid, slot};
}

/* Stundenlänge in Minuten. FALLBACK: Im Datenmodell gibt es keinen Minutenwert pro Stunde, nur die globale
   Dauer (zeiten().dauer, Standard 45). Pro Stunde der Spanne gerechnet: Doppelstunde = 2 × dauer. */
const stundenLaenge = row => (row.len || 1) * zeiten().dauer;

const kopfText = (k, row) => `${kurzD(row.d).replace(', ', ' ')} · ${stdLabel(row)}`;

const SUMME_TEXT = {unter: '▲ unter der Stundenlänge', genau: '✓ passt zur Stundenlänge', ueber: '! über der Stundenlänge'};
function summeHtml(phasen, laenge) {
  const s = summe(phasen), f = summenFarbe(s, laenge);
  return `<div class="sp-summe sp-${f}" id="sp-summe"><span class="sp-summe-l">Gesamtzeit</span><span class="sp-summe-r"><b>${s} / ${laenge} Min.</b> · ${SUMME_TEXT[f]}</span></div>`;
}

const FEST = 'Die Schüler und Schülerinnen …';

function lesenHtml(it, phasen) {
  const lz = (it.ziele || []).filter(x => text(x));
  const lernziele = lz.length ? `<section class="sp-box"><h4>Lernziele</h4>${lz.map(x => `<p>${esc(x)}</p>`).join('')}</section>` : '';
  const abschn = phasen.filter(p => text(p.text)).map(p => `<section class="sp-phase"><div class="sp-phk"><h4><span class="sp-punkt" aria-hidden="true"></span>${esc(p.name)}</h4><span class="sp-min">${p.min} Min.</span></div><p>${esc(p.text).replace(/\n/g, '<br>')}</p></section>`).join('');
  return lernziele + abschn;
}

function bearbeitenHtml(e) {
  const phasenH = e.phasen.map(p => `<section class="sp-phase" data-pid="${esc(p.id)}">
      <div class="sp-phk"><h4><span class="sp-punkt" aria-hidden="true"></span>${esc(p.name)}</h4>
        <label class="sp-zeit"><span>Zeit</span><input type="number" min="0" step="5" value="${p.min}" data-f="min" data-id="${esc(p.id)}" aria-label="Zeit in Minuten für ${esc(p.name)}" inputmode="numeric"><span>Min.</span></label>
        <button type="button" class="btn sm sp-loesch" data-sp="loeschen" data-id="${esc(p.id)}" aria-label="Phase ${esc(p.name)} löschen">Löschen</button></div>
      <textarea class="sp-text" rows="4" data-f="text" data-id="${esc(p.id)}" aria-label="Text für ${esc(p.name)}">${esc(p.text)}</textarea>
    </section>`).join('');
  const neu = e.neuOffen ? `<div class="sp-neu" id="sp-neu">
      <label class="sp-feld"><span class="lbl">Name der Phase</span><input type="text" id="sp-neu-name" placeholder="z. B. Vertiefung" required></label>
      <label class="sp-feld"><span class="lbl">Position</span><select id="sp-neu-pos"><option value="">Am Ende</option>${e.phasen.map(p => `<option value="${esc(p.id)}">Nach ${esc(p.name)}</option>`).join('')}</select></label>
      <div class="sp-acts"><button type="button" class="btn pri" data-sp="neu-einfuegen">Einfügen</button><button type="button" class="btn" data-sp="neu-abbrechen">Abbrechen</button></div>
    </div>` : `<button type="button" class="btn sm sp-add" data-sp="neu-oeffnen">+ Phase einfügen</button>`;
  return `<section class="sp-box"><h4>Lernziele</h4><p class="sp-fest">${FEST}</p><textarea class="sp-text" rows="3" data-f="ziele" aria-label="Lernziele, eins pro Zeile">${esc(e.ziele)}</textarea></section>
    ${phasenH}${neu}`;
}

function fussHtml(it, modus) {
  const fertig = !!(it.geplant || it.gehalten);
  const haken = it.gehalten
    ? '<label class="sp-haken"><input type="checkbox" checked disabled> Stunde fertig geplant (schon gehalten)</label>'
    : `<label class="sp-haken"><input type="checkbox" data-sp="status"${fertig ? ' checked' : ''}> Stunde fertig geplant</label>`;
  if (modus === 'bearbeiten') return `<footer class="sp-fuss">${haken}<div class="sp-acts"><button type="button" class="btn" data-sp="abbrechen">Abbrechen</button><button type="submit" form="sp-form" class="btn pri" data-sp="speichern">Speichern</button></div></footer>`;
  return `<footer class="sp-fuss"><button type="button" class="btn" data-sp="bearb">Bearbeiten</button>${haken}</footer>`;
}

function zeichnen() {
  const d = $('dlg'), s = stunde(`${offen.kid}|${offen.slot}`);
  if (!s.k || !s.row) return;
  const it = s.it, laenge = stundenLaenge(s.row);
  const kopf = `<header class="sp-kopf"><div class="sp-kopftext"><p class="sp-meta" id="sp-kopf"><span>${esc(kopfText(s.k, s.row))}</span> <span class="sp-etikett">${esc(s.k.name)}</span></p><h3 id="sp-titel">${esc(fachName(s.k.fach))}</h3></div><button type="button" class="sp-zu" data-sp="zu" aria-label="Schließen" title="Schließen (Esc)">✕</button></header>`;
  const planungVorhanden = it && hatPlanung(it);
  let inhalt, fuss = '';
  if (!it) {
    inhalt = '<p class="hint">Diese Stunde ist noch nicht verplant. Das geht unter „Planung“.</p>';
  } else if (offen.modus === 'bearbeiten') {
    inhalt = summeHtml(offen.entwurf.phasen, laenge) + bearbeitenHtml(offen.entwurf);
    fuss = fussHtml(it, 'bearbeiten');
  } else if (planungVorhanden) {
    inhalt = summeHtml(phasenVon(it), laenge) + lesenHtml(it, phasenVon(it));
    fuss = fussHtml(it, 'lesen');
  } else {
    inhalt = '<div class="sp-leer"><p>Für diese Stunde ist noch keine Planung hinterlegt.</p><button type="button" class="btn pri" data-sp="bearb">Planung ergänzen</button></div>';
  }
  const formStart = offen.modus === 'bearbeiten' ? '<form id="sp-form" class="sp-form" method="dialog">' : '';
  const formEnde = offen.modus === 'bearbeiten' ? '</form>' : '';
  d.className = 'stunde';
  d.setAttribute('aria-labelledby', 'sp-kopf sp-titel');
  d.innerHTML = `<div class="sp-rahmen">${kopf}${formStart}<div class="sp-inhalt">${inhalt}</div>${formEnde}${fuss}</div>`;
}

/* Entwurf aus der gespeicherten Stunde; Phasen kommen als Kopie, damit Abbrechen nichts ändert */
function entwurfVon(it) {
  return {ziele: (it.ziele || []).join('\n'), phasen: phasenVon(it).map(p => ({...p})), neuOffen: false};
}
const entwurfText = () => JSON.stringify({z: offen.entwurf.ziele, p: offen.entwurf.phasen});
const ungespeichert = () => offen?.modus === 'bearbeiten' && offen.start != null && entwurfText() !== offen.start;

function frage(danach) {
  const box = $('dlg').querySelector('.sp-inhalt'); if (!box) { danach(); return; }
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
  offen.entwurf = entwurfVon(s.it);
  offen.modus = 'bearbeiten';
  offen.start = entwurfText();
  zeichnen();
  $('dlg').querySelector('.sp-text, textarea[data-f=ziele]')?.focus();
}

async function speichern(ev) {
  ev.preventDefault();
  const s = stunde(`${offen.kid}|${offen.slot}`); if (!s.it) return;
  const it = s.it;
  const neu = {...it, ziele: zeilen(offen.entwurf.ziele), phasen: phasenBereinigen(offen.entwurf.phasen)};
  delete neu.ablauf; // Altfeld, ab jetzt stehen die Phasen in „phasen“
  const p = plan(offen.kid);
  await planSetzen(p, p.items.map(x => x.id === it.id ? neu : x), 'Stunde gespeichert.');
  offen.start = null;
  schliesseJetzt();
}

async function statusWechseln() {
  const s = stunde(`${offen.kid}|${offen.slot}`), it = s.it; if (!it || it.gehalten) return;
  const fertig = !it.geplant;
  const p = plan(offen.kid);
  await planSetzen(p, p.items.map(x => x.id === it.id ? {...x, geplant: fertig} : x), null);
  ansagen(fertig ? 'Stunde als fertig geplant markiert' : 'Stunde als nicht geplant markiert');
  zeichnen();
}

/* Öffnen: modus 'lesen' (Klick auf den Stundenblock) oder 'bearbeiten' (Aktion „Stunde bearbeiten“ in der Planung) */
export function stundeOeffnen(v, modus = 'lesen') {
  const s = stunde(v); if (!s.k || !s.row) return;
  offen = {kid: s.kid, slot: s.slot, modus: 'lesen', ausloeser: document.activeElement, entwurf: null, start: null};
  zeichnen();
  const d = $('dlg'); if (!d.open) d.showModal();
  if (modus === 'bearbeiten') bearbeitenStart();
}

/* Aus der Planung: Stunde über ihre Eintrags-ID öffnen */
export function stundeOeffnenNachId(kid, itemId, modus = 'bearbeiten') {
  const k = S.klassen.find(x => x.id === kid), p = plan(kid);
  const row = k && p ? zuordnen(k, p).rows.find(x => x.it?.id === itemId) : null;
  if (row) stundeOeffnen(`${kid}|${key(row)}`, modus);
}

function neuOeffnen(auf) {
  offen.entwurf.neuOffen = auf;
  zeichnen();
  if (auf) $('dlg').querySelector('#sp-neu-name')?.focus();
}

function neuEinfuegen() {
  const name = text($('dlg').querySelector('#sp-neu-name')?.value);
  if (!name) { $('dlg').querySelector('#sp-neu-name')?.focus(); ansagen('Bitte einen Namen für die Phase eingeben.'); return; }
  const nach = $('dlg').querySelector('#sp-neu-pos')?.value || null;
  offen.entwurf.phasen = phaseEinfuegen(offen.entwurf.phasen, name, nach, neueId());
  offen.entwurf.neuOffen = false;
  zeichnen();
  ansagen(`Phase ${name} eingefügt`);
}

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
    else if (a === 'loeschen') { offen.entwurf.phasen = phaseLoeschen(offen.entwurf.phasen, b.dataset.id); zeichnen(); ansagen('Phase gelöscht'); }
    else if (a === 'neu-oeffnen') neuOeffnen(true);
    else if (a === 'neu-abbrechen') neuOeffnen(false);
    else if (a === 'neu-einfuegen') neuEinfuegen();
    else if (a === 'fragverwerfen') { const f = frageDanach; frageDanach = null; f?.(); }
    else if (a === 'fragweiter') { frageDanach = null; b.closest('.sp-frage')?.remove(); }
    else if (a === 'abbrechen') {
      const zurueck = () => { offen.modus = 'lesen'; offen.entwurf = null; offen.start = null; zeichnen(); };
      if (ungespeichert()) frage(zurueck); else zurueck();
    }
    else if (a === 'weiter') {
      const s = stunde(`${offen.kid}|${offen.slot}`); if (!s.it) return;
      const weiter = () => { const kid = offen.kid; schliesseJetzt(); editItem(s.k, plan(kid), s.it.id); };
      if (ungespeichert()) frage(weiter); else weiter();
    }
  });

  /* Eingaben direkt in den Entwurf schreiben; bei Minuten nur die Summe neu zeichnen */
  d.addEventListener('input', ev => {
    if (!offen || offen.modus !== 'bearbeiten') return;
    const t = ev.target;
    if (t.matches('textarea[data-f=ziele]')) offen.entwurf.ziele = t.value;
    else if (t.dataset.f === 'text') { const p = offen.entwurf.phasen.find(x => x.id === t.dataset.id); if (p) p.text = t.value; }
    else if (t.dataset.f === 'min') {
      const p = offen.entwurf.phasen.find(x => x.id === t.dataset.id);
      if (p) p.min = Number(t.value) || 0;
      const s = stunde(`${offen.kid}|${offen.slot}`);
      if (s.row) { const alt = d.querySelector('#sp-summe'); if (alt) alt.outerHTML = summeHtml(offen.entwurf.phasen, stundenLaenge(s.row)); }
    }
  });

  d.addEventListener('submit', ev => { if (offen && ev.target.matches('form.sp-form')) speichern(ev); });
  d.addEventListener('keydown', ev => {
    if (!offen) return;
    if (ev.key === 'Enter' && ev.target.id === 'sp-neu-name') { ev.preventDefault(); neuEinfuegen(); }
  });
  d.addEventListener('cancel', ev => {
    if (offen?.entwurf?.neuOffen) { ev.preventDefault(); neuOeffnen(false); return; } // Esc verwirft zuerst das Einfüge-Feld
    if (ungespeichert()) { ev.preventDefault(); frage(schliesseJetzt); }
  });
  d.addEventListener('close', () => {
    if (!offen) return;
    const aus = offen.ausloeser; offen = null; frageDanach = null;
    if (aus && document.contains(aus)) aus.focus();
  });
}
