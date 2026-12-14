/* Fachunabhängige Vorlagen: Fächerliste, Regelvorschläge und eigene Themen.
   Nichts hier ist an ein bestimmtes Fach gebunden; WR und Informatik sind nur zwei Einträge unter vielen. */

/* typ: kern = Kernfach (Schulaufgaben in Jgst. 5–11), neben = sonstiges Fach */
export const FAECHER_STANDARD = [
  {k: 'D', n: 'Deutsch', typ: 'kern'}, {k: 'M', n: 'Mathematik', typ: 'kern'}, {k: 'E', n: 'Englisch', typ: 'kern'},
  {k: 'F', n: 'Französisch', typ: 'kern'}, {k: 'L', n: 'Latein', typ: 'kern'}, {k: 'Sp', n: 'Spanisch', typ: 'kern'},
  {k: 'Ph', n: 'Physik'}, {k: 'C', n: 'Chemie'}, {k: 'B', n: 'Biologie'}, {k: 'NuT', n: 'Natur und Technik'},
  {k: 'G', n: 'Geschichte'}, {k: 'Geo', n: 'Geographie'}, {k: 'Sk', n: 'Sozialkunde'}, {k: 'WR', n: 'Wirtschaft und Recht'},
  {k: 'INF', n: 'Informatik'}, {k: 'Ku', n: 'Kunst'}, {k: 'Mu', n: 'Musik'}, {k: 'Sport', n: 'Sport'},
  {k: 'K', n: 'Katholische Religionslehre'}, {k: 'Ev', n: 'Evangelische Religionslehre'}, {k: 'Eth', n: 'Ethik'}
].map(f => ({...f, typ: f.typ || 'neben'}));
export const FAECHER_LISTE = FAECHER_STANDARD.map(({k, n}) => ({k, n}));
const KERN = new Set(FAECHER_STANDARD.filter(f => f.typ === 'kern').map(f => f.k));

const QPHASE = fach => [
  {fach, jgst: '', kurs: 'gA', sa: 2, saDauer: 90, ka: 0, ex: 1, abstand: 3, notiz: 'Q12/13 gA: je HJ 1 Klausur (max. 90 min) + mind. 2 kleine LN, davon mind. 1 mündlich (§ 21 Abs. 3, § 22 Abs. 3 GSO).'},
  {fach, jgst: 13, kurs: 'gA', sa: 1, saDauer: 90, ka: 1, ex: 0, abstand: 3, notiz: 'Q13 gA: Klausur nur in 13/1; in 13/2 keine Klausur, mind. 1 schriftlicher + 1 mündlicher kleiner LN.'},
  {fach, jgst: '', kurs: 'eA', sa: 2, saDauer: 90, ka: 0, ex: 1, abstand: 3, notiz: 'Q12/13 eA: je HJ 1 Klausur (max. 90 min), auch 13/2, + mind. 2 kleine LN, davon mind. 1 mündlich.'}
];
/* Besondere Vorschläge für einzelne Fächer; alle anderen bekommen die allgemeine Vorlage nach Fachart */
const SONDER = {
  INF: [
    {fach: 'INF', jgst: '', kurs: 'NTG', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'INF NTG 9–11: kein Kernfach, keine SA (§ 16 Abs. 2 GSO). Üblich je HJ 1 KA + 1–2 Ex + mündlich; praktische Prüfung am Computer möglich (StMUK 18.06.2026).'},
    {fach: 'INF', jgst: 11, kurs: 'spätbeginnend', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'Spätbeginnende Informatik 11: keine SA. Üblich je HJ 1 KA + 1 Ex + mündlich.'}
  ],
  WR: [
    {fach: 'WR', jgst: '', kurs: '', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'WR 10/11 (nicht WWG): kein Kernfach, keine SA (§ 16 Abs. 2, § 22 GSO). Üblich je HJ 1 KA + 1 Ex + mündlich. Am WWG Kernfach: mind. 2 SA/Jahr.'}
  ]
};
export function regelVorlage(f) {
  const fach = f.k;
  const basis = SONDER[fach] || (KERN.has(fach) || f.typ === 'kern'
    ? [{fach, jgst: '', kurs: '', sa: 3, saDauer: 45, ka: 0, ex: 2, abstand: 3, notiz: `Kernfach Jgst. 5–11: mind. 3 SA/Jahr (§ 22 GSO, je nach Fach 2–4), je HJ ca. 2 Ex + mündlich. Richtwert, bitte mit der Fachschaft abgleichen.`}]
    : [{fach, jgst: '', kurs: '', sa: 0, saDauer: 45, ka: 1, ex: 1, abstand: 3, notiz: 'Kein Kernfach: keine SA. Üblich je HJ 1 KA + 1 Ex + mündlich. Richtwert, bitte mit der Fachschaft abgleichen.'}]);
  return [...basis, ...QPHASE(fach)];
}
/* Vorschläge für alle Fächer der Liste, für die es noch keine Regel gibt */
export function stdRegeln(faecher, regeln = []) {
  const hat = new Set(regeln.map(r => r.fach));
  return faecher.filter(f => !hat.has(f.k)).flatMap(f => regelVorlage({typ: FAECHER_STANDARD.find(s => s.k === f.k)?.typ, ...f}));
}

/* Eigene Themen aus einer Liste: je Zeile „Titel; Stunden“ oder „Titel (8 Std.)“; Zeilen mit „## Gruppe“ bilden Lernbereiche */
export function parseThemen(text) {
  const out = []; let gruppe = '';
  for (let z of String(text || '').split(/\r?\n/)) {
    z = z.trim(); if (!z) continue;
    const g = z.match(/^#+\s*(.+)$/); if (g) { gruppe = g[1].trim(); continue; }
    let titel = z, std = 0, m;
    if ((m = z.match(/^"?(.*?)"?\s*[;\t]\s*(\d{1,3})\s*(?:std\.?|stunden|h)?\s*$/i))) { titel = m[1]; std = Number(m[2]); }
    else if ((m = z.match(/^(.*?)\s*\(\s*(\d{1,3})\s*(?:std\.?|stunden|h)?\s*\)\s*$/i))) { titel = m[1]; std = Number(m[2]); }
    else if ((m = z.match(/^(.*[^,\s]),\s*(\d{1,3})\s*(?:std\.?|stunden|h)?$/i))) { titel = m[1]; std = Number(m[2]); }
    else if ((m = z.match(/^(.*?)\s+(\d{1,3})\s*(?:std\.?|stunden|h)$/i))) { titel = m[1]; std = Number(m[2]); }
    titel = titel.replace(/^[-•*\d.)\s]+(?=\D)/, '').trim();
    if (titel) out.push({titel, std, lernbereich: gruppe});
  }
  return out;
}

/* Neues Fach aus einer Eingabe: Kürzel aus dem Namen ableiten und eindeutig machen */
export function neuesFach(name, faecher) {
  const n = String(name || '').trim(); if (!n) return null;
  const wort = n.split(/\s+/).filter(Boolean);
  let k = wort.length > 1 ? wort.map(w => w[0]).join('').toUpperCase() : n.slice(0, 3);
  k = k.replace(/[^\p{L}\p{N}]/gu, '') || 'F';
  const vergeben = new Set(faecher.map(f => f.k.toLowerCase()));
  let kk = k, i = 2; while (vergeben.has(kk.toLowerCase())) kk = k + i++;
  return {k: kk, n};
}
