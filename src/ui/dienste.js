/* Sequenzplaner – Dienste (Einrichtung › Sonstiges): Liste, Dialog zum Anlegen und Bearbeiten, Löschen mit Rückfrage */
import {heute} from '../core/datum.js';
import {pausenAus, pauseZeit} from '../core/meine-woche.js';
import {zeiten} from './planung.js';
import {DIENST_NAME_MAX, DIENST_ORT_MAX, dienstAusFormular, dienstFehler, dienstListe, dienstRegel, dienstVorschau, terminTage} from '../core/dienste.js';
import {S} from '../core/zustand.js';
import {$, esc, opts, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {wochentagDatum} from '../core/kalender.js';
import {del, put} from './speicher.js';
import {render} from './ansichten.js';

const WT = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'], WT_LANG = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
const anz = n => `${n} ${n === 1 ? 'Termin' : 'Termine'}`;
/* Pausen aus den Zeiteinstellungen: Stunde nach der Pause und Zeitfenster. Die Zeit wird jedes Mal neu berechnet. */
const pausenListe = () => { const z = zeiten(); return pausenAus(z).map(p => ({nach: p.nach, ...pauseZeit(z.beginn, z.dauer, p)})); };
/* „Pause 09:30–09:45“, leer ohne Pause oder wenn die Pause nicht mehr existiert */
export function pauseText(nach) {
  const p = nach ? pausenListe().find(x => x.nach === Number(nach)) : null;
  return p ? `Pause ${p.von}–${p.bis}` : '';
}
const zeitOrt = d => [pauseText(d.pause), d.ort].filter(Boolean).join(' · ');

/* ---------- Liste im Abschnitt „Sonstiges“ ---------- */
export function renderDienste() {
  const box = $('dienstList'); if (!box) return;
  const L = dienstListe(heute());
  box.innerHTML = L.length
    ? `<div class="dlist">${L.map(x => {
        const naechst = x.nx ? `nächster: ${wochentagDatum(x.nx)}` : x.tage.length ? 'keine Termine mehr in diesem Schuljahr' : 'kein Termin, Ferien oder Feiertag';
        return `<article class="panel dkarte"><div class="dkopf"><div><h3>${esc(x.d.name)}</h3><p class="hint">${esc(dienstRegel(x.d))} · ${anz(x.tage.length)}</p></div>
          <div class="acts"><button type="button" class="btn sm" data-act="dienstEdit" data-v="${esc(x.d.id)}" aria-label="${esc(x.d.name)} bearbeiten">Bearbeiten</button><button type="button" class="btn sm red" data-act="dienstDel" data-v="${esc(x.d.id)}" aria-label="${esc(x.d.name)} löschen">Löschen</button></div></div>
          <p class="hint dmeta">${esc([zeitOrt(x.d), naechst].filter(Boolean).join(' · '))}</p></article>`;
      }).join('')}</div>`
    : '<div class="empty">Noch keine Dienste. Ein Dienst ist zum Beispiel eine Pausenaufsicht oder der Aufbau für das Schulfest. Er erscheint im Kalender und in der Woche.</div>';
}

/* Dienste eines Tages in der Woche oder im Kalender, als kleine Liste */
export function dienstHtml(liste) {
  return `<ul class="wdienste" aria-label="Dienste">${liste.map(e => `<li><b>${esc(e.name)}</b>${zeitOrt(e) ? `<span>${esc(zeitOrt(e))}</span>` : ''}</li>`).join('')}</ul>`;
}

/* ---------- Dialog „Dienst hinzufügen“ / „Dienst bearbeiten“ ---------- */
let state = null, alt = null;
const q = (form, id) => form.querySelector('#' + id);

function lese(form) {
  state.name = q(form, 'd-name').value;
  state.ort = q(form, 'd-ort').value;
  state.pause = q(form, 'd-pause').value;
  if (state.typ === 'einmalig') state.datum = q(form, 'd-datum').value;
  else {
    state.start = q(form, 'd-start').value;
    state.ende = q(form, 'd-ende').value;
    state.tage = [...form.querySelectorAll('[data-dtag][aria-pressed=true]')].map(b => Number(b.dataset.dtag));
  }
}

/* Vorschau-Box (nur wiederholend) bzw. Warnung unter dem Datum (einmalig). Dieselbe Rechnung wie beim Speichern. */
function vorschauHtml() {
  if (state.typ === 'einmalig') return state.datum && !terminTage(state).length ? '<p class="dwarnung" role="status">Im gewählten Zeitraum entsteht kein Termin</p>' : '';
  const p = dienstVorschau(state);
  if (!p) return '<div class="dvorschau" role="status"><span>Start, Ende und Wochentage wählen, dann siehst du die Termine.</span></div>';
  return `<div class="dvorschau" role="status"><b>${esc(p.regel)}</b><span>${anz(p.anzahl)} · Schulferien werden übersprungen</span>${p.anzahl ? '' : '<span class="dwarnung">Im gewählten Zeitraum entsteht kein Termin</span>'}</div>`;
}

function formHtml(neu) {
  const wieder = state.typ === 'wiederholend';
  const tagKn = [1, 2, 3, 4, 5].map(i => `<button type="button" class="dtag" data-dtag="${i}" aria-pressed="${state.tage.includes(i)}" aria-label="${WT_LANG[i]}" title="${WT_LANG[i]}">${WT[i]}</button>`).join('');
  const art = [['einmalig', 'Einmalig'], ['wiederholend', 'Wiederholend']].map(([v, t]) => `<button type="button" data-art="${v}" aria-pressed="${state.typ === v}">${t}</button>`).join('');
  const zeitraum = wieder
    ? `<div class="dzeile"><div class="dienstfeld" data-feld="start"><label class="lbl" for="d-start">Startdatum</label><input type="date" id="d-start" value="${esc(state.start)}"></div><div class="dienstfeld" data-feld="ende"><label class="lbl" for="d-ende">Enddatum</label><input type="date" id="d-ende" value="${esc(state.ende)}"></div></div>
       <div class="dienstfeld" data-feld="tage"><span class="lbl" id="d-tage-l">Wochentage</span><div class="dtage" role="group" aria-labelledby="d-tage-l">${tagKn}</div></div>
       <div data-feld-vor>${vorschauHtml()}</div>`
    : `<div class="dienstfeld" data-feld="datum"><label class="lbl" for="d-datum">Datum</label><input type="date" id="d-datum" value="${esc(state.datum)}"></div><div data-feld-vor>${vorschauHtml()}</div>`;
  return `<form method="dialog" id="dForm" novalidate>
    <h3>${neu ? 'Dienst hinzufügen' : 'Dienst bearbeiten'}</h3>
    <div class="dienstfeld" data-feld="name"><label class="lbl" for="d-name">Name des Dienstes</label><input id="d-name" type="text" maxlength="${DIENST_NAME_MAX}" value="${esc(state.name)}" placeholder="z. B. Pausenaufsicht Hof"></div>
    <div class="dienstfeld"><span class="lbl" id="d-art-l">Termin-Art</span><div class="dpill" role="group" aria-labelledby="d-art-l">${art}</div></div>
    ${zeitraum}
    <div class="dienstfeld" data-feld="pause"><label class="lbl" for="d-pause">Pause (optional)</label><select id="d-pause">${opts([['', 'Bitte Pause wählen'], ...pausenListe().map(p => [String(p.nach), `nach der ${p.nach}. Stunde · ${p.von}–${p.bis}`])], String(state.pause || ''))}</select></div>
    <div class="dienstfeld" data-feld="ort"><label class="lbl" for="d-ort">Ort (optional)</label><input id="d-ort" type="text" maxlength="${DIENST_ORT_MAX}" value="${esc(state.ort)}" placeholder="z. B. Pausenhof Nord"></div>
    <div class="acts dfoot"><button class="btn pri" value="save">Dienst speichern</button><button class="btn" value="x">Abbrechen</button>${neu ? '' : '<button class="btn red" value="del" style="margin-left:auto">Löschen</button>'}</div>
  </form>`;
}

/* Fehler am Feld anzeigen (alle zugleich); verschwinden, sobald man das Feld ändert */
function fehlerZeigen(form, fehler) {
  form.querySelectorAll('.fehl').forEach(x => x.remove());
  form.querySelectorAll('.ungueltig').forEach(x => { x.classList.remove('ungueltig'); x.removeAttribute('aria-invalid'); });
  let erst = null;
  for (const [feld, msg] of Object.entries(fehler)) {
    const box = form.querySelector(`[data-feld="${feld}"]`); if (!box) continue;
    const el = box.querySelector('input, select, [data-dtag]') || box;
    const p = document.createElement('p'); p.className = 'fehl'; p.setAttribute('role', 'alert'); p.textContent = msg;
    box.appendChild(p);
    if (el.matches('input, select')) { el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true'); }
    erst = erst || el;
  }
  erst?.focus?.({preventScroll: true});
}
function fehlerWeg(el) {
  const box = el.closest('[data-feld]'); if (!box) return;
  box.querySelectorAll('.fehl').forEach(x => x.remove());
  box.querySelectorAll('.ungueltig').forEach(x => { x.classList.remove('ungueltig'); x.removeAttribute('aria-invalid'); });
}

/* Dialog aus dem Zustand neu zeichnen (z. B. nach Wechsel der Termin-Art); der Aufrufer liest die Eingaben vorher */
function zeichne(focusSel) {
  const d = $('dlg');
  d.innerHTML = formHtml(!alt);
  d.querySelector(focusSel)?.focus({preventScroll: true});
  verdrahte(d.querySelector('form'));
}

export function dienstDlg(d) {
  alt = d || null;
  state = d
    ? {typ: d.typ, name: d.name, ort: d.ort || '', pause: d.pause || 0, datum: d.datum || '', start: d.start || '', ende: d.ende || '', tage: [...(d.tage || [])]}
    : {typ: 'einmalig', name: '', ort: '', pause: 0, datum: heute(), start: heute(), ende: '', tage: []};
  const dl = $('dlg'); dl.className = 'dienstdlg';
  dl.innerHTML = formHtml(!d);
  verdrahte(dl.querySelector('form'));
  /* Klicks auf Umschalter und Wochentage an der Dialogfläche, damit sie den Neuaufbau überstehen */
  dl.onclick = ev => {
    const art = ev.target.closest('[data-art]');
    if (art && art.dataset.art !== state.typ) { lese(dl.querySelector('form')); state.typ = art.dataset.art; zeichne(`[data-art="${state.typ}"]`); return; }
    const tag = ev.target.closest('[data-dtag]');
    if (tag) { tag.setAttribute('aria-pressed', String(tag.getAttribute('aria-pressed') !== 'true')); fehlerWeg(tag); lese(dl.querySelector('form')); dl.querySelector('[data-feld-vor]').innerHTML = vorschauHtml(); }
  };
  if (!dl.open) dl.showModal();
  dl.querySelector('#d-name')?.focus({preventScroll: true});
}

/* Eingabe und Absenden des Formulars; nach jedem Neuaufbau wieder angehängt */
function verdrahte(form) {
  form.oninput = ev => {
    fehlerWeg(ev.target);
    if (ev.target.matches('input')) { lese(form); const box = form.querySelector('[data-feld-vor]'); if (box) box.innerHTML = vorschauHtml(); }
  };
  form.onchange = form.oninput;
  form.onsubmit = async ev => {
    ev.preventDefault();
    const act = ev.submitter?.value;
    if (act === 'x') return closeDlg();
    if (act === 'del') return dienstLoeschenFragen(alt.id);
    if (act !== 'save') return;
    lese(form);
    const fehler = dienstFehler(state);
    if (Object.keys(fehler).length) return fehlerZeigen(form, fehler);
    const rec = dienstAusFormular(state, alt, heute());
    const n = terminTage(rec).length;
    if (!await put('dienste', rec)) return;
    closeDlg(); render();
    toast(n
      ? `„${rec.name}“ gespeichert, ${anz(n)}.`
      : `„${rec.name}“ gespeichert. Im gewählten Zeitraum entsteht kein Termin, weil alle Tage in Ferien oder Feiertage fallen.`);
  };
}

/* ---------- Löschen mit Rückfrage ---------- */
export function dienstLoeschenFragen(id) {
  const d = S.dienste.find(x => x.id === id); if (!d) return;
  const dl = $('dlg'); dl.className = 'dienstdlg'; dl.onclick = null;
  dl.innerHTML = `<form method="dialog"><h3>Dienst löschen?</h3><p class="hint" style="margin:0">„${esc(d.name)}“ wird gelöscht. Seine Termine verschwinden aus Kalender und Woche.</p><div class="acts dfoot"><button class="btn red" value="ja">Löschen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.querySelector('form').onsubmit = async ev => {
    ev.preventDefault();
    if (ev.submitter?.value !== 'ja') return closeDlg();
    closeDlg();
    if (await del('dienste', id)) { toast(`„${d.name}“ gelöscht.`); render(); }
  };
  if (!dl.open) dl.showModal();
}
