/* Farbschema der Planung: feste Farben, Themenpalette, stabile Zuordnung, Dunkelmodus */
import {describe, it, expect} from 'vitest';
import {FEST, PALETTE, aufhellen, farbZuordnung, farbeCss, themenFarbe, themenReihenfolge} from '../../src/core/planung-farben.js';

describe('feste Farben', () => {
  it('Kurzarbeit/Stegreif Orange, Schulaufgabe Violett, Übung kräftiges Gelb (Balken und Tags nach Profil)', () => {
    expect(FEST.ka.hell).toBe('#f08c2e');
    expect(FEST.ka.tag).toEqual({bg: '#fff3d6', text: '#8a5a00', bgD: '#3a3018', textD: '#f2c46b'});
    expect(FEST.sa.hell).toBe('#5b4fd6');
    expect(FEST.sa.tag.bg).toBe('#efeafc');
    expect(FEST.sa.tag.text).toBe('#5b4fd6');
    expect(FEST.ueb.hell).toBe('#f6d24a');
    expect(FEST.ueb.tag.bg).toBe('#fbf3c4');
    expect(FEST.ueb.tag.text).toBe('#6b5300');
  });
  it('Puffer schraffiert, Ferien flach ohne Schraffur, Feiertag lila schraffiert; Ausfall lila; Leistungsnachweis-Zeile Akzent-Soft', () => {
    expect(FEST.puffer.muster).toEqual(['#e8dfe1', '#f3f1f1']);
    expect(FEST.puffer.rahmen).toBe('#e8dfe1');
    expect(FEST.ferien.flach).toBe('#f3efed');
    expect(FEST.ferien.text).toBe('#6b5f63');
    expect(FEST.feiertag.muster).toEqual(['#e4dcf7', '#f3effc']);
    expect(FEST.feiertag.text).toBe('#5b4fd6');
    expect(FEST.ausfall.hell).toBe('#c9b8ea');
    expect(FEST.lnZeile).toBe('#fdeef0');
  });
  it('die Themenpalette enthält keine festen Farben und kein Grau; Flieder ist durch Himmelblau ersetzt', () => {
    const fest = [FEST.ka.hell, FEST.sa.hell, FEST.ueb.hell, FEST.ausfall.hell, FEST.ka.tag.bg, FEST.sa.tag.bg, FEST.ueb.tag.bg, ...FEST.puffer.muster, ...FEST.feiertag.muster, FEST.ferien.flach];
    for (const c of PALETTE) expect(fest).not.toContain(c);
    expect(PALETTE).toEqual(['#e0475b', '#2a9d8f', '#2f5f8f', '#6f9e3d', '#b07d4f', '#5a7d8c', '#c2588e', '#3d8fb5']);
    expect(PALETTE).not.toContain('#8c6fbf');
  });
});

describe('Dunkelmodus', () => {
  it('hellt eine Farbe um ca. 10 % auf', () => {
    expect(aufhellen('#e0475b')).toBe('#e3596b');
    expect(aufhellen('#000000')).toBe('#1a1a1a');
  });
  it('CSS: light-dark() mit Hell- und Dunkelwert, Deckkraft als Alpha-Anteil', () => {
    expect(farbeCss('#e0475b')).toBe('light-dark(#e0475b, #e3596b)');
    expect(farbeCss('#e0475b', 0.15)).toBe('light-dark(#e0475b26, #e3596b26)');
    expect(farbeCss('#e0475b', 0.7)).toBe('light-dark(#e0475bb3, #e3596bb3)');
  });
});

describe('Themenfarbe nach Nummer', () => {
  it('Nummern 0 bis 7 nutzen die acht Farben in Reihenfolge, voll deckend', () => {
    for (let i = 0; i < 8; i++) {
      const f = themenFarbe(i);
      expect(f.hex).toBe(PALETTE[i]);
      expect(f.deckkraft).toBe(1);
    }
  });
  it('ab dem 9. Thema (Nummer 8) wiederholt sich die Palette mit 70 % Deckkraft', () => {
    expect(themenFarbe(8).hex).toBe(PALETTE[0]);
    expect(themenFarbe(8).deckkraft).toBe(0.7);
    expect(themenFarbe(9).hex).toBe(PALETTE[1]);
    expect(themenFarbe(9).voll).toBe(farbeCss(PALETTE[1], 0.7));
  });
  it('Unterrichts-Tag: Hintergrund aus der Tabelle, im Dunkelmodus 20 % Themenfarbe, Schrift heller', () => {
    const f = themenFarbe(2);
    expect(f.tag.bg).toBe('light-dark(#e4ecf6, color-mix(in srgb, #2f5f8f 20%, #221a1f))');
    expect(f.tag.text).toBe(`light-dark(#2f5f8f, ${aufhellen('#2f5f8f', 0.35)})`);
  });
});

describe('stabile Zuordnung der Themen', () => {
  it('neue Themen bekommen die Nummern in der Reihenfolge ihres ersten Vorkommens', () => {
    expect(farbZuordnung({}, ['datenmod', 'oom', 'db'])).toEqual({datenmod: 0, oom: 1, db: 2});
  });
  it('bestehende Zuordnungen bleiben, auch wenn die Reihenfolge sich ändert', () => {
    const alt = {oom: 0, datenmod: 1};
    expect(farbZuordnung(alt, ['datenmod', 'db', 'oom'])).toEqual({oom: 0, datenmod: 1, db: 2});
  });
  it('ein neues Thema bekommt die kleinste freie Farbe, auch wenn eine Lücke entstanden ist', () => {
    expect(farbZuordnung({a: 0, b: 2}, ['c'])).toEqual({a: 0, b: 2, c: 1});
  });
  it('die Eingabe wird nicht verändert', () => {
    const alt = {a: 0};
    farbZuordnung(alt, ['b']);
    expect(alt).toEqual({a: 0});
  });
  it('Reihenfolge des ersten Vorkommens aus den Stunden, nur Unterricht, ohne Wiederholung', () => {
    const zeilen = [
      {it: {typ: 'stoff', themaId: 'oom'}},
      {it: {typ: 'uebung', themaId: 'oom'}},
      {it: {typ: 'sa', themaId: ''}},
      {it: {typ: 'stoff', themaId: 'datenmod'}},
      {it: {typ: 'stoff', themaId: 'oom'}},
      {it: null},
    ];
    expect(themenReihenfolge(zeilen)).toEqual(['oom', 'datenmod']);
  });
});
