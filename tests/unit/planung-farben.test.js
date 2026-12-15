/* Farbschema der Planung: feste Farben, Themenpalette, stabile Zuordnung, Dunkelmodus */
import {describe, it, expect} from 'vitest';
import {FEST, PALETTE, aufhellen, farbZuordnung, farbeCss, themenFarbe, themenReihenfolge} from '../../src/core/planung-farben.js';

describe('feste Farben', () => {
  it('Kurzarbeit/Stegreif und Übung amber, Schulaufgabe violett (Entwurf: Hell- und Dunkel-Werte)', () => {
    expect(FEST.ka.hell).toBe('#fff3d6');
    expect(FEST.ka.dunkel).toBe('#3a3018');
    expect(FEST.ka.tag).toEqual({bg: '#fff3d6', text: '#8a5a00', bgD: '#3a3018', textD: '#f2c46b'});
    expect(FEST.sa.hell).toBe('#7c5cd6');
    expect(FEST.sa.tag).toEqual({bg: '#efeafc', text: '#7c5cd6', bgD: '#2b2440', textD: '#a992f0'});
    expect(FEST.ueb.tag).toEqual(FEST.ka.tag);
  });
  it('Puffer, Ferien und Feiertag: Schraffur-Muster; Ausfall lila; Leistungsnachweis-Zeile Akzent-Soft', () => {
    expect(FEST.puffer.muster).toEqual(['#e8dfe1', '#f3f1f1']);
    expect(FEST.puffer.rahmen).toBe('#e8dfe1');
    expect(FEST.ferien.muster).toEqual(['#e8dfe1', '#f3f1f1']);
    expect(FEST.feiertag.muster).toEqual(['#c9b8ea', '#ece5f8']);
    expect(FEST.ausfall.hell).toBe('#c9b8ea');
    expect(FEST.lnZeile).toBe('#fdeef0');
  });
  it('die Themenpalette enthält keine festen Farben und kein Grau', () => {
    const fest = [FEST.ka.hell, FEST.sa.hell, FEST.ueb.hell, FEST.ausfall.hell, FEST.ka.tag.bg, FEST.sa.tag.bg];
    for (const c of PALETTE) expect(fest).not.toContain(c);
    expect(PALETTE).toEqual(['#e0475b', '#2a9d8f', '#4a6fa5', '#8e5ea2', '#6f9e3d', '#b07d4f']);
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
  it('Nummern 0 bis 5 nutzen die Palette in Reihenfolge, voll deckend', () => {
    for (let i = 0; i < 6; i++) {
      const f = themenFarbe(i);
      expect(f.hex).toBe(PALETTE[i]);
      expect(f.deckkraft).toBe(1);
    }
  });
  it('ab dem 7. Thema (Nummer 6) wiederholt sich die Palette mit 70 % Deckkraft', () => {
    expect(themenFarbe(6).hex).toBe(PALETTE[0]);
    expect(themenFarbe(6).deckkraft).toBe(0.7);
    expect(themenFarbe(7).hex).toBe(PALETTE[1]);
    expect(themenFarbe(7).voll).toBe(farbeCss(PALETTE[1], 0.7));
  });
  it('Unterrichts-Tag: Hintergrund mit 15 % Deckkraft, Text voll', () => {
    const f = themenFarbe(2);
    expect(f.tag.bg).toBe(farbeCss(PALETTE[2], 0.15));
    expect(f.tag.text).toBe(farbeCss(PALETTE[2]));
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
