/* Sequenzplaner – Reiter „Operatoren“ in der Einrichtung: je Fach eine PDF-Operatorenliste einfügen, herunterladen, ersetzen oder entfernen */
import {heute, langD} from '../core/datum.js';
import {S, listen} from '../core/zustand.js';
import {$, esc, fachName, toast} from './helfer.js';
import {openForm} from './ical.js';
import {speichern} from './export.js';
import {del, put} from './speicher.js';

/* Höchstgröße je Datei: die Datenbank nimmt je Eintrag nur rund 1 MB auf, Base64 macht die Datei gut ein Drittel größer */
export const OP_MAX = 700 * 1024;

const kb = n => Math.max(1, Math.round(n / 1024)) + ' KB';
/* Bytes ↔ Base64 (in Stücken, damit lange Dateien nicht an der Argumentanzahl scheitern) */
const kodieren = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const dekodieren = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

export const opEintrag = k => S.operatoren.find(x => x.id === k);
/* Das Fach, für das gerade eine PDF eingefügt wird (Klick auf „PDF einfügen“ merkt es, bevor der Dateidialog aufgeht) */
let opZiel = null;
let opBunden = false;

export function renderOperatoren() {
  const fl = $('opList'); if (!fl) return;
  const faecher = listen().faecher;
  fl.innerHTML = `<table class="t"><thead><tr><th>Fach</th><th>Operatorenliste (PDF)</th><th class="n h-m">Hochgeladen</th><th><span class="sr">Aktionen</span></th></tr></thead><tbody>` +
    faecher.map(f => {
      const o = opEintrag(f.k), v = esc(f.k);
      return `<tr>
      <td class="nw"><strong>${esc(f.n)}</strong><br><span class="hint">${v}</span></td>
      <td>${o ? `${esc(o.name)}<br><span class="hint">${kb(o.groesse)}</span>` : '<span class="hint">Noch keine Operatorenliste.</span>'}</td>
      <td class="n h-m">${o?.hochgeladen ? esc(langD(o.hochgeladen)) : '–'}</td>
      <td class="n"><div class="acts" style="justify-content:flex-end;flex-wrap:nowrap">${o
        ? `<button type="button" class="btn sm" data-op="dl" data-v="${v}">Herunterladen</button><button type="button" class="btn sm" data-op="ein" data-v="${v}">Ersetzen</button><button type="button" class="btn sm red" data-op="weg" data-v="${v}">Entfernen</button>`
        : `<button type="button" class="btn sm pri" data-op="ein" data-v="${v}">PDF einfügen</button>`}</div></td></tr>`;
    }).join('') + '</tbody></table>';

  if (opBunden) return;
  opBunden = true;
  fl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-op]'); if (!b) return;
    const k = b.dataset.v, o = opEintrag(k);
    if (b.dataset.op === 'ein') { opZiel = k; $('opFile').click(); }
    else if (o && b.dataset.op === 'dl') opHerunter(o);
    else if (o && b.dataset.op === 'weg') opEntfernen(o);
  });
  $('opFile').addEventListener('change', ev => opHochladen(ev.target));
}

/* PDF prüfen (Größe, Kennung %PDF), Base64 speichern; eine neue Datei ersetzt die bisherige je Fach */
async function opHochladen(inp) {
  const f = inp.files[0], k = opZiel;
  inp.value = ''; opZiel = null;
  if (!f || !k) return;
  if (f.size > OP_MAX) { toast(`Die Datei ist zu groß (höchstens ${OP_MAX / 1024} KB). Bitte eine kleinere PDF wählen.`); return; }
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== '%PDF') { toast('Das ist keine PDF-Datei.'); return; }
  const alt = opEintrag(k);
  if (await put('operatoren', {id: k, fach: k, name: f.name, groesse: f.size, daten: kodieren(bytes), hochgeladen: heute()}))
    toast(`Operatorenliste für ${fachName(k)} ${alt ? 'ersetzt' : 'gespeichert'}.`);
}

/* Herunterladen (Desktop-App: Speicherdialog; im Browser je nach Ansicht) */
export function opHerunter(o) {
  speichern(o.name, new Blob([dekodieren(o.daten)], {type: 'application/pdf'}), null);
}

/* Entfernen nach Rückfrage; die Datei auf dem Rechner bleibt unberührt */
function opEntfernen(o) {
  openForm('Operatorenliste entfernen?', [{k: 'info', t: 'info', l: `${fachName(o.fach)}: ${o.name}`, full: true}], {info: ['Die Liste wird aus der App gelöscht. Die PDF-Datei auf deinem Rechner bleibt unberührt.']},
    async () => { if (await del('operatoren', o.id)) toast(`Operatorenliste für ${fachName(o.fach)} entfernt.`); },
    null, [], 'Entfernen');
}
