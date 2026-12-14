/* Lehrplantext (z. B. von lehrplanplus.bayern.de kopiert) in Lernbereiche zerlegen.
   Erkannt wird: „Lernbereich N: Titel (ca. X Std.)“, darunter Kompetenzerwartungen und „Inhalte zu den Kompetenzen“.
   Der Parser ist tolerant: mit oder ohne Aufzählungszeichen, Stundenangabe in der Titelzeile oder darunter,
   Übersichten am Anfang (derselbe Lernbereich mehrfach) werden zusammengeführt. */

const KOPF = /^\s*Lernbereich\s*(\d+)\s*[:.\-–—]?\s*(.*?)\s*$/i;
const STD = /\(?\s*ca\.?\s*(\d+)\s*(?:Std|Stunden)\.?\s*\)?/i;
const PUNKT = /^\s*(?:[•●○▪◦▫·*]|[-–—])\s+(.*)$/;
const RAUSCHEN = /^(zurück|weiter|drucken|nach oben|seite drucken|lehrplanplus.*|lehrplan\s*plus.*)$/i;
const SSS = /^Die\s+Sch(?:ü|ue)lerinnen\s+und\s+Sch(?:ü|ue)ler\b[\s:,]*/i;

export function parseLehrplan(text) {
  const zeilen = String(text || '').replace(/\r/g, '').split('\n').map(z => z.replace(/\u00a0/g, ' ').trimEnd());
  const bloecke = [];
  let b = null;
  for (const z of zeilen) {
    const m = z.match(KOPF);
    if (m && m[2] !== undefined && !/^(und|bis|oder)\b/i.test(m[2])) {
      const s = m[2].match(STD);
      b = {nr: Number(m[1]), titel: m[2].replace(STD, '').replace(/[\s:–—-]+$/, '').trim(), std: s ? Number(s[1]) : 0, zeilen: []};
      bloecke.push(b); continue;
    }
    if (b && z.trim()) b.zeilen.push(z);
  }
  const fertig = bloecke.map(bl => {
    /* Stundenangabe in der Zeile unter der Überschrift */
    if (!bl.std && bl.zeilen[0] && /^\(?\s*ca\.?\s*\d+\s*(Std|Stunden)/i.test(bl.zeilen[0].trim())) { bl.std = Number(bl.zeilen[0].match(STD)[1]); bl.zeilen.shift(); }
    const hatPunkte = bl.zeilen.some(z => PUNKT.test(z));
    const k = [], i = []; let modus = 'k', letzte = null;
    for (const roh of bl.zeilen) {
      const z = roh.trim();
      if (!z || RAUSCHEN.test(z)) continue;
      if (/^Kompetenzerwartungen?\b/i.test(z) && z.length < 40) { modus = 'k'; letzte = null; continue; }
      if (/^Inhalte\b/i.test(z) && z.length < 60 && !PUNKT.test(roh)) { modus = 'i'; letzte = null; continue; }
      if (SSS.test(z) && z.replace(SSS, '').trim().length < 3) { letzte = null; continue; }
      const p = roh.match(PUNKT);
      const ziel = modus === 'k' ? k : i;
      if (p) { ziel.push(p[1].trim()); letzte = ziel; continue; }
      if (hatPunkte && letzte && letzte.length) { letzte[letzte.length - 1] += ' ' + z; continue; }
      ziel.push(z.replace(SSS, '').trim()); letzte = ziel;
    }
    return {nr: bl.nr, titel: bl.titel, std: bl.std, kompetenzen: k.filter(Boolean), inhalte: i.filter(Boolean)};
  });
  /* Übersichten und Mehrfachnennungen: je Nummer den Eintrag mit dem meisten Inhalt behalten, fehlende Angaben ergänzen */
  const nachNr = new Map();
  for (const f of fertig) {
    const alt = nachNr.get(f.nr), mass = x => x.kompetenzen.length + x.inhalte.length;
    if (!alt) { nachNr.set(f.nr, f); continue; }
    const [gut, schwach] = mass(f) > mass(alt) ? [f, alt] : [alt, f];
    nachNr.set(f.nr, {...gut, titel: gut.titel || schwach.titel, std: gut.std || schwach.std});
  }
  return [...nachNr.values()].filter(x => x.titel || x.kompetenzen.length || x.inhalte.length).sort((a, b) => a.nr - b.nr);
}

/* Themen-Dokumente für die Datenbank; feste IDs, damit erneutes Einfügen aktualisiert statt zu verdoppeln */
export function lehrplanThemen(lb, {fach, jgst, kurs}) {
  const k = kurs || 'alle';
  return lb.map(x => ({
    id: `lp-${fach}-${jgst}-${k}-LB${x.nr}`, lehrplan: true, fach, jgst: Number(jgst) || '', kurs: kurs || '',
    lernbereich: `Lernbereich ${x.nr}${x.titel ? ': ' + x.titel : ''}${x.std ? ` (ca. ${x.std} Std.)` : ''}`,
    titel: x.titel || `Lernbereich ${x.nr}`, kompetenzen: x.kompetenzen, inhalte: x.inhalte
  }));
}
