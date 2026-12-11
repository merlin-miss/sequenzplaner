/* Firestore-artiger Speicher im Arbeitsspeicher, der jede Sammlung nach jeder Änderung als Ganzes sichert.
   Genutzt von der Desktop-App (JSON-Datei je Sammlung) und der Web-App (IndexedDB).
   start: {sammlung: [docs mit id]} · sichern(sammlung, docs[]) → Promise */
export function kartenSpeicher(start, sichern) {
  const daten = {}, hoerer = {}, kette = {};
  for (const [c, arr] of Object.entries(start || {})) daten[c] = new Map((Array.isArray(arr) ? arr : []).filter(d => d && d.id).map(d => [String(d.id), d]));
  const snap = c => ({docs: [...(daten[c] || new Map()).values()].map(d => { const {id, ...rest} = d; return {id, data: () => rest}; }), metadata: {fromCache: false}});
  const melden = c => (hoerer[c] || []).forEach(([cb]) => cb(snap(c)));
  /* Schreibvorgänge je Sammlung nacheinander, damit keine ältere Fassung eine neuere überschreibt */
  const schreiben = c => (kette[c] = (kette[c] || Promise.resolve()).catch(() => {}).then(() => sichern(c, [...daten[c].values()])));
  return {
    collection(c) {
      if (!daten[c]) daten[c] = new Map();
      return {
        onSnapshot(cb, err) { (hoerer[c] ||= []).push([cb, err]); queueMicrotask(() => cb(snap(c))); return () => { hoerer[c] = hoerer[c].filter(h => h[0] !== cb); }; },
        doc(id) {
          return {
            async set(obj) { daten[c].set(String(id), {...obj, id: String(id)}); melden(c); await schreiben(c); },
            async delete() { daten[c].delete(String(id)); melden(c); await schreiben(c); },
          };
        },
      };
    },
  };
}
