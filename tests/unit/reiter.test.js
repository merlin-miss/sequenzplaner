/* Reiterleiste der Einrichtung: eine Komponente, feste Reihenfolge, genau ein aktiver Reiter */
import {describe, it, expect} from 'vitest';
import {reiterHtml} from '../../src/ui/reiter.js';
import {EIN} from '../../src/ui/helfer.js';

/* Ohne DOM-Umgebung: Markup als Text prüfen */
const tabs = html => [...html.matchAll(/<button class="etab" role="tab" data-act="ein" data-v="([^"]+)" aria-selected="(true|false)">([^<]+)<\/button>/g)].map(m => ({v: m[1], sel: m[2] === 'true', n: m[3]}));

describe('Reiterleiste', () => {
  it('Reihenfolge und Beschriftung: Klassen | Leistungsnachweise | Schuljahr und Ferien | Fächer und Lehrplan', () => {
    const t = tabs(reiterHtml(EIN, 'klassen'));
    expect(t.map(x => x.n)).toEqual(['Klassen', 'Leistungsnachweise', 'Schuljahr und Ferien', 'Fächer und Lehrplan']);
    expect(t.map(x => x.v)).toEqual(['klassen', 'ln', 'sj', 'lehrplan']);
  });
  it('jeder Reiter ist ein Button mit role="tab"', () => {
    const html = reiterHtml(EIN, 'ln');
    expect((html.match(/<button /g) || []).length).toBe(4);
    expect((html.match(/role="tab"/g) || []).length).toBe(4);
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
