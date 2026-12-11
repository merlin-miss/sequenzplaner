import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {sjInfo, tage} from '../../src/core/schuljahr.js';
import {stunden, hatDoppel} from '../../src/core/stunden.js';
import {sumL} from '../../src/core/datum.js';
import {laden, klasse} from './helfer.js';

beforeEach(() => laden());
const einheiten = k => { const sj = sjInfo(k.sj); return stunden(k, sj, tage(sj)); };

describe('Einheiten einer Klasse', () => {
  it('Doppelstunde zählt als eine Einheit', () => {
    const st = einheiten(klasse('k9a'));
    expect(st[0]).toMatchObject({d: '2026-09-15', std: 3, bis: 4, len: 2, hj: 1, grund: ''});
    expect(st[1]).toMatchObject({d: '2026-09-17', std: 1, bis: 1, len: 1});
  });
  it('ohne Doppelstunden-Einstellung jede Stunde einzeln', () => {
    S.einstellungen = [{id: 'allg', doppel: false}];
    const st = einheiten(klasse('k9a'));
    expect(st.slice(0, 2).map(s => [s.d, s.std, s.len])).toEqual([['2026-09-15', 3, 1], ['2026-09-15', 4, 1]]);
  });
  it('Stundenzahl im Schuljahr (unabhängig nachgerechnet)', () => {
    const ok = einheiten(klasse('k9a')).filter(s => !s.grund);
    expect(ok.length).toBe(72);
    expect(sumL(ok)).toBe(109);
    expect(ok.filter(s => s.hj === 1).length).toBe(35);
    expect(sumL(einheiten(klasse('k10b')).filter(s => !s.grund))).toBe(74);
  });
  it('Klassenfahrt lässt Stunden ausfallen', () => {
    const weg = einheiten(klasse('k9a')).filter(s => s.grund === 'Skilager');
    expect(weg.map(s => s.d)).toEqual(['2027-01-26', '2027-01-28']);
    expect(weg[0].tmId).toBe('t1');
  });
  it('Feiertag erscheint als Ausfall', () => {
    const f = einheiten(klasse('k10b')).find(s => s.d === '2026-11-18');
    expect(f.grund).toMatch(/Buß- und Bettag/);
  });
  it('Termin für andere Klasse betrifft diese nicht', () => {
    expect(einheiten(klasse('k10b')).some(s => s.grund === 'Skilager')).toBe(false);
  });
  it('Halbjahresklasse hat nur Stunden im 1. Halbjahr', () => {
    S.klassen = [...S.klassen, {...klasse('k10b'), id: 'k10h', zeitraum: 'hj1'}];
    const st = einheiten(klasse('k10h'));
    expect(st.length).toBeGreaterThan(0);
    expect(st.every(s => s.hj === 1 && s.d <= '2027-02-19')).toBe(true);
  });
  it('erkennt Doppelstunden im Stundenplan', () => {
    expect(hatDoppel(klasse('k9a'))).toBe(true);
    expect(hatDoppel(klasse('k10b'))).toBe(false);
  });
});
