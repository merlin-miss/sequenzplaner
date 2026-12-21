/* Willkommensfenster beim ersten Start: neu einrichten (Assistent), Sicherung wiederherstellen oder einen Lehrplan aus einer Datei laden.
   Erscheint von selbst nur bei ganz leerer App und nur einmal je Gerät (ui.willkommen); über Hilfe und Planung erneut zu öffnen. */
import {S, listen} from '../core/zustand.js';
import {lehrplanDatei, willkommenFaellig} from '../core/willkommen.js';
import {$, esc, fachName, kursName, saveUi, toast, ui} from './helfer.js';
import {bkPruefen} from './sicherung.js';
import {themenImport} from './hilfe-tasten.js';
import {startAssistent} from './start.js';

export const wkAutomatisch = () => willkommenFaellig({klassen: S.klassen, themen: S.themen, plaene: S.plaene}, ui);

/* Fach, Stufe und Kursart des ersten Lehrplans der Datei für den Assistenten vorbelegen */
const vorgabe = g => { if (!g) return {}; const L = listen(); return {fach: g.fach, jgst: Number(g.jgst) || 8, ...(L.kurse.some(k => k.k === g.kurs) ? {kurs: g.kurs} : {})}; };
const merken = () => { if (ui.willkommen !== 'aus') { ui.willkommen = 'aus'; saveUi(); } };
const gruppeText = g => `${fachName(g.fach)}, Jahrgangsstufe ${g.jgst}${g.kurs ? ', ' + kursName(g.kurs) : ''}`;
const zahl = (n, e, m) => `${n} ${n === 1 ? e : m}`;

const KOPF = (t, u) => `<div class="wk-kopf"><h2>${esc(t)}</h2><p>${esc(u)}</p></div>`;
const FUSS = rechts => `<div class="wk-fuss"><button type="button" class="wk-spaeter" data-wk="spaeter">Später</button><span class="wk-luft"></span>${rechts || ''}</div>`;
const ZURUECK = '<button type="button" class="wk-zurueck" data-wk="wahl">‹ Zurück</button>';

const wahl = () => `${KOPF('Willkommen im Sequenzplaner', 'Wie möchtest du starten?')}
  <div class="wk-in">
    <button type="button" class="wk-opt rec" data-wk="neu"><span class="ic" aria-hidden="true">✦</span><span class="tx"><b>Neu einrichten <i class="wk-tag">empfohlen</i></b><span>In vier Schritten zur ersten Jahresplanung:</span>
      <ol class="wk-mini"><li>Klasse und Stundenplan</li><li>Lehrplan einlesen</li><li>Leistungsnachweise</li><li>Sequenz</li></ol></span><span class="go" aria-hidden="true">›</span></button>
    <button type="button" class="wk-opt" data-wk="bk"><span class="ic" aria-hidden="true">⤓</span><span class="tx"><b>Sicherung wiederherstellen</b><span>Alle Daten aus einer Sicherungsdatei zurückholen.</span></span><span class="go" aria-hidden="true">›</span></button>
    <p class="wk-dim wk-lnk">Lehrplan einer Kollegin oder eines Kollegen schon als Datei? <button type="button" class="wk-link" data-wk="lp">Jetzt importieren</button></p>
    <p class="wk-dim">Alles bleibt auf diesem Gerät. KI ist nie nötig.</p>
  </div>${FUSS()}`;

const lpSeite = () => `${KOPF('Lehrplan importieren', 'Er gilt für Fach und Stufe aus der Datei, auch für spätere Klassen.')}
  <div class="wk-in">${ZURUECK}
    <label class="wk-drop" data-drop><b>Datei hierher ziehen</b>Lehrplan-Datei (.sqlehrplan.json)<span class="btn sm">Datei wählen …</span><input type="file" accept=".json,application/json" data-datei="lp" hidden></label>
    <p class="wk-dim">Den Text von lehrplanplus.bayern.de fügst du im Assistenten ein, sobald Fach und Stufe feststehen.</p>
  </div>${FUSS()}`;

const lpVorschau = r => `${KOPF('Lehrplan importieren', 'Er gilt für Fach und Stufe aus der Datei, auch für spätere Klassen.')}
  <div class="wk-in">${ZURUECK}
    <div class="wk-res"><h3>✓ Gefunden: ${zahl(r.n, 'Lernbereich', 'Lernbereiche')}${r.std ? `, ca. ${r.std} Stunden` : ''}</h3>
      <ul>${r.gruppen.map(g => `<li>${esc(gruppeText(g))}: ${zahl(g.n, 'Lernbereich', 'Lernbereiche')}</li>`).join('')}</ul></div>
    <p class="wk-dim">Vorhandene Lehrpläne mit gleichem Fach, gleicher Stufe und Kursart werden aktualisiert.</p>
  </div>${FUSS('<button type="button" class="btn pri" data-wk="lpok">Speichern und weiter zum Assistenten ›</button>')}`;

const bkSeite = () => `${KOPF('Sicherung wiederherstellen', 'Deine Daten kommen aus einer Gesamtsicherung zurück.')}
  <div class="wk-in">${ZURUECK}
    <label class="wk-drop" data-drop><b>Sicherungsdatei hierher ziehen</b>Gesamtsicherung (.json), auch aus der alten Artifact-Fassung<span class="btn sm">Datei wählen …</span><input type="file" accept=".json,application/json" data-datei="bk" hidden></label>
    <p class="wk-dim">Eine Sicherung erzeugst du unter Einstellungen › Datensicherung › „Gesamtsicherung herunterladen“.</p>
  </div>${FUSS()}`;

export function willkommenAuf() {
  const dlg = $('dlg'); let text = '', erste = null;
  const zeige = (html) => {
    dlg.className = 'willkommen';
    dlg.innerHTML = `<form method="dialog" class="wk" aria-label="Willkommen">${html}</form>`;
    if (!dlg.open) dlg.showModal();
    const f = dlg.querySelector('form');
    f.addEventListener('click', ev => {
      const b = ev.target.closest('[data-wk]'); if (!b) return;
      const a = b.dataset.wk;
      if (a === 'spaeter') { merken(); dlg.close(); }
      else if (a === 'wahl') zeige(wahl());
      else if (a === 'neu') { merken(); startAssistent(); }
      else if (a === 'lp') zeige(lpSeite());
      else if (a === 'bk') zeige(bkSeite());
      else if (a === 'lpok') { merken(); themenImport(text).then(() => startAssistent(vorgabe(erste))); }
    });
    f.addEventListener('change', async ev => {
      const t = ev.target; if (!t.files?.[0]) return;
      lesen(t.dataset.datei, await t.files[0].text());
    });
    const drop = f.querySelector('[data-drop]');
    if (drop) {
      drop.addEventListener('dragover', ev => { ev.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', async ev => { ev.preventDefault(); drop.classList.remove('over'); const d = ev.dataTransfer?.files?.[0]; if (d) lesen(drop.querySelector('input').dataset.datei, await d.text()); });
    }
  };
  const lesen = (art, t) => {
    if (art === 'bk') { merken(); bkPruefen(t); return; }   /* bkPruefen zeigt seine eigene Vorschau mit „Einträge einspielen“ */
    const r = lehrplanDatei(t);
    if (r.fehler) { toast(r.fehler); return; }
    text = t; erste = r.gruppen[0]; zeige(lpVorschau(r));
  };
  dlg.addEventListener('close', merken, {once: true});
  zeige(wahl());
}
