/* Sequenzplaner – Gespeicherte Lehrpläne: ansehen, Lernbereiche ändern, ganzen Lehrplan löschen (Issue #46) */
import {lehrplanAlsText, lehrplanLernbereiche, lehrplanListe, lernbereichGeaendert, lernbereichNeu, lpSchluessel, lbStunden} from '../core/lehrplan.js';
import {themenFuer_} from '../core/sequenz.js';
import {S} from '../core/zustand.js';
import {$, esc, fachName, kLabel, kursName, toast} from './helfer.js';
import {closeDlg} from './ical.js';
import {cfgEdit} from './planung.js';
import {lehrplanEinfuegen} from './einrichtung.js';
import {del, put} from './speicher.js';

const IC = {
  auge: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  stift: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  tonne: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
};
const ib = (art, titel, daten, extra = '') => `<button type="button" class="lv-ib${art === 'tonne' ? ' del' : ''}${extra}" title="${esc(titel)}" aria-label="${esc(titel)}" ${daten}>${IC[art]}</button>`;

const gruppe = key => {
  const lb = lehrplanLernbereiche(S.themen, key), z = lb[0]; if (!z) return null;
  const klassen = S.klassen.filter(k => themenFuer_(k).some(t => lpSchluessel(t) === key));
  const name = `${fachName(z.fach)} · Jahrgangsstufe ${z.jgst}${z.kurs ? ' · ' + kursName(z.kurs) : ''}`;
  return {key, lb, klassen, name, std: lb.reduce((a, t) => a + lbStunden(t), 0), ziel: {fach: z.fach, jgst: Number(z.jgst), kurs: z.kurs || ''}};
};
const genutzt = g => g.klassen.length ? ` · genutzt von ${esc(g.klassen.map(kLabel).join(', '))}` : '';
const anzahl = n => `${n} ${n === 1 ? 'Lernbereich' : 'Lernbereiche'}`;

/* Übersicht auf der Seite „Lehrplan“: je Lehrplan eine Zeile mit Auge und Mülltonne */
export function lvListe() {
  const box = $('lvListe'); if (!box) return;
  const l = lehrplanListe(S.themen).map(x => gruppe(x.key)).filter(Boolean);
  box.innerHTML = l.length ? l.map(g => `<div class="lv-zeile"><div><b>${esc(g.name)}</b><div class="hint">${anzahl(g.lb.length)}${g.std ? ` · ca. ${g.std} Std.` : ''}${genutzt(g)}</div></div><span class="lv-sp"></span>${ib('auge', 'Ansehen', `data-lv="auf" data-k="${esc(g.key)}"`)}${ib('tonne', 'Löschen', `data-lv="weg" data-k="${esc(g.key)}"`)}</div>`).join('')
    : '<p class="hint" style="margin:0">Noch kein Lehrplan gespeichert.</p>';
  box.onclick = ev => {
    const b = ev.target.closest('[data-lv]'); if (!b) return;
    if (b.dataset.lv === 'auf') lvAuf(b.dataset.k, lvListe); else if (b.dataset.lv === 'weg') lvLoeschen(b.dataset.k, lvListe);
  };
}

/* Die Liste auf der Seite wird aufgefrischt, sobald der Dialog zugeht (egal wie) */
let beiZu = null;
function aktualisieren(danach) {
  const d = $('dlg'); if (beiZu) d.removeEventListener('close', beiZu);
  beiZu = () => { beiZu = null; danach?.(); }; d.addEventListener('close', beiZu, {once: true});
}
function zeigeDlg(html, binde) {
  const d = $('dlg'); d.className = 'lvdlg';
  d.innerHTML = `<div class="lv">${html}</div>`;
  if (!d.open) d.showModal();
  d.querySelector('.lv').addEventListener('click', ev => { const b = ev.target.closest('[data-lv]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); binde(b.dataset.lv, b.dataset); });
}

/* Lehrplan öffnen: Kennzahlen, Lernbereiche zum Aufklappen, je Lernbereich Stift und Mülltonne */
export function lvAuf(key, danach, offen = new Set()) {
  const g = gruppe(key); if (!g) { closeDlg(); danach?.(); return; }
  aktualisieren(danach);
  const zeile = (t, i) => `<details class="lv-lb" data-id="${esc(t.id)}"${offen.has(t.id) ? ' open' : ''}><summary><span class="lv-pf" aria-hidden="true">▸</span><span class="lv-nr">${i + 1}</span><span class="lv-tt">${esc(t.titel || '(ohne Titel)')}</span>${lbStunden(t) ? `<i>ca. ${lbStunden(t)} Std.</i>` : ''}${ib('stift', 'Lernbereich bearbeiten', `data-lv="bearb" data-id="${esc(t.id)}"`, ' sm')}${ib('tonne', 'Lernbereich löschen', `data-lv="lbweg" data-id="${esc(t.id)}"`, ' sm')}</summary>
    <div class="lv-in"><h4>Kompetenzen</h4><ul>${(t.kompetenzen || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>–</li>'}</ul><h4>Inhalte</h4><ul>${(t.inhalte || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>–</li>'}</ul></div></details>`;
  const merken = () => new Set([...$('dlg').querySelectorAll('details.lv-lb[open]')].map(x => x.dataset.id));
  zeigeDlg(`<h3>${esc(g.name)}</h3>
    <div class="lv-facts"><span><b>${g.lb.length}</b>${g.lb.length === 1 ? 'Lernbereich' : 'Lernbereiche'}</span>${g.std ? `<span><b>${g.std}</b>Stunden (ca.)</span>` : ''}${g.klassen.length ? `<span><b>${g.klassen.length}</b>${g.klassen.length === 1 ? 'Klasse' : 'Klassen'}</span>` : ''}</div>
    ${g.klassen.length ? `<p class="lv-kl">Genutzt von: ${g.klassen.map(k => `<span class="lv-chip">${esc(kLabel(k))}</span>`).join('')}</p>` : ''}
    <div class="lv-tools"><button type="button" class="lv-link" data-lv="alle">Alle aufklappen</button></div>
    ${g.lb.map(zeile).join('')}
    <div class="lv-acts"><button type="button" class="btn sm" data-lv="neu">+ Lernbereich hinzufügen</button><button type="button" class="btn sm" data-lv="text">Als Text bearbeiten</button><span class="lv-sp"></span><button type="button" class="btn pri" data-lv="zu">Schließen</button></div>`,
  async (art, d) => {
    const t = S.themen.find(x => x.id === d.id), zurueck = o => lvAuf(key, danach, o);
    if (art === 'zu') closeDlg();
    else if (art === 'alle') { const ds = [...$('dlg').querySelectorAll('details.lv-lb')], auf = ds.some(x => !x.open); ds.forEach(x => { x.open = auf; }); $('dlg').querySelector('[data-lv=alle]').textContent = auf ? 'Alle zuklappen' : 'Alle aufklappen'; }
    else if (art === 'bearb' && t) lernbereichForm(t, key, danach, merken());
    else if (art === 'neu') { const n = lernbereichNeu(S.themen, key); if (n) lernbereichForm(n, key, danach, merken(), true); }
    else if (art === 'lbweg' && t) bestaetigen({titel: 'Lernbereich löschen?', unter: g.name, text: `Lernbereich <b>${esc(t.titel || '(ohne Titel)')}</b> wirklich löschen?`, ja: async () => {
      await del('themen', t.id); for (const x in cfgEdit) delete cfgEdit[x]; toast('Lernbereich gelöscht.'); lvAuf(key, danach, merken());
    }, nein: () => zurueck(merken())});
    else if (art === 'text') { const text = lehrplanAlsText(g.lb); closeDlg(); setTimeout(() => lehrplanEinfuegen({...g.ziel, text}, () => setTimeout(() => lvAuf(key, danach), 60)), 60); }
  });
}

/* Rückfrage vor dem Löschen: Abbrechen oder „Ja, löschen“ */
function bestaetigen({titel, unter, text, hinweis = '', ja, nein}) {
  zeigeDlg(`<h3>${esc(titel)}</h3><p class="hint lv-unter">${esc(unter)}</p><p>${text}</p>${hinweis ? `<div class="lv-box">${hinweis}</div>` : ''}
    <div class="lv-acts"><button type="button" class="btn" data-lv="nein">Abbrechen</button><span class="lv-sp"></span><button type="button" class="btn danger" data-lv="ja">Ja, löschen</button></div>`,
  async art => { if (art === 'ja') await ja(); else nein(); });
}

/* Ein Lernbereich: Titel, Stunden, Kompetenzen und Inhalte (eine pro Zeile) */
function lernbereichForm(t, key, danach, offen, neu = false) {
  const d = $('dlg'); d.className = 'lvdlg';
  const zeilen = a => (a || []).join('\n');
  d.innerHTML = `<form method="dialog" class="lv"><h3>${neu ? 'Neuer Lernbereich' : 'Lernbereich bearbeiten'}</h3>
    <label class="lv-l" for="lv-t">Titel</label><input id="lv-t" name="titel" value="${esc(t.titel)}" autocomplete="off">
    <label class="lv-l" for="lv-s">Stunden</label><input id="lv-s" name="std" type="number" min="0" value="${lbStunden(t) || ''}" style="max-width:140px">
    <label class="lv-l" for="lv-k">Kompetenzen, eine pro Zeile</label><textarea id="lv-k" name="k" rows="5">${esc(zeilen(t.kompetenzen))}</textarea>
    <label class="lv-l" for="lv-i">Inhalte, eine pro Zeile</label><textarea id="lv-i" name="i" rows="5">${esc(zeilen(t.inhalte))}</textarea>
    <div class="lv-acts"><button type="button" class="btn" data-zu>Abbrechen</button><span class="lv-sp"></span><button class="btn pri" value="save">Speichern</button></div></form>`;
  if (!d.open) d.showModal();
  const form = d.querySelector('form'), lies = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  form.querySelector('[data-zu]').onclick = () => lvAuf(key, danach, offen);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const titel = form.elements.titel.value.trim();
    if (!titel) { form.elements.titel.classList.add('ungueltig'); form.elements.titel.focus(); toast('Bitte einen Titel angeben.'); return; }
    const doc = lernbereichGeaendert(t, {titel, std: form.elements.std.value, kompetenzen: lies(form.elements.k.value), inhalte: lies(form.elements.i.value)});
    if (!(await put('themen', doc))) return;
    for (const x in cfgEdit) delete cfgEdit[x];
    toast('Gespeichert.'); offen.add(doc.id); lvAuf(key, danach, offen);
  };
  form.elements.titel.focus();
}

/* Ganzen Lehrplan löschen, nach Rückfrage. Bestehende Sequenzen bleiben, ihre Stunden behalten die Titel. */
export function lvLoeschen(key, danach) {
  const g = gruppe(key); if (!g) return;
  bestaetigen({titel: 'Lehrplan löschen?', unter: g.name, text: 'Diesen Lehrplan wirklich löschen?',
    hinweis: g.klassen.length ? `Wird von <b>${esc(g.klassen.map(kLabel).join(', '))}</b> genutzt. Deren Sequenzen bleiben erhalten.` : '',
    ja: async () => { for (const t of g.lb) await del('themen', t.id); for (const x in cfgEdit) delete cfgEdit[x]; closeDlg(); toast('Lehrplan gelöscht.'); },
    nein: closeDlg});
  aktualisieren(danach);
}
