/* Desktop-App (Tauri): Daten als JSON-Dateien im App-Datenordner, Exporte über den Speichern-Dialog,
   KI mit eigenem Anthropic-Schlüssel aus dem Schlüsselbund. */
import {invoke} from '@tauri-apps/api/core';
import {save} from '@tauri-apps/plugin-dialog';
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

let ordner = '', hatSchluessel = false;

export async function init() {
  const [start, schluessel] = await Promise.all([invoke('daten_laden'), invoke('ki_schluessel_lesen').catch(() => null)]);
  ordner = await invoke('ordner_info').catch(() => '');
  hatSchluessel = !!schluessel;
  return {store: dateiStore(start), ai: schluessel ? erzeugeKi(schluessel) : null, files: dateien};
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* Zusatzbereich in Einrichtung › Allgemein */
export function einstellungenHtml() {
  return `<h3>Desktop-App</h3>
    <p class="hint" style="margin-top:-4px">Deine Daten liegen auf diesem Rechner in <code>${esc(ordner)}</code>. Bei jedem Start wird ein Sicherungsstand angelegt (die letzten 10 bleiben).</p>
    <h3 style="margin-top:18px">KI-Funktionen</h3>
    <p class="hint" style="margin-top:-4px">${hatSchluessel ? 'Ein Anthropic-API-Schlüssel ist im Schlüsselbund hinterlegt. KI-Funktionen sind aktiv.' : 'Für Stundentitel, Lernziele und das Stundenplan-Foto braucht die App einen eigenen Anthropic-API-Schlüssel (anlegen unter console.anthropic.com › API Keys). Abgerechnet wird nach Verbrauch über dein Anthropic-Konto.'}</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap"><input type="password" id="plKey" autocomplete="off" placeholder="${hatSchluessel ? 'Neuen Schlüssel eingeben' : 'sk-ant-…'}" aria-label="Anthropic-API-Schlüssel" style="flex:1;min-width:220px">
    <button class="btn pri" data-act="pl:keySet">Speichern</button>${hatSchluessel ? '<button class="btn" data-act="pl:keyDel">Schlüssel entfernen</button>' : ''}</div>`;
}

export async function aktion(act, {toast}) {
  try {
    if (act === 'pl:keySet') {
      const v = document.getElementById('plKey')?.value.trim();
      if (!v) { toast('Bitte zuerst einen Schlüssel eingeben.'); return; }
      await invoke('ki_schluessel_setzen', {schluessel: v});
      location.reload();
    } else if (act === 'pl:keyDel') {
      await invoke('ki_schluessel_loeschen');
      location.reload();
    }
  } catch (e) { toast('Schlüsselbund: ' + (e?.message || e)); }
}
