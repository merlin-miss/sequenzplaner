/* Gesetzliche Feiertage in Bayern (inkl. schulfreiem Buß- und Bettag) */

import {D, add, wd} from './datum.js';

export function ostern(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return D(new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1, 12));
}
export function feiertage(y) {
  const o = ostern(y); let bb = y + '-11-22'; while (wd(bb) !== 3) bb = add(bb, -1);
  return [[y + '-01-01', 'Neujahr'], [y + '-01-06', 'Heilige Drei Könige'], [add(o, -2), 'Karfreitag'], [add(o, 1), 'Ostermontag'], [y + '-05-01', 'Tag der Arbeit'],
    [add(o, 39), 'Christi Himmelfahrt'], [add(o, 50), 'Pfingstmontag'], [add(o, 60), 'Fronleichnam'], [y + '-08-15', 'Mariä Himmelfahrt'], [y + '-10-03', 'Tag der Deutschen Einheit'],
    [y + '-11-01', 'Allerheiligen'], [bb, 'Buß- und Bettag (schulfrei)'], [y + '-12-25', '1. Weihnachtstag'], [y + '-12-26', '2. Weihnachtstag']];
}
