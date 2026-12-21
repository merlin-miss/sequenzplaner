import {describe, expect, it} from 'vitest';
import {konfiguratorPrompt, methodenId, parseStundenKi, phasenAusKi, zeitPruefung, PHASEN_FORMAT} from '../../src/core/stunden-ki.js';
import {phasenBereinigen} from '../../src/core/stunde.js';

const phase = (name, minuten, extra = {}) => ({name, minuten, sozialform: 'Plenum', ziel: 'Ziel ' + name, methode: 'Methode', ablauf: ['Schritt 1', 'Schritt 2'], material: 'Beamer', ergebnis: 'Tafel', ...extra});
const antwort = obj => 'Hier ist der Vorschlag:\n```json\n' + JSON.stringify(obj, null, 2) + '\n```\nViel Erfolg!';
const gueltig = {phasen: [phase('Einstieg', 10), phase('Erarbeitung', 35), phase('Übung', 30), phase('Sicherung', 15)]};

describe('konfiguratorPrompt', () => {
  const basis = {fach: 'Informatik', jgst: 10, thema: 'Relationale Datenbanken', lehrplanThema: 'Datenbanken', gesamt: 90, ideen: 'Start mit einem kaputten Beispiel', methoden: 'PRIMM: Predict, Run, Investigate, Modify, Make'};
  it('enthält Fach, Jahrgang, Thema, Gesamtzeit, Ideen und Methoden-Datei', () => {
    const t = konfiguratorPrompt(basis);
    expect(t).toContain('- Fach: Informatik');
    expect(t).toContain('- Jahrgangsstufe: 10');
    expect(t).toContain('- Thema der Stunde: Relationale Datenbanken');
    expect(t).toContain('- Lehrplanthema: Datenbanken');
    expect(t).toContain('- Gesamtzeit der Stunde: 90 Minuten');
    expect(t).toContain('Start mit einem kaputten Beispiel');
    expect(t).toContain('PRIMM: Predict, Run, Investigate, Modify, Make');
    expect(t).toContain('METHODEN-DATEI INFORMATIK');
  });
  it('verlangt genau ein JSON-Objekt im Codeblock mit dem festen Format', () => {
    const t = konfiguratorPrompt(basis);
    expect(t).toContain('genau ein JSON-Objekt in genau einem Codeblock');
    expect(t).toContain(PHASEN_FORMAT);
    for (const feld of ['"name"', '"minuten"', '"sozialform"', '"ziel"', '"methode"', '"ablauf"', '"material"', '"ergebnis"']) expect(t).toContain(feld);
  });
  it('ohne Methoden-Datei und ohne Ideen bleibt der Prompt vollständig', () => {
    const t = konfiguratorPrompt({fach: 'Informatik', jgst: 10, thema: 'X', gesamt: 45, ideen: '', methoden: ''});
    expect(t).not.toContain('METHODEN-DATEI');
    expect(t).toContain('(keine Angabe)');
    expect(t).not.toContain('Lehrplanthema');
    expect(t).toContain('- Gesamtzeit der Stunde: 45 Minuten');
  });
  it('methodenId ist je Fach eindeutig', () => {
    expect(methodenId('Ph')).toBe('methode-Ph');
    expect(methodenId('Ph')).not.toBe(methodenId('Inf'));
  });
});

describe('parseStundenKi', () => {
  it('liest ein gültiges JSON aus dem Codeblock', () => {
    const r = parseStundenKi(antwort(gueltig));
    expect(r.fehler).toEqual([]);
    expect(r.phasen.map(p => p.name)).toEqual(['Einstieg', 'Erarbeitung', 'Übung', 'Sicherung']);
  });
  it('Codeblock ohne Sprachangabe wird auch gelesen', () => {
    const r = parseStundenKi('```\n' + JSON.stringify(gueltig) + '\n```');
    expect(r.fehler).toEqual([]);
    expect(r.phasen).toHaveLength(4);
  });
  it('fehlendes Feld wird in Klartext gemeldet', () => {
    const p = phase('Einstieg', 10); delete p.ablauf;
    const r = parseStundenKi(antwort({phasen: [phase('Einstieg', 10), p]}));
    expect(r.phasen).toEqual([]);
    expect(r.fehler).toEqual(["Phase 2: Feld 'ablauf' fehlt"]);
  });
  it('umbenannte Felder gelten als fehlend', () => {
    const p = phase('Einstieg', 10); p.minutes = p.minuten; delete p.minuten;
    const r = parseStundenKi(antwort({phasen: [p]}));
    expect(r.fehler).toContain("Phase 1: Feld 'minuten' fehlt");
  });
  it('kaputtes JSON wird nicht übernommen', () => {
    const r = parseStundenKi('```json\n{"phasen":[{"name":"Einstieg",}]\n```');
    expect(r.phasen).toEqual([]);
    expect(r.fehler[0]).toMatch(/nicht lesbar/);
  });
  it('ohne Codeblock gibt es eine Meldung', () => {
    const r = parseStundenKi(JSON.stringify(gueltig));
    expect(r.phasen).toEqual([]);
    expect(r.fehler[0]).toMatch(/Kein Codeblock/);
  });
  it('zwei Codeblöcke: nur der erste zählt', () => {
    const text = '```json\n' + JSON.stringify({phasen: [phase('Erster', 45)]}) + '\n```\n\n```json\n' + JSON.stringify({phasen: [phase('Zweiter', 45)]}) + '\n```';
    const r = parseStundenKi(text);
    expect(r.fehler).toEqual([]);
    expect(r.phasen.map(p => p.name)).toEqual(['Erster']);
  });
  it('Minuten müssen ganze Vielfache von 5 sein', () => {
    const r = parseStundenKi(antwort({phasen: [phase('Einstieg', 7)]}));
    expect(r.fehler).toEqual(["Phase 1: Feld 'minuten' muss ein Vielfaches von 5 sein"]);
  });
  it('leere Liste und falscher Typ werden gemeldet', () => {
    expect(parseStundenKi(antwort({phasen: []})).fehler).toEqual(['Die Liste „phasen“ ist leer.']);
    expect(parseStundenKi(antwort({phasen: 'x'})).fehler).toEqual(['Feld „phasen“ fehlt oder ist keine Liste.']);
    expect(parseStundenKi(antwort({phasen: [phase('Einstieg', 10, {ablauf: 'ein Text'})]})).fehler).toEqual(["Phase 1: Feld 'ablauf' muss eine Liste von Texten sein"]);
  });
});

describe('zeitPruefung', () => {
  const min = (...m) => m.map((x, i) => ({name: 'P' + i, minuten: x}));
  it('passende Summe ist ok', () => {
    const z = zeitPruefung(min(10, 35, 30, 15), 90);
    expect(z.ok).toBe(true);
    expect(z.diff).toBe(0);
    expect(z.zeile).toBe('Summe: 10 + 35 + 30 + 15 = 90 Min.');
    expect(z.status).toMatch(/^✓ 4 Phasen erkannt/);
  });
  it('zu viel', () => {
    const z = zeitPruefung(min(10, 40, 30, 15), 90);
    expect(z.ok).toBe(false);
    expect(z.diff).toBe(5);
    expect(z.status).toBe('Zu viel: 95 statt 90 Min. (+5 Min.)');
  });
  it('zu wenig', () => {
    const z = zeitPruefung(min(10, 30, 30, 15), 90);
    expect(z.ok).toBe(false);
    expect(z.diff).toBe(-5);
    expect(z.status).toBe('Zu wenig: 85 statt 90 Min. (−5 Min.)');
  });
});

describe('phasenAusKi', () => {
  it('übernimmt Ablauf als Zeilen und behält die Zusatzfelder', () => {
    let n = 0;
    const [p] = phasenAusKi([phase('  Einstieg ', 10, {ablauf: ['Eins', ' ', 'Zwei']})], () => 'id' + ++n);
    expect(p).toMatchObject({id: 'id1', name: 'Einstieg', min: 10, text: 'Eins\nZwei', sozialform: 'Plenum', ziel: 'Ziel Einstieg', methode: 'Methode', material: 'Beamer', ergebnis: 'Tafel'});
  });
  it('phasenBereinigen lässt die Zusatzfelder stehen', () => {
    const [p] = phasenBereinigen(phasenAusKi([phase('Einstieg', 12)], () => 'x'));
    expect(p.min).toBe(10);
    expect(p.ziel).toBe('Ziel Einstieg');
    expect(p.ergebnis).toBe('Tafel');
  });
});
