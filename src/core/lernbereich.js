/* Sequenzplaner – Lernbereich einer Stunde: Kurzname, Auswahlliste und Schema-Migration (reine Funktionen, ohne Oberfläche) */

/* Höchstlänge des Kurznamens eines Themas */
export const KURZ_MAX = 24;
/* Anzeige eines Lernbereichs in der Stundenliste: Kurzname, sonst der volle Name, auf KURZ_MAX Zeichen gekürzt */
export function anzeigeKurz(t) {
  const kurz = String(t?.kurzname || '').trim();
  if (kurz) return kurz.slice(0, KURZ_MAX);
  const voll = String(t?.titel || '').trim();
  return voll.length > KURZ_MAX ? voll.slice(0, KURZ_MAX - 1).trimEnd() + '…' : voll;
}
/* Auswahl im Menü: erst „Kein Lernbereich“ (id null), dann alle Themen der Klasse */
export const KEIN_LERNBEREICH = 'Kein Lernbereich';
export function lernbereichOptionen(themen = []) {
  return [{id: null, label: KEIN_LERNBEREICH, voll: ''}, ...themen.map(t => ({id: t.id, label: anzeigeKurz(t), voll: t.titel || ''}))];
}

/* Schema der gespeicherten Daten. 1 = bisheriger Stand, 2 = jede Stunde hat ein Feld themaId (null, wenn kein Lernbereich). */
export const SCHEMA = 3;
/* Schema 3: Stundennamen enthalten nur noch den Titel, ohne „Lernbereich N: “ und ohne den Namen bei „Übung und Sicherung: …“. */
export function titelOhneLernbereich(s) {
  return String(s).replace(/^Lernbereich \d+: /, '').replace(/^(Übung und Sicherung): .*$/, '$1');
}
/* Plan-Dokumente, die für die Migration umgeschrieben werden müssen. Bestehende Stunden bekommen themaId = null (Schema 2), Titel werden bereinigt (Schema 3). */
export function migriere(plaene = [], version = 1) {
  const neuThema = version < 2, neuTitel = version < 3;
  if (!neuThema && !neuTitel) return [];
  return plaene.map(p => {
    let geaendert = false;
    const items = (p.items || []).map(x => {
      let y = x;
      if (neuThema && !('themaId' in y)) y = {...y, themaId: null};
      if (neuTitel && typeof y.titel === 'string') { const t = titelOhneLernbereich(y.titel); if (t !== y.titel) y = {...y, titel: t}; }
      if (y !== x) geaendert = true;
      return y;
    });
    return geaendert ? {...p, items} : null;
  }).filter(Boolean);
}
