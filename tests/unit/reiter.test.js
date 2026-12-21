/* Reiterleiste der Einrichtung: eine Komponente, feste Reihenfolge, genau ein aktiver Reiter */
import {readFileSync} from 'node:fs';
import {describe, it, expect} from 'vitest';
import {reiterHtml} from '../../src/ui/reiter.js';
import {EIN} from '../../src/ui/helfer.js';

/* Ohne DOM-Umgebung: Markup als Text prüfen */
const tabs = html => [...html.matchAll(/<button class="etab" role="tab" data-act="ein" data-v="([^"]+)" aria-selected="(true|false)">([^<]+)<\/button>/g)].map(m => ({v: m[1], sel: m[2] === 'true', n: m[3]}));

describe('Reiterleiste', () => {
  it('Reihenfolge und Beschriftung: Klassen | Leistungsnachweise | Schuljahr und Ferien | Fächer und Lehrplan | Operatoren | Methoden | Sonstiges', () => {
    const t = tabs(reiterHtml(EIN, 'klassen'));
    expect(t.map(x => x.n)).toEqual(['Klassen', 'Leistungsnachweise', 'Schuljahr und Ferien', 'Fächer und Lehrplan', 'Operatoren', 'Methoden', 'Sonstiges']);
    expect(t.map(x => x.v)).toEqual(['klassen', 'ln', 'sj', 'lehrplan', 'operatoren', 'methoden', 'sonst']);
  });
  it('jeder Reiter ist ein Button mit role="tab"', () => {
    const html = reiterHtml(EIN, 'ln');
    expect((html.match(/<button /g) || []).length).toBe(7);
    expect((html.match(/role="tab"/g) || []).length).toBe(7);
  });
  it('genau der Reiter der aktiven Seite ist aria-selected="true"', () => {
    for (const [k] of EIN) {
      const t = tabs(reiterHtml(EIN, k));
      expect(t.filter(x => x.sel).map(x => x.v)).toEqual([k]);
    }
  });
  it('unbekannter Zustand: kein Reiter ist ausgewählt', () => {
    expect(tabs(reiterHtml(EIN, 'gibt-es-nicht')).some(x => x.sel)).toBe(false);
  });
  it('Beschriftungen werden escaped', () => {
    expect(reiterHtml([['x', '<b>Fach</b>']], 'x')).toContain('&lt;b&gt;Fach&lt;/b&gt;');
  });
});

/* Stylesheet: Werte nach dem Entwurf (Abstände, Linien, Schrift, aktiver Reiter) */
const css = readFileSync(new URL('../../src/styles/app.css', import.meta.url), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
const regel = sel => {
  const m = css.split('}').map(r => r.trim()).find(r => r.split('{')[0].trim() === sel);
  return m ? m.split('{')[1] : null;
};

describe('Reiterleiste: Styles nach dem Entwurf', () => {
  it('Container: Abstand 28 px zwischen Reitern, Zeilenumbruch, 1 px Linie, 28 px nach unten', () => {
    const r = regel('.etabs');
    expect(r).toMatch(/flex-wrap:wrap/);
    expect(r).toMatch(/gap:28px/);
    expect(r).toMatch(/border-bottom:1px solid var\(--eline\)/);
    expect(r).toMatch(/margin-bottom:28px/);
  });
  it('Linienfarbe ist #e8dfe1 (Token --line)', () => {
    expect(css).toMatch(/--line:light-dark\(#e8dfe1,#382d33\)/);
  });
  it('Reiter: 17 px, Gewicht 400, Innenabstand oben 10 / unten 12 / seitlich 0, kein Rahmen, transparent, Zeiger', () => {
    const r = regel('.etab');
    expect(r).toMatch(/font-size:17px/);
    expect(r).toMatch(/font-weight:400/);
    expect(r).toMatch(/padding:10px 0 12px/);
    expect(r).toMatch(/border:0/);
    expect(r).toMatch(/background:transparent/);
    expect(r).toMatch(/cursor:pointer/);
    expect(r).toMatch(/color:var\(--emut\)/);
  });
  it('Textfarbe ist #6b5f63 (Token --mut)', () => {
    expect(css).toMatch(/--mut:light-dark\(#6b5f63,#a79a9f\)/);
  });
  it('Unterstrich: 3 px, transparent im Ruhezustand, -1 px nach unten auf der Containerlinie', () => {
    const r = regel('.etab');
    expect(r).toMatch(/border-bottom:3px solid transparent/);
    expect(r).toMatch(/margin-bottom:-1px/);
  });
  it('aktiver Reiter: Textfarbe #1d1418, Gewicht 600, 3 px Akzentkante', () => {
    const r = regel('.etab[aria-selected=true]');
    expect(r).toMatch(/color:var\(--etext\)/);
    expect(r).toMatch(/font-weight:600/);
    expect(r).toMatch(/border-bottom-color:var\(--eakz\)/);
    expect(css).toMatch(/--etext:var\(--ink\)/);
    expect(css).toMatch(/--ink:light-dark\(#1d1418,#f5eef0\)/);
  });
  it('Akzent ist #e0475b, im Dark Mode #ff6b7c', () => {
    expect(css).toMatch(/--accent:light-dark\(#e0475b,#ff6b7c\)/);
    expect(css).toMatch(/--eakz:var\(--accent\)/);
  });
  it('Reiter brechen unter 560 px um, die Schrift bleibt 17 px', () => {
    expect(regel('.etabs')).toMatch(/flex-wrap:wrap/);
    const medien = css.match(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g) || [];
    expect(medien.some(m => m.includes('.etab'))).toBe(false);
  });
});
