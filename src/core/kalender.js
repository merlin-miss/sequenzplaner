/* Kalender: reine Regeln für die Monatskacheln (ohne DOM). Gelesen werden die bestehenden Daten aus schuljahr.js (tage), stunden.js und zustand.js. */

import {D, MONLANG, P, add, tageZw, wd} from './datum.js';

export const WOCHENTAG_LANG = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const zwei = n => String(n).padStart(2, '0');

/* Monatsanfänge („JJJJ-MM-01“) vom ersten bis zum letzten Monat des Schuljahres */
export function monatsListe(sj) {
  const out = [], letzter = sj.ende.slice(0, 7);
  for (let m = sj.start.slice(0, 8) + '01'; m.slice(0, 7) <= letzter;) {
    out.push(m);
    const p = P(m); m = D(new Date(p.getFullYear(), p.getMonth() + 1, 1, 12));
  }
  return out;
}

/* Halbjahresfilter nach Monat: 1. Halbjahr September bis Januar, 2. Halbjahr Februar bis Juli. Leer = ganzes Jahr. */
export function imHalbjahr(monat, hj) {
  if (!hj) return true;
  const mo = Number(monat.slice(5, 7));
  return hj === '1' ? mo >= 9 || mo === 1 : mo >= 2 && mo <= 7;
}

/* Zeitraum für den Untertitel: ganzes Jahr, 1. Halbjahr (bis Ende Januar) oder 2. Halbjahr (ab Anfang Februar) */
export function hjZeitraum(sj, hj) {
  const y1 = Number(sj.start.slice(0, 4)) + 1;
  if (hj === '1') return [sj.start, y1 + '-01-31'];
  if (hj === '2') return [y1 + '-02-01', sj.ende];
  return [sj.start, sj.ende];
}

/* Wochen eines Monats, Zeilen Mo–Fr, Wochenstart Montag. Tage außerhalb des Monats sind null. Wochen ohne Tag dieses Monats entfallen. */
export function wochenRaster(monat) {
  const ym = monat.slice(0, 7), p = P(monat), letzter = ym + '-' + zwei(new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate());
  let mo = monat; while (wd(mo) !== 1) mo = add(mo, -1);
  const out = [];
  for (let w = mo; w <= letzter; w = add(w, 7)) {
    const tage = [0, 1, 2, 3, 4].map(i => add(w, i)).map(d => d.slice(0, 7) === ym ? d : null);
    if (tage.some(Boolean)) out.push({mo: w, tage});
  }
  return out;
}

/* Art eines Tages. x = Eintrag aus tage(sj): t = sch | fe | ft | we | vor. Priorität: Feiertag vor Ferien vor Unterricht. */
export function tagArt(x, {std = 0, ausStd = 0} = {}) {
  if (x.t === 'ft') return 'feiertag';
  if (x.t === 'fe') return 'ferien';
  if (x.t !== 'sch') return 'frei';
  if (std) return 'unterricht';
  return ausStd ? 'ausfall' : 'schultag';
}

/* Markierungen eines Tages (rand: „erster“ oder „letzter“ Schultag des Schuljahres): Art, Stunden, Ausfallgründe (Titel), Termine (Titel), Leistungsnachweise (Typ sa | ka | ex + Titel).
   Liefert zusätzlich die Beschriftung unter der Tageszahl und die Bezeichnung für Screenreader. */
export function tagMarkierung(d, x, {std = 0, ausStd = 0, ausGrund = [], termine = [], leistung = [], rand = ''} = {}) {
  const art = tagArt(x, {std, ausStd});
  const grund = [...new Set(ausGrund.filter(Boolean))];
  const frei = [...new Set(termine.filter(t => t && !grund.includes(t)))];
  const lnTyp = leistung.some(l => l.typ === 'sa') ? 'sa' : leistung.length ? leistung[0].typ : '';
  const m = {d, art, std: art === 'unterricht' ? std : 0, ausStd: art === 'unterricht' || art === 'ausfall' ? ausStd : 0, name: x.n || '', rand, grund, termine: frei, leistung: leistung.map(l => l.t), lnTyp};
  m.caption = art === 'ausfall' ? grund[0] || '' : art === 'unterricht' || art === 'schultag' ? frei[0] || '' : '';
  m.label = beschriftung(d, m);
  return m;
}

/* Bezeichnung für Screenreader und Hinweis: „Dienstag 6. Oktober, Unterricht 2 Stunden“ */
export function beschriftung(d, m) {
  const p = P(d), teile = [WOCHENTAG_LANG[wd(d)] + ' ' + p.getDate() + '. ' + MONLANG[p.getMonth()]];
  const stunden = n => n + (n === 1 ? ' Stunde' : ' Stunden');
  if (m.rand) teile.push(m.rand === 'erster' ? 'erster Schultag' : 'letzter Schultag');
  if (m.art === 'feiertag') teile.push('Feiertag' + (m.name ? ': ' + m.name : ''));
  else if (m.art === 'ferien') teile.push('Ferien' + (m.name ? ': ' + m.name : ''));
  else if (m.art === 'ausfall') teile.push(stunden(m.ausStd) + ' fallen aus' + (m.grund.length ? ': ' + m.grund.join(', ') : ''));
  else if (m.art === 'unterricht') teile.push('Unterricht ' + stunden(m.std) + (m.ausStd ? ', ' + m.ausStd + ' fallen aus' : ''));
  if (m.art === 'unterricht' && m.grund.length) teile.push('Ausfall: ' + m.grund.join(', '));
  for (const t of m.termine) teile.push('Termin: ' + t);
  for (const l of m.leistung) teile.push('Leistungsnachweis: ' + l);
  return teile.join(', ');
}

/* Datum kurz, immer zweistellig: „08.02.“ */
export const kurzDatumZ = s => zwei(P(s).getDate()) + '.' + zwei(P(s).getMonth() + 1) + '.';

/* Wochentag und Datum für die Terminliste: „Mi, 16.12.“ */
export const wochentagDatum = s => (['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][wd(s)]) + ', ' + kurzDatumZ(s);

/* Relative Angabe für „Als Nächstes“ */
export function relativ(d, heuteD) {
  const n = tageZw(heuteD, d);
  return n <= 0 ? 'heute' : n === 1 ? 'morgen' : n < 14 ? `in ${n} Tagen` : `in ${Math.round(n / 7)} Wochen`;
}
