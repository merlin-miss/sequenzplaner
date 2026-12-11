/* Desktop-App (Tauri): Daten als JSON-Dateien im App-Datenordner, Exporte über den Speichern-Dialog,
   KI mit eigenem Anthropic-Schlüssel aus dem Schlüsselbund. */
import {invoke} from '@tauri-apps/api/core';
import {save} from '@tauri-apps/plugin-dialog';
import {getVersion} from '@tauri-apps/api/app';
import {check} from '@tauri-apps/plugin-updater';
import {relaunch} from '@tauri-apps/plugin-process';
import {erzeugeKi} from './ki-anthropic.js';

export const verfuegbar = () => typeof window.__TAURI_INTERNALS__ !== 'undefined';

/* Firestore-artiger Speicher über einer Datei je Sammlung */
function dateiStore(start) {
  const daten = {}, hoerer = {}, kette = {};
  for (const [c, arr] of Object.entries(start)) daten[c] = new Map((Array.isArray(arr) ? arr : []).filter(d => d && d.id).map(d => [String(d.id), d]));
  const snap = c => ({docs: [...(daten[c] || new Map()).values()].map(d => { const {id, ...rest} = d; return {id, data: () => rest}; }), metadata: {fromCache: false}});
  const melden = c => (hoerer[c] || []).forEach(([cb]) => cb(snap(c)));
  /* Schreibvorgänge je Sammlung nacheinander, damit keine ältere Fassung eine neuere überschreibt */
  const sichern = c => (kette[c] = (kette[c] || Promise.resolve()).catch(() => {}).then(() => invoke('daten_speichern', {sammlung: c, inhalt: [...daten[c].values()]})));
  return {
    collection(c) {
      if (!daten[c]) daten[c] = new Map();
      return {
        onSnapshot(cb, err) { (hoerer[c] ||= []).push([cb, err]); queueMicrotask(() => cb(snap(c))); return () => { hoerer[c] = hoerer[c].filter(h => h[0] !== cb); }; },
        doc(id) {
          return {
            async set(obj) { daten[c].set(String(id), {...obj, id: String(id)}); melden(c); await sichern(c); },
            async delete() { daten[c].delete(String(id)); melden(c); await sichern(c); },
          };
        },
      };
    },
  };
}

const dateien = {
  async save({filename, data}) {
    const ext = (filename.split('.').pop() || '').toLowerCase();
    const pfad = await save({defaultPath: filename, filters: ext ? [{name: ext.toUpperCase(), extensions: [ext]}] : []});
    if (!pfad) throw {code: 'cancelled'};
    const bytes = new Uint8Array(await data.arrayBuffer());
    await invoke('datei_schreiben', {pfad, inhalt: Array.from(bytes)});
  },
};

let ordner = '', hatSchluessel = false, version = '';
/* Update-Zustand: null = noch nicht geprüft, false = aktuell, Objekt = verfügbares Update */
let update = null, updStatus = '';

export async function init() {
  const [start, schluessel] = await Promise.all([invoke('daten_laden'), invoke('ki_schluessel_lesen').catch(() => null)]);
  ordner = await invoke('ordner_info').catch(() => '');
  version = await getVersion().catch(() => '');
  hatSchluessel = !!schluessel;
  return {store: dateiStore(start), ai: schluessel ? erzeugeKi(schluessel) : null, files: dateien};
}

/* nach dem Start einmal still nach Updates suchen */
export function start({toast}) {
  setTimeout(async () => {
    try { update = (await check()) || false; if (update) toast(`Version ${update.version} ist da. Installieren unter Einrichtung › Allgemein.`); }
    catch { update = null; }
  }, 4000);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* Zusatzbereich in Einrichtung › Allgemein */
export function einstellungenHtml() {
  const upd = update ? `<p class="hint" style="margin:0 0 8px"><b>Version ${esc(update.version)} ist verfügbar.</b>${update.body ? ' ' + esc(update.body).slice(0, 300) : ''}</p><button class="btn pri" data-act="pl:updInst">Jetzt installieren und neu starten</button>`
    : `<button class="btn" data-act="pl:updCheck">Nach Updates suchen</button>`;
  return `<h3>Desktop-App${version ? ' · Version ' + esc(version) : ''}</h3>
    <div class="row first" style="gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px">${upd}<span class="hint" id="plUpd">${esc(updStatus)}</span></div>
    <p class="hint" style="margin-top:-4px">Deine Daten liegen auf diesem Rechner in <code>${esc(ordner)}</code>. Bei jedem Start wird ein Sicherungsstand angelegt (die letzten 10 bleiben).</p>
    <h3 style="margin-top:18px">KI-Funktionen</h3>
    <p class="hint" style="margin-top:-4px">${hatSchluessel ? 'Ein Anthropic-API-Schlüssel ist im Schlüsselbund hinterlegt. KI-Funktionen sind aktiv.' : 'Für Stundentitel, Lernziele und das Stundenplan-Foto braucht die App einen eigenen Anthropic-API-Schlüssel (anlegen unter console.anthropic.com › API Keys). Abgerechnet wird nach Verbrauch über dein Anthropic-Konto.'}</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap"><input type="password" id="plKey" autocomplete="off" placeholder="${hatSchluessel ? 'Neuen Schlüssel eingeben' : 'sk-ant-…'}" aria-label="Anthropic-API-Schlüssel" style="flex:1;min-width:220px">
    <button class="btn pri" data-act="pl:keySet">Speichern</button>${hatSchluessel ? '<button class="btn" data-act="pl:keyDel">Schlüssel entfernen</button>' : ''}</div>`;
}

export async function aktion(act, {toast, neu}) {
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
    if (act === 'pl:keySet') {
      const v = document.getElementById('plKey')?.value.trim();
      if (!v) { toast('Bitte zuerst einen Schlüssel eingeben.'); return; }
      await invoke('ki_schluessel_setzen', {schluessel: v});
      location.reload();
    } else if (act === 'pl:keyDel') {
      await invoke('ki_schluessel_loeschen');
      location.reload();
    }
  } catch (e) {
    if (act.startsWith('pl:upd')) { updStatus = 'Update nicht möglich: ' + (e?.message || e); neu?.(); return; }
    toast('Schlüsselbund: ' + (e?.message || e));
  }
}
