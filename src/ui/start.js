/* Sequenzplaner – Assistent „Klasse anlegen und planen“: Klasse mit Stundenplan, Lehrplan und Themen, Leistungsnachweise, Zusammenfassung.
   Jeder Schritt ist ein Dialog mit „Zurück“; gespeichert wird erst bei „Anlegen und planen“, „Abbrechen“ hinterlässt nichts. */
import {neuesFach, parseThemen, stdRegeln} from '../core/fachvorlagen.js';
import {newId, sumL} from '../core/datum.js';
import {eigeneAlsLehrplan, istLehrplan, lehrplanLage, lpSchluessel, parseLehrplan} from '../core/lehrplan.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {erzeugen, lnAusAnzahl, regelAus, themenFuer_} from '../core/sequenz.js';
import {stunden} from '../core/stunden.js';
import {S, listen} from '../core/zustand.js';
import {$, app, kLabel, kursName, toast, ui} from './helfer.js';
import {dateiLaden, lehrplanHinweis, lehrplanSpeichern, seqQuellen, seqUebertragen, themenSpeichern} from './einrichtung.js';
import {openForm} from './ical.js';
import {nachErzeugen} from './ki.js';
import {cfgEdit, cfgFuer} from './planung.js';
import {put} from './speicher.js';

const NEU = '__neu', TITEL = 'Klasse anlegen und planen · Schritt ';
const weiter = f => setTimeout(f, 60);
const anz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const zahl = x => Math.max(0, Math.min(9, Math.round(Number(x)) || 0));
const ln = v => ({sa: zahl(v.sa), ka: zahl(v.ka), ex: zahl(v.ex)});
/* Vorbelegung für Schritt 3: die Regel des Fachs, bei Fächern ohne gespeicherte Regel der Vorschlag daraus */
const vorbelegung = (fach, kl) => ln(regelAus([...S.regeln, ...stdRegeln([fach], S.regeln)], kl));

/* Fach der Eingabe: vorhandenes aus der Liste oder das neue (Kürzel wie beim Speichern) */
const fachVon = d => d.fach === NEU ? neuesFach(d.fachNeu, listen().faecher) : listen().faecher.find(f => f.k === d.fach);
/* Klassenname: die Jahrgangsstufe steht als fester Vorsatz vor dem Eingabefeld, d.name ist nur der Rest („a“ → „8a“) */
const nameVon = d => `${Number(d.jgst) || ''}${String(d.name ?? '')}`.trim();
/* ungespeicherter Entwurf der Klasse aus dem Zustand; wird erst in speichern() mit Kennung abgelegt */
const entwurf = (d, fach) => ({id: '', sj: ui.sj, name: nameVon(d), fach: fach.k, jgst: Number(d.jgst) || '', kurs: d.kurs, zeitraum: d.zeitraum,
  slots: d.slots, wechsel: !!d.wechsel && d.slots2.length > 0, slots2: d.wechsel ? d.slots2 : [], notiz: ''});
/* Lehrplangruppe (Fach, Stufe, Kursart) der Klasse; „Als Lehrplan übernehmen“ ist nur für genau diese Gruppe vorgemerkt */
const gruppe = kl => lpSchluessel({fach: kl.fach, jgst: kl.jgst, kurs: kl.kurs});
/* gewählte Quelle für „Sequenz einer anderen Klasse übernehmen“: {q, p} oder null */
const quelle = (d, kl) => d.von ? seqQuellen(kl).find(x => x.q.id === d.von) || null : null;

/* Felder des offenen Dialogs in den Zustand übernehmen (für „Zurück“, damit nichts verloren geht) */
function lies(d, felder) {
  const f = $('dlg').querySelector('form'); if (!f) return;
  for (const x of felder) {
    if (x.t === 'plan') d[x.k] = [...f.querySelectorAll(`input[name="${x.k}"]:checked`)].map(c => { const [tag, std] = c.value.split('-').map(Number); return {tag, std}; });
    else if (x.t === 'check') { if (f.elements[x.k]) d[x.k] = f.elements[x.k].checked; }
    else if (f.elements[x.k]) d[x.k] = f.elements[x.k].value;
  }
}
const feldFehler = (id, text) => {
  const el = $(id); el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true');
  el.insertAdjacentHTML('afterend', `<p class="fehl" role="alert">${text}</p>`); el.focus();
};

export function startAssistent() {
  const L = listen(), d = {fach: L.faecher[0].k, fachNeu: '', jgst: 8, kurs: L.kurse[0].k, name: '', zeitraum: 'jahr', slots: [], wechsel: false, slots2: [],
    lehrplanText: '', themenText: '', von: '', eigeneWandeln: '', ln: null, lnFuer: '', erzeugen: ui.kiAuto !== false};

  const felder1 = [
    {k: 'fach', l: 'Fach', t: 'select', o: [...L.faecher.map(f => [f.k, f.n]), [NEU, 'Anderes Fach …']], full: true},
    {k: 'fachNeu', l: 'Name des neuen Fachs', full: true},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'}, {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, f.n])},
    {k: 'name', l: 'Name der Klasse oder des Kurses (z. B. a für 8a)', full: true, vor: 'jgst', req: 'Bitte einen Namen für die Klasse eintragen, z. B. a für 8a.'},
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan (antippen)', t: 'plan', req: 'Bitte mindestens eine Stunde im Stundenplan antippen.'},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'ganzes Schuljahr'], ['hj1', 'nur 1. Halbjahr'], ['hj2', 'nur 2. Halbjahr']], full: true},
    {k: 'wechsel', l: 'Ab dem 2. Halbjahr gilt ein anderer Stundenplan', t: 'check', full: true},
    {k: 'slots2', l: 'Stundenplan ab dem 2. Halbjahr', t: 'plan', hide: true}
  ];
  const schritt1 = () => {
    openForm(TITEL + '1 von 4: Klasse', felder1, {...d, slots2: d.slots2.length ? d.slots2 : d.slots}, async v => {
      if (v.fach === NEU && !String(v.fachNeu).trim()) { feldFehler('f-fachNeu', 'Bitte den Namen des neuen Fachs eintragen.'); return false; }
      Object.assign(d, {fach: v.fach, fachNeu: v.fachNeu, jgst: v.jgst, kurs: v.kurs, name: v.name, slots: v.slots, zeitraum: v.zeitraum, wechsel: v.wechsel, slots2: v.slots2});
      weiter(schritt2);
    }, null, [], 'Weiter');
    const sel = $('f-fach'), feld = $('f-fachNeu')?.parentElement;
    if (sel && feld) { const z = () => { feld.hidden = sel.value !== NEU; }; z(); sel.addEventListener('change', () => { z(); if (!feld.hidden) $('f-fachNeu').focus(); }); }
  };

  /* Schritt 2 passt sich an: Lehrplan da, nur eigene Themen oder nichts (Box von lehrplanHinweis); Sequenz übernehmen nur, wenn es eine Quelle gibt */
  const schritt2 = () => {
    const kl = entwurf(d, fachVon(d)), Q = seqQuellen(kl), lage = lehrplanLage(d.fach === NEU ? [] : themenFuer_(kl));
    if (d.von && !Q.some(x => x.q.id === d.von)) d.von = '';
    const felder2 = [
      {k: 'lehrplanText', l: 'Lehrplantext von lehrplanplus.bayern.de: Lernbereiche kopieren und hier einfügen. Er wird für dieses Fach und diese Jahrgangsstufe gespeichert und gilt auch für spätere Klassen.', t: 'area'},
      ...(Q.length ? [{k: 'von', t: 'select', full: true, l: `${lage === 'da' ? 'Stattdessen' : 'Oder'} die Sequenz einer anderen Klasse übernehmen, z. B. von der Parallelklasse oder aus dem letzten Schuljahr. Themen und Leistungsnachweise kommen dann von dort.`,
        o: [['', 'keine, Themen und Leistungsnachweise neu planen'], ...Q.map(({q, p}) => [q.id, `${kLabel(q)} · Jgst. ${q.jgst} · Schuljahr ${sjLabel(q.sj)} (${anz(p.items.length, 'Einheit', 'Einheiten')})`])]}] : []),
      {k: 'themenText', l: `${lage === 'fehlt' ? 'Oder Themen selbst eintragen' : 'Eigene Themen dazu (optional)'}: ein Thema pro Zeile, wenn du magst mit Stunden („Bruchrechnen; 12“). Das geht auch später in der Planung.`, t: 'area'}
    ];
    openForm(TITEL + '2 von 4: Lehrplan', felder2, d, async v => {
      if (String(v.lehrplanText || '').trim() && !parseLehrplan(v.lehrplanText).length) {
        $('f-lehrplanText').closest('div').hidden = false;
        feldFehler('f-lehrplanText', 'Keine Lernbereiche gefunden. Der Text muss Zeilen wie „Lernbereich 1: … (ca. 20 Std.)“ enthalten, oder das Feld leer lassen.'); return false;
      }
      Object.assign(d, {lehrplanText: v.lehrplanText, themenText: v.themenText, von: v.von || ''});
      weiter(d.von ? schritt4 : schritt3); /* übernommene Sequenz bringt ihre Leistungsnachweise mit: Schritt 3 entfällt */
    }, null, [['Zurück', () => { lies(d, felder2); weiter(schritt1); }]], 'Weiter');
    dateiLaden($('dlg').querySelector('textarea[name=themenText]'));
    /* Mit übernommener Sequenz werden eingetippte Themen nur als eigene Themen gespeichert, sie fließen nicht in den Plan dieser Klasse */
    const vs = $('f-von'), th = $('dlg').querySelector('textarea[name=themenText]');
    if (vs) {
      const hin = document.createElement('p'); hin.id = 'vonHinweis'; hin.className = 'hint full';
      hin.textContent = 'Die Themen aus dem Feld unten werden als eigene Themen gespeichert. Die Sequenz dieser Klasse kommt aber von der gewählten Klasse.';
      vs.parentElement.after(hin);
      const z = () => { hin.hidden = !(vs.value && th.value.trim()); }; z();
      for (const ev of ['input', 'change']) $('dlg').querySelector('form').addEventListener(ev, z);
    }
    lehrplanHinweis($('dlg').querySelector('form'), () => ({fach: d.fach === NEU ? '' : d.fach, fachName: d.fach === NEU ? String(d.fachNeu || '').trim() : undefined, jgst: Number(d.jgst) || '', kurs: d.kurs}),
      {vormerken: {ist: () => d.eigeneWandeln === gruppe(kl), setzen: an => { d.eigeneWandeln = an ? gruppe(kl) : ''; }}});
  };

  const felder3 = [
    {k: 'hinweis', t: 'info', l: 'Vorschlag nach der Regel für dieses Fach. Ändere die Zahlen, wenn deine Klasse anders plant.'},
    {k: 'sa', l: 'Schulaufgaben im Schuljahr', t: 'num'}, {k: 'ka', l: 'Kurzarbeiten je Halbjahr', t: 'num'}, {k: 'ex', l: 'Stegreifaufgaben je Halbjahr', t: 'num'}
  ];
  const schritt3 = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), schluessel = `${fach.k}|${kl.jgst}|${kl.kurs}`;
    /* Vorbelegung nach der Fachregel; geänderte Anzahlen bleiben, solange Fach, Stufe und Kursart gleich sind */
    if (!d.ln || d.lnFuer !== schluessel) { d.ln = vorbelegung(fach, kl); d.lnFuer = schluessel; }
    const hj = {hj1: '1. Halbjahr', hj2: '2. Halbjahr'}[d.zeitraum];
    const hinweis = ['Die Termine legst du später in der Planung fest.', ...(hj ? [`Die Klasse läuft nur im ${hj}: alles hier gilt nur für das ${hj}.`] : [])];
    openForm(TITEL + '3 von 4: Leistungsnachweise', felder3, {...d.ln, hinweis}, async v => { d.ln = ln(v); weiter(schritt4); },
      null, [['Zurück', () => { const x = {}; lies(x, felder3.slice(1)); d.ln = ln(x); weiter(schritt2); }]], 'Weiter');
    for (const k of ['sa', 'ka', 'ex']) { const el = $('f-' + k); if (el) Object.assign(el, {min: 0, max: 9, step: 1}); }
  };

  const schritt4 = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), sj = sjInfo(ui.sj), st = stunden(kl, sj, tage(sj));
    const frei = sumL(st.filter(s => !s.grund)), aus = sumL(st.filter(s => s.grund));
    const lb = String(d.lehrplanText || '').trim() ? parseLehrplan(d.lehrplanText).length : 0, qu = quelle(d, kl);
    const da = lb ? 0 : themenFuer_(kl).filter(istLehrplan).length, eigen = parseThemen(d.themenText).length;
    const wa = !lb && d.eigeneWandeln === gruppe(kl) ? eigeneAlsLehrplan(S.themen, gruppe(kl)).length : 0;
    /* schon gespeicherte eigene Themen der Gruppe plant erzeugen() ebenfalls ein (außer sie werden gerade als Lehrplan übernommen) */
    const ge = wa || qu || d.fach === NEU ? 0 : themenFuer_(kl).filter(t => !istLehrplan(t)).length;
    const lns = qu ? [] : lnAusAnzahl(kl, d.ln), zahlT = t => lns.filter(x => x.typ === t).length;
    const lnT = [anz(zahlT('sa'), 'Schulaufgabe', 'Schulaufgaben'), anz(zahlT('ka'), 'Kurzarbeit', 'Kurzarbeiten'), anz(zahlT('ex'), 'Stegreifaufgabe', 'Stegreifaufgaben')].filter(x => !x.startsWith('0 '));
    const themenT = [lb ? `Lehrplan: ${anz(lb, 'Lernbereich', 'Lernbereiche')} aus dem eingefügten Text` : da ? `Lehrplan: ${anz(da, 'Lernbereich', 'Lernbereiche')} (schon gespeichert)` : '',
      wa ? `Lehrplan: ${anz(wa, 'eigenes Thema wird', 'eigene Themen werden')} als Lehrplan übernommen` : '',
      ge ? `${lb || da ? 'dazu ' : ''}${anz(ge, 'selbst eingetragenes Thema', 'selbst eingetragene Themen')} (schon gespeichert)` : '',
      eigen ? anz(eigen, 'eigenes Thema', 'eigene Themen') : ''].filter(Boolean);
    const info = [
      `${kl.name} · ${fach.n} · Jahrgangsstufe ${kl.jgst || '?'}${kl.kurs ? ' · ' + kursName(kl.kurs) : ''}`,
      `${anz(kl.slots.length, 'Wochenstunde', 'Wochenstunden')}: ${frei} Stunden verfügbar${aus ? `, ${aus} fallen durch Feiertage und Termine aus` : ''}`,
      themenT.length ? themenT.join(' · ') : 'Noch keine Themen. Du kannst sie später in der Planung eintragen.',
      qu ? `Sequenz von ${kLabel(qu.q)} übernommen: ${anz(qu.p.items.length, 'Einheit', 'Einheiten')}, die Leistungsnachweise kommen von dort (Termine danach in der Planung prüfen)`
        : `Leistungsnachweise: ${lnT.length ? lnT.join(', ') : 'keine'}`
    ];
    const felder4 = [{k: 'info', t: 'info', l: 'Das wird angelegt:'}, ...(app.ki && !qu ? [{k: 'erzeugen', l: 'Stundenthemen gleich mit KI formulieren', t: 'check', full: true}] : [])];
    openForm(TITEL + '4 von 4: Fertig', felder4, {info, erzeugen: d.erzeugen}, async v => {
      /* der Dialog bleibt offen, solange gespeichert wird: ein zweiter Klick darf nichts doppelt anlegen */
      if (d.laeuft) return false;
      d.laeuft = true;
      try {
        if (app.ki) d.erzeugen = v.erzeugen;
        const r = await speichern(d);
        if (r === false) d.laeuft = false;
        return r;
      } catch (e) { d.laeuft = false; throw e; }
    }, null, [['Zurück', () => { lies(d, felder4.slice(1)); weiter(d.von ? schritt2 : schritt3); }]], 'Anlegen und planen');
  };
  schritt1();
}

/* Speichern am Ende des Assistenten: Fach, Klasse, Regeln, vorgemerkte Übernahme als Lehrplan, Lehrplan, eigene Themen, dann die Sequenz
   (neu erzeugt oder von einer anderen Klasse übernommen) */
export async function speichern(d) {
  const L = listen(), fach = fachVon(d);
  if (d.fach === NEU && !await put('einstellungen', {id: 'listen', ...L, faecher: [...L.faecher, fach]})) return false;
  const kl = {...entwurf(d, fach), id: newId('k')};
  if (!await put('klassen', kl)) return false;
  for (const r of stdRegeln([fach], S.regeln)) await put('regeln', {id: newId('r'), ...r});
  /* „Als Lehrplan übernehmen“ aus Schritt 2 erst jetzt; ein eingefügter Lehrplantext hat Vorrang */
  let gewandelt = 0;
  if (!String(d.lehrplanText || '').trim() && d.eigeneWandeln && d.eigeneWandeln === gruppe(kl)) {
    for (const t of eigeneAlsLehrplan(S.themen, gruppe(kl))) if (await put('themen', t)) gewandelt++;
    for (const x in cfgEdit) delete cfgEdit[x];
  }
  const nl = String(d.lehrplanText || '').trim() ? await lehrplanSpeichern({fach: fach.k, jgst: kl.jgst, kurs: kl.kurs}, d.lehrplanText) : 0;
  const n = (String(d.themenText || '').trim() ? await themenSpeichern(kl, d.themenText) : 0) + nl;
  let meldung = `Klasse ${kl.name} (${fach.n}) angelegt${n ? `, ${anz(n, 'Thema', 'Themen')} eingetragen` : ''}${gewandelt ? `, ${anz(gewandelt, 'eigenes Thema', 'eigene Themen')} als Lehrplan übernommen` : ''}.`;
  const qu = quelle(d, kl);
  /* Schritt 3: weichen die Anzahlen von der Vorbelegung ab, gelten sie (nicht mehr die Regel); sonst folgt die Planung weiter der Regel */
  if (!qu && d.ln && JSON.stringify(ln(d.ln)) !== JSON.stringify(vorbelegung(fach, kl))) { const c = cfgFuer(kl); c.ln = lnAusAnzahl(kl, ln(d.ln)); c.lnAuto = false; }
  const p = qu ? seqUebertragen(qu.q, qu.p, kl, {ziele: true, ha: false}) : erzeugen(kl, cfgFuer(kl));
  if (await put('plaene', p)) {
    delete cfgEdit[kl.id];
    meldung += qu ? ` Sequenz von ${kLabel(qu.q)} übernommen: ${anz(p.items.length, 'Einheit', 'Einheiten')}. Termine der Leistungsnachweise bitte prüfen.` : ` Sequenz mit ${p.items.length} Stunden erzeugt.`;
    /* KI-Schritt samt Lehrplan-Check nur auf Wunsch und nur mit gespeichertem Plan; ohne KI bleibt die Zusammenfassung oben stehen (der Check würde sie ersetzen) */
    if (app.ki && d.erzeugen && !qu) weiter(() => nachErzeugen(kl, true));
  }
  toast(meldung);
  ui.klasse = kl.id; location.hash = 'planung';
}
