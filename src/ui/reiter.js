/* Sequenzplaner – Reiterleiste der Einrichtung (Klassen, Leistungsnachweise, Schuljahr und Ferien, Fächer und Lehrplan).
   Eine Komponente für alle Seiten; Aussehen in app.css unter .etabs / .etab. */
import {esc} from './helfer.js';

/* Reiter als Buttons mit role="tab"; aktiver Reiter bekommt aria-selected="true". */
export const reiterHtml = (liste, aktiv) =>
  liste.map(([k, n]) => `<button class="etab" role="tab" data-act="ein" data-v="${esc(k)}" aria-selected="${k === aktiv}">${esc(n)}</button>`).join('');
