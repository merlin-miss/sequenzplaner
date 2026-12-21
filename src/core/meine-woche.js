/* Sequenzplaner – Seite „Meine Woche“: reine Regeln ohne Oberfläche (Klassenfarbe, Pausen, Aufsicht, Kennzahlen, Zusammenfassung) */

/* Palette für Klassenfarben: Index am Klassenmodell (k.farbe), sonst nach Reihenfolge im Schuljahr */
export const KLASSENFARBEN = ['#2f5f8f', '#2a9d8f', '#e0475b', '#b07d4f', '#4a6fa5', '#7c3aed', '#0d9488', '#c026d3'];
export function klassenFarbe(k, reihe = 0) {
  const i = Number.isInteger(k?.farbe) ? k.farbe : reihe;
  return KLASSENFARBEN[((i % KLASSENFARBEN.length) + KLASSENFARBEN.length) % KLASSENFARBEN.length];
}

/* Pausenmodell der Stundenzeiten: eine Pause folgt auf Stunde „nach“ und dauert „minuten“.
   Fehlt der Eintrag in den Einstellungen, gelten diese Standardwerte. */
export const DEF_PAUSEN = [{nach: 2, minuten: 15}, {nach: 4, minuten: 15}];
export function pausenAus(z) {
  const L = Array.isArray(z?.pausen) ? z.pausen : DEF_PAUSEN;
  return L.map(p => ({nach: Number(p.nach), minuten: Number(p.minuten) || 15})).filter(p => p.nach > 0);
}
/* Uhrzeit „HH:MM“ plus Minuten */
export const plusMinuten = (hhmm, m) => { const [h, mi] = String(hhmm).split(':').map(Number); const t = ((h * 60 + mi + m) % 1440 + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
/* Zeitfenster einer Pause nach Stunde „nach“: Ende der Stunde bis Beginn der nächsten, sonst Beginn + Dauer */
export function pauseZeit(beginn, dauer, p) {
  const von = plusMinuten(beginn[p.nach - 1] || '00:00', Number(dauer) || 45);
  return {von, bis: plusMinuten(von, p.minuten)};
}

/* Pausenaufsicht: nur lesen. Schlüssel „YYYY-MM-DD|Stunde nach der Pause“ → Name */
export const aufsichtSchluessel = (dkey, nach) => `${dkey}|${nach}`;

/* Kennzahlen der angezeigten Woche. Stunden ohne Plan-Eintrag (Ferien, Termine) zählen nicht mit. */
export function kennzahlenWoche(eintraege) {
  const zaehl = eintraege.filter(e => !e.aus);
  const stunden = zaehl.length;
  const ln = zaehl.filter(e => e.it && (e.it.typ === 'sa' || e.it.typ === 'ka')).length;
  const offen = zaehl.filter(e => !e.geplant).length;
  return {stunden, ln, offen};
}
/* Zusammenfassung unter der Legende */
export function wochenZusammenfassung(eintraege) {
  const k = kennzahlenWoche(eintraege);
  return k.stunden ? {text: `Diese Woche: ${k.stunden - k.offen} von ${k.stunden} Stunden geplant`, leer: false} : {text: 'Diese Woche sind keine Stunden eingetragen.', leer: true};
}
/* Planstatus der Klasse für den Chip: im Plan oder nicht im Plan */
export function planStatus(k, p) {
  return p ? {im: true, text: 'im Plan'} : {im: false, text: 'nicht im Plan'};
}
