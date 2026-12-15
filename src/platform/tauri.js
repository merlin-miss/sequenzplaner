/* Desktop-App (Tauri): Daten als JSON-Dateien im App-Datenordner, Exporte über den Speichern-Dialog,
   KI mit eigenem Schlüssel (Anthropic, OpenAI, Gemini, Mistral oder eigener Server) aus dem Schlüsselbund,
   auf dem Mac auch Apples lokales Modell (Apple Intelligence).
   Anfragen an andere Anbieter laufen über das HTTP-Plugin von Tauri, damit Browser-Sperren (CORS) nicht greifen. */
import {invoke} from '@tauri-apps/api/core';
import {open, save} from '@tauri-apps/plugin-dialog';
import {getVersion} from '@tauri-apps/api/app';
import {check} from '@tauri-apps/plugin-updater';
import {relaunch} from '@tauri-apps/plugin-process';
import {fetch as tauriFetch} from '@tauri-apps/plugin-http';
import {kiBereich} from './ki-anbieter.js';
import {kartenSpeicher} from './kartenspeicher.js';

export const verfuegbar = () => typeof window.__TAURI_INTERNALS__ !== 'undefined';

const dateien = {
  async save({filename, data}) {
    const ext = (filename.split('.').pop() || '').toLowerCase();
    const pfad = await save({defaultPath: filename, filters: ext ? [{name: ext.toUpperCase(), extensions: [ext]}] : []});
    if (!pfad) throw {code: 'cancelled'};
    const bytes = new Uint8Array(await data.arrayBuffer());
    await invoke('datei_schreiben', {pfad, inhalt: Array.from(bytes)});
  },
};

let ordner = '', version = '';
/* Apples lokales Modell nur auf dem Mac (Hilfsprogramm neben der App, siehe src-tauri/apple-ki) */
/* Abgleichsdatei im Dateisystem (iCloud Drive): Ordner, lesen, schreiben */
export const abgleichDatei = {
  standardordner: () => invoke('abgleich_standardordner'),
  lesen: pfad => invoke('abgleich_lesen', {pfad}),
  schreiben: (pfad, inhalt) => invoke('abgleich_schreiben', {pfad, inhalt}),
  waehleOrdner: () => open({directory: true, title: 'Ordner für die Abgleichsdatei (z. B. in iCloud Drive)'}),
};
export const appleKi = /Macintosh|Mac OS X/.test(navigator.userAgent);
const ki = kiBereich({
  speicher: {
    lesen: anbieter => invoke('ki_schluessel_lesen', {anbieter}),
    setzen: (anbieter, schluessel) => invoke('ki_schluessel_setzen', {anbieter, schluessel}),
    loeschen: anbieter => invoke('ki_schluessel_loeschen', {anbieter}),
  },
  ort: 'im Schlüsselbund dieses Rechners',
  fetch: (...a) => tauriFetch(...a),
  apple: appleKi ? eingabe => invoke('apple_ki', {eingabe}) : undefined,
});
/* Abrufe aus dem Internet (z. B. Ferien über OpenHolidays) ohne Browser-Sperren */
export const abrufen = (...a) => tauriFetch(...a);
/* Update-Zustand: null = noch nicht geprüft, false = aktuell, Objekt = verfügbares Update */
let update = null, updStatus = '';

/* Sicherungsstände im Datenordner unter sicherungen/ (Rust legt beim Start selbst einen an) */
export const sicherungen = {
  ort: 'desktop',
  beimStartSchon: true,
  liste: async () => (await invoke('sicherungen_liste')).slice().reverse(),
  anlegen: (art, _daten, {immer = false} = {}) => invoke('sicherung_anlegen', {art, immer}),
  lesen: name => invoke('sicherung_lesen', {name}),
  loeschen: name => invoke('sicherung_loeschen', {name}),
};

export async function init() {
  const [start, ai] = await Promise.all([invoke('daten_laden'), ki.init().catch(() => null)]);
  ordner = await invoke('ordner_info').catch(() => '');
  version = await getVersion().catch(() => '');
  return {store: kartenSpeicher(start, (sammlung, inhalt) => invoke('daten_speichern', {sammlung, inhalt})), ai, files: dateien};
}

/* App-Symbol wechseln: Dock (Mac) bzw. Fenster und Taskleiste, solange die App läuft */
export const symbolSetzen = id => invoke('app_symbol_setzen', {id});

/* nach dem Start einmal still nach Updates suchen */
export function start({toast}) {
  setTimeout(async () => {
    try { update = (await check()) || false; if (update) toast(`Version ${update.version} ist da. Installieren unter Einstellungen (Zahnrad) › App und KI.`); }
    catch { update = null; }
  }, 4000);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* Zusatzbereich im Einstellungen-Menü (Zahnrad) › App und KI */
export function einstellungenHtml() {
  const upd = update ? `<p class="hint" style="margin:0 0 8px"><b>Version ${esc(update.version)} ist verfügbar.</b>${update.body ? ' ' + esc(update.body).slice(0, 300) : ''}</p><button class="btn pri" data-act="pl:updInst">Jetzt installieren und neu starten</button>`
    : `<button class="btn" data-act="pl:updCheck">Nach Updates suchen</button>`;
  return `<h3>Desktop-App${version ? ' · Version ' + esc(version) : ''}</h3>
    <div class="row first" style="gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px">${upd}<span class="hint" id="plUpd">${esc(updStatus)}</span></div>
    <p class="hint" style="margin-top:-4px">Deine Daten liegen auf diesem Rechner in <code>${esc(ordner)}</code>. Sicherungsstände liegen dort im Ordner <code>sicherungen</code>, einstellbar unter Datensicherung.</p>
    ${ki.html()}`;
}

export async function aktion(act, {toast, neu}) {
  if (ki.behandelt(act)) return ki.aktion(act, {toast, neu});
  try {
    if (act === 'pl:updCheck') {
      updStatus = 'Suche …'; neu?.();
      update = (await check()) || false;
      updStatus = update ? '' : 'Du hast die neueste Version.'; neu?.();
      return;
    }
    if (act === 'pl:updInst' && update) {
      updStatus = 'Wird geladen …'; neu?.();
      let gesamt = 0, geladen = 0;
      await update.downloadAndInstall(ev => {
        if (ev.event === 'Started') gesamt = ev.data.contentLength || 0;
        if (ev.event === 'Progress') { geladen += ev.data.chunkLength; if (gesamt) { const el = document.getElementById('plUpd'); if (el) el.textContent = `Wird geladen … ${Math.round(geladen / gesamt * 100)} %`; } }
      });
      await relaunch();
      return;
    }
  } catch (e) {
    if (act.startsWith('pl:upd')) { updStatus = 'Update nicht möglich: ' + (e?.message || e); neu?.(); return; }
    toast('Nicht möglich: ' + (e?.message || e));
  }
}
