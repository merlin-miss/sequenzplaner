/* Willkommensfenster beim ersten Start: wann es erscheint und wie eine Lehrplan-Datei vorab gelesen wird (reine Funktionen). */
import {lehrplanGruppen} from './lehrplan.js';

/* Ganz leer = keine Klassen, keine Themen, keine Sequenzen. Sagt die Person „Später“ (ui.willkommen), kommt das Fenster nicht von selbst. */
export const istLeer = ({klassen = [], themen = [], plaene = []} = {}) => !klassen.length && !themen.length && !plaene.length;
export const willkommenFaellig = (daten, ui = {}) => !ui.willkommen && istLeer(daten);

/* Lehrplan-Datei (.sqlehrplan.json) prüfen, ohne etwas zu speichern. Ergebnis: {fehler} oder {gruppen, n, std} */
export function lehrplanDatei(text) {
  let o; try { o = JSON.parse(text); } catch { return {fehler: 'Die Datei ist keine gültige Lehrplan-Datei.'}; }
  const arr = Array.isArray(o) ? o : o?.themen;
  const th = (Array.isArray(arr) ? arr : []).filter(t => t && t.id && t.titel && t.fach && t.jgst);
  if (!th.length) return {fehler: 'In der Datei stehen keine Lehrplanthemen. Eine Sicherung gehört auf „Sicherung wiederherstellen“.'};
  const gruppen = lehrplanGruppen(th);
  return {gruppen, n: th.length, std: gruppen.reduce((s, g) => s + g.std, 0)};
}
