/* Plattform-Adapter
   Die App spricht nur über drei Schnittstellen mit ihrer Umgebung:
   - store: Datenbank mit Firestore-artiger API
       collection(name).onSnapshot(cb, err) · collection(name).doc(id).set(obj) · collection(name).doc(id).delete()
       cb bekommt {docs: [{id, data()}], metadata: {fromCache}}; null = keine Speicherung (App nutzt memStore)
   - ai: KI mit json(prompt, {images, signal, modelTier}) → Objekt/Array und optional limits() → {images}; null = KI aus
   - files: Dateien mit save({filename, data: Blob}); null = Text-zum-Kopieren-Dialog
   Optional: einstellungenHtml() und aktion(act, {toast, neu}) für den Bereich „App und KI“ im Einstellungen-Menü,
   start({toast}) nach dem Laden (z. B. Update-Prüfung), symbolSetzen(id) für das gewählte App-Symbol (Dock, Fenster).
   Optional: sicherungen {liste() → Namen neueste zuerst, anlegen(art, sammlungen, {immer}) → Name|null, lesen(name) → sammlungen,
   loeschen(name), ort, beimStartSchon, verfuegbar()} für automatische Sicherungsstände (Namen siehe core/sicherung.js).
   Umsetzungen: tauri (Desktop-App), claude (Artifact), browser (Web-App/PWA mit IndexedDB). */
import * as tauri from './tauri.js';
import * as claude from './claude.js';
import * as browser from './browser.js';

const umsetzung = tauri.verfuegbar() ? tauri : claude.verfuegbar() ? claude : browser;
export const name = umsetzung === tauri ? 'tauri' : umsetzung === claude ? 'claude' : 'browser';

export const platform = {
  name,
  appleKi: !!umsetzung.appleKi,
  init: () => umsetzung.init(),
  einstellungenHtml: () => umsetzung.einstellungenHtml?.() || '',
  aktion: (act, hilfe) => umsetzung.aktion?.(act, hilfe),
  start: hilfe => umsetzung.start?.(hilfe),
  /* App-Symbol der Umgebung wechseln (nur die Desktop-App: Dock bzw. Fenster) */
  symbolSetzen: id => umsetzung.symbolSetzen?.(id),
  get abgleichDatei() { return umsetzung.abgleichDatei || null; },
  /* Abruf aus dem Internet (Ferien-Abgleich): in der Desktop-App über das HTTP-Plugin, sonst fetch des Browsers */
  abrufen: (url, o) => (umsetzung.abrufen || ((...a) => window.fetch(...a)))(url, o),
  get sicherungen() { const s = umsetzung.sicherungen; return s && (!s.verfuegbar || s.verfuegbar()) ? s : null; },
};
