import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {sjInfo, tage} from '../../src/core/schuljahr.js';
import {themenFuer, stdVorschlag, lnStandard, lnAusAnzahl, regelAus, regelFuer, erzeugen, pufferVerteilen, zuordnen, verschieben, sperrTage, pruef} from '../../src/core/sequenz.js';
import {key} from '../../src/core/datum.js';
import {stdRegeln} from '../../src/core/fachvorlagen.js';
import {laden, klasse} from './helfer.js';

/* wie cfgFuer() in der App für eine frische Klasse */
const cfgNeu = k => { const th = themenFuer(k); return {themen: th.map(t => ({id: t.id, std: stdVorschlag(t, th), on: true})), uebung: true, ln: lnStandard(k)}; };
const neuerPlan = kid => { const k = klasse(kid), p = erzeugen(k, cfgNeu(k)); S.plaene = [...S.plaene.filter(x => x.id !== kid), p]; return {k, p}; };

beforeEach(() => laden());

describe('Lehrplanthemen und Regeln', () => {
  it('Themen passend zu Fach, Jahrgangsstufe und Kurs, nach Lernbereich', () => {
    expect(themenFuer(klasse('k9a')).map(t => t.id)).toEqual(['wr-09-wwg-1', 'wr-09-wwg-2', 'wr-09-wwg-3']);
  });
  it('Stundenvorschlag aus „ca. N Std.“ im Lernbereich', () => {
    const th = themenFuer(klasse('k9a'));
    expect(th.map(t => stdVorschlag(t, th))).toEqual([20, 24, 30]);
  });
  it('Regel und Startvorschlag für Leistungsnachweise', () => {
    const k = klasse('k9a');
    expect(regelFuer(k).id).toBe('r1');
    const ln = lnStandard(k);
    expect(ln.filter(x => x.typ === 'sa').map(x => x.hj)).toEqual([1, 2]);
    expect(ln.filter(x => x.typ === 'ex')).toHaveLength(4);
    expect(regelFuer(klasse('k10b'))).toMatchObject({sa: 0, ka: 0, ex: 0});
  });
  it('regelAus wählt die spezifischste passende Regel, sonst den Rückfall', () => {
    const regeln = [{id: 'a', fach: 'm'}, {id: 'b', fach: 'm', jgst: 9}, {id: 'c', fach: 'm', jgst: 9, kurs: 'x'}, {id: 'd', fach: 'm', jgst: 10}];
    expect(regelAus(regeln, {fach: 'm', jgst: 9, kurs: 'x'}).id).toBe('c');
    expect(regelAus(regeln, {fach: 'm', jgst: 9, kurs: 'y'}).id).toBe('b');
    expect(regelAus(regeln, {fach: 'm', jgst: 8, kurs: ''}).id).toBe('a');
    expect(regelAus(regeln, {fach: 'q', jgst: 9, kurs: ''})).toEqual({sa: 0, ka: 0, ex: 0, abstand: 2, saDauer: 45});
    expect(regelAus([], {fach: 'm', jgst: 9, kurs: ''})).toEqual({sa: 0, ka: 0, ex: 0, abstand: 2, saDauer: 45});
  });
  it('lnAusAnzahl verteilt die Anzahlen auf die Halbjahre der Klasse', () => {
    const ganz = lnAusAnzahl({zeitraum: 'ganz'}, {sa: 3, ka: 1, ex: 0});
    expect(ganz.filter(x => x.typ === 'sa').map(x => x.hj)).toEqual([1, 1, 2]);
    expect(ganz.filter(x => x.typ === 'ka').map(x => x.hj)).toEqual([1, 2]);
    expect(ganz.filter(x => x.typ === 'ex')).toHaveLength(0);
    expect(ganz.every(x => x.wunsch === '' && x.id)).toBe(true);
    const h1 = lnAusAnzahl({zeitraum: 'hj1'}, {sa: 3, ka: 1, ex: 2});
    expect(h1.every(x => x.hj === 1)).toBe(true);
    expect(h1.filter(x => x.typ === 'sa')).toHaveLength(3);
    expect(h1).toHaveLength(6);
    expect(lnAusAnzahl({zeitraum: 'hj2'}, {sa: 1, ka: 0, ex: 0}).map(x => x.hj)).toEqual([2]);
  });
  it('Vorbelegung im Assistenten: ohne gespeicherte Regel der erste passende Vorschlag aus stdRegeln', () => {
    const fach = {k: 'D', n: 'Deutsch'}, kl = {fach: 'D', jgst: 9, kurs: ''};
    const vorschlaege = stdRegeln([fach], []), erster = vorschlaege.find(r => r.fach === 'D' && (!r.jgst || r.jgst === 9) && (!r.kurs || r.kurs === kl.kurs));
    const v = regelAus(vorschlaege, kl);
    expect({sa: v.sa, ka: v.ka, ex: v.ex}).toEqual({sa: erster.sa, ka: erster.ka, ex: erster.ex});
    expect({sa: v.sa, ka: v.ka, ex: v.ex}).toEqual({sa: 3, ka: 0, ex: 2});
    /* eine gespeicherte Regel geht vor; stdRegeln schlägt dann nichts mehr vor */
    const eigene = [{fach: 'D', jgst: '', kurs: '', sa: 4, ka: 1, ex: 1}];
    expect(stdRegeln([fach], eigene)).toEqual([]);
    expect(regelAus([...eigene, ...stdRegeln([fach], eigene)], kl)).toMatchObject({sa: 4, ka: 1, ex: 1});
  });
  it('Geänderte Anzahlen erzeugen nur Leistungsnachweise im Zeitraum der Klasse (hjsVon)', () => {
    const k = {...klasse('k9a'), zeitraum: 'hj1'}, sj = sjInfo(k.sj);
    const ln = lnAusAnzahl(k, {sa: 2, ka: 1, ex: 1});
    expect(ln).toHaveLength(4);
    expect(ln.every(x => x.hj === 1)).toBe(true);
    const cfg = {...cfgNeu(k), ln, lnAuto: false}, p = erzeugen(k, cfg);
    const lns = zuordnen(k, p).rows.filter(r => ['sa', 'ka', 'ex'].includes(r.it.typ));
    expect(lns.length).toBeGreaterThan(0);
    expect(lns.every(r => r.d <= sj.hj)).toBe(true);
  });
  it('lnStandard liefert dasselbe wie lnAusAnzahl mit der Regel der Klasse', () => {
    const k = klasse('k9a'), r = regelFuer(k);
    const norm = l => l.map(({typ, hj, wunsch}) => ({typ, hj, wunsch}));
    expect(norm(lnStandard(k))).toEqual(norm(lnAusAnzahl(k, r)));
  });
});

describe('Sequenz erzeugen', () => {
  it('jede verfügbare Einheit bekommt einen Eintrag', () => {
    const {k, p} = neuerPlan('k9a'), {rows, rest} = zuordnen(k, p);
    expect(rows).toHaveLength(72);
    expect(rows.every(r => r.it)).toBe(true);
    expect(rest).toHaveLength(0);
  });
  it('je Halbjahr eine Schulaufgabe, davor eine Wiederholungsstunde', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p), hj = sjInfo('2026-27').hj;
    const sa = rows.map((r, i) => [r, i]).filter(([r]) => r.it.typ === 'sa');
    expect(sa).toHaveLength(2);
    expect(sa[0][0].d <= hj && sa[1][0].d > hj).toBe(true);
    for (const [r, i] of sa) {
      expect(r.it.fix).toBe(key(r));
      expect(rows[i - 1].it.typ).toBe('uebung');
      expect(rows[i - 1].it.titel).toMatch(/Wiederholung und Übung zur \d\. Schulaufgabe/);
    }
    expect(sa.map(([r]) => r.it.titel)).toEqual(['1. Schulaufgabe (45 min) und Weiterarbeit', '2. Schulaufgabe (45 min) und Weiterarbeit']);
  });
  it('Stegreifaufgaben als Markierung in Stoffstunden', () => {
    const {k, p} = neuerPlan('k9a'), ex = zuordnen(k, p).rows.filter(r => r.it.ex);
    expect(ex).toHaveLength(4);
    expect(ex.every(r => r.it.typ === 'stoff')).toBe(true);
  });
  it('keine Leistungsnachweise in der Schonfrist nach Ferien', () => {
    const {k, p} = neuerPlan('k9a'), sj = sjInfo('2026-27'), sper = sperrTage(sj, tage(sj), k);
    expect(sper.has('2026-09-15')).toBe(true);
    const ln = zuordnen(k, p).rows.filter(r => r.it.typ === 'sa' || r.it.typ === 'ka' || r.it.ex);
    expect(ln.some(r => sper.has(r.d))).toBe(false);
  });
  it('Wunschtermin wird gehalten', () => {
    const k = klasse('k9a'), cfg = cfgNeu(k);
    cfg.ln = [{id: 'w1', typ: 'sa', hj: 1, wunsch: '2026-12-01'}];
    const p = erzeugen(k, cfg), sa = zuordnen(k, p).rows.find(r => r.it.typ === 'sa');
    expect(sa.d).toBe('2026-12-01');
    expect(p.warn.some(w => /Wunschtermin/.test(w))).toBe(false);
  });
  it('alle Themen kommen in Lehrplanreihenfolge vor', () => {
    const {p} = neuerPlan('k9a'), reihe = [...new Set(p.items.filter(x => x.typ === 'stoff').map(x => x.themaId))];
    expect(reihe).toEqual(['wr-09-wwg-1', 'wr-09-wwg-2', 'wr-09-wwg-3']);
  });
  it('Prüfungsstoff der 1. Schulaufgabe umfasst den Stoff davor', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p), i = rows.findIndex(r => r.it.typ === 'sa');
    const stoff = pruef(rows, i);
    expect(stoff.von).toBe(0);
    expect(stoff.map(x => x.id)).toContain('wr-09-wwg-1');
  });
  it('Puffer sind über das Jahr verteilt, nicht gebündelt', () => {
    const {k, p} = neuerPlan('k9a');
    const folge = zuordnen(k, p).rows.map(r => r.it.typ === 'puffer' ? 'p' : 'x').join('');
    expect(folge).not.toMatch(/ppp/);
    expect(p.items.some(x => /Puffer vor der \d\. Schulaufgabe/.test(x.titel))).toBe(true);
  });
  it('Puffer bevorzugen Themengrenzen und Leistungsnachweise', () => {
    const it = (th, n) => Array.from({length: n}, (_, i) => ({id: th + i, typ: 'stoff', themaId: th, titel: th}));
    const q = pufferVerteilen([...it('a', 6), ...it('b', 6)], 1);
    expect(q.findIndex(x => x.typ === 'puffer')).toBe(6);
    const q2 = pufferVerteilen([...it('a', 12)], 1, {ferien: [], ln: [{slot: 8, titel: 'Puffer vor der 1. Kurzarbeit'}]});
    expect(q2[8].titel).toBe('Puffer vor der 1. Kurzarbeit');
    const q3 = pufferVerteilen([...it('a', 10), ...it('b', 2)], 6);
    expect(q3.map(x => x.typ[0]).join('')).not.toMatch(/pp/);
  });
  it('Gesamtbild bleibt stabil (Typfolge)', () => {
    const {k, p} = neuerPlan('k9a');
    const folge = zuordnen(k, p).rows.map(r => r.it.ex ? 'ex' : r.it.typ[0]).join('');
    expect(folge).toMatchSnapshot();
  });
});

describe('Verschieben', () => {
  it('Stoffstunde nach vorne ziehen', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p);
    const von = rows.findIndex((r, i) => i > 5 && r.it.typ === 'stoff'), it = rows[von].it;
    const items = verschieben(k, p, it.id, key(rows[2]));
    const neu = zuordnen(k, {...p, items}).rows;
    expect(neu[2].it.id).toBe(it.id);
    expect(neu[3].it.id).toBe(rows[2].it.id); /* der Rest rückt nach hinten */
  });
  it('Schulaufgabe nimmt ihre Wiederholungsstunde mit', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p);
    const i = rows.findIndex(r => r.it.typ === 'sa'), sa = rows[i].it, ue = rows[i - 1].it;
    const ziel = i + 4;
    const items = verschieben(k, p, sa.id, key(rows[ziel]));
    const neu = zuordnen(k, {...p, items}).rows;
    expect(neu[ziel].it.id).toBe(sa.id);
    expect(neu[ziel - 1].it.id).toBe(ue.id);
  });
  it('gleiche Position ändert nichts', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p);
    expect(verschieben(k, p, rows[3].it.id, key(rows[3]))).toBeNull();
  });
});
