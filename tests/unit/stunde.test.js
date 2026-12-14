import {describe, it, expect} from 'vitest';
import {hatPlanung, stundenStatus, ablaufBereinigen} from '../../src/core/stunde.js';

describe('Stundenplanung', () => {
  it('keine Planung ohne Inhalt, auch wenn ein Thema gesetzt ist', () => {
    expect(hatPlanung({titel: 'Bruchrechnen'})).toBe(false);
    expect(hatPlanung(undefined)).toBe(false);
    expect(hatPlanung({ziele: ['  ']})).toBe(false);
  });
  it('Planung vorhanden bei Lernzielen, Inhalten oder einem Ablaufabschnitt', () => {
    expect(hatPlanung({ziele: ['Brüche kürzen']})).toBe(true);
    expect(hatPlanung({inhalte: ['Kürzen']})).toBe(true);
    expect(hatPlanung({ablauf: {einstieg: 'Kopfrechnen'}})).toBe(true);
  });
  it('Status: offen, in Arbeit, fertig', () => {
    expect(stundenStatus({titel: 'x'})).toBe('offen');
    expect(stundenStatus({ziele: ['a']})).toBe('arbeit');
    expect(stundenStatus({ziele: ['a'], geplant: true})).toBe('fertig');
    expect(stundenStatus({geplant: false, gehalten: true})).toBe('fertig');
  });
  it('Status ist vom Text getrennt: Inhalt ohne Abschluss bleibt in Arbeit', () => {
    const it = {ablauf: {sicherung: 'Ergebnisse'}, geplant: false};
    expect(stundenStatus(it)).toBe('arbeit');
    expect(stundenStatus({...it, geplant: true})).toBe('fertig');
  });
  it('leere Ablaufabschnitte werden entfernt', () => {
    expect(ablaufBereinigen({einstieg: ' Kopf ', erarbeitung: '  ', uebung: ''})).toEqual({einstieg: 'Kopf'});
  });
});
