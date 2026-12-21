import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {leeren} from './helfer.js';
import {dienstAusFormular, dienstEintraege, dienstFehler, dienstListe, dienstRegel, dienstVorschau, dienstTage, jeTag, schultag, terminTage, wochentageText} from '../../src/core/dienste.js';

/* Schuljahr 2026/27 ohne Ferien, damit nur Feiertage und Wochenenden zählen (Feiertage kommen aus der Feiertagsliste) */
const sjOhneFerien = (ferien = []) => [{id: '2026-27', start: '2026-09-14', ende: '2027-07-30', hj: '2027-02-19', ferien, aus: []}];

beforeEach(() => { leeren(); S.schuljahre = sjOhneFerien(); S.dienste = []; });

const wied = (o = {}) => ({id: 'd1', name: 'Pausenaufsicht', ort: '', typ: 'wiederholend', start: '2026-09-14', ende: '2026-09-30', tage: [1, 3], pause: 2, erstellt: '2026-12-21', ...o});
const einm = (o = {}) => ({id: 'd2', name: 'Schulfest-Aufbau', ort: '', typ: 'einmalig', datum: '2026-09-18', start: '', ende: '', tage: [], pause: 2, erstellt: '2026-12-21', ...o});

describe('Termine eines wiederholenden Dienstes', () => {
  it('erzeugt für Mo und Mi zwischen 14.09. und 30.09.2026 genau sechs Termine (Beispiel aus der Spezifikation)', () => {
    expect(terminTage(wied())).toEqual(['2026-09-14', '2026-09-16', '2026-09-21', '2026-09-23', '2026-09-28', '2026-09-30']);
  });
  it('mit dem amtlichen Kalender 2026/27 fällt der 14.09. aus: er ist noch Sommerferien, Schulbeginn ist der 15.09.', () => {
    S.schuljahre = [];
    expect(schultag('2026-09-14')).toBe(false);
    expect(terminTage(wied())).toEqual(['2026-09-16', '2026-09-21', '2026-09-23', '2026-09-28', '2026-09-30']);
  });
  it('überspringt Ferientage, auch wenn sie auf einen gewählten Wochentag fallen', () => {
    S.schuljahre = sjOhneFerien([{n: 'Testferien', von: '2026-09-21', bis: '2026-09-23'}]);
    expect(terminTage(wied())).toEqual(['2026-09-14', '2026-09-16', '2026-09-28', '2026-09-30']);
  });
  it('überspringt Feiertage (Buß- und Bettag 18.11.2026 ist ein Mittwoch)', () => {
    expect(terminTage(wied({start: '2026-11-11', ende: '2026-11-25', tage: [3]}))).toEqual(['2026-11-11', '2026-11-25']);
  });
  it('bezieht Start und Ende mit ein', () => {
    expect(terminTage(wied({start: '2026-09-16', ende: '2026-09-16'}))).toEqual(['2026-09-16']);
  });
  it('liefert nichts, wenn Ende vor Start liegt oder kein Wochentag gewählt ist', () => {
    expect(terminTage(wied({start: '2026-09-30', ende: '2026-09-14'}))).toEqual([]);
    expect(terminTage(wied({tage: []}))).toEqual([]);
  });
  it('die Vorschau rechnet genauso wie das Speichern', () => {
    const v = wied();
    const vor = dienstVorschau(v);
    expect(vor.anzahl).toBe(6);
    expect(vor.termine).toEqual(terminTage(v));
    expect(vor.regel).toBe('Mo und Mi, 14.09.2026 – 30.09.2026');
  });
  it('die Vorschau ist leer, solange Zeitraum oder Wochentage fehlen', () => {
    expect(dienstVorschau(wied({ende: ''}))).toBeNull();
    expect(dienstVorschau(wied({tage: []}))).toBeNull();
  });
});

describe('Einmalige Dienste', () => {
  it('erzeugt genau einen Termin an einem Schultag', () => {
    expect(terminTage(einm())).toEqual(['2026-09-18']);
  });
  it('erzeugt keinen Termin an einem Wochenende oder Feiertag', () => {
    expect(terminTage(einm({datum: '2026-09-19'}))).toEqual([]);
    expect(terminTage(einm({datum: '2026-11-18'}))).toEqual([]);
  });
});

describe('Schultag', () => {
  it('ist false außerhalb aller Schuljahre', () => {
    expect(schultag('2031-03-10')).toBe(false);
  });
});

describe('Validierung', () => {
  it('meldet alle Fehler zugleich', () => {
    expect(dienstFehler({typ: 'einmalig', name: '  ', datum: ''})).toEqual({name: 'Bitte einen Namen eingeben', datum: 'Bitte ein Datum wählen', pause: 'Bitte eine Pause wählen'});
    expect(dienstFehler({typ: 'wiederholend', name: '', start: '', ende: '', tage: []})).toEqual({
      name: 'Bitte einen Namen eingeben', pause: 'Bitte eine Pause wählen', start: 'Bitte ein Startdatum wählen', ende: 'Bitte ein Enddatum wählen', tage: 'Bitte mindestens einen Wochentag wählen'
    });
  });
  it('verlangt ein Enddatum am oder nach dem Startdatum', () => {
    expect(dienstFehler({typ: 'wiederholend', name: 'X', pause: 2, start: '2026-09-30', ende: '2026-09-14', tage: [1]})).toEqual({ende: 'Das Enddatum muss nach dem Startdatum liegen'});
    expect(dienstFehler({typ: 'wiederholend', name: 'X', pause: 2, start: '2026-09-14', ende: '2026-09-14', tage: [1]})).toEqual({});
  });
  it('verlangt eine Pause', () => {
    expect(dienstFehler(wied({pause: 0}))).toEqual({pause: 'Bitte eine Pause wählen'});
  });
  it('ist gültig, wenn alles stimmt; ein Dienst ohne Termin bleibt speicherbar', () => {
    expect(dienstFehler(wied())).toEqual({});
    expect(dienstFehler({typ: 'einmalig', name: 'X', pause: 2, datum: '2026-09-19'})).toEqual({});
  });
  it('begrenzt Name und Ort auf 80 Zeichen', () => {
    expect(dienstFehler({typ: 'einmalig', name: 'a'.repeat(81), pause: 2, datum: '2026-09-18'}).name).toBe('Höchstens 80 Zeichen');
    expect(dienstFehler({typ: 'einmalig', name: 'X', pause: 2, ort: 'o'.repeat(81), datum: '2026-09-18'}).ort).toBe('Höchstens 80 Zeichen');
  });
});

describe('Speichern', () => {
  it('bildet den Datensatz aus den Formularwerten und behält Kennung und Erstellungsdatum', () => {
    const r = dienstAusFormular({typ: 'wiederholend', name: ' Pausenaufsicht ', ort: 'Hof', start: '2026-09-14', ende: '2026-09-30', tage: [3, 1], pause: 2, datum: '2026-01-01'}, wied({erstellt: '2026-01-02'}), '2026-12-21');
    expect(r).toMatchObject({id: 'd1', name: 'Pausenaufsicht', ort: 'Hof', typ: 'wiederholend', datum: '', tage: [1, 3], pause: 2, erstellt: '2026-01-02'});
  });
  it('speichert bei einmaligen Diensten keine Wochentage', () => {
    const r = dienstAusFormular({typ: 'einmalig', name: 'X', datum: '2026-09-18', start: '2026-09-01', ende: '2026-09-30', tage: [1]}, null, '2026-12-21');
    expect(r).toMatchObject({typ: 'einmalig', datum: '2026-09-18', start: '', ende: '', tage: []});
  });
});

describe('Wochentage-Text', () => {
  it('nennt einen, zwei oder mehr Wochentage', () => {
    expect(wochentageText([1])).toBe('Mo');
    expect(wochentageText([3, 1])).toBe('Mo und Mi');
    expect(wochentageText([5, 1, 3])).toBe('Mo, Mi und Fr');
  });
  it('beschreibt die Regel für die Liste', () => {
    expect(dienstRegel(wied())).toBe('Jeden Mo und Mi vom 14.09.2026 bis 30.09.2026');
    expect(dienstRegel(einm())).toBe('Am 18.09.2026');
  });
});

describe('Anzeige in Woche und Kalender', () => {
  it('liefert die Termine eines Zeitraums, nach Datum sortiert', () => {
    S.dienste = [wied(), einm({pause: 2, ort: 'Aula'})];
    const e = dienstEintraege('2026-09-14', '2026-09-18');
    expect(e.map(x => x.d)).toEqual(['2026-09-14', '2026-09-16', '2026-09-18']);
    expect(e[2]).toMatchObject({name: 'Schulfest-Aufbau', pause: 2, ort: 'Aula'});
  });
  it('gruppiert nach Tag', () => {
    S.dienste = [wied({ende: '2026-09-16'}), einm({datum: '2026-09-16'})];
    const m = jeTag(dienstEintraege('2026-09-14', '2026-09-30'));
    expect(m['2026-09-16'].map(x => x.name)).toEqual(['Pausenaufsicht', 'Schulfest-Aufbau']);
    expect(m['2026-09-14'].length).toBe(1);
  });
  it('berechnet neu, wenn Ferien geändert werden', () => {
    S.dienste = [wied()];
    expect(dienstTage(S.dienste[0]).length).toBe(6);
    S.schuljahre = sjOhneFerien([{n: 'Testferien', von: '2026-09-21', bis: '2026-09-23'}]);
    expect(dienstTage(S.dienste[0]).length).toBe(4);
  });
});

describe('Liste', () => {
  it('sortiert nach dem nächsten Termin, Dienste ohne kommenden Termin zuletzt', () => {
    S.dienste = [
      wied({id: 'a', name: 'Spät', start: '2026-10-05', ende: '2026-10-05', tage: [1]}),
      einm({id: 'b', name: 'Früh', datum: '2026-09-18'}),
      einm({id: 'c', name: 'Vorbei', datum: '2026-09-14'})
    ];
    const L = dienstListe('2026-09-15');
    expect(L.map(x => x.d.name)).toEqual(['Früh', 'Spät', 'Vorbei']);
    expect(L[0].nx).toBe('2026-09-18');
    expect(L[2].nx).toBe('');
    expect(L[2].letzter).toBe('2026-09-14');
  });
});
