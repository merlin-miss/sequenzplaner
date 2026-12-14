import {describe, it, expect} from 'vitest';
import {todoAnsicht, todoVorwahl, neuesTodo, klasseSetzen, istAllgemein} from '../../src/core/todo.js';

const KLASSEN = [{id: 'k6a', name: '6a'}, {id: 'k7b', name: '7b'}];
const NAMEN = t => t.map(x => x.t);

describe('To-do-Filter nach Klasse', () => {
  const liste = [
    {id: 'a', t: 'Kopien 6a', done: false, kl: 'k6a'},
    {id: 'b', t: 'Test 7b', done: false, kl: 'k7b'},
    {id: 'c', t: 'Allgemein Wandtafel', done: false, kl: ''},
    {id: 'd', t: 'Altes allgemeines To-do', done: false},
  ];

  it('bei 6a erscheinen 6a und allgemeine To-dos, nicht 7b', () => {
    const {sichtbar} = todoAnsicht(liste, 'k6a', KLASSEN);
    expect(NAMEN(sichtbar)).toEqual(['Kopien 6a', 'Allgemein Wandtafel', 'Altes allgemeines To-do']);
    expect(sichtbar.some(x => x.t === 'Test 7b')).toBe(false);
  });

  it('bei Alle Klassen erscheint alles', () => {
    const {sichtbar} = todoAnsicht(liste, '', KLASSEN);
    expect(sichtbar.length).toBe(4);
  });

  it('zählt nur die offenen To-dos der sichtbaren Liste', () => {
    const mit = [...liste, {id: 'e', t: 'erledigt', done: true, kl: 'k7b'}];
    expect(todoAnsicht(mit, 'k6a', KLASSEN).offen).toBe(3);
    expect(todoAnsicht(mit, '', KLASSEN).offen).toBe(4);
  });

  it('ohne Klasse in der Liste der Woche gilt das To-do als allgemein, es geht nicht verloren', () => {
    const verwaist = [{id: 'x', t: 'Klasse gelöscht', done: false, kl: 'gibtsNicht'}];
    expect(NAMEN(todoAnsicht(verwaist, 'k6a', KLASSEN).sichtbar)).toEqual(['Klasse gelöscht']);
    expect(todoAnsicht(verwaist, '', KLASSEN).sichtbar[0].kl).toBe('');
  });

  it('das Etikett zeigt den Klassennamen', () => {
    const {sichtbar, namen} = todoAnsicht(liste, '', KLASSEN);
    expect(namen.get(sichtbar[0].kl)).toBe('6a');
    expect(sichtbar[2].kl).toBe('');
  });
});

describe('Vorbelegung und Eingabe', () => {
  it('vorbelegt ist die gewählte Klasse', () => {
    expect(todoVorwahl('k7b', KLASSEN)).toBe('k7b');
  });
  it('bei Alle Klassen ist Allgemein vorbelegt', () => {
    expect(todoVorwahl('', KLASSEN)).toBe('');
  });
  it('eine unbekannte Klasse ergibt Allgemein', () => {
    expect(todoVorwahl('gibtsNicht', KLASSEN)).toBe('');
  });

  it('ein leeres Feld wird nicht gespeichert', () => {
    expect(neuesTodo('   ', 'k6a', 'i1')).toBeNull();
    expect(neuesTodo('', '', 'i1')).toBeNull();
  });
  it('ein neues To-do bekommt die gewählte Klasse, leer heißt allgemein', () => {
    expect(neuesTodo(' Kopien ', 'k6a', 'i1')).toEqual({id: 'i1', t: 'Kopien', done: false, kl: 'k6a'});
    expect(neuesTodo('Wandtafel', '', 'i2')).toEqual({id: 'i2', t: 'Wandtafel', done: false, kl: ''});
  });
});

describe('Klassenwechsel eines bestehenden To-dos', () => {
  it('ändert nur die Klasse des gewählten To-dos und wirkt sofort auf den Filter', () => {
    const liste = [{id: 'a', t: 'Kopien', done: false, kl: 'k6a'}, {id: 'b', t: 'Anderes', done: true, kl: 'k7b'}];
    const neu = klasseSetzen(liste, 'a', 'k7b');
    expect(neu.find(x => x.id === 'a').kl).toBe('k7b');
    expect(neu.find(x => x.id === 'b')).toEqual(liste[1]);
    expect(NAMEN(todoAnsicht(neu, 'k6a', KLASSEN).sichtbar)).toEqual([]);
    expect(NAMEN(todoAnsicht(neu, 'k7b', KLASSEN).sichtbar)).toEqual(['Kopien', 'Anderes']);
  });
  it('auf allgemein gesetzt erscheint es in jeder Klassenansicht', () => {
    const neu = klasseSetzen([{id: 'a', t: 'Kopien', done: false, kl: 'k6a'}], 'a', '');
    expect(NAMEN(todoAnsicht(neu, 'k7b', KLASSEN).sichtbar)).toEqual(['Kopien']);
  });
  it('die Originalliste bleibt unverändert', () => {
    const liste = [{id: 'a', t: 'Kopien', done: false, kl: 'k6a'}];
    klasseSetzen(liste, 'a', 'k7b');
    expect(liste[0].kl).toBe('k6a');
  });
});

describe('Migration bestehender To-dos', () => {
  it('To-dos ohne Klassenfeld gelten als allgemein und bleiben gültig', () => {
    const alt = [{id: 'a', t: 'Vor dem Umbau', done: false}, {id: 'b', t: 'Mit null', done: true, kl: null}];
    expect(alt.every(istAllgemein)).toBe(true);
    expect(NAMEN(todoAnsicht(alt, '7b', KLASSEN).sichtbar)).toEqual(['Vor dem Umbau', 'Mit null']);
    expect(todoAnsicht(alt, '', KLASSEN).sichtbar.map(x => x.kl)).toEqual(['', '']);
  });
  it('erledigt bleibt erledigt und der Text unverändert', () => {
    const {sichtbar} = todoAnsicht([{id: 'b', t: 'Mit null', done: true, kl: null}], '', KLASSEN);
    expect(sichtbar[0]).toMatchObject({id: 'b', t: 'Mit null', done: true, kl: ''});
  });
});
