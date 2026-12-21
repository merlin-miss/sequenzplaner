/* Dienste: Aufsichten, Aufbauten, Sprechtage und Ähnliches. Ein Dienst ist einmalig (ein Datum) oder wiederholend
   (Startdatum, Enddatum, Wochentage). Gespeichert wird nur die Regel; die Termine berechnet terminTage() aus dem Schuljahr.
   So stimmen Vorschau, Speichern und Anzeige überein, und ändern sich Ferien oder Feiertage, passen sich die Termine von selbst an. */

import {add, newId, wd} from './datum.js';
import {S} from './zustand.js';
import {sjInfo, sjListe, tage} from './schuljahr.js';

export const DIENST_NAME_MAX = 80, DIENST_ORT_MAX = 80;
const WT_KURZ = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'];

/* „2026-09-14“ → „14.09.2026“ */
export const dt = s => { const [y, m, d] = String(s).split('-'); return `${d}.${m}.${y}`; };

/* Schultag: das Datum liegt in einem Schuljahr und ist dort Unterricht (keine Ferien, kein Feiertag, kein Wochenende) */
export function schultag(d) {
  for (const id of sjListe()) {
    const s = sjInfo(id);
    if (d >= s.start && d <= s.ende) return tage(s)[d]?.t === 'sch';
  }
  return false;
}

/* Alle Termine eines Dienstes als aufsteigende Datumsliste. Einmalig: das Datum, wenn es ein Schultag ist.
   Wiederholend: jeder gewählte Wochentag zwischen Start und Ende (jeweils inklusive), der ein Schultag ist. */
export function terminTage(v) {
  if (v.typ === 'einmalig') return v.datum && schultag(v.datum) ? [v.datum] : [];
  if (!v.start || !v.ende || v.ende < v.start || !(v.tage || []).length) return [];
  const out = [];
  for (let d = v.start; d <= v.ende; d = add(d, 1)) if (v.tage.includes(wd(d)) && schultag(d)) out.push(d);
  return out;
}

/* Gespeicherter Dienst: Termine wie oben, zwischengespeichert je Eintrag; neu berechnet, sobald sich Schuljahre ändern */
const CACHE = new WeakMap();
export function dienstTage(d) {
  const c = CACHE.get(d);
  if (c && c.ref === S.schuljahre) return c.res;
  const res = terminTage(d);
  CACHE.set(d, {ref: S.schuljahre, res});
  return res;
}

/* „Mo“, „Mo und Mi“, „Mo, Mi und Fr“ */
export function wochentageText(tg) {
  const n = [...tg].sort((a, b) => a - b).map(i => WT_KURZ[i]);
  return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1];
}

/* Regel für die Liste: „Am 14.09.2026“ oder „Jeden Mo und Mi vom 14.09.2026 bis 30.09.2026“ */
export function dienstRegel(d) {
  if (d.typ === 'einmalig') return `Am ${dt(d.datum)}`;
  return `Jeden ${wochentageText(d.tage)} vom ${dt(d.start)} bis ${dt(d.ende)}`;
}

/* Vorschau im Dialog: null, solange Zeitraum oder Wochentage fehlen oder unstimmig sind */
export function dienstVorschau(v) {
  if (!v.start || !v.ende || v.ende < v.start || !(v.tage || []).length) return null;
  const termine = terminTage({...v, typ: 'wiederholend'});
  return {regel: `${wochentageText(v.tage)}, ${dt(v.start)} – ${dt(v.ende)}`, anzahl: termine.length, termine};
}

/* Alle Fehler auf einmal: Feldname → Meldung. Leeres Objekt = gültig. */
export function dienstFehler(v) {
  const f = {};
  const name = String(v.name || '').trim();
  if (!name) f.name = 'Bitte einen Namen eingeben';
  else if (name.length > DIENST_NAME_MAX) f.name = `Höchstens ${DIENST_NAME_MAX} Zeichen`;
  if (String(v.ort || '').trim().length > DIENST_ORT_MAX) f.ort = `Höchstens ${DIENST_ORT_MAX} Zeichen`;
  if (!Number(v.pause)) f.pause = 'Bitte eine Pause wählen';
  if (v.typ === 'einmalig') {
    if (!v.datum) f.datum = 'Bitte ein Datum wählen';
  } else {
    if (!v.start) f.start = 'Bitte ein Startdatum wählen';
    if (!v.ende) f.ende = 'Bitte ein Enddatum wählen';
    else if (v.start && v.ende < v.start) f.ende = 'Das Enddatum muss nach dem Startdatum liegen';
    if (!(v.tage || []).length) f.tage = 'Bitte mindestens einen Wochentag wählen';
  }
  return f;
}

/* Datensatz aus den Formularwerten; alt = bisheriger Dienst beim Bearbeiten (behält Kennung und Erstellungsdatum) */
export function dienstAusFormular(v, alt = null, heuteD = '') {
  const wieder = v.typ === 'wiederholend';
  return {
    id: alt?.id || newId('dienst'),
    name: String(v.name || '').trim(),
    ort: String(v.ort || '').trim(),
    typ: wieder ? 'wiederholend' : 'einmalig',
    datum: wieder ? '' : v.datum || '',
    start: wieder ? v.start : '',
    ende: wieder ? v.ende : '',
    tage: wieder ? [...v.tage].map(Number).sort((a, b) => a - b) : [],
    pause: Number(v.pause) || 0,
    erstellt: alt?.erstellt || heuteD
  };
}

/* Termine aller Dienste zwischen zwei Daten (jeweils inklusive), nach Datum, Uhrzeit und Name sortiert */
export function dienstEintraege(von, bis) {
  const out = [];
  for (const d of S.dienste || []) for (const t of dienstTage(d)) if (t >= von && t <= bis) out.push({d: t, id: d.id, name: d.name, ort: d.ort || '', pause: d.pause || 0});
  return out.sort((a, b) => a.d.localeCompare(b.d) || (a.pause - b.pause) || a.name.localeCompare(b.name, 'de'));
}

/* Einträge nach Tag gruppiert: {„JJJJ-MM-TT“: [Eintrag, …]} */
export function jeTag(eintraege) {
  const m = {};
  for (const e of eintraege) (m[e.d] = m[e.d] || []).push(e);
  return m;
}

/* Für die Liste: nächster Termin ab heute, sonst letzter; Dienste mit kommendem Termin zuerst, nach Datum */
export function dienstListe(heuteD) {
  return (S.dienste || []).map(d => {
    const tg = dienstTage(d);
    return {d, tage: tg, nx: tg.find(x => x >= heuteD) || '', letzter: tg[tg.length - 1] || ''};
  }).sort((a, b) => (a.nx && b.nx ? a.nx.localeCompare(b.nx) : a.nx ? -1 : b.nx ? 1 : b.letzter.localeCompare(a.letzter)) || a.d.name.localeCompare(b.d.name, 'de'));
}
