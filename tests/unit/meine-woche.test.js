import {describe, expect, it} from 'vitest';
import {DEF_PAUSEN, aufsichtSchluessel, kennzahlenWoche, klassenFarbe, KLASSENFARBEN, pauseZeit, pausenAus, plusMinuten, planStatus, tagKopf, wochenZusammenfassung} from '../../src/core/meine-woche.js';

describe('Klassenfarbe', () => {
  it('nimmt das Farbfeld des Klassenmodells, sonst die Reihenfolge', () => {
    expect(klassenFarbe({farbe: 2})).toBe(KLASSENFARBEN[2]);
    expect(klassenFarbe({}, 3)).toBe(KLASSENFARBEN[3]);
  });
  it('wrappt den Index über die Palette hinaus', () => {
    expect(klassenFarbe({farbe: KLASSENFARBEN.length + 1})).toBe(KLASSENFARBEN[1]);
  });
});

describe('Pausen', () => {
  it('nimmt die Standardpausen, wenn kein Modell gespeichert ist', () => {
    expect(pausenAus(undefined)).toEqual(DEF_PAUSEN);
    expect(pausenAus({})).toEqual(DEF_PAUSEN);
  });
  it('liest ein gespeichertes Pausenmodell', () => {
    expect(pausenAus({pausen: [{nach: 3, minuten: '20'}]})).toEqual([{nach: 3, minuten: 20}]);
  });
  it('berechnet das Zeitfenster aus Beginn und Dauer', () => {
    const beginn = ['08:00', '08:45', '09:45'];
    expect(pauseZeit(beginn, 45, {nach: 2, minuten: 15})).toEqual({von: '09:30', bis: '09:45'});
  });
  it('rechnet Minuten über die Stunde hinaus', () => {
    expect(plusMinuten('23:50', 20)).toBe('00:10');
  });
  it('bildet den Aufsichtsschlüssel', () => {
    expect(aufsichtSchluessel('2026-12-14', 2)).toBe('2026-12-14|2');
  });
});

describe('Kennzahlen der Woche', () => {
  const e = [
    {it: {typ: 'stoff'}, geplant: true},
    {it: {typ: 'sa'}, geplant: false, len: 2},
    {it: {typ: 'ka'}, geplant: true},
    {aus: 'Ferien'},
    {it: {typ: 'stoff'}, geplant: false},
  ];
  it('zählt Doppelstunden als zwei Stunden', () => {
    expect(kennzahlenWoche(e)).toEqual({stunden: 5, ln: 3, offen: 3, geplant: 2});
  });
  it('Wochenstunden, Leistungsnachweise und nicht geplant stimmen mit der Zusammenfassung überein', () => {
    const k = kennzahlenWoche(e);
    expect(k.stunden - k.offen).toBe(k.geplant);
    expect(wochenZusammenfassung(k).text).toBe('Diese Woche: 2 von 5 Stunden geplant');
  });
  it('ändert sich mit der übergebenen Woche (leere Woche)', () => {
    expect(kennzahlenWoche([])).toEqual({stunden: 0, ln: 0, offen: 0, geplant: 0});
    expect(wochenZusammenfassung(kennzahlenWoche([])).leer).toBe(true);
  });
});

describe('Kopf eines Tages', () => {
  it('zeigt „heute“ nur am heutigen Tag', () => {
    expect(tagKopf('2026-12-21', '2026-12-21', null).heute).toBe(true);
    expect(tagKopf('2026-12-22', '2026-12-21', null).heute).toBe(false);
  });
  it('zeigt Ferien und Feiertage nur an ihrem Tag', () => {
    expect(tagKopf('2026-12-24', '2026-12-21', {t: 'fe', n: 'Weihnachtsferien'}).ferien).toBe('Weihnachtsferien');
    expect(tagKopf('2026-12-22', '2026-12-21', {t: 'sch'}).ferien).toBeNull();
    expect(tagKopf('2026-12-26', '2026-12-21', {t: 'ft', n: 'Stephanstag'}).ferien).toBe('Stephanstag');
  });
});

describe('Planstatus der Klasse', () => {
  it('ist im Plan, wenn ein Plan existiert', () => {
    expect(planStatus({}, {items: []})).toEqual({im: true, text: 'im Plan'});
  });
  it('ist nicht im Plan ohne Plan', () => {
    expect(planStatus({}, null)).toEqual({im: false, text: 'nicht im Plan'});
  });
});
