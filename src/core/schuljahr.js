/* Schuljahr: amtliche Ferien, Feiertage und gespeicherte Abweichungen; Tagesliste mit Typ */

import {P, D, add, wd, heute} from './datum.js';
import {feiertage} from './feiertage.js';
import {AMTLICH} from '../data/ferien-by.js';
import {S} from './zustand.js';

/* Kennung des Schuljahrs, das im Jahr y beginnt: 2031 → „2031-32“ */
export const sjId = y => y + '-' + String((y + 1) % 100).padStart(2, '0');
export const sjLabel = id => id.slice(0, 4) + '/' + id.slice(5);
export function sjListe() { return [...new Set([...Object.keys(AMTLICH), ...S.schuljahre.map(s => s.id)])].sort(); }
/* Schuljahr von heute; liegen dafür noch keine Daten vor, nach dem Kalender (ab August zählt das neue) */
export function sjAktuell() { const h = heute(); return sjListe().find(id => { const s = sjInfo(id); return h >= add(s.start, -60) && h <= s.ende; }) || sjNachDatum(h); }
export const sjNachDatum = h => { const y = Number(h.slice(0, 4)) - (Number(h.slice(5, 7)) >= 8 ? 0 : 1); return y + '-' + String(y + 1).slice(2); };
/* Schuljahr: amtliche Werte + gespeicherte Abweichungen */
/* ---------- Zwischenspeicher: gleiche Eingaben → gleiches Ergebnis, ohne neu zu rechnen ---------- */
export const CACHE = {sj: new Map(), sjRef: null, tage: new WeakMap(), st: new WeakMap(), z: new WeakMap()};
export const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export function sjInfo(id) {
  if (CACHE.sjRef !== S.schuljahre) { CACHE.sj.clear(); CACHE.sjRef = S.schuljahre; }
  let r = CACHE.sj.get(id); if (!r) { r = sjInfo_(id); CACHE.sj.set(id, r); } return r;
}
export function tage(sj) { let r = CACHE.tage.get(sj); if (!r) { r = tage_(sj); CACHE.tage.set(sj, r); } return r; }
export function sjInfo_(id) {
  const a = AMTLICH[id] || {se: id.slice(0, 4) + '-09-10', ns: (Number(id.slice(0, 4)) + 1) + '-07-31', f: []};
  const o = S.schuljahre.find(x => x.id === id) || {};
  let ende = add(a.ns, -1); while (wd(ende) > 5) ende = add(ende, -1);
  const ferien = (o.ferien || a.f.map(([n, von, bis]) => ({n, von, bis}))).slice().sort((x, y) => x.von.localeCompare(y.von));
  const fj = ferien.find(f => /frühjahr|fasching|winter/i.test(f.n));
  const hjSchaetz = fj ? add(fj.bis, 7) : (Number(id.slice(0, 4)) + 1) + '-02-15';
  const start = o.start || add(a.se, 1);
  const end = o.ende || ende;
  const y0 = Number(start.slice(0, 4)), aus = o.aus || [];
  const ft = [...feiertage(y0), ...feiertage(y0 + 1)].filter(([d]) => d >= start && d <= end && wd(d) <= 5).sort((x, y) => x[0].localeCompare(y[0])).map(([d, n]) => ({d, n, aktiv: !aus.includes(d)}));
  return {id, start, ende: end, hj: o.hj || a.hj || hjSchaetz, hjArt: o.hj ? 'eigene Angabe' : a.hj ? 'amtlich' : 'geschätzt (Freitag der Woche nach den Frühjahrsferien), bitte prüfen', ferien, ft, aus, geaendert: !!S.schuljahre.find(x => x.id === id)};
}
/* Tagesliste von September bis Juli mit Typ */
export function tage_(sj) {
  const out = {}; const s = sj, fe = new Map(), ft = new Map();
  for (const f of s.ferien) for (let d = f.von; d <= f.bis; d = add(d, 1)) fe.set(d, f.n);
  for (const f of s.ft) if (f.aktiv) ft.set(f.d, f.n);
  const von = s.start.slice(0, 8) + '01', bisM = P(s.ende); const bis = D(new Date(bisM.getFullYear(), bisM.getMonth() + 1, 0, 12));
  for (let d = von; d <= bis; d = add(d, 1)) {
    let t = 'sch', n = '';
    if (d < s.start || d > s.ende) { t = 'vor'; n = 'Sommerferien'; }
    else if (wd(d) > 5) t = 'we';
    else if (fe.has(d)) { t = 'fe'; n = fe.get(d); }
    else if (ft.has(d)) { t = 'ft'; n = ft.get(d); }
    if (wd(d) > 5 && t === 'vor') t = 'we';
    out[d] = {t, n};
  }
  return out;
}
