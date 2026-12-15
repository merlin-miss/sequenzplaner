/* Regeln der Planungsansicht: Drag & Drop nur für zukünftige Stunden, automatisches Einklappen vergangener Monate, nächste Stunde, Kennzahlen */
import {describe, it, expect} from 'vitest';
import {kennzahlen, monatOffen, naechsteStunde, segmentArt, themaFuerSegmente, verschiebbar} from '../../src/core/planung-ansicht.js';

const HEUTE = '2026-12-15';
const zeile = (d, it = {typ: 'stoff', titel: 'x'}, extra = {}) => ({d, std: 1, len: 1, it, ...extra});

describe('Drag & Drop: nur zukünftige Stunden', () => {
  it('Stunde ab heute ist verschiebbar, heute eingeschlossen', () => {
    expect(verschiebbar(zeile('2026-12-16'), HEUTE)).toBe(true);
    expect(verschiebbar(zeile(HEUTE), HEUTE)).toBe(true);
  });
  it('vergangene Stunden sind nicht verschiebbar', () => {
    expect(verschiebbar(zeile('2026-12-14'), HEUTE)).toBe(false);
    expect(verschiebbar(zeile('2026-09-16'), HEUTE)).toBe(false);
  });
  it('gehaltene Stunden und unverplante Zeilen oder Ausfälle sind nicht verschiebbar', () => {
    expect(verschiebbar(zeile('2026-12-16', {typ: 'stoff', gehalten: '2026-12-16|01'}), HEUTE)).toBe(false);
    expect(verschiebbar(zeile('2026-12-16', null), HEUTE)).toBe(false);
    expect(verschiebbar({d: '2026-12-18', grund: 'Buß- und Bettag', it: null}, HEUTE)).toBe(false);
  });
});

describe('Monate automatisch einklappen', () => {
  it('im Dezember 2026: September, Oktober und November sind zu, Dezember und später offen', () => {
    expect(monatOffen('2026-09', HEUTE)).toBe(false);
    expect(monatOffen('2026-10', HEUTE)).toBe(false);
    expect(monatOffen('2026-11', HEUTE)).toBe(false);
    expect(monatOffen('2026-12', HEUTE)).toBe(true);
    expect(monatOffen('2027-01', HEUTE)).toBe(true);
    expect(monatOffen('2027-05', HEUTE)).toBe(true);
  });
  it('ein Klick des Nutzers gewinnt über den Vorgabe-Zustand', () => {
    const zustand = new Map([['2026-09', true], ['2027-05', false]]);
    expect(monatOffen('2026-09', HEUTE, zustand)).toBe(true);
    expect(monatOffen('2027-05', HEUTE, zustand)).toBe(false);
    expect(monatOffen('2026-10', HEUTE, zustand)).toBe(false);
  });
});

describe('nächste Stunde', () => {
  it('ist die erste offene Unterrichtsstunde ab heute', () => {
    const zeilen = [
      zeile('2026-12-09', {typ: 'stoff'}),
      zeile('2026-12-15', {typ: 'uebung', titel: 'heute'}),
      zeile('2026-12-16', {typ: 'stoff'}),
    ];
    expect(naechsteStunde(zeilen, HEUTE).it.titel).toBe('heute');
  });
  it('überspringt gehaltene Stunden, Ausfälle und freie Zeilen', () => {
    const zeilen = [
      zeile('2026-12-16', {typ: 'stoff', gehalten: 'x'}),
      zeile('2026-12-17', {typ: 'stoff', ist: 'weg'}),
      zeile('2026-12-18', null),
      zeile('2026-12-21', {typ: 'sa', titel: 'LN'}),
    ];
    expect(naechsteStunde(zeilen, HEUTE).it.titel).toBe('LN');
    expect(naechsteStunde([zeile('2026-12-01')], HEUTE)).toBeNull();
  });
});

describe('Segmente im Jahresverlauf', () => {
  it('ordnet jede Einheit einer Farbart zu', () => {
    expect(segmentArt(null)).toBe('frei');
    expect(segmentArt({typ: 'stoff'})).toBe('stoff');
    expect(segmentArt({typ: 'sa'})).toBe('sa');
    expect(segmentArt({typ: 'ka'})).toBe('ka');
    expect(segmentArt({typ: 'uebung', ex: true})).toBe('ka');
    expect(segmentArt({typ: 'uebung'})).toBe('uebung');
    expect(segmentArt({typ: 'puffer'})).toBe('puffer');
    expect(segmentArt({typ: 'stoff', ist: 'weg'})).toBe('ausfall');
  });
});

describe('Kennzahlen', () => {
  it('zählt Stunden in Einheiten (Doppelstunden zählen 2), Puffer und Leistungsnachweise', () => {
    const zeilen = [
      zeile('2026-09-16', {typ: 'stoff'}, {len: 2}),
      zeile('2026-09-23', {typ: 'stoff'}),
      zeile('2026-10-01', {typ: 'puffer'}, {len: 2}),
      zeile('2026-10-07', {typ: 'sa'}),
      zeile('2026-10-08', {typ: 'ka'}),
      zeile('2026-10-09', {typ: 'uebung', ex: true}),
      zeile('2026-10-10', {typ: 'uebung'}),
      zeile('2026-10-11', null),
      {d: '2026-10-12', grund: 'Ferien', it: null, len: 1},
    ];
    expect(kennzahlen(zeilen)).toEqual({unterricht: 3, puffer: 2, leistungsnachweise: 3});
  });
  it('ohne Stunden: alles null', () => {
    expect(kennzahlen([])).toEqual({unterricht: 0, puffer: 0, leistungsnachweise: 0});
  });
});

describe('Jahresverlauf: Thema je Einheit', () => {
  const z = it => ({it, d: '2026-12-01', hj: 1, len: 1});
  it('Übung nimmt das Thema des Unterrichtsblocks davor', () => {
    const t = themaFuerSegmente([z({typ: 'stoff', themaId: 'oom'}), z({typ: 'uebung', titel: ''})]);
    expect(t).toEqual(['oom', 'oom']);
  });
  it('Übung nach einem anderen Block nimmt den neueren Block, nicht den älteren', () => {
    const t = themaFuerSegmente([z({typ: 'stoff', themaId: 'oom'}), z({typ: 'stoff', themaId: 'db'}), z({typ: 'uebung', titel: ''})]);
    expect(t[2]).toBe('db');
  });
  it('ohne Block davor gilt das eigene Thema der Übung, sonst null (neutral)', () => {
    expect(themaFuerSegmente([z({typ: 'uebung', themaId: 'db'})])).toEqual(['db']);
    expect(themaFuerSegmente([z({typ: 'uebung', titel: ''})])).toEqual([null]);
  });
  it('Unterricht behält sein Thema; Schulaufgabe und Puffer haben keins', () => {
    const t = themaFuerSegmente([z({typ: 'stoff', themaId: 'db'}), z({typ: 'sa'}), z({typ: 'puffer'})]);
    expect(t).toEqual(['db', null, null]);
  });
});
