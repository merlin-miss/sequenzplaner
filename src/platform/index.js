/* Plattform-Adapter
   Die App spricht nur über drei Schnittstellen mit ihrer Umgebung:
   - store: Datenbank mit Firestore-artiger API
       collection(name).onSnapshot(cb, err) · collection(name).doc(id).set(obj) · collection(name).doc(id).delete()
       cb bekommt {docs: [{id, data()}], metadata: {fromCache}}; null = keine Speicherung (App nutzt memStore)
   - ai: KI mit json(prompt, {signal, modelTier}) → Objekt/Array und optional limits() → {images}; null = KI aus
   - files: Dateien mit save({filename, data: Blob}); null = Text-zum-Kopieren-Dialog
   Umsetzungen: claude (Artifact), browser (Entwicklung/PWA, vorerst ohne Speicherung), später tauri. */
import * as claude from './claude.js';
import * as browser from './browser.js';

export const name = claude.verfuegbar() ? 'claude' : 'browser';

export const platform = {
  name,
  init: () => (name === 'claude' ? claude.init() : browser.init()),
};
