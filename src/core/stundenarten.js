/* Sequenzplaner – Arten von Unterrichtsstunden (Einführung, Erarbeitung, Übung, Wiederholung, …).
   Die Art ist nur eine Bezeichnung für die Anzeige: Verhalten, Zählung, Export und KI hängen weiter an `typ`
   (stoff, uebung, puffer, sa, ka). Die Farbe kommt immer vom Lernbereich, nicht von der Art.
   Die Liste der Arten ist änderbar (Einstellungen-Eintrag „stundenarten“); fehlt sie, gilt STANDARD_ARTEN.
   Reine Funktionen, ohne DOM. */

export const STANDARD_ARTEN = [
  {id: 'ein', n: 'Einführung'}, {id: 'erarb', n: 'Erarbeitung'}, {id: 'ue', n: 'Übung'},
  {id: 'wh', n: 'Wiederholung'}, {id: 'vt', n: 'Vertiefung'}, {id: 'pro', n: 'Projekt'},
];

/* Diese vier Arten sind die Standardart einer Stunde; sie lassen sich umbenennen, aber nicht löschen. */
export const PFLICHT_ARTEN = ['ein', 'erarb', 'ue', 'wh'];

/* gespeicherte Liste bereinigen: nur Einträge mit Namen, ohne doppelte IDs; fehlende Pflichtarten kommen hinten wieder dazu; leer → Standard */
export function artenListe(gespeichert) {
  const gesehen = new Set(), liste = [];
  for (const a of gespeichert || []) {
    const n = String(a?.n ?? '').trim(), id = String(a?.id ?? '');
    if (!n || !id || gesehen.has(id)) continue;
    gesehen.add(id); liste.push({id, n});
  }
  if (!liste.length) return STANDARD_ARTEN.map(a => ({...a}));
  for (const a of STANDARD_ARTEN) if (PFLICHT_ARTEN.includes(a.id) && !gesehen.has(a.id)) liste.push({...a});
  return liste;
}

/* ID der Standardart, wenn an der Stunde keine Art gewählt ist:
   erste Unterrichtsstunde eines Themas → Einführung, weitere → Erarbeitung, Übung → Übung, Wiederholung vor einer Schulaufgabe → Wiederholung */
export const artStandard = (it, erste = false) => it.typ === 'uebung' ? (/^Wiederholung/i.test(it.titel || '') ? 'wh' : 'ue') : erste ? 'ein' : 'erarb';

/* Art einer Stunde {id, n}. Eine gelöschte oder unbekannte Art fällt auf die Standardart zurück. */
export function artFuer(it, liste = STANDARD_ARTEN, erste = false) {
  const gewaehlt = it.art && liste.find(a => a.id === it.art);
  if (gewaehlt) return gewaehlt;
  const id = artStandard(it, erste);
  return liste.find(a => a.id === id) || STANDARD_ARTEN.find(a => a.id === id);
}

/* IDs der Unterrichtsstunden, die als erste ihres Themas stehen (in Reihenfolge der Zeilen) */
export function ersteStunden(zeilen) {
  const ids = new Set(); let vor = null;
  for (const z of zeilen) {
    const it = z.it; if (!it || it.typ !== 'stoff') continue;
    if (it.themaId !== vor) ids.add(it.id);
    vor = it.themaId;
  }
  return ids;
}
