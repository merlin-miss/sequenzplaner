/* Sequenzplaner – Gemeinsame Bausteine der Seiten: Kennzahl-Karten und Klassenfilter (Entwurf „Meine Woche“) */
import {esc} from './helfer.js';

/* Eine Kennzahl-Karte: Wert oben, Beschriftung darunter.
   akzent = linke Akzentkante; zahlAkzent = Zahl in Akzentfarbe (nur für die Karte, die Aufmerksamkeit braucht) */
export function kennzahl({wert, label, akzent = false, zahlAkzent = false}) {
  return `<div class="kz${akzent ? ' kz-kante' : ''}"><b${zahlAkzent ? ' class="kz-zahl"' : ''}>${esc(wert)}</b><span>${esc(label)}</span></div>`;
}

/* Füllt ein Kennzahlen-Feld: eine Spalte je Karte, so breit wie der Inhaltscontainer */
export function fuelleKennzahlen(el, liste) {
  el.style.setProperty('--kz-spalten', String(Math.max(1, liste.length)));
  el.innerHTML = liste.map(kennzahl).join('');
}

/* Klassenfilter: „Alle Klassen“ (optional) und eine Schaltfläche je Klasse, der aktive Chip hat aria-pressed=true.
   klassen = [{id, text, markierung?}] – markierung ist schon escapter HTML-Text (z. B. ein Statuspunkt), text wird escapt.
   extra = schon fertiges HTML am Ende (z. B. „+ Klasse“) */
export function klassenfilter({klassen, aktiv, alle = false, label = 'Klasse wählen', extra = ''}) {
  const alleChip = alle ? `<button type="button" class="chip" data-act="kl" data-v="" aria-pressed="${!aktiv}">Alle Klassen</button>` : '';
  const chips = klassen.map(k => `<button type="button" class="chip" data-act="kl" data-v="${esc(k.id)}" aria-pressed="${aktiv === k.id}">${k.markierung || ''}${esc(k.text)}</button>`).join('');
  return `<div class="kwahl" role="group" aria-label="${esc(label)}">${alleChip}${chips}${extra}</div>`;
}
