/* Sequenzplaner – Abgleich mit einem anderen Gerät über eine Datei (z. B. in iCloud Drive) */
import {abgleichen, aenderungen} from '../core/abgleich.js';
import {heute, kurzD} from '../core/datum.js';
import {fingerabdruck} from '../core/sicherung.js';
import {COLL} from '../core/zustand.js';
import {platform} from '../platform/index.js';
import {render} from './ansichten.js';
import {speichern} from './export.js';
import {$, app, esc, toast, ui, saveUi} from './helfer.js';
import {closeDlg} from './ical.js';
import {bkObjekt, sammlungenJetzt} from './sicherung.js';
import {loaded} from './helfer.js';
import {renderEinst} from './einstellungen.js';

export const ABGLEICH_DATEI = 'Sequenzplaner_Abgleich.json';
let wartet = null;

/* Datei lesen, mit dem eigenen Stand vergleichen und die Änderungen zur Bestätigung anzeigen */
export function abglPruefen(text) {
  let o; try { o = JSON.parse(text); } catch { toast('Die Datei ist keine gültige Sicherung.'); return; }
  if (o?.format !== 'sequenzplaner-backup' || !o.sammlungen || typeof o.sammlungen !== 'object') { toast('Das ist keine Datei des Sequenzplaners.'); return; }
  if (Number(o.version) > 1) { toast('Die Datei stammt aus einer neueren Version.'); return; }
  const fremd = {}; for (const c of COLL) fremd[c] = (Array.isArray(o.sammlungen[c]) ? o.sammlungen[c] : []).filter(x => x && x.id);
  const e = abgleichen(sammlungenJetzt(), fremd);
  wartet = e;
  const z = e.zahlen, n = aenderungen(e);
  const zeile = (t, v) => v ? `<tr><td>${t}</td><td class="n">${v}</td></tr>` : '';
  const dl = $('dlg'); dl.className = '';
  dl.innerHTML = `<form method="dialog"><h3>Mit der Datei abgleichen</h3>
    <p class="hint" style="margin:0">Datei vom ${o.erstellt ? esc(new Date(o.erstellt).toLocaleString('de-DE')) : 'unbekannt'}. Je Eintrag gilt der neuere Stand; nichts wird ohne Grund überschrieben.</p>
    <table class="t"><tbody>${zeile('Aus der Datei übernommen (neuer oder neu)', z.uebernommen + z.neu)}${zeile('Dort gelöscht, hier entfernt', z.geloescht)}${zeile('Hier neuer, bleibt', z.lokalNeuer)}${zeile('Schon gleich', z.gleich)}${zeile('Gleicher Zeitpunkt, anderer Inhalt (hier behalten)', z.konflikte)}</tbody></table>
    ${n ? '' : '<p class="hint">Hier gibt es nichts zu übernehmen.</p>'}
    <p class="hint" style="margin:6px 0 0">Danach legst du die aktualisierte Datei am selben Ort ab (ersetzen), damit das andere Gerät sie beim nächsten Abgleich bekommt.</p>
    <div class="acts"><button class="btn pri" type="button" data-act="abglAnwenden">Abgleichen und Datei speichern</button><button class="btn" type="button" data-act="abglNurHier">Nur abgleichen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.showModal();
}

async function anwenden() {
  const e = wartet; if (!e) return null; wartet = null;
  return {e, fehler: await uebernehmen(e)};
}
async function uebernehmen(e) {
  let fehler = 0;
  for (const [c, docs] of Object.entries(e.neu)) for (const d of docs) { try { await app.store.save(c, d); } catch { fehler++; } }
  for (const {c, id} of e.weg) { try { await app.store.remove(c, id); } catch { fehler++; } }
  return fehler;
}

/* aktuellen Stand als Abgleichsdatei speichern (ohne Vergleich), z. B. beim ersten Mal */
export async function abglExport() {
  const t = JSON.stringify(bkObjekt(sammlungenJetzt()), null, 2);
  await speichern(ABGLEICH_DATEI, new Blob([t], {type: 'application/json'}), t);
}

export async function abglAnwenden(mitDatei) {
  const r = await anwenden(); if (!r) return;
  if ($('dlg').open) closeDlg();
  ui.abglLetzt = heute(); saveUi();
  const n = aenderungen(r.e);
  toast(r.fehler ? `Abgleich mit ${r.fehler} Fehlern.` : n ? `Abgeglichen: ${n} Änderung${n === 1 ? '' : 'en'} übernommen.` : 'Abgeglichen: alles war schon gleich.');
  if (mitDatei) {
    await abglExport();
  }
  if ($('einst').open) renderEinst();
  render();
}

/* ---------- Automatischer Abgleich (Desktop-App): Datei in iCloud Drive lesen, zusammenführen, zurückschreiben ---------- */
const sortiert = sam => Object.fromEntries(COLL.map(c => [c, (sam[c] || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))]));
const gleichStand = (a, b) => fingerabdruck(sortiert(a), COLL) === fingerabdruck(sortiert(b), COLL);
let laeuft = false, plan = null;
export const abglOrdnerNamen = () => ui.abglOrdner || 'iCloud Drive › Sequenzplaner';
export function abglStatus() {
  if (ui.abglFehler) return 'Abgleich nicht möglich: ' + ui.abglFehler;
  return ui.abglLetzt ? 'Zuletzt abgeglichen am ' + kurzD(ui.abglLetzt) + String(ui.abglLetzt).slice(2, 4) + '.' : 'Noch nie abgeglichen.';
}
export async function abglAuto() {
  const P_ = platform.abgleichDatei;
  if (!P_ || !ui.abglAuto || laeuft || loaded.size !== COLL.length) return;
  laeuft = true;
  try {
    const ordner = ui.abglOrdner || await P_.standardordner();
    if (!ordner) throw new Error('iCloud Drive nicht gefunden, bitte unter „Ordner wählen“ einen Ordner angeben');
    const pfad = ordner.replace(/[\\/]+$/, '') + '/' + ABGLEICH_DATEI;
    const text = await P_.lesen(pfad);
    let fremd = {};
    if (text) {
      const o = JSON.parse(text);
      if (o?.format !== 'sequenzplaner-backup' || !o.sammlungen) throw new Error('die Datei im Ordner ist keine Abgleichsdatei');
      for (const c of COLL) fremd[c] = (Array.isArray(o.sammlungen[c]) ? o.sammlungen[c] : []).filter(x => x && x.id);
    }
    const e = abgleichen(sammlungenJetzt(), fremd);
    if (aenderungen(e) > 0) await platform.sicherungen?.anlegen?.('vorher', sammlungenJetzt(), {immer: true}).catch(() => {});
    const fehler = aenderungen(e) > 0 || Object.keys(e.neu).length ? await uebernehmen(e) : 0;
    if (!text || !gleichStand(fremd, e.zusammen)) await P_.schreiben(pfad, JSON.stringify(bkObjekt(e.zusammen), null, 2));
    ui.abglFehler = fehler ? fehler + ' Einträge konnten nicht gespeichert werden' : '';
    ui.abglLetzt = heute(); saveUi();
  } catch (err) { ui.abglFehler = err?.message || String(err); saveUi(); }
  finally { laeuft = false; if ($('einst').open && ui.es === 'daten') renderEinst(); }
}
/* nach Änderungen kurz warten, dann abgleichen (beim ersten Mal nach dem Start schneller) */
export function abglPlan(sofort = false) {
  if (!platform.abgleichDatei || !ui.abglAuto) return;
  clearTimeout(plan); plan = setTimeout(abglAuto, sofort ? 2500 : 20000);
}
export async function abglOrdnerWaehlen() {
  const p = await platform.abgleichDatei?.waehleOrdner(); if (!p) return;
  ui.abglOrdner = p; ui.abglFehler = ''; saveUi(); renderEinst(); abglAuto();
}
export function initAbgleich1() {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) abglPlan(true); });
}
