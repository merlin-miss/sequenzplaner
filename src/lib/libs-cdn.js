/* Artifact-Fassung: Bibliotheken wie bisher von cdnjs nachladen, damit die Datei klein bleibt.
   Gleiche Schnittstelle wie libs.js. */
const URL = {
  jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
};
function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some(s => s.src === src)) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Bibliothek nicht ladbar'));
    document.head.appendChild(s);
  });
}
export const jspdf = () => loadScript(URL.jspdf);
export const autotable = async () => { await loadScript(URL.jspdf); await loadScript(URL.autotable); };
export const xlsx = () => loadScript(URL.xlsx);
