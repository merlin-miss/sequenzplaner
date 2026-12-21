/* Sequenzplaner – Einrichtung › Methoden: je Fach eine Liste der Unterrichtsmethoden mit Beschreibung (Text, die Dauer steht darin).
   Der Text geht in den KI-Prompt der Sequenz und in den KI-Konfigurator einzelner Stunden. Gespeichert in der Sammlung einstellungen (id methode-<Fach>). */
import {methodenNormieren} from '../core/methoden.js';
import {methodenId} from '../core/stunden-ki.js';
import {listen, S} from '../core/zustand.js';
import {$, esc, fachName, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {put} from './speicher.js';

export const methodeText = k => String(S.einstellungen.find(x => x.id === methodenId(k))?.text ?? '');
const anzahl = t => t.split(/\n\s*\n/).filter(x => x.trim()).length;

export function renderMethoden() {
  const el = $('meList'); if (!el) return;
  el.innerHTML = `<table class="t"><thead><tr><th>Fach</th><th>Methoden</th><th><span class="sr">Aktionen</span></th></tr></thead><tbody>` +
    listen().faecher.map(f => {
      const t = methodeText(f.k).trim(), v = esc(f.k), l = t.split(/\n\s*\n/).map(x => x.split('\n')[0].trim()).filter(Boolean);
      return `<tr><td class="nw"><strong>${esc(f.n)}</strong><br><span class="hint">${v}</span></td>
        <td>${t ? `${anzahl(t)} ${anzahl(t) === 1 ? 'Absatz' : 'Absätze'} · ${t.length.toLocaleString('de-DE')} Zeichen<br><span class="hint">${esc(l.slice(0, 4).join(', '))}${l.length > 4 ? ' …' : ''}</span>` : '<span class="hint">Noch keine Methoden.</span>'}</td>
        <td class="n"><button type="button" class="btn sm${t ? '' : ' pri'}" data-me="oeffnen" data-v="${v}">${t ? 'Bearbeiten' : 'Methoden anlegen'}</button></td></tr>`;
    }).join('') + '</tbody></table>';
}

let fach = null;
function dialog(text) {
  const d = $('dlg');
  d.className = 'medlg';
  d.innerHTML = `<form method="dialog" novalidate><h3>Methoden · ${esc(fachName(fach))}</h3>
    <p class="hint" style="margin:0">Eine Methode pro Absatz: Name, darunter die Beschreibung. Schreibe die Dauer hinein (z. B. „Dauer: 10–15 Min“), die KI liest sie dort. Text einfügen oder eine Datei einlesen (.txt, .md, .csv, .json). Eine Tabelle (Methode | Zeit | Beschreibung) wird beim Speichern in Text umgewandelt.</p>
    <textarea id="meText" rows="16" aria-label="Methoden für ${esc(fachName(fach))}" placeholder="z. B. PRIMM&#10;Dauer: 20–30 Min&#10;Zweck: Programmieranfänger vom Lesen zum Schreiben führen …">${esc(text)}</textarea>
    <div class="acts"><button type="button" class="btn sm" data-me="datei">Datei einlesen …</button><button type="button" class="btn sm red" data-me="leeren">Alles löschen</button><input type="file" id="meFile" accept=".txt,.md,.csv,.json,text/plain,text/markdown,text/csv,application/json" hidden></div>
    <div class="acts"><button type="button" class="btn pri" data-me="ok">Speichern</button><button type="button" class="btn" data-me="ab">Abbrechen</button></div></form>`;
  if (!d.open) d.showModal();
  $('meText').focus();
}
async function speichern() {
  const k = fach, t = methodenNormieren($('meText').value); fach = null; closeDlg();
  if (await put('einstellungen', {id: methodenId(k), fach: k, text: t})) toast(t ? `Methoden für ${fachName(k)} gespeichert.` : `Methoden für ${fachName(k)} sind leer.`);
}

export function initMethoden() {
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-me]'); if (!b) return;
    const w = b.dataset.me;
    if (w === 'oeffnen') { fach = b.dataset.v; dialog(methodeText(fach)); }
    else if (!fach) return;
    else if (w === 'datei') $('meFile').click();
    else if (w === 'leeren') { if (b.dataset.sure) $('meText').value = ''; else { b.dataset.sure = '1'; b.textContent = 'Wirklich alles löschen?'; } }
    else if (w === 'ok') await speichern();
    else if (w === 'ab') { fach = null; closeDlg(); }
  });
  $('dlg').addEventListener('change', async ev => {
    if (ev.target.id !== 'meFile' || !fach) return;
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    if (f.size > 300 * 1024) { toast('Die Datei ist zu groß (höchstens 300 KB Text).'); return; }
    const neu = methodenNormieren(await f.text()), alt = $('meText').value.trim();
    if (!neu) { toast('Die Datei ist leer.'); return; }
    dialog((alt ? alt + '\n\n' : '') + neu); toast(`${f.name} eingelesen. Mit „Speichern“ bleibt der Text erhalten.`);
  });
  $('dlg').addEventListener('close', () => { fach = null; });
}
