/* Sequenzplaner – Regeln der Planungsansicht: was verschiebbar ist, welche Monate offen sind,
   welche Stunde die nächste ist, und die Kennzahlen oben. Reine Funktionen, ohne DOM. */
import {heute, sumL} from './datum.js';

/* Verschieben per Griff nur für Unterrichtsstunden ab heute (heute zählt schon als „nächste“), die noch nicht gehalten sind.
   Vergangene Stunden haben keinen Griff. */
export const verschiebbar = (zeile, hd = heute()) => !!zeile.it && !zeile.grund && zeile.d >= hd && !zeile.it.gehalten;

/* Monate vor dem aktuellen Monat sind eingeklappt. Was die Nutzerin geöffnet oder geschlossen hat, steht in `zustand` und gewinnt. */
export const monatOffen = (ym, hd = heute(), zustand = new Map()) => zustand.has(ym) ? zustand.get(ym) : ym >= hd.slice(0, 7);
export const monatVon = datum => datum.slice(0, 7);

/* Die nächste Stunde ist die erste Unterrichtsstunde ab heute, die noch nicht gehalten ist */
export const naechsteStunde = (zeilen, hd = heute()) => zeilen.find(z => z.it && !z.grund && z.d >= hd && !z.it.gehalten && z.it.ist !== 'weg') || null;

/* Art eines Balkensegments im Jahresverlauf */
export function segmentArt(it) {
  if (!it) return 'frei';
  if (it.ist === 'weg') return 'ausfall';
  if (it.typ === 'sa') return 'sa';
  if (it.typ === 'ka' || it.ex) return 'ka';
  if (it.typ === 'uebung') return 'uebung';
  if (it.typ === 'puffer') return 'puffer';
  return 'stoff';
}

/* Kennzahlen oben: Unterricht, Puffer und Leistungsnachweise über alle Einheiten des Plans */
export function kennzahlen(zeilen) {
  const summe = typ => sumL(zeilen.filter(x => x.it?.typ === typ));
  return {
    unterricht: summe('stoff'),
    puffer: summe('puffer'),
    leistungsnachweise: zeilen.filter(x => x.it && (x.it.typ === 'sa' || x.it.typ === 'ka' || x.it.ex)).length,
  };
}

/* Thema je Einheit für den Jahresverlauf: Unterricht mit seinem Thema. Eine Übung nimmt das Thema des Unterrichtsblocks davor
   (sonst ihr eigenes Thema). Alle anderen Einheiten: null. */
export function themaFuerSegmente(zeilen) {
  let vor = null;
  return zeilen.map(x => {
    const art = segmentArt(x.it);
    if (art === 'stoff') { vor = x.it.themaId || null; return vor; }
    if (art === 'uebung') return vor || x.it.themaId || null;
    return null;
  });
}
