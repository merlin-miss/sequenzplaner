import {describe, expect, it} from 'vitest';
import {FAECHER_LISTE, neuesFach, parseThemen, regelVorlage, stdRegeln} from '../../src/core/fachvorlagen.js';
import {stdVorschlag} from '../../src/core/sequenz.js';

describe('Fachvorlagen', () => {
  it('Fächerliste enthält mehr als WR und INF, Kürzel eindeutig', () => {
    expect(FAECHER_LISTE.length).toBeGreaterThan(10);
    expect(new Set(FAECHER_LISTE.map(f => f.k)).size).toBe(FAECHER_LISTE.length);
  });
  it('Kernfach bekommt Schulaufgaben, Nebenfach nicht', () => {
    expect(regelVorlage({k: 'D'})[0]).toMatchObject({fach: 'D', sa: 3});
    expect(regelVorlage({k: 'Mu'})[0]).toMatchObject({fach: 'Mu', sa: 0, ka: 1});
    expect(regelVorlage({k: 'Eigenes', n: 'Eigenes'})[0].sa).toBe(0);
  });
  it('Regelvorschläge nur für Fächer ohne Regel', () => {
    const r = stdRegeln([{k: 'D', n: 'Deutsch'}, {k: 'M', n: 'Mathematik'}], [{fach: 'D'}]);
    expect(new Set(r.map(x => x.fach))).toEqual(new Set(['M']));
    expect(stdRegeln([{k: 'D'}], [{fach: 'D'}])).toEqual([]);
  });
  it('Themenliste einlesen', () => {
    expect(parseThemen('## Zahlen\nBruchrechnen; 12\n- Prozentrechnung (8 Std.)\nGleichungen 5 Std\nGeometrie\n')).toEqual([
      {titel: 'Bruchrechnen', std: 12, lernbereich: 'Zahlen'}, {titel: 'Prozentrechnung', std: 8, lernbereich: 'Zahlen'},
      {titel: 'Gleichungen', std: 5, lernbereich: 'Zahlen'}, {titel: 'Geometrie', std: 0, lernbereich: 'Zahlen'}]);
    expect(parseThemen('  \n')).toEqual([]);
  });
  it('CSV-Zeilen', () => { expect(parseThemen('"Bruch";4\nAlgebra,10')).toEqual([{titel: 'Bruch', std: 4, lernbereich: ''}, {titel: 'Algebra', std: 10, lernbereich: ''}]); });
  it('Neues Fach: Kürzel aus dem Namen, eindeutig', () => {
    const fs = [{k: 'D', n: 'Deutsch'}, {k: 'Spa', n: 'x'}];
    expect(neuesFach('Politik und Gesellschaft', fs)).toEqual({k: 'PUG', n: 'Politik und Gesellschaft'});
    expect(neuesFach('Spanisch', fs)).toEqual({k: 'Spa2', n: 'Spanisch'});
    expect(neuesFach('  ', fs)).toBeNull();
  });
  it('Eigene Stundenangabe gewinnt', () => { expect(stdVorschlag({std: 9, lernbereich: ''}, [])).toBe(9); expect(stdVorschlag({lernbereich: ''}, [])).toBe(6); });
});
