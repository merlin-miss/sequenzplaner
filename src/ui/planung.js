/* Sequenzplaner – Sequenzplanung, Lehrplan-Abdeckung (aus app.js ausgelagert) */
import {partner} from '../core/alltag.js';
import {MONLANG, P, add, heute, key, kurzD, kurzT, langD, stdLabel, sumL} from '../core/datum.js';
import {FEST, PALETTE_NAMEN, SEG_LEER, aufhellen, farbeCss, farbenNachholenWerte, themenFarbe} from '../core/planung-farben.js';
import {kennzahlen, monatOffen, naechsteStunde, segmentArt, themaFuerSegmente, verschiebbar} from '../core/planung-ansicht.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {hjsVon, lbNr, lbTitel, lnStandard, offeneThemen as offeneThemenKern, pruef, regelFuer, stdVorschlag, themenFuer, zuordnen} from '../core/sequenz.js';
import {sequenzPrompt} from '../core/sequenz-prompt.js';
import {artFuer, ersteStunden} from '../core/stundenarten.js';
import {hatDoppel, klassenSj, stunden, stundenPlan} from '../core/stunden.js';
import {fuelleKennzahlen, klassenfilter} from './bausteine.js';
import {LNT, S, allg, plan, thema} from '../core/zustand.js';
import {koppelText, parallelZu, seqQuellen} from './einrichtung.js';
import {anzeigeKurz, migriere, SCHEMA} from '../core/lernbereich.js';
import {TYP_BREITE, lernbereichAnzeige, lernbereichAuswahl, typAuswahl, typTagHtml} from '../core/stundentyp.js';
import {opEintrag} from './operatoren.js';
import {istLeer} from '../core/willkommen.js';
import {$, an, app, esc, fachName, kLabel, kursName, opts, pk, toast, ui} from './helfer.js';
import {verlaufHtml} from './ki.js';
import {FB, ergHtml, lnArt, lnEntwHtml, lnMenu, vjHtml} from './ln.js';
import {matChips} from './material.js';
import {popZu} from './popover.js';
import {put} from './speicher.js';
import {artenAktuell, SVG_STIFT, SVG_TEILEN, SVG_TONNE, SVG_ZUSAMMEN} from './stunden-ui.js';
import {hist} from './verschieben.js';
import {standHtml} from './woche.js';

/* ================= SEQUENZPLANUNG ================= */
export const TYPEN = {stoff: {n: 'Unterricht', c: 'blue'}, uebung: {n: 'Übung / Wiederholung', c: 'lime'}, puffer: {n: 'Puffer', c: ''}, sa: {n: 'Schulaufgabe', c: 'red'}, ka: {n: 'Kurzarbeit', c: 'amber'}, frei: {n: 'noch nicht verplant', c: ''}};
export const FARBEN = ['#e11d48', '#0891b2', '#7c3aed', '#0d9488', '#c026d3', '#65a30d', '#0284c7', '#9333ea'];
export const WT = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DEF_ZEITEN = {beginn: ['08:00', '08:45', '09:45', '10:30', '11:30', '12:15', '13:15', '14:00', '14:45', '15:30'], dauer: 45};
export const zeiten = () => { const z = S.einstellungen.find(x => x.id === 'zeiten') || {}; return {beginn: DEF_ZEITEN.beginn.map((b, i) => (z.beginn || [])[i] || b), dauer: Number(z.dauer) || DEF_ZEITEN.dauer, pausen: Array.isArray(z.pausen) ? z.pausen : undefined}; };
export const cfgEdit = {};

export function cfgFuer(k) {
  const p = plan(k.id), th = themenFuer(k), alt = (cfgEdit[k.id]?.themen || p?.cfg?.themen || []).filter(x => thema(x.id));
  let c = cfgEdit[k.id];
  if (!c || !th.every(t => alt.some(x => x.id === t.id))) {
    const neu = th.filter(t => !alt.some(x => x.id === t.id)).map(t => ({id: t.id, std: stdVorschlag(t, th), on: true}));
    c = cfgEdit[k.id] = {themen: [...alt.map(x => ({...x})), ...neu], uebung: c?.uebung ?? p?.cfg?.uebung ?? true, lnAuto: c ? c.lnAuto : !p?.cfg?.ln, ln: (c?.ln || p?.cfg?.ln || []).map(x => ({...x}))};
  }
  /* solange nicht angefasst, folgt die Planung der aktuellen Regel */
  if (c.lnAuto) c.ln = lnStandard(k);
  return c;
}

/* Datum der Stundenliste immer als xx.xx (zweistellige Tage und Monate), Wochentag davor */
/* Wochentag und Datum in festen Spalten, damit alle Daten an derselbe Stelle beginnen */
const datumZelle = s => { const t = kurzDz(s), i = t.indexOf(', '); return i < 0 ? `<span class="pl-dt">${esc(t)}</span>` : `<span class="pl-wt">${esc(t.slice(0, i + 1))}</span><span class="pl-dt">${esc(t.slice(i + 2))}</span>`; };
const kurzDz = s => kurzD(s).replace(/(\d+)\.(\d+)\.$/, (_, t, m) => t.padStart(2, '0') + '.' + m.padStart(2, '0') + '.');
/* Themenfarben stehen am Thema (Feld farbe). Fehlende Werte holt farbenNachholen() einmalig nach. */
const nrVon = id => thema(id)?.farbe;
const schreibt = new Set();
/* Einmalige Schema-Anpassung der gespeicherten Daten (siehe core/lernbereich.js). Schreibt nur, wenn das Schema älter ist. */
export function schemaPruefen() {
  const v = S.einstellungen.find(x => x.id === 'schema')?.version || 1;
  if (v >= SCHEMA || schreibt.has('schema')) return;
  schreibt.add('schema');
  (async () => {
    try {
      for (const p of migriere(S.plaene, v)) await put('plaene', p);
      await put('einstellungen', {id: 'schema', version: SCHEMA});
    } finally { schreibt.delete('schema'); }
  })();
}
export function farbenNachholen() {
  for (const [id, nr] of Object.entries(farbenNachholenWerte(S.themen, S.plaene))) {
    const t = thema(id);
    if (t && !schreibt.has(id)) { schreibt.add(id); put('themen', {...t, farbe: nr}).finally(() => schreibt.delete(id)); }
  }
}
export const farbe = (k, id) => themenFarbe(nrVon(id) ?? 0).voll;
/* Monate: Nutzerwahl beim Auf- und Zuklappen, sonst gilt das Datum (vergangene Monate zu) */
export const monatZu = new Map();
export const monatUm = ym => monatZu.set(ym, !monatOffen(ym, heute(), monatZu));
/* Ansicht: „Alle Details zeigen“ (Stundenthema und Ziel unter jeder Stunde) */
export const sicht = {details: false};
const hatch = ([a, b], [da, db] = [aufhellen(a), aufhellen(b)]) => `repeating-linear-gradient(45deg, light-dark(${a}, ${da}) 0 3px, light-dark(${b}, ${db}) 3px 7px)`;
const PUFFER = hatch(FEST.puffer.muster, FEST.puffer.dunkel);
const tagCss = t => `background:light-dark(${t.bg},${t.bgD});color:light-dark(${t.text},${t.textD})`;
const festFarbe = c => farbeCss(c.hell);
const LEER = `background:transparent;color:${farbeCss(FEST.puffer.text)};border:1px dashed ${farbeCss(FEST.puffer.rahmen)}`;
/* Füllung eines Balkensegments: Unterricht und Übung in der Themenfarbe (Übung ohne Thema neutral), Puffer schraffiert */
function segStil(art, nr) {
  switch (art) {
    case 'stoff': return `background:${nr == null ? SEG_LEER : themenFarbe(nr).voll}`;
    case 'uebung': return `background:${nr == null ? SEG_LEER : themenFarbe(nr).voll}`;
    case 'ka': return `background:${festFarbe(FEST.ka)}`;
    case 'sa': return `background:${festFarbe(FEST.sa)}`;
    case 'puffer': return `background:${PUFFER}`;
    case 'ausfall': return `background:${farbeCss(FEST.ausfall.hell)}`;
    default: return '';
  }
}
/* Typ-Tag einer Stunde für die Vorschau beim Verschieben */
export const tagFuer = (k, p, it, tid) => typTag(it, tid ?? (it.typ === 'stoff' ? it.themaId : undefined));
/* Etikett einer Stunde: Bezeichnung und Stil. Unterricht und Übung tragen die Farbe ihres Lernbereichs (tid) und die Art als Text,
   Schulaufgabe, Kurzarbeit und Puffer haben feste Farben. */
function typTag(it, tid, arten = artenAktuell(), erste = false) {
  if (it.ist === 'weg') return ['fällt aus', LEER];
  if (it.typ === 'stoff' || (it.typ === 'uebung' && tid)) { const f = themenFarbe(nrVon(tid ?? it.themaId) ?? 0); return [artFuer(it, arten, erste).n, `background:${f.tag.bg};color:${f.tag.text}`]; }
  if (it.typ === 'sa') return ['Schulaufgabe', tagCss(FEST.sa.tag)];
  if (it.typ === 'ka') return ['Kurzarbeit', tagCss(FEST.ka.tag)];
  if (it.typ === 'uebung') return [artFuer(it, arten).n, tagCss(FEST.ueb.tag)];
  if (it.typ === 'puffer') return [TYPEN.puffer.n, LEER];
  return [TYPEN[it.typ]?.n || it.typ, LEER];
}

/* Themenauswahl: Tabelle für Dialog oder Erstansicht */
export function cfgInner(k) {
  const cfg = cfgFuer(k), th = themenFuer(k), sj = sjInfo(k.sj);
  const verf = sumL(stunden(k, sj, tage(sj)).filter(s => !s.grund)), lp = cfg.themen.filter(x => x.on).reduce((a, x) => a + (Number(x.std) || 0), 0);
  if (!th.length) return `<p class="hint">Für ${esc(fachName(k.fach))}, Jahrgangsstufe ${esc(k.jgst)} gibt es noch keine Lehrplanthemen. Am einfachsten fügst du den Lehrplantext von lehrplanplus.bayern.de ein (Lernbereiche mit Stunden, Kompetenzen und Inhalten, gespeichert für alle künftigen Klassen dieses Fachs). Alternativ trägst du Themen selbst ein oder lädst sie aus einer Datei.</p><div class="acts"><button type="button" class="btn sm pri" data-act="lpKlasse">Lehrplan einfügen</button><button type="button" class="btn sm" data-act="lpPrompt" title="Fertige Anweisung für eine KI, die den Lehrplan recherchiert">KI-Prompt kopieren</button><button type="button" class="btn sm" data-act="thNeu">Themen selbst eintragen</button><button type="button" class="btn sm" data-act="thOpen">Aus Datei laden</button></div>`;
  return `<div class="scroll"><table class="t cfg"><thead><tr><th></th><th>Thema</th><th class="n">Stunden</th><th></th></tr></thead><tbody>${cfg.themen.map((x, i) => { const t = thema(x.id); if (!t) return ''; return `<tr><td><input type="checkbox" data-cfg="on" data-i="${i}" ${x.on ? 'checked' : ''} aria-label="${esc(t.titel)} einplanen"></td><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${farbe(k, x.id)};margin-right:6px"></span><strong>${esc(t.titel)}</strong><div class="hint">${esc(t.lernbereich)}</div></td><td class="n"><input type="number" min="1" data-cfg="std" data-i="${i}" value="${esc(x.std)}" aria-label="Stunden für ${esc(t.titel)}"></td><td class="nw"><select data-thfarbe="${esc(t.id)}" aria-label="Farbe für ${esc(t.titel)}" title="Farbe in der Planung">${PALETTE_NAMEN.map((n, j) => `<option value="${j}"${t.farbe === j ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td class="n nw">${t.eigen ? `<button type="button" class="btn sm" data-act="thEdit" data-v="${esc(t.id)}" aria-label="${esc(t.titel)} bearbeiten">✎</button> ` : ''}<button type="button" class="btn sm" data-act="cfgUp" data-i="${i}" aria-label="nach oben" ${i ? '' : 'disabled'}>↑</button> <button type="button" class="btn sm" data-act="cfgDown" data-i="${i}" aria-label="nach unten" ${i < cfg.themen.length - 1 ? '' : 'disabled'}>↓</button></td></tr>`; }).join('')}</tbody></table></div>
    <div class="acts" style="margin:8px 0"><button type="button" class="btn sm" data-act="thNeu">Eigene Themen hinzufügen</button></div>
    <label class="sw"><input type="checkbox" data-cfg="uebung" ${cfg.uebung ? 'checked' : ''}> Nach jedem Thema eine Übungs- und Sicherungseinheit</label>
    <p class="hint" style="margin:0">Vorschlag aus den Stundenangaben des Lehrplans: ${lp} von ${verf} verfügbaren Stunden. Der Rest wird zu Übung, Puffer und Leistungsnachweisen.${allg().doppel !== false && hatDoppel(k) ? ' Doppelstunden werden als eine Einheit geplant.' : ''}</p>`;
}
/* Leistungsnachweise der Klasse planen: wie viele, welche, optional wann */
export function lnInner(k) {
  const c = cfgFuer(k), r = regelFuer(k), sj = sjInfo(k.sj), anz = t => c.ln.filter(x => x.typ === t).length;
  const grenzen = {1: [sj.start, sj.hj], 2: [add(sj.hj, 1), sj.ende]};
  const spalte = hj => { const its = c.ln.map((x, i) => [x, i]).filter(([x]) => x.hj === hj).sort((a, b) => ({sa: 0, ka: 1, ex: 2}[a[0].typ] - {sa: 0, ka: 1, ex: 2}[b[0].typ]) || String(a[0].wunsch).localeCompare(b[0].wunsch));
    return `<div class="lnhj"><div class="lnh"><b>${hj}. Halbjahr</b><span class="hint">${esc(kurzD(grenzen[hj][0]))} – ${esc(kurzD(grenzen[hj][1]))}</span></div>
      ${its.map(([x, i]) => `<div class="lnit"><i class="cd ${x.typ}"></i><select data-ln="typ" data-i="${i}" aria-label="Art">${opts(Object.entries(LNT), x.typ)}</select><input type="date" data-ln="wunsch" data-i="${i}" value="${esc(x.wunsch || '')}" min="${grenzen[hj][0]}" max="${grenzen[hj][1]}" aria-label="Wunschtermin, leer = automatisch" title="Wunschtermin, leer = automatisch"><button type="button" class="x" data-act="lnDel" data-i="${i}" aria-label="entfernen">×</button></div>`).join('') || '<p class="hint" style="margin:2px 0">Keine Leistungsnachweise.</p>'}
      <div class="lnadd">${Object.entries(LNT).map(([t, n]) => `<button type="button" class="btn sm dash" data-act="lnAdd" data-v="${t}" data-hj="${hj}">+ ${n}</button>`).join('')}</div></div>`; };
  const pl = (n, e, m) => n + ' ' + (n === 1 ? e : m);
  return `<div class="lnsum"><span class="tag red">${pl(anz('sa'), 'Schulaufgabe', 'Schulaufgaben')}</span><span class="tag amber">${pl(anz('ka'), 'Kurzarbeit', 'Kurzarbeiten')}</span><span class="tag amber">${pl(anz('ex'), 'Stegreifaufgabe', 'Stegreifaufgaben')}</span></div>
    ${anz('sa') < (Number(r.sa) || 0) ? `<div class="warn">Deine Regel für ${esc(fachName(k.fach))} sieht ${r.sa} Schulaufgaben im Jahr vor (§ 22 GSO).</div>` : ''}
    <div class="lnwrap">${hjsVon(k).map(spalte).join('')}</div>
    <div class="acts" style="margin-top:10px"><button type="button" class="btn sm" data-act="lnReset">Vorgabe aus der Regel übernehmen</button><span class="hint">Ohne Datum verteilt der Planer automatisch und beachtet Schonfristen, Sperrtermine und den Mindestabstand von ${esc(r.abstand || 0)} Wochen. Mit Datum nimmt er die nächste Stunde ab diesem Tag.</span></div>`;
}
export function cfgOpen(k) {
  const d = $('dlg'); d.className = 'wide';
  d.innerHTML = `<form method="dialog"><div class="dlgh"><span class="eyebrow">Planung anpassen</span><h3>${esc(kLabel(k))}</h3></div>
    <section class="dsec"><h4><span class="mini-num">2</span>Lehrplanthemen</h4><div id="cfgBox">${cfgInner(k)}</div></section>
    <section class="dsec"><h4><span class="mini-num">3</span>Leistungsnachweise</h4><div id="lnBox">${lnInner(k)}</div></section>
    <div class="acts dfoot"><button type="button" class="btn pri" data-act="sqGen">Sequenz neu erzeugen</button>${seqQuellen(k).length ? '<button type="button" class="btn" data-act="seqVon">Von anderer Klasse übernehmen</button>' : ''}<button class="btn" value="x">Schließen</button>${app.ki ? `<label class="sw" style="min-height:0"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> mit KI-Stundenthemen</label>` : ''}<span class="hint">Überschreibt Änderungen an der Sequenz, „Rückgängig“ holt sie zurück.</span></div></form>`;
  if (!d.open) d.showModal();
}
let kiText = '';
export const offen = new Set();
/* Fortschrittsanzeige der KI: Text, Balken (fertige Schritte plus der laufende), Laufzeit und Restzeit-Schätzung */
let kiFort = null, kiStart = 0, kiTimer = 0;
const zeitT = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' min'; };
export function kiHtml() {
  if (!kiText) return '';
  const f = kiFort, ms = Date.now() - kiStart;
  if (!f || !f.gesamt) return `<span class="kit">${esc(kiText)}</span><span class="kib ind" role="progressbar" aria-label="KI arbeitet"><i></i></span><span class="kis">${zeitT(ms)}</span>`;
  const p = Math.min(100, f.fertig / f.gesamt * 100), rest = f.fertig >= 1 ? ms / f.fertig * (f.gesamt - f.fertig) : 0;
  return `<span class="kit">${esc(kiText)}</span><span class="kib" role="progressbar" aria-valuemin="0" aria-valuemax="${f.gesamt}" aria-valuenow="${f.fertig}" aria-label="KI-Fortschritt"><i style="width:${p}%"></i><b style="left:${p}%;width:${100 / f.gesamt}%"></b></span><span class="kis">Schritt ${Math.min(f.fertig + 1, f.gesamt)} von ${f.gesamt} · ${zeitT(ms)}${rest ? ' · noch ca. ' + (rest < 60000 ? 'unter 1 Min.' : Math.round(rest / 60000) + ' Min.') : ''}</span>`;
}
export const busy = (t, fort = null) => {
  if (t && !kiText) { kiStart = Date.now(); clearInterval(kiTimer); kiTimer = setInterval(() => { if ($('kiBusy')) $('kiBusy').innerHTML = kiHtml(); }, 1000); }
  if (!t) { clearInterval(kiTimer); kiTimer = 0; }
  kiText = t; kiFort = t ? (fort || kiFort) : null;
  if ($('kiBusy')) $('kiBusy').innerHTML = kiHtml(); if ($('kiStop')) $('kiStop').hidden = !app.ctl;
};
export const EXPORTE = [['pdf', 'PDF', 'Stundenliste zum Drucken'], ['xlsx', 'Excel', 'Tabelle dieser Klasse'], ['doc', 'Word', 'Stundenliste als Dokument'], ['csv', 'CSV', 'für andere Programme'], ['ics', 'Mac-Kalender', 'jede Stunde als Termin (.ics)'], ['svp', 'Stoffverteilungsplan', 'für die Fachbetreuung (PDF)'], ['json', 'Sicherungsdatei', 'kompletter Plan als JSON'], ['txt', 'Als Text kopieren', 'Stundenliste in die Zwischenablage']];

/* KI-Prompt für die konkrete Sequenz dieser Klasse: sammelt Rahmen, gewählte Lehrplanthemen, Lehrpläne früherer Jahrgangsstufen, Leistungsnachweise und die bisherige Sequenz */
export function sequenzPromptText(k) {
  const sj = sjInfo(k.sj), T = tage(sj), cfg = cfgFuer(k), p = plan(k.id);
  const einheiten = stunden(k, sj, T).filter(s => !s.grund).map(s => ({datum: kurzD(s.d) + ' ' + stdLabel(s), len: s.len || 1}));
  const themen = cfg.themen.filter(x => x.on && thema(x.id)).map(x => {
    const t = thema(x.id);
    return {lernbereich: t.lernbereich, titel: t.titel, std: x.std, inhalte: t.inhalte};
  });
  const vj = {};
  for (const t of S.themen) if (t.fach === k.fach && Number(t.jgst) < Number(k.jgst) && t.kurs !== 'Testdaten') (vj[t.jgst] ||= []).push(t);
  const vorjahre = Object.keys(vj).sort((a, b) => a - b).map(j => ({jgst: j, themen: vj[j].sort((a, b) => lbNr(a) - lbNr(b))}));
  const ln = cfg.ln.map(x => ({name: LNT[x.typ] || x.typ, hj: x.hj, wunsch: x.wunsch ? kurzD(x.wunsch) : ''}));
  const sequenz = p ? zuordnen(k, p).rows.filter(r => r.it).map(r => ({datum: kurzD(r.d), titel: r.it.titel, art: artFuer(r.it, artenAktuell()).n})) : null;
  return sequenzPrompt({
    fach: fachName(k.fach), jgst: k.jgst, kurs: k.kurs ? kursName(k.kurs) : '', klasse: k.name, schuljahr: sjLabel(k.sj),
    stundenplan: (k.slots || []).slice().sort((a, b) => a.tag - b.tag || a.std - b.std).map(s => `${['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][s.tag] || s.tag} ${s.std}. Std.`).join(', '),
    doppel: allg().doppel !== false, einheiten, themen, vorjahre, ln, sequenz, operatoren: opEintrag(k.fach) ? {name: opEintrag(k.fach).name} : null
  });
}

/* Stunde in der Bearbeitung (Typ und Lernbereich über den Stundentyp): nur die ID, die Oberfläche bleibt in der Liste */
export const bearb = {id: null};
/* Lernbereich-Anzeige in der Zeile: nur Anzeige, kein Klickziel, kein Stift */
export function lbChip(k, it) {
  const t = thema(it.themaId);
  return lernbereichAnzeige({thema: t, farbe: t ? farbe(k, it.themaId) : '', kurz: t ? anzeigeKurz(t) : ''});
}
export function renderSequenz() {
  popZu();
  const k = pk();
  $('sqHead').hidden = !k;
  $('sqKlassen').innerHTML = klassenfilter({klassen: klassenSj(ui.sj).map(x => ({id: x.id, text: kLabel(x), markierung: `<i class="cdot${plan(x.id) ? ' ok' : ''}" title="${plan(x.id) ? 'Sequenz vorhanden' : 'noch keine Sequenz'}"></i>`})), aktiv: k?.id, extra: '<button type="button" class="chip add" data-act="klNeu">+ Klasse</button>'});
  if (!k) { $('sqBody').innerHTML = `${istLeer(S) ? '<div class="wk-hinweis"><span>Noch nichts eingerichtet. Das Willkommensfenster erscheint nicht mehr von selbst.</span><button class="btn sm pri" data-act="willkommen">Jetzt einrichten</button></div>' : ''}<div class="hero"><div><span class="eyebrow">Schuljahr ${sjLabel(ui.sj)}</span><h2>Deine Jahresplanung in vier Schritten</h2><p>Ferien und Feiertage sind schon da, für jedes Fach. Du legst die Klasse an und trägst deine Themen ein, der Planer macht daraus eine Sequenz bis zum letzten Schultag.</p><button class="btn pri lg" data-act="klNeu">Erste Klasse anlegen und planen</button></div>
    <ol class="howto"><li><div><b>Klasse anlegen</b>Fach, Jahrgangsstufe und Stundenplan</div></li><li><div><b>Themen wählen</b>Lehrplan einfügen, selbst eintragen oder von einer anderen Klasse übernehmen</div></li><li><div><b>Leistungsnachweise festlegen</b>wie viele Schulaufgaben, Kurzarbeiten und Stegreifaufgaben</div></li><li><div><b>Anlegen und planen</b>die Sequenz entsteht, danach verschieben, KI-Lernziele, Export</div></li></ol></div>`; return; }
  ui.klasse = k.id;
  const p = plan(k.id), cfg = cfgFuer(k), sj = sjInfo(k.sj), dop = allg().doppel !== false;
  $('sqTitel').textContent = `${k.name} · ${fachName(k.fach)}`;
  $('sqEyebrow').textContent = p ? 'Sequenz · erzeugt am ' + langD(p.erzeugt) : 'Neue Sequenz';
  $('sqSub').textContent = `Jgst. ${k.jgst}${k.kurs ? ', ' + kursName(k.kurs) : ''} · ${(k.slots || []).length} Wochenstunden${k.wechsel ? `, ab 2. Halbjahr ${(k.slots2 || []).length}` : ''}${dop && hatDoppel(k) ? ' (Doppelstunden als Einheit)' : ''} · Schuljahr ${sjLabel(k.sj)}`;
  const hd = heute();
  const Z = p ? zuordnen(k, p) : null, rows = Z ? Z.rows : [];
  const L = stundenPlan(k, sj, tage(sj), p).filter(s => !s.grund), verf = sumL(L);
  const lp = cfg.themen.filter(x => x.on).reduce((a, x) => a + (Number(x.std) || 0), 0);
  /* Kennzahlen: drei Karten, gleiche Breite */
  if (p) { const z = kennzahlen(rows); fuelleKennzahlen($('sqStats'), [{wert: z.unterricht, label: 'Stunden Unterricht'}, {wert: z.puffer, label: 'Puffer'}, {wert: z.leistungsnachweise, label: 'Leistungsnachweise'}]); }
  else fuelleKennzahlen($('sqStats'), [{wert: verf, label: 'Stunden verfügbar'}, {wert: lp, label: 'Stunden laut Lehrplan'}, {wert: cfg.ln.length, label: 'Leistungsnachweise'}]);
  if (!p) {
    const aus = sumL(stunden(k, sj, tage(sj)).filter(s => s.grund)), lnN = cfg.ln.length, thN = cfg.themen.filter(x => x.on && thema(x.id)).length;
    $('sqBody').innerHTML = `<ol class="steps">
      <li class="step ${(k.slots || []).length ? 'done' : ''}"><div class="num">1</div><div><h3>Rahmen prüfen</h3><p class="lead">So viel Unterricht hat die ${esc(k.name)} in diesem Schuljahr, nach Ferien, Feiertagen und eingetragenen Terminen.</p>
        <div class="facts"><span><b>${verf}</b>Stunden</span>${L.length !== verf ? `<span><b>${L.length}</b>Einheiten (Doppelstunden)</span>` : ''}<span><b>${aus}</b>fallen aus</span><span><b>${(k.slots || []).length}</b>pro Woche</span></div>
        <div class="acts"><button class="btn sm" data-act="klEdit" data-v="${esc(k.id)}">Stundenplan ändern</button><a class="btn sm" href="#kalender">Termine im Kalender eintragen</a></div></div></li>
      <li class="step ${thN ? 'done' : ''}"><div class="num">2</div><div><h3>Lehrplanthemen wählen</h3><p class="lead">Welche Themen, wie viele Stunden und in welcher Reihenfolge. Die Stunden sind aus dem LehrplanPLUS vorgeschlagen.</p><div id="cfgBox">${cfgInner(k)}</div></div></li>
      <li class="step done"><div class="num">3</div><div><h3>Leistungsnachweise festlegen</h3><p class="lead">Wie viele und welche, und wenn du willst, wann. Vorgeschlagen nach deiner Regel für ${esc(fachName(k.fach))}.</p><div id="lnBox">${lnInner(k)}</div></div></li>
      <li class="step go"><div class="num">4</div><div><h3>Stunden nach Lehrplan aufbauen</h3><p class="lead">Der Planer verteilt ${thN} Themen auf ${L.length} Termine, mit Übung und Puffern vor den Ferien. Danach fragt er, wo die ${lnN} Leistungsnachweise hinsollen.</p>
        ${app.ki ? `<label class="sw" style="margin-bottom:10px"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> Stundenthemen und Lernziele gleich mit KI formulieren <span class="hint">(dauert etwa eine halbe Minute je Thema)</span></label>` : ''}
        <div class="acts"><button class="btn pri lg" data-act="sqGen">Stunden nach Lehrplan aufbauen</button><button class="btn" data-act="seqKi" title="Popup mit dem Prompt für eine KI und dem Feld für deren Antwort">Mit KI erstellen</button>${seqQuellen(k).length ? `<button class="btn" data-act="seqVon" title="Fertige Sequenz einer Parallelklasse oder aus dem letzten Schuljahr kopieren und auf diesen Stundenplan umlegen">Oder von anderer Klasse übernehmen</button>` : ''}${an('parallel') && parallelZu(k).some(q => plan(q.id)) ? '<button class="btn" data-act="koppeln" title="Die Planung der Parallelklasse gilt dann auch hier, mit eigenem Kalender">Mit Parallelklasse koppeln</button>' : ''}</div></div></li></ol>`;
    return;
  }
  /* Farben, Filter, nächste Stunde */
  const tn = id => themenFarbe(nrVon(id) ?? 0);
  const fTh = ui.fTh && cfg.themen.some(x => x.id === ui.fTh && x.on) ? ui.fTh : '';
  const nxt = naechsteStunde(rows, hd), nxtKey = nxt ? key(nxt) : '';
  const grundTage = new Set(Z.aus.map(s => s.d));
  /* Jahresverlauf: ein Segment je Einheit, Breite = Stundenzahl */
  /* Jahresverlauf: Breite = Stundenzahl. Übung trägt die Farbe des Themenblocks davor und ein Ü; sie bleibt je Einheit.
     Unterricht, Puffer, fällt aus und frei laufen je Tag zusammen (Doppelstunde = ein Teil). Jeder neue Tag und jede andere Farbe bekommt 2 px Abstand. */
  const tids = themaFuerSegmente(rows);
  const einheiten = rows.map((x, i) => {
    const art = segmentArt(x.it), tid = tids[i];
    return {x, art, tid, nr: tid ? (nrVon(tid) ?? 0) : null, hj: i > 0 && rows[i - 1].hj !== x.hj};
  });
  const laeufe = [];
  for (const e of einheiten) {
    const schl = e.art === 'uebung' ? null : e.art + '|' + (e.art === 'stoff' ? e.tid : ''), letzter = laeufe[laeufe.length - 1];
    if (schl && letzter && letzter.schl === schl && !e.hj && letzter.ende === e.x.d) { letzter.len += e.x.len || 1; letzter.n++; }
    else laeufe.push({...e, schl, len: e.x.len || 1, start: e.x.d, ende: e.x.d, n: 1});
  }
  const farbSchl = l => (l.art === 'stoff' || l.art === 'uebung') ? 'c' + (l.nr ?? 'n') : l.art;
  const band = laeufe.map((l, i) => {
    const klick = l.art === 'stoff' ? ` data-act="fTh" data-v="${esc(l.tid)}"` : '', name = l.x.it ? l.x.it.titel : 'nicht verplant';
    const sep = i > 0 && (farbSchl(laeufe[i - 1]) !== farbSchl(l) || laeufe[i - 1].ende !== l.start);
    const titel = l.n === 1 ? kurzD(l.start) + ' ' + stdLabel(l.x) + ': ' + name : name + ': ' + kurzD(l.start) + ' bis ' + kurzD(l.ende) + ' (' + l.n + ' Einheiten)';
    const titelOhne = l.nr == null && (l.art === 'stoff' || l.art === 'uebung') ? 'Kein Lernbereich · ' + titel : titel;
    return `<i class="${l.art}${l.art === 'uebung' ? ' ue' : ''}${l.hj ? ' hjg' : ''}${sep ? ' sep' : ''}${fTh && l.tid !== fTh ? ' dim' : ''}"${klick} style="flex-grow:${l.len};${segStil(l.art, l.nr)}" title="${esc(titelOhne)}"></i>`; }).join('');
  const stoffR = rows.filter(y => y.it?.typ === 'stoff' || y.it?.typ === 'uebung'), gehG = sumL(stoffR.filter(y => y.it.gehalten && y.it.ist !== 'weg')), plG = sumL(stoffR);
  const themen = cfg.themen.filter(x => x.on && thema(x.id));
  const legend = `<div class="pl-leg">${themen.map(x => { const ist = sumL(rows.filter(y => y.it?.typ === 'stoff' && y.it.themaId === x.id)), soll = Number(x.std) || 0, aktiv = fTh === x.id;
      return `<button type="button" class="pl-lg" data-act="fTh" data-v="${esc(x.id)}" aria-pressed="${aktiv}" title="${aktiv ? 'Tippen hebt den Filter auf.' : 'Tippen zeigt nur dieses Thema.'}"><i style="background:${tn(x.id).voll}"></i><span>${esc(thema(x.id).titel)}</span><b class="${ist < soll ? 'lo' : ''}">${ist} / ${soll} Std.</b></button>`; }).join('')}
    <span class="pl-ls"><i style="background:${festFarbe(FEST.ka)}"></i>Kurzarbeit / Stegreif</span><span class="pl-ls"><i style="background:${festFarbe(FEST.sa)}"></i>Schulaufgabe</span><span class="pl-ls"><i class="pl-zk">Ü</i>Übung / Wiederholung</span><span class="pl-ls"><i style="background:${PUFFER}"></i>Puffer</span></div>`;
  const warn = [...(p.warn || []), ...Object.entries(p.kiHinweis || {}).filter(([id, h]) => h && thema(id) && cfg.themen.some(x => x.id === id && x.on)).map(([id, h]) => `${thema(id).titel}: ${h}`), ...(Z.rest.length ? [`${Z.rest.length} geplante Einheiten passen nicht mehr ins Schuljahr: ${Z.rest.slice(0, 4).map(x => x.titel).join('; ')}${Z.rest.length > 4 ? ' …' : ''}`] : []), ...(Z.konflikt.size ? ['Ein Leistungsnachweis musste wegen eines neuen Termins verschoben werden. Bitte Datum prüfen.'] : [])];
  const verlauf = `<section class="panel pl-verlauf"><div class="pl-kopf"><h3>Jahresverlauf</h3><span class="hint">Thema antippen, um nur seine Stunden zu zeigen</span></div>
    <div class="band" role="img" aria-label="Verlauf der Sequenz über das Schuljahr">${band}</div>${legend}
    ${gehG ? `<p class="covsum">Bisher gehalten: <b>${gehG} von ${plG} Unterrichtsstunden</b> (${Math.round(gehG / Math.max(1, plG) * 100)} %).</p>` : ''}
    ${warn.map(w => `<div class="warn">${esc(w)}</div>`).join('')}</section>`;
  /* Stundenliste: Monate (automatisch eingeklappt), Ferien, Feiertage, Leistungsnachweise */
  const arten = artenAktuell(), erste = ersteStunden(rows);
  const a = allg(), alle = [...rows.map((x, i) => ({...x, i})), ...Z.aus].filter(x => !fTh || x.it?.themaId === fTh).sort((x, y) => key(x).localeCompare(key(y)));
  let mon = '', prev = null, auf = true, h = '';
  for (const x of alle) {
    const m = x.d.slice(0, 7);
    if (m !== mon) { mon = m; auf = monatOffen(m, hd, monatZu); h += `<tr class="mh"><td colspan="5"><button type="button" class="mhb" data-act="mon" data-v="${m}" aria-expanded="${auf}"><span>${MONLANG[P(x.d).getMonth()]} ${P(x.d).getFullYear()}</span><span class="pf" aria-hidden="true">${auf ? '▾' : '▸'}</span></button></td></tr>`; }
    const hid = auf ? '' : ' hidden';
    if (prev) for (const f of sj.ferien) if (f.von > prev && f.von <= x.d) h += `<tr class="fr ferien"${hid}><td colspan="5">${esc(f.n)} · ${esc(kurzD(f.von))} – ${esc(kurzD(f.bis))}</td></tr>`;
    if (prev) for (const f of sj.ft || []) if (f.aktiv && f.d > prev && f.d <= x.d && !grundTage.has(f.d) && !(sj.ferien || []).some(g => f.d >= g.von && f.d <= g.bis)) h += `<tr class="fr feier"${hid}><td colspan="5" style="background:${hatch(FEST.feiertag.muster)};color:${FEST.feiertag.text}">${esc(f.n)} · ${esc(kurzD(f.d))}</td></tr>`;
    if (prev && prev <= sj.hj && x.d > sj.hj) h += `<tr class="fr"${hid}><td colspan="5">Ende des 1. Halbjahres · ${esc(langD(sj.hj))}</td></tr>`;
    prev = x.d;
    const past = x.d < hd, dz = g => `<td class="pl-g">${g}</td><td class="pl-d" data-l="Datum">${datumZelle(x.d)}<span class="pl-std">${esc(stdLabel(x))}</span></td>`;
    /* Griff nur für Stunden ab heute, vergangene Stunden haben die Abhaken-Checkbox */
    const g = !x.it || x.grund || past ? '' : verschiebbar(x, hd) ? `<button class="grip" data-grip="${esc(x.it.id)}" aria-label="Stunde verschieben: Enter, dann Pfeiltasten, Enter bestätigt" title="Ziehen zum Verschieben, oder Enter und Pfeiltasten">⠿</button>` : '';
    if (x.grund) { h += `<tr class="pl-r aus"${hid}>${dz('')}<td data-l="Art"><span class="tag leer">fällt aus</span></td><td class="pl-th" data-l="Inhalt"><span class="it">${esc(x.grund)}</span></td><td class="pl-c"></td></tr>`; continue; }
    const it = x.it;
    if (!it) { h += `<tr class="pl-r"${hid} data-k="${key(x)}">${dz(g)}<td data-l="Art"><span class="tag leer">frei</span></td><td class="pl-th hint" data-l="Inhalt">Noch nicht verplant</td><td class="pl-c"></td></tr>`; continue; }
    if (it.ist === 'weg') { h += `<tr class="pl-r aus weg"${hid} data-k="${key(x)}">${dz(g)}<td data-l="Art"><span class="tag leer">fällt aus</span></td><td class="pl-th" data-l="Inhalt"><span class="it">${esc(it.titel)}</span><div class="sm">Der geplante Stoff ist eine Einheit nach hinten gerückt.</div></td><td class="pl-c"></td></tr>`; continue; }
    const th = thema(it.themaId), pr = pruef(rows, x.i), [tagTxt, tagStil] = typTag(it, tids[x.i], arten, erste.has(it.id));
    const ank = (it.typ === 'sa' || it.typ === 'ka') ? `<div class="sm">Spätestens ankündigen: ${esc(kurzD(add(x.d, -(it.typ === 'ka' ? a.ankuendigungKa : a.ankuendigung))))}</div>` : '';
    const prH = pr && pr.length ? `<div class="pr"><b>${it.ex ? 'Stegreifaufgabe möglich, prüft' : 'Prüfungsstoff'}:</b> ${pr.map(g => `<b>${esc(g.titel)}</b>${g.inhalte.length ? ' – ' + esc(g.inhalte.map(c => c.split(':')[0]).join('; ')) : ''}`).join(' · ')}</div>` : '';
    const istH = it.ist === 'teil' ? '<div class="pl-mt"><span class="tag amber">teilweise</span></div>' : '';
    const vorbei = x.d <= hd && !x.grund;
    const istA = vorbei && it.typ !== 'sa' && it.typ !== 'ka' ? (it.gehalten ? `<button class="btn sm" data-act="ist" data-a="reset" data-v="${esc(k.id + '|' + key(x))}">Abhaken zurücknehmen</button>` : `<button class="btn sm" data-act="ist" data-a="teil" data-v="${esc(k.id + '|' + key(x))}" title="Rest wird in der nächsten Stunde nachgeholt">Nur teilweise geschafft</button><button class="btn sm" data-act="ist" data-a="weg" data-v="${esc(k.id + '|' + key(x))}" title="Der geplante Stoff rückt eine Stunde nach hinten">Ist ausgefallen</button>`)
      : !vorbei && it.typ !== 'sa' && it.typ !== 'ka' && !it.fix ? `<button class="btn sm" data-act="ist" data-a="weg" data-v="${esc(k.id + '|' + key(x))}" title="Der geplante Stoff rückt eine Stunde nach hinten">Fällt aus</button>` : '';
    const vtB = an('vertretung') && it.typ !== 'sa' && it.typ !== 'ka' && it.typ !== 'puffer' ? `<button class="btn sm" data-act="vtStunde" data-v="${esc(k.id + '|' + key(x))}">Vertretungsblatt</button>` : '';
    const lk = it.typ === 'sa' || it.typ === 'ka', cls = ['pl-r', lk ? 'lk' : '', it.verteilt === false ? 'offen-v' : '', it.fix ? 'fix' : '', it.gehalten ? 'done' : '', past ? 'past' : '', key(x) === nxtKey ? 'pl-next' : '', offen.has(it.id) ? 'open' : ''].filter(Boolean).join(' ');
    const bearbeitet = bearb.id === it.id, artKnopf = typTagHtml({txt: tagTxt, stil: tagStil, id: it.id, aktiv: bearbeitet});
    const ta = typAuswahl(it, arten, erste.has(it.id), tagTxt), lo = lernbereichAuswahl(themenFuer(k));
    const typSel = `<select data-bf="typ" data-v="${esc(it.id)}" aria-label="Stundentyp"${ta.editierbar ? '' : ' disabled'} style="width:${TYP_BREITE}px">${ta.optionen.map(o => `<option value="${esc(o.id)}"${o.id === ta.wert ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`;
    const lbSel = `<select data-bf="thema" data-v="${esc(it.id)}" aria-label="Lernbereich">${lo.map(o => `<option value="${esc(o.id ?? '')}"${(o.id ?? '') === (it.themaId ?? '') ? ' selected' : ''}${o.id ? ` style="color:${esc(farbe(k, o.id))}"` : ''}>${o.id ? '● ' : ''}${esc(o.label)}</option>`).join('')}</select>`;
    const editor = `<div class="pl-bearb" role="group" aria-label="Stundentyp und Lernbereich bearbeiten">${typSel}${lbSel}<button type="button" class="btn sm arten-knopf" data-sw="artenDlg" title="Arten anpassen" aria-label="Arten anpassen">⚙</button></div>`;
    const vtPille = it.verteilt === false ? `<button type="button" class="vt vt-n" data-sw="verteilen" data-v="${esc(it.themaId)}" title="Inhalte dieses Lernbereichs auf die Stunden verteilen">noch nicht verteilt</button>` : '';
    const lnWeg = (it.typ === 'sa' || it.typ === 'ka') && it.fix && verschiebbar(x, hd) ? `<button type="button" class="pl-ed" data-sw="lnWeg" data-v="${esc(it.id)}" aria-haspopup="dialog" aria-expanded="false" title="${esc(tagTxt)} entfernen" aria-label="${esc(tagTxt)} entfernen">${SVG_TONNE}</button>` : '';
    /* Doppelstunde teilen / geteilte Einzelstunden wieder zusammenlegen (nur ab heute, nicht für Leistungsnachweise und abgehakte Stunden) */
    const nach = rows[x.i + 1], geteiltPaar = !past && (p.geteilt || []).includes(key(x)) && nach && nach.d === x.d && nach.std === x.bis + 1 && !(nach.it && (nach.it.gehalten || nach.it.fix));
    const dpKnopf = !past && x.len === 2 && !it.fix && !it.gehalten ? `<button type="button" class="pl-ed" data-sw="teilen" data-v="${key(x)}" title="In zwei Einzelstunden teilen" aria-label="Doppelstunde in zwei Einzelstunden teilen">${SVG_TEILEN}</button>`
      : geteiltPaar ? `<button type="button" class="pl-ed" data-sw="zusammen" data-v="${key(x)}" title="Mit der folgenden Stunde zur Doppelstunde zusammenlegen" aria-label="Mit der folgenden Stunde zur Doppelstunde zusammenlegen">${SVG_ZUSAMMEN}</button>` : '';
    const mk = (it.ziele || []).length ? '<span class="mk" title="hat Lernziele">✓</span>' : '';
    h += `<tr class="${cls}"${hid} data-k="${key(x)}">${dz(g)}<td class="pl-t" data-l="Art"><div class="pl-art">${bearbeitet ? editor : artKnopf + lbChip(k, it)}</div>${istH}${Z.konflikt.has(it.id) ? '<div class="pl-mt"><span class="tag red">verschoben, prüfen</span></div>' : ''}</td>
      <td class="pl-th" data-l="Inhalt"><div class="pl-tr"><button class="tt" data-act="auf" data-v="${esc(it.id)}" aria-expanded="${offen.has(it.id)}"><span class="it">${it.titel ? esc(it.titel) : '<span class="hint">Stundenthema offen</span>'}</span>${mk}</button>${vtPille.replace('vt-n', 'vt-w')}</div><div class="pl-tm">${artKnopf}${vtPille}</div><div class="det">${(it.ziele || []).length ? `<ul class="lz">${it.ziele.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : (it.typ === 'stoff' || it.typ === 'uebung') && app.ki ? '<div class="leerz">Noch keine Lernziele.<button class="btn" data-act="kiTitel">Mit KI ergänzen</button></div>' : ''}${(it.inhalte || []).length ? `<div class="sm">${esc(it.inhalte.join(' · '))}</div>` : ''}${verlaufHtml(it)}${it.notiz ? `<div class="sm" style="color:var(--ink)">${esc(it.notiz)}</div>` : ''}${it.istNotiz ? `<div class="sm" style="color:var(--ink)"><b>Gemacht:</b> ${esc(it.istNotiz)}</div>` : ''}${it.ha ? `<div class="sm" style="color:var(--ink)"><b>Hausaufgabe:</b> ${esc(it.ha)}</div>` : ''}${matChips(it)}${vjHtml(it)}${ergHtml(it)}${it.fb || it.fbNotiz ? `<div class="sm"><b>Rückmeldung:</b> ${esc([FB[it.fb], it.fbNotiz].filter(Boolean).join(' · '))}</div>` : ''}${ank}${prH}<div class="acts" style="margin-top:8px"><button class="btn sm" data-act="itEdit" data-v="${esc(it.id)}">Stunde bearbeiten</button>${lnArt(it) ? `<details class="menu"><summary class="btn sm">${it.typ === 'sa' || it.typ === 'ka' ? 'Leistungsnachweis' : 'Stegreifaufgabe'}</summary><div class="pop">${lnMenu(k, x, it, esc(k.id + '|' + key(x)))}</div></details>` : ''}<button class="btn sm" data-act="kbIt" data-v="${esc(k.id + '|' + key(x))}" title="Stundenthema in die Zwischenablage, z. B. fürs digitale Klassenbuch">Thema kopieren</button>${vtB}${istA}</div></div></td>
      <td class="pl-c"><div class="pl-ci">${lnWeg}${dpKnopf}<button type="button" class="pl-ed" data-sw="titel" data-v="${esc(it.id)}" title="Stundenthema ändern" aria-label="Stundenthema ändern">${SVG_STIFT}</button><button class="chev" data-act="auf" data-v="${esc(it.id)}" aria-expanded="${offen.has(it.id)}" aria-label="Details ein- und ausklappen"><span aria-hidden="true">⌄</span></button></div></td></tr>`;
    if (sicht.details) h += `<tr class="pl-dz"${hid}><td></td><td colspan="4"><b>Stundenthema:</b> ${esc(th?.titel || '–')} · <b>Ziel:</b> ${esc((it.ziele || []).join(' ') || 'noch nicht hinterlegt')}</td></tr>`;
  }
  if (ui.flash) { const fid = ui.flash, dir = ui.flashDir instanceof Map ? ui.flashDir : new Map(); setTimeout(() => {
      const trOf = id => document.querySelector(`.seq [data-act=auf][data-v="${CSS.escape(id)}"]`)?.closest('tr');
      const tr = trOf(fid); if (tr) { tr.classList.add('moved'); const r = tr.getBoundingClientRect(); if (r.top < 120 || r.bottom > innerHeight - 40) tr.scrollIntoView({block: 'center', behavior: 'smooth'}); const sp = tr.querySelector('.it'); if (sp && !tr.querySelector('.pvb')) { const b = document.createElement('span'); b.className = 'pvb ziel fade'; b.textContent = 'verschoben'; sp.after(b); } }
      for (const [id, d] of dir) { const t = trOf(id); if (!t) continue; t.classList.add('chg'); const sp = t.querySelector('.it'); if (sp && !t.querySelector('.pvb')) { const b = document.createElement('span'); b.className = 'pvb fade ' + d; b.textContent = d === 'frueh' ? '↑ früher' : '↓ später'; sp.after(b); } }
    }, 0); setTimeout(() => { if (ui.flash === fid) { ui.flash = ''; ui.flashDir = null; } }, 4500); }
  if (ui.fokus) setTimeout(() => { document.querySelector(`[data-grip="${CSS.escape(ui.fokus)}"]`)?.focus(); ui.fokus = ''; }, 0);
  const umstellen = hatDoppel(k) && !!p.einheiten !== dop;
  const kiMenu = app.ki ? `<details class="menu"><summary class="btn sm">Mit KI formulieren</summary><div class="pop"><button data-act="kiTitel">Nur leere Stunden<small>Stundenthema und Lernziele für Stunden, die noch keine Lernziele haben</small></button>${fTh ? `<button data-act="kiThema" data-v="${esc(fTh)}">Nur dieses Thema neu<small>${esc(kurzT(thema(fTh)?.titel || '', 60))}</small></button>` : ''}<button data-act="kiAlle">Alle Stunden neu<small>überschreibt vorhandene Stundenthemen und Lernziele</small></button></div></details>` : '';
  const expMenu = `<details class="menu"><summary class="btn sm">Exportieren</summary><div class="pop">${EXPORTE.map(([v, t, s]) => `<button data-act="ex" data-v="${v}">${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}<hr><button data-act="ex" data-v="xlsxAll">Excel: alle Klassen<small>eine Tabelle je Klasse</small></button><button data-act="ex" data-v="svpAll">Stoffverteilungspläne: alle Klassen<small>ein PDF, eine Seite je Klasse</small></button></div></details>`;
  $('sqBody').innerHTML = `<div class="panel dndbar"><button class="btn sm pri" data-act="cfgOpen" title="Lehrplanthemen, Stundenzahlen und Leistungsnachweise ändern und die Sequenz neu erzeugen">Themen und Prüfungen ändern</button>${kiMenu}${expMenu}${an('parallel') && p.sync && partner(p).length ? `<details class="menu"><summary class="btn sm" title="Diese Planung gilt auch für die Parallelklasse">⇄ gekoppelt mit ${esc(koppelText(p))}</summary><div class="pop"><button data-act="entkoppeln">Kopplung lösen<small>beide Planungen bleiben, ändern sich danach getrennt</small></button></div></details>` : an('parallel') && parallelZu(k).length ? `<button class="btn sm" data-act="koppeln" title="Zwei Klassen der gleichen Stufe teilen einen Plan, jede mit eigenem Kalender">Mit Parallelklasse koppeln</button>` : ''}<button class="btn sm" data-act="undo" ${hist.some(h => h.kid === k.id) ? '' : 'disabled'} title="Letzte Änderung an dieser Sequenz zurücknehmen">↶ Rückgängig</button><span class="busy" id="kiBusy">${kiHtml()}</span><button class="btn sm" data-act="kiStop" id="kiStop" ${app.ctl ? '' : 'hidden'}>KI anhalten</button></div>
    ${umstellen ? `<div class="warn">${dop ? 'Diese Sequenz wurde noch in Einzelstunden erzeugt. Neu erzeugen, damit Doppelstunden als eine Einheit geplant werden.' : 'Diese Sequenz wurde in Doppelstunden erzeugt, die Einstellung ist jetzt aus.'} <button class="btn sm" data-act="sqGen">Jetzt neu erzeugen</button></div>` : ''}
    ${standHtml(k, p, Z)}
    ${verlauf}
    ${abdHtml(k, p, Z)}${lnEntwHtml(k, p, Z)}
    <section class="panel pl-liste"><div class="pl-kopf"><h3>Stunden</h3> <button type="button" class="btn sm" data-act="seqKi" title="Popup mit dem Prompt für eine KI und dem Feld für deren Antwort">Mit KI erstellen</button>
      <span class="pl-info"><span class="pl-i" tabindex="0" role="img" aria-label="Erklärung zur Stundenliste">i</span><span class="pl-tip" role="tooltip"><b>Stunden verschieben:</b> Griff ⠿ ziehen, oder fokussieren, Enter drücken, mit den Pfeiltasten wählen und Enter bestätigen. Vergangene Stunden sind gesperrt.<br><b>Etikett</b> antippen ändert die Art der Stunde, der <b>Stift</b> das Stundenthema.<br><b>Leistungsnachweise:</b> „+ Leistungsnachweis“ fügt einen hinzu, Griff ⠿ verschiebt, die Tonne entfernt ihn.<br><b>fällt aus:</b> Die Stunde entfällt, zum Beispiel wegen eines Feiertags.<br><b>Alle Details zeigen:</b> Stundenthema und Ziel unter jeder Stunde.</span></span>
      ${fTh ? `<span class="tag" style="background:${tn(fTh).tag.bg};color:${tn(fTh).tag.text}">${esc(thema(fTh).titel)}</span><button class="btn sm" data-act="fTh" data-v="${esc(fTh)}">Alle Themen zeigen</button>${(thema(fTh).inhalte || []).length ? `<button type="button" class="btn sm" data-sw="verteilen" data-v="${esc(fTh)}">Stunden verteilen</button>` : ''}` : ''}
      <button type="button" class="btn sm pl-details" data-sw="lnPop" aria-haspopup="dialog" aria-expanded="false" title="Schulaufgabe oder Kurzarbeit zur Planung hinzufügen">+ Leistungsnachweis</button>
      <button class="btn sm" data-act="details" aria-pressed="${sicht.details}">${sicht.details ? 'Details ausblenden' : 'Alle Details zeigen'}</button></div>
      <div class="pl-tabwrap"><table class="t seq pl-tab"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"></colgroup><tbody>${h}</tbody></table></div></section>`;
}
/* ---------- Lehrplan-Abdeckung ---------- */
const normT = x => String(x || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
/* Lernbereiche, deren Unterrichtsstunden alle noch nicht verteilt sind: sie gehören nicht in den Lehrplan-Check, die Inhalte sind ja noch nirgends zugeordnet */
export const offeneThemen = p => offeneThemenKern(p.items).filter(thema);
export async function abdeckung(k, opt = {}) {
  const p = plan(k?.id); if (!p) return;
  const ki = app.ki && !opt.ohneKi, offen = offeneThemen(p);
  const Z = zuordnen(k, p), platziert = new Set(Z.rows.filter(r => r.it).map(r => r.it.id));
  const ids = [...new Set(p.items.filter(x => x.themaId && x.typ === 'stoff').map(x => x.themaId))].filter(thema).filter(tid => !offen.includes(tid));
  const res = {datum: heute(), ki: !!ki, themen: [], ohne: themenFuer(k).filter(t => !ids.includes(t.id) && !offen.includes(t.id)).map(t => t.id)};
  if (ki) { app.ctl = new AbortController(); }
  for (const [gi, tid] of ids.entries()) {
    const t = thema(tid), st = p.items.filter(x => x.themaId === tid && (x.typ === 'stoff' || x.typ === 'uebung') && platziert.has(x.id));
    const punkte = [...(t.inhalte || []).map(x => ({t: x, a: 'i'})), ...(ki ? (t.kompetenzen || []).map(x => ({t: x, a: 'k'})) : [])];
    let erg = null;
    if (ki && st.length && !app.ctl.signal.aborted) {
      busy(`Lehrplan-Check: ${t.titel} …`, {fertig: gi, gesamt: ids.length});
      const prompt = `Prüfe für eine Unterrichtssequenz (${fachName(k.fach)}, Jahrgangsstufe ${k.jgst}, bayerisches Gymnasium, LehrplanPLUS), ob jeder Lehrplanpunkt in mindestens einer geplanten Stunde behandelt wird.
Thema: ${t.titel}

Lehrplanpunkte:
${punkte.map((x, i) => `${i + 1}. [${x.a === 'i' ? 'Inhalt' : 'Kompetenz'}] ${x.t}`).join('\n')}

Geplante Stunden:
${st.map((x, i) => `${i + 1}. ${x.titel}${(x.inhalte || []).length ? ' | Inhalte: ' + x.inhalte.join('; ') : ''}${(x.ziele || []).length ? ' | Lernziele: ' + x.ziele.join(' ') : ''}`).join('\n')}

Ein Punkt gilt als abgedeckt, wenn er in einer Stunde erkennbar erarbeitet oder geübt wird. Sei streng, aber nicht pedantisch.
Antworte nur mit einem JSON-Array mit genau ${punkte.length} Einträgen in derselben Reihenfolge: [{"nr":1,"abgedeckt":true,"stunden":[2,3]}]`;
      try { const r = await app.ki.json(prompt, {signal: app.ctl.signal, modelTier: 'default'}); erg = Array.isArray(r) ? r : (r?.punkte || null); }
      catch (e) { if (e?.code === 'cancelled' || e?.name === 'AbortError') break; if (e?.code === 'rate_limited' || e?.code === 'not_granted') { toast('KI nicht verfügbar, der Lehrplan-Check nutzt den Textvergleich.'); } }
    }
    res.themen.push({id: tid, punkte: punkte.map((x, i) => {
      const e = erg?.find(y => Number(y.nr) === i + 1) || erg?.[i];
      if (e && typeof e.abgedeckt === 'boolean') return {...x, ok: e.abgedeckt, wo: (e.stunden || []).map(n => st[Number(n) - 1]?.titel).filter(Boolean).slice(0, 3)};
      if (x.a === 'k') return null;
      const kern = normT(String(x.t).split(':')[0]), hit = st.filter(y => normT([y.titel, ...(y.inhalte || [])].join(' ')).includes(kern));
      return {...x, ok: !!hit.length, wo: hit.map(y => y.titel).slice(0, 3)};
    }).filter(Boolean)});
  }
  if (ki) { app.ctl = null; busy(''); }
  const cur = plan(k.id); if (!cur) return;
  await put('plaene', {...cur, abdeckung: res});
  if (opt.leise || (!res.themen.length && offen.length)) return;
  const f = res.themen.reduce((a, t) => a + t.punkte.filter(x => !x.ok).length, 0);
  toast(f || res.ohne.length ? `Lehrplan-Check: ${f} ${f === 1 ? 'Punkt fehlt' : 'Punkte fehlen'}${res.ohne.length ? ', ' + res.ohne.length + ' Thema(s) nicht eingeplant' : ''}.` : 'Lehrplan-Check: alles abgedeckt.');
}
function abdHtml(k, p, Z) {
  const a = p.abdeckung, offen = offeneThemen(p);
  const offenH = offen.length ? `<div class="abdo"><span class="hint">Noch nicht verteilt, deshalb noch nicht geprüft:</span>${offen.map(id => `<button type="button" class="btn sm" data-sw="verteilen" data-v="${esc(id)}">${esc(lbTitel(thema(id)))} verteilen …</button>`).join('')}</div>` : '';
  if (!a) return `<div class="panel abd"><div class="abdh"><div><h3>Lehrplan-Abdeckung</h3><p class="hint" style="margin:2px 0 0">Prüft, ob jeder Inhalt${app.ki ? ' und jede Kompetenzerwartung' : ''} aus dem LehrplanPLUS in einer Stunde vorkommt.</p></div><button class="btn sm" data-act="abd">Jetzt prüfen</button></div>${offenH}</div>`;
  const alle = a.themen.filter(t => !offen.includes(t.id)).flatMap(t => t.punkte.map(x => ({...x, tid: t.id}))), ok = alle.filter(x => x.ok).length, fehlt = alle.filter(x => !x.ok);
  const rest = Z.rest.filter(x => x.typ === 'stoff').length, keinFehler = !fehlt.length && !a.ohne.length && !rest, gut = keinFehler && !offen.length;
  const pct = alle.length ? Math.round(ok / alle.length * 100) : 100, nichts = !alle.length && offen.length;
  const liste = a.themen.filter(t => !offen.includes(t.id) &&  t.punkte.some(x => !x.ok) && thema(t.id)).map(t => `<li><b>${esc(thema(t.id).titel)}</b><ul>${t.punkte.filter(x => !x.ok).map(x => `<li><span class="tag ${x.a === 'k' ? 'blue' : ''}">${x.a === 'k' ? 'Kompetenz' : 'Inhalt'}</span> ${esc(x.t)}</li>`).join('')}</ul></li>`).join('');
  return `<div class="panel abd ${gut ? 'gut' : keinFehler ? '' : 'luecke'}"><div class="abdh"><div class="abdz"><b>${nichts ? '–' : pct + '%'}</b><span>${nichts ? 'noch nichts verteilt' : `${ok} von ${alle.length}`}</span></div><div style="flex:1"><h3>Lehrplan-Abdeckung</h3><p class="hint" style="margin:2px 0 0">${gut ? 'Alle Lehrplaninhalte kommen in mindestens einer Stunde vor.' : keinFehler ? (nichts ? 'Sobald du die Inhalte auf die Stunden verteilst, prüft der Planer, ob nichts fehlt' : 'Alle bisher verteilten Inhalte kommen in mindestens einer Stunde vor') + '.' : [fehlt.length ? `${fehlt.length} ${fehlt.length === 1 ? 'Lehrplanpunkt kommt' : 'Lehrplanpunkte kommen'} in keiner Stunde vor` : '', a.ohne.length ? `nicht eingeplant: ${a.ohne.map(id => thema(id)?.titel).filter(Boolean).join(', ')}` : '', rest ? `${rest} Unterrichtsstunden passen nicht mehr ins Schuljahr` : ''].filter(Boolean).join(' · ') + '.'} ${nichts ? '' : ` Geprüft am ${esc(kurzD(a.datum))}${a.ki ? ' mit KI' : ' per Textvergleich'}.`}</p></div><button class="btn sm" data-act="abd" title="Lehrplan-Abdeckung mit dem aktuellen Stand erneut prüfen">Erneut prüfen</button></div>
    ${offenH}${liste ? `<details class="abdl"><summary>Fehlende Punkte anzeigen</summary><ul>${liste}</ul><p class="hint">Tipp: Stunde bearbeiten und den Punkt bei „Inhalte“ ergänzen, oder unter „Themen und Prüfungen ändern“ mehr Stunden geben.</p></details>` : ''}</div>`;
}
/* nur die von der KI geänderten Felder übernehmen, damit Verschiebungen während der Anfrage erhalten bleiben */
export const pick = x => ({titel: x.titel, ziele: x.ziele, inhalte: x.inhalte, ki: x.ki, verteilt: x.verteilt});
