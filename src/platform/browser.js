/* Browser ohne Claude (Entwicklung, später PWA).
   Vorerst ohne dauerhafte Speicherung: die App nutzt dann ihren Arbeitsspeicher-Store.
   IndexedDB-Store folgt in M5, Tauri-Store in M3. */
export async function init() {
  return {store: null, ai: null, files: null};
}
