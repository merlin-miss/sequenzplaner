/* Sequenzplaner – Gesamtsicherung und automatische Sicherungsstände (aus app.js ausgelagert) */
import {heute} from '../core/datum.js';
import {ARTEN as SB_ARTEN, AUTO, BEHALTEN, TAGE as SB_TAGE, aufraeumen, ausStempel, autoFaellig, autoMinuten, behalten, fingerabdruck} from '../core/sicherung.js';
import {COLL, S} from '../core/zustand.js';
import {platform} from '../platform/index.js';
import {render} from './ansichten.js';
import {renderEinst} from './einstellungen.js';
import {speichern} from './export.js';
import {$, esc, loaded, opts, saveUi, toast, ui} from './helfer.js';
import {closeDlg} from './ical.js';
import {del, put} from './speicher.js';
import {MAC} from './suche.js';

/* ---------- Gesamtsicherung (Umzug in die installierbare App) ---------- */
export const BK_NAMEN = {klassen: 'Klassen', termine: 'Termine', regeln: 'Regeln', schuljahre: 'Schuljahre', einstellungen: 'Einstellungen', themen: 'Themen', plaene: 'Sequenzen', material: 'Material', operatoren: 'Operatorenlisten', dienste: 'Dienste'};
let bkWartet = null;
export const sammlungenJetzt = () => { const o = {}; for (const c of COLL) o[c] = JSON.parse(JSON.stringify(S[c])); return o; };
export const bkObjekt = (sammlungen, erstellt = new Date()) => ({format: 'sequenzplaner-backup', version: 1, schema: 1, erstellt: erstellt.toISOString(), quelle: platform.name === 'claude' ? 'claude-artifact' : platform.name, anzahl: Object.fromEntries(COLL.map(c => [c, (sammlungen[c] || []).length])), sammlungen});
export async function bkExport() {
  const o = bkObjekt(sammlungenJetzt());
  const t = JSON.stringify(o, null, 2), d = heute();
  await speichern(`Sequenzplaner_Sicherung_${d}.json`, new Blob([t], {type: 'application/json'}), t);
  ui.bkLetzt = d; saveUi(); if ($('einst').open) renderEinst();
}
export function bkPruefen(text) {
  let o; try { o = JSON.parse(text); } catch { toast('Die Datei ist keine gültige Sicherung.'); return; }
  if (o?.format !== 'sequenzplaner-backup' || !o.sammlungen || typeof o.sammlungen !== 'object') { toast('Das ist keine Gesamtsicherung des Sequenzplaners.'); return; }
  if (Number(o.version) > 1) { toast('Diese Sicherung stammt aus einer neueren Version und kann hier nicht eingespielt werden.'); return; }
  const daten = {}; for (const c of COLL) daten[c] = (Array.isArray(o.sammlungen[c]) ? o.sammlungen[c] : []).filter(x => x && x.id);
  const sum = COLL.reduce((a, c) => a + daten[c].length, 0);
  if (!sum) { toast('Die Sicherung enthält keine Einträge.'); return; }
  bkWartet = daten;
  const zeilen = COLL.map(c => `<tr><td>${esc(BK_NAMEN[c])}</td><td class="n">${daten[c].length}</td><td class="n">${S[c].length}</td></tr>`).join('');
  const dl = $('dlg'); dl.className = '';
  dl.innerHTML = `<form method="dialog"><h3>Sicherung wiederherstellen?</h3><p class="hint" style="margin:0">Erstellt ${o.erstellt ? esc(new Date(o.erstellt).toLocaleString('de-DE')) : 'unbekannt'}. Einträge mit gleicher Kennung werden überschrieben, alles andere bleibt.</p>
    <table class="t"><thead><tr><th>Bereich</th><th class="n">in der Sicherung</th><th class="n">jetzt vorhanden</th></tr></thead><tbody>${zeilen}</tbody></table>
    <div class="acts"><button class="btn pri" type="button" data-act="bkRestore">${sum} Einträge einspielen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.showModal();
}
export async function bkRestore(b) {
  const daten = bkWartet; if (!daten) return; bkWartet = null;
  b.disabled = true; let ok = 0, fehler = 0; const jobs = [];
  for (const c of COLL) for (const doc of daten[c]) jobs.push(() => put(c, doc).then(r => r ? ok++ : fehler++));
  for (let i = 0; i < jobs.length; i += 20) { b.textContent = `Wird eingespielt … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`; await Promise.all(jobs.slice(i, i + 20).map(f => f())); }
  if ($('dlg').open) closeDlg();
  toast(fehler ? `${ok} Einträge eingespielt, ${fehler} fehlgeschlagen.` : `Sicherung eingespielt: ${ok} Einträge.`);
  render();
}
/* ---------- Automatische Sicherungsstände (Desktop: Ordner sicherungen/, Web-App: eigene IndexedDB) ---------- */
const sb = {letzte: 0, fp: '', liste: null, laeuft: false, wartet: null};
const sbBereit = () => platform.sicherungen && loaded.size === COLL.length;
const sbZeit = st => st.zeit.toLocaleString('de-DE', {weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
/* Stand anlegen. Ohne immer: nur, wenn sich seit dem letzten Stand etwas geändert hat. Gibt den Namen zurück, '' = unverändert, null = Fehler */
async function sbAnlegen(art, {immer = false} = {}) {
  const P_ = platform.sicherungen; if (!sbBereit() || sb.laeuft) return null;
  const daten = sammlungenJetzt(), fp = fingerabdruck(daten, COLL);
  if (!immer && fp === sb.fp) return '';
  if (!COLL.some(c => daten[c].length)) return ''; /* noch keine Daten */
  sb.laeuft = true;
  try {
    const name = await P_.anlegen(art, daten, {immer});
    sb.fp = fp; sb.letzte = Date.now(); ui.bkFp = fp; ui.bkAutoZeit = sb.letzte; saveUi();
    await sbAufraeumen();
    return name || '';
  } catch (e) { console.warn('Sicherung fehlgeschlagen', e); return null; }
  finally { sb.laeuft = false; }
}
export async function sbAufraeumen() {
  const P_ = platform.sicherungen; if (!P_) return;
  try {
    const namen = await P_.liste(), weg = new Set(aufraeumen(namen, behalten(ui), heute(), SB_TAGE));
    for (const n of weg) await P_.loeschen(n);
    sb.liste = namen.filter(n => !weg.has(n));
  } catch (e) { console.warn('Aufräumen der Sicherungen fehlgeschlagen', e); }
  if ($('einst').open && ui.es === 'daten') sbRender();
}
/* regelmäßig, solange die App offen ist */
async function sbAuto() {
  if (!sbBereit() || document.hidden && platform.name !== 'browser') return;
  const minuten = autoMinuten(ui); if (!minuten) return;
  const fp = fingerabdruck(sammlungenJetzt(), COLL);
  if (autoFaellig({minuten, jetzt: Date.now(), letzte: sb.letzte, fp, letzterFp: sb.fp})) await sbAnlegen('auto');
}
/* einmal nach dem Laden aller Daten */
export let sbGestartet = false;
export async function sbStart() {
  if (sbGestartet || !sbBereit()) return; sbGestartet = true;
  const P_ = platform.sicherungen;
  if (P_.beimStartSchon) { sb.fp = fingerabdruck(sammlungenJetzt(), COLL); sb.letzte = Date.now(); } /* Desktop: hat beim Start schon gesichert */
  else { sb.fp = ui.bkFp || ''; sb.letzte = Number(ui.bkAutoZeit) || 0; if (autoMinuten(ui)) await sbAnlegen('start'); }
  await sbAufraeumen();
  setInterval(sbAuto, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sbAuto(); });
}
export async function sbJetzt() {
  if (!platform.sicherungen) { bkExport(); return; }
  if (!sbBereit()) { toast('Die Daten werden noch geladen.'); return; }
  const n = await sbAnlegen('hand');
  toast(n === null ? 'Sicherung fehlgeschlagen.' : n === '' ? 'Der aktuelle Stand ist schon gesichert.' : 'Stand gesichert.');
}
export function sbRender() {
  const box = $('sbOpt'); if (!box) return;
  const P_ = platform.sicherungen;
  if (!P_) { box.innerHTML = ''; return; }
  if (!sb.liste) { box.innerHTML = '<h4 class="eh">Automatische Sicherung</h4><p class="hint">Sicherungsstände werden geladen …</p>'; P_.liste().then(l => { sb.liste = l; sbRender(); }).catch(() => { sb.liste = []; sbRender(); }); return; }
  const ort = P_.ort === 'desktop' ? 'Die Stände liegen im Datenordner der App unter „sicherungen“. Beim Start legt die App immer einen an, wenn sich etwas geändert hat.'
    : 'Die Stände liegen in diesem Browser. Sie helfen bei Versehen, nicht wenn das Gerät verloren geht. Dafür oben die Gesamtsicherung herunterladen.';
  const staende = sb.liste.map(ausStempel).filter(Boolean);
  const zeilen = staende.map(st => `<div class="sbz"><div><strong>${esc(sbZeit(st))}</strong><br><span class="hint">${esc(SB_ARTEN[st.art])}</span></div><div class="sbk"><button class="btn sm" data-act="sbDl" data-v="${esc(st.id)}" title="Als Sicherungsdatei herunterladen">Herunterladen</button><button class="btn sm" data-act="sbHol" data-v="${esc(st.id)}">Zurückholen</button></div></div>`).join('');
  box.innerHTML = `<h4 class="eh">Automatische Sicherung</h4>
    <div class="gen" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr));margin-bottom:8px">
      <div><label class="lbl" for="sbAuto">Sichern, solange die App offen ist</label><select id="sbAuto" data-uiopt="bkAuto">${opts(AUTO, autoMinuten(ui))}</select></div>
      <div><label class="lbl" for="sbBeh">Aufbewahren</label><select id="sbBeh" data-uiopt="bkBehalten">${opts(BEHALTEN, behalten(ui))}</select></div>
    </div>
    <p class="hint" style="margin:0 0 8px">Gesichert wird nur, wenn sich etwas geändert hat${autoMinuten(ui) && !P_.beimStartSchon ? ', und beim Öffnen' : ''}. Zusätzlich bleibt für jeden der letzten ${SB_TAGE} Tage der letzte Stand des Tages. ${esc(ort)}</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><button class="btn" data-act="sbJetzt">Jetzt einen Stand sichern</button><span class="hint nurmaus">${MAC ? '⌘' : 'Strg'}+S</span></div>
    ${staende.length ? `<details${staende.length <= 5 ? ' open' : ''}><summary class="hint" style="cursor:pointer;font-weight:600">${staende.length} ${staende.length === 1 ? 'Stand' : 'Stände'}, neuester: ${esc(sbZeit(staende[0]))}</summary><div class="sbl">${zeilen}</div></details>` : '<p class="hint">Noch kein Stand gesichert.</p>'}`;
}
export async function sbHol(name) {
  const P_ = platform.sicherungen, st = ausStempel(name); if (!P_ || !st) return;
  let roh; try { roh = await P_.lesen(name); } catch (e) { toast('Stand nicht lesbar: ' + (e?.message || e)); return; }
  const daten = {}; for (const c of COLL) daten[c] = (Array.isArray(roh?.[c]) ? roh[c] : []).filter(x => x && x.id);
  sb.wartet = {name, daten};
  const zeilen = COLL.map(c => `<tr><td>${esc(BK_NAMEN[c])}</td><td class="n">${daten[c].length}</td><td class="n">${S[c].length}</td></tr>`).join('');
  if ($('einst').open) $('einst').close();
  const dl = $('dlg'); dl.className = '';
  dl.innerHTML = `<form method="dialog"><h3>Stand vom ${esc(sbZeit(st))} zurückholen?</h3><p class="hint" style="margin:0">Der Stand ersetzt alle Daten: Was seitdem dazugekommen ist, verschwindet, Gelöschtes kommt zurück. Vorher wird der jetzige Stand gesichert, so kannst du es rückgängig machen.</p>
    <table class="t"><thead><tr><th>Bereich</th><th class="n">im Stand</th><th class="n">jetzt</th></tr></thead><tbody>${zeilen}</tbody></table>
    <div class="acts"><button class="btn pri" type="button" data-act="sbHolOk">Stand zurückholen</button><button class="btn" value="x">Abbrechen</button></div></form>`;
  dl.showModal();
}
export async function sbHolOk(b) {
  const w = sb.wartet; if (!w) return; sb.wartet = null;
  b.disabled = true; b.textContent = 'Jetziger Stand wird gesichert …';
  if (await sbAnlegen('vorher', {immer: true}) === null) { b.disabled = false; b.textContent = 'Stand zurückholen'; toast('Der jetzige Stand ließ sich nicht sichern. Nichts geändert.'); sb.wartet = w; return; }
  const jobs = [];
  for (const c of COLL) {
    const neu = new Map(w.daten[c].map(d => [String(d.id), d])), alt = new Map(S[c].map(d => [String(d.id), d]));
    for (const id of alt.keys()) if (!neu.has(id)) jobs.push(() => del(c, id));
    for (const [id, d] of neu) { const a = alt.get(id); if (!a || JSON.stringify({...a, id}) !== JSON.stringify({...d, id})) jobs.push(() => put(c, d)); }
  }
  let fehler = 0;
  for (let i = 0; i < jobs.length; i += 20) { b.textContent = `Wird zurückgeholt … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`; for (const r of await Promise.all(jobs.slice(i, i + 20).map(f => f()))) if (!r) fehler++; }
  if ($('dlg').open) closeDlg();
  toast(fehler ? `Zurückgeholt, aber ${fehler} Änderungen schlugen fehl.` : `Stand vom ${sbZeit(ausStempel(w.name))} zurückgeholt. Der vorherige Stand ist gesichert.`);
  render();
}
export async function sbDl(name) {
  const P_ = platform.sicherungen, st = ausStempel(name); if (!P_ || !st) return;
  try {
    const roh = await P_.lesen(name), t = JSON.stringify(bkObjekt(roh, st.zeit), null, 2);
    await speichern(`Sequenzplaner_Sicherung_${name.replace(/-[a-z]+$/, '')}.json`, new Blob([t], {type: 'application/json'}), t);
  } catch (e) { if (e?.code !== 'cancelled') toast('Nicht möglich: ' + (e?.message || e)); }
}
