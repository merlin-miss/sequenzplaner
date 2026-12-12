/* Automatische Sicherungsstände (Desktop: Ordner sicherungen/, Web-App: IndexedDB).
   Reine Funktionen, damit sie ohne Browser testbar sind: Fingerabdruck der Daten, Fälligkeit, Aufräumen, Namen. */

/* Wie oft gesichert wird (Minuten), solange die App offen ist; 0 = aus. Beim Start wird immer gesichert, wenn an. */
export const AUTO = [[0, 'Aus'], [60, 'Jede Stunde'], [240, 'Alle 4 Stunden'], [1440, 'Einmal am Tag']];
export const AUTO_STANDARD = 60;
/* Wie viele der neuesten Stände bleiben; zusätzlich je ein Stand für jeden der letzten TAGE Tage */
export const BEHALTEN = [[10, '10 neueste'], [20, '20 neueste'], [50, '50 neueste']];
export const BEHALTEN_STANDARD = 10;
export const TAGE = 14;
export const ARTEN = {start: 'beim Start', auto: 'automatisch', hand: 'von Hand', vorher: 'vor dem Zurückholen'};

export const autoMinuten = ui => (ui && ui.bkAuto != null && AUTO.some(([m]) => m === Number(ui.bkAuto))) ? Number(ui.bkAuto) : AUTO_STANDARD;
export const behalten = ui => BEHALTEN.some(([n]) => n === Number(ui?.bkBehalten)) ? Number(ui.bkBehalten) : BEHALTEN_STANDARD;

/* Kurzer Fingerabdruck (FNV-1a, 32 Bit) über die Sammlungen in fester Reihenfolge: gleiche Daten = gleicher Wert */
export function fingerabdruck(sammlungen, reihenfolge = Object.keys(sammlungen || {}).sort()) {
  let h = 0x811c9dc5;
  const text = JSON.stringify(reihenfolge.map(c => [c, sammlungen?.[c] || []]));
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36) + '.' + text.length.toString(36);
}

/* Ist eine automatische Sicherung fällig? jetzt/letzte in Millisekunden, fp = aktueller, letzterFp = zuletzt gesicherter Fingerabdruck */
export function autoFaellig({minuten, jetzt, letzte, fp, letzterFp}) {
  if (!minuten) return false;
  if (fp && fp === letzterFp) return false; /* nichts geändert */
  if (!letzte) return true;
  return jetzt - letzte >= minuten * 60000;
}

/* Name eines Sicherungsstands: JJJJ-MM-TT_HHMMSS-art (lokale Zeit, sortiert sich zeitlich) */
const z2 = n => String(n).padStart(2, '0');
export function stempel(d, art) {
  return `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}_${z2(d.getHours())}${z2(d.getMinutes())}${z2(d.getSeconds())}-${art}`;
}
/* Name zurück in {id, zeit: Date, tag: JJJJ-MM-TT, art}; alte Desktop-Stände ohne Art gelten als „beim Start“ */
export function ausStempel(id) {
  const m = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})(?:-([a-z]+))?$/.exec(String(id));
  if (!m) return null;
  const [, j, mo, t, h, mi, s, art] = m;
  return {id: String(id), zeit: new Date(+j, +mo - 1, +t, +h, +mi, +s), tag: `${j}-${mo}-${t}`, art: ARTEN[art] ? art : 'start'};
}

/* Welche Stände dürfen weg? Bleiben: die `anzahl` neuesten und der jeweils letzte Stand der letzten `tage` Kalendertage.
   ids: Namen wie von stempel(); heute: JJJJ-MM-TT. Gibt die zu löschenden Namen zurück. */
export function aufraeumen(ids, anzahl, heute, tage = TAGE) {
  const staende = ids.map(ausStempel).filter(Boolean).sort((a, b) => b.id.localeCompare(a.id));
  const grenze = new Date(heute + 'T12:00:00'); grenze.setDate(grenze.getDate() - tage + 1);
  const ab = `${grenze.getFullYear()}-${z2(grenze.getMonth() + 1)}-${z2(grenze.getDate())}`;
  const bleibt = new Set(staende.slice(0, anzahl).map(s => s.id)), tagGesehen = new Set();
  for (const s of staende) if (s.tag >= ab && !tagGesehen.has(s.tag)) { tagGesehen.add(s.tag); bleibt.add(s.id); }
  return staende.filter(s => !bleibt.has(s.id)).map(s => s.id);
}
