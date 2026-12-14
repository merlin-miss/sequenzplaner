/* global __BUILD__ */
/* Versionsanzeige oben rechts: „#Commit-Anzahl“, Tooltip mit Branch, Hash und Build-Datum.
   Die Werte setzt vite.config.js beim Build (define). Fehlt die Information, bleibt es bei „#?“. */
import {$} from './helfer.js';

const info = () => {
  try { return typeof __BUILD__ === 'object' && __BUILD__ ? __BUILD__ : {}; } catch { return {}; }
};

export function initVersion() {
  const el = $('buildNr'); if (!el) return;
  const b = info();
  if (b.anzeigen === false) return;
  const nr = b.nummer || '?';
  el.textContent = `#${nr}`;
  el.title = `Branch: ${b.branch || '?'}\nCommit: ${b.hash || '?'}\nBuild: ${b.datum || 'unbekannt'}`;
  el.setAttribute('aria-label', `Version ${nr}, Branch ${b.branch || 'unbekannt'}`);
  el.hidden = false;
}
