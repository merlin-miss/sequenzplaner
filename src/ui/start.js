/* Sequenzplaner – Assistent „Klasse anlegen und planen“: Klasse mit Stundenplan, Lehrplan und Themen, Leistungsnachweise, Zusammenfassung.
   Vier Schritte in einem Dialog: gemeinsamer Kopf mit Fortschritt, Inhalt je Schritt, Fuß mit Zurück und Weiter.
   Gespeichert wird erst bei „Anlegen und planen“, „Abbrechen“ hinterlässt nichts. */
import {neuesFach, parseThemen, stdRegeln} from '../core/fachvorlagen.js';
import {newId, sumL} from '../core/datum.js';
import {istLehrplan, lehrplanLage, lehrplanUebersicht, parseLehrplan} from '../core/lehrplan.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {erzeugen, lnAusAnzahl, regelAus, themenFuer_} from '../core/sequenz.js';
import {klassenSj, stunden} from '../core/stunden.js';
import {S, listen} from '../core/zustand.js';
import {$, app, esc, kLabel, kursName, toast, ui} from './helfer.js';
import {dateiLaden, lehrplanSpeichern, promptKopieren, seqQuellen, seqUebertragen, themenSpeichern} from './einrichtung.js';
import {openForm} from './ical.js';
import {nachErzeugen} from './ki.js';
import {cfgEdit, cfgFuer} from './planung.js';
import {put} from './speicher.js';

const NEU = '__neu';
const SCHRITTE = ['Klasse anlegen und planen', 'Lehrplan', 'Leistungsnachweise', 'Fertig'];
const STIFT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1-1 4z"/></svg>';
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

/* Zustand des Assistenten: Richtung der letzten Bewegung (für das Gleiten) und größte bisher gemessene Höhe */
const wz = {richtung: 1, hoehe: 0};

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

/* Kopf: Schrittanzeige (für Screenreader angesagt), vier Fortschrittsbalken, Schritttitel, im ersten Schritt der Untertitel */
const kopf = (n, untertitel = '') => `<div class="wzkopf">
  <div class="wzz" aria-live="polite">Klasse anlegen und planen · Schritt ${n} von 4</div>
  <div class="wzbal" role="progressbar" aria-label="Fortschritt" aria-valuemin="1" aria-valuemax="4" aria-valuenow="${n}">${[1, 2, 3, 4].map(i => `<span${i <= n ? ' class="an"' : ''}></span>`).join('')}</div>
  <h3>${SCHRITTE[n - 1]}</h3>${untertitel ? `<p class="hint wzuntertitel">${untertitel}</p>` : ''}</div>`;

/* Ein Schritt: openForm baut die Felder, hier kommen Kopf, Fuß, Gleiten und die feste Höhe dazu.
   Der Fuß sind die Knöpfe von openForm, nur angeordnet: Zurück links, Weiter rechts; Abbrechen wandert in die Kopfzeile. */
function schritt(n, felder, val, onWeiter, zurueck, o = {}) {
  const weiterL = o.weiterL || 'Weiter';
  openForm('', felder, val, async v => { wz.richtung = 1; return onWeiter(v); }, null,
    zurueck ? [['Zurück', () => { wz.richtung = -1; zurueck(); }]] : [], weiterL);
  const dlg = $('dlg'), form = dlg.querySelector('form');
  dlg.dataset.wizard = '1';
  form.classList.add('wzform');
  form.querySelector('h3').outerHTML = kopf(n, o.untertitel);
  const acts = form.querySelector('.acts'), weiterK = form.querySelector('[value=save]'), abbrechen = form.querySelector('[value=x]');
  let zurueckK = form.querySelector('[value=extra0]');
  if (!zurueckK) { zurueckK = document.createElement('button'); zurueckK.type = 'button'; zurueckK.textContent = 'Zurück'; zurueckK.disabled = true; }
  zurueckK.className = 'btn';
  acts.classList.add('wzfuss');
  acts.prepend(zurueckK);
  weiterK.textContent = weiterL;
  acts.insertBefore(Object.assign(document.createElement('span'), {className: 'wzluft'}), weiterK);
  abbrechen.className = 'wzabbr'; abbrechen.textContent = 'Abbrechen';
  form.querySelector('.wzkopf').append(abbrechen);
  form.querySelector('.gen').classList.add(wz.richtung > 0 ? 'wzvor' : 'wzzurueck');
  o.nachRender?.(form);
  /* die Höhe bleibt über alle Schritte gleich: die größte gemessene Höhe ist die Mindesthöhe */
  form.style.minHeight = '';
  wz.hoehe = Math.max(wz.hoehe, form.offsetHeight);
  form.style.minHeight = wz.hoehe + 'px';
  /* der Fokus liegt auf der Überschrift: sonst landet er im ersten Auswahlfeld, und die Pfeiltasten wären dort belegt */
  const h = form.querySelector('.wzkopf h3'); h.tabIndex = -1; h.focus({preventScroll: true});
}

/* Wischen und Pfeiltasten gehen durch die Schritte; in Textfeldern und Auswahllisten bleiben die Tasten bei sich.
   Einmal eingerichtet: die Schritte sind nur wahr, solange der Assistent offen ist (dataset.wizard). */
let bedienungDa = false;
function bedienungEinrichten() {
  if (bedienungDa) return; bedienungDa = true;
  const dlg = $('dlg'), textfeld = 'input[type=text],input[type=number],input[type=date],textarea,select';
  let start = null;
  const nav = r => { if (!dlg.dataset.wizard) return; const b = dlg.querySelector(r > 0 ? '.wzfuss [value=save]' : '.wzfuss [value=extra0]'); if (b && !b.disabled) b.click(); };
  dlg.addEventListener('pointerdown', ev => { start = dlg.dataset.wizard && !ev.target.closest(`${textfeld},.plan`) ? {x: ev.clientX, y: ev.clientY} : null; });
  dlg.addEventListener('pointerup', ev => {
    if (!start) return; const dx = ev.clientX - start.x, dy = ev.clientY - start.y; start = null;
    if (Math.abs(dx) >= 60 && Math.abs(dx) > 2 * Math.abs(dy)) nav(dx < 0 ? 1 : -1);
  });
  dlg.addEventListener('pointercancel', () => { start = null; });
  document.addEventListener('keydown', ev => {
    if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || !dlg.open || !dlg.dataset.wizard) return;
    if (document.activeElement?.matches(textfeld)) return;
    ev.preventDefault(); nav(ev.key === 'ArrowRight' ? 1 : -1);
  });
  dlg.addEventListener('close', () => { delete dlg.dataset.wizard; });
}

export function startAssistent() {
  bedienungEinrichten(); wz.hoehe = 0; wz.richtung = 1;
  const L = listen(), d = {fach: L.faecher[0].k, fachNeu: '', jgst: 8, kurs: L.kurse[0].k, name: 'a', zeitraum: 'jahr', slots: [], wechsel: false, slots2: [],
    lehrplanText: '', themenText: '', von: '', ln: null, lnFuer: '', erzeugen: ui.kiAuto !== false};

  /* Schritt 1: Fach und Kursart, dann Jahrgangsstufe und Name (der Vorsatz zeigt die Stufe) */
  const felder1 = [
    {k: 'fach', l: 'Fach', t: 'select', o: [...L.faecher.map(f => [f.k, f.n]), [NEU, 'Anderes Fach …']]},
    {k: 'kurs', l: 'Kursart', t: 'select', o: L.kurse.map(f => [f.k, f.n])},
    {k: 'fachNeu', l: 'Name des neuen Fachs', full: true},
    {k: 'jgst', l: 'Jahrgangsstufe', t: 'num'},
    {k: 'name', l: 'Name der Klasse oder des Kurses (z. B. a für 8a)', vor: 'jgst', req: 'Bitte einen Namen für die Klasse eintragen, z. B. a für 8a.'},
    {k: 'foto', t: 'foto', ziel: 'slots', l: 'Die KI liest deinen Stundenplan (Foto oder Screenshot) und kreuzt die Stunden dieser Klasse unten an.'},
    {k: 'slots', l: 'Stunden im Stundenplan (antippen)', t: 'plan', req: 'Bitte mindestens eine Stunde im Stundenplan antippen.'},
    {k: 'zeitraum', l: 'Zeitraum', t: 'select', o: [['jahr', 'ganzes Schuljahr'], ['hj1', 'nur 1. Halbjahr'], ['hj2', 'nur 2. Halbjahr']], full: true},
    {k: 'wechsel', l: 'Ab dem 2. Halbjahr gilt ein anderer Stundenplan', t: 'check', full: true},
    {k: 'slots2', l: 'Stundenplan ab dem 2. Halbjahr', t: 'plan', hide: true}
  ];
  const schritt1 = () => {
    schritt(1, felder1, {...d, slots2: d.slots2.length ? d.slots2 : d.slots}, async v => {
      if (namevergeben(v.jgst, v.name)) { nameMarkieren(true); $('f-name').focus(); return false; }
      if (v.fach === NEU && !String(v.fachNeu).trim()) { feldFehler('f-fachNeu', 'Bitte den Namen des neuen Fachs eintragen.'); return false; }
      Object.assign(d, {fach: v.fach, fachNeu: v.fachNeu, jgst: v.jgst, kurs: v.kurs, name: v.name, slots: v.slots, zeitraum: v.zeitraum, wechsel: v.wechsel, slots2: v.slots2});
      weiter(schritt2);
    }, null, {untertitel: 'Fach, Stufe, Stundenplan und Zeitraum', nachRender: form => {
      /* der Name wird beim Tippen und bei der Stufe gleich geprüft */
      form.addEventListener('input', ev => { if (ev.target.name === 'name' || ev.target.name === 'jgst') nameMarkieren(namevergeben(form.elements.jgst.value, form.elements.name.value)); });
      const sel = form.querySelector('#f-fach'), feld = form.querySelector('#f-fachNeu')?.parentElement;
      if (sel && feld) { const z = () => { feld.hidden = sel.value !== NEU; }; z(); sel.addEventListener('change', () => { z(); if (!feld.hidden) $('f-fachNeu').focus(); }); }
    }});
  };

  /* Schritt 2: Lehrplan. Fall A: noch keiner gespeichert. Fall B: einer ist für Fach und Stufe schon da. */
  const schritt2 = () => {
    const f = fachVon(d), kl = entwurf(d, f), Q = seqQuellen(kl), lage = lehrplanLage(d.fach === NEU ? [] : themenFuer_(kl));
    if (d.von && !Q.some(x => x.q.id === d.von)) d.von = '';
    const da = lage === 'da', felder2 = [
      {k: 'lehrplanText', l: 'Lehrplantext von lehrplanplus.bayern.de: Lernbereiche kopieren und hier einfügen. Er wird für dieses Fach und diese Jahrgangsstufe gespeichert und gilt auch für spätere Klassen.', t: 'area'},
      ...(Q.length ? [{k: 'von', t: 'select', full: true, l: da ? 'Sequenzplanung einer bereits geplanten Klasse übernehmen:' : 'Oder die Sequenz einer bereits geplanten Klasse übernehmen:',
        o: [['', 'Keine, Themen und Leistungsnachweise neu planen'], ...Q.map(({q, p}) => [q.id, `${kLabel(q)} · Jgst. ${q.jgst} · Schuljahr ${sjLabel(q.sj)} (${anz(p.items.length, 'Einheit', 'Einheiten')})`])]}] : []),
      {k: 'themenText', l: da ? 'Eigene Themen dazu (optional)' : 'Themen', t: 'area'}
    ];
    if (!Q.length) d.von = '';
    schritt(2, felder2, d, async v => {
      if (String(v.lehrplanText || '').trim() && !parseLehrplan(v.lehrplanText).length) {
        $('f-lehrplanText').closest('div').hidden = false;
        feldFehler('f-lehrplanText', 'Keine Lernbereiche gefunden. Der Text muss Zeilen wie „Lernbereich 1: … (ca. 20 Std.)“ enthalten, oder das Feld leer lassen.'); return false;
      }
      Object.assign(d, {lehrplanText: v.lehrplanText, themenText: v.themenText, von: v.von || ''});
      weiter(d.von ? schritt4 : schritt3); /* übernommene Sequenz bringt ihre Leistungsnachweise mit: Schritt 3 entfällt */
    }, () => { lies(d, felder2); weiter(schritt1); }, {nachRender: form => {
      const lp = form.querySelector('textarea[name=lehrplanText]').closest('div'), ta = form.querySelector('textarea[name=themenText]');
      const fn = f?.n || '', jg = Number(d.jgst) || '', u = lehrplanUebersicht(d.fach === NEU ? [] : themenFuer_(kl));
      lp.hidden = !String(d.lehrplanText || '').trim();
      /* Lehrplan da: Karte mit den Lernbereichen und Stift zum Ändern; sonst Karte mit den zwei Wegen */
      const karte = da
        ? `<div class="full lpkarte"><div class="wzkarte-kopf"><p class="lpok"><b>✓ Lehrplan für ${esc(fn)}, Jahrgangsstufe ${jg}, ist gespeichert</b></p><button type="button" class="wzstift" data-lpbearb aria-label="Lehrplan bearbeiten" title="Lehrplan bearbeiten">${STIFT}</button></div><p class="hint">Er wird für diese Klasse verwendet.</p><ul class="infol">${u.titel.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`
        : `<div class="full lpkarte"><h4>Noch kein Lehrplan für ${esc(fn)}, Klasse ${jg}</h4><p class="hint">Am schnellsten geht es über lehrplanplus.bayern.de: Text kopieren und hier einfügen. Danach gilt er für alle Klassen dieses Fachs.</p><div class="wzknopfe"><button type="button" class="btn pri sm" data-lpeinf>Lehrplantext einfügen</button> <button type="button" class="btn sm" data-lpprompt>KI-Prompt kopieren</button></div></div>`;
      form.querySelector('.gen').insertAdjacentHTML('afterbegin', karte);
      /* ohne Lehrplan: „oder“ zwischen dem Lehrplantext und den Themen */
      if (!da) lp.insertAdjacentHTML('afterend', '<div class="wztrenn full"><span>oder</span></div>');
      /* Textfeld für den Lehrplantext erscheint erst auf Knopfdruck */
      form.querySelectorAll('[data-lpeinf],[data-lpbearb]').forEach(b => b.addEventListener('click', () => { lp.hidden = false; form.querySelector('textarea[name=lehrplanText]').focus(); }));
      form.querySelector('[data-lpprompt]')?.addEventListener('click', ev => promptKopieren({fach: d.fach === NEU ? '' : d.fach, fachName: d.fach === NEU ? String(d.fachNeu || '').trim() : undefined, jgst: Number(d.jgst) || '', kurs: d.kurs}, ev.currentTarget));
      /* Themen: Hinweis, und ohne Lehrplan der Weg über eine Datei */
      ta.placeholder = da ? 'Ein Thema pro Zeile, z. B. Projektarbeit; 4 Std.' : 'Ein Thema pro Zeile, z. B. Bruchrechnen; 12 Std.';
      const hin = `<p class="hint wzhinweis">${da ? 'Ein Thema pro Zeile, Stunden in Klammern, etwa Projektarbeit (4 Std.). Später in der Planung ergänzbar.' : 'Mit Stunden in Klammern oder hinter einem Semikolon. Später in der Planung ergänzbar.'}</p>`;
      if (da) ta.insertAdjacentHTML('afterend', hin);
      else { dateiLaden(ta); ta.parentNode.querySelector('[data-datei]')?.closest('label')?.classList.add('wzmittig'); ta.insertAdjacentHTML('afterend', hin + '<div class="wztrenn full"><span>oder</span></div>'); }
      /* Datei-Knopf steht nach dem „oder“ (dateiLaden hängt ihn direkt hinter das Textfeld) */
      /* eine übernommene Sequenz: die eingetippten Themen werden nur als eigene Themen gespeichert */
      const vs = form.querySelector('[name=von]');
      if (vs) {
        const h = document.createElement('p'); h.id = 'vonHinweis'; h.className = 'hint full';
        h.textContent = 'Die Themen aus dem Feld unten werden als eigene Themen gespeichert. Die Sequenz dieser Klasse kommt aber von der gewählten Klasse.';
        vs.parentElement.after(h);
        const z = () => { h.hidden = !(vs.value && ta.value.trim()); }; z();
        for (const ev of ['input', 'change']) form.addEventListener(ev, z);
      }
    }});
  };

  /* Schritt 3: Leistungsnachweise nach der Fachregel vorbelegt */
  const felder3 = [
    {k: 'sa', l: 'Schulaufgaben im Schuljahr', t: 'num'}, {k: 'ka', l: 'Kurzarbeiten je Halbjahr', t: 'num'}, {k: 'ex', l: 'Stegreifaufgaben je Halbjahr', t: 'num'}
  ];
  const schritt3 = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), schluessel = `${fach.k}|${kl.jgst}|${kl.kurs}`;
    /* Vorbelegung nach der Fachregel; geänderte Anzahlen bleiben, solange Fach, Stufe und Kursart gleich sind */
    if (!d.ln || d.lnFuer !== schluessel) { d.ln = vorbelegung(fach, kl); d.lnFuer = schluessel; }
    const hj = {hj1: '1. Halbjahr', hj2: '2. Halbjahr'}[d.zeitraum];
    const einl = `Die Anzahl ist nach der Regel für dieses Fach vorbelegt und lässt sich jederzeit anpassen. Die Termine legst du später in der Planung fest.${hj ? ` Die Klasse läuft nur im ${hj}: alles hier gilt nur für das ${hj}.` : ''}`;
    schritt(3, felder3, d.ln, async v => { d.ln = ln(v); weiter(schritt4); },
      () => { const x = {}; lies(x, felder3); d.ln = ln(x); weiter(schritt2); },
      {nachRender: form => {
        form.querySelector('.gen').insertAdjacentHTML('afterbegin', `<p class="hint full wzeinl">${esc(einl)}</p>`);
        /* Zahlen über Knöpfe „−“ und „+“ verändern; sie nutzen den Schrittweiten-Mechanismus des Feldes (Grenzen 0 bis 9) */
        const namen = {sa: 'Schulaufgaben', ka: 'Kurzarbeiten', ex: 'Stegreifaufgaben'};
        for (const k of ['sa', 'ka', 'ex']) {
          const el = $('f-' + k); if (!el) continue;
          Object.assign(el, {min: 0, max: 9, step: 1});
          const weg = (t, ax, dir) => Object.assign(document.createElement('button'), {type: 'button', className: 'wzpfeil', textContent: t, ariaLabel: `${namen[k]} ${ax}`,
            onclick: () => { dir < 0 ? el.stepDown() : el.stepUp(); el.dispatchEvent(new Event('input', {bubbles: true})); }});
          const zeile = document.createElement('div'); zeile.className = 'wzzahl';
          el.before(zeile); zeile.append(weg('−', 'verringern', -1), el, weg('+', 'erhöhen', 1));
        }
      }});
  };

  /* Schritt 4: Zusammenfassung, dann anlegen */
  const schritt4 = () => {
    const fach = fachVon(d), kl = entwurf(d, fach), sj = sjInfo(ui.sj), st = stunden(kl, sj, tage(sj));
    const frei = sumL(st.filter(s => !s.grund)), aus = sumL(st.filter(s => s.grund));
    const lb = String(d.lehrplanText || '').trim() ? parseLehrplan(d.lehrplanText).length : 0, qu = quelle(d, kl);
    const da = lb ? 0 : themenFuer_(kl).filter(istLehrplan).length, eigen = parseThemen(d.themenText).length;
    /* schon gespeicherte eigene Themen der Gruppe plant erzeugen() ebenfalls ein */
    const ge = qu || d.fach === NEU ? 0 : themenFuer_(kl).filter(t => !istLehrplan(t)).length;
    const lns = qu ? [] : lnAusAnzahl(kl, d.ln), zahlT = t => lns.filter(x => x.typ === t).length;
    const lnT = [anz(zahlT('sa'), 'Schulaufgabe', 'Schulaufgaben'), anz(zahlT('ka'), 'Kurzarbeit', 'Kurzarbeiten'), anz(zahlT('ex'), 'Stegreifaufgabe', 'Stegreifaufgaben')].filter(x => !x.startsWith('0 '));
    const eigeneN = eigen + ge;
    const themenZeile = (lb || da)
      ? `Themen aus dem ${lb ? 'eingefügten' : 'gespeicherten'} Lehrplan übernommen (${anz(lb || da, 'Lernbereich', 'Lernbereiche')})${eigeneN ? `, dazu ${anz(eigeneN, 'eigenes Thema', 'eigene Themen')}` : ''}`
      : eigeneN ? `${anz(eigeneN, 'eigenes Thema', 'eigene Themen')} werden übernommen` : 'Noch keine Themen hinterlegt. Sie lassen sich später in der Planung ergänzen.';
    const info = [
      `Klasse ${kl.name}, ${fach.n}, Jahrgangsstufe ${kl.jgst || '?'}, ${kl.kurs ? kursName(kl.kurs) : 'regulärer Unterricht'}`,
      `${anz(kl.slots.length, 'Wochenstunde', 'Wochenstunden')}, insgesamt ${frei} Unterrichtsstunden im Schuljahr${aus ? `. ${anz(aus, 'Stunde entfällt', 'Stunden entfallen')} durch Feiertage und Termine` : ''}.`,
      themenZeile,
      qu ? `Sequenz von ${kLabel(qu.q)} übernommen: ${anz(qu.p.items.length, 'Einheit', 'Einheiten')}, die Leistungsnachweise kommen von dort (Termine danach in der Planung prüfen)`
        : `Leistungsnachweise: ${lnT.length ? lnT.join(', ') : 'keine'}`
    ];
    const felder4 = [{k: 'info', t: 'info', l: ''}, ...(app.ki && !qu ? [{k: 'erzeugen', l: 'Stundenthemen gleich mit KI formulieren', t: 'check', full: true}] : [])];
    schritt(4, felder4, {info, erzeugen: d.erzeugen}, async v => {
      /* der Dialog bleibt offen, solange gespeichert wird: ein zweiter Klick darf nichts doppelt anlegen */
      if (d.laeuft) return false;
      d.laeuft = true;
      try {
        if (app.ki) d.erzeugen = v.erzeugen;
        const r = await speichern(d);
        if (r === false) { d.laeuft = false; return r; }
        const b = $('dlg').querySelector('.wzfuss [value=save]');
        if (b) { b.textContent = 'Angelegt'; b.disabled = true; }
        await new Promise(res => setTimeout(res, 700)); /* „Angelegt“ kurz sehen lassen */
        return r;
      } catch (e) { d.laeuft = false; throw e; }
    }, () => { lies(d, felder4.slice(1)); weiter(d.von ? schritt2 : schritt3); }, {
      weiterL: 'Anlegen und planen',
      untertitel: '',
      nachRender: form => { form.querySelector('.gen').insertAdjacentHTML('afterbegin', '<p class="hint full wzeinl">Prüfe die Angaben. Mit „Anlegen und planen“ wird die Klasse erstellt.</p>'); }
    });
  };
  schritt1();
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
    if (app.ki && d.erzeugen && !qu) weiter(() => nachErzeugen(kl, true));
  }
  toast(meldung);
  ui.klasse = kl.id; location.hash = 'planung';
}
