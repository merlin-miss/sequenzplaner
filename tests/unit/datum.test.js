import {describe, it, expect} from 'vitest';
import {kw, add, wd} from '../../src/core/datum.js';
import {sjNachDatum} from '../../src/core/schuljahr.js';

describe('ISO-Kalenderwoche', () => {
  it('Grenzfälle über den Jahreswechsel', () => {
    expect(kw('2026-12-28')).toBe(53); /* Montag, 2026 hat 53 Wochen */
    expect(kw('2027-01-01')).toBe(53); /* Freitag gehört noch zu 2026/KW 53 */
    expect(kw('2027-01-04')).toBe(1);
    expect(kw('2028-01-03')).toBe(1); /* Montag, KW 1 von 2028 */
    expect(kw('2026-12-14')).toBe(51);
  });
  it('bleibt über viele Jahre stabil (jeder Montag ist Anfang einer Woche)', () => {
    let d = '2020-01-06', vorher = kw(d);
    for (let i = 0; i < 365 * 8; i++) {
      d = add(d, 7);
      const n = kw(d);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(53);
      expect(wd(d)).toBe(1);
      vorher = n;
    }
    expect(vorher).toBeGreaterThanOrEqual(1);
  });
});

describe('Schuljahr zu einem Datum', () => {
  it('Wochen ab August gehören zum neuen Schuljahr, Januar noch zum alten', () => {
    expect(sjNachDatum('2027-01-04')).toBe('2026-27');
    expect(sjNachDatum('2027-08-30')).toBe('2027-28');
    expect(sjNachDatum('2028-01-03')).toBe('2027-28');
  });
});
