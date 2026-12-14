/* Alltagsfunktionen: Stundenausfall mit Folgen, Ist-gegen-Soll-Ampel, Parallelklassen angleichen, Ferien aus OpenHolidays.
   Reine Funktionen auf dem Zustand S, damit sie ohne Oberfläche testbar sind. */

import {add, wd, sumL, newId, langD} from './datum.js';
import {S} from './zustand.js';
import {feiertage} from './feiertage.js';
import {zuordnen, pin} from './sequenz.js';

const istLn = it => it && (it.typ === 'sa' || it.typ === 'ka');
const istStoff = it => it && (it.typ === 'stoff' || it.typ === 'uebung');

/* ---------- 1 Stundenausfall ---------- */

/* Ausfall auf die Einheit kk (JJJJ-MM-TT|SS) legen: ein fest gebundener Platzhalter, alles Fließende rückt eine Einheit weiter */
export function ausfallEintragen(items, kk, titel = 'Ausgefallen') {
  return [{id: newId('i'), typ: 'puffer', titel, gehalten: kk, ist: 'weg'}, ...items];
}

/* Was bedeutet ein Ausfall für den nächsten Leistungsnachweis ab Datum ab?
   rutscht: Stoffeinheiten, die vorher vor dem Leistungsnachweis lagen und jetzt dahinter. puffer: freie Puffer davor (neuer Stand). */
export function ausfallFolgen(k, pVor, pNach, ab) {
  const ZV = zuordnen(k, pVor), ZN = zuordnen(k, pNach);
  const iN = ZN.rows.findIndex(r => r.d >= ab && istLn(r.it));
  if (iN < 0) return {ln: null, rutscht: [], puffer: []};
  const ln = ZN.rows[iN], iV = ZV.rows.findIndex(r => r.it?.id === ln.it.id);
  const vorher = new Set(ZV.rows.slice(0, Math.max(0, iV)).filter(r => istStoff(r.it)).map(r => r.it.id));
  const davorJetzt = new Set(ZN.rows.slice(0, iN).filter(r => r.it).map(r => r.it.id));
  const rutscht = [...ZN.rows.slice(iN + 1).map(r => r.it), ...ZN.rest].filter(it => it && vorher.has(it.id) && !davorJetzt.has(it.id));
  const puffer = ZN.rows.slice(0, iN).filter(r => r.d >= ab && r.it?.typ === 'puffer' && !pin(r.it));
  return {ln: {d: ln.d, titel: ln.it.titel, typ: ln.it.typ, id: ln.it.id}, rutscht, puffer};
}

/* ---------- 2 Ist gegen Soll ---------- */

/* Rückstand in Einheiten: Ausfälle und nachgeholte Reste, abzüglich genutzter Puffer */
export const verzugVon = p => Math.max(0, p.items.filter(x => x.ist === 'weg' || x.nach).length - p.items.filter(x => x.verbraucht).length);

/* Ampel je Klasse: grün = im Plan, gelb = Rückstand, aber mit Puffern bis zur nächsten Grenze aufholbar
   (oder der nächste Leistungsnachweis wird knapp), rot = bis Halbjahr bzw. Schuljahresende fehlen Einheiten */
export function ampel(k, p, hd) {
  const Z = zuordnen(k, p), sj = Z.sj, imHj1 = hd <= sj.hj, grenze = imHj1 ? sj.hj : sj.ende;
  const verzug = verzugVon(p), zukunft = Z.rows.filter(r => r.d > hd), bisG = zukunft.filter(r => r.d <= grenze);
  const pufG = bisG.filter(r => r.it?.typ === 'puffer' && !pin(r.it)).length;
  /* Überhang am Schuljahresende zählt erst, wenn ihn auch alle übrigen Puffer des Jahres nicht mehr auffangen */
  const pufJahr = zukunft.filter(r => r.it?.typ === 'puffer' && !pin(r.it)).length;
  const ueberhang = Math.max(0, Z.rest.filter(x => x.typ !== 'puffer').length - pufJahr);
  const nLn = zukunft.find(r => istLn(r.it));
  const pufVorLn = nLn ? zukunft.filter(r => r.d < nLn.d && r.it?.typ === 'puffer' && !pin(r.it)).length : 0;
  const fehlt = Math.max(0, verzug - pufG), lnKnapp = !!nLn && verzug > pufVorLn;
  const offen = Z.rows.filter(r => r.d <= hd && r.it && !r.it.gehalten).length;
  const farbe = fehlt > 0 || ueberhang > 0 ? 'rot' : verzug > 0 || lnKnapp ? 'gelb' : 'gruen';
  const bis = imHj1 ? 'zum Halbjahr' : 'zum Schuljahresende', E = n => n === 1 ? 'Einheit' : 'Einheiten';
  const text = (fehlt ? `${verzug} ${E(verzug)} Rückstand, bis ${bis} fehlen ${fehlt}`
    : verzug ? `${verzug} ${E(verzug)} Rückstand, mit ${pufG} Puffer${pufG === 1 ? '' : 'n'} bis ${bis} aufholbar`
      : 'Im Plan') + (ueberhang ? ` · ${ueberhang} ${E(ueberhang)} ${ueberhang === 1 ? 'passt' : 'passen'} nicht mehr ins Schuljahr` : '');
  return {farbe, text, verzug, fehlt, pufG, pufJahr, ueberhang, grenze, grenzeArt: imHj1 ? 'hj' : 'ende',
    einheitenBis: bisG.length, stundenBis: sumL(bisG), nLn: nLn ? {d: nLn.d, titel: nLn.it.titel} : null, pufVorLn, lnKnapp, offen};
}

/* ---------- 7 Parallelklassen ---------- */

/* Felder, die je Klasse eigen bleiben (Termin, Ist-Stand, Rückmeldung, Ergebnis, Vertretung, Vorbereitung, Planungsstatus) */
export const LOKAL = ['gehalten', 'ist', 'istNotiz', 'fix', 'verbraucht', 'fb', 'fbNotiz', 'mat', 'geplant', 'ablauf', 'ergebnis', 'ln', 'vertretung', 'lokal'];
/* Einheiten, die nur zu einer Klasse gehören: Ausfall, nachgeholter Rest, oder beim Angleichen behaltene gehaltene Stunde */
export const nurHier = x => x.ist === 'weg' || !!x.nach || !!x.lokal;
const ohne = (o, keys) => { const r = {}; for (const [kk, v] of Object.entries(o)) if (!keys.includes(kk)) r[kk] = v; return r; };
const nur = (o, keys) => { const r = {}; for (const kk of keys) if (o[kk] !== undefined) r[kk] = o[kk]; return r; };

/* Einheiten von dst an src angleichen: Reihenfolge und Inhalte wie src, Ist-Stand und Termine von dst bleiben.
   mapFix(key) liefert für einen neuen festen Termin aus src den passenden Termin der Zielklasse. */
export function angleichen(src, dst, mapFix = kk => kk) {
  const geteilt = src.filter(x => !nurHier(x)), ids = new Set(geteilt.map(x => x.id)), alt = new Map(dst.map(x => [x.id, x]));
  const out = geteilt.map(s => {
    const d = alt.get(s.id), x = ohne(s, LOKAL);
    if (d) { Object.assign(x, nur(d, LOKAL)); if (s.fix && !d.fix) x.fix = mapFix(s.fix); if (!s.fix) delete x.fix; }
    else if (s.fix) x.fix = mapFix(s.fix);
    return x;
  });
  /* eigene Einheiten der Zielklasse hinter ihrem bisherigen Vorgänger wieder einsetzen */
  let vor = null;
  for (const d of dst) {
    if (ids.has(d.id)) { vor = d.id; continue; }
    const behalten = nurHier(d) ? d : d.gehalten ? {...d, lokal: true} : null;
    if (!behalten) continue; /* in src gelöscht */
    const i = vor ? out.findIndex(x => x.id === vor) : -1;
    out.splice(i + 1, 0, behalten); vor = behalten.id;
  }
  return out;
}

/* ---------- 6 Ferien aus OpenHolidays ---------- */

export const OH_URL = (von, bis) => `https://openholidaysapi.org/SchoolHolidays?countryIsoCode=DE&subdivisionCode=DE-BY&languageIsoCode=DE&validFrom=${von}&validTo=${bis}`;
/* Abfragezeitraum für ein Schuljahr: Sommerferien davor bis Sommerferien danach */
export const ohZeitraum = sjId => { const y = Number(sjId.slice(0, 4)); return [y + '-07-01', (y + 1) + '-09-30']; };
const ohName = e => { const n = (e.name || []).find(x => /^de$/i.test(x.language)) || (e.name || [])[0] || {}; return String(n.text || e.name || 'Ferien'); };
const BAYERN = [[/herbst|allerheiligen/i, 'Allerheiligenferien'], [/winter|fasching|frühjahr|fruehjahr/i, 'Frühjahrsferien'], [/weihnacht/i, 'Weihnachtsferien'], [/oster/i, 'Osterferien'], [/pfingst/i, 'Pfingstferien']];
const bayName = n => (BAYERN.find(([re]) => re.test(n)) || [null, n])[1];

/* Antwort der API in die Form der amtlichen Tabelle bringen: {se, ns, ferien:[{n, von, bis}]}, null wenn unvollständig.
   Einzelne Tage, die ohnehin Feiertag oder Wochenende sind (z. B. Buß- und Bettag), fallen weg. */
export function ferienAusOH(liste, sjId) {
  const y = Number(sjId.slice(0, 4)), arr = (Array.isArray(liste) ? liste : []).filter(e => e && e.startDate && e.endDate)
    .map(e => ({n: ohName(e), von: String(e.startDate).slice(0, 10), bis: String(e.endDate).slice(0, 10)})).sort((a, b) => a.von.localeCompare(b.von));
  const sommer = arr.filter(e => /sommer/i.test(e.n));
  const vorher = sommer.find(e => e.bis.startsWith(String(y))), danach = sommer.find(e => e.von.startsWith(String(y + 1)));
  if (!vorher || !danach) return null;
  const ft = new Set([...feiertage(y), ...feiertage(y + 1)].map(([d]) => d));
  const nurFrei = e => { for (let d = e.von; d <= e.bis; d = add(d, 1)) if (wd(d) <= 5 && !ft.has(d)) return false; return true; };
  const ferien = arr.filter(e => !/sommer/i.test(e.n) && e.von > vorher.bis && e.von < danach.von && !nurFrei(e)).map(e => ({...e, n: bayName(e.n)}));
  return {se: vorher.bis, ns: danach.von, ferien};
}

/* Schuljahresdaten (start, ende, ferien) wie sjInfo sie aus der amtlichen Tabelle bildet */
export function sjAusFerien(oh) {
  let ende = add(oh.ns, -1); while (wd(ende) > 5) ende = add(ende, -1);
  return {start: add(oh.se, 1), ende, ferien: oh.ferien.map(f => ({n: f.n, von: f.von, bis: f.bis}))};
}

/* Unterschiede zwischen dem gezeigten Schuljahr und den abgerufenen Daten als lesbare Liste */
export function ferienUnterschiede(sj, neu) {
  const out = [], z = f => `${langD(f.von)} – ${langD(f.bis)}`;
  if (sj.start !== neu.start) out.push(`Erster Schultag: ${langD(sj.start)} → ${langD(neu.start)}`);
  if (sj.ende !== neu.ende) out.push(`Letzter Schultag: ${langD(sj.ende)} → ${langD(neu.ende)}`);
  const rest = sj.ferien.slice();
  for (const f of neu.ferien) {
    const i = rest.findIndex(a => a.n === f.n) >= 0 ? rest.findIndex(a => a.n === f.n) : rest.findIndex(a => a.von <= f.bis && a.bis >= f.von);
    if (i < 0) { out.push(`Neu: ${f.n} ${z(f)}`); continue; }
    const a = rest.splice(i, 1)[0];
    if (a.von !== f.von || a.bis !== f.bis) out.push(`${f.n}: ${z(a)} → ${z(f)}`);
  }
  for (const a of rest) out.push(`Entfällt: ${a.n} ${z(a)}`);
  return out;
}

/* Klassen einer Kopplungsgruppe (gleiche Kennung sync im Plan) */
export const partner = p => p?.sync ? S.plaene.filter(x => x.sync === p.sync && x.id !== p.id) : [];
