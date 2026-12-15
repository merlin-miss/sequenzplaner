/* Layout-Verträge: eine Inhaltsbreite für alle Seiten, Kennzahl-Karten nach dem Entwurf, Klassenfilter im Inhalt.
   Gemessen wird im Browser (npm run test:smoke); hier wird die Stylesheet-Quelle geprüft. */
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

const css = readFileSync(new URL('../../src/styles/app.css', import.meta.url), 'utf-8');
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf-8');
/* Eine Regel als Text: Selektor { Deklarationen } (ohne Kommentare) */
const regel = sel => {
  const ohne = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const m = ohne.split('}').map(r => r.trim()).find(r => r.split('{')[0].trim() === sel);
  return m ? m.split('{')[1] : null;
};

describe('Inhaltsbreite', () => {
  it('Container: Breite und Seitenrand kommen aus je einer Variablen', () => {
    expect(regel('.wrap')).toMatch(/max-width:var\(--inhalt-max\)/);
    expect(regel('.wrap')).toMatch(/padding-inline:var\(--inhalt-seite\)/);
    expect(css).toMatch(/:root\{--inhalt-max:1600px;--inhalt-seite:clamp\(16px,3vw,48px\)\}/);
  });
  it('keine Seite setzt eine eigene Breite am Container', () => {
    expect(css).not.toMatch(/#v-[a-z]+ \.wrap\{[^}]*max-width/);
    expect(css).not.toMatch(/#v-[a-z]+ \.wrap\{[^}]*padding-inline/);
  });
  it('jede Seite nutzt den gemeinsamen Container', () => {
    for (const v of ['woche', 'stundenplan', 'planung', 'kalender', 'einrichtung']) {
      expect(html).toMatch(new RegExp(`id="v-${v}"><div class="wrap`));
    }
  });
});

describe('Kennzahl-Karten', () => {
  it('Grid: gleich breite Spalten, eine je Karte (Woche drei), Abstand 16 px', () => {
    expect(regel('.kennzahlen')).toMatch(/grid-template-columns:repeat\(var\(--kz-spalten,3\),minmax\(0,1fr\)\)/);
    expect(regel('.kennzahlen')).toMatch(/gap:16px/);
  });
  it('Karte: weiß bzw. Karte-Token, Rahmen, Radius 16 px, Innenabstand 16/18 px', () => {
    expect(regel('.kz')).toMatch(/background:var\(--card\)/);
    expect(regel('.kz')).toMatch(/border:1px solid var\(--line\)/);
    expect(regel('.kz')).toMatch(/border-radius:16px/);
    expect(regel('.kz')).toMatch(/padding:16px 18px/);
  });
  it('Akzentkante 3 px: neutral mit Linienfarbe, mit Akzent nur bei .kz-kante', () => {
    expect(regel('.kz::before')).toMatch(/width:3px/);
    expect(regel('.kz::before')).toMatch(/background:var\(--line\)/);
    expect(regel('.kz.kz-kante::before')).toMatch(/background:var\(--accent\)/);
  });
  it('Zahl: 26 px, Gewicht 700, Tabellenziffern, Textfarbe; Akzentzahl nur bei b.kz-zahl', () => {
    expect(regel('.kz b')).toMatch(/font-size:26px/);
    expect(regel('.kz b')).toMatch(/font-weight:700/);
    expect(regel('.kz b')).toMatch(/font-variant-numeric:tabular-nums/);
    expect(regel('.kz b')).toMatch(/color:var\(--ink\)/);
    expect(regel('.kz b.kz-zahl')).toMatch(/color:var\(--accent\)/);
  });
  it('Beschriftung 12 px in Muted-Farbe', () => {
    expect(regel('.kz span')).toMatch(/font-size:12px/);
    expect(regel('.kz span')).toMatch(/color:var\(--mut\)/);
  });
  it('Mobil einspaltig, und keine Zusatzfarben mehr in den Kennzahlen', () => {
    expect(css).toMatch(/@media\(max-width:640px\)\{\.kennzahlen\{grid-template-columns:minmax\(0,1fr\)\}\}/);
    expect(css).not.toMatch(/\.stat:nth-child/);
    expect(css).not.toMatch(/\.stat\.offen/);
  });
  it('Woche, Stundenplan und Planung nutzen die Komponente, die Kopfzeile stapelt Titel und Karten', () => {
    for (const id of ['wStats', 'spStats', 'sqStats']) expect(html).toMatch(new RegExp(`class="kennzahlen" id="${id}"`));
    expect(html).toMatch(/class="head neu" id="spHead"/);
    expect(html).toMatch(/class="head neu" id="sqHead"/);
  });
});

describe('Klassenfilter', () => {
  it('Chips: 13 px, Innenabstand 6/14 px, Radius 999 px, Abstand 8 px', () => {
    expect(regel('.kwahl')).toMatch(/gap:8px/);
    expect(regel('.kwahl .chip')).toMatch(/font-size:13px/);
    expect(regel('.kwahl .chip')).toMatch(/padding:6px 14px/);
    expect(regel('.chip')).toMatch(/border-radius:999px/);
  });
  it('Aktiver Chip: Akzentfläche mit Gewicht 600, inaktiv Kartenfläche mit Linie', () => {
    expect(regel('.chip[aria-pressed=true]')).toMatch(/background:var\(--accent\)/);
    expect(regel('.kwahl .chip[aria-pressed=true]')).toMatch(/font-weight:600/);
    expect(regel('.chip')).toMatch(/background:var\(--card\)/);
    expect(regel('.chip')).toMatch(/border:1px solid var\(--line\)/);
  });
  it('Abstand unter den Chips bis zum Seitentitel: 20 px', () => {
    expect(regel('.kwahl')).toMatch(/margin:0 0 20px/);
  });
  it('Die Klassenwahl sitzt im Inhalt: keine Kopfzeile „Klasse“ mehr, überall dieselbe Komponente', () => {
    expect(html).not.toMatch(/id="ctxRow"/);
    expect(html).not.toMatch(/id="kChips"/);
    expect(html).not.toMatch(/>Klasse<\/span>/);
    expect(css).not.toMatch(/\.ctx\b/);
    for (const id of ['wKlassen', 'spKlassen', 'sqKlassen', 'kKlassen']) expect(html).toMatch(new RegExp(`id="${id}"`));
  });
});
