import {describe, expect, it} from 'vitest';
import {faecherDerRegeln, regelDoppelt, regelPasst, regelnFiltern, regelnNachFach} from '../../src/core/lnregeln.js';
import {regelAus} from '../../src/core/sequenz.js';

const R = [
  {id: 'd-all', fach: 'D', jgst: '', kurs: '', sa: 3},
  {id: 'd6', fach: 'D', jgst: 6, kurs: '', sa: 3},
  {id: 'd11', fach: 'D', jgst: 11, kurs: 'gA', sa: 2},
  {id: 'e8', fach: 'E', jgst: 8, kurs: '', sa: 3},
  {id: 'inf12', fach: 'INF', jgst: 12, kurs: 'NTG', sa: 0},
];
const namen = {D: 'Deutsch', E: 'Englisch', INF: 'Informatik'};
const name = k => namen[k] || k;

describe('Filter der Leistungsnachweis-Regeln', () => {
  it('„alle“ und leeres Fach lassen alles durch', () => {
    expect(regelnFiltern(R, {fach: '', jgst: 'alle'})).toHaveLength(5);
  });
  it('Fach-Filter zeigt nur dieses Fach', () => {
    expect(regelnFiltern(R, {fach: 'D'}).map(r => r.id)).toEqual(['d-all', 'd6', 'd11']);
  });
  it('Jahrgangsbereich 5–11 schließt die Stufe 12 aus, Regeln ohne Jahrgang bleiben', () => {
    expect(regelnFiltern(R, {jgst: '5-11'}).map(r => r.id)).toEqual(['d-all', 'd6', 'd11', 'e8']);
  });
  it('Jahrgangsbereich 12–13 zeigt nur 12/13 und Regeln ohne Jahrgang', () => {
    expect(regelnFiltern(R, {jgst: '12-13'}).map(r => r.id)).toEqual(['d-all', 'inf12']);
  });
  it('Fach und Jahrgang wirken zusammen', () => {
    expect(regelnFiltern(R, {fach: 'D', jgst: '12-13'}).map(r => r.id)).toEqual(['d-all']);
    expect(regelPasst(R[4], {fach: 'INF', jgst: '5-11'})).toBe(false);
  });
});

describe('Gruppierung nach Fach', () => {
  it('ergibt eine Gruppe je Fach, sortiert nach Anzeigename', () => {
    const g = regelnNachFach(R, name);
    expect(g.map(x => x.name)).toEqual(['Deutsch', 'Englisch', 'Informatik']);
    expect(g[0].regeln.map(r => r.id)).toEqual(['d-all', 'd6', 'd11']);
  });
  it('Fächer-Chips folgen derselben Reihenfolge', () => {
    expect(faecherDerRegeln(R, name)).toEqual(['D', 'E', 'INF']);
  });
  it('gefilterte Regeln gruppieren ohne leere Fächer', () => {
    const g = regelnNachFach(regelnFiltern(R, {jgst: '12-13'}), name);
    expect(g.map(x => x.fach)).toEqual(['D', 'INF']);
  });
  it('leere Liste ergibt keine Gruppen', () => {
    expect(regelnNachFach([], name)).toEqual([]);
  });
});

describe('Auswahl der passenden Regel (Rückfall und Vorrang)', () => {
  it('die genaueste passende Regel gewinnt, sonst der Rückfall ohne Nachweise', () => {
    expect(regelAus(R, {fach: 'D', jgst: 6, kurs: ''}).id).toBe('d6');
    expect(regelAus(R, {fach: 'D', jgst: 11, kurs: 'gA'}).id).toBe('d11');
    expect(regelAus(R, {fach: 'D', jgst: 9, kurs: ''}).id).toBe('d-all');
    expect(regelAus(R, {fach: 'M', jgst: 9, kurs: ''})).toMatchObject({sa: 0, ka: 0, ex: 0});
  });
});

describe('Keine doppelten Regeln', () => {
  const N = [{id: 'a', fach: 'D', jgst: 8, kurs: ''}, {id: 'b', fach: 'D', jgst: '', kurs: ''}, {id: 'c', fach: 'INF', jgst: 12, kurs: 'NTG'}];
  it('gleiche Art, Jahrgangsstufe und Kursart ist eine Dublette', () => {
    expect(regelDoppelt(N, {id: 'x', fach: 'D', jgst: 8, kurs: ''})?.id).toBe('a');
    expect(regelDoppelt(N, {id: 'x', fach: 'D', jgst: '8', kurs: ''})?.id).toBe('a');
  });
  it('„alle Jahrgänge“ ist ein eigener Schlüssel', () => {
    expect(regelDoppelt(N, {id: 'x', fach: 'D', jgst: '', kurs: ''})?.id).toBe('b');
    expect(regelDoppelt(N, {id: 'x', fach: 'D', jgst: 9, kurs: ''})).toBeNull();
  });
  it('andere Kursart oder anderes Fach ist keine Dublette', () => {
    expect(regelDoppelt(N, {id: 'x', fach: 'INF', jgst: 12, kurs: 'gA'})).toBeNull();
    expect(regelDoppelt(N, {id: 'x', fach: 'E', jgst: 8, kurs: ''})).toBeNull();
  });
  it('die Regel selbst zählt nicht als Dublette (Bearbeiten)', () => {
    expect(regelDoppelt(N, {id: 'a', fach: 'D', jgst: 8, kurs: ''})).toBeNull();
  });
});
