/* Sequenzplaner – Einrichtung › Fächer: Methoden-Datei je Fach. Der Text geht beim KI-Konfigurator in den Prompt,
   wird nicht manuell in die Stunde eingefügt. Gespeichert in der Sammlung einstellungen (id methode-<Fach>). */
import {methodenId} from '../core/stunden-ki.js';
import {listen, S} from '../core/zustand.js';
import {$, esc, fachName, toast} from './helfer.js';
import {put} from './speicher.js';

export const methodeText = k => String(S.einstellungen.find(x => x.id === methodenId(k))?.text ?? '');
const status = t => (t.trim() ? `${t.trim().length.toLocaleString('de-DE')} Zeichen` : 'Keine Methoden-Datei');

export function renderMethoden() {
  const box = $('lstMethoden'); if (!box) return;
  box.innerHTML = listen().faecher.map(f => {
    const t = methodeText(f.k), v = esc(f.k);
    return `<details class="meth" data-fach="${v}">
      <summary><span class="meth-n">${esc(f.n)}</span><span class="hint meth-s">${status(t)}</span></summary>
      <label class="lbl" for="meth-${v}">Methoden für ${esc(f.n)}</label>
      <textarea id="meth-${v}" rows="8" data-meth="${v}" placeholder="z. B. Think-Pair-Share: erst allein, dann zu zweit, dann im Plenum. PRIMM: Predict, Run, Investigate, Modify, Make.">${esc(t)}</textarea>
      <div class="acts"><button type="button" class="btn sm pri" data-methsave="${v}">Speichern</button></div>
    </details>`;
  }).join('');
  if (!box.dataset.bunden) { box.dataset.bunden = '1'; box.addEventListener('click', ev => { const b = ev.target.closest('[data-methsave]'); if (b) speichern(b.dataset.methsave); }); }
}

/* Leerer Text löscht die Angabe nicht, er hält nur fest, dass keine Methoden-Datei hinterlegt ist */
async function speichern(k) {
  const box = $('lstMethoden'), ta = box.querySelector(`textarea[data-meth="${CSS.escape(k)}"]`); if (!ta) return;
  const t = ta.value.trim();
  if (!await put('einstellungen', {id: methodenId(k), fach: k, text: t})) return;
  const det = box.querySelector(`details[data-fach="${CSS.escape(k)}"]`); if (det) det.querySelector('.meth-s').textContent = status(t);
  toast(t ? `Methoden-Datei für ${fachName(k)} gespeichert.` : `Methoden-Datei für ${fachName(k)} ist leer.`);
}
