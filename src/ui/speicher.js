/* Sequenzplaner – Speicher: Anbindung an die Plattform (dbStore, memStore, put, del) (aus app.js ausgelagert) */
import {GRAB_ID, grabMit, stempeln} from '../core/abgleich.js';
import {angleichen, partner} from '../core/alltag.js';
import {key} from '../core/datum.js';
import {sjInfo, tage} from '../core/schuljahr.js';
import {stundenPlan} from '../core/stunden.js';
import {COLL, S, plan} from '../core/zustand.js';
import {an, app, loaded, toast} from './helfer.js';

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
/* Gekoppelte Parallelklassen: nach jedem Speichern eines Plans die Partner angleichen (Inhalte und Reihenfolge, nicht Ist-Stand und Termine) */
let syncLauf = false;
export function fixAbbild(k, p) {
  const sj = sjInfo(k.sj), L = stundenPlan(k, sj, tage(sj), p).filter(s => !s.grund), belegt = new Set(p.items.filter(x => x.fix).map(x => x.fix));
  return kk => { const s = L.find(x => key(x) >= kk && !belegt.has(key(x))); if (!s) return kk; belegt.add(key(s)); return key(s); };
}
async function syncPartner(o) {
  syncLauf = true;
  try {
    for (const q of partner(o)) {
      const kq = S.klassen.find(x => x.id === q.id); if (!kq) continue;
      const items = angleichen(o.items, q.items, fixAbbild(kq, q)), cfg = {...(q.cfg || {}), themen: o.cfg?.themen || q.cfg?.themen, uebung: o.cfg?.uebung ?? q.cfg?.uebung};
      if (JSON.stringify(items) !== JSON.stringify(q.items) || JSON.stringify(cfg) !== JSON.stringify(q.cfg)) await app.store.save('plaene', stempeln({...q, items, cfg}));
    }
  } finally { syncLauf = false; }
}
/* Jeder Eintrag bekommt beim Speichern einen Zeitstempel (_g) für den Abgleich zwischen Geräten */
export async function put(c, o) {
  if (c === 'plaene' && !('sync' in o) && plan(o.id)?.sync) o = {...o, sync: plan(o.id).sync}; /* Kopplung bleibt, bis sie ausdrücklich gelöst wird (sync: null) */
  try { await app.store.save(c, stempeln(o)); if (c === 'plaene' && o.sync && !syncLauf && an('parallel')) await syncPartner(o); return true; } catch (e) { toast('Speichern fehlgeschlagen: ' + (e?.code || e?.message || 'Fehler')); return false; } }
/* Löschungen merkt sich der Eintrag einstellungen/geloescht, damit sie beim Abgleich auf anderen Geräten ankommen */
export async function del(c, id) { try { await app.store.remove(c, id); if (!(c === 'einstellungen' && id === GRAB_ID)) await app.store.save('einstellungen', stempeln(grabMit(S.einstellungen.find(x => x.id === GRAB_ID), c, id))); return true; } catch (e) { toast('Löschen fehlgeschlagen: ' + (e?.code || 'Fehler')); return false; } }
