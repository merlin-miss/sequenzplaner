/* Sequenzplaner – Einrichtung › Methoden: je Fach eine Liste der Unterrichtsmethoden, einzeln ansehbar und bearbeitbar wie die Lehrplan-Lernbereiche.
   Gespeichert wird je Fach ein Text in der Sammlung einstellungen (id methode-<Fach>): pro Absatz eine Methode, die Dauer steht in der Beschreibung.
   Der Text geht in den KI-Prompt der Sequenz und in den KI-Konfigurator einzelner Stunden. */
import {methodenAbsaetze, methodenAusAbsaetzen, methodenFormatPrompt, methodenNormieren} from '../core/methoden.js';
import {methodenId} from '../core/stunden-ki.js';
import {listen, S} from '../core/zustand.js';
import {$, esc, fachName, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {put} from './speicher.js';

export const methodeText = k => String(S.einstellungen.find(x => x.id === methodenId(k))?.text ?? '');

const IC = {
  stift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  tonne: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
};
const ib = (art, titel, daten) => `<button type="button" class="lv-ib sm${art === 'tonne' ? ' del' : ''}" title="${esc(titel)}" aria-label="${esc(titel)}" ${daten}>${IC[art]}</button>`;

/* Auf- und Zuklappen bleibt beim Neuzeichnen erhalten: Fach-Gruppen sind standardmäßig offen, einzelne Methoden zu */
const fachZu = new Set(), metOffen = new Set();
const schluessel = (fach, i) => `${fach}|${i}`;

export function renderMethoden() {
  const el = $('meList'); if (!el) return;
  el.innerHTML = listen().faecher.map(f => {
    const liste = methodenAbsaetze(methodeText(f.k)), v = esc(f.k);
    const zeilen = liste.map((m, i) => {
      const dauer = (m.beschreibung.match(/^Dauer:\s*(.+)$/mi) || [])[1] || '', s = schluessel(f.k, i);
      return `<details class="lv-lb" data-s="${esc(s)}"${metOffen.has(s) ? ' open' : ''}><summary><span class="lv-pf" aria-hidden="true">▸</span><span class="lv-nr">${i + 1}</span><span class="lv-tt">${esc(m.name)}</span>${dauer ? `<i>${esc(dauer)}</i>` : ''}${ib('stift', 'Methode bearbeiten', `data-me="bearb" data-v="${v}" data-i="${i}"`)}${ib('tonne', 'Methode löschen', `data-me="weg" data-v="${v}" data-i="${i}"`)}</summary>
        <div class="lv-in me-in">${m.beschreibung ? m.beschreibung.split('\n').map(z => `<p>${esc(z)}</p>`).join('') : '<p class="hint">Keine Beschreibung.</p>'}</div></details>`;
    }).join('');
    return `<details class="fl-fach" data-fach="${v}"${fachZu.has(f.k) ? '' : ' open'}>
      <summary><span>${esc(f.n)}</span><span class="fl-anz">${liste.length ? `${liste.length} ${liste.length === 1 ? 'Methode' : 'Methoden'}` : 'noch keine'}</span></summary>
      ${zeilen}
      <div class="lv-acts me-acts"><button type="button" class="btn sm" data-me="neu" data-v="${v}">+ Methode hinzufügen</button><button type="button" class="btn sm" data-me="text" data-v="${v}">Als Text bearbeiten / Datei einlesen</button><button type="button" class="btn sm" data-me="format" data-v="${v}">Format für KI kopieren</button></div>
    </details>`;
  }).join('');
}

/* Das Fenster nutzt das Lehrplan-Aussehen (lvdlg); der Inhalt wird einzeln gebaut */
function fenster(html, klasse = 'lvdlg') {
  const d = $('dlg'); d.className = klasse; d.innerHTML = html;
  if (!d.open) d.showModal();
  return d;
}
async function speichern(k, liste, msg) {
  if (await put('einstellungen', {id: methodenId(k), fach: k, text: methodenAusAbsaetzen(liste)})) { if (msg) toast(msg); return true; }
  return false;
}

/* Eine Methode: Name und Beschreibung (i = null: neue Methode) */
function methodeForm(k, i) {
  const liste = methodenAbsaetze(methodeText(k)), m = i == null ? {name: '', beschreibung: ''} : liste[i]; if (!m) return;
  const d = fenster(`<form method="dialog" class="lv"><h3>${i == null ? 'Neue Methode' : 'Methode bearbeiten'}</h3><p class="hint lv-unter">${esc(fachName(k))}</p>
    <label class="lv-l" for="me-n">Name</label><input id="me-n" name="name" value="${esc(m.name)}" autocomplete="off">
    <label class="lv-l" for="me-b">Beschreibung (die Dauer als Zeile „Dauer: …“)</label><textarea id="me-b" name="b" rows="10">${esc(m.beschreibung)}</textarea>
    <div class="lv-acts"><button type="button" class="btn" data-zu>Abbrechen</button><span class="lv-sp"></span><button class="btn pri" value="save">Speichern</button></div></form>`);
  const form = d.querySelector('form');
  form.querySelector('[data-zu]').onclick = () => closeDlg();
  form.onsubmit = async ev => {
    ev.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) { form.elements.name.classList.add('ungueltig'); form.elements.name.focus(); toast('Bitte einen Namen angeben.'); return; }
    const neu = {name, beschreibung: form.elements.b.value};
    if (i == null) { liste.push(neu); metOffen.add(schluessel(k, liste.length - 1)); } else liste[i] = neu;
    closeDlg(); await speichern(k, liste, 'Gespeichert.');
  };
  form.elements.name.focus();
}

function loeschen(k, i) {
  const m = methodenAbsaetze(methodeText(k))[i]; if (!m) return;
  const d = fenster(`<div class="lv"><h3>Methode löschen?</h3><p class="hint lv-unter">${esc(fachName(k))}</p><p>Methode <b>${esc(m.name)}</b> wirklich löschen?</p>
    <div class="lv-acts"><button type="button" class="btn" data-zu>Abbrechen</button><span class="lv-sp"></span><button type="button" class="btn danger" data-ja>Ja, löschen</button></div></div>`);
  d.querySelector('[data-zu]').onclick = () => closeDlg();
  d.querySelector('[data-ja]').onclick = async () => {
    const liste = methodenAbsaetze(methodeText(k)); liste.splice(i, 1); metOffen.clear();
    closeDlg(); await speichern(k, liste, 'Methode gelöscht.');
  };
}

/* Gesamter Text eines Fachs, mit Datei einlesen; eine Tabelle wird beim Speichern zu Text */
let textFach = null;
function textFenster(k, text) {
  textFach = k;
  fenster(`<form method="dialog" novalidate class="lv"><h3>Methoden als Text · ${esc(fachName(k))}</h3>
    <p class="hint" style="margin:0">Eine Methode pro Absatz: Name, darunter die Beschreibung. Text einfügen oder eine Datei einlesen (.txt, .md, .csv, .json). Eine Tabelle (Methode | Zeit | Beschreibung) wird beim Speichern in Text umgewandelt.</p>
    <textarea id="meText" rows="16" aria-label="Methoden für ${esc(fachName(k))}" placeholder="z. B. PRIMM&#10;Dauer: 20–30 Min&#10;Zweck: Programmieranfänger vom Lesen zum Schreiben führen …">${esc(text)}</textarea>
    <div class="acts"><button type="button" class="btn sm" data-me="datei">Datei einlesen …</button><button type="button" class="btn sm" data-me="format" data-v="${esc(k)}">Format für KI kopieren</button><button type="button" class="btn sm red" data-me="leeren">Alles löschen</button><input type="file" id="meFile" accept=".txt,.md,.csv,.json,text/plain,text/markdown,text/csv,application/json" hidden></div>
    <div class="acts"><button type="button" class="btn pri" data-me="ok">Speichern</button><button type="button" class="btn" data-me="ab">Abbrechen</button></div></form>`, 'medlg');
  $('meText').focus();
}

async function formatKopieren(k) {
  const t = methodenFormatPrompt(k ? fachName(k) : '');
  try { await navigator.clipboard.writeText(t); toast('Format für die KI kopiert. Füge es in deinen KI-Chat ein und ergänze deine Wünsche.'); }
  catch { toast('Kopieren hat nicht geklappt.'); }
}

export function initMethoden() {
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-me]'); if (!b) return;
    ev.preventDefault();
    const w = b.dataset.me, k = b.dataset.v, i = b.dataset.i == null ? null : Number(b.dataset.i);
    if (w === 'bearb') methodeForm(k, i);
    else if (w === 'weg') loeschen(k, i);
    else if (w === 'neu') methodeForm(k, null);
    else if (w === 'text') textFenster(k, methodeText(k));
    else if (w === 'format') await formatKopieren(k);
    else if (!textFach) return;
    else if (w === 'datei') $('meFile').click();
    else if (w === 'leeren') { if (b.dataset.sure) $('meText').value = ''; else { b.dataset.sure = '1'; b.textContent = 'Wirklich alles löschen?'; } }
    else if (w === 'ok') {
      const f = textFach, t = methodenNormieren($('meText').value); textFach = null; closeDlg();
      if (await put('einstellungen', {id: methodenId(f), fach: f, text: t})) toast(t ? `Methoden für ${fachName(f)} gespeichert.` : `Methoden für ${fachName(f)} sind leer.`);
    }
    else if (w === 'ab') { textFach = null; closeDlg(); }
  });
  /* Auf- und Zuklappen merken (das Ereignis läuft nicht nach oben, daher in der Erfassung) */
  $('meList')?.addEventListener('toggle', ev => {
    const e = ev.target;
    if (e.matches?.('details.fl-fach')) { if (e.open) fachZu.delete(e.dataset.fach); else fachZu.add(e.dataset.fach); }
    else if (e.matches?.('details.lv-lb')) { if (e.open) metOffen.add(e.dataset.s); else metOffen.delete(e.dataset.s); }
  }, true);
  $('dlg').addEventListener('change', async ev => {
    if (ev.target.id !== 'meFile' || !textFach) return;
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    if (f.size > 300 * 1024) { toast('Die Datei ist zu groß (höchstens 300 KB Text).'); return; }
    const neu = methodenNormieren(await f.text()), alt = $('meText').value.trim();
    if (!neu) { toast('Die Datei ist leer.'); return; }
    textFenster(textFach, (alt ? alt + '\n\n' : '') + neu); toast(`${f.name} eingelesen. Mit „Speichern“ bleibt der Text erhalten.`);
  });
  $('dlg').addEventListener('close', () => { textFach = null; });
}
