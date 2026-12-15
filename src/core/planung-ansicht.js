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

/* Thema je Einheit für den Jahresverlauf: Unterricht und Übung mit eigenem Thema behalten es; Schulaufgabe und Kurzarbeit
   nehmen das Thema der davorliegenden Unterrichtseinheit (sonst der folgenden). Ohne Thema: null. */
export function themaFuerSegmente(zeilen) {
  const stoff = zeilen.map(x => (x.it?.typ === 'stoff' && x.it.themaId) || null);
  return zeilen.map((x, i) => {
    if (x.it?.themaId) return x.it.themaId;
    const art = segmentArt(x.it);
    if (art !== 'sa' && art !== 'ka') return null;
    for (let j = i - 1; j >= 0; j--) if (stoff[j]) return stoff[j];
    for (let j = i + 1; j < zeilen.length; j++) if (stoff[j]) return stoff[j];
    return null;
  });
}
/* Einheiten des Jahresverlaufs: Art, Themennummer (null = ohne Thema), Kennzeichen (ue = Übung mit Ü, kr = Test mit Kringel),
   Halbjahresgrenze. nrVon liefert die Themennummer eines Themas. Eine Zeile ergibt genau eine Einheit. */
export function bandEinheiten(zeilen, nrVon) {
  const themen = themaFuerSegmente(zeilen);
  return zeilen.map((x, i) => {
    const art = segmentArt(x.it), tid = themen[i];
    return {
      x, art, tid, nr: tid ? (nrVon(tid) ?? 0) : null,
      marke: art === 'uebung' ? 'ue' : (art === 'ka' || art === 'sa') ? 'kr' : '',
      hj: i > 0 && zeilen[i - 1].hj !== x.hj,
    };
  });
}
