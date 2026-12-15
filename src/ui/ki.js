/* Sequenzplaner – KI-Funktionen: Stundenthemen, Stundenverlauf, Stundenplan per Foto (aus app.js ausgelagert) */
import {heute, kurzD, kurzT, stdLabel} from '../core/datum.js';
import {zuordnen} from '../core/sequenz.js';
import {plan, thema} from '../core/zustand.js';
import {render, view} from './ansichten.js';
import {$, STD, an, app, esc, fachName, kLabel, kursName, toast, ui} from './helfer.js';
import {closeDlg, planSync} from './ical.js';
import {FB} from './ln.js';
import {matById} from './material.js';
import {abdeckung, busy, pick, zeiten} from './planung.js';
import {put} from './speicher.js';
import {merk, planSetzen} from './verschieben.js';
import {kbText, renderWoche, stundeVon, wocheSchritt} from './woche.js';

/* ---------- KI: Stundenthemen ---------- */
/* nach dem Erzeugen einer Sequenz: Stundenthemen mit KI formulieren (falls gewünscht und möglich), dann die Lehrplan-Abdeckung prüfen */
export async function nachErzeugen(k, mitKi) {
  if (mitKi && app.ki && !app.ctl) await kiTitel(k, plan(k.id), true);
  if (!app.ctl) await abdeckung(k);
}
export async function kiTitel(k, p, alle, nurTh) {
  const reihe = [...new Set(p.items.filter(x => x.typ === 'stoff' && x.themaId).map(x => x.themaId))];
  const gruppen = reihe
    .filter(tid => !nurTh || tid === nurTh).filter(tid => alle || p.items.some(x => x.themaId === tid && (x.typ === 'stoff' || x.typ === 'uebung') && !(x.ziele || []).length));
  if (!gruppen.length) { toast(alle ? 'Keine Unterrichtsstunden mit Lehrplanthema.' : 'Alle Stunden haben schon Lernziele. „Alle neu formulieren“ überschreibt sie.'); return; }
  merk(p);
  const lenId = new Map(zuordnen(k, p).rows.filter(r => r.it).map(r => [r.it.id, r.len || 1]));
  const dauer = x => (lenId.get(x.id) || 1) > 1 ? 'Doppelstunde (90 min)' : 'Einzelstunde (45 min)';
  app.ctl = new AbortController(); busy('KI startet …', {fertig: 0, gesamt: 0});
  /* kleine Modelle (z. B. Apple Intelligence) bekommen große Themen in Teilen */
  const maxE = app.ki.limits ? Number((await app.ki.limits().catch(() => null))?.maxEinheiten) || 0 : 0;
  let items = p.items.map(x => ({...x})), ok = 0, fertig = 0;
  const gesamt = gruppen.reduce((a, tid) => { const n = items.filter(x => (x.typ === 'stoff' || x.typ === 'uebung') && x.themaId === tid).length; return a + (maxE && n > maxE ? Math.ceil(n / maxE) : 1); }, 0);
  themen: for (const [gi, tid] of gruppen.entries()) {
    if (app.ctl.signal.aborted) break;
    const t = thema(tid), alleSt = items.filter(x => (x.typ === 'stoff' || x.typ === 'uebung') && x.themaId === tid);
    const teile = maxE && alleSt.length > maxE ? Array.from({length: Math.ceil(alleSt.length / maxE)}, (_, i) => alleSt.slice(i * maxE, (i + 1) * maxE)) : [alleSt];
    const hinwTeile = []; let teilOk = false;
    for (const [ti, st] of teile.entries()) {
    if (app.ctl.signal.aborted) break;
    const teilInfo = teile.length > 1 ? `\nDas Thema hat insgesamt ${alleSt.length} Unterrichtseinheiten. Hier geht es nur um die Einheiten ${ti * maxE + 1} bis ${ti * maxE + st.length} (Teil ${ti + 1} von ${teile.length}).${ti ? ' Die Einheiten davor sind schon geplant: ' + items.filter(x => alleSt.slice(0, ti * maxE).some(y => y.id === x.id)).map(x => x.titel).filter(Boolean).join('; ') + '. Wiederhole sie nicht.' : ''} Verteile die Lehrplaninhalte so, dass über alle Teile hinweg alles behandelt wird.` : '';
    busy(`Thema ${gi + 1} von ${gruppen.length}: ${t.titel}${teile.length > 1 ? ` (Teil ${ti + 1} von ${teile.length})` : ''} …`, {fertig, gesamt}); fertig++;
    const ri = reihe.indexOf(tid), vorher = reihe[ri - 1] ? thema(reihe[ri - 1])?.titel : '', danach = reihe[ri + 1] ? thema(reihe[ri + 1])?.titel : '';
    const prompt = `Du bist erfahrene Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium (LehrplanPLUS) und planst eine Unterrichtssequenz für die Jahrgangsstufe ${k.jgst}${k.kurs ? ' (' + kursName(k.kurs) + ')' : ''}.
Thema: ${t.titel} (${t.lernbereich})${vorher ? '\nDavor behandelt: ' + vorher : ''}${danach ? '\nDanach folgt: ' + danach : ''}
Kompetenzerwartungen laut Lehrplan (die Schülerinnen und Schüler …):
${(t.kompetenzen || []).map(x => '- ' + x).join('\n')}
Inhalte laut Lehrplan:
${(t.inhalte || []).map(x => '- ' + x).join('\n')}

Für dieses Thema stehen ${st.length} Unterrichtseinheiten zur Verfügung, in dieser Reihenfolge:${teilInfo}
${st.map((x, i) => `${i + 1}. ${dauer(x)}, ${x.typ === 'uebung' ? 'Übung und Sicherung' : 'Erarbeitung'}${(x.inhalte || []).length ? ' (bisher: ' + x.inhalte.join('; ') + ')' : ''}${x.vorjahr ? ' [Rückmeldung aus dem Vorjahr: ' + [FB[x.vorjahr.fb], x.vorjahr.notiz].filter(Boolean).join(', ') + ']' : ''}`).join('\n')}

Plane die Stunden in sinnvoller didaktischer Reihenfolge vom Einfachen zum Komplexen. Übungs- und Sicherungsstunden bleiben an ihrer Stelle und wiederholen, üben und sichern das Thema.

Plane REALISTISCH für eine durchschnittliche Klasse der Jahrgangsstufe ${k.jgst}: Jede Stunde braucht Zeit für Einstieg, Erarbeitung, Übung und Sicherung (Hefteintrag); von 45 Minuten bleiben für neuen Stoff etwa 25 bis 30 Minuten. Daher:
- Einzelstunde (45 min): genau ein inhaltlicher Schwerpunkt, höchstens 2 Lernziele, höchstens 3 Inhalte.
- Doppelstunde (90 min): höchstens zwei eng zusammenhängende Schwerpunkte, höchstens 3 Lernziele, höchstens 4 Inhalte, mit einer echten Übungsphase.
- Jedes Lernziel muss in dieser Stunde tatsächlich erreicht und überprüft werden können. Ein neuer Fachbegriff, ein Rechenverfahren oder ein Modell ist jeweils schon ein eigener Schwerpunkt.
Verteile die Lehrplaninhalte gleichmäßig auf die Erarbeitungsstunden. Passt nicht alles realistisch hinein, dann quetsche es NICHT in eine Stunde: Setze Schwerpunkte, behandle Randaspekte nur kurz in einer passenden Stunde (Inhalt mit "kurz:" beginnen) oder verlagere Wiederholung in die Übungsstunde, und beschreibe das im Feld "hinweis" (z. B. "Für X und Y wären 2 Stunden mehr gut."). Passt alles, ist "hinweis" leer.
Gib für jede Stunde an:
- "titel": prägnantes Stundenthema, höchstens 70 Zeichen
- "lernziele": überprüfbare Lernziele (Anzahl siehe oben), jeweils als Satz, der mit einem Operator-Verb endet und ohne "Die Schülerinnen und Schüler" beginnt, z. B. "erläutern den Unterschied zwischen relativem und absolutem Zellbezug."
- "inhalte": die behandelten Inhalte als kurze Stichpunkte
Antworte nur mit JSON: {"stunden":[genau ${st.length} Einträge {"titel":"…","lernziele":["…"],"inhalte":["…"]}],"hinweis":"…"}`;
    try {
      const res = await app.ki.json(prompt, {signal: app.ctl.signal, modelTier: 'default', schema: 'stunden'});
      const arr = Array.isArray(res) ? res : (res?.stunden || []);
      st.forEach((x, i) => { const r = arr[i]; if (!r || !r.titel) return; const j = items.findIndex(y => y.id === x.id);
        items[j] = {...items[j], titel: kurzT(r.titel, 90), ziele: (Array.isArray(r.lernziele) ? r.lernziele : []).map(String).filter(Boolean).slice(0, (lenId.get(x.id) || 1) > 1 ? 3 : 2), inhalte: Array.isArray(r.inhalte) && r.inhalte.length ? r.inhalte.map(String) : items[j].inhalte, ki: true, verteilt: undefined}; });
      teilOk = true;
      const cur = plan(k.id), byId = new Map(items.map(y => [y.id, y])); items = cur.items.map(x => byId.get(x.id)?.ki ? {...x, ...pick(byId.get(x.id))} : x);
      if (!Array.isArray(res) && typeof res?.hinweis === 'string' && res.hinweis.trim()) hinwTeile.push(res.hinweis.trim());
      const hinw = {...(cur.kiHinweis || {})}; if (hinwTeile.length) hinw[tid] = hinwTeile.join(' ').slice(0, 400); else delete hinw[tid];
      await put('plaene', {...cur, items, kiHinweis: hinw});
    } catch (e) { if (e?.code === 'cancelled' || e?.name === 'AbortError') break themen; toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : e?.code === 'not_granted' ? 'Die KI wurde nicht freigegeben' + (e?.message ? ': ' + e.message : '.') : 'KI-Anfrage fehlgeschlagen' + (e?.message ? ': ' + e.message : '.')); if (e?.code === 'rate_limited' || e?.code === 'not_granted') break themen; }
    }
    if (teilOk) ok++;
  }
  app.ctl = null; busy('');
  toast(ok + ' von ' + gruppen.length + ' Themen ausformuliert.' + (ok < gruppen.length ? ' Fertige Stunden bleiben erhalten; zum Fortsetzen „Mit KI formulieren › Nur leere Stunden“ wählen.' : ''));
}
/* ---------- Stundenplan per Foto (KI) ---------- */
async function bildKlein(file) {
  const url = URL.createObjectURL(file); try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const f = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
export function initKi1() {
  document.addEventListener('change', async ev => {
    const inp = ev.target.closest?.('[data-foto]'); if (!inp || !inp.files?.[0]) return;
    const form = inp.closest('form'), info = form.querySelector('[data-fotoinfo]'), name = form.elements.name?.value.trim(), fach = form.elements.fach?.value;
    if (!name) { info.textContent = 'Bitte zuerst oben den Namen der Klasse eintragen, z. B. 9a.'; inp.value = ''; return; }
    info.textContent = 'Die KI liest den Stundenplan …';
    try {
      if (app.ki.limits && !(await app.ki.limits())?.images) throw {code: 'noimg'};
      const blob = await bildKlein(inp.files[0]);
      const res = await app.ki.json(`Das Bild zeigt den Stundenplan einer Lehrkraft an einem Gymnasium (Tage Montag bis Freitag, Stunden 1 bis 11). Finde alle Unterrichtsstunden der Klasse oder des Kurses „${name}“ im Fach ${fachName(fach)} (Kürzel ${fach}). Achte auf Schreibweisen wie ${name}, ${name.toUpperCase()} oder Kombinationen mit dem Fachkürzel. Doppelstunden zählen als zwei Stunden.
  Antworte nur mit JSON: {"stunden":[{"tag":1,"std":3}],"hinweis":"kurz, falls etwas unsicher ist"} mit tag 1=Montag … 5=Freitag.`, {images: [blob], modelTier: 'default'});
      const st = (res?.stunden || []).map(x => ({tag: Number(x.tag), std: Number(x.std)})).filter(x => x.tag >= 1 && x.tag <= 5 && x.std >= 1 && x.std <= STD);
      if (!st.length) { info.textContent = 'Keine Stunden für „' + name + '“ erkannt.' + (res?.hinweis ? ' ' + res.hinweis : ' Bitte von Hand ankreuzen.'); return; }
      form.querySelectorAll(`input[name="${inp.dataset.foto}"][data-plan]`).forEach(c => { const [t, s2] = c.value.split('-').map(Number); c.checked = st.some(x => x.tag === t && x.std === s2); });
      planSync(form);
      form.dispatchEvent(new Event('change'));
      info.textContent = `${st.length} Stunden erkannt und angekreuzt. Bitte kurz prüfen.${res?.hinweis ? ' Hinweis: ' + res.hinweis : ''}`;
    } catch (e) { info.textContent = e?.code === 'noimg' ? 'Bilder kann die KI in dieser Ansicht nicht lesen.' : e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : 'Das Bild konnte nicht gelesen werden. Bitte von Hand ankreuzen.'; }
    finally { inp.value = ''; }
  });
  document.addEventListener('touchstart', ev => { if (view() !== 'woche' || ev.touches.length !== 1 || ev.target.closest('button,a,input,textarea,select,details,.menu')) { wisch = null; return; } wisch = {x: ev.touches[0].clientX, y: ev.touches[0].clientY}; }, {passive: true});
  document.addEventListener('touchend', ev => { if (!wisch) return; const t = ev.changedTouches[0], dx = t.clientX - wisch.x, dy = t.clientY - wisch.y; wisch = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { ui.woche = wocheSchritt(dx < 0 ? 1 : -1); render(); toast(dx < 0 ? 'Nächste Woche' : 'Vorige Woche'); } }, {passive: true});
  matchMedia('(max-width: 640px)').addEventListener?.('change', () => { if (view() === 'woche') renderWoche(); });
}


/* Wischen in der Woche: links/rechts = nächste/vorige Woche */
let wisch = null;
/* ---------- KI: Stundenverlauf ---------- */
export function verlaufHtml(it) {
  if (!an('verlauf')) return '';
  const vl = it?.verlauf; if (!vl?.phasen?.length) return '';
  const sum = vl.phasen.reduce((a, x) => a + (Number(x.min) || 0), 0);
  return `<details class="vl"><summary>Stundenverlauf · ${vl.phasen.length} Phasen, ${sum} min</summary>${verlaufTab(vl)}</details>`;
}
function verlaufTab(vl) {
  return `<table class="vtab"><tbody>${vl.phasen.map(x => `<tr><td>${esc(x.min)}′</td><td><span class="ph">${esc(x.phase)}</span>${x.sozialform ? ` <span class="so">· ${esc(x.sozialform)}</span>` : ''}<div>${esc(x.was)}</div>${x.material ? `<div class="so">Material: ${esc(x.material)}</div>` : ''}</td></tr>`).join('')}</tbody></table>${vl.tafel ? `<div class="lbl" style="margin:8px 0 0">Tafelbild</div><pre class="tafel">${esc(vl.tafel)}</pre>` : ''}`;
}
export function verlaufText(it) {
  const vl = it.verlauf; if (!vl) return '';
  return `${kbText(it)}\n\n` + vl.phasen.map(x => `${x.min} min · ${x.phase}${x.sozialform ? ' (' + x.sozialform + ')' : ''}: ${x.was}${x.material ? ' [Material: ' + x.material + ']' : ''}`).join('\n') + (vl.tafel ? `\n\nTafelbild:\n${vl.tafel}` : '');
}
export function verlaufDlg(v) {
  const {k, r} = stundeVon(v); if (!r?.it) return; const it = r.it, d = $('dlg'); d.className = '';
  if (!it.verlauf) { verlaufErzeugen(v); return; }
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Stundenverlauf · ${esc(kLabel(k))}, ${esc(kurzD(r.d))}, ${esc(stdLabel(r))}</span><h3>${esc(it.titel)}</h3></div>${verlaufTab(it.verlauf)}
    <div class="acts"><button class="btn pri" type="button" data-act="verlaufKopie" data-v="${esc(v)}">Kopieren</button><button class="btn" type="button" data-act="verlaufNeu" data-v="${esc(v)}">Neu erzeugen</button><button class="btn" value="x">Schließen</button></div></form>`;
  if (!d.open) d.showModal();
}
export async function verlaufErzeugen(v) {
  if (!app.ki) { toast('Die KI ist in dieser Ansicht nicht verfügbar.'); return; }
  const {k, r} = stundeVon(v); if (!r?.it) return; const it = r.it, p = plan(k.id), d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Stundenverlauf mit KI</span><h3>${esc(it.titel)}</h3></div><p class="hint" style="margin:0" aria-live="polite">Die KI plant Einstieg, Erarbeitung und Sicherung … das dauert etwa 15 Sekunden.</p><div class="acts"><button class="btn" value="x">Abbrechen</button></div></form>`;
  if (!d.open) d.showModal();
  const rows = zuordnen(k, p).rows, i = rows.indexOf(r), th = thema(it.themaId), min = (Number(zeiten().dauer) || 45) * (r.len || 1);
  const vor = rows.slice(Math.max(0, i - 2), i).filter(x => x.it).map(x => x.it.titel), nach = rows.slice(i + 1, i + 3).filter(x => x.it).map(x => x.it.titel);
  const mats = (it.material || []).map(matById).filter(Boolean);
  const prompt = `Du bist erfahrene Lehrkraft für ${fachName(k.fach)} an einem bayerischen Gymnasium (LehrplanPLUS), Jahrgangsstufe ${k.jgst}${k.kurs ? ' (' + kursName(k.kurs) + ')' : ''}.
Plane den Verlauf dieser ${r.len > 1 ? 'Doppelstunde' : 'Stunde'} mit genau ${min} Minuten.
Stundenthema: ${it.titel}${th ? '\nLehrplanthema: ' + th.titel + ' (' + th.lernbereich + ')' : ''}
${(it.ziele || []).length ? 'Lernziele (die Schülerinnen und Schüler …):\n' + it.ziele.map(x => '- ' + x).join('\n') : ''}
${(it.inhalte || []).length ? 'Inhalte: ' + it.inhalte.join('; ') : ''}
${vor.length ? 'Vorherige Stunden: ' + vor.join(' | ') : ''}${nach.length ? '\nFolgende Stunden: ' + nach.join(' | ') : ''}
${rows[i - 1]?.it?.ha ? 'Zu Beginn Hausaufgabe kontrollieren: ' + rows[i - 1].it.ha : ''}${it.ha ? '\nAm Ende Hausaufgabe aufgeben: ' + it.ha : ''}${it.ex ? '\nIn dieser Stunde ist eine Stegreifaufgabe möglich.' : ''}
${mats.length ? 'Vorhandenes Material, bitte sinnvoll einbauen:\n' + mats.map(m => `- ${m.art}: ${m.titel} (${m.minuten !== '' ? m.minuten + ' min, ' : ''}${m.text.slice(0, 300).replace(/\s+/g, ' ')})`).join('\n') : ''}
${it.notiz ? 'Notiz der Lehrkraft: ' + it.notiz : ''}

Gliedere in 4 bis 7 Phasen (z. B. Einstieg, Erarbeitung, Sicherung, Übung, Ausblick). Die Minuten müssen zusammen genau ${min} ergeben. Nenne konkrete Impulse, Aufgaben und Methoden, knapp formuliert.
Antworte nur mit JSON: {"phasen":[{"phase":"Einstieg","min":5,"was":"konkreter Ablauf in 1–2 Sätzen","sozialform":"UG|EA|PA|GA|LV","material":"optional"}],"tafelbild":"kompaktes Tafelbild als Text mit Zeilenumbrüchen, höchstens 12 Zeilen"}`;
  try {
    const res = await app.ki.json(prompt, {modelTier: 'default'});
    const ph = (Array.isArray(res?.phasen) ? res.phasen : []).filter(x => x && x.phase).slice(0, 9).map(x => ({phase: String(x.phase).slice(0, 40), min: Math.max(1, Math.round(Number(x.min) || 0)), was: String(x.was || '').slice(0, 500), sozialform: String(x.sozialform || '').slice(0, 20), material: String(x.material || '').slice(0, 160)}));
    if (!ph.length) throw new Error('leer');
    const cur = plan(k.id);
    await planSetzen(cur, cur.items.map(x => x.id === it.id ? {...x, verlauf: {phasen: ph, tafel: String(res.tafelbild || '').slice(0, 1500), erstellt: heute()}} : x), 'Stundenverlauf gespeichert.');
    if ($('dlg').open) verlaufDlg(v);
  } catch (e) { if ($('dlg').open) closeDlg(); toast(e?.code === 'rate_limited' ? 'Nutzungslimit erreicht, bitte später erneut versuchen.' : e?.code === 'not_granted' ? 'Die KI wurde nicht freigegeben.' : 'Der Stundenverlauf konnte nicht erstellt werden.'); }
}
