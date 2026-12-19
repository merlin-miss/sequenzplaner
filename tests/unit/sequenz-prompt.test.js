import {describe, expect, it} from 'vitest';
import {sequenzPrompt, themenText} from '../../src/core/sequenz-prompt.js';

describe('themenText', () => {
  it('Lernbereich als Überschrift, Inhalte als Aufzählung', () => {
    const t = themenText([{lernbereich: 'Lernbereich 1: Haushalt (ca. 20 Std.)', titel: 'Haushalt', inhalte: ['Einnahmen', 'Ausgaben']}]);
    expect(t).toBe('Haushalt (ca. 20 Std.)\n* Einnahmen\n* Ausgaben');
  });
  it('ohne Lernbereich: Titel mit Std-Angabe', () => {
    expect(themenText([{titel: 'Kaufvertrag', std: 24}])).toBe('Kaufvertrag (ca. 24 Std.)');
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
    expect(t).toContain('Rechtsgeschäfte (ca. 24 Std.)\n* Vertragsschluss');
    expect(t).not.toMatch(/Lernbereich \d/);
    expect(t).toContain('Jahrgangsstufe 11\nMarkt');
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

import {artAntwort, parseSequenzAntwort, sequenzAusAntwort, themaZu} from '../../src/core/sequenz-prompt.js';

describe('artAntwort', () => {
  it('erkennt die Arten, auch mit Zusatz und ohne Umlaut', () => {
    expect(artAntwort('Unterricht')).toEqual({typ: 'stoff'});
    expect(artAntwort('Übung / Wiederholung')).toEqual({typ: 'uebung'});
    expect(artAntwort('uebung')).toEqual({typ: 'uebung'});
    expect(artAntwort('Schulaufgabe')).toEqual({typ: 'sa'});
    expect(artAntwort('Stegreifaufgabe')).toEqual({typ: 'stoff', ex: true});
    expect(artAntwort('Quatsch')).toBeNull();
  });
});

describe('parseSequenzAntwort', () => {
  it('überspringt Codezäune und Kopfzeile, meldet Fehlerzeilen', () => {
    const r = parseSequenzAntwort('```\nDatum | Thema | Art\n15.9. | Einstieg | Unterricht\nkaputt\n16.9. | X | Foo\n```');
    expect(r.zeilen).toHaveLength(1);
    expect(r.zeilen[0].datum).toEqual({t: 15, m: 9});
    expect(r.fehler.map(f => f.grund)).toEqual(['Format: Datum | Thema | Art', 'Art nicht erkannt']);
  });
});

describe('sequenzAusAntwort', () => {
  const einheiten = [{key: '2026-09-15|03', d: '2026-09-15'}, {key: '2026-09-17|01', d: '2026-09-17'}, {key: '2026-09-22|03', d: '2026-09-22'}];
  const themen = [{id: 'th1', titel: 'Haushalt und Budget'}];
  let n = 0; const neueId = () => 'x' + (++n);
  it('ordnet Zeilen den Terminen zu, Leistungsnachweise fest, Thema über Titel', () => {
    const r = sequenzAusAntwort({text: '15.9. | Haushalt und Budget | Unterricht\n17.9. | Übung | Übung\n22.9. | Schulaufgabe | Schulaufgabe', einheiten, themen, neueId});
    expect(r.items.map(i => i.typ)).toEqual(['stoff', 'uebung', 'sa']);
    expect(r.items[0].themaId).toBe('th1');
    expect(r.items[2].fix).toBe('2026-09-22|03');
    expect(r.fehler).toEqual([]);
    expect(r.offen).toBe(0);
  });
  it('meldet Zeilen ohne passenden Termin und zählt offene Termine', () => {
    const r = sequenzAusAntwort({text: '1.10. | X | Unterricht\n15.9. | Y | Unterricht', einheiten, themen, neueId});
    expect(r.items).toHaveLength(1);
    expect(r.fehler[0].grund).toBe('Kein freier Termin an diesem Datum');
    expect(r.offen).toBe(2);
  });
});

describe('sequenzPrompt: Vorgaben, Operatoren, Hinweise', () => {
  const d = {fach: 'Informatik', jgst: 10, klasse: '10a', einheiten: [{datum: 'Di, 15.9. 4. Std.'}, {datum: 'Di, 22.9. 4. Std.'}], operatoren: {name: 'ops-informatik.pdf'}};
  it('enthält Didaktik, Prüfung mit Zeilenzahl, Format mit #-Zeile und Operatorenhinweis', () => {
    const t = sequenzPrompt(d);
    expect(t).toContain('DIDAKTISCHE VORGABEN');
    expect(t).toContain('Es müssen genau 2 Zeilen entstehen');
    expect(t).toContain('die mit # beginnt.');
    expect(t).toContain('OPERATORENLISTE');
    expect(t).toContain('ops-informatik.pdf');
    expect(sequenzPrompt({...d, operatoren: null})).not.toContain('OPERATORENLISTE');
  });
  it('Hinweise mit # werden getrennt gelesen, nicht als Fehler', () => {
    const r = parseSequenzAntwort('Datum | Thema | Art\n15.9. | X | Unterricht\n# Kürzung: SQL um 2 Std. gekürzt');
    expect(r.fehler).toEqual([]);
    expect(r.hinweise).toEqual(['Kürzung: SQL um 2 Std. gekürzt']);
  });
});

describe('Zuordnung der KI-Zeilen zu Lehrplanthemen', () => {
  const themen = [
    {id: 'a', titel: 'Datenmodellierung und relationale Datenbanken', lernbereich: 'Lernbereich 2: Grundlagen der Datenmodellierung', inhalte: ['Tabellenschema', 'Primärschlüssel']},
    {id: 'b', titel: 'Objektorientierte Modellierung und Programmierung', lernbereich: 'Lernbereich 3: Objektorientierte Modellierung', inhalte: ['Klasse', 'Objekt', 'Attribut']},
    {id: 'c', titel: 'Datenschutz', lernbereich: 'Lernbereich 4: Datenschutz', inhalte: []}
  ];
  it('ordnet nach Stichwörtern, auch wenn die KI die Lernbereichsnummer anders zählt', () => {
    expect(themaZu('Lernbereich 1: objektorientiertes Datenmodell (Objekt, Klasse, Attribut)', themen)).toBe('b');
    expect(themaZu('Lernbereich 1: relationales Modell (Tabellenschema)', themen)).toBe('a');
  });
  it('ohne Treffer kein Thema, Stunden ohne Thema werden gezählt', () => {
    expect(themaZu('Pufferstunde', themen)).toBeNull();
    const r = sequenzAusAntwort({text: 'Di 1.1. | Pufferstunde | Unterricht', einheiten: [{key: 'k', d: '2027-01-01'}], themen});
    expect(r.ohneThema).toBe(1);
  });
});

describe('Übung benennt das Thema, das sie wiederholt', () => {
  const themen = [
    {id: 'dm', titel: 'Datenmodellierung und relationale Datenbanksysteme', lernbereich: 'Lernbereich 2: Grundlagen der Datenmodellierung und relationaler Datenbanksysteme (ca. 10 Std.)', inhalte: ['Primärschlüssel']},
    {id: 'oo', titel: 'Objektorientierte Modellierung und Programmierung', lernbereich: 'Lernbereich 3: Grundlagen der objektorientierten Modellierung (ca. 26 Std.)', inhalte: ['Objekt', 'Klasse']}
  ];
  it('Übung nimmt das davorliegende Thema bei Gleichstand und setzt den Titel', () => {
    const text = 'Di, 6.10.2026 | relationales Modell (Primär- und Fremdschlüssel) | Unterricht\nDi, 13.10.2026 | Übung zu objektorientiertem und relationalem Datenmodell | Übung';
    const einheiten = [{key: 'a', d: '2026-10-06'}, {key: 'b', d: '2026-10-13'}];
    const r = sequenzAusAntwort({text, einheiten, themen});
    expect(r.items[1].titel).toBe('Übung zu Datenmodellierung und relationale Datenbanksysteme');
    expect(r.items[1].themaId).toBe('dm');
  });
  it('Übung ohne Treffer nimmt das davorliegende Thema', () => {
    const text = 'Di, 6.10.2026 | Klasse und Objekt | Unterricht\nDi, 13.10.2026 | Wiederholung (vor den Herbstferien) | Übung';
    const r = sequenzAusAntwort({text, einheiten: [{key: 'a', d: '2026-10-06'}, {key: 'b', d: '2026-10-13'}], themen});
    expect(r.items[1].titel).toBe('Übung zu Objektorientierte Modellierung und Programmierung');
  });
});
