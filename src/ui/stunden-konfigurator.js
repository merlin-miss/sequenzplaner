/* Sequenzplaner – Konfigurator „Stunde mit KI erstellen“: drei Schritte im selben Modal wie „Stunde bearbeiten“.
   Dieses Modul zeichnet nur (Kopf, Schritt, Fuß). Zustand und Klicks liegen in stundenpopup.js.
   ki = {schritt 1–3, ideen, antwort, methodeOffen}; ctx = {gesamt, fachName, methoden, ...} */
import {parseStundenKi, zeitPruefung} from '../core/stunden-ki.js';
import {esc} from './helfer.js';

const SCHRITTE = {
  1: ['Deine groben Ideen', 'Schreib frei, was dir vorschwebt. Den genauen Ablauf erstellt die KI.'],
  2: ['Prompt erstellen und einfügen', 'Kopiere den Prompt in den KI-Chat und füge die Antwort hier ein.'],
  3: ['Vorschlag prüfen', 'Klappe jede Phase auf, um Ziel, Ablauf, Material und Ergebnis zu sehen.']
};
const t = v => (v == null || v === '' ? '–' : esc(v));

/* Prüfung der KI-Antwort: Phasen, Fehler (Klartext), Zeitprüfung. Nur mit gültigen Phasen ist „Übernehmen“ aktiv. */
export function pruefung(ki, gesamt) {
  if (!String(ki.antwort ?? '').trim()) return {phasen: [], fehler: [], zeit: null, leer: true, gueltig: false};
  const {phasen, fehler} = parseStundenKi(ki.antwort);
  if (fehler.length) return {phasen: [], fehler, zeit: null, leer: false, gueltig: false};
  const zeit = zeitPruefung(phasen, gesamt);
  return {phasen, fehler: [], zeit, leer: false, gueltig: zeit.ok};
}

function kopf(n) {
  const bars = [1, 2, 3].map(i => `<button type="button" class="kp-bar${i <= n ? ' on' : ''}" data-sp="ki-schritt" data-n="${i}" aria-label="Schritt ${i}: ${esc(SCHRITTE[i][0])}"${i === n ? ' aria-current="step"' : ''}></button>`).join('');
  return `<header class="kp-kopf">
    <div class="kp-top"><span>Stunde mit KI erstellen · Schritt ${n} von 3</span><button type="button" class="kp-abbr" data-sp="ki-abbrechen">Abbrechen</button></div>
    <div class="kp-bars">${bars}</div>
    <h2 class="kp-titel" id="sp-titel">${esc(SCHRITTE[n][0])}</h2>
    <p class="kp-sub">${esc(SCHRITTE[n][1])}</p>
  </header>`;
}

function schritt1(ki, ctx) {
  const m = ctx.methoden;
  const methode = m
    ? `<div class="kp-methode"><span>Methoden-Datei</span><b>${esc(ctx.fachName)}</b><span class="kp-mut">wird dem Prompt beigelegt</span><button type="button" class="kp-link" data-sp="ki-methode" aria-expanded="${!!ki.methodeOffen}">${ki.methodeOffen ? 'Schließen' : 'Ansehen'}</button></div>${ki.methodeOffen ? `<textarea class="kp-area mid" readonly aria-label="Methoden-Datei ${esc(ctx.fachName)}">${esc(m)}</textarea>` : ''}`
    : `<div class="kp-methode"><span>Methoden-Datei</span><b>${esc(ctx.fachName)}</b><span class="kp-mut">Keine Methoden-Datei hinterlegt.</span><button type="button" class="kp-link" data-sp="ki-einricht">Einrichtung › Methoden</button></div>`;
  return `<div class="kp-schritt">
    <div class="kp-gz"><span>Gesamtzeit der Stunde</span><span class="kp-ok">${ctx.gesamt} Min.</span></div>
    <div><label class="lbl" for="kp-ideen">Grobe Ideen</label>
    <textarea id="kp-ideen" class="kp-area big" data-ki="ideen" placeholder="z. B. Start mit einem kaputten Datenbankbeispiel, dann selbst Tabellen ausprobieren lassen, am Ende Lösungen vergleichen">${esc(ki.ideen)}</textarea></div>
    ${methode}
  </div>`;
}

function schritt2(ki) {
  return `<div class="kp-schritt">
    <div class="kp-prompt"><button type="button" class="btn" data-sp="ki-prompt">Prompt erstellen</button><span class="kp-ok kp-kopiert" id="kp-kopiert" hidden role="status">✓ In der Zwischenablage</span></div>
    <div class="kp-antwort"><label class="lbl" for="kp-antwort">KI-Antwort einfügen</label>
    <textarea id="kp-antwort" class="kp-area mid" data-ki="antwort" placeholder="Antwort der KI hier einfügen">${esc(ki.antwort)}</textarea></div>
  </div>`;
}

function phasenKarte(p, i) {
  const ablauf = (p.ablauf || []).map(x => `<li>${esc(x)}</li>`).join('');
  return `<details class="kp-ph"${i === 0 ? ' open' : ''}>
    <summary><span class="kp-n">${esc(p.name)}</span><span class="kp-min">${p.minuten} Min.</span><span class="kp-tag">${t(p.sozialform)}</span></summary>
    <dl class="kp-dl"><dt>Ziel</dt><dd>${t(p.ziel)}</dd><dt>Methode</dt><dd>${t(p.methode)}</dd><dt>Ablauf</dt><dd>${ablauf ? `<ol>${ablauf}</ol>` : '–'}</dd><dt>Material</dt><dd>${t(p.material)}</dd><dt>Ergebnis</dt><dd>${t(p.ergebnis)}</dd></dl>
  </details>`;
}

function schritt3(ki, ctx) {
  const pr = pruefung(ki, ctx.gesamt);
  if (pr.leer) return `<div class="kp-schritt"><p class="kp-hinweis">Noch keine KI-Antwort eingefügt. Sie fügst sie in Schritt 2 ein.</p></div>`;
  if (pr.fehler.length) return `<div class="kp-schritt"><ul class="kp-fehler" role="alert">${pr.fehler.map(f => `<li>${esc(f)}</li>`).join('')}</ul><p class="kp-hinweis">Bitte in Schritt 2 eine vollständige Antwort einfügen.</p></div>`;
  const z = pr.zeit;
  return `<div class="kp-schritt">
    <div class="kp-phasen">${pr.phasen.map(phasenKarte).join('')}</div>
    <p class="kp-sum">${esc(z.zeile)}</p>
    <p class="${z.ok ? 'kp-status' : 'kp-status kp-rot'}" role="status">${esc(z.status)}</p>
  </div>`;
}

/* Kopf, Inhalt und Fuß des aktuellen Schritts. ctx: {gesamt, fachName, methoden}. */
export function konfiguratorTeile(ki, ctx) {
  const n = ki.schritt;
  const inhalt = n === 1 ? schritt1(ki, ctx) : n === 2 ? schritt2(ki) : schritt3(ki, ctx);
  const pr = pruefung(ki, ctx.gesamt);
  const weiterAus = n === 2 ? !String(ki.antwort ?? '').trim() : n === 3 ? !pr.gueltig : false;
  const fuss = `<footer class="kp-fuss"><button type="button" class="btn kp-zurueck" data-sp="ki-zurueck"${n === 1 ? ' disabled' : ''}>‹ Zurück</button><span class="kp-sp"></span><button type="button" class="btn pri" id="kp-weiter" data-sp="${n === 3 ? 'ki-uebernehmen' : 'ki-weiter'}"${weiterAus ? ' disabled' : ''}>${n === 3 ? 'Übernehmen' : 'Weiter'}</button></footer>`;
  return {kopf: kopf(n), inhalt, fuss};
}
