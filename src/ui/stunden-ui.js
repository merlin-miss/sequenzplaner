/* Sequenzplaner – Werkzeuge direkt an der Stundenliste: Art der Stunde (Etikett mit Menü, „Arten anpassen“) und Titel direkt in der Zeile ändern.
   Alles hängt an data-sw (nicht data-act), damit der zentrale Verteiler in app.js nicht eingreift. */
import {heute, key, kurzD, newId, stdLabel} from '../core/datum.js';
import {PFLICHT_ARTEN, STANDARD_ARTEN, artFuer, artStandard, artenListe, ersteStunden} from '../core/stundenarten.js';
import {doppelTeilen, doppelZusammen, lbTitel, lnEinfuegen, lnEntfernen, lnKandidaten, stundenTitel, themenFuer, zuordnen} from '../core/sequenz.js';
import {lernbereichOptionen} from '../core/lernbereich.js';
import {S, plan, thema} from '../core/zustand.js';
import {$, esc, pk, toast, ui} from './helfer.js';
import {closeDlg} from './ical.js';
import {popZeig, popZu} from './popover.js';
import {put} from './speicher.js';
import {farbe, monatZu} from './planung.js';
import {planSetzen} from './verschieben.js';
import {vtInit, vtKlick, vtOeffnen} from './verteilen.js';

export const artenAktuell = () => artenListe(S.einstellungen.find(x => x.id === 'stundenarten')?.liste);

export const SVG_STIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
export const SVG_TEILEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/></svg>';
export const SVG_ZUSAMMEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 12h16" stroke-dasharray="2 2.5"/></svg>';
export const SVG_TONNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

/* ---------- Art der Stunde ---------- */
function artMenue(anker, id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const L = artenAktuell(), erste = ersteStunden(zuordnen(k, p).rows).has(id), jetzt = artFuer(it, L, erste).id;
  const el = popZeig(anker, L.map(a => `<button type="button" data-sw="artWahl" data-v="${esc(id)}" data-a="${esc(a.id)}" role="menuitemradio" aria-checked="${a.id === jetzt}">${esc(a.n)}${a.id === jetzt ? '<span class="vk" aria-hidden="true">✓</span>' : ''}</button>`).join('') + '<hr><button type="button" class="mut" data-sw="artenDlg">Arten anpassen …</button>', 'vp-menu');
  el.querySelector('[aria-checked=true]')?.focus({preventScroll: true});
}
/* Lernbereich einer Stunde wählen: „Kein Lernbereich“ oben, dann alle Themen der Klasse. Speichert sofort. */
function themaMenue(anker, id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const opt = lernbereichOptionen(themenFuer(k)), jetzt = it.themaId ?? null;
  if (opt.length === 1) { toast('Für diese Klasse gibt es noch keine Lernbereiche.'); return; }
  const eintrag = (o, i) => `<button type="button" data-sw="themaWahl" data-v="${esc(id)}" data-a="${esc(o.id ?? '')}" role="menuitemradio" aria-checked="${o.id === jetzt}" title="${esc(o.voll)}" class="${o.id ? '' : 'lbohne'}">${o.id ? `<i class="lbd" style="background:${farbe(k, o.id)}" aria-hidden="true"></i>` : ''}<span>${esc(o.label)}</span>${o.id === jetzt ? '<span class="lbaktuell" aria-hidden="true">aktuell</span>' : ''}</button>${i === 0 ? '<hr>' : ''}`;
  const el = popZeig(anker, opt.map(eintrag).join(''), 'vp-menu lbmenu');
  el.querySelector('[aria-checked=true]')?.focus({preventScroll: true});
}
/* Pfeiltasten im Lernbereich-Menü: ↑ ↓ springen, Pos1/Ende an Anfang und Ende. Enter wählt (nativer Klick), Escape schließt (popover.js). */
function menuePfeile(ev) {
  const k = ev.key; if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) return;
  const el = ev.target.closest?.('.lbmenu'); if (!el) return;
  const items = [...el.querySelectorAll('[role=menuitemradio]')], i = items.indexOf(ev.target); if (i < 0) return;
  ev.preventDefault();
  const n = k === 'ArrowDown' ? (i + 1) % items.length : k === 'ArrowUp' ? (i - 1 + items.length) % items.length : k === 'Home' ? 0 : items.length - 1;
  items[n].focus();
}
/* tid null = „Kein Lernbereich“. Übungen direkt nach der Stunde folgen nur beim Wechsel auf ein Thema, nicht beim Entfernen. */
async function themaWahl(id, tid) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const neuId = tid || null, alt = it.themaId ?? null; if (alt === neuId) return;
  const rows = zuordnen(k, p).rows, i = rows.findIndex(r => r.it?.id === id);
  const neuTitel = neuId ? (thema(neuId)?.titel || '') : '';
  const folge = new Set();
  if (neuId) for (let j = i + 1; j < rows.length && rows[j].it && rows[j].it.typ !== 'stoff'; j++) {
    const u = rows[j].it; if (u.typ === 'uebung' && u.themaId === alt && /^Übung zu /.test(u.titel)) folge.add(u.id);
  }
  const neu = p.items.map(x => x.id === id ? {...x, themaId: neuId} : folge.has(x.id) ? {...x, themaId: neuId, titel: `Übung zu ${neuTitel}`} : x);
  await planSetzen(p, neu);
}
async function artWahl(id, aid) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const erste = ersteStunden(zuordnen(k, p).rows).has(id), neu = {...it};
  if (aid === artStandard(it, erste)) delete neu.art; else neu.art = aid;
  if ((neu.art || '') !== (it.art || '')) await planSetzen(p, p.items.map(x => x.id === id ? neu : x));
}

/* ---------- Arten anpassen (Fenster) ---------- */
let AZ = null;
const nutzung = id => S.plaene.reduce((n, p) => n + p.items.filter(x => x.art === id).length, 0);
function artenZeichnen() {
  const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog" novalidate><h3>Arten anpassen</h3>
    <p class="hint" style="margin:0">So heißen die Etiketten der Unterrichtsstunden. Die Farbe kommt immer vom Lernbereich. Die Standardarten (Einführung, Erarbeitung, Übung, Wiederholung) lassen sich umbenennen, aber nicht löschen. Schulaufgabe, Kurzarbeit und Puffer bleiben fest.</p>
    <div class="arl">${AZ.L.map((a, i) => { const n = nutzung(a.id), sure = AZ.sure === i;
      return `<div class="ar"><input data-swn="${i}" value="${esc(a.n)}" aria-label="Name der Art" maxlength="30"><span class="hint">${n ? n + (n === 1 ? ' Stunde' : ' Stunden') : ''}</span>
        <button type="button" class="btn sm${sure ? ' red' : ''}" data-sw="arDel" data-v="${i}" ${PFLICHT_ARTEN.includes(a.id) ? 'disabled title="Standardart: lässt sich umbenennen, aber nicht löschen"' : ''} aria-label="${esc(a.n)} löschen">${sure ? 'Wirklich löschen?' : 'Löschen'}</button></div>${sure ? `<p class="hint ar-h">${n ? `Die ${n} ${n === 1 ? 'Stunde bekommt' : 'Stunden bekommen'} dafür wieder ihre Standardart.` : 'Keine Stunde nutzt diese Art.'}</p>` : ''}`; }).join('')}</div>
    <div class="acts"><button type="button" class="btn sm" data-sw="arNeu">+ Neue Art</button><button type="button" class="btn sm" data-sw="arStd">Standard wiederherstellen</button></div>
    <div class="acts"><button type="button" class="btn pri" data-sw="arOk">Fertig</button><button type="button" class="btn" data-sw="arAb">Abbrechen</button></div></form>`;
  if (!d.open) d.showModal();
}
function artenDlg() { popZu(); AZ = {L: artenAktuell().map(a => ({...a})), sure: null}; artenZeichnen(); }
async function artenSpeichern() {
  const L = artenListe(AZ.L.map(a => ({...a, n: String(a.n).trim()}))); AZ = null; closeDlg();
  if (await put('einstellungen', {id: 'stundenarten', liste: L})) toast('Arten gespeichert.');
}

/* ---------- Titel direkt in der Zeile ändern ---------- */
function titelEdit(id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  const td = document.querySelector(`.seq [data-act=auf][data-v="${CSS.escape(id)}"]`)?.closest('tr')?.querySelector('.pl-th'), alt = it.titel || '';
  if (!td || td.querySelector('input.ti')) return;
  const wrap = td.querySelector('.pl-tr'), inp = document.createElement('input'); let fertig = false;
  inp.className = 'ti'; inp.value = alt; inp.maxLength = 120; inp.setAttribute('aria-label', 'Stundenthema');
  wrap.hidden = true; wrap.before(inp); inp.focus(); inp.select();
  const ende = async ok => {
    if (fertig) return; fertig = true; const v = inp.value.trim(); inp.remove(); wrap.hidden = false;
    if (!ok || v === alt.trim()) return;
    const cur = plan(k.id), x = cur?.items.find(y => y.id === id); if (!x) return;
    let neu = {...x, titel: v};
    if (!v) { /* leer = zurück auf das, was die Inhalte (oder der Lernbereich) hergeben */
      const t = thema(x.themaId); neu = {...x, titel: x.inhalte?.length ? stundenTitel(x.inhalte) : t ? lbTitel(t) : alt};
      if (t && !x.inhalte?.length && x.typ === 'stoff' && (t.inhalte || []).length) neu.verteilt = false;
    } else delete neu.verteilt;
    await planSetzen(cur, cur.items.map(y => y.id === id ? neu : y));
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ende(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ende(false); } });
  inp.addEventListener('blur', () => ende(true));
}

/* ---------- Leistungsnachweise hinzufügen und entfernen ---------- */
const LNN = {sa: 'Schulaufgabe', ka: 'Kurzarbeit'};
let LNZ = null;
function lnPopup(anker) {
  const k = pk(), p = k && plan(k.id); if (!p) return;
  const hd = heute(), kand = lnKandidaten(k, p).filter(c => c.d >= hd);
  if (!kand.length) { toast('Keine freie Stunde mehr für einen Leistungsnachweis.'); return; }
  LNZ = {art: 'sa', key: '', wh: true};
  const r = anker.getBoundingClientRect(); if (innerHeight - r.bottom < 470) scrollBy(0, r.top - 150); /* Platz unter dem Knopf schaffen (die Kopfleiste bleibt oben stehen) */
  popZeig(anker, `<h4>Leistungsnachweis hinzufügen</h4>
    <div class="seg" role="group" aria-label="Art">${Object.entries(LNN).map(([a, n]) => `<button type="button" data-sw="lnArt" data-v="${a}" aria-pressed="${a === 'sa'}">${n}</button>`).join('')}</div>
    <div class="vl">Termin</div>
    <div class="ol" role="radiogroup" aria-label="Termin">${kand.map(c => `<label class="${c.warn ? 'w' : ''}"><input type="radio" name="lnk" value="${esc(c.key)}" data-swin="lnKey"><span><b>${esc(kurzD(c.d))} ${esc(stdLabel(c))}</b><span class="t">${esc(c.titel)}</span>${c.warn ? `<span class="wn">⚠ ${esc(c.warn)}</span>` : ''}</span></label>`).join('')}</div>
    <label class="cb" data-wh><input type="checkbox" data-swin="lnWh" checked> Wiederholungsstunde davor einfügen</label>
    <p class="hint">Der nächste Puffer wird aufgebraucht, alles dazwischen rückt eine Stunde nach hinten.</p>
    <div class="acts"><button type="button" data-sw="lnPopZu">Abbrechen</button><button type="button" class="pri" data-sw="lnOk" disabled>Hinzufügen</button></div>`, 'vp-ln');
}
async function lnHinzu() {
  const k = pk(), p = k && plan(k.id); if (!p || !LNZ?.key) return;
  const {art, key, wh} = LNZ; LNZ = null; popZu();
  const res = lnEinfuegen(k, p, {art, key, wh}); if (!res) { toast('Diese Stunde ist nicht mehr frei.'); return; }
  const neu = res.items.find(x => x.fix === key && x.typ === art), tag = key.split('|')[0];
  monatZu.set(tag.slice(0, 7), true); if (neu) ui.flash = neu.id;
  await planSetzen(p, res.items, `${LNN[art]} am ${kurzD(tag)} eingefügt.` + (res.verdraengt > 0 ? ` Kein Puffer mehr frei: ${res.verdraengt} ${res.verdraengt === 1 ? 'Einheit rückt' : 'Einheiten rücken'} über das Schuljahresende hinaus.` : ''), res.cfgLn);
}
function lnWegFrage(anker, id) {
  const k = pk(), p = k && plan(k.id), it = p?.items.find(x => x.id === id); if (!it) return;
  popZeig(anker, `<p style="margin:4px 6px 0;font-weight:600">${esc(String(it.titel).replace(/ \(.*$/, '').replace(/ und Weiterarbeit$/, ''))} entfernen?</p>
    <p class="hint" style="margin:6px 6px 0">${it.typ === 'sa' ? 'Die Wiederholungsstunde davor entfällt mit. ' : ''}Alles danach rückt vor, am Ende entsteht ein Puffer.</p>
    <div class="acts"><button type="button" data-sw="lnPopZu">Abbrechen</button><button type="button" class="red" data-sw="lnWegJa" data-v="${esc(id)}">Entfernen</button></div>`, 'vp-ln');
}
async function lnWegJa(id) {
  const k = pk(), p = k && plan(k.id); popZu(); if (!p) return;
  const it = p.items.find(x => x.id === id), res = lnEntfernen(k, p, id); if (!res) { toast('Das lässt sich nicht entfernen.'); return; }
  await planSetzen(p, res.items, `${String(it?.titel || 'Leistungsnachweis').replace(/ \(.*$/, '').replace(/ und Weiterarbeit$/, '')} entfernt.`, res.cfgLn);
}

/* ---------- Doppelstunden teilen ---------- */
async function doppelAktion(was, kk) {
  const k = pk(), p = k && plan(k.id); if (!p) return;
  const rows = zuordnen(k, p).rows, i = rows.findIndex(r => key(r) === kk); if (i < 0) return;
  const res = was === 'teilen' ? doppelTeilen(p, rows, i) : doppelZusammen(p, rows, i);
  if (!res) { toast('Das lässt sich hier nicht ändern.'); return; }
  if (res.fehler) { toast(res.fehler); return; }
  await planSetzen(p, res.items, was === 'teilen' ? `Doppelstunde am ${kurzD(rows[i].d)} in zwei Einzelstunden geteilt.` : `Einzelstunden am ${kurzD(rows[i].d)} zur Doppelstunde zusammengelegt.`, null, res.geteilt);
}

export function initStundenUi() {
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-sw]'); if (!b) return;
    const w = b.dataset.sw, v = b.dataset.v;
    if ((w === 'art' || w === 'thema' || w === 'lnPop' || w === 'lnWeg') && b.getAttribute('aria-expanded') === 'true') { popZu(); return; }
    if (w === 'art') { ev.stopPropagation(); artMenue(b, v); }
    else if (w === 'thema') { ev.stopPropagation(); themaMenue(b, v); }
    else if (w === 'themaWahl') { popZu(); await themaWahl(v, b.dataset.a || null); }
    else if (w === 'artWahl') { popZu(); await artWahl(v, b.dataset.a); }
    else if (w === 'artenDlg') artenDlg();
    else if (w === 'titel') titelEdit(v);
    else if (w === 'lnPop') { ev.stopPropagation(); lnPopup(b); }
    else if (w === 'lnArt') { LNZ.art = v; document.querySelectorAll('.vp [data-sw=lnArt]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v))); document.querySelector('.vp [data-wh]').hidden = v !== 'sa'; }
    else if (w === 'lnPopZu') { const a = document.querySelector('[aria-expanded=true][data-sw]'); popZu(); a?.focus(); }
    else if (w === 'lnOk') await lnHinzu();
    else if (w === 'lnWeg') { ev.stopPropagation(); lnWegFrage(b, v); }
    else if (w === 'lnWegJa') await lnWegJa(v);
    else if (w === 'teilen' || w === 'zusammen') await doppelAktion(w, v);
    else if (w === 'verteilen') vtOeffnen(v);
    else if (w.startsWith('vt')) await vtKlick(w, v, b);
    else if (w === 'arNeu') { AZ.L.push({id: newId('a'), n: ''}); AZ.sure = null; artenZeichnen(); document.querySelector(`[data-swn="${AZ.L.length - 1}"]`)?.focus(); }
    else if (w === 'arDel') { const i = Number(v); if (AZ.sure === i) { AZ.L.splice(i, 1); AZ.sure = null; } else AZ.sure = i; artenZeichnen(); }
    else if (w === 'arStd') { AZ.L = STANDARD_ARTEN.map(a => ({...a})); AZ.sure = null; artenZeichnen(); }
    else if (w === 'arOk') await artenSpeichern();
    else if (w === 'arAb') { AZ = null; closeDlg(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset?.swn !== undefined) { ev.preventDefault(); artenSpeichern(); } menuePfeile(ev); });
  document.addEventListener('change', ev => {
    const w = ev.target.dataset?.swin; if (!w || !LNZ) return;
    if (w === 'lnKey') { LNZ.key = ev.target.value; const ok = document.querySelector('.vp [data-sw=lnOk]'); if (ok) ok.disabled = false; }
    else if (w === 'lnWh') LNZ.wh = ev.target.checked;
  });
  document.addEventListener('input', ev => { const i = ev.target.dataset?.swn; if (i !== undefined && AZ) AZ.L[Number(i)].n = ev.target.value; });
  vtInit();
  $('dlg').addEventListener('close', () => { AZ = null; });
}
