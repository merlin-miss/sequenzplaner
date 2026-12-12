import {describe, it, expect} from 'vitest';
import {startAnsicht, groesse, sicherungFaellig, anwenden, akzentFuer} from '../../src/core/einstellungen.js';

const wurzel = () => { const props = {}; return {dataset: {}, props, style: {setProperty: (k, v) => { props[k] = v; }}}; };

describe('Startansicht', () => {
  it('automatisch: Woche mit Sequenz, sonst Planung', () => {
    expect(startAnsicht({}, true)).toBe('woche');
    expect(startAnsicht({}, false)).toBe('planung');
  });
  it('feste Wahl gilt immer', () => {
    expect(startAnsicht({start: 'kalender'}, true)).toBe('kalender');
    expect(startAnsicht({start: 'woche'}, false)).toBe('woche');
  });
  it('zuletzt geöffnete Ansicht, mit Rückfall', () => {
    expect(startAnsicht({start: 'letzte', letzte: 'einrichtung'}, true)).toBe('einrichtung');
    expect(startAnsicht({start: 'letzte', letzte: 'quatsch'}, true)).toBe('woche');
    expect(startAnsicht({start: 'letzte'}, false)).toBe('planung');
  });
});

describe('Schriftgröße', () => {
  it('nur erlaubte Stufen', () => {
    expect(groesse(1.1)).toBe(1.1);
    expect(groesse('1.25')).toBe(1.25);
    expect(groesse(3)).toBe(1);
    expect(groesse(undefined)).toBe(1);
  });
});

describe('Erinnerung an die Datensicherung', () => {
  it('aus, wenn nicht eingestellt', () => {
    expect(sicherungFaellig({}, '2026-12-12')).toBe(false);
    expect(sicherungFaellig({bkErinnern: 0, bkLetzt: '2020-01-01'}, '2026-12-12')).toBe(false);
  });
  it('fällig ohne bisherige Sicherung', () => {
    expect(sicherungFaellig({bkErinnern: 7}, '2026-12-12')).toBe(true);
  });
  it('fällig erst nach Ablauf der Frist', () => {
    expect(sicherungFaellig({bkErinnern: 7, bkLetzt: '2026-12-06'}, '2026-12-12')).toBe(false);
    expect(sicherungFaellig({bkErinnern: 7, bkLetzt: '2026-12-05'}, '2026-12-12')).toBe(true);
    expect(sicherungFaellig({bkErinnern: 30, bkLetzt: '2026-11-20'}, '2026-12-12')).toBe(false);
  });
  it('höchstens einmal am Tag', () => {
    expect(sicherungFaellig({bkErinnern: 7, bkErinnert: '2026-12-12'}, '2026-12-12')).toBe(false);
  });
});

describe('Darstellung anwenden', () => {
  it('setzt Attribute und Zoom', () => {
    const r = wurzel();
    anwenden({theme: 'dark', akzent: 'petrol', ruhig: true, zoom: 1.1}, r);
    expect(r.dataset).toEqual({sp: 'dark', akzent: 'petrol', ruhig: '1'});
    expect(r.props['--zoom']).toBe('1.1');
  });
  it('räumt alte Werte weg und ignoriert Unbekanntes', () => {
    const r = wurzel(); r.dataset.sp = 'light'; r.dataset.akzent = 'violett'; r.dataset.ruhig = '1';
    anwenden({akzent: 'pink', zoom: 9}, r);
    expect(r.dataset).toEqual({});
    expect(r.props['--zoom']).toBe('1');
  });
});

describe('Akzentfarbe je Fach', () => {
  const ui = {akzent: 'violett', akzFach: {WR: 'petrol', INF: '', MA: 'pink'}};
  it('Fachfarbe, wenn gewählt', () => { expect(akzentFuer(ui, 'WR')).toBe('petrol'); });
  it('Fach ausdrücklich in Grundfarbe', () => { expect(akzentFuer({akzent: 'gruen', akzFach: {WR: 'standard'}}, 'WR')).toBe(''); });
  it('sonst Farbe der geteilten Bereiche', () => {
    expect(akzentFuer(ui, 'INF')).toBe('violett');
    expect(akzentFuer(ui, 'MA')).toBe('violett'); /* unbekannte Farbe */
    expect(akzentFuer(ui, '')).toBe('violett');
    expect(akzentFuer({}, 'WR')).toBe('');
  });
  it('anwenden mit Fach', () => {
    const r = wurzel();
    anwenden(ui, r, 'WR'); expect(r.dataset.akzent).toBe('petrol');
    anwenden(ui, r); expect(r.dataset.akzent).toBe('violett');
  });
});
