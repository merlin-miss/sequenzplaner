import {describe, it, expect} from 'vitest';
import {fingerabdruck, autoFaellig, stempel, ausStempel, aufraeumen, autoMinuten, behalten} from '../../src/core/sicherung.js';

describe('Fingerabdruck', () => {
  it('gleiche Daten, gleicher Wert; Änderung, anderer Wert', () => {
    const a = {klassen: [{id: 'k1', name: '9a'}], termine: []};
    expect(fingerabdruck(a)).toBe(fingerabdruck(JSON.parse(JSON.stringify(a))));
    expect(fingerabdruck(a)).not.toBe(fingerabdruck({...a, klassen: [{id: 'k1', name: '9b'}]}));
  });
  it('Reihenfolge der Sammlungen spielt keine Rolle', () => {
    expect(fingerabdruck({b: [1], a: [2]})).toBe(fingerabdruck({a: [2], b: [1]}));
  });
});

describe('Fälligkeit', () => {
  const h = 3600000;
  it('aus, unverändert oder zu früh: nein', () => {
    expect(autoFaellig({minuten: 0, jetzt: 10 * h, letzte: 0, fp: 'a', letzterFp: 'b'})).toBe(false);
    expect(autoFaellig({minuten: 60, jetzt: 10 * h, letzte: 0, fp: 'a', letzterFp: 'a'})).toBe(false);
    expect(autoFaellig({minuten: 60, jetzt: 10 * h, letzte: 9.5 * h, fp: 'a', letzterFp: 'b'})).toBe(false);
  });
  it('geändert und Zeit um: ja; noch nie gesichert: ja', () => {
    expect(autoFaellig({minuten: 60, jetzt: 10 * h, letzte: 9 * h, fp: 'a', letzterFp: 'b'})).toBe(true);
    expect(autoFaellig({minuten: 240, jetzt: 10 * h, letzte: 0, fp: 'a', letzterFp: ''})).toBe(true);
  });
  it('Standardwerte und ungültige Einstellungen', () => {
    expect(autoMinuten({})).toBe(60);
    expect(autoMinuten({bkAuto: 0})).toBe(0);
    expect(autoMinuten({bkAuto: 17})).toBe(60);
    expect(behalten({})).toBe(10);
    expect(behalten({bkBehalten: 50})).toBe(50);
  });
});

describe('Namen', () => {
  it('Stempel und zurück', () => {
    const n = stempel(new Date(2026, 11, 12, 9, 5, 7), 'auto');
    expect(n).toBe('2026-12-12_090507-auto');
    const s = ausStempel(n);
    expect(s.art).toBe('auto'); expect(s.tag).toBe('2026-12-12'); expect(s.zeit.getHours()).toBe(9);
  });
  it('alte Desktop-Stände ohne Art gelten als „beim Start“, Unsinn wird ignoriert', () => {
    expect(ausStempel('2026-12-01_080000').art).toBe('start');
    expect(ausStempel('../daten')).toBe(null);
    expect(ausStempel('2026-12-01_080000-quatsch').art).toBe('start');
  });
});

describe('Aufräumen', () => {
  const name = (tag, h, art = 'auto') => `2026-12-${String(tag).padStart(2, '0')}_${String(h).padStart(2, '0')}0000-${art}`;
  it('behält die neuesten N und den letzten Stand jedes der letzten Tage', () => {
    const ids = [];
    for (let t = 1; t <= 12; t++) for (let h = 8; h <= 12; h++) ids.push(name(t, h)); /* 60 Stände */
    const weg = aufraeumen(ids, 10, '2026-12-12', 7);
    const bleibt = ids.filter(i => !weg.includes(i));
    expect(bleibt).toContain(name(12, 12)); expect(bleibt).toContain(name(11, 8)); /* neueste 10 = 12.: 5, 11.: 5 */
    for (const t of [6, 7, 8, 9, 10]) expect(bleibt).toContain(name(t, 12)); /* je Tag der letzte */
    expect(bleibt).not.toContain(name(10, 11));
    expect(bleibt).not.toContain(name(5, 12)); /* älter als 7 Tage */
    expect(bleibt.length).toBe(15);
  });
  it('wenige Stände: nichts löschen; fremde Namen bleiben unberührt', () => {
    expect(aufraeumen([name(1, 8), name(2, 8), 'notizen'], 10, '2026-12-12')).toEqual([]);
  });
});
