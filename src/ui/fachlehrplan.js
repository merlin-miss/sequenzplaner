/* Sequenzplaner – Seite „Fächer und Lehrplan“: Aufbau der Listen als reine Funktionen (testbar) und der Zustand der Fach-Gruppen */
import {esc} from './helfer.js';

/* Fach-Gruppen, die zugeklappt sind. Bleibt beim Neuzeichnen erhalten; Standard ist aufgeklappt. */
export const zugeklappt = new Set();
export const fachOffen = fach => !zugeklappt.has(fach);
export function fachUmschalten(fach, offen) { if (offen) zugeklappt.delete(fach); else zugeklappt.add(fach); }

const IC = {
  auge: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  tonne: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  stift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
};

/* Lehrpläne nach Fach zusammenfassen; die Reihenfolge der Gruppen (Fach, Jahrgang, Kursart) bleibt erhalten */
export function nachFach(gruppen, fachName) {
  const m = new Map();
  for (const g of gruppen) {
    if (!m.has(g.fach)) m.set(g.fach, {fach: g.fach, name: fachName(g.fach), gruppen: []});
    m.get(g.fach).gruppen.push(g);
  }
  return [...m.values()];
}

const nur = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

/* Eine Zeile je Lehrplan: Auswahl, Titel, Meta-Zeile, Auge und Papierkorb; darunter die eigenen Themen, falls vorhanden */
function eintragHtml(g, ctx, fachTitel) {
  const info = ctx.info(g.key), kl = info.klassen.length ? ` · genutzt von ${esc(info.klassen.join(', '))}` : '';
  const kurs = g.kurs ? ' · ' + esc(ctx.kursName(g.kurs)) : '';
  const titel = `Jahrgangsstufe ${esc(g.jgst)}${kurs}`;
  const meta = `${nur(g.n, g.eigen ? 'Thema' : 'Lernbereich', g.eigen ? 'Themen' : 'Lernbereiche')}${g.std ? ` · ca. ${g.std} Std.` : ''}${g.eigen ? ` · davon ${g.eigen} selbst eingetragen` : ''}${kl}`;
  const zeile = `<div class="fl-eintrag">
      <input type="checkbox" class="fl-cb" data-lpw="${esc(g.key)}"${ctx.wahl.has(g.key) ? ' checked' : ''} aria-label="${esc(`${fachTitel} Jahrgangsstufe ${g.jgst}${g.kurs ? ' · ' + ctx.kursName(g.kurs) : ''} auswählen`)}">
      <div class="fl-text"><div class="fl-t">${titel}</div><div class="fl-m">${meta}</div></div>
      <div class="fl-knoepfe"><button type="button" class="fl-ic" data-lv="auf" data-k="${esc(g.key)}" aria-label="Ansehen" title="Ansehen">${IC.auge}</button><button type="button" class="fl-ic del" data-lv="weg" data-k="${esc(g.key)}" aria-label="Löschen" title="Löschen">${IC.tonne}</button></div>
    </div>`;
  if (!g.eigen) return zeile;
  return zeile + `<div class="fl-eigen"><span><b>Eigene Themen für ${esc(fachTitel)} ${esc(g.jgst)}${kurs}</b> · ${g.eigen} selbst eingetragene ${g.eigen === 1 ? 'Thema kann' : 'Themen können'} als Lehrplan übernommen werden.</span><button type="button" class="btn sm" data-act="lpWandeln" data-v="${esc(g.key)}">Als Lehrplan übernehmen</button></div>`;
}

/* Die gespeicherten Lehrpläne, nach Fach gruppiert; jede Fach-Gruppe klappt auf und zu (native details/summary) */
export function lpListeHtml({gruppen, fachName, kursName, info, wahl, offen = fachOffen}) {
  if (!gruppen.length) return '<p class="hint" style="margin:0">Noch keine Lehrpläne gespeichert. Mit „Lehrplan einfügen …“ geht es los.</p>';
  const ctx = {info, kursName, wahl};
  return nachFach(gruppen, fachName).map(f => `<details class="fl-fach" data-fach="${esc(f.fach)}"${offen(f.fach) ? ' open' : ''}>
    <summary><span>${esc(f.name)}</span><span class="fl-anz">${nur(f.gruppen.length, 'Lehrplan', 'Lehrpläne')}</span></summary>
    ${f.gruppen.map(g => eintragHtml(g, ctx, f.name)).join('')}
  </details>`).join('');
}

/* Fußzeile unter der Liste: Alle auswählen (hebt die Auswahl auf, wenn alles gewählt ist) und die beiden Exporte */
export function fussHtml({anzahl, gewaehlt}) {
  const alle = anzahl && gewaehlt === anzahl ? 'Auswahl aufheben' : 'Alle auswählen';
  return anzahl ? `<button type="button" class="btn fl-leise" data-act="lpAlle">${alle}</button>
    <div class="acts"><button type="button" class="btn" data-act="lpExp" data-v="datei">Als Datei exportieren</button><button type="button" class="btn" data-act="lpExp" data-v="kopie">Als Text exportieren</button></div>` : '';
}

/* Fächer oder Kursarten: Name, Kürzel als Marke, Stift zum Ändern (Index für lstEdit) */
export function listeHtml(arr, art) {
  return arr.map((x, i) => `<div class="fl-zeile"><span class="fl-name">${esc(x.n)}</span><span class="fl-kz">${esc(x.k)}</span><button type="button" class="fl-ic" data-act="lstEdit" data-v="${art}" data-i="${i}" aria-label="Ändern" title="Ändern">${IC.stift}</button></div>`).join('');
}
