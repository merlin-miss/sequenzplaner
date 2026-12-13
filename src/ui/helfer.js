/* Sequenzplaner – Gemeinsamer Zustand und kleine Hilfen (ui, app, $, esc, toast …) sowie Konstanten (aus app.js ausgelagert) */
import {anwenden} from '../core/einstellungen.js';
import {klassenSj} from '../core/stunden.js';
import {allg, listen} from '../core/zustand.js';

/* Geteilter, veränderlicher Zustand: importierte Variablen dürfen andere Module nicht zuweisen, daher Felder dieses Objekts */
export const app = {store: null, ki: null, downloads: null, ctl: null, toastT: undefined};


/* ================================================================
   SEQUENZPLANER – Schritt 1: Kalender und Rahmen
   Datenmodell (Claude-db, reines JSON):
     klassen   {id, sj, name, fach, jgst, kurs, zeitraum: jahr|hj1|hj2, slots:[{tag 1–5, std 1–11}], notiz}
     termine   {id, sj, titel, art, von, bis, ganztags, stVon, stBis, klassen:[] (leer = alle meine Klassen)}
     regeln    {id, fach, jgst, kurs, sa, saDauer, ka, ex, abstand, notiz}
     schuljahre {id "2026-27", start, ende, hj, ferien:[{n,von,bis}], aus:[Feiertagsdaten, die nicht frei sind]}  (nur Abweichungen)
     material  {id (wie Aufgabe der Werkstatt), titel, art, afb, be, minuten, operator, themaIds[], text, erwartung, quelle}  · plaene.items[].material = [ids]
     einstellungen {id:"listen", faecher, kurse} · {id:"allg", schonfrist, maxTag, maxWoche, ankuendigung, zeugnisPuffer}
   ================================================================ */
export const VIEWS = ['woche', 'planung', 'kalender', 'einrichtung'];
/* alte Adressen auf die neuen Bereiche umleiten */
export const ALIAS = {sequenz: ['planung'], termine: ['kalender'], klassen: ['einrichtung', 'klassen'], regeln: ['einrichtung', 'ln'], schuljahr: ['einrichtung', 'sj']};
export const EIN = [['klassen', 'Klassen'], ['ln', 'Leistungsnachweise'], ['sj', 'Schuljahr und Ferien'], ['lehrplan', 'Fächer und Lehrplan']];
/* Bereiche im Einstellungen-Menü (Zahnrad oben rechts) */
export const ES = [['darst', 'Darstellung'], ['start', 'Start und Woche'], ['planung', 'Planung und Stundenzeiten'], ['funk', 'Funktionen'], ['tasten', 'Tastenkürzel'], ['app', 'App und KI'], ['daten', 'Datensicherung']];
export const STD = 10;

export const PRESETS = [['fahrt', 'Klassenfahrt', 5], ['tag', 'Wandertag', 1], ['frei', 'Unterrichtsfreier Tag', 1], ['ich', 'Fortbildung', 1], ['sperre', 'Keine Leistungsnachweise', 5], ['hinweis', 'Elternsprechtag', 1]];
export const FUNKTIONEN = [['heute', 'Heute-Karte', 'Nächste Stunde groß oben in der Woche'], ['vorb', '„Vorbereitet?“-Haken', 'Markieren, welche Stunden fertig vorbereitet sind'], ['material', 'Material aus der Werkstatt', 'Aufgaben an Stunden hängen'], ['verlauf', 'Stundenverlauf mit KI', 'Phasen und Tafelbild'], ['spiral', 'Wiederholung zum Einstieg', 'Fragen zu früheren Stunden auf der Heute-Karte'], ['fb', 'Rückmeldung nach der Stunde', '„Wie lief’s?“ nach dem Abhaken'], ['ln', 'Werkzeuge für Leistungsnachweise', 'Zusammenstellen, Ankündigung, Checkliste, Ergebnis'], ['korr', 'Korrekturlast', 'Kasten im Kalender und Warnung bei der Terminwahl'], ['vertretung', 'Vertretungsblätter', 'bei eigener Abwesenheit und für einzelne Stunden'], ['ampel', 'Ist gegen Soll', 'Ampel je Klasse: hinter dem Plan, wie viele Stunden bis zum Halbjahr'], ['parallel', 'Parallelklassen koppeln', 'zwei Klassen teilen einen Plan, jede mit eigenem Kalender'], ['uebersicht', 'Wochenübersicht aller Klassen', 'Klassen × Tage auf einen Blick, Raster als PDF'], ['ferien', 'Ferien automatisch abgleichen', 'neue Schuljahre über OpenHolidays (Internet)']];
export const an = f => allg()['f_' + f] !== false;
export const loaded = new Set();
export const ui = Object.assign({sj: '', klasse: '', tmQ: '', tmArt: '', ein: 'klassen'}, (() => { try { return JSON.parse(localStorage.getItem('sp-ui')) || {}; } catch { return {}; } })());
export function initHelfer1() {
  if (ui.ein === 'allg') ui.ein = 'lehrplan'; /* früher Einrichtung › Allgemein */
  /* Grundpalette einmal merken, bevor eine Akzentfarbe sie überschreibt: Farbfeld „Standard“ zeigt sie dann immer richtig */
  document.documentElement.style.setProperty('--akz-std', getComputedStyle(document.documentElement).getPropertyValue('--grad').trim() || 'var(--grad)');
  anwenden(ui, document.documentElement);
  ui.woche = ''; /* Wochenansicht startet immer bei der aktuellen Woche */
  if (ui.seqK) { if (!ui.klasse) ui.klasse = ui.seqK; delete ui.seqK; }
}

export const saveUi = () => { try { localStorage.setItem('sp-ui', JSON.stringify(ui)); } catch {} };
export const $ = id => document.getElementById(id);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const opts = (arr, sel) => arr.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/* extra: weitere Knöpfe [[act, v, Beschriftung]] (z. B. „Puffer nutzen“ nach einem Ausfall) */
export function toast(m, undo, extra = []) { const t = $('toast'); t.innerHTML = `<span>${esc(m)}</span>${extra.map(([a, v, l]) => `<button class="tbtn" data-act="${esc(a)}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}${undo ? '<button class="tbtn" data-act="undo">Rückgängig</button>' : ''}`; t.hidden = false; clearTimeout(app.toastT); app.toastT = setTimeout(() => { t.hidden = true; }, extra.length ? 10000 : undo ? 6500 : 3800); }


export const kLabel = k => k.name + ' ' + k.fach;
export function pk() { const ks = klassenSj(ui.sj); return ks.find(k => k.id === ui.klasse) || ks[0] || null; }

export const fachName = k => (listen().faecher.find(f => f.k === k) || {n: k}).n;
export const kursName = k => (listen().kurse.find(f => f.k === k) || {n: k}).n;
