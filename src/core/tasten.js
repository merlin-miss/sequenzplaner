/* Tastenkürzel: eine Liste für Hilfe und Einstellungen und eine reine Zuordnung Taste → Aktion (testbar ohne Browser).
   mod = ⌘ auf dem Mac, Strg sonst. „einfach“ = Kürzel ohne Zusatztaste, abschaltbar (ui.tasten === false). */

export const TASTEN = [
  {g: 'Überall', k: ['mod', 'K'], t: 'Suchen und springen (Klassen, Stunden, Themen, Aktionen)'},
  {g: 'Überall', k: ['/'], t: 'Suchen und springen', einfach: true},
  {g: 'Überall', k: ['mod', ','], t: 'Einstellungen öffnen'},
  {g: 'Überall', k: ['mod', 'S'], t: 'Jetzt einen Sicherungsstand anlegen'},
  {g: 'Überall', k: ['?'], t: 'Hilfe öffnen', einfach: true},
  {g: 'Überall', k: ['Esc'], t: 'Fenster, Menü oder Ziehen abbrechen'},
  {g: 'Ansichten', k: ['W'], t: 'Woche', einfach: true},
  {g: 'Ansichten', k: ['P'], t: 'Planung', einfach: true},
  {g: 'Ansichten', k: ['K'], t: 'Kalender', einfach: true},
  {g: 'Ansichten', k: ['E'], t: 'Einrichtung', einfach: true},
  {g: 'Ansichten', k: ['1 … 9'], t: 'Klasse 1 bis 9 der Klassenleiste wählen', einfach: true},
  {g: 'Ansichten', k: ['0'], t: 'Alle Klassen (in Woche und Kalender)', einfach: true},
  {g: 'Woche und Planung', k: ['←', '→'], t: 'Vorige oder nächste Woche (in der Woche)', einfach: true},
  {g: 'Woche und Planung', k: ['T'], t: 'Zurück zu heute (Woche bzw. heutige Stunde in der Planung)', einfach: true},
  {g: 'Woche und Planung', k: ['N'], t: 'Neuen Termin eintragen', einfach: true},
  {g: 'Woche und Planung', k: ['mod', 'Z'], t: 'Letzte Änderung rückgängig'},
  {g: 'Woche und Planung', k: ['↑', '↓'], t: 'Stunde am Griff (⋮⋮) nach oben oder unten schieben'},
];

/* Anzeige einer Taste: mod wird zu ⌘ bzw. Strg */
export const tasteText = (k, mac) => k === 'mod' ? (mac ? '⌘' : 'Strg') : k;

/* Taste → Aktion oder ''. ev: {key, metaKey, ctrlKey, altKey, shiftKey}, tippen = Fokus in einem Eingabefeld,
   einfach = Kürzel ohne Zusatztaste erlaubt */
export function aktionFuer(ev, {tippen = false, einfach = true} = {}) {
  const mod = ev.metaKey || ev.ctrlKey, key = String(ev.key || '');
  if (mod && !ev.altKey) {
    const k = key.toLowerCase();
    if (k === 'k') return 'suche';
    if (k === ',') return 'einst';
    if (k === 's' && !ev.shiftKey) return 'sichern';
    return '';
  }
  if (mod || ev.altKey || tippen) return '';
  if (key === '?') return 'hilfe'; /* Hilfe immer, auch wenn die Buchstaben-Kürzel aus sind */
  if (!einfach) return '';
  if (key === '/') return 'suche';
  if (/^[0-9]$/.test(key)) return 'klasse:' + key;
  if (key === 'ArrowLeft') return 'zurueck';
  if (key === 'ArrowRight') return 'vor';
  if (ev.shiftKey) return '';
  return {w: 'woche', p: 'planung', k: 'kalender', e: 'einrichtung', t: 'heute', n: 'termin'}[key.toLowerCase()] || '';
}
