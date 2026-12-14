/* Sequenzplaner – Einrichtungsassistent: Fach, Klasse mit Stundenplan, Themen, Regeln und erste Sequenz in drei Schritten.
   Jeder Schritt ist ein Dialog; „Abbrechen“ beendet den Assistenten, nichts wird halb angelegt. */
import {neuesFach, stdRegeln} from '../core/fachvorlagen.js';
import {newId} from '../core/datum.js';
import {erzeugen} from '../core/sequenz.js';
import {S, listen} from '../core/zustand.js';
import {$, toast, ui} from './helfer.js';
import {dateiLaden, lehrplanHinweis, lehrplanSpeichern, themenSpeichern} from './einrichtung.js';
import {parseLehrplan} from '../core/lehrplan.js';
import {openForm} from './ical.js';
import {cfgEdit, cfgFuer} from './planung.js';
import {put} from './speicher.js';

const NEU = '__neu';
export function startAssistent() {
  const L = listen(), d = {fach: L.faecher[0].k, fachNeu: '', jgst: 8, kurs: L.kurse[0].k, name: '', zeitraum: 'jahr', slots: [], themenText: '', regelnAnl: true, erzeugen: true, lehrplanText: ''};
  const weiter = f => setTimeout(f, 60);
  const schritt1 = () => { openForm('Einrichtung · Schritt 1 von 3: Fach und Klasse', [
    {k: 'fach', l: 'Fach', t: 'select', o: [...L.faecher.map(f => [f.k, f.n]), [NEU, 'Anderes Fach …']], full: true},
    {k: 'fachNeu', l: 'Name des neuen Fachs', full: true},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'}, {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, f.n])},
    {k: 'name', l: 'Name der Klasse oder des Kurses (z. B. 8a, Q12 inf1)', full: true, req: 'Bitte einen Namen für die Klasse eintragen, z. B. 8a.'}
  ], d, async v => {
    if (v.fach === NEU && !String(v.fachNeu).trim()) { const el = $('f-fachNeu'); el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true'); el.insertAdjacentHTML('afterend', '<p class="fehl" role="alert">Bitte den Namen des neuen Fachs eintragen.</p>'); el.focus(); return false; }
    Object.assign(d, {fach: v.fach, fachNeu: v.fachNeu, jgst: v.jgst, kurs: v.kurs, name: v.name}); weiter(schritt2);
  }, null, [], 'Weiter');
    const sel = $('f-fach'), feld = $('f-fachNeu')?.parentElement;
    if (sel && feld) { const z = () => { feld.hidden = sel.value !== NEU; }; z(); sel.addEventListener('change', () => { z(); if (!feld.hidden) $('f-fachNeu').focus(); }); }
  };
  const schritt2 = () => openForm('Einrichtung · Schritt 2 von 3: Stundenplan', [
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan (antippen)', t: 'plan', req: 'Bitte mindestens eine Stunde im Stundenplan antippen.'},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'ganzes Schuljahr'], ['hj1', 'nur 1. Halbjahr'], ['hj2', 'nur 2. Halbjahr']], full: true}
  ], d, async v => {
    Object.assign(d, {slots: v.slots, zeitraum: v.zeitraum}); weiter(schritt3);
  }, null, [['Zurück', () => weiter(schritt1)]], 'Weiter');
  const schritt3 = () => {
    openForm('Einrichtung · Schritt 3 von 3: Themen', [
      {k: 'lehrplanText', l: 'Lehrplantext von lehrplanplus.bayern.de: Lernbereiche kopieren und hier einfügen. Er wird für dieses Fach und diese Jahrgangsstufe gespeichert und gilt auch für spätere Klassen.', t: 'area'},
      {k: 'themenText', l: 'Oder deine Themen für diese Klasse: ein Thema pro Zeile, wenn du magst mit Stunden („Bruchrechnen; 12“). Das geht auch später in der Planung.', t: 'area'},
      {k: 'regelnAnl', l: 'Regeln für Leistungsnachweise vorschlagen (falls es für dieses Fach noch keine gibt)', t: 'check', full: true},
      {k: 'erzeugen', l: 'Gleich eine Sequenz erzeugen', t: 'check', full: true}
    ], d, async v => {
      if (String(v.lehrplanText || '').trim() && !parseLehrplan(v.lehrplanText).length) {
        const el = $('f-lehrplanText'); el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true');
        el.insertAdjacentHTML('afterend', '<p class="fehl" role="alert">Keine Lernbereiche gefunden. Der Text muss Zeilen wie „Lernbereich 1: … (ca. 20 Std.)“ enthalten, oder das Feld leer lassen.</p>'); el.focus(); return false;
      }
      const fach = d.fach === NEU ? neuesFach(d.fachNeu, listen().faecher) : listen().faecher.find(f => f.k === d.fach);
      if (d.fach === NEU && !await put('einstellungen', {id: 'listen', ...listen(), faecher: [...listen().faecher, fach]})) return false;
      const kl = {id: newId('k'), sj: ui.sj, name: String(d.name).trim(), fach: fach.k, jgst: Number(d.jgst) || '', kurs: d.kurs, zeitraum: d.zeitraum, slots: d.slots, wechsel: false, slots2: [], notiz: ''};
      if (!await put('klassen', kl)) return false;
      ui.klasse = kl.id;
      if (v.regelnAnl) for (const r of stdRegeln([fach], S.regeln)) await put('regeln', {id: newId('r'), ...r});
      const nl = String(v.lehrplanText || '').trim() ? await lehrplanSpeichern({fach: fach.k, jgst: kl.jgst, kurs: kl.kurs}, v.lehrplanText) : 0;
      const n = (String(v.themenText || '').trim() ? await themenSpeichern(kl, v.themenText) : 0) + nl;
      let meldung = `Klasse ${kl.name} (${fach.n}) angelegt${n ? `, ${n} ${n === 1 ? 'Thema' : 'Themen'} eingetragen` : ''}.`;
      if (v.erzeugen) { const p = erzeugen(kl, cfgFuer(kl)); if (await put('plaene', p)) { delete cfgEdit[kl.id]; meldung += ` Sequenz mit ${p.items.length} Stunden erzeugt.`; } }
      else meldung += ' Als Nächstes in der Planung die Sequenz erzeugen.';
      toast(meldung); location.hash = 'planung';
    }, null, [['Zurück', () => weiter(schritt2)]], 'Fertig');
    dateiLaden($('dlg').querySelector('textarea[name=themenText]'));
    lehrplanHinweis($('dlg').querySelector('form'), () => ({fach: d.fach === NEU ? '' : d.fach, fachName: d.fach === NEU ? String(d.fachNeu || '').trim() : undefined, jgst: Number(d.jgst) || '', kurs: d.kurs}));
  };
  schritt1();
}
