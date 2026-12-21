/* Sequenzplaner – Stundentyp und Lernbereich einer Stunde in der Stundenliste: Anzeige, Auswahl und Speicherregel.
   Reine Funktionen ohne DOM (die Oberfläche in ui/planung.js und ui/stunden-ui.js benutzt sie). */
import {artFuer, artStandard} from './stundenarten.js';
import {lernbereichOptionen} from './lernbereich.js';

/* feste Breite aller Stundentyp-Tags, auch in der Bearbeitung */
export const TYP_BREITE = 128;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* Stundentyp-Tag als Schaltfläche: feste Breite, zentriert, einzeilig, Ellipsis; voller Name im Tooltip und im aria-label */
export function typTagHtml({txt, stil = '', id, aktiv = false}) {
  const voll = String(txt ?? '');
  const style = `${stil};width:${TYP_BREITE}px;text-align:center;box-sizing:border-box`;
  return `<button type="button" class="tag typtag" style="${esc(style)}" data-sw="art" data-v="${esc(id)}" aria-haspopup="true" aria-expanded="${aktiv}" title="${esc(voll)}" aria-label="Stundentyp: ${esc(voll)}. Bearbeiten">${esc(voll)}</button>`;
}
/* Nicht anklickbares Typ-Tag (z. B. „fällt aus“) mit derselben Breite */
export function typTagText({txt, stil = ''}) {
  const style = `${stil};width:${TYP_BREITE}px;text-align:center;box-sizing:border-box`;
  return `<span class="tag typtag" style="${esc(style)}" title="${esc(txt)}">${esc(txt)}</span>`;
}

/* Lernbereich-Anzeige in der Zeile: nur Anzeige, kein Klickziel, kein Stift */
export function lernbereichAnzeige({thema, farbe, kurz}) {
  if (!thema) return `<span class="lbchip leer" title="Kein Lernbereich">+ Lernbereich</span>`;
  return `<span class="lbchip" title="${esc(thema.titel)}"><i class="lbd" style="background:${esc(farbe)}" aria-hidden="true"></i><span class="lbt">${esc(kurz)}</span></span>`;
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
