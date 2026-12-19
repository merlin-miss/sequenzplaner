/* Sequenz: Themen und Leistungsnachweise auf die Einheiten verteilen, Plan zuordnen, verschieben */

import {add, langD, heute, tageZw, key, sumL, kurzT, newId} from './datum.js';
import {S, allg, thema, LNT} from './zustand.js';
import {CACHE, gleich, sjInfo, tage} from './schuljahr.js';
import {stunden, stundenPlan, termineSj, betrifft} from './stunden.js';

export function zuordnen(k, p) {
  const sj = sjInfo(k.sj), dep = [k, sj, S.termine, S.einstellungen], c = CACHE.z.get(p);
  if (c && gleich(c.dep, dep)) return c.res;
  const res = zuordnen_(k, p); CACHE.z.set(p, {dep, res}); return res;
}
export const lbNr = t => Number((String(t.lernbereich).match(/Lernbereich\s*(\d+)/i) || [])[1]) || 99;
export const lbStd = t => Number((String(t.lernbereich).match(/ca\.?\s*(\d+)\s*Std/i) || [])[1]) || 0;
export const THC = new WeakMap();
export function themenFuer(k) { const c = THC.get(k); if (c && c.ref === S.themen) return c.res; const res = themenFuer_(k); THC.set(k, {ref: S.themen, res}); return res; }
export function themenFuer_(k) {
  const alle = S.themen.filter(t => t.fach === k.fach && Number(t.jgst) === Number(k.jgst));
  const genau = alle.filter(t => t.kurs === k.kurs);
  return (genau.length ? genau : alle.filter(t => t.kurs !== 'Testdaten')).sort((a, b) => lbNr(a) - lbNr(b) || String(a.id).localeCompare(b.id));
}
export function stdVorschlag(t, liste) {
  if (Number(t.std) > 0) return Number(t.std);
  const h = lbStd(t); if (!h) return 6;
  const w = x => Math.max(1, (x.inhalte || []).length), lb = liste.filter(x => x.lernbereich === t.lernbereich);
  return Math.max(1, Math.round(h * w(t) / lb.reduce((s, x) => s + w(x), 0)));
}
export const hjsVon = k => k.zeitraum === 'hj1' ? [1] : k.zeitraum === 'hj2' ? [2] : [1, 2];
/* Leistungsnachweise aus Anzahlen {sa, ka, ex}: [{id, typ: sa|ka|ex, hj, wunsch}].
   Schulaufgaben werden auf die Halbjahre der Klasse verteilt, Kurzarbeiten und Stegreifaufgaben je Halbjahr in voller Anzahl. */
export function lnAusAnzahl(k, {sa: saN, ka, ex}) {
  const hjs = hjsVon(k), out = [], sa = Number(saN) || 0;
  const saJe = hjs.length === 2 ? [Math.ceil(sa / 2), Math.floor(sa / 2)] : [sa];
  hjs.forEach((hj, i) => {
    for (let j = 0; j < saJe[i]; j++) out.push({id: newId('l'), typ: 'sa', hj, wunsch: ''});
    for (let j = 0; j < (Number(ka) || 0); j++) out.push({id: newId('l'), typ: 'ka', hj, wunsch: ''});
    for (let j = 0; j < (Number(ex) || 0); j++) out.push({id: newId('l'), typ: 'ex', hj, wunsch: ''});
  });
  return out;
}
/* Leistungsnachweise laut Regel als Startvorschlag */
export const lnStandard = k => lnAusAnzahl(k, regelFuer(k));
/* spezifischste passende Regel (Fach, optional Jahrgangsstufe und Kurs), sonst ein Rückfall ohne Leistungsnachweise */
export function regelAus(regeln, k) {
  const pass = regeln.filter(r => r.fach === k.fach && (!r.jgst || Number(r.jgst) === Number(k.jgst)) && (!r.kurs || r.kurs === k.kurs));
  return pass.sort((a, b) => (!!b.jgst + !!b.kurs) - (!!a.jgst + !!a.kurs))[0] || {sa: 0, ka: 0, ex: 0, abstand: 2, saDauer: 45};
}
export const regelFuer = k => regelAus(S.regeln, k);
/* Tage, an denen kein Leistungsnachweis liegen soll: Schonfrist nach Ferien, Puffer vor Zeugnissen, Sperrtermine */
export function sperrTage(sj, T, k) {
  const a = allg(), sper = new Set(), ds = Object.keys(T).sort();
  for (const g of [sj.hj, sj.ende]) { let c = 0; for (const d of ds.filter(x => x <= g).reverse()) { if (c >= a.zeugnisPuffer) break; if (T[d].t === 'sch') { sper.add(d); c++; } } }
  for (const t of termineSj(sj.id)) if (t.art === 'sperre' && betrifft(t, k)) for (let d = t.von; d <= (t.bis || t.von); d = add(d, 1)) sper.add(d);
  return sper;
}
/* Titel eines Lernbereichs für Stunden, die noch keine eigenen Inhalte haben: „Lernbereich 2: Titel“ (eigene Themen: nur der Titel) */
export const lbTitel = t => lbNr(t) === 99 ? String(t.titel || '') : `Lernbereich ${lbNr(t)}: ${t.titel}`;
const istFb = x => /^fachbegriffe/i.test(x);
const kopfT = x => String(x).split(':')[0].trim();
/* Stundenthema aus den zugeordneten Inhalten (ohne Fachbegriffe) */
export const stundenTitel = inhalte => kurzT((inhalte || []).filter(x => !istFb(x)).map(kopfT).join(', '), 90);
/* Inhalte eines Themas gleichmäßig auf n Stunden verteilen: [{inhalte}]. Gibt es weniger Inhalte als Stunden, kehren sie in den Folgestunden wieder. */
export function inhalteGleichmaessig(t, n) {
  const inh = (t.inhalte || []).filter(x => !istFb(x)), m = inh.length;
  return Array.from({length: n}, (_, j) => ({inhalte: !m ? [] : m >= n ? inh.slice(Math.floor(j * m / n), Math.floor((j + 1) * m / n)) : [inh[Math.floor(j * m / n)]]}));
}
/* Unterrichtsstunden eines Themas, noch nicht verteilt: jede trägt nur den Lernbereich als Thema, die Inhalte ordnet die Lehrkraft danach zu.
   Themen ohne Lehrplaninhalte (eigene Themen) haben nichts zu verteilen und bekommen Titel „Einstieg: …“ und „Fortsetzung: …“. */
export function stoffItems(t, n) {
  const hat = (t.inhalte || []).some(x => !istFb(x));
  return Array.from({length: n}, (_, j) => hat
    ? {id: newId('i'), typ: 'stoff', themaId: t.id, titel: kurzT(lbTitel(t), 90), inhalte: [], notiz: '', verteilt: false}
    : {id: newId('i'), typ: 'stoff', themaId: t.id, titel: kurzT((j === 0 && n > 1 ? 'Einstieg: ' : '') + (j ? 'Fortsetzung: ' : '') + t.titel, 90), inhalte: [], notiz: ''});
}
/* Zuordnung aus dem Dialog „Stunden verteilen“ auf die Stunden eines Themas anwenden.
   zuord: [{id, inhalte, titel?, eigen?}] je Unterrichtsstunde des Themas. Ohne Inhalte und ohne eigenen Titel bleibt eine Stunde „nicht verteilt“.
   Fachbegriffe des Themas stehen wie bisher an der letzten Stunde. Gibt neue Items zurück. */
export function verteilenAnwenden(items, t, zuord) {
  const fb = (t.inhalte || []).filter(istFb), letzte = zuord.length ? zuord[zuord.length - 1].id : null, nach = new Map(zuord.map(z => [z.id, z]));
  return items.map(x => {
    const z = nach.get(x.id); if (!z) return x;
    const inh = (z.inhalte || []).filter(c => !istFb(c)), hat = inh.length > 0 || !!z.eigen, neu = {...x, inhalte: [...inh, ...(x.id === letzte ? fb : [])]};
    neu.titel = z.eigen && String(z.titel || '').trim() ? kurzT(String(z.titel).trim(), 90) : inh.length ? stundenTitel(inh) : kurzT(lbTitel(t), 90);
    if (hat) delete neu.verteilt; else neu.verteilt = false;
    return neu;
  });
}
/* Hat das Thema Stunden, die noch auf ihre Inhalte warten? */
/* Themen, deren Unterrichtsstunden alle noch nicht verteilt sind (Reihenfolge wie im Plan). Ohne Feld `verteilt` gilt eine Stunde als verteilt. */
export const offeneThemen = items => [...new Set(items.filter(x => x.typ === 'stoff' && x.themaId).map(x => x.themaId))]
  .filter(tid => items.filter(x => x.typ === 'stoff' && x.themaId === tid).every(x => x.verteilt === false));
export const unverteilt = (items, themaId) => items.some(x => x.typ === 'stoff' && x.themaId === themaId && x.verteilt === false);
/* Feste Ankerpunkte für Puffer, gezählt in freien Einheiten (ohne Leistungsnachweise):
   letzte Einheit vor Ferien und Halbjahr, letzte freie Einheit vor jeder Schulaufgabe bzw. Kurzarbeit */
export function pufferAnker(sj, L, fixed) {
  const freiIdx = L.map((_, i) => i).filter(i => !fixed.has(i)), vor = i => freiIdx.filter(j => j < i).length - 1;
  const grenzen = [...sj.ferien.map(f => [f.von, 'Puffer vor den ' + f.n]), [add(sj.hj, 1), 'Puffer vor dem Halbjahr']].filter(([d]) => d > sj.start && d <= sj.ende).sort((a, b) => a[0].localeCompare(b[0]));
  const ferien = [], ln = [];
  for (const [d, t] of grenzen) { const c = freiIdx.filter(i => L[i].d < d).length - 1; if (c >= 0 && !ferien.some(x => x.slot === c)) ferien.push({slot: c, titel: t}); }
  let saNr = 0, kaNr = 0;
  for (const i of [...fixed.keys()].sort((a, b) => a - b)) { const f = fixed.get(i);
    if (f.typ === 'sa') ln.push({slot: vor(i), titel: `Puffer vor der ${++saNr}. Schulaufgabe`});
    else if (f.typ === 'ka') ln.push({slot: vor(i), titel: `Puffer vor der ${++kaNr}. Kurzarbeit`}); }
  return {ferien, ln: ln.filter(x => x.slot >= 0)};
}
/* Puffer über das Jahr streuen statt sie zu bündeln: zuerst je einer vor Ferien und Halbjahr,
   die übrigen jeweils dort, wo sie am weitesten von anderen Puffern entfernt sind. Bevorzugt werden
   Stellen vor Leistungsnachweisen und an Themengrenzen; zwei Puffer direkt hintereinander nur, wenn es nicht anders geht. */
export function pufferVerteilen(inhalt, puffer, anker = {ferien: [], ln: []}) {
  const M = inhalt.length + puffer, P = new Map();
  const pItem = t => ({id: newId('i'), typ: 'puffer', titel: t, inhalte: [], notiz: ''});
  for (const a of anker.ferien) { if (P.size >= puffer) break; if (a.slot < M) P.set(a.slot, a.titel); }
  const lnSlot = new Map(anker.ln.filter(a => a.slot < M).map(a => [a.slot, a.titel]));
  const abst = Math.max(2, M / (puffer + 1));
  while (P.size < puffer) {
    /* Themengrenzen im aktuellen Stand: die Einheit, auf der gerade das erste Stück eines neuen Themas liegt */
    const grenze = new Set(); let ci = 0, vorher = null;
    for (let s = 0; s < M && ci <= inhalt.length; s++) { if (P.has(s)) continue; const it = inhalt[ci++]; if (vorher && (!it || it.themaId !== vorher.themaId)) grenze.add(s); vorher = it; if (!it) break; }
    const belegt = [...P.keys()];
    let best = -1, bestW = -Infinity;
    for (let s = 1; s < M; s++) {
      if (P.has(s)) continue;
      const d = Math.min(s, M - s, ...belegt.map(b => Math.abs(b - s)));
      const w = Math.min(d, abst) + (d > 1 ? 0 : -abst * 2) + (lnSlot.has(s) ? 0.6 * abst : grenze.has(s) ? 0.4 * abst : 0) + d / (100 * M);
      if (w > bestW) { bestW = w; best = s; }
    }
    if (best < 0) best = [...Array(M).keys()].find(s => !P.has(s));
    P.set(best, lnSlot.get(best) || null);
  }
  const q = []; let ci = 0;
  for (let s = 0; s < M; s++) {
    if (P.has(s)) q.push(pItem(P.get(s) || (ci >= inhalt.length ? 'Puffer / Wiederholung am Schuljahresende' : 'Puffer / Vertiefung')));
    else q.push(inhalt[ci++]);
  }
  return q;
}
export function erzeugen(k, cfg) {
  const sj = sjInfo(k.sj), T = tage(sj), r = regelFuer(k), sper = sperrTage(sj, T, k), warn = [];
  const L = stunden(k, sj, T).filter(s => !s.grund), N = L.length, fixed = new Map(), ln = [];
  const n1 = L.filter(x => x.hj === 1).length;
  const place = (typ, target, s, e) => {
    for (const absF of [1, 0.5, 0]) for (const strict of [true, false]) for (let off = 0; off < e - s; off++) for (const i of [target - off, target + off]) {
      if (i < s || i >= e || fixed.has(i) || sper.has(L[i].d)) continue;
      if (typ === 'sa' && (i < s + 2 || fixed.has(i - 1) || (strict && (L[i - 1].d === L[i].d || tageZw(L[i - 1].d, L[i].d) > 7)))) continue;
      if (ln.some(x => L[x].d === L[i].d || Math.abs(tageZw(L[x].d, L[i].d)) < (r.abstand || 0) * 7 * absF)) continue;
      if (absF < 1) warn.push(`Der Mindestabstand von ${r.abstand} Wochen ließ sich nicht überall einhalten.`);
      return i;
    }
    return -1;
  };
  /* Leistungsnachweise aus der Planung der Klasse: Wunschtermin oder gleichmäßig verteilt */
  const rng = {1: [0, n1], 2: [n1, N]}, lnPlan = (cfg.ln || lnStandard(k)).filter(x => rng[x.hj] && rng[x.hj][1] > rng[x.hj][0]);
  const ziel = (x, j, n, f, [s, e]) => { if (x.wunsch) { const i = L.findIndex((u, ii) => ii >= s && ii < e && u.d >= x.wunsch); return i < 0 ? e - 1 : i; } return s + Math.round((e - s) * (j + f) / n) - (f > 0.5 ? 1 : 0); };
  const zielListe = (typ, hj, f) => { const arr = lnPlan.filter(x => x.typ === typ && x.hj === hj), ohne = arr.filter(x => !x.wunsch); return arr.map(x => [x, ziel(x, ohne.indexOf(x), ohne.length, f, rng[hj])]).sort((a, b) => a[1] - b[1]); };
  for (const typ of ['sa', 'ka']) for (const hj of [1, 2]) for (const [x, t] of zielListe(typ, hj, typ === 'sa' ? 0.8 : 0.45)) {
    const i = place(typ, t, ...rng[hj]);
    if (i < 0) { warn.push(`Eine ${LNT[typ]} im ${hj}. Halbjahr fand keinen erlaubten Termin.`); continue; }
    if (x.wunsch && Math.abs(tageZw(L[i].d, x.wunsch)) > 7) warn.push(`Der Wunschtermin ${langD(x.wunsch)} (${LNT[typ]}) ließ sich nicht halten, sie liegt jetzt am ${langD(L[i].d)}.`);
    ln.push(i); fixed.set(i, {typ, titel: ''});
    if (typ === 'sa') fixed.set(i - 1, {typ: 'uebung', titel: ''});
  }
  let saNr = 0, kaNr = 0;
  for (const i of [...fixed.keys()].sort((a, b) => a - b)) { const f = fixed.get(i);
    if (f.typ === 'sa') { f.titel = `${++saNr}. Schulaufgabe (${r.saDauer || 45} min)` + (L[i].len > 1 && (r.saDauer || 45) <= 60 ? ' und Weiterarbeit' : ''); fixed.get(i - 1).titel = `Wiederholung und Übung zur ${saNr}. Schulaufgabe`; }
    else if (f.typ === 'ka') f.titel = `${++kaNr}. Kurzarbeit (ca. 30 min) und Weiterarbeit`; }
  /* Themen: Lehrplanstunden in Einheiten (Einzel- oder Doppelstunden) umrechnen */
  const F = N - fixed.size, FH = sumL(L.filter((_, i) => !fixed.has(i))), avg = F ? FH / F : 1;
  const sel = cfg.themen.filter(x => x.on && thema(x.id)).map(x => ({t: thema(x.id), h: Math.max(1, Number(x.std) || 1)})).map(x => ({...x, std: Math.max(1, Math.round(x.h / avg))}));
  const HS = sel.reduce((a, x) => a + x.h, 0);
  let H = sel.reduce((a, x) => a + x.std, 0), ueb = cfg.uebung && H + sel.length <= F;
  if (cfg.uebung && !ueb) warn.push('Für eine Übungseinheit nach jedem Thema reicht die Zeit nicht.');
  if (H > F) {
    warn.push(`Der Lehrplan sieht ${HS} Stunden vor, verfügbar sind nach Leistungsnachweisen nur ${FH}. Die Themen wurden anteilig gekürzt.`);
    sel.forEach(x => { x.std = Math.max(1, Math.floor(x.std * F / H)); });
    while (sel.reduce((a, x) => a + x.std, 0) > F && sel.some(x => x.std > 1)) sel.reduce((m, x) => x.std > m.std ? x : m).std--;
    H = sel.reduce((a, x) => a + x.std, 0);
  }
  let puffer = Math.max(0, F - H - (ueb ? sel.length : 0));
  const inhalt = [];
  for (const x of sel) { inhalt.push(...stoffItems(x.t, x.std)); if (ueb) inhalt.push({id: newId('i'), typ: 'uebung', themaId: x.t.id, titel: 'Übung und Sicherung: ' + x.t.titel, inhalte: [], notiz: ''}); }
  const q = pufferVerteilen(inhalt, puffer, pufferAnker(sj, L, fixed));
  /* fixe Termine einsortieren */
  const items = []; let qi = 0;
  L.forEach((s, i) => { const f = fixed.get(i); if (f) items.push({id: newId('i'), inhalte: [], notiz: '', ...f, fix: key(s)}); else if (qi < q.length) items.push(q[qi++]); });
  items.push(...q.slice(qi));
  /* Stegreifaufgaben als Markierung in Unterrichtsstunden */
  const p = {id: k.id, klasseId: k.id, sj: k.sj, erzeugt: heute(), einheiten: allg().doppel !== false, cfg: {themen: cfg.themen, uebung: cfg.uebung, ln: lnPlan.map(x => ({...x}))}, items, warn: [...new Set(warn)]};
  const {rows} = zuordnen(k, p), lnD = rows.filter(x => x.it && (x.it.typ === 'sa' || x.it.typ === 'ka')).map(x => x.d);
  for (const hj of [1, 2]) { const [s, e] = rng[hj]; for (const [, target] of zielListe('ex', hj, 0.3)) {
    let ok = false;
    for (let off = 0; off < e - s && !ok; off++) { const hitI = [target + off, target - off].find(i => i >= s + 1 && i < e && rows[i]?.it?.typ === 'stoff' && !rows[i].it.ex && rows[i - 1]?.it?.typ === 'stoff' && (rows[i - 1].len > 1 || rows[i - 2]?.it?.typ === 'stoff') && !sper.has(rows[i].d) && !lnD.some(d => Math.abs(tageZw(d, rows[i].d)) < 7)); if (hitI !== undefined) { rows[hitI].it.ex = true; lnD.push(rows[hitI].d); ok = true; } }
    if (!ok) warn.push(`Eine Stegreifaufgabe im ${hj}. Halbjahr fand keine passende Stunde.`);
  } }
  p.warn = [...new Set(warn)];
  return p;
}
/* Plan auf die aktuellen Stunden legen: feste Termine an ihr Datum, alles andere fließt in der Reihenfolge */
/* abgehakte Stunden (gehalten) und Leistungsnachweise (fix) sind an ihren Termin gebunden, alles andere fließt */
export const pin = x => x.gehalten || x.fix;
export function zuordnen_(k, p) {
  const sj = sjInfo(k.sj), T = tage(sj), alle = stundenPlan(k, sj, T, p), L = alle.filter(s => !s.grund);
  const lset = new Set(L.map(key)), fixe = new Map(), konflikt = new Set();
  for (const it of p.items.filter(x => !x.verbraucht && pin(x))) {
    let kk = pin(it);
    if (!lset.has(kk)) { const [d, h] = kk.split('|'), u = L.find(s => s.d === d && s.std <= Number(h) && Number(h) <= s.bis); if (u) kk = key(u); }
    if (!lset.has(kk) || fixe.has(kk)) { const alt = L.find(s => key(s) >= kk && !fixe.has(key(s))); konflikt.add(it.id); if (!alt) continue; kk = key(alt); }
    fixe.set(kk, it);
  }
  const frei = p.items.filter(x => !x.verbraucht && !pin(x)); let q = 0; const rows = [];
  for (const s of L) rows.push({...s, it: fixe.get(key(s)) || frei[q++] || null});
  return {rows, rest: frei.slice(q), konflikt, aus: alle.filter(s => s.grund), sj};
}
/* Prüfungsstoff eines Leistungsnachweises */
export function pruef(rows, i) {
  const it = rows[i].it; if (!it) return null;
  let von;
  if (it.typ === 'sa') { von = 0; for (let j = i - 1; j >= 0; j--) if (rows[j].it?.typ === 'sa') { von = j + 1; break; } }
  else if (it.typ === 'ka' || it.ex) { const lim = it.typ === 'ka' ? 10 : 2; von = i; let h = 0; while (von > 0 && h < lim) { von--; h += rows[von].len || 1; } }
  else return null;
  const g = new Map();
  for (let j = von; j < i; j++) { const x = rows[j].it; if (!x || x.typ !== 'stoff') continue; const th = thema(x.themaId); const e = g.get(x.themaId) || {id: x.themaId, titel: th ? th.titel : x.titel, inhalte: []}; const inh = x.verteilt === false && th ? (th.inhalte || []) : (x.inhalte || []); for (const c of inh.filter(c => !/^fachbegriffe/i.test(c))) if (!e.inhalte.includes(c)) e.inhalte.push(c); if (!inh.length && !e.inhalte.includes(x.titel)) e.inhalte.push(x.titel); g.set(x.themaId, e); }
  const arr = [...g.values()]; arr.von = von; return arr;
}
/* dragId auf die Stunde zielKey legen. Feste Termine (Leistungsnachweise) bekommen das neue Datum, alles andere ändert seine Reihenfolge. */
export function verschieben(k, p, dragId, zielKey) {
  const {rows, rest} = zuordnen(k, p), it = p.items.find(x => x.id === dragId);
  const von = rows.findIndex(r => r.it?.id === dragId), zi = rows.findIndex(r => key(r) === zielKey);
  if (!it || zi < 0 || von === zi) return null;
  const zRow = rows[zi];
  if (it.fix) {
    const items = p.items.map(x => ({...x}));
    const me = items.find(x => x.id === dragId), other = zRow.it?.fix ? items.find(x => x.id === zRow.it.id) : null;
    const alt = von >= 0 ? key(rows[von]) : me.fix;
    /* die Wiederholungsstunde einer Schulaufgabe wandert mit */
    const ownUe = me.typ === 'sa' && von > 0 ? items.find(x => x.fix === key(rows[von - 1]) && x.typ === 'uebung') : null;
    me.fix = zielKey;
    if (ownUe && zi > 0) {
      const z2 = key(rows[zi - 1]), occ = items.find(x => x !== ownUe && x !== me && x.fix === z2);
      if (other === ownUe) { ownUe.fix = z2; if (occ) occ.fix = alt; }
      else { if (other) other.fix = alt; if (!occ) ownUe.fix = z2; }
    } else if (other) other.fix = alt;
    return items;
  }
  const flow = [...rows.map(r => r.it).filter(x => x && !x.fix), ...rest].filter(x => x.id !== dragId);
  let pos;
  if (zRow.it && !zRow.it.fix) { pos = flow.findIndex(x => x.id === zRow.it.id); if (von >= 0 && von < zi) pos++; }
  else { const nach = rows.slice(zi + (von >= 0 && von < zi ? 1 : 0)).find(r => r.it && !r.it.fix && r.it.id !== dragId); pos = nach ? flow.findIndex(x => x.id === nach.it.id) : flow.length; }
  flow.splice(pos < 0 ? flow.length : pos, 0, it);
  return [...p.items.filter(x => x.fix), ...flow];
}
/* Wer liegt nach einer Verschiebung wo? key → Item, je Zeile */
export function belegung(k, p) { const m = new Map(); for (const r of zuordnen(k, p).rows) if (r.it) m.set(key(r), r.it); return m; }
export function diffVerschieben(k, p, items, dragId) {
  const vor = belegung(k, p), nach = belegung(k, {...p, items}), posV = new Map(), posN = new Map(); let i = 0;
  for (const [kk, it] of vor) posV.set(it.id, [i++, kk]); i = 0; for (const [kk, it] of nach) posN.set(it.id, [i++, kk]);
  const dir = new Map(); let spaet = 0, frueh = 0;
  for (const [id, [n, kk]] of posN) { if (id === dragId) continue; const v = posV.get(id); if (!v || v[1] === kk) continue; const d = n > v[0] || kk > v[1] ? 'spaet' : 'frueh'; dir.set(id, d); d === 'spaet' ? spaet++ : frueh++; }
  return {vor, nach, dir, spaet, frueh, ziel: posN.get(dragId)?.[1], von: posV.get(dragId)?.[1]};
}

/* ---------- Leistungsnachweise nachträglich hinzufügen, entfernen, nummerieren ---------- */
const WH_TITEL = /^Wiederholung und Übung zur \d+\. Schulaufgabe/;
/* Wiederholungsstunde einer Schulaufgabe: die feste Übung unmittelbar davor (wie bei verschieben()) */
function wiederholungVor(rows, i) {
  const x = rows[i - 1]?.it; return i > 0 && x && x.fix && !x.gehalten && x.typ === 'uebung' && WH_TITEL.test(x.titel || '') ? x : null;
}
/* Nummern der Schulaufgaben und Kurzarbeiten (und der Wiederholungen davor) nach der Reihenfolge im Schuljahr neu vergeben.
   Nur Titel im Standardmuster werden angefasst, selbst umbenannte bleiben, wie sie sind. */
export function lnNummeriere(k, p) {
  const {rows} = zuordnen(k, p), neu = new Map(), n = {sa: 0, ka: 0};
  rows.forEach((r, i) => {
    const it = r.it; if (!it || !it.fix || (it.typ !== 'sa' && it.typ !== 'ka')) return;
    const nr = ++n[it.typ], t = String(it.titel || '').replace(it.typ === 'sa' ? /^\d+(\. Schulaufgabe)/ : /^\d+(\. Kurzarbeit)/, nr + '$1');
    if (t !== it.titel) neu.set(it.id, {titel: t});
    const w = it.typ === 'sa' ? wiederholungVor(rows, i) : null;
    if (w) { const wt = w.titel.replace(/zur \d+\. Schulaufgabe/, `zur ${nr}. Schulaufgabe`); if (wt !== w.titel) neu.set(w.id, {titel: wt}); }
  });
  return p.items.map(x => neu.has(x.id) ? {...x, ...neu.get(x.id)} : x);
}
/* Stunden, auf die ein Leistungsnachweis gelegt werden kann: freie, nicht gehaltene Stunden. Je Stunde eine Warnung (Mindestabstand,
   Sperrtermine, Zeugnis-Puffer) oder ''. ohneId: der Nachweis, der gerade verschoben wird, zählt nicht als Nachbar. */
export function lnKandidaten(k, p, ohneId = '') {
  const {rows} = zuordnen(k, p), sj = sjInfo(k.sj), sper = sperrTage(sj, tage(sj), k), abst = (regelFuer(k).abstand || 0) * 7;
  const ln = rows.filter(r => r.it && r.it.fix && (r.it.typ === 'sa' || r.it.typ === 'ka') && r.it.id !== ohneId);
  return rows.filter(r => !(r.it && pin(r.it))).map(r => {
    let warn = '';
    if (sper.has(r.d)) warn = 'Sperrtermin oder kurz vor dem Zeugnis';
    else for (const l of ln) { const df = tageZw(l.d, r.d), a = Math.abs(df); if (a < abst) { warn = `${a === 0 ? 'am selben Tag' : a + ' Tage ' + (df > 0 ? 'nach' : 'vor')} der ${String(l.it.titel).replace(/ \(.*$/, '').replace(/ und Weiterarbeit$/, '')}`; break; } }
    return {key: key(r), d: r.d, std: r.std, bis: r.bis, len: r.len, hj: r.hj, titel: r.it ? r.it.titel : '', warn};
  });
}
const lnTitelNeu = (art, r, row) => art === 'sa' ? `1. Schulaufgabe (${r.saDauer || 45} min)` + (row.len > 1 && (r.saDauer || 45) <= 60 ? ' und Weiterarbeit' : '') : '1. Kurzarbeit (ca. 30 min) und Weiterarbeit';
/* Leistungsnachweis (sa | ka) auf die Stunde zielKey legen, auf Wunsch mit Wiederholungsstunde davor. Die Stunden ab dort rücken nach hinten,
   dafür wird der nächste Puffer aufgebraucht. Gibt {items, cfgLn, verdraengt} oder null, wenn die Stunde nicht frei ist.
   verdraengt: so viele Einheiten fanden keinen Puffer und rücken über das Schuljahresende hinaus. */
export function lnEinfuegen(k, p, {art, key: ziel, wh = false}) {
  const {rows} = zuordnen(k, p), zi = rows.findIndex(r => key(r) === ziel);
  if ((art !== 'sa' && art !== 'ka') || zi < 0 || (rows[zi].it && pin(rows[zi].it))) return null;
  const r = regelFuer(k), mitWh = art === 'sa' && wh && zi > 0 && !(rows[zi - 1].it && pin(rows[zi - 1].it)), m = mitWh ? 2 : 1;
  const neu = [{id: newId('i'), typ: art, titel: lnTitelNeu(art, r, rows[zi]), inhalte: [], notiz: '', fix: ziel}];
  if (mitWh) neu.push({id: newId('i'), typ: 'uebung', titel: 'Wiederholung und Übung zur 1. Schulaufgabe', inhalte: [], notiz: '', fix: key(rows[zi - 1])});
  /* Puffer ab dieser Stelle aufbrauchen */
  const weg = new Set(); for (let q = mitWh ? zi - 1 : zi; q < rows.length && weg.size < m; q++) { const it = rows[q].it; if (it && it.typ === 'puffer' && !pin(it)) weg.add(it.id); }
  const alt = p.items.filter(x => !weg.has(x.id)).map(x => ({...x}));
  const items = lnNummeriere(k, {...p, items: [...alt, ...neu]});
  const cfgLn = [...(p.cfg?.ln || []).map(x => ({...x})), {id: newId('l'), typ: art, hj: rows[zi].hj, wunsch: rows[zi].d}];
  return {items, cfgLn, verdraengt: m - weg.size};
}
/* Schulaufgabe oder Kurzarbeit entfernen, zusammen mit ihrer Wiederholungsstunde. Alles Folgende rückt vor, am Ende entsteht ein Puffer je entfernter Einheit. */
export function lnEntfernen(k, p, id) {
  const {rows} = zuordnen(k, p), i = rows.findIndex(r => r.it?.id === id), it = rows[i]?.it;
  if (!it || !it.fix || it.gehalten || (it.typ !== 'sa' && it.typ !== 'ka')) return null;
  const w = it.typ === 'sa' ? wiederholungVor(rows, i) : null, weg = new Set([id, ...(w ? [w.id] : [])]);
  const items = p.items.filter(x => !weg.has(x.id)).map(x => ({...x}));
  for (let q = 0; q < weg.size; q++) items.push({id: newId('i'), typ: 'puffer', titel: 'Puffer / Wiederholung am Schuljahresende', inhalte: [], notiz: ''});
  const ln = (p.cfg?.ln || []).map(x => ({...x})), tr = ln.filter(x => x.typ === it.typ && x.hj === rows[i].hj);
  const gone = tr.find(x => x.wunsch === rows[i].d) || tr.find(x => !x.wunsch) || tr[0];
  return {items: lnNummeriere(k, {...p, items}), cfgLn: gone ? ln.filter(x => x !== gone) : ln};
}
/* nach dem Verschieben eines Nachweises: Wunschtermin in der Planung nachziehen und neu nummerieren */
export function lnNachVerschieben(k, p, items, id, alt) {
  const neu = {...p, items}, z = zuordnen(k, neu).rows.find(r => r.it?.id === id), it = items.find(x => x.id === id);
  if (!z || !it || (it.typ !== 'sa' && it.typ !== 'ka')) return {items, cfgLn: p.cfg?.ln};
  const ln = (p.cfg?.ln || []).map(x => ({...x})), e = ln.find(x => x.typ === it.typ && x.wunsch === alt) || ln.find(x => x.typ === it.typ && !x.wunsch && x.hj === z.hj);
  if (e) { e.wunsch = z.d; e.hj = z.hj; }
  return {items: lnNummeriere(k, neu), cfgLn: ln};
}

/* ---------- Doppelstunden teilen ---------- */
const autoTitel = x => (x.inhalte || []).length > 0 && x.titel === stundenTitel(x.inhalte);
/* Zweite Stunde einer geteilten Doppelstunde: gleiche Art und gleiches Thema wie die erste, nur für diese Klasse (lokal) */
function zweiteStunde(a) {
  const neu = {id: newId('i'), typ: a.typ, themaId: a.themaId, titel: a.titel, inhalte: [], ziele: [], notiz: '', lokal: true, teilVon: a.id, ...(a.art ? {art: a.art} : {}), ...(a.ex ? {ex: a.ex} : {})};
  if (a.typ !== 'stoff') return {a, b: neu};
  if (a.verteilt === false) return {a, b: {...neu, verteilt: false}};
  const inh = a.inhalte || [];
  if (inh.length >= 2) {
    const m = Math.ceil(inh.length / 2), auto = autoTitel(a), a2 = {...a, inhalte: inh.slice(0, m)}, b = {...neu, inhalte: inh.slice(m)};
    if (auto) { a2.titel = stundenTitel(a2.inhalte); b.titel = stundenTitel(b.inhalte); }
    return {a: a2, b};
  }
  return {a, b: {...neu, titel: 'Fortsetzung: ' + String(a.titel).replace(/^Fortsetzung: /, '')}};
}
/* Doppelstunde rows[i] in zwei Einzelstunden teilen. Die zweite Stunde bekommt eine eigene Einheit direkt hinter der ersten, damit der Rest der Planung nicht rutscht.
   Gibt {items, geteilt} zurück, oder null, wenn die Stunde keine freie Doppelstunde ist (Leistungsnachweise und abgehakte Stunden bleiben ganz). */
export function doppelTeilen(p, rows, i) {
  const r = rows[i]; if (!r || (r.len || 1) !== 2) return null;
  const a = r.it; if (a && (pin(a) || a.verbraucht)) return null;
  const geteilt = [...new Set([...(p.geteilt || []), key(r)])];
  if (!a) return {items: p.items, geteilt};
  const {a: a2, b} = zweiteStunde(a), j = p.items.findIndex(x => x.id === a.id);
  const items = p.items.map(x => x.id === a.id ? a2 : x); items.splice(j + 1, 0, b);
  return {items, geteilt};
}
/* Die beiden Einzelstunden rows[i] und rows[i+1] einer geteilten Doppelstunde wieder zusammenlegen. Die zweite Einheit entfällt, ihre Inhalte gehen an die erste.
   Gibt {items, geteilt} zurück oder {fehler}, wenn die zweite Stunde nicht ohne Verlust wegfallen kann. */
export function doppelZusammen(p, rows, i) {
  const r = rows[i], r2 = rows[i + 1]; if (!r || !r2 || r2.d !== r.d || r2.std !== r.bis + 1 || !(p.geteilt || []).includes(key(r))) return null;
  const geteilt = p.geteilt.filter(g => g !== key(r)), a = r.it, b = r2.it;
  if (!b) return {items: p.items, geteilt};
  if (pin(b)) return {fehler: 'Die zweite Stunde ist abgehakt oder hat einen festen Termin. Bitte erst verschieben.'};
  if (a && !(b.teilVon === a.id || b.typ === 'puffer' || (a.typ === b.typ && a.themaId === b.themaId))) return {fehler: 'Die zweite Stunde gehört zu einem anderen Thema. Bitte erst verschieben oder entfernen.'};
  const items = p.items.filter(x => x.id !== b.id).map(x => {
    if (!a || x.id !== a.id) return x;
    const inh = [...(x.inhalte || []), ...(b.inhalte || [])], neu = {...x, inhalte: inh, ziele: [...(x.ziele || []), ...(b.ziele || [])]};
    if (x.verteilt === false && (b.inhalte || []).length) delete neu.verteilt;
    if (autoTitel(x) && inh.length) neu.titel = stundenTitel(inh);
    return neu;
  });
  return {items, geteilt};
}
