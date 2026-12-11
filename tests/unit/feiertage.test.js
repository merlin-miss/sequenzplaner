import {describe, it, expect} from 'vitest';
import {ostern, feiertage} from '../../src/core/feiertage.js';

describe('Ostern', () => {
  it.each([[2026, '2026-04-05'], [2027, '2027-03-28'], [2028, '2028-04-16'], [2029, '2029-04-01'], [2030, '2030-04-21']])('%i', (y, d) => {
    expect(ostern(y)).toBe(d);
  });
});

describe('Feiertage Bayern', () => {
  const f = Object.fromEntries(feiertage(2027).map(([d, n]) => [n, d]));
  it('bewegliche Feiertage 2027', () => {
    expect(f['Karfreitag']).toBe('2027-03-26');
    expect(f['Ostermontag']).toBe('2027-03-29');
    expect(f['Christi Himmelfahrt']).toBe('2027-05-06');
    expect(f['Pfingstmontag']).toBe('2027-05-17');
    expect(f['Fronleichnam']).toBe('2027-05-27');
  });
  it('Buß- und Bettag ist der Mittwoch vor dem 23. November', () => {
    expect(feiertage(2026).find(([, n]) => n.startsWith('Buß'))[0]).toBe('2026-11-18');
    expect(f['Buß- und Bettag (schulfrei)']).toBe('2027-11-17');
  });
  it('14 Tage je Jahr', () => expect(feiertage(2028)).toHaveLength(14));
});
