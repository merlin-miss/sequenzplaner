/* Sequenzplaner – Speicher: Anbindung an die Plattform (dbStore, memStore, put, del) (aus app.js ausgelagert) */
import {GRAB_ID, grabMit, stempeln} from '../core/abgleich.js';
import {COLL, S} from '../core/zustand.js';
import {app, loaded, toast} from './helfer.js';

/* ---------- Speicher ---------- */
export function dbStore(db, onChange, onError) {
  return {kind: 'db',
    start() { for (const c of COLL) db.collection(c).onSnapshot(snap => { S[c] = snap.docs.map(d => ({...d.data(), id: d.id})); if (!snap.metadata.fromCache) loaded.add(c); onChange(); }, e => onError(e)); },
    async save(c, o) { const {id, ...rest} = o; await db.collection(c).doc(id).set(JSON.parse(JSON.stringify(rest))); },
    async remove(c, id) { await db.collection(c).doc(id).delete(); }};
}
export function memStore(onChange) {
  return {kind: 'memory', start() { onChange(); },
    async save(c, o) { const i = S[c].findIndex(x => x.id === o.id); S[c] = i >= 0 ? S[c].map((x, j) => j === i ? o : x) : [...S[c], o]; onChange(); },
    async remove(c, id) { S[c] = S[c].filter(x => x.id !== id); onChange(); }};
}
/* Jeder Eintrag bekommt beim Speichern einen Zeitstempel (_g) für den Abgleich zwischen Geräten */
export async function put(c, o) { try { await app.store.save(c, stempeln(o)); return true; } catch (e) { toast('Speichern fehlgeschlagen: ' + (e?.code || e?.message || 'Fehler')); return false; } }
/* Löschungen merkt sich der Eintrag einstellungen/geloescht, damit sie beim Abgleich auf anderen Geräten ankommen */
export async function del(c, id) { try { await app.store.remove(c, id); if (!(c === 'einstellungen' && id === GRAB_ID)) await app.store.save('einstellungen', stempeln(grabMit(S.einstellungen.find(x => x.id === GRAB_ID), c, id))); return true; } catch (e) { toast('Löschen fehlgeschlagen: ' + (e?.code || 'Fehler')); return false; } }
