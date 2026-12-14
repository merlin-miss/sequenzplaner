import {describe, expect, it} from 'vitest';
import {PROMPT_BEISPIEL, lehrplanPrompt, eigeneAlsLehrplan, istLehrplan, lehrplanLage, lehrplanUebersicht, fehlende, lehrplanGruppen, lehrplanPaket, lehrplanKopf, lehrplanPasst, lehrplanThemen, parseLehrplan} from '../../src/core/lehrplan.js';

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

/* Echte Kopie von lehrplanplus.bayern.de (gekürzt): Präfix „Inf10“, kein Leerzeichen nach dem Doppelpunkt, Stunden in der Folgezeile */
const ECHT = `Fachlehrplan
Informatik 10 (NTG)
Gymnasium, Informatik, Jahrgangsstufe 10

* PDF zur Sammlung hinzufügen

Inhaltsverzeichnis

1. [1 Datenmodellierung und relationale Datenbanksysteme](https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/10/informatik#218967)
2. [2 Objektorientierte Modellierung und Programmierung](https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/10/informatik#218974)

Inf10Lernbereich 1:Datenmodellierung und relationale Datenbanksysteme
ca. 17 Std.
Kompetenzerwartungen
Die Schülerinnen und Schüler ...

* analysieren und strukturieren mithilfe objektorientierter Konzepte Datenbestände.
* überführen objektorientierte Datenmodelle in entsprechende relationale Modelle.

Inhalte zu den Kompetenzen:

* objektorientiertes Datenmodell: Objekt, Klasse, Attribut, Beziehung, Kardinalität
* relationales Modell: Tabellenschema, Primär- und Fremdschlüssel

Digital
Inf10Lernbereich 2:Objektorientierte Modellierung und Programmierung
ca. 27 Std.
Kompetenzerwartungen
Die Schülerinnen und Schüler ...

* wenden eine eindimensional indizierte Datenstruktur bei einfachen Problemstellungen an.

Inhalte zu den Kompetenzen:

* eindimensional indizierte Datenstruktur (Array/Feld): Index, Element, Länge
* Polymorphismus und Überschreiben von Methoden

Digital
Weitere Informationen
© 2026 Staatsinstitut für Schulqualität und Bildungsforschung (ISB)

* [Impressum](https://www.lehrplanplus.bayern.de/seite/impressum)
* [Datenschutz](https://www.lehrplanplus.bayern.de/seite/datenschutz)
`;
describe('Echter Text von LehrplanPLUS', () => {
  it('erkennt Lernbereiche trotz Präfix, Fußzeile und Zusatzzeilen', () => {
    const r = parseLehrplan(ECHT);
    expect(r.map(x => [x.nr, x.titel, x.std])).toEqual([[1, 'Datenmodellierung und relationale Datenbanksysteme', 17], [2, 'Objektorientierte Modellierung und Programmierung', 27]]);
    expect(r[0].kompetenzen).toHaveLength(2);
    expect(r[0].inhalte).toHaveLength(2);
    expect(r[1].inhalte.join(' ')).not.toMatch(/Impressum|Datenschutz|©|Digital/);
  });
  it('liest Fach, Stufe und Kursart aus dem Kopf und warnt bei Abweichung', () => {
    const k = lehrplanKopf(ECHT);
    expect(k).toEqual({fach: 'Informatik', jgst: 10, kurs: 'NTG'});
    expect(lehrplanPasst(k, {jgst: 10, fachName: 'Informatik', kurs: 'NTG', kursName: 'NTG'})).toEqual([]);
    expect(lehrplanPasst(k, {jgst: 11, fachName: 'Informatik', kurs: '', kursName: ''})).toHaveLength(1);
    expect(lehrplanPasst(k, {jgst: 10, fachName: 'Wirtschaft und Recht', kurs: '', kursName: ''})).toHaveLength(1);
    expect(lehrplanKopf('Lernbereich 1: x')).toBeNull();
  });
});

describe('Lehrpläne weitergeben', () => {
  const T = [
    ...lehrplanThemen(parseLehrplan(ECHT), {fach: 'INF', jgst: 10, kurs: 'NTG'}),
    ...lehrplanThemen(parseLehrplan(MIT_PUNKTEN), {fach: 'INF', jgst: 11, kurs: ''}),
    {id: 'x1', fach: 'MUS', jgst: 7, kurs: '', lernbereich: '', titel: 'Rhythmus', kompetenzen: [], inhalte: [], std: 4, eigen: true}
  ];
  it('fasst Themen je Fach, Stufe und Kursart zusammen', () => {
    const g = lehrplanGruppen(T);
    expect(g.map(x => [x.fach, x.jgst, x.kurs, x.n, x.std])).toEqual([['INF', 10, 'NTG', 2, 44], ['INF', 11, '', 2, 36], ['MUS', 7, '', 1, 4]]);
    expect(g[2].eigen).toBe(1);
  });
  it('exportiert nur die Auswahl samt Fächern und Kursarten', () => {
    const g = lehrplanGruppen(T), L = {faecher: [{k: 'INF', n: 'Informatik'}, {k: 'MUS', n: 'Musik'}], kurse: [{k: 'NTG', n: 'NTG'}, {k: 'SG', n: 'SG'}]};
    const p = lehrplanPaket(T, [g[0].key, g[2].key], L, '2026-12-14');
    expect(p.format).toBe('sequenzplaner-lehrplaene');
    expect(p.themen.map(t => t.id)).toEqual(['lp-INF-10-NTG-LB1', 'lp-INF-10-NTG-LB2', 'x1']);
    expect(p.faecher.map(f => f.k)).toEqual(['INF', 'MUS']);
    expect(p.kurse.map(f => f.k)).toEqual(['NTG']);
    expect(p.themen[0].lehrplan).toBe(true); expect(p.themen[2]).toMatchObject({eigen: true, std: 4});
    expect(JSON.parse(JSON.stringify(p))).toEqual(p);
  });
  it('liest nur unbekannte Fächer aus der Datei', () => {
    expect(fehlende([{k: 'INF', n: 'Informatik'}], [{k: 'INF', n: 'Info'}, {k: 'MUS', n: 'Musik', typ: 'neben'}, {k: '', n: 'x'}, null])).toEqual([{k: 'MUS', n: 'Musik', typ: 'neben'}]);
    expect(fehlende([], undefined)).toEqual([]);
  });
});

describe('Hinweis beim Anlegen einer Klasse', () => {
  it('fasst vorhandenen Lehrplan und eigene Themen zusammen', () => {
    const lp = lehrplanThemen(parseLehrplan(ECHT), {fach: 'INF', jgst: 10, kurs: 'NTG'});
    expect(lehrplanUebersicht(lp)).toMatchObject({n: 2, lehrplan: 2, eigen: 0, std: 44});
    expect(lehrplanUebersicht(lp).titel[0]).toContain('Datenmodellierung');
    const eigen = [{id: 'x', fach: 'MUS', jgst: 7, titel: 'Rhythmus', lernbereich: '', std: 4, eigen: true}];
    expect(lehrplanUebersicht(eigen)).toMatchObject({n: 1, lehrplan: 0, eigen: 1, std: 4});
    expect(lehrplanUebersicht([])).toMatchObject({n: 0, lehrplan: 0, eigen: 0, std: 0});
  });
});

describe('lehrplanLage', () => {
  it('fehlt bei leerer Liste, da bei Lehrplanthemen und Altdaten, eigen nur bei eigenen Themen', () => {
    expect(lehrplanLage([])).toBe('fehlt');
    expect(lehrplanLage([{lehrplan: true}])).toBe('da');
    expect(lehrplanLage([{}])).toBe('da');
    expect(lehrplanLage([{eigen: true}])).toBe('eigen');
    expect(lehrplanLage([{eigen: true}, {lehrplan: true}])).toBe('da');
  });
});

describe('Selbst eingetragene Themen als Lehrplan', () => {
  const alt = {id: 'wr-9-1', fach: 'WR', jgst: 9, kurs: '', lernbereich: 'Lernbereich 1: Markt (ca. 10 Std.)', titel: 'Markt'};
  const eigen = [1, 2].map(i => ({id: 'eigen-' + i, eigen: true, fach: 'WR', jgst: 9, kurs: '', lernbereich: 'Eigene Themen', titel: 'T' + i, std: 4}));
  it('früher eingespielte Themen zählen als Lehrplan, nur „eigen“ als selbst eingetragen', () => {
    expect(istLehrplan(alt)).toBe(true); expect(istLehrplan(eigen[0])).toBe(false); expect(istLehrplan({...eigen[0], lehrplan: true})).toBe(true);
    expect(lehrplanUebersicht([alt, ...eigen])).toMatchObject({lehrplan: 1, eigen: 2});
    expect(lehrplanGruppen([alt, ...eigen])[0].eigen).toBe(2);
  });
  it('Übernehmen ändert nur die Kennzeichnung und behält die IDs', () => {
    const r = eigeneAlsLehrplan([alt, ...eigen, {...eigen[0], id: 'x', fach: 'D'}], 'WR|9|');
    expect(r.map(t => t.id)).toEqual(['eigen-1', 'eigen-2']);
    expect(r.every(t => t.lehrplan === true && !('eigen' in t) && t.std === 4)).toBe(true);
    expect(eigeneAlsLehrplan(r, 'WR|9|')).toEqual([]);
  });
});

describe('KI-Prompt für den Lehrplan', () => {
  it('nennt Fach, Jahrgangsstufe und Kursart und beschreibt das Format', () => {
    const p = lehrplanPrompt({fach: 'Informatik', jgst: 10, kurs: 'NTG'});
    expect(p).toContain('- Fach: Informatik'); expect(p).toContain('- Jahrgangsstufe: 10'); expect(p).toContain('Kursart bzw. Ausbildungsrichtung: NTG');
    expect(p).toContain('lehrplanplus.bayern.de'); expect(p).toContain('Lernbereich 1:'); expect(p).toContain('Inhalte zu den Kompetenzen');
  });
  it('lässt die Kursart „regulärer Unterricht“ weg und nie Platzhalter im Text', () => {
    expect(lehrplanPrompt({fach: 'Deutsch', jgst: 8, kurs: 'regulärer Unterricht'})).not.toContain('Kursart');
    const leer = lehrplanPrompt();
    expect(leer).not.toContain('eintragen]'); expect(leer).not.toContain('- Fach:'); expect(leer).not.toContain('- Jahrgangsstufe:');
  });
  it('das Beispiel im Prompt wird vom Programm selbst richtig gelesen', () => {
    const r = parseLehrplan(PROMPT_BEISPIEL);
    expect(r.map(x => [x.nr, x.titel, x.std])).toEqual([[1, 'Titel des ersten Lernbereichs', 20], [2, 'Titel des zweiten Lernbereichs', 12]]);
    expect(r[0].kompetenzen).toHaveLength(2); expect(r[0].inhalte).toHaveLength(2);

  });
});
