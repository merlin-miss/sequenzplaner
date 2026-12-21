import {describe, expect, it} from 'vitest';
import {istLeer, lehrplanDatei, willkommenFaellig} from '../../src/core/willkommen.js';

const th = (id, o = {}) => ({id, fach: 'inf', jgst: 10, kurs: 'ntg', lernbereich: 'Lernbereich 1 (ca. 20 Std.)', titel: 'T' + id, ...o});

describe('Willkommensfenster', () => {
  it('kommt nur bei ganz leerer App und ohne „Später“', () => {
    expect(willkommenFaellig({klassen: [], themen: [], plaene: []}, {})).toBe(true);
    expect(willkommenFaellig({}, {})).toBe(true);
    expect(willkommenFaellig({klassen: [], themen: [], plaene: []}, {willkommen: 'aus'})).toBe(false);
    expect(willkommenFaellig({klassen: [{id: 'k'}], themen: [], plaene: []}, {})).toBe(false);
    expect(istLeer({klassen: [], themen: [th('a')], plaene: []})).toBe(false);
    expect(istLeer({klassen: [], themen: [], plaene: [{id: 'p'}]})).toBe(false);
  });
  it('liest eine Lehrplan-Datei und fasst sie nach Fach, Stufe und Kursart zusammen', () => {
    const r = lehrplanDatei(JSON.stringify({format: 'sequenzplaner-lehrplaene', themen: [th('a'), th('b', {kurs: ''}), th('c')]}));
    expect(r.fehler).toBeUndefined();
    expect(r.n).toBe(3);
    expect(r.gruppen.map(g => [g.fach, g.jgst, g.kurs, g.n])).toEqual([['inf', 10, '', 1], ['inf', 10, 'ntg', 2]]);
    expect(r.std).toBe(60);
  });
  it('lehnt Unbrauchbares mit Hinweis ab', () => {
    expect(lehrplanDatei('kein json').fehler).toMatch(/keine gültige/);
    expect(lehrplanDatei('{"format":"sequenzplaner-backup","sammlungen":{}}').fehler).toMatch(/Sicherung wiederherstellen/);
    expect(lehrplanDatei(JSON.stringify({themen: [{id: 'x'}]})).fehler).toMatch(/keine Lehrplanthemen/);
  });
});
