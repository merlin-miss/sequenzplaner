/* global __BUILD__ */
/* Versionsanzeige oben rechts.
   • „#Commit-Anzahl“ mit Tooltip (Branch, Hash, Build-Datum); die Werte setzt vite.config.js beim Build.
   • Neben „Synchronisiert“ die Nummer des neuesten Pull Requests zum Zeitpunkt des Öffnens (GitHub-API).
   Fehlt eine Information, steht „#?“ bzw. „PR #?“; die App läuft in jedem Fall weiter. */
import {$} from './helfer.js';

const REPO = 'merlin-miss/sequenzplaner';

const info = () => {
  try { return typeof __BUILD__ === 'object' && __BUILD__ ? __BUILD__ : {}; } catch { return {}; }
};

/* Ergebnis zehn Minuten merken (GitHub begrenzt anonyme Abfragen); bei Fehler die zuletzt bekannte Nummer zeigen */
const CACHE = 'sp-letzter-pr', FRISCH = 10 * 60 * 1000;
const gemerkt = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch { return null; } };
const merken = nr => { try { localStorage.setItem(CACHE, JSON.stringify({nr, zeit: Date.now()})); } catch { /* ohne Speicher egal */ } };

async function letzterPr() {
  const m = gemerkt();
  if (m && m.nr && Date.now() - m.zeit < FRISCH) return m.nr;
  const nr = await abrufen();
  if (nr) { merken(nr); return nr; }
  return m?.nr || null;
}

async function abrufen() {
  const ctrl = new AbortController(), zeit = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/pulls?state=all&sort=created&direction=desc&per_page=1`, {signal: ctrl.signal, headers: {Accept: 'application/vnd.github+json'}});
    if (!r.ok) return null;
    const liste = await r.json();
    return Array.isArray(liste) && liste[0]?.number ? liste[0].number : null;
  } catch { return null; } finally { clearTimeout(zeit); }
}

export function initVersion() {
  const b = info();
  if (b.anzeigen === false) return;
  const el = $('buildNr');
  if (el) {
    const nr = b.nummer || '?';
    el.textContent = `#${nr}`;
    el.title = `Branch: ${b.branch || '?'}\nCommit: ${b.hash || '?'}\nBuild: ${b.datum || 'unbekannt'}`;
    el.setAttribute('aria-label', `Version ${nr}, Branch ${b.branch || 'unbekannt'}`);
    el.hidden = false;
  }
  const pr = $('prNr');
  if (pr) {
    pr.textContent = 'PR #?';
    pr.title = 'Nummer des letzten Pull Requests zum Zeitpunkt des Öffnens';
    pr.hidden = false;
    letzterPr().then(nr => {
      if (!nr) return;
      pr.textContent = `PR #${nr}`;
      pr.title = `Letzter Pull Request beim Öffnen: #${nr}`;
      pr.setAttribute('aria-label', `Letzter Pull Request #${nr}`);
    });
  }
}
