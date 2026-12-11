/* Plattform-Adapter
   Die App spricht nur über drei Schnittstellen mit ihrer Umgebung:
   - store: Datenbank mit Firestore-artiger API
       collection(name).onSnapshot(cb, err) · collection(name).doc(id).set(obj) · collection(name).doc(id).delete()
       cb bekommt {docs: [{id, data()}], metadata: {fromCache}}; null = keine Speicherung (App nutzt memStore)
   - ai: KI mit json(prompt, {images, signal, modelTier}) → Objekt/Array und optional limits() → {images}; null = KI aus
   - files: Dateien mit save({filename, data: Blob}); null = Text-zum-Kopieren-Dialog
   Optional: einstellungenHtml() und aktion(act, {toast, neu}) für einen eigenen Bereich in Einrichtung › Allgemein,
   start({toast}) nach dem Laden (z. B. Update-Prüfung).
   Umsetzungen: tauri (Desktop-App), claude (Artifact), browser (Entwicklung/PWA, vorerst ohne Speicherung). */
import * as tauri from './tauri.js';
import * as claude from './claude.js';
import * as browser from './browser.js';

const umsetzung = tauri.verfuegbar() ? tauri : claude.verfuegbar() ? claude : browser;
export const name = umsetzung === tauri ? 'tauri' : umsetzung === claude ? 'claude' : 'browser';

export const platform = {
  name,
  init: () => umsetzung.init(),
  einstellungenHtml: () => umsetzung.einstellungenHtml?.() || '',
  aktion: (act, hilfe) => umsetzung.aktion?.(act, hilfe),
  start: hilfe => umsetzung.start?.(hilfe),
};
