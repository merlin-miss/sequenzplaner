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
export const SCHEMA = 2;
/* Plan-Dokumente, die für die Migration umgeschrieben werden müssen. Bestehende Stunden bekommen themaId = null, nichts wird zugeordnet. */
export function migriere(plaene = [], version = 1) {
  if (version >= SCHEMA) return [];
  return plaene
    .filter(p => (p.items || []).some(x => !('themaId' in x)))
    .map(p => ({...p, items: p.items.map(x => ('themaId' in x ? x : {...x, themaId: null}))}));
}
