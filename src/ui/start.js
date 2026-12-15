/* Sequenzplaner – Assistent „Klasse anlegen und planen“: Klasse mit Stundenplan, Lehrplan und Themen, Leistungsnachweise, Zusammenfassung.
   Ein Dialog mit vier Schritten, die alle im DOM stehen: Kopf (Fortschritt), Fenster mit dem Gleitstreifen, Fuß.
   Wechsel nur über transform; Wischen folgt dem Finger. Gespeichert wird erst bei „Anlegen und planen“. */
import {neuesFach, parseThemen, stdRegeln} from '../core/fachvorlagen.js';
import {newId, sumL} from '../core/datum.js';
import {istLehrplan, lehrplanLage, lehrplanUebersicht, parseLehrplan} from '../core/lehrplan.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {erzeugen, lnAusAnzahl, regelAus, themenFuer_} from '../core/sequenz.js';
import {klassenSj, stunden} from '../core/stunden.js';
import {S, listen} from '../core/zustand.js';
import {$, app, esc, kLabel, kursName, toast, ui} from './helfer.js';
import {dateiLaden, lehrplanSpeichern, promptKopieren, seqQuellen, seqUebertragen, themenSpeichern} from './einrichtung.js';
import {closeDlg, feldHtml} from './ical.js';
import {nachErzeugen} from './ki.js';
import {cfgEdit, cfgFuer} from './planung.js';
import {put} from './speicher.js';

const NEU = '__neu';
const SCHRITTE = ['Klasse anlegen und planen', 'Lehrplan', 'Leistungsnachweise', 'Fertig'];
const STIFT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1-1 4z"/></svg>';
const anz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const zahl = x => Math.max(0, Math.min(9, Math.round(Number(x)) || 0));
const ln = v => ({sa: zahl(v.sa), ka: zahl(v.ka), ex: zahl(v.ex)});
/* Vorbelegung für Schritt 3: die Regel des Fachs, bei Fächern ohne gespeicherte Regel der Vorschlag daraus */
const vorbelegung = (fach, kl) => ln(regelAus([...S.regeln, ...stdRegeln([fach], S.regeln)], kl));
const grossKurs = n => String(n).charAt(0).toUpperCase() + String(n).slice(1);

/* Fach der Eingabe: vorhandenes aus der Liste oder das neue (Kürzel wie beim Speichern) */
const fachVon = d => d.fach === NEU ? neuesFach(d.fachNeu, listen().faecher) : listen().faecher.find(f => f.k === d.fach);
/* Klassenname: die Jahrgangsstufe steht als fester Vorsatz vor dem Eingabefeld, d.name ist nur der Rest („a“ → „8a“) */
const nameVon = d => `${Number(d.jgst) || ''}${String(d.name ?? '')}`.trim();
/* ungespeicherter Entwurf der Klasse aus dem Zustand; wird erst in speichern() mit Kennung abgelegt */
const entwurf = (d, fach) => ({id: '', sj: ui.sj, name: nameVon(d), fach: fach.k, jgst: Number(d.jgst) || '', kurs: d.kurs, zeitraum: d.zeitraum,
  slots: d.slots, wechsel: !!d.wechsel && d.slots2.length > 0, slots2: d.wechsel ? d.slots2 : [], notiz: ''});
/* gewählte Quelle für „Sequenz einer anderen Klasse übernehmen“: {q, p} oder null */
const quelle = (d, kl) => d.von ? seqQuellen(kl).find(x => x.q.id === d.von) || null : null;

/* Name schon vergeben: im selben Schuljahr gibt es die Klasse mit diesem Namen (Jahrgangsstufe vorn dran) schon */
const namevergeben = (jgst, name) => { const voll = `${Number(jgst) || ''}${String(name ?? '')}`.trim(); return !!voll && klassenSj(ui.sj).some(k => String(k.name).trim() === voll); };
/* Namensfeld rot markieren und die Meldung darunter setzen oder wieder entfernen */
const nameMarkieren = vergeben => {
  const el = $('f-name'); if (!el) return;
  el.classList.toggle('ungueltig', vergeben);
  if (vergeben) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  const next = el.nextElementSibling, hat = !!next?.matches('.fehl');
  if (vergeben && !hat) el.insertAdjacentHTML('afterend', '<p class="fehl" role="alert">Name bereits vergeben</p>');
  else if (!vergeben && hat) next.remove();
};

/* Fehler an einem Feld (oder einer Feldgruppe) und Entfernen bei Eingabe */
const fehlerAn = (el, text) => { el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true'); el.insertAdjacentHTML(el.tagName === 'FIELDSET' ? 'beforeend' : 'afterend', `<p class="fehl" role="alert">${esc(text)}</p>`); };
const fehlerWeg = el => {
  if (!el || !el.classList) return;
  if (el.tagName === 'FIELDSET') el.querySelector(':scope > .fehl')?.remove();
  el.classList.remove('ungueltig'); el.removeAttribute('aria-invalid');
  if (el.nextElementSibling?.matches('.fehl')) el.nextElementSibling.remove();
};

/* Kopf: Schrittanzeige, vier Fortschrittsbalken, Titel und Untertitel, dazu der Fuß-Knopf */
const SKELETT = `<form method="dialog" class="wzform" tabindex="-1">
  <div class="wzkopf">
    <div class="wzz" aria-live="polite"></div>
    <div class="wzbal" role="progressbar" aria-label="Fortschritt" aria-valuemin="1" aria-valuemax="4" aria-valuenow="1"><span></span><span></span><span></span><span></span></div>
    <h3></h3>
    <p class="hint wzuntertitel"></p>
    <button type="button" class="wzabbr" value="x">Abbrechen</button>
  </div>
  <div class="wzfenster"><div class="wzstreifen">${[1, 2, 3, 4].map(n => `<section class="wzschritt" data-n="${n}"></section>`).join('')}</div></div>
  <div class="wzfuss">
    <button type="button" class="btn" data-zurueck>Zurück</button>
    <span class="wzluft"></span>
    <button type="submit" class="btn pri" value="save">Weiter</button>
  </div>
</form>`;

export function startAssistent() {
  const L = listen(), dlg = $('dlg');
  const d = {fach: L.faecher[0].k, fachNeu: '', jgst: 8, kurs: L.kurse[0].k, name: 'a', zeitraum: 'jahr', slots: [], wechsel: false, slots2: [],
    lehrplanText: '', themenText: '', von: '', ln: null, lnFuer: '', erzeugen: ui.kiAuto !== false};
  const spec = {};            /* Felder je Schritt, wie zuletzt gebaut */
  let N = 1, zug = null;

  dlg.className = 'wizard';
  dlg.innerHTML = SKELETT;
  /* offen, bevor gemessen wird: nur im offenen Dialog hat ein Schritt eine Höhe */
  if (!dlg.open) dlg.showModal();
  const form = dlg.querySelector('form'), fenster = dlg.querySelector('.wzfenster'), streifen = dlg.querySelector('.wzstreifen');
  const sek = n => dlg.querySelector(`.wzschritt[data-n="${n}"]`);
  const zurBtn = dlg.querySelector('[data-zurueck]'), weiterBtn = dlg.querySelector('[value=save]');

  /* ---------- Felder je Schritt ---------- */
  const felder1 = () => [
    {k: 'fach', l: 'Fach', t: 'select', o: [...L.faecher.map(f => [f.k, f.n]), [NEU, 'Anderes Fach …']]},
    {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, grossKurs(f.n)])},
    {k: 'fachNeu', l: 'Name des neuen Fachs', full: true},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'},
    {k: 'name', l: 'Name', vor: 'jgst', req: 'Bitte einen Namen für die Klasse eintragen, z. B. a für 8a.'},
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan', t: 'plan', req: 'Bitte mindestens eine Stunde im Stundenplan antippen.', ohnePunkt: true},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'Ganzes Schuljahr'], ['hj1', '1. Halbjahr'], ['hj2', '2. Halbjahr']], full: true},
    {k: 'wechsel', l: 'Ab dem 2. Halbjahr gilt ein anderer Stundenplan', t: 'check', full: true},
    {k: 'slots2', l: 'Stundenplan ab dem 2. Halbjahr', t: 'plan', hide: true, ohnePunkt: true}
  ];
  const felder3 = () => [
    {k: 'sa', l: 'Schulaufgaben im Schuljahr', t: 'num'}, {k: 'ka', l: 'Kurzarbeiten je Halbjahr', t: 'num'}, {k: 'ex', l: 'Stegreifaufgaben je Halbjahr', t: 'num'}
  ];

  /* Schritt 2 hängt an Fach, Stufe und Kursart: Lehrplan da oder nicht */
  const lehrplanLageVon = () => { const kl = entwurf(d, fachVon(d)); return {kl, Q: seqQuellen(kl), lage: lehrplanLage(d.fach === NEU ? [] : themenFuer_(kl))}; };
  const felder2 = (Q, lage) => [
    {k: 'lehrplanText', l: 'Lehrplantext von lehrplanplus.bayern.de: Lernbereiche kopieren und hier einfügen. Er wird für dieses Fach und diese Jahrgangsstufe gespeichert und gilt auch für spätere Klassen.', t: 'area'},
    ...(lage === 'da' && Q.length ? [{k: 'von', t: 'select', full: true, l: 'Sequenzplanung einer bereits geplanten Klasse übernehmen:',
      o: [['', 'Keine, Themen und Leistungsnachweise neu planen'], ...Q.map(({q, p}) => [q.id, `${kLabel(q)} · Jgst. ${q.jgst} · Schuljahr ${sjLabel(q.sj)} (${anz(p.items.length, 'Einheit', 'Einheiten')})`])]}] : []),
    {k: 'themenText', l: lage === 'da' ? 'Eigene Themen dazu (optional)' : 'Themen', t: 'area'}
  ];

  /* Schritt 3: Vorbelegung nach der Fachregel; geänderte Anzahlen bleiben, solange Fach, Stufe und Kursart gleich sind */
  const vorbereiten3 = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), schluessel = `${fach.k}|${kl.jgst}|${kl.kurs}`;
    if (!d.ln || d.lnFuer !== schluessel) { d.ln = vorbelegung(fach, kl); d.lnFuer = schluessel; }
  };

  /* Schritt 4: Zusammenfassung aus dem Zustand */
  const zusammenfassung = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), sj = sjInfo(ui.sj), st = stunden(kl, sj, tage(sj));
    const frei = sumL(st.filter(s => !s.grund)), aus = sumL(st.filter(s => s.grund));
    const lb = String(d.lehrplanText || '').trim() ? parseLehrplan(d.lehrplanText).length : 0, qu = quelle(d, kl);
    const da = lb ? 0 : themenFuer_(kl).filter(istLehrplan).length, eigen = parseThemen(d.themenText).length;
    /* schon gespeicherte eigene Themen der Gruppe plant erzeugen() ebenfalls ein */
    const ge = qu || d.fach === NEU ? 0 : themenFuer_(kl).filter(t => !istLehrplan(t)).length;
    const lns = qu ? [] : lnAusAnzahl(kl, d.ln), zahlT = t => lns.filter(x => x.typ === t).length;
    const eigeneN = eigen + ge, lehrplanN = lb || da;
    const themenZeile = lehrplanN
      ? `Themen aus dem gespeicherten Lehrplan übernommen (${anz(lehrplanN, 'Lernbereich', 'Lernbereiche')})${eigeneN ? `, dazu ${anz(eigeneN, 'eigenes Thema', 'eigene Themen')}` : ''}`
      : eigeneN ? `${anz(eigeneN, 'eigenes Thema', 'eigene Themen')} werden übernommen` : 'Noch keine Themen hinterlegt. Sie lassen sich später in der Planung ergänzen.';
    const lnZeile = qu ? `Sequenz von ${kLabel(qu.q)} übernommen: ${anz(qu.p.items.length, 'Einheit', 'Einheiten')}, die Leistungsnachweise kommen von dort (Termine danach in der Planung prüfen)`
      : [`${zahlT('sa')} Schulaufgaben`, d.ln.ka > 0 ? `${d.ln.ka} ${d.ln.ka === 1 ? 'Kurzarbeit' : 'Kurzarbeiten'} je Halbjahr` : '', `${zahlT('ex')} Stegreifaufgaben (${d.ln.ex} je Halbjahr)`].filter(Boolean).join(', ');
    return {
      info: [
        `Klasse ${kl.name}, ${fach.n}, Jahrgangsstufe ${kl.jgst || '?'}, ${kl.kurs ? kursName(kl.kurs) : 'regulärer Unterricht'}`,
        `${anz(kl.slots.length, 'Wochenstunde', 'Wochenstunden')}, insgesamt ${frei} Unterrichtsstunden im Schuljahr${aus ? `. ${anz(aus, 'Stunde entfällt', 'Stunden entfallen')} durch Feiertage und Termine` : ''}.`,
        themenZeile,
        `Leistungsnachweise: ${lnZeile}`
      ],
      qu, kl, fach
    };
  };

  /* ---------- Aufbau eines Schritts (Werte aus dem Zustand) ---------- */
  const baue = n => {
    const s = sek(n);
    let felder, v = d, vorher = '';
    if (n === 1) { felder = felder1(); v = {...d, slots2: d.slots2.length ? d.slots2 : d.slots}; }
    if (n === 2) {
      const {Q, lage} = lehrplanLageVon();
      felder = felder2(Q, lage);
      vorher = karte2(lage);
    }
    if (n === 3) { vorbereiten3(); felder = felder3(); v = d.ln; vorher = `<p class="hint full wzeinl">Die Anzahl ist nach der Regel für dieses Fach vorbelegt und lässt sich jederzeit anpassen. Die Termine legst du später in der Planung fest.${{hj1: ' Die Klasse läuft nur im 1. Halbjahr: alles hier gilt nur für das 1. Halbjahr.', hj2: ' Die Klasse läuft nur im 2. Halbjahr: alles hier gilt nur für das 2. Halbjahr.'}[d.zeitraum] || ''}</p>`; }
    if (n === 4) { const z = zusammenfassung(); felder = [{k: 'info', t: 'info', l: ''}, ...(app.ki && !z.qu ? [{k: 'erzeugen', l: 'Stundenthemen gleich mit KI formulieren', t: 'check', full: true}] : [])]; v = {...d, info: z.info, erzeugen: d.erzeugen}; vorher = '<p class="hint full wzeinl">Prüfe die Angaben. Mit „Anlegen und planen“ wird die Klasse erstellt.</p>'; }
    spec[n] = felder;
    s.innerHTML = `<div class="gen">${vorher}${felder.map(f => feldHtml(f, v)).join('')}</div>`;
    nachBau(n);
  };

  /* Karte im Schritt 2: Lehrplan vorhanden (Fall B) oder nicht (Fall A) */
  const karte2 = lage => {
    const f = fachVon(d), fn = f?.n || '', jg = Number(d.jgst) || '', kl = entwurf(d, f);
    const u = lehrplanUebersicht(d.fach === NEU ? [] : themenFuer_(kl));
    return lage === 'da'
      ? `<div class="full lpkarte"><div class="wzkarte-kopf"><p class="lpok"><b>✓ Lehrplan für ${esc(fn)}, Jahrgangsstufe ${jg}, ist gespeichert</b></p><button type="button" class="wzstift" data-lpbearb aria-label="Lehrplan bearbeiten" title="Lehrplan bearbeiten">${STIFT}</button></div><p class="hint">Er wird für diese Klasse verwendet.</p><ul class="infol">${u.titel.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`
      : `<div class="full lpkarte"><h4>Noch kein Lehrplan für ${esc(fn)}, Klasse ${jg}</h4><p class="hint">Am schnellsten geht es über lehrplanplus.bayern.de: Text kopieren und hier einfügen. Danach gilt er für alle Klassen dieses Fachs.</p><div class="wzknopfe"><button type="button" class="btn pri sm" data-lpeinf>Lehrplantext einfügen</button> <button type="button" class="btn sm" data-lpprompt>KI-Prompt kopieren</button></div></div>`;
  };

  /* Nach dem Aufbau: Zusatzteile je Schritt */
  const nachBau = n => {
    const s = sek(n);
    if (n === 1) {
      const name = s.querySelector('label[for=f-name]'); name?.insertAdjacentHTML('beforeend', ' <span class="pflicht" aria-hidden="true">*</span>');
      s.querySelector('fieldset[data-k=slots]')?.insertAdjacentHTML('afterend', '<p class="hint full planhinweis"></p>');
      fachNeuZeigen(); planZaehl();
    }
    if (n === 2) {
      const lp = s.querySelector('textarea[name=lehrplanText]').closest('div'), ta = s.querySelector('textarea[name=themenText]');
      lp.hidden = !String(d.lehrplanText || '').trim();
      const da = !!s.querySelector('.lpkarte .lpok'), Q = seqQuellen(entwurf(d, fachVon(d)));
      ta.placeholder = da ? 'Ein Thema pro Zeile, z. B. Projektarbeit; 4 Std.' : 'Ein Thema pro Zeile, z. B. Bruchrechnen; 12 Std.';
      const hin = `<p class="hint wzhinweis">${da ? 'Ein Thema pro Zeile, Stunden in Klammern, etwa Projektarbeit (4 Std.). Später in der Planung ergänzbar.' : 'Mit Stunden in Klammern oder hinter einem Semikolon. Später in der Planung ergänzbar.'}</p>`;
      if (da) ta.insertAdjacentHTML('afterend', hin);
      else { lp.insertAdjacentHTML('afterend', '<div class="wztrenn full"><span>oder</span></div>'); dateiLaden(ta); ta.parentNode.querySelector('label:has([data-datei])')?.classList.add('wzmittig'); ta.insertAdjacentHTML('afterend', hin + '<div class="wztrenn full zweit"><span>oder</span></div>'); }
      const vs = s.querySelector('[name=von]');
      if (vs && Q.length) vs.closest('div').insertAdjacentHTML('afterend', '<p class="hint full" id="vonHinweis" hidden>Die Themen aus dem Feld unten werden als eigene Themen gespeichert. Die Sequenz dieser Klasse kommt aber von der gewählten Klasse.</p>');
      vonHinweis();
    }
    if (n === 3) for (const k of ['sa', 'ka', 'ex']) { const el = s.querySelector(`[name=${k}]`); if (el) Object.assign(el, {min: 0, max: 9, step: 1}); }
  };

  /* ---------- Zustand aus der Eingabe lesen ---------- */
  const lesen = n => {
    const s = sek(n);
    for (const f of spec[n] || []) {
      if (f.t === 'foto' || f.t === 'info') continue;
      if (f.t === 'plan') d[f.k] = [...s.querySelectorAll(`input[name="${f.k}"]:checked`)].map(c => { const [t, st] = c.value.split('-').map(Number); return {tag: t, std: st}; });
      else if (f.t === 'check') { const el = s.querySelector(`[name="${f.k}"]`); if (el) d[f.k] = el.checked; }
      else { const el = s.querySelector(`[name="${f.k}"]`); if (el) d[f.k] = el.value; }
    }
    if (n === 3) d.ln = ln({sa: sek(3).querySelector('[name=sa]')?.value, ka: sek(3).querySelector('[name=ka]')?.value, ex: sek(3).querySelector('[name=ex]')?.value});
  };

  /* ---------- Prüfen eines Schritts vor dem Weiter ---------- */
  const pruefen = n => {
    const s = sek(n);
    s.querySelectorAll('.fehl').forEach(x => x.remove()); s.querySelectorAll('.ungueltig').forEach(x => x.classList.remove('ungueltig'));
    if (n === 1) {
      if (namevergeben(d.jgst, d.name)) { nameMarkieren(true); $('f-name').focus(); return false; }
      if (d.fach === NEU && !String(d.fachNeu).trim()) { fehlerAn($('f-fachNeu'), 'Bitte den Namen des neuen Fachs eintragen.'); $('f-fachNeu').focus(); return false; }
    }
    if (n === 2 && String(d.lehrplanText || '').trim() && !parseLehrplan(d.lehrplanText).length) {
      const ta = s.querySelector('textarea[name=lehrplanText]'); ta.closest('div').hidden = false;
      fehlerAn(ta, 'Keine Lernbereiche gefunden. Der Text muss Zeilen wie „Lernbereich 1: … (ca. 20 Std.)“ enthalten, oder das Feld leer lassen.');
      ta.focus(); return false;
    }
    let erst = null;
    for (const f of spec[n] || []) {
      if (!f.req) continue;
      const leer = f.t === 'plan' ? !(d[f.k] || []).length : !String(d[f.k] ?? '').trim();
      if (!leer) continue;
      const el = f.t === 'plan' ? s.querySelector(`fieldset[data-k=${f.k}]`) : s.querySelector(`[name="${f.k}"]`);
      if (!el) continue;
      fehlerAn(el, typeof f.req === 'string' ? f.req : 'Bitte ausfüllen.');
      erst = erst || el;
    }
    if (erst) { (erst.tagName === 'FIELDSET' ? erst.querySelector('input') : erst).focus?.({preventScroll: true}); erst.scrollIntoView?.({block: 'center'}); return false; }
    return true;
  };

  /* ---------- Kopf, Höhe, Schrittwechsel ---------- */
  const kopfSetzen = n => {
    dlg.querySelector('.wzz').textContent = `Klasse anlegen und planen · Schritt ${n} von 4`;
    dlg.querySelectorAll('.wzbal span').forEach((sp, i) => sp.classList.toggle('an', i < n));
    dlg.querySelector('.wzbal').setAttribute('aria-valuenow', String(n));
    dlg.querySelector('h3').textContent = SCHRITTE[n - 1];
    const u = dlg.querySelector('.wzuntertitel');
    u.textContent = ['Fach, Stufe, Stundenplan und Zeitraum', 'Lehrplan und Themen für diese Klasse', 'Anzahl der Leistungsnachweise und Kurzarbeiten', 'Prüfe die Angaben vor dem Anlegen'][n - 1];
    zurBtn.disabled = n === 1;
    weiterBtn.textContent = n === 4 ? 'Anlegen und planen' : 'Weiter';
  };
  /* Höhe: der höchste Schritt bestimmt die Höhe aller Schritte */
  const groesse = () => {
    let h = 0; for (const s of dlg.querySelectorAll('.wzschritt')) h = Math.max(h, s.offsetHeight);
    fenster.style.height = h + 'px';
  };
  const setzePosition = (n, animiert) => {
    const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
    streifen.style.transition = animiert && !reduziert ? 'transform 340ms cubic-bezier(.2,.7,.2,1)' : 'none';
    streifen.style.transform = `translate3d(${-(n - 1) * 100}%,0,0)`;
    if (animiert && reduziert) { const s = sek(N); s.classList.remove('blende'); void s.offsetWidth; s.classList.add('blende'); }
  };
  /* Schritt wechseln: Ziel frisch aufbauen (Werte kommen aus dem Zustand), dann gleiten */
  const gehe = n => {
    if (n < 1 || n > 4 || n === N) return false;
    N = n;
    baue(n); groesse(); kopfSetzen(n);
    dlg.querySelectorAll('.wzschritt').forEach(s => { s.inert = Number(s.dataset.n) !== n; });
    setzePosition(n, true);
    dlg.scrollTop = 0; /* Kopf bleibt sichtbar, auch wenn der Dialog kleiner als sein Inhalt ist */
    return true;
  };
  /* Nächster und vorheriger Schritt; Sequenz-Übernahme überspringt Schritt 3 */
  const folge = (n, richtung) => richtung > 0 ? (n === 2 && d.von ? 4 : n + 1) : (n === 4 && d.von ? 2 : n - 1);
  const weiterKlick = () => {
    lesen(N);
    if (!pruefen(N)) return false;
    if (N === 4) { anlegen(); return true; }
    return gehe(folge(N, 1));
  };
  const zurueck = () => {
    if (N === 1) return false;
    lesen(N);
    return gehe(folge(N, -1));
  };

  /* ---------- Speichern ---------- */
  const anlegen = async () => {
    if (d.laeuft) return;
    d.laeuft = true;
    try {
      const r = await speichern(d);
      if (r === false) { d.laeuft = false; return; }
      weiterBtn.textContent = 'Angelegt'; weiterBtn.disabled = true;
      await new Promise(res => setTimeout(res, 700)); /* „Angelegt“ kurz sehen lassen */
      closeDlg();
    } catch (e) { d.laeuft = false; throw e; }
  };

  /* ---------- Eingabe-Helfer ---------- */
  function fachNeuZeigen() {
    const sel = sek(1)?.querySelector('[name=fach]'), feld = sek(1)?.querySelector('#f-fachNeu')?.parentElement;
    if (sel && feld) feld.hidden = sel.value !== NEU;
  }
  function planZaehl() {
    const s = sek(1); if (!s) return;
    const n = s.querySelectorAll('input[name=slots][data-plan]:checked').length;
    const h = s.querySelector('.planhinweis'); if (h) h.textContent = `Antippen, um eine Stunde zu setzen. Gewählt: ${n} Wochenstunden.`;
    s.querySelectorAll('.planN').forEach(sp => { sp.textContent = ''; });
    const w = s.querySelector('[name=wechsel]'), fs = s.querySelector('fieldset[data-k=slots2]');
    if (w && fs) fs.hidden = !w.checked;
  }
  function vonHinweis() {
    const s = sek(2); if (!s) return;
    const vs = s.querySelector('[name=von]'), h = s.querySelector('#vonHinweis'), th = s.querySelector('[name=themenText]');
    if (h && vs && th) h.hidden = !(vs.value && th.value.trim());
  }

  /* ---------- Ereignisse (einmal am Formular) ---------- */
  form.addEventListener('submit', ev => { ev.preventDefault(); weiterKlick(); });
  dlg.querySelector('.wzabbr').addEventListener('click', () => closeDlg());
  zurBtn.addEventListener('click', () => zurueck());
  form.addEventListener('click', ev => {
    const t = ev.target;
    if (t.closest('[data-lpeinf],[data-lpbearb]')) { const s = sek(2), ta = s.querySelector('textarea[name=lehrplanText]'); ta.closest('div').hidden = false; ta.focus(); return; }
    const pr = t.closest('[data-lpprompt]');
    if (pr) promptKopieren({fach: d.fach === NEU ? '' : d.fach, fachName: d.fach === NEU ? String(d.fachNeu || '').trim() : undefined, jgst: Number(d.jgst) || '', kurs: d.kurs}, pr);
  });
  form.addEventListener('input', ev => {
    const el = ev.target; fehlerWeg(el);
    if (el.name === 'jgst') { const v = sek(1)?.querySelector('[data-vor="name"]'); if (v) v.textContent = el.value; }
    if (el.name === 'name' || el.name === 'jgst') nameMarkieren(namevergeben(sek(1).querySelector('[name=jgst]').value, sek(1).querySelector('[name=name]').value));
    if (el.name === 'von' || el.name === 'themenText') vonHinweis();
    if (el.dataset.plan) planZaehl();
  });
  form.addEventListener('change', ev => {
    const el = ev.target;
    if (el.name === 'fach') { fachNeuZeigen(); if (el.value === NEU) sek(1).querySelector('#f-fachNeu')?.focus(); }
    if (el.name === 'von') vonHinweis();
    if (el.dataset.plan || el.name === 'wechsel') planZaehl();
  });

  /* Pfeiltasten: nur wenn kein Textfeld den Fokus hat */
  const tasten = ev => {
    if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || !dlg.open) return;
    if (document.activeElement?.matches('input:not([type=checkbox]):not([type=file]),textarea,select')) return;
    ev.preventDefault();
    if (ev.key === 'ArrowRight') weiterKlick(); else zurueck();
  };
  document.addEventListener('keydown', tasten);

  /* Wischen: der Inhalt folgt dem Finger; am Rand des ersten und letzten Schritts nur ein Stück weit */
  fenster.addEventListener('pointerdown', ev => {
    if (ev.button > 0 || ev.target.closest('input,textarea,select,button,label,.plan')) return;
    zug = {x: ev.clientX, y: ev.clientY, t: performance.now(), dx: 0, los: false};
  });
  const bewegen = ev => {
    if (!zug) return;
    const dx = ev.clientX - zug.x, dy = ev.clientY - zug.y;
    if (!zug.los) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { zug = null; return; }
      if (Math.abs(dx) < 10) return;
      zug.los = true; fenster.classList.add('zieht'); streifen.style.transition = 'none';
    }
    let v = dx;
    if ((dx > 0 && N === 1) || (dx < 0 && N === 4)) v = dx * 0.3;
    zug.dx = dx;
    streifen.style.transform = `translate3d(calc(${-(N - 1) * 100}% + ${v}px),0,0)`;
  };
  const loslassen = () => {
    if (!zug) return;
    const z = zug; zug = null; fenster.classList.remove('zieht');
    if (!z.los) return;
    const dt = Math.max(1, performance.now() - z.t), breit = fenster.offsetWidth;
    const weit = Math.abs(z.dx) > breit / 3 || (Math.abs(z.dx) > 30 && Math.abs(z.dx) / dt > 0.5);
    const ok = weit && (z.dx < 0 ? (N < 4 && weiterKlick()) : zurueck());
    if (!ok) setzePosition(N, true);
  };
  window.addEventListener('pointermove', bewegen);
  window.addEventListener('pointerup', loslassen);
  window.addEventListener('pointercancel', loslassen);
  dlg.addEventListener('close', () => {
    document.removeEventListener('keydown', tasten);
    window.removeEventListener('pointermove', bewegen);
    window.removeEventListener('pointerup', loslassen);
    window.removeEventListener('pointercancel', loslassen);
  }, {once: true});

  /* ---------- Aufbau: alle Schritte bauen (für die Höhe), dann öffnen ---------- */
  for (const n of [1, 2, 3, 4]) baue(n);
  groesse(); kopfSetzen(1); N = 1;
  setzePosition(1, false);
  dlg.querySelectorAll('.wzschritt').forEach(s => { s.inert = Number(s.dataset.n) !== 1; });
  form.focus({preventScroll: true});
}

/* Speichern am Ende des Assistenten: Fach, Klasse, Regeln, Lehrplan, eigene Themen, dann die Sequenz
   (neu erzeugt oder von einer anderen Klasse übernommen) */
export async function speichern(d) {
  const L = listen(), fach = fachVon(d);
  if (d.fach === NEU && !await put('einstellungen', {id: 'listen', ...L, faecher: [...L.faecher, fach]})) return false;
  const kl = {...entwurf(d, fach), id: newId('k')};
  if (!await put('klassen', kl)) return false;
  for (const r of stdRegeln([fach], S.regeln)) await put('regeln', {id: newId('r'), ...r});
  const nl = String(d.lehrplanText || '').trim() ? await lehrplanSpeichern({fach: fach.k, jgst: kl.jgst, kurs: kl.kurs}, d.lehrplanText) : 0;
  const n = (String(d.themenText || '').trim() ? await themenSpeichern(kl, d.themenText) : 0) + nl;
  let meldung = `Klasse ${kl.name} (${fach.n}) angelegt${n ? `, ${anz(n, 'Thema', 'Themen')} eingetragen` : ''}.`;
  const qu = quelle(d, kl);
  /* Schritt 3: weichen die Anzahlen von der Vorbelegung ab, gelten sie (nicht mehr die Regel); sonst folgt die Planung weiter der Regel */
  if (!qu && d.ln && JSON.stringify(ln(d.ln)) !== JSON.stringify(vorbelegung(fach, kl))) { const c = cfgFuer(kl); c.ln = lnAusAnzahl(kl, ln(d.ln)); c.lnAuto = false; }
  const p = qu ? seqUebertragen(qu.q, qu.p, kl, {ziele: true, ha: false}) : erzeugen(kl, cfgFuer(kl));
  if (await put('plaene', p)) {
    delete cfgEdit[kl.id];
    meldung += qu ? ` Sequenz von ${kLabel(qu.q)} übernommen: ${anz(p.items.length, 'Einheit', 'Einheiten')}. Termine der Leistungsnachweise bitte prüfen.` : ` Sequenz mit ${p.items.length} Stunden erzeugt.`;
    /* KI-Schritt samt Lehrplan-Check nur auf Wunsch und nur mit gespeichertem Plan; ohne KI bleibt die Zusammenfassung oben stehen (der Check würde sie ersetzen) */
    if (app.ki && d.erzeugen && !qu) setTimeout(() => nachErzeugen(kl, true), 60);
  }
  toast(meldung);
  ui.klasse = kl.id; location.hash = 'planung';
}
