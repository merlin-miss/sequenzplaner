/* Unterrichtseinheiten einer Klasse (Einzel- oder Doppelstunden) mit Ausfällen */

import {key, wd} from './datum.js';
import {S, ARTEN, allg} from './zustand.js';
import {CACHE, gleich} from './schuljahr.js';

export function stunden(k, sj, T) {
  const dep = [sj, S.termine, S.einstellungen], m = CACHE.st.get(k) || new Map(); CACHE.st.set(k, m);
  const c = m.get(T); if (c && gleich(c.dep, dep)) return c.res.slice();
  const res = stunden_(k, sj, T); m.set(T, {dep, res}); return res.slice();
}
/* Einheiten einer Klasse für eine Planung: einzelne Doppelstunden, die die Lehrkraft geteilt hat (p.geteilt: Schlüssel „Datum|Stunde“ der ersten Stunde), zählen als zwei Einzelstunden */
export function stundenPlan(k, sj, T, p) {
  const alle = stunden(k, sj, T), g = new Set(p?.geteilt || []); if (!g.size) return alle;
  return alle.flatMap(u => u.len === 2 && g.has(key(u)) ? [{...u, bis: u.std, len: 1}, {...u, std: u.bis, len: 1}] : [u]);
}
export const termineSj = sj => S.termine.filter(t => t.sj === sj);
export const betrifft = (t, k) => !(t.klassen || []).length || t.klassen.includes(k.id);
/* Einheiten einer Klasse: Einzel- oder Doppelstunde mit Datum, erster (std) und letzter Stunde (bis), Länge, Halbjahr und ggf. Ausfallgrund */
export function stunden_(k, sj, T) {
  const dop = allg().doppel !== false;
  const out = [];
  for (const [d, x] of Object.entries(T)) {
    if (x.t !== 'sch' && x.t !== 'ft') continue;
    const hj = d <= sj.hj ? 1 : 2;
    if ((k.zeitraum === 'hj1' && hj !== 1) || (k.zeitraum === 'hj2' && hj !== 2)) continue;
    const slots = hj === 2 && k.wechsel && (k.slots2 || []).length ? k.slots2 : (k.slots || []);
    for (const sl of slots.filter(s => s.tag === wd(d)).sort((a, b) => a.std - b.std)) {
      let grund = x.t === 'ft' ? x.n : '';
      if (!grund) { const tm = termineSj(sj.id).find(t => ARTEN[t.art]?.aus && t.von <= d && (t.bis || t.von) >= d && betrifft(t, k) && (t.ganztags !== false || (sl.std >= Number(t.stVon) && sl.std <= Number(t.stBis)))); if (tm) { grund = tm.titel; var tmId = tm.id; } }
      const v = out[out.length - 1];
      if (dop && v && v.d === d && v.bis === sl.std - 1 && v.len < 2 && v.grund === grund) { v.bis = sl.std; v.len = 2; }
      else out.push({d, std: sl.std, bis: sl.std, len: 1, hj, grund, tmId: grund && x.t !== 'ft' ? tmId : undefined});
    }
  }
  return out;
}
export const klassenSj = sj => S.klassen.filter(k => k.sj === sj).sort((a, b) => String(a.name).localeCompare(b.name, 'de', {numeric: true}) || String(a.fach).localeCompare(b.fach));
/* hat die Klasse direkt aufeinanderfolgende Stunden an einem Tag? */
export const hatDoppel = k => [k.slots || [], k.wechsel ? k.slots2 || [] : []].some(sl => sl.some(a => sl.some(b => b.tag === a.tag && b.std === a.std + 1)));
