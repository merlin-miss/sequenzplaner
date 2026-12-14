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
  it('Status: nur fertig oder offen', () => {
    expect(stundenStatus({titel: 'x'})).toBe('offen');
    expect(stundenStatus({ziele: ['a']})).toBe('offen');
    expect(stundenStatus({ziele: ['a'], geplant: true})).toBe('fertig');
    expect(stundenStatus({geplant: false, gehalten: true})).toBe('fertig');
  });
  it('Status ist vom Text getrennt: Inhalt ohne Abschluss bleibt offen', () => {
    const it = {ablauf: {sicherung: 'Ergebnisse'}, geplant: false};
    expect(stundenStatus(it)).toBe('offen');
    expect(stundenStatus({...it, geplant: true})).toBe('fertig');
  });
  it('leere Ablaufabschnitte werden entfernt', () => {
    expect(ablaufBereinigen({einstieg: ' Kopf ', erarbeitung: '  ', uebung: ''})).toEqual({einstieg: 'Kopf'});
  });
});

import {phasenVon, summe, summenFarbe, phaseEinfuegen, phaseLoeschen, phasenBereinigen, minutenNorm} from '../../src/core/stunde.js';

describe('Phasen und Gesamtzeit', () => {
  it('Altbestand wird als vier Phasen mit 0 Minuten gelesen', () => {
    const p = phasenVon({ablauf: {einstieg: 'Kopf', uebung: 'Aufgaben'}});
    expect(p.map(x => x.name)).toEqual(['Einstieg', 'Erarbeitung', 'Sicherung', 'Übung']);
    expect(p[0].text).toBe('Kopf');
    expect(p.every(x => x.min === 0)).toBe(true);
  });
  it('Gesamtzeit: unter, genau und über der Stundenlänge', () => {
    expect(summenFarbe(summe([{min: 10}, {min: 20}]), 45)).toBe('unter');
    expect(summenFarbe(summe([{min: 20}, {min: 25}]), 45)).toBe('genau');
    expect(summenFarbe(summe([{min: 30}, {min: 30}]), 45)).toBe('ueber');
  });
  it('Summe zählt auch Phasen ohne Text', () => {
    expect(summe([{min: 15, text: ''}, {min: 10, text: 'x'}])).toBe(25);
  });
  it('Minuten in Schritten von 5, nicht negativ', () => {
    expect(minutenNorm(12)).toBe(10);
    expect(minutenNorm(13)).toBe(15);
    expect(minutenNorm(-4)).toBe(0);
  });
  it('Phase einfügen: am Ende oder nach einer Phase', () => {
    const a = [{id: 'a', name: 'A'}, {id: 'b', name: 'B'}];
    expect(phaseEinfuegen(a, 'Neu', null, 'n').map(x => x.id)).toEqual(['a', 'b', 'n']);
    expect(phaseEinfuegen(a, 'Neu', 'a', 'n').map(x => x.id)).toEqual(['a', 'n', 'b']);
    expect(phaseEinfuegen(a, 'Neu', null, 'n')[2]).toMatchObject({name: 'Neu', min: 0, text: ''});
  });
  it('Phase löschen entfernt nur diese Phase', () => {
    expect(phaseLoeschen([{id: 'a'}, {id: 'b'}], 'a')).toEqual([{id: 'b'}]);
  });
  it('Bereinigen verwirft Phasen ohne Namen und trimmt', () => {
    expect(phasenBereinigen([{id: 'a', name: ' Einstieg ', min: 12, text: ' x '}, {id: 'b', name: '  ', min: 5}]))
      .toEqual([{id: 'a', name: 'Einstieg', min: 10, text: 'x'}]);
  });
  it('Planung liegt auch nur in einer Phase mit Text vor', () => {
    expect(hatPlanung({phasen: [{id: 'a', name: 'X', min: 10, text: ''}]})).toBe(false);
    expect(hatPlanung({phasen: [{id: 'a', name: 'X', min: 10, text: 'Text'}]})).toBe(true);
  });
});
