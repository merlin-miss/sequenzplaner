import {describe, expect, it} from 'vitest';
import {SYMBOLE, STANDARD_SYMBOL, faviconUrl, symbolHinweis, symbolId, symbolSetzenLeise, symbolSvg} from '../../src/core/symbol.js';

const KACHEL = '<rect x="104" y="104" width="816" height="816" rx="190" fill="#e0475b"/>';

describe('Symbole', () => {
  it('drei Symbole, Standard zuerst', () => {
    expect(SYMBOLE.map(s => [s.id, s.name])).toEqual([['pillen', 'Pillen'], ['strasse', 'Straße'], ['verlauf', 'Verlauf (klassisch)']]);
    expect(STANDARD_SYMBOL).toBe('pillen');
  });
  it('symbolId: unbekannte Werte fallen auf Pillen zurück', () => {
    for (const v of [undefined, null, '', 0, 7, 'quatsch', 'Pillen', {}, ['strasse']]) expect(symbolId(v)).toBe('pillen');
    expect(symbolId('strasse')).toBe('strasse');
    expect(symbolId('verlauf')).toBe('verlauf');
  });
  it('jedes SVG ist vollständig und hat viewBox 1024', () => {
    for (const s of SYMBOLE) { expect(s.svg).toMatch(/^<svg [^>]*viewBox="0 0 1024 1024"/); expect(s.svg.endsWith('</svg>')).toBe(true); }
  });
  it('Pillen: Farben, Punktgrößen und Kachel als erstes Element', () => {
    const svg = symbolSvg('pillen');
    expect(svg.indexOf(KACHEL)).toBe(svg.indexOf('>') + 1);
    for (const f of ['#fdf1f2', '#7a1420', '#f7b4bd']) expect(svg).toContain(f);
    expect(svg.match(/r="18"/g)).toHaveLength(3);
    expect(svg.match(/r="34"/g)).toHaveLength(2);
    expect(svg).toContain('stroke-width="46"');
  });
  it('Straße ist das Icon mit den Stationen 1 bis 4, Verlauf hat die Verlaufsfarben', () => {
    expect(symbolSvg('strasse')).toContain('>4</text>');
    expect(symbolSvg('verlauf')).toMatch(/#fb923c[\s\S]*#be185d/);
  });
  it('symbolSvg: unbekannte ID gibt Pillen', () => {
    expect(symbolSvg('quatsch')).toBe(symbolSvg('pillen'));
  });
  it('faviconUrl ist eine Data-URL mit dem SVG', () => {
    const u = faviconUrl('strasse');
    expect(u.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(u.slice('data:image/svg+xml,'.length))).toBe(symbolSvg('strasse'));
  });
});

describe('Hinweis unter der Auswahl', () => {
  it('Mac, Windows/Linux, Browser, Artifact', () => {
    expect(symbolHinweis('tauri', true)).toBe('Auf dem Mac ändert sich das Symbol im Dock, solange die App läuft. Im Finder und im Dock bei beendeter App bleibt das Symbol „Pillen“.');
    expect(symbolHinweis('tauri', false)).toBe('Das Symbol ändert sich im Fenster und in der Taskleiste, solange die App läuft. Die Programmdatei behält das Symbol „Pillen“.');
    expect(symbolHinweis('browser', false)).toBe('Gilt für das Symbol im Browser-Tab und in der Kopfzeile. Eine installierte Web-App behält das Symbol vom Installieren.');
    expect(symbolHinweis('claude', false)).toBe('Gilt für das Symbol in der Kopfzeile.');
  });
});

describe('symbolSetzenLeise', () => {
  it('ruft die Funktion auf und meldet true', async () => {
    const ids = [];
    expect(await symbolSetzenLeise(id => { ids.push(id); }, 'verlauf')).toBe(true);
    expect(ids).toEqual(['verlauf']);
  });
  it('fehlende Funktion, Fehler und abgelehntes Promise geben false, ohne zu werfen', async () => {
    expect(await symbolSetzenLeise(undefined, 'pillen')).toBe(false);
    expect(await symbolSetzenLeise(() => { throw new Error('x'); }, 'pillen')).toBe(false);
    expect(await symbolSetzenLeise(() => Promise.reject(new Error('x')), 'pillen')).toBe(false);
  });
});
