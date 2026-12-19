/* KI-Antwort zur Sequenz einlesen: Textfeld, Vorschau, erst nach Bestätigung übernehmen (Rückgängig bleibt möglich) */
import {key, newId} from '../core/datum.js';
import {sequenzAusAntwort} from '../core/sequenz-prompt.js';
import {stunden} from '../core/stunden.js';
import {plan, thema} from '../core/zustand.js';
import {openForm} from './ical.js';
import {cfgFuer} from './planung.js';
import {toast} from './helfer.js';
import {planSetzen} from './verschieben.js';
import {sjInfo, tage} from '../core/schuljahr.js';

export function sequenzAntwortDlg(k) {
  const p = plan(k.id);
  if (!p) { toast('Erst die Stunden nach Lehrplan aufbauen, dann die Antwort der KI einfügen.'); return; }
  openForm('KI-Antwort einfügen', [{k: 'txt', l: 'Die Antwort der KI (Zeilen „Datum | Thema | Art“)', t: 'area', req: 'Bitte die Antwort einfügen.'}], {}, v => { vorschau(k, v.txt); return false; }, null, [], 'Vorschau');
}

function vorschau(k, text) {
  const sj = sjInfo(k.sj), T = tage(sj), p = plan(k.id);
  const einheiten = stunden(k, sj, T).filter(s => !s.grund).map(s => ({key: key(s), d: s.d}));
  const themen = cfgFuer(k).themen.filter(x => x.on && thema(x.id)).map(x => ({id: x.id, titel: thema(x.id).titel}));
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
    gehalten ? `${gehalten} abgehakte Stunden werden ersetzt.` : '',
    ...res.fehler.map(f => `Nicht übernommen: „${f.zeile}“ (${f.grund})`)
  ].filter(Boolean);
  openForm('Sequenz aus der KI-Antwort übernehmen?', [{k: 'info', l: 'Vorschau', t: 'info'}], {info: hinweise}, async () => {
    await planSetzen(p, res.items, 'KI-Antwort übernommen. Mit „Rückgängig“ zurücknehmen.');
  }, null, [], 'Übernehmen');
}
