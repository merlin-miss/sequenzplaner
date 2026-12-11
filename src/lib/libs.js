/* Bibliotheken für die Exporte, erst bei Bedarf geladen (früher per CDN).
   Sie werden wie bisher unter window.jspdf und window.XLSX bereitgestellt, damit der App-Code unverändert bleibt. */
export async function jspdf() {
  if (!window.jspdf) window.jspdf = await import('jspdf');
}
let autotableBereit = false;
export async function autotable() {
  await jspdf();
  if (autotableBereit) return;
  const {applyPlugin} = await import('jspdf-autotable');
  applyPlugin(window.jspdf.jsPDF);
  autotableBereit = true;
}
export async function xlsx() {
  if (!window.XLSX) window.XLSX = await import('xlsx');
}
