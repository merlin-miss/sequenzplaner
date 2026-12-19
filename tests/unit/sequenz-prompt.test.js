import {describe, expect, it} from 'vitest';
import {sequenzPrompt, themenText} from '../../src/core/sequenz-prompt.js';

describe('themenText', () => {
  it('Lernbereich als Überschrift, Inhalte als Aufzählung', () => {
    const t = themenText([{lernbereich: 'Lernbereich 1: Haushalt (ca. 20 Std.)', titel: 'Haushalt', inhalte: ['Einnahmen', 'Ausgaben']}]);
    expect(t).toBe('Lernbereich 1: Haushalt (ca. 20 Std.)\n* Einnahmen\n* Ausgaben');
  });
  it('ohne Lernbereich: Titel mit Std-Angabe', () => {
    expect(themenText([{titel: 'Kaufvertrag', std: 24}])).toBe('Thema: Kaufvertrag (ca. 24 Std.)');
  });
});

describe('sequenzPrompt', () => {
  const basis = {fach: 'Wirtschaft und Recht', jgst: 12, kurs: '', klasse: '12a', schuljahr: '2026/27', stundenplan: 'Mo 2. Std., Mi 5. Std.', einheiten: [{datum: 'Mo, 14.9. 2. Std.', len: 1}, {datum: 'Mi, 16.9. 5. Std.', len: 2}], themen: [{titel: 'Kaufvertrag', lernbereich: 'Lernbereich 2: Rechtsgeschäfte (ca. 24 Std.)', inhalte: ['Vertragsschluss']}], vorjahre: [{jgst: 11, themen: [{titel: 'Vorjahr', lernbereich: 'Lernbereich 1: Markt'}]}], ln: [{name: 'Schulaufgabe', hj: 1, wunsch: ''}]};
  it('enthält Rahmen, Einheiten, Lehrplan, frühere Jahrgangsstufen, Leistungsnachweise und Format', () => {
    const t = sequenzPrompt(basis);
    expect(t).toContain('- Fach: Wirtschaft und Recht');
    expect(t).toContain('- Jahrgangsstufe: 12');
    expect(t).toContain('- Stundenplan: Mo 2. Std., Mi 5. Std.');
    expect(t).toContain('1. Mo, 14.9. 2. Std.');
    expect(t).toContain('2. Mi, 16.9. 5. Std. (Doppelstunde)');
    expect(t).toContain('Lernbereich 2: Rechtsgeschäfte (ca. 24 Std.)\n* Vertragsschluss');
    expect(t).toContain('Jahrgangsstufe 11\nLernbereich 1: Markt');
    expect(t).toContain('- Schulaufgabe, 1. Halbjahr, Termin offen');
    expect(t).toContain('Datum | Thema | Art');
    expect(t).not.toContain('BISHERIGE SEQUENZ');
  });
  it('Kursart „regulär“ und leere Abschnitte fallen weg', () => {
    const t = sequenzPrompt({...basis, kurs: 'regulär', vorjahre: [], themen: [], einheiten: []});
    expect(t).not.toContain('Kursart');
    expect(t).not.toContain('LEHRPLÄNE FRÜHERER');
    expect(t).toContain('Noch keine Lehrplanthemen eingetragen.');
    expect(t).toContain('Noch keine Einheiten eingetragen.');
  });
  it('bisherige Sequenz wird als Überarbeitungsauftrag beigelegt', () => {
    const t = sequenzPrompt({...basis, sequenz: [{datum: 'Mo, 14.9.', titel: 'Einstieg', art: 'Unterricht'}]});
    expect(t).toContain('BISHERIGE SEQUENZ');
    expect(t).toContain('- Mo, 14.9.: Einstieg (Unterricht)');
  });
});
