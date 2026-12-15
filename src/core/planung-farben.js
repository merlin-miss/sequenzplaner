/* Sequenzplaner – Farbschema der Planung: feste Konstanten für Leistungsnachweise und Zusatzzeiten,
   Themenpalette mit stabiler Zuordnung. Reine Funktionen, ohne DOM, damit die Regeln testbar sind. */

/* Feste Farben: app-weit gleich, nie an eine Klasse oder ein Thema gebunden. Hell-Werte stehen hier,
   Dunkel-Werte entstehen über aufhellen() (ca. 10 % heller). */
export const FEST = {
  ka: {hell: '#fff3d6', dunkel: '#3a3018', tag: {bg: '#fff3d6', text: '#8a5a00', bgD: '#3a3018', textD: '#f2c46b'}},   /* Kurzarbeit und Stegreif */
  sa: {hell: '#7c5cd6', dunkel: '#a992f0', tag: {bg: '#efeafc', text: '#7c5cd6', bgD: '#2b2440', textD: '#a992f0'}},   /* Schulaufgabe */
  ueb: {hell: '#fff3d6', dunkel: '#3a3018', tag: {bg: '#fff3d6', text: '#8a5a00', bgD: '#3a3018', textD: '#f2c46b'}},  /* Übung / Wiederholung */
  puffer: {muster: ['#e8dfe1', '#f3f1f1'], dunkel: ['#382d33', '#2a2226'], rahmen: '#e8dfe1', text: '#6b5f63'}, /* Dunkel: Linien- und Flächenton der App */
  ferien: {muster: ['#e8dfe1', '#f3f1f1']},
  feiertag: {muster: ['#c9b8ea', '#ece5f8']},
  ausfall: {hell: '#c9b8ea'},
  lnZeile: '#fdeef0', /* Akzent-Soft: Zeilenhintergrund der Leistungsnachweise */
};

/* Themenpalette in fester Reihenfolge (Farben 1 bis 6). Orange, Gelb, Violett und Grau kommen hier nie vor. */
export const PALETTE = ['#e0475b', '#2a9d8f', '#4a6fa5', '#8e5ea2', '#6f9e3d', '#b07d4f'];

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

/* Farbe eines Themas nach seiner Zuordnungsnummer (0-basiert). Ab dem 7. Thema wiederholt sich die Palette mit 70 % Deckkraft. */
export function themenFarbe(nr) {
  const hex = PALETTE[nr % PALETTE.length], deckkraft = nr >= PALETTE.length ? 0.7 : 1;
  return {hex, deckkraft, voll: farbeCss(hex, deckkraft), tag: {bg: farbeCss(hex, 0.15), text: farbeCss(hex)}};
}

/* Stabile Zuordnung: Themen in der Reihenfolge ihres ersten Vorkommens bekommen die nächste freie Nummer.
   Bestehende Zuordnungen bleiben unverändert, auch wenn Themen später verschoben werden. */
export function farbZuordnung(bestehend = {}, reihenfolge = []) {
  const map = {...bestehend};
  let naechst = Math.max(-1, ...Object.values(map)) + 1;
  for (const id of reihenfolge) if (!(id in map)) map[id] = naechst++;
  return map;
}
/* Reihenfolge des ersten Vorkommens: Themen-IDs aus den Stunden, in Datumsreihenfolge, ohne Wiederholung */
export function themenReihenfolge(zeilen) {
  const ids = [];
  for (const z of zeilen) { const id = z.it?.typ === 'stoff' ? z.it.themaId : null; if (id && !ids.includes(id)) ids.push(id); }
  return ids;
}
