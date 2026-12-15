/* Regeln für Leistungsnachweise: Filter nach Fach und Jahrgangsbereich, Gruppierung nach Fach.
   Reine Funktionen, damit sie ohne Oberfläche getestet werden können. */

/* Jahrgangsbereiche der Filterauswahl; „alle“ filtert nicht */
export const JGST_BEREICHE = {'5-11': [5, 11], '12-13': [12, 13]};

/* Eine Regel passt zum Filter, wenn das Fach stimmt und ihre Jahrgangsstufe im Bereich liegt.
   Regeln ohne Jahrgangsstufe gelten für alle Jahrgänge und passen deshalb in jeden Bereich. */
export function regelPasst(r, {fach = '', jgst = 'alle'} = {}) {
  if (fach && r.fach !== fach) return false;
  const bereich = JGST_BEREICHE[jgst];
  if (!bereich) return true;
  if (!r.jgst) return true;
  const n = Number(r.jgst);
  return n >= bereich[0] && n <= bereich[1];
}

export const regelnFiltern = (regeln, filter) => regeln.filter(r => regelPasst(r, filter));

/* Fächer, die in den Regeln vorkommen (für die Filter-Chips), nach dem Anzeigenamen sortiert */
export function faecherDerRegeln(regeln, name = x => x) {
  return [...new Set(regeln.map(r => r.fach))].sort((a, b) => String(name(a)).localeCompare(String(name(b)), 'de'));
}

/* Gruppen: je Fach eine Liste. Innerhalb eines Fachs: zuerst Regeln ohne Jahrgang, dann aufsteigend nach Jahrgang */
export function regelnNachFach(regeln, name = x => x) {
  const gruppen = new Map();
  for (const r of regeln) {
    if (!gruppen.has(r.fach)) gruppen.set(r.fach, []);
    gruppen.get(r.fach).push(r);
  }
  const jg = r => r.jgst ? Number(r.jgst) : 0;
  return faecherDerRegeln(regeln, name).map(fach => ({
    fach,
    name: name(fach),
    regeln: gruppen.get(fach).sort((a, b) => jg(a) - jg(b) || String(a.kurs || '').localeCompare(String(b.kurs || ''), 'de'))
  }));
}

/* Dubletten-Schlüssel: Fach, Jahrgangsstufe (leer = alle) und Kursart */
export const regelSchluessel = r => [r.fach, r.jgst ? String(Number(r.jgst)) : '', r.kurs || ''].join('|');
/* Gibt die andere Regel mit gleichem Schlüssel zurück, sonst null. Die Regel selbst wird nicht verglichen. */
export const regelDoppelt = (regeln, r) => regeln.find(x => x.id !== r.id && regelSchluessel(x) === regelSchluessel(r)) || null;
