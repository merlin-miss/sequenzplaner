/* Farbschema der Planung nach Farbprofil: feste Typfarben, Themenpalette, Speicherung pro Thema, Kontrast, Dunkelmodus */
import {describe, it, expect} from 'vitest';
import {FEST, PALETTE, PALETTE_TAG, aufhellen, farbeCss, farbenNachholenWerte, naechsteFarbe, themenFarbe} from '../../src/core/planung-farben.js';

/* WCAG-Kontrast zweier Hex-Farben */
const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const kontrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('feste Typfarben (gelten in allen Planungen)', () => {
  it('Kurzarbeit/Stegreif: Balken #f08c2e, Tag #fff3d6 mit Schrift #8a5a00', () => {
    expect(FEST.ka.hell).toBe('#f08c2e');
    expect(FEST.ka.tag).toMatchObject({bg: '#fff3d6', text: '#8a5a00'});
  });
  it('Schulaufgabe: Balken #5b4fd6, Tag #efeafc mit Schrift #5b4fd6', () => {
    expect(FEST.sa.hell).toBe('#5b4fd6');
    expect(FEST.sa.tag).toMatchObject({bg: '#efeafc', text: '#5b4fd6'});
  });
  it('Übung: Balken und Tag #f6d24a, Schrift #3d3300', () => {
    expect(FEST.ueb.hell).toBe('#f6d24a');
    expect(FEST.ueb.tag).toMatchObject({bg: '#f6d24a', text: '#3d3300'});
  });
  it('Puffer: Balken schraffiert aus #e8dfe1 und #f3f1f1; Tag ohne Füllung, grauer Rand und graue Schrift #6b5f63', () => {
    expect(FEST.puffer.muster).toEqual(['#e8dfe1', '#f3f1f1']);
    expect(FEST.puffer.rahmen).toBe('#e8dfe1');
    expect(FEST.puffer.text).toBe('#6b5f63');
    expect(FEST.puffer.tag).toBeUndefined();
  });
  it('Ferien: flache Fläche #f3efed mit Schrift #6b5f63, ohne Schraffur', () => {
    expect(FEST.ferien.flach).toBe('#f3efed');
    expect(FEST.ferien.text).toBe('#6b5f63');
  });
  it('Feiertag: Schraffur aus #e4dcf7 und #f3effc, Schrift #5b4fd6', () => {
    expect(FEST.feiertag.muster).toEqual(['#e4dcf7', '#f3effc']);
    expect(FEST.feiertag.text).toBe('#5b4fd6');
  });
  it('Ausfall lila, Leistungsnachweis-Zeile #fdeef0', () => {
    expect(FEST.ausfall.hell).toBe('#c9b8ea');
    expect(FEST.lnZeile).toBe('#fdeef0');
  });
  it('die Themenpalette enthält keine festen Typfarben und kein Grau', () => {
    const fest = [FEST.ka.hell, FEST.sa.hell, FEST.ueb.hell, FEST.ausfall.hell, FEST.ka.tag.bg, FEST.sa.tag.bg, FEST.ueb.tag.bg, ...FEST.puffer.muster, ...FEST.feiertag.muster, FEST.ferien.flach];
    for (const c of PALETTE) expect(fest).not.toContain(c);
  });
});

describe('Themenpalette nach Profil (feste Reihenfolge)', () => {
  it('Balken und Tag-Hintergrund je Platz', () => {
    expect(PALETTE).toEqual(['#e0475b', '#2a9d8f', '#2f5f8f', '#6f9e3d', '#b07d4f', '#5a7d8c', '#c2588e', '#3d8fb5']);
    expect(PALETTE_TAG).toEqual(['#fdeef0', '#e3f4f1', '#e4ecf6', '#eaf3e0', '#f5ece4', '#e6eef1', '#f8e8f1', '#e6f1f6']);
  });
});

describe('Dunkelmodus', () => {
  it('hellt eine Farbe um ca. 10 % auf', () => {
    expect(aufhellen('#e0475b')).toBe('#e3596b');
    expect(aufhellen('#000000')).toBe('#1a1a1a');
  });
  it('CSS: light-dark() mit Hell- und Dunkelwert, Deckkraft als Alpha-Anteil', () => {
    expect(farbeCss('#e0475b')).toBe('light-dark(#e0475b, #e3596b)');
    expect(farbeCss('#e0475b', 0.7)).toBe('light-dark(#e0475bb3, #e3596bb3)');
  });
});

describe('Themenfarbe nach gespeicherter Nummer', () => {
  it('Nummern 0 bis 7 nutzen die Palette, voll deckend', () => {
    for (let i = 0; i < 8; i++) {
      expect(themenFarbe(i).hex).toBe(PALETTE[i]);
      expect(themenFarbe(i).deckkraft).toBe(1);
    }
  });
  it('nur bei mehr als 8 Themen wiederholt sich die Palette mit 70 % Deckkraft', () => {
    expect(themenFarbe(8).hex).toBe(PALETTE[0]);
    expect(themenFarbe(8).deckkraft).toBe(0.7);
  });
  it('Unterrichts-Tag: Hintergrund aus der Tabelle, im Dunkelmodus 20 % Themenfarbe, Schrift heller', () => {
    const f = themenFarbe(2);
    expect(f.tag.bg).toBe('light-dark(#e4ecf6, color-mix(in srgb, #2f5f8f 20%, #221a1f))');
    expect(f.tag.text).toBe(`light-dark(#2f5f8f, ${aufhellen('#2f5f8f', 0.35)})`);
  });
});

describe('Vergabe der Themenfarben pro Thema', () => {
  it('nächste freie Palettenfarbe, auch über Lücken hinweg', () => {
    expect(naechsteFarbe([])).toBe(0);
    expect(naechsteFarbe([0, 1])).toBe(2);
    expect(naechsteFarbe([0, 2])).toBe(1);
  });
  it('ist die Palette voll, die nächste Nummer dahinter', () => {
    expect(naechsteFarbe([0, 1, 2, 3, 4, 5, 6, 7])).toBe(8);
  });
  it('Themen ohne Farbe bekommen die nächste freie Farbe ihrer Klasse', () => {
    const themen = [{id: 'a', fach: 'M', jgst: 9, farbe: 0}, {id: 'b', fach: 'M', jgst: 9}, {id: 'c', fach: 'M', jgst: 9}];
    expect(farbenNachholenWerte(themen, [])).toEqual({b: 1, c: 2});
  });
  it('die bisherige Zuordnung der Planung wird einmalig übernommen, wenn sie frei ist', () => {
    const themen = [{id: 'a', fach: 'M', jgst: 9}, {id: 'b', fach: 'M', jgst: 9}];
    expect(farbenNachholenWerte(themen, [{farben: {b: 4, a: 2}}])).toEqual({a: 2, b: 4});
  });
  it('kollidiert die alte Nummer mit einem Thema der Klasse, gibt es die nächste freie Farbe', () => {
    const themen = [{id: 'a', fach: 'M', jgst: 9, farbe: 2}, {id: 'b', fach: 'M', jgst: 9}];
    expect(farbenNachholenWerte(themen, [{farben: {b: 2}}])).toEqual({b: 0});
  });
  it('Klassen sind getrennt: gleiche Nummern in anderer Klasse sind erlaubt', () => {
    const themen = [{id: 'a', fach: 'M', jgst: 9, farbe: 0}, {id: 'b', fach: 'D', jgst: 9}];
    expect(farbenNachholenWerte(themen, [])).toEqual({b: 0});
  });
  it('vorhandene Farben bleiben unverändert', () => {
    const themen = [{id: 'a', fach: 'M', jgst: 9, farbe: 5}];
    expect(farbenNachholenWerte(themen, [{farben: {a: 0}}])).toEqual({});
  });
});

describe('Kontrast', () => {
  it('feste Typfarben: Schrift auf Tag-Hintergrund mindestens 4,5:1', () => {
    expect(kontrast(FEST.ka.tag.text, FEST.ka.tag.bg)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(FEST.sa.tag.text, FEST.sa.tag.bg)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(FEST.ueb.tag.text, FEST.ueb.tag.bg)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(FEST.puffer.text, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(FEST.ferien.text, FEST.ferien.flach)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(FEST.feiertag.text, FEST.feiertag.muster[1])).toBeGreaterThanOrEqual(4.5);
  });
  it('Themen-Tags: Blau erfüllt 4,5:1 (Schrift = Themenfarbe)', () => {
    expect(kontrast(PALETTE[2], PALETTE_TAG[2])).toBeGreaterThanOrEqual(4.5);
  });
  it('Kennzeichen Ü und Kringel in Weiß: mindestens 3:1 auf allen acht Themenfarben und auf dem Neutralgrau', () => {
    for (const c of [...PALETTE, FEST.neutral]) expect(kontrast('#ffffff', c)).toBeGreaterThanOrEqual(3);
  });
  /* Offen: Mit Schrift = Themenfarbe liegen sieben der acht Palettenfarben unter 4,5:1 auf ihrem Tag-Hintergrund. */
  it.todo('Themen-Tags: Schrift auf 4,5:1 bringen (offene Entscheidung)');
});
