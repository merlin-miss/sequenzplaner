/* Stundenplanung je Stunde (plan.items[]):
   ziele      Lernziele (Liste, vorhandenes Feld)
   ablauf     optionale Textfelder {einstieg, erarbeitung, sicherung, uebung}
   geplant    Status „fertig geplant“ (boolesch). Getrennt vom Text: eine Stunde mit Inhalt ist noch nicht automatisch fertig.
   Die Felder sind pro Klasse eigen (LOKAL in alltag.js). */

export const ABLAUF = [['einstieg', 'Einstieg'], ['erarbeitung', 'Erarbeitung'], ['sicherung', 'Sicherung'], ['uebung', 'Übung']];

const text = v => String(v ?? '').trim();
const hat = liste => Array.isArray(liste) && liste.some(x => text(x));

/* Hinterlegt ist eine Planung, sobald Lernziele, Inhalte oder ein Ablaufabschnitt Text haben. Ein reiner Stundenname zählt nicht. */
export function hatPlanung(it) {
  if (!it) return false;
  return hat(it.ziele) || hat(it.inhalte) || ABLAUF.some(([k]) => !!text(it.ablauf?.[k]));
}

/* fertig: als fertig geplant markiert (oder schon gehalten) · arbeit: Planung vorhanden, aber nicht abgeschlossen · offen: keine Planung */
export function stundenStatus(it) {
  if (it && (it.geplant || it.gehalten)) return 'fertig';
  return hatPlanung(it) ? 'arbeit' : 'offen';
}

/* Ablauf aus dem Formular übernehmen; leere Abschnitte werden entfernt */
export function ablaufBereinigen(ablauf = {}) {
  const neu = {};
  for (const [k] of ABLAUF) { const t = text(ablauf[k]); if (t) neu[k] = t; }
  return neu;
}
