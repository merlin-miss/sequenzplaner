import {describe, expect, it} from 'vitest';
import {lehrplanThemen, parseLehrplan} from '../../src/core/lehrplan.js';
import {lbNr, lbStd, stdVorschlag} from '../../src/core/sequenz.js';

const MIT_PUNKTEN = `Informatik 11 (NTG)
Lernbereich 1: Algorithmen und Programmierung (ca. 24 Std.)
Kompetenzerwartungen
Die Schülerinnen und Schüler
● erstellen Programme mit Variablen und Kontrollstrukturen,
  die sie testen.
● verwenden Listen zur Verwaltung von Daten.
Inhalte zu den Kompetenzen:
● Variable, Datentyp
○ Zuweisung
● Verzweigung, Schleife
Lernbereich 2: Codierung ca. 12 Std.
Kompetenzerwartungen
Die Schülerinnen und Schüler stellen Zahlen in verschiedenen Stellenwertsystemen dar.
Inhalte zu den Kompetenzen
● Binärsystem
`;
describe('Lehrplantext einlesen', () => {
  it('Lernbereiche mit Stunden, Kompetenzen und Inhalten', () => {
    const r = parseLehrplan(MIT_PUNKTEN);
    expect(r.map(x => [x.nr, x.titel, x.std])).toEqual([[1, 'Algorithmen und Programmierung', 24], [2, 'Codierung', 12]]);
    expect(r[0].kompetenzen).toEqual(['erstellen Programme mit Variablen und Kontrollstrukturen, die sie testen.', 'verwenden Listen zur Verwaltung von Daten.']);
    expect(r[0].inhalte).toEqual(['Variable, Datentyp', 'Zuweisung', 'Verzweigung, Schleife']);
    expect(r[1].kompetenzen).toEqual(['stellen Zahlen in verschiedenen Stellenwertsystemen dar.']);
    expect(r[1].inhalte).toEqual(['Binärsystem']);
  });
  it('Text ohne Aufzählungszeichen (Zeile = Eintrag), Stunden unter der Überschrift', () => {
    const r = parseLehrplan('Lernbereich 3: Netzwerke\nca. 10 Std.\nKompetenzerwartungen\nDie Schülerinnen und Schüler\nerklären das Schichtenmodell\nbeschreiben HTTP\nInhalte zu den Kompetenzen:\nSchichtenmodell\nAdressierung');
    expect(r).toEqual([{nr: 3, titel: 'Netzwerke', std: 10, kompetenzen: ['erklären das Schichtenmodell', 'beschreiben HTTP'], inhalte: ['Schichtenmodell', 'Adressierung']}]);
  });
  it('Übersicht am Anfang wird mit dem ausführlichen Abschnitt zusammengeführt', () => {
    const r = parseLehrplan('Lernbereich 1: Daten (ca. 8 Std.)\nLernbereich 2: Netze (ca. 6 Std.)\n\nLernbereich 1: Daten (ca. 8 Std.)\nKompetenzerwartungen\n● lesen Daten\nInhalte zu den Kompetenzen\n● Tabelle\nLernbereich 2: Netze (ca. 6 Std.)\n● Router');
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({nr: 1, std: 8, kompetenzen: ['lesen Daten'], inhalte: ['Tabelle']});
    expect(r[1]).toMatchObject({nr: 2, std: 6});
  });
  it('kein Lernbereich → leer', () => { expect(parseLehrplan('Nur ein Absatz ohne Gliederung.')).toEqual([]); expect(parseLehrplan('')).toEqual([]); });
  it('Themen passen zur Stundenverteilung der App', () => {
    const th = lehrplanThemen(parseLehrplan(MIT_PUNKTEN), {fach: 'INF', jgst: 11, kurs: 'NTG'});
    expect(th[0]).toMatchObject({id: 'lp-INF-11-NTG-LB1', fach: 'INF', jgst: 11, kurs: 'NTG', titel: 'Algorithmen und Programmierung'});
    expect(lbNr(th[0])).toBe(1); expect(lbStd(th[0])).toBe(24);
    expect(stdVorschlag(th[0], th)).toBe(24); expect(stdVorschlag(th[1], th)).toBe(12);
    expect(lehrplanThemen([], {fach: 'D', jgst: 8, kurs: ''})).toEqual([]);
    expect(lehrplanThemen([{nr: 1, titel: 'x', std: 0, kompetenzen: [], inhalte: []}], {fach: 'D', jgst: 8, kurs: ''})[0].id).toBe('lp-D-8-alle-LB1');
  });
});
