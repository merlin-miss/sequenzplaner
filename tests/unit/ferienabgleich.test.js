import {describe, it, expect} from 'vitest';
import {ausApi, vergleiche, uebernehmen, hatAbweichung, ferienUrl} from '../../src/core/ferienabgleich.js';

const lokal = [{n: 'Allerheiligenferien', von: '2026-11-02', bis: '2026-11-06'}, {n: 'Weihnachtsferien', von: '2026-12-24', bis: '2027-01-08'}, {n: 'Eigener Brückentag', von: '2027-05-14', bis: '2027-05-14'}];
const h = (name, s, e) => ({startDate: s, endDate: e, name: [{language: 'EN', text: 'x'}, {language: 'DE', text: name}]});

describe('Ferienabgleich', () => {
  it('liest API-Daten ohne Sommerferien und fremde Schuljahre', () => {
    const r = ausApi([h('Herbstferien', '2026-11-02', '2026-11-06'), h('Sommerferien', '2027-08-02', '2027-09-13'), h('Osterferien', '2025-04-14', '2025-04-25')], '2026-09-15', '2027-07-30');
    expect(r).toEqual([{n: 'Herbstferien', von: '2026-11-02', bis: '2026-11-06'}]);
  });
  it('erkennt gleich, geändert, neu und fehlend', () => {
    const online = [{n: 'Herbstferien', von: '2026-11-02', bis: '2026-11-06'}, {n: 'Weihnachtsferien', von: '2026-12-24', bis: '2027-01-09'}, {n: 'Osterferien', von: '2027-03-22', bis: '2027-04-02'}];
    const e = vergleiche(lokal, online);
    expect(e.gleich).toHaveLength(1);
    expect(e.geaendert).toEqual([{alt: lokal[1], neu: online[1]}]);
    expect(e.neu).toEqual([online[2]]);
    expect(e.fehlt).toEqual([lokal[2]]);
    expect(hatAbweichung(e)).toBe(true);
  });
  it('übernimmt Daten, behält eigene Namen und Einträge', () => {
    const online = [{n: 'Weihnachtsferien', von: '2026-12-24', bis: '2027-01-09'}, {n: 'Osterferien', von: '2027-03-22', bis: '2027-04-02'}];
    const r = uebernehmen(lokal, vergleiche(lokal, online));
    expect(r.map(f => f.n)).toEqual(['Allerheiligenferien', 'Weihnachtsferien', 'Osterferien', 'Eigener Brückentag']);
    expect(r[1].bis).toBe('2027-01-09');
  });
  it('ohne Abweichung nichts zu tun', () => {
    expect(hatAbweichung(vergleiche(lokal, lokal.slice(0, 2)))).toBe(false);
  });
  it('baut die Abfrage für Bayern', () => {
    expect(ferienUrl('2026-09-15', '2027-07-30')).toContain('subdivisionCode=DE-BY');
  });
});
