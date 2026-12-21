import {describe, expect, it} from 'vitest';
import {KEIN_LERNBEREICH, KURZ_MAX, SCHEMA, anzeigeKurz, lernbereichOptionen, migriere} from '../../src/core/lernbereich.js';

describe('anzeigeKurz', () => {
  it('zeigt den Kurznamen, wenn er gesetzt ist', () => {
    expect(anzeigeKurz({titel: 'Lernbereich 1: Haushalt und Budget', kurzname: 'Haushalt'})).toBe('Haushalt');
  });
  it('fällt auf den vollen Namen zurück, wenn kein Kurzname gesetzt ist', () => {
    expect(anzeigeKurz({titel: 'Haushalt', kurzname: ''})).toBe('Haushalt');
    expect(anzeigeKurz({titel: 'Haushalt', kurzname: '   '})).toBe('Haushalt');
  });
  it('kürzt zu lange volle Namen auf höchstens KURZ_MAX Zeichen mit Auslassung', () => {
    const t = {titel: 'Lernbereich 2: Wirtschaftliches Handeln im Alltag'};
    const s = anzeigeKurz(t);
    expect(s.length).toBeLessThanOrEqual(KURZ_MAX);
    expect(s.endsWith('…')).toBe(true);
  });
  it('kürzt auch einen zu langen Kurznamen auf KURZ_MAX', () => {
    expect(anzeigeKurz({titel: 'x', kurzname: 'a'.repeat(40)})).toHaveLength(KURZ_MAX);
  });
});

describe('lernbereichOptionen', () => {
  it('setzt „Kein Lernbereich“ an den Anfang und dann alle Themen mit Kurznamen', () => {
    const opt = lernbereichOptionen([
      {id: 'a', titel: 'Lernbereich 1: Haushalt', kurzname: 'Haushalt'},
      {id: 'b', titel: 'Lernbereich 2: Vertrag'}
    ]);
    expect(opt[0]).toEqual({id: null, label: KEIN_LERNBEREICH, voll: ''});
    expect(opt.slice(1).map(o => o.id)).toEqual(['a', 'b']);
    expect(opt[1].label).toBe('Haushalt');
    expect(opt[2].label).toBe('Lernbereich 2: Vertrag');
    expect(opt[1].voll).toBe('Lernbereich 1: Haushalt');
  });
  it('liefert ohne Themen nur „Kein Lernbereich“', () => {
    expect(lernbereichOptionen([])).toHaveLength(1);
  });
});

describe('migriere', () => {
  const alt = [{id: '10a', items: [
    {id: 'i1', typ: 'stoff', titel: 'Einheit', themaId: 'wr-1'},
    {id: 'i2', typ: 'puffer', titel: 'Puffer'}
  ]}];
  it('ergänzt themaId = null, ohne bestehende Zuordnungen zu verändern', () => {
    const [p] = migriere(alt, 1);
    expect(p.items[0]).toEqual({id: 'i1', typ: 'stoff', titel: 'Einheit', themaId: 'wr-1'});
    expect(p.items[1]).toEqual({id: 'i2', typ: 'puffer', titel: 'Puffer', themaId: null});
  });
  it('verändert das Eingabe-Array nicht', () => {
    migriere(alt, 1);
    expect('themaId' in alt[0].items[1]).toBe(false);
  });
  it('ist ab der aktuellen Version ein No-op', () => {
    expect(migriere(alt, SCHEMA)).toEqual([]);
  });
  it('lässt Pläne, die schon überall themaId haben, aus', () => {
    expect(migriere([{id: 'x', items: [{id: 'y', themaId: null}]}], 1)).toEqual([]);
  });
});

import {SEG_LEER} from '../../src/core/planung-farben.js';
describe('Jahresverlauf ohne Lernbereich', () => {
  it('nutzt für Stunden ohne Lernbereich die neutrale Segmentfarbe', () => {
    expect(SEG_LEER).toBe('#d9d1d4');
  });
});

describe('Schema 3: Stundennamen ohne Lernbereich', () => {
  it('entfernt „Lernbereich N: “ und den Namen bei „Übung und Sicherung“', () => {
    const alt = [{id: 'p', items: [
      {id: 'a', themaId: 't', titel: 'Lernbereich 1: Haushalt und Budget'},
      {id: 'b', themaId: 't', titel: 'Übung und Sicherung: Haushalt und Budget'},
      {id: 'c', themaId: 't', titel: 'Haushalt und Budget'},
      {id: 'd', themaId: null, titel: 'Projekt'},
    ]}];
    const [p] = migriere(alt, 2);
    expect(p.items.map(x => x.titel)).toEqual(['Haushalt und Budget', 'Übung und Sicherung', 'Haushalt und Budget', 'Projekt']);
  });
  it('lässt Pläne in Schema 3 unverändert', () => {
    expect(migriere([{id: 'p', items: [{id: 'a', themaId: null, titel: 'Lernbereich 1: X'}]}], 3)).toEqual([]);
  });
});
