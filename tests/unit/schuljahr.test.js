import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {sjInfo, tage, sjListe, sjId} from '../../src/core/schuljahr.js';
import {leeren} from './helfer.js';

beforeEach(leeren);

describe('Schuljahr 2026/27 (amtlich)', () => {
  it('Beginn, Ende und Halbjahr', () => {
    const sj = sjInfo('2026-27');
    expect(sj.start).toBe('2026-09-15');
    expect(sj.ende).toBe('2027-07-30'); /* letzter Werktag vor den Sommerferien */
    expect(sj.hj).toBe('2027-02-19');
    expect(sj.hjArt).toBe('amtlich');
  });
  it('Feiertage nur an Werktagen im Schuljahr', () => {
    const ft = sjInfo('2026-27').ft.map(x => x.d);
    expect(ft).toContain('2026-11-18');
    expect(ft).not.toContain('2026-11-01'); /* Sonntag */
    expect(ft.every(d => d >= '2026-09-15' && d <= '2027-07-30')).toBe(true);
  });
  it('Tagesarten', () => {
    const T = tage(sjInfo('2026-27'));
    expect(T['2026-09-14'].t).toBe('vor');
    expect(T['2026-09-15'].t).toBe('sch');
    expect(T['2026-09-19'].t).toBe('we');
    expect(T['2026-11-03']).toEqual({t: 'fe', n: 'Allerheiligenferien'});
    expect(T['2026-11-18'].t).toBe('ft');
    expect(T['2026-12-24'].t).toBe('fe');
  });
  it('Zahl der Schultage', () => {
    const T = tage(sjInfo('2026-27')), sch = Object.entries(T).filter(([, x]) => x.t === 'sch');
    expect(sch.length).toBe(185);
    expect(sch.filter(([d]) => d <= '2027-02-19').length).toBe(91);
  });
  it('kennt die amtlichen Schuljahre bis 2029/30', () => {
    expect(sjListe()).toEqual(['2025-26', '2026-27', '2027-28', '2028-29', '2029-30']);
  });
});

describe('Abweichungen', () => {
  it('abgewählter Feiertag wird Schultag', () => {
    S.schuljahre = [{id: '2026-27', aus: ['2026-11-18']}];
    const sj = sjInfo('2026-27');
    expect(sj.ft.find(x => x.d === '2026-11-18').aktiv).toBe(false);
    expect(tage(sj)['2026-11-18'].t).toBe('sch');
  });
  it('eigener Halbjahrestermin', () => {
    S.schuljahre = [{id: '2026-27', hj: '2027-02-12'}];
    expect(sjInfo('2026-27')).toMatchObject({hj: '2027-02-12', hjArt: 'eigene Angabe', geaendert: true});
  });
  it('unbekanntes Schuljahr wird geschätzt', () => {
    const sj = sjInfo('2031-32');
    expect(sj.start).toBe('2031-09-11');
    expect(sj.hjArt).toMatch(/geschätzt/);
  });
});

describe('Schuljahr hinzufügen', () => {
  it('Kennung aus dem Beginnjahr, auch über die Jahrhundertgrenze', () => {
    expect(sjId(2031)).toBe('2031-32'); expect(sjId(2008)).toBe('2008-09'); expect(sjId(2099)).toBe('2099-00');
  });
  it('ein hinzugefügtes Schuljahr ohne amtliche Tabelle erscheint in der Liste und hat vorbelegte Eckdaten', () => {
    expect(sjListe()).not.toContain('2031-32');
    S.schuljahre.push({id: '2031-32', start: '2031-09-11', ende: '2032-07-30', ferien: [], aus: []});
    expect(sjListe()).toContain('2031-32');
    const sj = sjInfo('2031-32'); expect(sj.start).toBe('2031-09-11'); expect(sj.ferien).toEqual([]);
  });
});
