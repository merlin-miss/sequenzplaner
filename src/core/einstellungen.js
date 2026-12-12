/* Einstellungen, die nur dieses Gerät betreffen (liegen in localStorage unter „sp-ui“, nicht in der Datenbank):
   Farbmodus, Akzentfarbe, Schriftgröße, Bewegungen, Startansicht und Erinnerung an die Datensicherung.
   Reine Funktionen, damit sie ohne Browser testbar sind. */

export const THEMEN = [['light', 'Hell'], ['dark', 'Dunkel'], ['', 'Automatisch']];
export const AKZENTE = [['', 'Standard'], ['violett', 'Violett'], ['petrol', 'Petrol'], ['gruen', 'Grün'], ['koralle', 'Koralle']];
export const GROESSEN = [[0.9, 'Klein'], [1, 'Normal'], [1.1, 'Groß'], [1.25, 'Sehr groß']];
export const STARTS = [['', 'Automatisch (Woche, sobald es eine Sequenz gibt)'], ['woche', 'Woche'], ['planung', 'Planung'], ['kalender', 'Kalender'], ['letzte', 'Zuletzt geöffnete Ansicht']];
export const ERINNERN = [[0, 'Nie'], [7, 'Jede Woche'], [14, 'Alle zwei Wochen'], [30, 'Jeden Monat']];
const ANSICHTEN = ['woche', 'planung', 'kalender', 'einrichtung'];

/* Ansicht beim Öffnen ohne Adresse (#…) */
export function startAnsicht(ui, hatSequenz) {
  const s = ui?.start || '';
  if (s === 'letzte' && ANSICHTEN.includes(ui.letzte)) return ui.letzte;
  if (['woche', 'planung', 'kalender'].includes(s)) return s;
  return hatSequenz ? 'woche' : 'planung';
}

/* Schriftgröße: nur erlaubte Stufen, sonst Normal */
export const groesse = v => GROESSEN.some(([g]) => g === Number(v)) ? Number(v) : 1;

/* Ist eine Erinnerung an die Datensicherung fällig? heute/letzte als JJJJ-MM-TT */
export function sicherungFaellig(ui, heute) {
  const tage = Number(ui?.bkErinnern) || 0;
  if (!tage) return false;
  if (ui.bkErinnert === heute) return false; /* höchstens einmal am Tag */
  if (!ui.bkLetzt) return true;
  const ms = Date.parse(heute + 'T12:00:00Z') - Date.parse(ui.bkLetzt + 'T12:00:00Z');
  return ms / 864e5 >= tage;
}

/* Darstellung auf das Wurzelelement übertragen (data-sp, data-akzent, data-ruhig, --zoom) */
export function anwenden(ui, root) {
  const set = (k, v) => { if (v) root.dataset[k] = v; else delete root.dataset[k]; };
  set('sp', ui.theme || '');
  set('akzent', AKZENTE.some(([a]) => a && a === ui.akzent) ? ui.akzent : '');
  set('ruhig', ui.ruhig ? '1' : '');
  root.style.setProperty('--zoom', String(groesse(ui.zoom)));
}
