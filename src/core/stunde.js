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
  return hat(it.ziele) || hat(it.inhalte) || phasenVon(it).some(p => !!text(p.text));
}

/* fertig: als fertig geplant markiert (oder schon gehalten) · sonst offen. Inhalt allein macht die Stunde nicht grün. */
export function stundenStatus(it) {
  return it && (it.geplant || it.gehalten) ? 'fertig' : 'offen';
}

/* Ablauf aus dem Formular übernehmen; leere Abschnitte werden entfernt */
export function ablaufBereinigen(ablauf = {}) {
  const neu = {};
  for (const [k] of ABLAUF) { const t = text(ablauf[k]); if (t) neu[k] = t; }
  return neu;
}

/* ---------- Phasen (Stundenablauf) ----------
   Neu: plan.items[].phasen = [{id, name, min (Ganzzahl, Schritt 5), text}].
   Altbestand: ablauf {einstieg, erarbeitung, sicherung, uebung} wird beim Lesen als Phasen mit 0 Minuten übernommen. */
export const MIN_SCHRITT = 5;

export function phasenVon(it) {
  if (Array.isArray(it?.phasen)) return it.phasen;
  return ABLAUF.map(([k, n]) => ({id: k, name: n, min: 0, text: text(it?.ablauf?.[k])}));
}

export const minutenNorm = v => Math.max(0, Math.round((Number(v) || 0) / MIN_SCHRITT) * MIN_SCHRITT);

/* Summe aller Phasenzeiten, auch ohne Text */
export const summe = phasen => phasen.reduce((s, p) => s + minutenNorm(p.min), 0);

/* unter / genau / ueber die Stundenlänge */
export const summenFarbe = (sum, laenge) => sum < laenge ? 'unter' : sum === laenge ? 'genau' : 'ueber';

/* Neue Phase: nachId = Phase, nach der sie eingefügt wird; sonst am Ende. Name ist Pflicht. */
export function phaseEinfuegen(phasen, name, nachId, id) {
  const neu = {id, name: text(name), min: 0, text: ''};
  const i = nachId ? phasen.findIndex(p => p.id === nachId) : -1;
  return i < 0 ? [...phasen, neu] : [...phasen.slice(0, i + 1), neu, ...phasen.slice(i + 1)];
}

export const phaseLoeschen = (phasen, id) => phasen.filter(p => p.id !== id);

/* Vor dem Speichern: Namen trimmen, Minuten normalisieren, Phasen ohne Namen verwerfen.
   Zusatzfelder aus dem KI-Konfigurator (sozialform, ziel, methode, material, ergebnis) bleiben erhalten. */
export const phasenBereinigen = phasen => phasen
  .filter(p => text(p.name))
  .map(p => ({...p, id: p.id, name: text(p.name), min: minutenNorm(p.min), text: text(p.text)}));
