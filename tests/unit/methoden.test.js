import {describe, it, expect} from 'vitest';
import {methodenParsen, methodenAlsText, methodenNormieren} from '../../src/core/methoden.js';
import {readFileSync} from 'node:fs';
const METHODEN_INFORMATIK = readFileSync(new URL('../../docs/beispiele/methoden-informatik.md', import.meta.url), 'utf8');
import {sequenzPrompt} from '../../src/core/sequenz-prompt.js';

describe('Methoden einlesen', () => {
  it('Beispieldatei Informatik: 16 Methoden, Zeit steht als „Dauer“ in der Beschreibung, kein Zeitfeld', () => {
    const l = methodenParsen(METHODEN_INFORMATIK);
    expect(l).toHaveLength(16);
    expect(l[0].name).toBe('Interaktiver Einstieg (Quiz)');
    expect(l[0].beschreibung.split('\n')[0]).toBe('Dauer: 5–10 Min');
    expect(l[0].beschreibung).toContain('\nZweck: Vorwissen aktivieren');
    expect(l[0].beschreibung).toContain('\nLehrkraft: Bereitet die Fragen');
    expect(l.every(m => !('zeit' in m) && m.id && !/\*/.test(m.beschreibung))).toBe(true);
    expect(l.find(m => m.name === 'SCRUM').beschreibung).toContain('Dauer: 1–2 Wochen pro Sprint');
    expect(l.find(m => m.name === 'PRIMM').beschreibung).toContain('(1) Predict: Die Lernenden');
  });
  it('Tabelle mit zwei Spalten, JSON und Zeilen', () => {
    expect(methodenParsen('| Methode | Beschreibung |\n|---|---|\n| Blitzlicht | Alle sagen kurz etwas |').map(m => [m.name, m.beschreibung])).toEqual([['Blitzlicht', 'Alle sagen kurz etwas']]);
    expect(methodenParsen('[{"name": "Quiz", "zeit": "5 Min", "beschreibung": "Fragen"}]')[0].beschreibung).toBe('Dauer: 5 Min\nFragen');
    expect(methodenParsen('Gruppenpuzzle: Teilthemen arbeitsteilig\nKugellager').map(m => m.name)).toEqual(['Gruppenpuzzle', 'Kugellager']);
    expect(methodenParsen('')).toEqual([]);
    expect(methodenParsen('{kaputt')).toEqual([]);
  });
  it('als Text und Normieren', () => {
    const t = methodenAlsText([{name: 'PRIMM', beschreibung: 'Dauer: 20 Min\nLesen'}, {name: 'Quiz', beschreibung: ''}]);
    expect(t).toBe('PRIMM\nDauer: 20 Min\nLesen\n\nQuiz');
    expect(methodenNormieren('Freitext bleibt')).toBe('Freitext bleibt');
    expect(methodenNormieren('| Methode | Zeit | Beschreibung |\n|---|---|---|\n| Quiz | 5 Min | **Zweck:** Test |')).toBe('Quiz\nDauer: 5 Min\nZweck: Test');
    expect(methodenNormieren('{kaputt')).toBe('{kaputt');
  });
});

describe('sequenzPrompt mit Methoden', () => {
  const d = {fach: 'Informatik', jgst: 10, einheiten: [{datum: 'Di, 15.9. 4. Std.'}]};
  it('Abschnitt METHODEN nur mit Methoden', () => {
    const t = sequenzPrompt({...d, methoden: 'PRIMM\nDauer: 20–30 Min\nZweck: Lesen'});
    expect(t).toContain('METHODEN'); expect(t).toContain('PRIMM\nDauer: 20–30 Min'); expect(t).toContain('Verwende nur Methoden aus dieser Liste');
    expect(sequenzPrompt(d)).not.toContain('METHODEN'); expect(sequenzPrompt({...d, methoden: ''})).not.toContain('METHODEN');
  });
});
