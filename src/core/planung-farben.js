/* Sequenzplaner – Farbschema der Planung: feste Konstanten für Leistungsnachweise und Zusatzzeiten,
   Themenpalette mit stabiler Zuordnung. Reine Funktionen, ohne DOM, damit die Regeln testbar sind. */

/* Feste Farben: app-weit gleich, nie an eine Klasse oder ein Thema gebunden. Hell-Werte stehen hier,
   Dunkel-Werte entstehen über aufhellen() (ca. 10 % heller). */
export const FEST = {
  ka: {hell: '#f08c2e', tag: {bg: '#fff3d6', text: '#8a5a00', bgD: '#3a3018', textD: '#f2c46b'}},   /* Kurzarbeit und Stegreif */
  sa: {hell: '#5b4fd6', tag: {bg: '#efeafc', text: '#5b4fd6', bgD: '#2b2440', textD: '#a992f0'}},   /* Schulaufgabe */
  ueb: {hell: '#f6d24a', tag: {bg: '#f6d24a', text: '#3d3300', bgD: '#3d3510', textD: '#f6d24a'}},  /* Übung / Wiederholung: Balken und Tag gleiches Gelb */
  puffer: {muster: ['#e8dfe1', '#f3f1f1'], dunkel: ['#382d33', '#2a2226'], rahmen: '#e8dfe1', text: '#6b5f63'}, /* schraffiert; Tag wie „fällt aus“ (gestrichelter Rahmen, graue Schrift); Dunkel: Linien- und Flächenton der App */
  ferien: {flach: '#f3efed', dunkel: '#2a2226', text: '#6b5f63'}, /* Ferien: flache Fläche, ohne Schraffur */
  feiertag: {muster: ['#e4dcf7', '#f3effc'], text: '#5b4fd6'},
  ausfall: {hell: '#c9b8ea'},
  lnZeile: '#fdeef0', /* Akzent-Soft: Zeilenhintergrund der Leistungsnachweise */
  neutral: '#6b5f63', /* Übung ohne Thema */
};

/* Themenpalette in fester Reihenfolge (Farben 1 bis 8) mit Tag-Hintergrund je Thema. Orange, Gelb, Violett und Grau kommen hier nie vor. */
export const PALETTE = ['#e0475b', '#2a9d8f', '#2f5f8f', '#6f9e3d', '#b07d4f', '#5a7d8c', '#c2588e', '#3d8fb5'];
export const PALETTE_TAG = ['#fdeef0', '#e3f4f1', '#e4ecf6', '#eaf3e0', '#f5ece4', '#e6eef1', '#f8e8f1', '#e6f1f6'];

/* Mischt eine Hex-Farbe mit Weiß, Anteil 0–1 (Standard 10 % für den Dunkelmodus). */
export function aufhellen(hex, anteil = 0.1) {
  const z = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return '#' + z.map(c => Math.round(c + (255 - c) * anteil).toString(16).padStart(2, '0')).join('');
}
/* Hell- und Dunkelwert als CSS: light-dark() übernimmt die Wahl nach dem Farbmodus der App.
   deckkraft < 1 hängt einen Alpha-Anteil an den Hex-Wert. */
export function farbeCss(hex, deckkraft = 1) {
  const a = deckkraft >= 1 ? '' : Math.round(deckkraft * 255).toString(16).padStart(2, '0');
  return `light-dark(${hex}${a}, ${aufhellen(hex)}${a})`;
}

/* Farbe eines Themas nach seiner gespeicherten Palettennummer (0-basiert). Nur falls mehr als 8 Themen in einer Klasse sind, wiederholt sich die Palette mit 70 % Deckkraft.
   Tag: heller Hintergrund aus der Tabelle; im Dunkelmodus 20 % der Themenfarbe auf dunklem Grund, Schrift heller. */
export function themenFarbe(nr) {
  const i = nr % PALETTE.length, hex = PALETTE[i], deckkraft = nr >= PALETTE.length ? 0.7 : 1;
  return {
    hex, deckkraft, voll: farbeCss(hex, deckkraft),
    tag: {bg: `light-dark(${PALETTE_TAG[i]}, color-mix(in srgb, ${hex} 20%, #221a1f))`, text: `light-dark(${hex}, ${aufhellen(hex, 0.35)})`},
  };
}

/* Namen der Palettenfarben, für die Auswahl in der Themenverwaltung (gleiche Reihenfolge wie PALETTE). */
export const PALETTE_NAMEN = ['Rot', 'Türkis', 'Blau', 'Grün', 'Braun', 'Schiefer', 'Magenta', 'Himmelblau'];

/* Gruppe („Klasse“) eines Themas: Fach, Jahrgang und Kurs. Themen einer Gruppe teilen sich die Palette. */
export const gruppeVon = t => `${t.fach || ''}|${t.jgst ?? ''}|${t.kurs || ''}`;
/* Nächste freie Palettennummer bei den belegten Nummern; ist die Palette voll, die nächste Nummer dahinter. */
export function naechsteFarbe(belegt) {
  const b = new Set(belegt);
  let frei = 0;
  while (frei < PALETTE.length && b.has(frei)) frei++;
  return frei < PALETTE.length ? frei : Math.max(-1, ...b) + 1;
}
/* Fehlende Themenfarben, einmalig: übernimmt die bisherige Zuordnung aus den Planungen (p.farben), wenn sie in der
   Gruppe noch frei ist, sonst die nächste freie Farbe der Gruppe. Gibt nur die neu zu setzenden Werte zurück {themaId: Nummer}. */
export function farbenNachholenWerte(themen = [], plaene = []) {
  const neu = {};
  for (const t of themen) {
    if (Number.isInteger(t.farbe)) continue;
    const g = gruppeVon(t);
    const belegt = themen.filter(x => gruppeVon(x) === g).map(x => neu[x.id] ?? x.farbe).filter(Number.isInteger);
    const alt = plaene.map(p => p.farben?.[t.id]).find(Number.isInteger);
    neu[t.id] = Number.isInteger(alt) && !belegt.includes(alt) ? alt : naechsteFarbe(belegt);
  }
  return neu;
}

/* Stunden ohne Lernbereich im Jahresverlauf: neutrales Segment */
export const SEG_LEER = '#d9d1d4';
