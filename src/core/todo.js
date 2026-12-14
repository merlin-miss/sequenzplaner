/* Sequenzplaner – To-dos der Woche: Klassenzuordnung, Filterung, Eingabe. Reine Funktionen, ohne Oberfläche testbar.

   Datenmodell: Jedes To-do (Eintrag in items des Dokuments einstellungen/todo-<Montag>) hat ein optionales Feld kl.
   kl ist die ID einer Klasse, oder leer. Leer, fehlend oder null bedeutet „Allgemein“.
   Bestehende To-dos ohne Feld gelten damit als allgemein, eine Migration ist nicht nötig. */

/* Allgemeine To-dos: keine Klasse zugeordnet */
export const istAllgemein = t => !t.kl;

/* Zentrale Filterung der To-dos einer Woche.
   todos:   alle To-dos der Woche (eigene und automatische, jeweils mit kl)
   klId:    gewählte Klasse aus der Klassenwahl oben, '' bei „Alle Klassen“
   klassen: alle Klassen des Schuljahrs der Woche, als [{id, name}]
   Liefert die sichtbaren To-dos und die Zahl der offenen. Verweist kl auf keine bekannte Klasse
   (etwa eine gelöschte), gilt das To-do als allgemein, damit es nicht verloren geht. */
export function todoAnsicht(todos, klId, klassen) {
  const namen = new Map(klassen.map(k => [k.id, k.name]));
  const alle = todos.map(t => ({...t, kl: namen.has(t.kl) ? t.kl : ''}));
  const sichtbar = klId ? alle.filter(t => istAllgemein(t) || t.kl === klId) : alle;
  return {sichtbar, offen: sichtbar.filter(t => !t.done).length, namen};
}

/* Vorbelegung des Klassen-Auswahlfelds bei der Eingabe: die gewählte Klasse, sonst „Allgemein“ */
export const todoVorwahl = (klId, klassen) => klassen.some(k => k.id === klId) ? klId : '';

/* Neues To-do aus der Eingabe. Leerer Text ergibt null, dann wird nichts gespeichert. */
export function neuesTodo(text, kl, id) {
  const t = String(text ?? '').trim();
  return t ? {id, t, done: false, kl: kl || ''} : null;
}

/* Klasse eines bestehenden To-dos ändern (leer = allgemein). Gibt eine neue Liste zurück. */
export const klasseSetzen = (items, id, kl) => items.map(x => x.id === id ? {...x, kl: kl || ''} : x);
