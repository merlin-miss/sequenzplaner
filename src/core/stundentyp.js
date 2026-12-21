/* Sequenzplaner – Stundentyp und Lernbereich einer Stunde in der Stundenliste: Anzeige, Auswahl und Speicherregel.
   Reine Funktionen ohne DOM (die Oberfläche in ui/planung.js und ui/stunden-ui.js benutzt sie). */
import {artFuer, artStandard} from './stundenarten.js';
import {lernbereichOptionen} from './lernbereich.js';

/* feste Breite aller Stundentyp-Tags, auch im Auswahlfenster */
export const TYP_BREITE = 128;
/* Tag ohne Lernbereich: neutral */
export const TYP_NEUTRAL = 'background:#f3f1f1;color:#6b5f63';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* Stundentyp-Tag als Schaltfläche: feste Breite, zentriert, einzeilig, Ellipsis; voller Name im Tooltip und im aria-label */
export function typTagHtml({txt, stil = '', id, aktiv = false}) {
  const voll = String(txt ?? '');
  const style = `${stil};width:${TYP_BREITE}px;text-align:center;box-sizing:border-box`;
  return `<button type="button" class="tag typtag" style="${esc(style)}" data-sw="art" data-v="${esc(id)}" aria-haspopup="dialog" aria-expanded="${aktiv}" title="${esc(voll)}" aria-label="Stundentyp: ${esc(voll)}. Bearbeiten">${esc(voll)}</button>`;
}
/* Nicht anklickbares Typ-Tag (z. B. „fällt aus“) mit derselben Breite */
export function typTagText({txt, stil = ''}) {
  const style = `${stil};width:${TYP_BREITE}px;text-align:center;box-sizing:border-box`;
  return `<span class="tag typtag" style="${esc(style)}" title="${esc(txt)}">${esc(txt)}</span>`;
}

/* Inhalt des Auswahlfensters am Stundentyp: links der Stundentyp, rechts der Lernbereich.
   typ: {editierbar, optionen: [{id, name}], wert}; lb: [{id, label, voll, farbe}] mit „Kein Lernbereich“ (id null) zuletzt;
   aktuell: angezeigter Lernbereich oder null. Gibt HTML zurück, ohne Zustand. */
export function lwPanelHtml({id, typ, lb, aktuell}) {
  const e = esc, sid = e(id);
  const opt = (cls, attrs, sel, inner) => `<button type="button" class="lw-opt${cls ? ' ' + cls : ''}" ${attrs} aria-pressed="${sel}">${inner}${sel ? '<span class="lw-haken" aria-hidden="true">✓</span>' : ''}</button>`;
  const links = typ.editierbar
    ? typ.optionen.map(o => { const sel = o.id === typ.wert; return opt('', `data-sw="lwTyp" data-v="${e(o.id)}" data-id="${sid}" aria-label="Stundentyp: ${e(o.name)}${sel ? ', ausgewählt' : ''}"`, sel, `<span class="lw-name">${e(o.name)}</span>`); }).join('')
    : `<div class="lw-fest">${e(typ.optionen[0]?.name)}</div>`;
  const themen = lb.filter(o => o.id).map(o => { const sel = o.id === aktuell; return opt('', `data-sw="lwThema" data-v="${e(o.id)}" data-id="${sid}" title="${e(o.voll)}" aria-label="Lernbereich: ${e(o.voll)}${sel ? ', ausgewählt' : ''}"`, sel, `<i class="lw-punkt" style="background:${e(o.farbe)}" aria-hidden="true"></i><span class="lw-kurz">${e(o.label)}</span>`); }).join('');
  const kein = opt('lw-kein', `data-sw="lwThema" data-v="" data-id="${sid}" aria-label="Kein Lernbereich${!aktuell ? ', ausgewählt' : ''}"`, !aktuell, `<i class="lw-kreis" aria-hidden="true"></i><span class="lw-kurz">Kein Lernbereich</span>`);
  return `<div class="lw"><div class="lw-spalte lw-links"><h4 class="lw-h">Stundentyp</h4>${links}<hr class="lw-trenn"><button type="button" class="lw-link" data-sw="artenDlg">Arten anpassen …</button></div>`
    + `<div class="lw-spalte lw-rechts"><h4 class="lw-h">Lernbereich</h4>${themen}<hr class="lw-trenn">${kein}</div></div>`;
}

/* Auswahl des Stundentyps in der Bearbeitung. Nur Stunden mit Art (Stoff, Übung) lassen sich ändern;
   Schulaufgabe, Kurzarbeit und Puffer zeigen nur ihren festen Namen. */
export function typAuswahl(it, arten, erste, festerName) {
  if (it.typ === 'stoff' || it.typ === 'uebung') {
    return {editierbar: true, optionen: arten.map(a => ({id: a.id, name: a.n})), wert: artFuer(it, arten, erste).id};
  }
  return {editierbar: false, optionen: [{id: '', name: festerName}], wert: ''};
}

/* Lernbereich-Auswahl: „Kein Lernbereich“ oben, dann alle Themen der Klasse */
export function lernbereichAuswahl(themen) {
  return lernbereichOptionen(themen);
}

/* Speicherregel für Typ und Lernbereich gemeinsam. Gibt die neue Stundenliste zurück, oder null, wenn sich nichts ändert.
   typ: gewählte Art-ID (nur bei änderbaren Stunden), tid: gewähltes Thema oder null (Kein Lernbereich).
   Übungen direkt nach der Stunde, die das bisherige Thema wiederholen, heißen beim Wechsel auf ein Thema danach wie das neue. */
export function stundeAendern({items, rows, id, typ, tid, arten, erste, titelVon}) {
  const it = items.find(x => x.id === id); if (!it) return null;
  const neu = {...it};
  let geaendert = false;
  const aenderbar = it.typ === 'stoff' || it.typ === 'uebung';
  if (aenderbar && typ && typ !== artFuer(it, arten, erste).id) {
    if (typ === artStandard(it, erste)) delete neu.art; else neu.art = typ;
    geaendert = true;
  }
  const neuId = tid || null, alt = it.themaId ?? null;
  const folge = new Set();
  if (neuId !== alt) {
    geaendert = true;
    const i = rows.findIndex(r => r.it?.id === id), neuTitel = neuId ? (titelVon(neuId) || '') : '';
    if (neuId && i >= 0) for (let j = i + 1; j < rows.length && rows[j].it && rows[j].it.typ !== 'stoff'; j++) {
      const u = rows[j].it; if (u.typ === 'uebung' && u.themaId === alt && /^Übung zu /.test(u.titel)) folge.add(u.id);
    }
    neu.themaId = neuId;
    if (folge.size) return items.map(x => x.id === id ? neu : folge.has(x.id) ? {...x, themaId: neuId, titel: `Übung zu ${neuTitel}`} : x);
  }
  if (!geaendert) return null;
  return items.map(x => x.id === id ? neu : x);
}
