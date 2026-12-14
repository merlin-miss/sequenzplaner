/* Browser und Web-App (PWA, z. B. auf dem Handy):
   Daten in IndexedDB auf diesem Gerät, Exporte als Download bzw. über das Teilen-Menü,
   KI mit eigenem Schlüssel (Anthropic, OpenAI, Gemini, Mistral oder eigener Server), der nur in diesem Browser gespeichert wird. */
import {kiBereich} from './ki-anbieter.js';
import {kartenSpeicher} from './kartenspeicher.js';
import {jetztPruefen} from './pwa-update.js';
import {stempel} from '../core/sicherung.js';

const DB_NAME = 'sequenzplaner', DB_STORE = 'sammlungen', KEY_NAME = 'sequenzplaner-ki-schluessel';

/* Sicherungsstände in einer eigenen Datenbank, damit die Daten-Datenbank ihre Version behält */
const SB_NAME = 'sequenzplaner-sicherungen';
function oeffnen(name = DB_NAME) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(DB_STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Datenbank ist in einem anderen Fenster geöffnet'));
  });
}
const vorgang = (db, modus, fn) => new Promise((res, rej) => {
  const t = db.transaction(DB_STORE, modus), s = t.objectStore(DB_STORE);
  const erg = fn(s);
  t.oncomplete = () => res(erg?.result);
  t.onerror = () => rej(t.error);
  t.onabort = () => rej(t.error || new Error('abgebrochen'));
});

async function allesLaden(db) {
  const start = {};
  await vorgang(db, 'readonly', s => {
    const r = s.openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { start[c.key] = c.value; c.continue(); } };
    return null;
  });
  return start;
}

/* Exporte: auf Geräten mit Teilen-Menü (Handy) dorthin, sonst als Download */
const dateien = {
  async save({filename, data}) {
    const datei = typeof File === 'function' ? new File([data], filename, {type: data.type || 'application/octet-stream'}) : null;
    const handy = matchMedia('(pointer: coarse)').matches;
    if (handy && datei && navigator.canShare?.({files: [datei]})) {
      try { await navigator.share({files: [datei], title: filename}); return; }
      catch (e) { if (e?.name === 'AbortError') throw {code: 'cancelled'}; /* sonst Download versuchen */ }
    }
    const url = URL.createObjectURL(data), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
};

let db = null, dauerhaft = null, installiert = false;
/* Anthropic behält den bisherigen Speicherplatz, andere Anbieter bekommen einen eigenen */
const keyName = anbieter => anbieter === 'anthropic' ? KEY_NAME : KEY_NAME + '-' + anbieter;
const ki = kiBereich({
  speicher: {
    async lesen(anbieter) { try { return localStorage.getItem(keyName(anbieter)) || null; } catch { return null; } },
    async setzen(anbieter, wert) { localStorage.setItem(keyName(anbieter), wert); },
    async loeschen(anbieter) { localStorage.removeItem(keyName(anbieter)); },
  },
  ort: 'nur in diesem Browser auf diesem Gerät',
  web: true,
});

export async function init() {
  installiert = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ai = await ki.init().catch(() => null);
  if (typeof indexedDB === 'undefined') return {store: null, ai, files: dateien};
  try {
    db = await oeffnen();
    const start = await allesLaden(db);
    /* den Browser bitten, die Daten nicht bei Platzmangel zu löschen */
    dauerhaft = await navigator.storage?.persist?.().catch(() => null) ?? null;
    const store = kartenSpeicher(start, (sammlung, inhalt) => vorgang(db, 'readwrite', s => s.put(inhalt, sammlung)));
    return {store, ai, files: dateien};
  } catch {
    db = null;
    return {store: null, ai, files: dateien};
  }
}

/* Sicherungsstände: Schlüssel = Name (siehe core/sicherung.js), Wert = {sammlungen} */
let sbDb = null;
const sbOffen = async () => (sbDb ||= await oeffnen(SB_NAME));
export const sicherungen = {
  ort: 'browser',
  verfuegbar: () => !!db,
  liste: async () => (await vorgang(await sbOffen(), 'readonly', s => s.getAllKeys())).map(String).sort().reverse(),
  async anlegen(art, daten) {
    const name = stempel(new Date(), art);
    await vorgang(await sbOffen(), 'readwrite', s => s.put({sammlungen: daten}, name));
    return name;
  },
  async lesen(name) { const v = await vorgang(await sbOffen(), 'readonly', s => s.get(name)); if (!v) throw new Error('Stand nicht gefunden'); return v.sammlungen; },
  loeschen: async name => vorgang(await sbOffen(), 'readwrite', s => s.delete(name)),
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* Zusatzbereich im Einstellungen-Menü (Zahnrad) › App und KI */
export function einstellungenHtml() {
  const ort = db ? 'Deine Daten liegen nur in diesem Browser auf diesem Gerät.' : 'Dieser Browser erlaubt keine dauerhafte Speicherung. Änderungen gehen beim Schließen verloren.';
  const schutz = dauerhaft === true ? ' Der Browser hat zugesagt, sie nicht von sich aus zu löschen.' : dauerhaft === false ? ' Der Browser kann sie bei Platzmangel löschen. Als App auf dem Home-Bildschirm sind sie besser geschützt.' : '';
  const install = installiert ? '' : '<p class="hint" style="margin-top:-4px"><b>Als App installieren:</b> auf dem iPhone in Safari über Teilen › „Zum Home-Bildschirm“, in Chrome über das Menü › „App installieren“. Danach startet der Sequenzplaner wie eine App und funktioniert auch ohne Internet.</p>';
  return `<h3>Web-App auf diesem Gerät</h3>
    <p class="hint" style="margin-top:-4px">${esc(ort + schutz)}</p>${install}
    <p class="hint">Stand vom Rechner übernehmen: dort unter Datensicherung „Herunterladen“, die Datei aufs Handy schicken (z. B. AirDrop oder iCloud Drive) und hier unten wiederherstellen. Wiederherstellen ergänzt nur. Für einen sauberen Neustart vorher die Daten auf diesem Gerät löschen (das entfernt auch die automatischen Sicherungsstände).</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap;margin:0 0 10px"><button class="btn" data-act="pl:update">Nach neuer Version suchen</button>${db ? '<button class="btn" data-act="pl:allesLoeschen">Daten auf diesem Gerät löschen</button>' : ''}</div>
    ${ki.html()}`;
}

export async function aktion(act, {toast, neu}) {
  if (ki.behandelt(act)) return ki.aktion(act, {toast, neu});
  try {
    if (act === 'pl:update') {
      const neu = await jetztPruefen();
      toast(neu === null ? 'Hier gibt es keine automatischen Updates. Die installierte Web-App holt neue Versionen selbst.' : neu ? 'Eine neue Version wird geladen. Gleich erscheint ein Hinweis zum Neuladen.' : 'Du hast die neueste Version.');
      return;
    }
    if (act === 'pl:allesLoeschen' && db) {
      /* zweimal tippen wie überall in der App */
      const b = document.querySelector('[data-act="pl:allesLoeschen"]');
      if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alles auf diesem Gerät löschen?'; return; }
      await vorgang(db, 'readwrite', s => s.clear());
      await vorgang(await sbOffen(), 'readwrite', s => s.clear()).catch(() => {});
      location.reload();
    }
  } catch (e) {
    toast('Nicht möglich: ' + (e?.message || e));
  }
}
