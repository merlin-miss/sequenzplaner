/* Die zentralen Farbtokens (Hell und Dunkel) müssen den verbindlichen Werten entsprechen. */
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

const css = readFileSync(new URL('../../src/styles/app.css', import.meta.url), 'utf8');
const wert = name => {
  const m = css.match(new RegExp(`${name}:light-dark\\((#[0-9a-fA-F]{6}),(#[0-9a-fA-F]{6})\\)`));
  return m ? {hell: m[1].toLowerCase(), dunkel: m[2].toLowerCase()} : null;
};

const SOLL = {
  '--bg': ['#f6f3f2', '#171214'],
  '--card': ['#ffffff', '#221a1f'],
  '--ink': ['#1d1418', '#f5eef0'],
  '--mut': ['#6b5f63', '#a79a9f'],
  '--line': ['#e8dfe1', '#382d33'],
  '--pan': ['#f3f1f1', '#2a2226'],
  '--blue': ['#e0475b', '#ff6b7c'],
  '--accent': ['#e0475b', '#ff6b7c'],
};

describe('Farbtokens des Themes', () => {
  for (const [name, [hell, dunkel]] of Object.entries(SOLL)) {
    it(`${name} ist ${hell} (Hell) und ${dunkel} (Dunkel)`, () => {
      expect(wert(name)).toEqual({hell, dunkel});
    });
  }
  it('Akzent-Soft ist #fdeef0 (Hell) und #3a2026 (Dunkel)', () => {
    expect(css).toMatch(/--soft:light-dark\(#fdeef0,#3a2026\)/);
  });
  it('die Einrichtung übernimmt die globalen Tokens, keine eigenen Kopien', () => {
    expect(css).toMatch(/#v-einrichtung\{--ebg:var\(--bg\);--ecard:var\(--card\);/);
    expect(css).toMatch(/--eakz:var\(--accent\)/);
  });
});
