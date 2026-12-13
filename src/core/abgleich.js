/* Abgleich zwischen Geräten: führt zwei Datenstände (Sammlungen wie in der Gesamtsicherung) zusammen.
   Jeder Eintrag trägt beim Speichern einen Zeitstempel `_g` (Millisekunden). Der neuere Stand gewinnt, je Eintrag.
   Gelöschtes merkt sich die Sammlung `einstellungen` im Eintrag `geloescht` ({items: {"sammlung/id": Zeitpunkt}}),
   damit eine Löschung auch auf dem anderen Gerät ankommt. Reine Funktionen, ohne Browser testbar. */

export const STEMPEL = '_g';
export const GRAB_ID = 'geloescht';
export const GRAB_TAGE = 180;
const TAG = 864e5;

export const stempeln = (doc, jetzt = Date.now()) => ({...doc, [STEMPEL]: jetzt});
const g = d => Number(d?.[STEMPEL]) || 0;
const gleichInhalt = (a, b) => JSON.stringify(sortiert(a)) === JSON.stringify(sortiert(b));
function sortiert(v) { return Array.isArray(v) ? v.map(sortiert) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortiert(v[k])])) : v; }

/* Grabstein-Eintrag um eine Löschung ergänzen (und Altes verwerfen) */
export function grabMit(alt, sammlung, id, jetzt = Date.now()) {
  const items = {...(alt?.items || {}), [sammlung + '/' + id]: jetzt};
  for (const k of Object.keys(items)) if (jetzt - items[k] > GRAB_TAGE * TAG) delete items[k];
  return {id: GRAB_ID, items};
}
const grabVereinigt = (a, b, jetzt) => {
  const items = {};
  for (const q of [a?.items || {}, b?.items || {}]) for (const [k, v] of Object.entries(q)) if (jetzt - v <= GRAB_TAGE * TAG) items[k] = Math.max(items[k] || 0, v);
  return items;
};

/* lokal, fremd: {sammlung: [Einträge]} · Ergebnis:
   neu: {sammlung: [Einträge, die lokal zu speichern sind]}, weg: [{c, id}] lokal zu löschen,
   zusammen: der gemeinsame Stand (für die Datei), zahlen: Übersicht für die Anzeige */
export function abgleichen(lokal, fremd, jetzt = Date.now()) {
  const namen = [...new Set([...Object.keys(lokal || {}), ...Object.keys(fremd || {})])];
  const gl = (lokal?.einstellungen || []).find(x => x.id === GRAB_ID), gf = (fremd?.einstellungen || []).find(x => x.id === GRAB_ID);
  const grab = grabVereinigt(gl, gf, jetzt);
  const tot = (c, id) => grab[c + '/' + id] || 0;
  const neu = {}, weg = [], zusammen = {}, zahlen = {uebernommen: 0, neu: 0, geloescht: 0, lokalNeuer: 0, gleich: 0, konflikte: 0};
  for (const c of namen) {
    const L = new Map((lokal?.[c] || []).filter(x => x?.id && !(c === 'einstellungen' && x.id === GRAB_ID)).map(x => [x.id, x]));
    const F = new Map((fremd?.[c] || []).filter(x => x?.id && !(c === 'einstellungen' && x.id === GRAB_ID)).map(x => [x.id, x]));
    const erg = [];
    for (const id of new Set([...L.keys(), ...F.keys()])) {
      const l = L.get(id), f = F.get(id);
      let sieger = l || f;
      if (l && f) {
        if (gleichInhalt(l, f)) zahlen.gleich++;
        else if (g(f) > g(l)) { sieger = f; zahlen.uebernommen++; }
        else if (g(l) > g(f)) zahlen.lokalNeuer++;
        else { zahlen.konflikte++; } /* gleicher Stempel, anderer Inhalt: lokal bleibt */
      }
      if (tot(c, id) > g(sieger)) { if (l) { weg.push({c, id}); zahlen.geloescht++; } continue; }
      if (!l && f) { zahlen.neu++; sieger = f; }
      if (sieger !== l) (neu[c] ||= []).push(sieger);
      erg.push(sieger);
    }
    zusammen[c] = erg;
  }
  const items = Object.fromEntries(Object.entries(grab));
  if (Object.keys(items).length) {
    const doc = {id: GRAB_ID, items};
    zusammen.einstellungen = [...(zusammen.einstellungen || []), doc];
    if (!gl || JSON.stringify(sortiert(gl.items)) !== JSON.stringify(sortiert(items))) (neu.einstellungen ||= []).push(doc);
  }
  return {neu, weg, zusammen, zahlen};
}

export const aenderungen = e => e.zahlen.uebernommen + e.zahlen.neu + e.zahlen.geloescht;
