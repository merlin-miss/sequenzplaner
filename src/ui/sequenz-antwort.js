/* KI-Antwort zur Sequenz einlesen: Textfeld, Vorschau, erst nach Bestätigung übernehmen (Rückgängig bleibt möglich) */
import {key, newId} from '../core/datum.js';
import {sequenzAusAntwort} from '../core/sequenz-prompt.js';
import {stunden} from '../core/stunden.js';
import {plan, thema} from '../core/zustand.js';
import {closeDlg, openForm} from './ical.js';
import {cfgFuer, sequenzPromptText} from './planung.js';
import {$, toast} from './helfer.js';
import {opEintrag, opHerunter} from './operatoren.js';
import {kopieren} from './woche.js';
import {planSetzen} from './verschieben.js';
import {sjInfo, tage} from '../core/schuljahr.js';

/* Ein Knopf „Mit KI erstellen“: Popup mit Prompt-Knopf oben und dem Feld für die Antwort darunter */
export function sequenzKiDlg(k) {
  const p = plan(k.id), d = $('dlg');
  d.className = '';
  d.innerHTML = `<form method="dialog"><h3>Mit KI erstellen</h3><div class="gen">
    <div class="full"><p class="hint" style="margin:0 0 8px">1. Prompt kopieren und in eine KI mit Internetzugang einfügen (z. B. Claude oder ChatGPT).</p><button type="button" class="btn" data-kiprompt>KI-Prompt erstellen und kopieren</button>${opEintrag(k.fach) ? ' <button type="button" class="btn" data-kiop title="Die Operatorenliste zum Anhängen an die KI speichern">Operatorenliste speichern</button>' : ''}</div>
    ${p ? '<div class="full"><label class="lbl" for="f-txt">2. Antwort der KI hier einfügen</label><textarea id="f-txt" name="txt" rows="8" placeholder="Datum | Thema | Art"></textarea></div>' : '<p class="hint full" style="margin:0">Die Antwort fügst du ein, sobald die Stunden nach Lehrplan aufgebaut sind.</p>'}
    </div><div class="acts">${p ? '<button class="btn pri" value="save">Vorschau</button>' : ''}<button class="btn" value="x">Schließen</button></div></form>`;
  const form = d.querySelector('form');
  form.addEventListener('click', ev => {
    if (ev.target.closest('[data-kiprompt]')) kopieren(sequenzPromptText(k), 'KI-Prompt für die Sequenz');
    if (ev.target.closest('[data-kiop]') && opEintrag(k.fach)) opHerunter(opEintrag(k.fach));
  });
  form.onsubmit = ev => {
    ev.preventDefault();
    if (ev.submitter?.value !== 'save') { closeDlg(); return; }
    const t = form.elements.txt.value;
    if (!t.trim()) { toast('Bitte die Antwort der KI einfügen.'); return; }
    vorschau(k, t);
  };
  if (!d.open) d.showModal();
}

function vorschau(k, text) {
  const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id);
  const einheiten = stunden(k, sj, T).filter(s => !s.grund).map(s => ({key: key(s), d: s.d}));
  const themen = cfgFuer(k).themen.filter(x => x.on && thema(x.id)).map(x => ({id: x.id, titel: thema(x.id).titel, lernbereich: thema(x.id).lernbereich, inhalte: thema(x.id).inhalte || []}));
  const res = sequenzAusAntwort({text, einheiten, themen, neueId: newId});
  if (!res.items.length) {
    const grund = res.fehler.length ? res.fehler.slice(0, 3).map(f => `„${f.zeile}“ (${f.grund})`).join('; ') : 'keine Zeilen gefunden';
    toast(`Keine Stunde übernommen: ${grund}.`);
    return;
  }
  const gehalten = (p.items || []).filter(x => x.gehalten).length;
  const hinweise = [
    `${res.items.length} Stunden werden übernommen.`,
    res.offen ? `${res.offen} Einheiten bleiben ohne Eintrag.` : '',
    res.ohneThema ? `${res.ohneThema} Unterrichtsstunden ohne erkennbares Lehrplanthema. Sie zählen im Jahresverlauf nicht zu einem Thema.` : '',
    gehalten ? `${gehalten} abgehakte Stunden werden ersetzt.` : '',
    ...res.fehler.map(f => `Nicht übernommen: „${f.zeile}“ (${f.grund})`),
    ...(res.hinweise || []).map(h => `Hinweis der KI: ${h}`)
  ].filter(Boolean);
  openForm('Sequenz aus der KI-Antwort übernehmen?', [{k: 'info', l: 'Vorschau', t: 'info'}], {info: hinweise}, async () => {
    await planSetzen(p, res.items, 'KI-Antwort übernommen. Mit „Rückgängig“ zurücknehmen.');
  }, null, [], 'Übernehmen');
}
