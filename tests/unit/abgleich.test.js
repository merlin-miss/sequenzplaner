import {describe, it, expect} from 'vitest';
import {abgleichen, grabMit, stempeln, aenderungen, GRAB_ID} from '../../src/core/abgleich.js';

const J = 1_800_000_000_000;
const k = (id, name, g) => ({id, name, ...(g ? {_g: g} : {})});

describe('Abgleich', () => {
  it('neuerer Stempel gewinnt, auch von der Datei', () => {
    const e = abgleichen({klassen: [k('a', 'alt', 100), k('b', 'lokal neuer', 300)]}, {klassen: [k('a', 'neu', 200), k('b', 'fremd', 200)]}, J);
    expect(e.neu.klassen).toEqual([k('a', 'neu', 200)]);
    expect(e.zusammen.klassen.find(x => x.id === 'b').name).toBe('lokal neuer');
    expect(e.zahlen).toMatchObject({uebernommen: 1, lokalNeuer: 1});
  });
  it('Einträge nur auf einer Seite kommen auf beide', () => {
    const e = abgleichen({klassen: [k('a', 'x', 1)]}, {klassen: [k('b', 'y', 2)]}, J);
    expect(e.neu.klassen.map(x => x.id)).toEqual(['b']);
    expect(e.zusammen.klassen.map(x => x.id).sort()).toEqual(['a', 'b']);
  });
  it('gleiche Einträge bleiben unberührt', () => {
    const e = abgleichen({klassen: [k('a', 'x', 5)]}, {klassen: [k('a', 'x', 5)]}, J);
    expect(aenderungen(e)).toBe(0);
    expect(e.neu).toEqual({});
  });
  it('gleicher Stempel, anderer Inhalt: lokal bleibt, wird als Konflikt gezählt', () => {
    const e = abgleichen({klassen: [k('a', 'lokal', 5)]}, {klassen: [k('a', 'fremd', 5)]}, J);
    expect(e.zahlen.konflikte).toBe(1);
    expect(e.neu.klassen).toBeUndefined();
  });
  it('Löschung auf dem anderen Gerät löscht lokal', () => {
    const fremd = {klassen: [], einstellungen: [grabMit(null, 'klassen', 'a', J - 5000)]};
    const e = abgleichen({klassen: [k('a', 'x', J - 9000)]}, fremd, J);
    expect(e.weg).toEqual([{c: 'klassen', id: 'a'}]);
    expect(e.zusammen.klassen).toEqual([]);
  });
  it('nach der Löschung geänderter Eintrag bleibt erhalten', () => {
    const fremd = {klassen: [], einstellungen: [grabMit(null, 'klassen', 'a', J - 5000)]};
    const e = abgleichen({klassen: [k('a', 'später bearbeitet', J - 1000)]}, fremd, J);
    expect(e.weg).toEqual([]);
    expect(e.zusammen.klassen).toHaveLength(1);
  });
  it('lokal gelöschter Eintrag kommt aus der Datei nicht zurück', () => {
    const lokal = {klassen: [], einstellungen: [grabMit(null, 'klassen', 'a', J - 5000)]};
    const e = abgleichen(lokal, {klassen: [k('a', 'x', J - 9000)]}, J);
    expect(e.neu.klassen).toBeUndefined();
    expect(e.zusammen.klassen).toEqual([]);
  });
  it('Grabsteine werden vereinigt und alte verworfen', () => {
    const alt = {id: GRAB_ID, items: {'klassen/uralt': J - 200 * 864e5}};
    const e = abgleichen({einstellungen: [grabMit(alt, 'termine', 't', J - 1000)]}, {einstellungen: [grabMit(null, 'klassen', 'a', J - 500)]}, J);
    const doc = e.zusammen.einstellungen.find(x => x.id === GRAB_ID);
    expect(Object.keys(doc.items).sort()).toEqual(['klassen/a', 'termine/t']);
  });
  it('stempeln setzt den Zeitstempel', () => {
    expect(stempeln({id: 'x'}, 7)).toEqual({id: 'x', _g: 7});
  });
});
