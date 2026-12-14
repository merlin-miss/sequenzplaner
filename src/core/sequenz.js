/* Sequenz: Themen und Leistungsnachweise auf die Einheiten verteilen, Plan zuordnen, verschieben */

import {add, langD, heute, tageZw, key, sumL, kurzT, newId} from './datum.js';
import {S, allg, thema, LNT} from './zustand.js';
import {CACHE, gleich, sjInfo, tage} from './schuljahr.js';
import {stunden, termineSj, betrifft} from './stunden.js';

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
  const a = allg(), sper = new Set(), ds = Object.keys(T).sort(); let n = 0;
  for (const d of ds) { const t = T[d].t; if (t === 'fe' || t === 'vor') n = 0; else if (t === 'sch') { n++; if (n <= a.schonfrist) sper.add(d); } }
  for (const g of [sj.hj, sj.ende]) { let c = 0; for (const d of ds.filter(x => x <= g).reverse()) { if (c >= a.zeugnisPuffer) break; if (T[d].t === 'sch') { sper.add(d); c++; } } }
  for (const t of termineSj(sj.id)) if (t.art === 'sperre' && betrifft(t, k)) for (let d = t.von; d <= (t.bis || t.von); d = add(d, 1)) sper.add(d);
  return sper;
}
/* Inhalte eines Themas auf seine Stunden verteilen */
export function stoffItems(t, n) {
  const inh = (t.inhalte || []).filter(x => !/^fachbegriffe/i.test(x)), fb = (t.inhalte || []).filter(x => /^fachbegriffe/i.test(x));
  const out = [], m = inh.length;
  for (let j = 0; j < n; j++) {
    const head = x => String(x).split(':')[0].trim();
    let part, titel;
    if (!m) { part = []; titel = j ? 'Fortsetzung: ' + t.titel : t.titel; }
    else if (m >= n) { part = inh.slice(Math.floor(j * m / n), Math.floor((j + 1) * m / n)); titel = part.map(head).join(', '); }
    else { const ci = Math.floor(j * m / n), first = j === 0 || Math.floor((j - 1) * m / n) !== ci; part = first ? [inh[ci]] : []; titel = first ? head(inh[ci]) : 'Vertiefung und Übung: ' + head(inh[ci]); }
    if (j === 0 && n > 1) titel = 'Einstieg: ' + titel;
    out.push({id: newId('i'), typ: 'stoff', themaId: t.id, titel: kurzT(titel, 90), inhalte: j === n - 1 ? [...part, ...fb] : part, notiz: ''});
  }
  return out;
}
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
  const sj = sjInfo(k.sj), T = tage(sj), alle = stunden(k, sj, T), L = alle.filter(s => !s.grund);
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
  for (let j = von; j < i; j++) { const x = rows[j].it; if (!x || x.typ !== 'stoff') continue; const th = thema(x.themaId); const e = g.get(x.themaId) || {id: x.themaId, titel: th ? th.titel : x.titel, inhalte: []}; for (const c of (x.inhalte || []).filter(c => !/^fachbegriffe/i.test(c))) if (!e.inhalte.includes(c)) e.inhalte.push(c); if (!(x.inhalte || []).length && !e.inhalte.includes(x.titel)) e.inhalte.push(x.titel); g.set(x.themaId, e); }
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
