/* Sequenzplaner – Hilfe, Tastenkürzel, Tooltips und Dateiablage (aus app.js ausgelagert) */
import {heute, langD, newId, stdLabel, wd} from '../core/datum.js';
import {sjInfo, tage} from '../core/schuljahr.js';
import {betrifft, klassenSj, termineSj} from '../core/stunden.js';
import {TASTEN, aktionFuer, tasteText} from '../core/tasten.js';
import {fehlende} from '../core/lehrplan.js';
import {neuesTodo} from '../core/todo.js';
import {ARTEN, S, listen, thema} from '../core/zustand.js';
import {HILFE} from '../hilfe.js';
import {platform} from '../platform/index.js';
import {ANLEITUNG, anleitungHtml} from '../platform/ki-anleitungen.js';
import {render, view} from './ansichten.js';
import {renderTermine} from './einrichtung.js';
import {einstAuf, kTag} from './einstellungen.js';
import {$, EIN, ES, VIEWS, esc, kLabel, saveUi, toast, ui} from './helfer.js';
import {findArr, matDoc} from './material.js';
import {TYPEN, cfgEdit, cfgInner, farbe, lnInner, renderSequenz} from './planung.js';
import {sbJetzt} from './sicherung.js';
import {del, put} from './speicher.js';
import {MAC, cmdTun, cmdkAuf, geh} from './suche.js';
import {drag} from './verschieben.js';
import {wocheSchritt, wocheStart} from './woche.js';

/* ---------- Hilfe ---------- */
/* Anleitungen aller KI-Anbieter, die es auf diesem Gerät gibt (Apple nur in der Mac-App) */
const KI_NAMEN = {anthropic: 'Anthropic (Claude)', openai: 'OpenAI (GPT)', gemini: 'Google Gemini', mistral: 'Mistral (Europa)', eigener: 'Eigener Server (Ollama, LM Studio)', apple: 'Apple Intelligence (lokal auf dem Mac)'};
function hilfeKi() {
  const web = platform.name === 'browser';
  return Object.keys(ANLEITUNG).filter(id => id !== 'apple' || platform.appleKi)
    .map(id => `<details class="anl-box"><summary>${esc(KI_NAMEN[id] || id)}</summary>${anleitungHtml(id, {web, origin: location.origin})}</details>`).join('');
}
/* Wege wie „Einrichtung › Klassen“ oder „Einstellungen › App und KI“ in der Hilfe → Sprungziel */
const ANSICHTEN = {Woche: 'woche', Stundenplan: 'stundenplan', Planung: 'planung', Kalender: 'kalender', Einrichtung: 'einrichtung'};
function hilfeZiel(text) {
  const teile = text.replace(/\s*\(Zahnrad\)/, '').split('›').map(x => x.trim()).filter(Boolean);
  if (!teile.length) return null;
  if (teile[0] === 'Einstellungen') { const b = teile[1] && ES.find(([, n]) => n === teile[1]); return b ? 'es:' + b[0] : teile.length === 1 ? 'es:' : null; }
  const v = ANSICHTEN[teile[0]];
  if (!v) return null;
  if (v === 'einrichtung' && teile[1]) { const e = EIN.find(([, n]) => n === teile[1]); return e ? 'v:einrichtung:' + e[0] : null; }
  return 'v:' + v;
}
function hilfeLinks(el) {
  for (const i of el.querySelectorAll('i')) {
    const z = hilfeZiel(i.textContent);
    if (z) i.outerHTML = `<a href="#" class="hlink" data-act="hilfeGeh" data-v="${esc(z)}" title="Direkt dorthin">${i.innerHTML}</a>`;
  }
}
export function hilfeGeh(z) {
  $('hilfe').close();
  const [art, a, b] = z.split(':');
  if (art === 'es') { einstAuf(a || undefined); return; }
  if (b) ui.ein = b;
  geh(a);
}
export function tastenTabelle() {
  let g = '', h = '';
  for (const x of TASTEN) {
    if (x.g !== g) { if (g) h += '</tbody></table>'; g = x.g; h += `<h4 class="eh" style="font-size:14px">${esc(g)}</h4><table class="t tasten"><tbody>`; }
    const k = x.k.map(t => `<kbd>${esc(tasteText(t, MAC))}</kbd>`).join(x.k[0] === 'mod' ? '+' : ' ');
    h += `<tr${x.einfach && ui.tasten === false ? ' class="aus"' : ''}><td style="width:120px;white-space:nowrap">${k}</td><td>${esc(x.t)}</td></tr>`;
  }
  return h + '</tbody></table>';
}
function hilfeSicherung() {
  const P_ = platform.sicherungen;
  const auto = P_ ? `<p><b>Automatisch:</b> ${P_.ort === 'desktop' ? 'Die Desktop-App' : 'Die Web-App'} legt Sicherungsstände an, beim Öffnen und regelmäßig, solange sie offen ist (nur wenn sich etwas geändert hat). Unter <i>Einstellungen › Datensicherung</i> stellst du ein, wie oft und wie viele, und holst einen Stand mit einem Klick zurück. Vorher wird der jetzige Stand gesichert, nichts geht verloren.</p>
    ${P_.ort === 'browser' ? '<p class="hint">Diese Stände liegen im Browser. Wenn das Gerät verloren geht oder der Browser die Daten löscht, sind sie mit weg. Deshalb ab und zu die Gesamtsicherung herunterladen.</p>' : ''}` : '';
  return `${auto}<p><b>Gesamtsicherung:</b> <i>Einstellungen › Datensicherung › Gesamtsicherung herunterladen</i> speichert alles in einer Datei. Damit bringst du deine Daten auf ein anderes Gerät, etwa vom Mac aufs Handy: Datei übertragen (AirDrop, iCloud Drive) und dort „Sicherung wiederherstellen“ wählen. Wiederherstellen ergänzt und überschreibt Einträge mit gleicher Kennung, löscht aber nichts.</p>
    <p><b>Abgleich zwischen Geräten:</b> Mit <i>Einstellungen › Datensicherung › Mit Datei abgleichen</i> führst du den Stand auf diesem Gerät mit einer Abgleichsdatei zusammen. Je Eintrag gilt der neuere Stand, Löschungen kommen mit an. Danach speicherst du die aktualisierte Datei wieder an denselben Ort, am besten in einem Ordner in iCloud Drive. Beim ersten Mal erzeugst du sie mit <i>Abgleichsdatei speichern</i>. In der Desktop-App geht es auch automatisch: <i>Automatisch abgleichen</i> einschalten, dann liest und schreibt die App die Datei in iCloud Drive › Sequenzplaner selbst (beim Start, nach Änderungen, beim Zurückkehren zur App); vor dem Übernehmen legt sie einen Sicherungsstand an. Auf dem Handy wählst du die Datei in der Dateien-App aus; ein Abgleich im Hintergrund ist dort technisch nicht möglich.</p>
    <p>Auf Wunsch erinnert dich die App regelmäßig ans Herunterladen. ${MAC ? '⌘' : 'Strg'}+S legt jederzeit einen Stand an.</p>`;
}
export function hilfeAuf(thema) {
  menusZu(); if ($('cmdk').open) $('cmdk').close(); if ($('einst').open) $('einst').close();
  if (thema) ui.hilfe = thema;
  if (!HILFE.some(([k]) => k === ui.hilfe)) ui.hilfe = 'start';
  $('hilfeNav').innerHTML = HILFE.map(([k, n]) => `<button type="button" data-act="hilfeT" data-v="${k}" ${ui.hilfe === k ? 'aria-current="true"' : ''}>${esc(n)}</button>`).join('');
  const [, titel, html] = HILFE.find(([k]) => k === ui.hilfe);
  $('hilfeText').innerHTML = `<h4 class="eh" style="font-size:18px">${esc(titel)}</h4>${html}`;
  for (const ziel of $('hilfeText').querySelectorAll('[data-hilfe]')) {
    const art = ziel.dataset.hilfe;
    ziel.outerHTML = art === 'tasten' ? `<p class="hint" style="margin-top:-4px">${MAC ? '⌘ ist die Befehlstaste.' : 'Strg ist die Steuerungstaste.'} Kürzel ohne Zusatztaste lassen sich unter <i>Einstellungen › Tastenkürzel</i> abschalten.</p>${tastenTabelle()}` : art === 'ki' ? hilfeKi() : hilfeSicherung();
  }
  hilfeLinks($('hilfeText'));
  $('hilfeText').scrollTop = 0;
  const d = $('hilfe'); if (!d.open) { d.showModal(); d.querySelector('.einst-n [aria-current]')?.focus(); }
}
export function initHilfeTasten1() {
  /* ---------- Tastenkürzel ---------- */
  document.addEventListener('keydown', ev => {
    if (ev.isComposing || ev.repeat && !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
    const tippen = !!ev.target.closest?.('input,textarea,select,[contenteditable]'), offen = $('dlg').open || $('einst').open || $('hilfe').open || $('cmdk').open;
    const a = aktionFuer(ev, {tippen, einfach: ui.tasten !== false});
    if (!a) return;
    if (a === 'suche') { ev.preventDefault(); if ($('hilfe').open) $('hilfe').close(); cmdkAuf(); return; }
    if (a === 'einst') { ev.preventDefault(); if ($('hilfe').open) $('hilfe').close(); $('einst').open ? $('einst').close() : einstAuf(); return; }
    if (a === 'sichern') { ev.preventDefault(); sbJetzt(); return; }
    if (a === 'hilfe') { if ($('cmdk').open || $('dlg').open) return; ev.preventDefault(); $('hilfe').open ? $('hilfe').close() : hilfeAuf(); return; }
    if (offen || drag) return;
    const v = view();
    if (VIEWS.includes(a)) { ev.preventDefault(); geh(a); return; }
    if (a.startsWith('klasse:')) {
      const n = Number(a.slice(7)), k = klassenSj(ui.sj)[n - 1];
      if (v === 'einrichtung' || (n === 0 ? v === 'planung' : !k)) return;
      ev.preventDefault(); ui.klasse = n === 0 ? '' : k.id; ui.fTh = ''; saveUi(); render(); return;
    }
    if ((a === 'vor' || a === 'zurueck') && v === 'woche') { ev.preventDefault(); ui.woche = wocheSchritt(a === 'vor' ? 1 : -1); render(); return; }
    if (a === 'heute') {
      ev.preventDefault();
      if (v === 'planung') { const z = [...document.querySelectorAll('.seq tr[data-k]')].find(tr => tr.dataset.k.slice(0, 10) >= heute()); if (z) { z.scrollIntoView({block: 'center', behavior: 'smooth'}); z.classList.add('moved'); } return; }
      ui.woche = ''; geh('woche'); return;
    }
    if (a === 'termin') { ev.preventDefault(); geh('kalender', () => cmdTun('tmNeu')); }
  });
  document.addEventListener('dragover', ev => { const z = ev.target.closest?.('#drop'); if (z) { ev.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('dragleave', ev => ev.target.closest?.('#drop')?.classList.remove('over'));
  document.addEventListener('drop', async ev => { const z = ev.target.closest?.('#drop'); if (!z) return; ev.preventDefault(); z.classList.remove('over'); const f = ev.dataTransfer?.files?.[0]; if (f) themenImport(await f.text()); });
  document.addEventListener('paste', ev => { if (ev.target.id !== 'thJson') return; setTimeout(() => themenImport(ev.target.value), 0); });
  document.addEventListener('mouseover', ev => { const el = ev.target.closest?.('#grid .dd[data-d]'); el ? tipZeig(el) : tipWeg(); });
  document.addEventListener('focusin', ev => { const el = ev.target.closest?.('#grid .dd[data-d]'); el ? tipZeig(el) : tipWeg(); });
  addEventListener('scroll', tipWeg, {passive: true});
}

export async function themenImport(text) {
  let o; try { o = JSON.parse(text); } catch { toast('Das ist keine gültige Themen- oder Material-Datei.'); return; }
  const arr = Array.isArray(o) ? o : (findArr(o, 'themen') || []), auf = Array.isArray(o) ? [] : (findArr(o, 'aufgaben') || []);
  if (!arr.length && !auf.length) { toast('Im Export sind weder Lehrplanthemen noch Aufgaben.'); return; }
  let neu = 0, akt = 0, gleich = 0;
  if (!Array.isArray(o)) {
    const L = listen(), nf = fehlende(L.faecher, o.faecher), nk = fehlende(L.kurse, o.kurse);
    if (nf.length || nk.length) await put('einstellungen', {id: 'listen', ...L, faecher: [...L.faecher, ...nf], kurse: [...L.kurse, ...nk]});
  }
  for (const t of arr) {
    if (!t || !t.id || !t.titel) continue;
    const doc = {id: t.id, fach: t.fach, jgst: t.jgst, kurs: t.kurs, lernbereich: t.lernbereich || '', titel: t.titel, kompetenzen: t.kompetenzen || [], inhalte: t.inhalte || [], ...(Number(t.std) > 0 ? {std: Number(t.std)} : {}), ...(t.eigen ? {eigen: true} : {}), ...(t.lehrplan ? {lehrplan: true} : {})}, alt = thema(t.id);
    if (alt && JSON.stringify({...alt, id: doc.id}) === JSON.stringify({...doc})) { gleich++; continue; }
    if (await put('themen', doc)) alt ? akt++ : neu++;
  }
  /* Material: neue und geänderte schreiben, im Export fehlende entfernen */
  let mN = 0, mA = 0, mW = 0;
  if (auf.length) {
    const docs = auf.map(matDoc).filter(Boolean), ids = new Set(docs.map(d => d.id)), jobs = [];
    for (const d of docs) { const alt = S.material.find(x => x.id === d.id); if (alt && JSON.stringify({...alt, id: d.id}) === JSON.stringify(d)) continue; jobs.push(() => put('material', d).then(ok => { if (ok) alt ? mA++ : mN++; })); }
    for (const m of S.material) if (!ids.has(m.id)) jobs.push(() => del('material', m.id).then(ok => { if (ok) mW++; }));
    for (let i = 0; i < jobs.length; i += 20) { if (jobs.length > 40) toast(`Material wird übernommen … ${Math.min(i + 20, jobs.length)} von ${jobs.length}`); await Promise.all(jobs.slice(i, i + 20).map(f => f())); }
  }
  for (const x in cfgEdit) delete cfgEdit[x];
  if ($('thJson')) $('thJson').value = '';
  const teile = [];
  if (arr.length) teile.push(`Lehrplan: ${neu} neu, ${akt} aktualisiert${gleich ? ', ' + gleich + ' unverändert' : ''}`);
  if (auf.length) teile.push(`Material: ${mN} neu, ${mA} aktualisiert${mW ? ', ' + mW + ' entfernt' : ''}`);
  else teile.push('keine Aufgaben im Export (Datei prüfen)');
  toast(teile.join(' · ') + '.');
}
/* Hover-Tipp im Kalender: was an diesem Tag unterrichtet wird */
function tipHtml(d) {
  const sj = sjInfo(ui.sj), T = tage(sj), x = T[d] || {}, wt = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const kSel = klassenSj(ui.sj).find(k => k.id === ui.klasse), tt = termineSj(ui.sj).filter(t => (!kSel || betrifft(t, kSel)) && t.von <= d && (t.bis || t.von) >= d);
  const kopf = [x.n, ...tt.map(t => t.titel + (ARTEN[t.art]?.aus ? ' (Ausfall)' : ''))].filter(Boolean);
  const l = kTag[d] || [];
  const farbeIt = (k, it) => !it ? 'var(--line)' : it.typ === 'stoff' ? farbe(k, it.themaId) : it.typ === 'sa' ? 'var(--red)' : it.typ === 'ka' ? 'var(--amber)' : it.typ === 'uebung' ? 'var(--lime)' : 'var(--mut)';
  const li = l.map(({k, r, it}) => {
    const kl = kSel ? '' : kLabel(k) + ' · ';
    if (r.grund) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">fällt aus: ${esc(r.grund)}</div></div></li>`;
    if (it === undefined) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">Noch keine Sequenz geplant</div></div></li>`;
    if (!it) return `<li><i></i><div><div class="st">${esc(kl + stdLabel(r))}</div><div class="th">noch nicht verplant</div></div></li>`;
    const th = it.themaId ? thema(it.themaId) : null, art = it.typ === 'stoff' ? '' : (TYPEN[it.typ]?.n || '') + ': ';
    return `<li><i style="background:${farbeIt(k, it)}"></i><div><div class="st">${esc(kl + stdLabel(r))}${it.ex ? ' · <span class="ln0">Stegreifaufgabe möglich</span>' : ''}</div><div class="ti">${it.typ === 'sa' || it.typ === 'ka' ? '<span class="ln0">' + esc(art) + '</span>' : esc(art)}${esc(it.titel)}</div>${th && it.typ !== 'sa' && it.typ !== 'ka' ? `<div class="th">${esc(th.titel)}</div>` : ''}</div></li>`;
  }).join('');
  return `<h5>${esc(wt[wd(d)] + ', ' + langD(d))}</h5>${kopf.length ? `<div class="kn">${esc(kopf.join(' · '))}</div>` : ''}${li ? `<ul>${li}</ul>` : kopf.length ? '' : '<div class="kn">Kein Unterricht</div>'}`;
}
let tipD = '';
function tipZeig(el) {
  const d = el.dataset.d, tp = $('ktip'); if (!d) return;
  if (tipD !== d) { tp.innerHTML = tipHtml(d); tipD = d; }
  const r = el.getBoundingClientRect(), w = tp.offsetWidth, h = tp.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
  x = Math.max(12, Math.min(x, innerWidth - w - 12));
  if (y + h > innerHeight - 12) y = Math.max(12, r.top - h - 8);
  tp.style.left = x + 'px'; tp.style.top = y + 'px'; tp.classList.add('on');
}
export const tipWeg = () => { $('ktip').classList.remove('on'); tipD = ''; };
export const menusZu = keep => document.querySelectorAll('details.menu[open]').forEach(m => { if (m !== keep) m.open = false; });
export const cfgNeu = k => { if ($('dlg').open && $('cfgBox')) { $('cfgBox').innerHTML = cfgInner(k); $('lnBox').innerHTML = lnInner(k); } else renderSequenz(); };
export function initHilfeTasten2() {
  document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('td[data-act]')) { ev.preventDefault(); ev.target.click(); } });
  document.addEventListener('input', ev => { if (ev.target.id === 'tmQ') { clearTimeout(tippT); tippT = setTimeout(() => { ui.tmQ = ev.target.value; renderTermine(); }, 150); } });
  document.addEventListener('keydown', ev => { if (ev.target.id === 'todoNeu' && ev.key === 'Enter') { ev.preventDefault(); todoNeu(); } });
}

let tippT;
export async function todoNeu() { const neu = neuesTodo($('todoNeu')?.value, $('todoKl')?.value, newId('t')); if (!neu) return; const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id) || {id, items: []}; await put('einstellungen', {...d, items: [...(d.items || []), neu]}); setTimeout(() => $('todoNeu')?.focus(), 50); }
export function initHilfeTasten3() {
  window.addEventListener('hashchange', () => { menusZu(); render(); });
  $('dlg').addEventListener('close', () => render());
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') menusZu(); });
  $('einst').addEventListener('click', ev => { if (ev.target === $('einst')) $('einst').close(); }); /* Klick neben das Menü schließt es */
  $('hilfe').addEventListener('click', ev => { if (ev.target === $('hilfe')) $('hilfe').close(); });
  $('einst').addEventListener('close', () => { saveUi(); render(); });
}

