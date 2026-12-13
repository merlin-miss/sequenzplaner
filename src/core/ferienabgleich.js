/* Ferienabgleich: vergleicht die Ferien eines Schuljahrs mit der OpenHolidays-API (Bayern).
   Reine Logik ohne Netzzugriff; geholt wird in app.js über platform.fetch. */

import {P, add} from './datum.js';

export const FERIEN_API = 'https://openholidaysapi.org/SchoolHolidays';

export function ferienUrl(sjStart, sjEnde) {
  const q = new URLSearchParams({countryIsoCode: 'DE', subdivisionCode: 'DE-BY', languageIsoCode: 'DE', validFrom: add(sjStart, -14), validTo: add(sjEnde, 120)});
  return FERIEN_API + '?' + q;
}

/* API-Antwort → [{n, von, bis}] ohne Sommerferien, nur innerhalb von [start, ende+Puffer] */
export function ausApi(daten, sjStart, sjEnde) {
  const raus = [];
  for (const h of Array.isArray(daten) ? daten : []) {
    const name = (h.name?.find(x => x.language === 'DE') || h.name?.[0])?.text;
    if (!name || !h.startDate || !h.endDate || /sommer/i.test(name)) continue;
    if (h.endDate < sjStart || h.startDate > add(sjEnde, 7)) continue;
    raus.push({n: name, von: h.startDate, bis: h.endDate});
  }
  return raus.sort((a, b) => a.von.localeCompare(b.von));
}

const ueberlappt = (a, b) => a.von <= b.bis && b.von <= a.bis;
const nah = (a, b) => Math.abs(P(a.von) - P(b.von)) <= 21 * 864e5 && Math.abs(P(a.bis) - P(b.bis)) <= 21 * 864e5;

/* Ergebnis: {gleich: [..], geaendert: [{alt, neu}], neu: [..], fehlt: [..]}
   geaendert = gleiche Ferien mit anderen Daten, neu = nur online, fehlt = nur lokal (eigene Einträge bleiben) */
export function vergleiche(lokal, online) {
  const frei = new Set(lokal.map((_, i) => i)), erg = {gleich: [], geaendert: [], neu: [], fehlt: []};
  for (const o of online) {
    let i = [...frei].find(k => lokal[k].von === o.von && lokal[k].bis === o.bis);
    if (i === undefined) i = [...frei].find(k => ueberlappt(lokal[k], o) && nah(lokal[k], o));
    if (i === undefined) { erg.neu.push(o); continue; }
    frei.delete(i);
    if (lokal[i].von === o.von && lokal[i].bis === o.bis) erg.gleich.push(lokal[i]); else erg.geaendert.push({alt: lokal[i], neu: o});
  }
  erg.fehlt = [...frei].map(i => lokal[i]);
  return erg;
}

export const hatAbweichung = e => e.geaendert.length > 0 || e.neu.length > 0;

/* Ferienliste nach Übernahme: Namen und Eigenes bleiben, Daten und neue Zeiträume kommen aus der API */
export function uebernehmen(lokal, e) {
  const ersetzt = new Map(e.geaendert.map(g => [g.alt, g.neu]));
  return [...lokal.map(f => { const o = ersetzt.get(f); return o ? {...f, von: o.von, bis: o.bis} : f; }), ...e.neu].sort((a, b) => a.von.localeCompare(b.von));
}
