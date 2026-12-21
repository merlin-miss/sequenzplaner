/* Sequenzplaner – Kalender-Export (iCal) (aus app.js ausgelagert) */
import {TAGE, add, key, stdLabel} from '../core/datum.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {betrifft, klassenSj, stunden, termineSj} from '../core/stunden.js';
import {dienstEintraege} from '../core/dienste.js';
import {pauseText} from './dienste.js';
import {plan} from '../core/zustand.js';
import {render} from './ansichten.js';
import {exportZeilen, speichern} from './export.js';
import {$, STD, app, esc, kLabel, opts, saveUi, toast, ui} from './helfer.js';
import {matPickHtml, matPickWire} from './material.js';
import {FARBEN, zeiten} from './planung.js';

/* ---------- Formular-Dialog ---------- */
/* ---------- Kalender-Export (iCal) für Apple Kalender, Outlook, Google ---------- */
const VTZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:MESZ', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:MEZ', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const icsE = v => String(v ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function icsFold(l) { /* Zeilen nach 75 Bytes umbrechen (UTF-8) */
  const enc = new TextEncoder(), out = []; let cur = '', n = 0;
  for (const ch of l) { const b = enc.encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n ');
}
const icsD = d => d.replace(/-/g, '');
const hm = (t, plus = 0) => { const [h, m] = t.split(':').map(Number), x = h * 60 + m + plus; return String(Math.floor(x / 60)).padStart(2, '0') + String(x % 60).padStart(2, '0') + '00'; };
function icsStunden(k) {
  const sj = sjInfo(k.sj), z = zeiten();
  if (plan(k.id)) return exportZeilen(k).filter(r => r.typ !== 'aus');
  return stunden(k, sj, tage(sj)).filter(s => !s.grund).map(s => ({k: key(s), iso: s.d, std: s.std, bis: s.bis || s.std, stdL: stdLabel(s), zeit: z.beginn[s.std - 1] || '', typ: 'frei', art: '', stundenthema: '', thema: '', ziele: '', inhalte: '', prueft: '', notiz: ''}));
}
function icsEvents(k, o, stamp) {
  const zt = zeiten(), ev = [];
  for (const r of icsStunden(k)) {
    if (!r.zeit) continue;
    const ln = r.typ === 'sa' || r.typ === 'ka', frei = r.typ === 'frei';
    const sum = (ln ? (r.typ === 'sa' ? 'Schulaufgabe' : 'Kurzarbeit') + ' · ' : '') + kLabel(k) + (frei || !r.stundenthema ? '' : ': ' + r.stundenthema);
    const desc = [r.stdL, r.thema && 'Lehrplanthema: ' + r.thema, r.art && r.typ !== 'stoff' && !frei && 'Art: ' + r.art, r.ziele && 'Lernziele:\n' + r.ziele.split('\n').map(x => '• ' + x).join('\n'), r.inhalte && 'Inhalte: ' + r.inhalte, r.prueft && 'Prüfungsstoff: ' + r.prueft, r.notiz && 'Notiz: ' + r.notiz].filter(Boolean).join('\n');
    const e = ['BEGIN:VEVENT', `UID:${k.id}-${r.iso}-${r.std}@sequenzplaner`, 'DTSTAMP:' + stamp, `DTSTART;TZID=Europe/Berlin:${icsD(r.iso)}T${hm(r.zeit)}`, `DTEND;TZID=Europe/Berlin:${icsD(r.iso)}T${hm(zt.beginn[r.bis - 1] || r.zeit, zt.dauer)}`, 'SUMMARY:' + icsE(sum), 'CATEGORIES:' + icsE(ln ? 'Leistungsnachweis' : 'Unterricht')];
    if (desc) e.push('DESCRIPTION:' + icsE(desc));
    if (Number(o.alarm)) e.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsE(sum), `TRIGGER:-PT${Number(o.alarm)}M`, 'END:VALARM');
    if (ln && o.lnAlarm) e.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsE(sum + ' (in einer Woche)'), 'TRIGGER:-P7D', 'END:VALARM');
    e.push('END:VEVENT'); ev.push(e);
  }
  return ev;
}
function icsGanztags(ks, sj, stamp) {
  const ev = [], add1 = d => icsD(add(d, 1)), mk = (uid, von, bis, t, cat) => ['BEGIN:VEVENT', `UID:${uid}@sequenzplaner`, 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + icsD(von), 'DTEND;VALUE=DATE:' + add1(bis), 'SUMMARY:' + icsE(t), 'CATEGORIES:' + cat, 'TRANSP:TRANSPARENT', 'END:VEVENT'];
  for (const f of sj.ferien) ev.push(mk(`fe-${f.von}`, f.von, f.bis, f.n, 'Ferien'));
  for (const f of sj.ft) if (f.aktiv) ev.push(mk(`ft-${f.d}`, f.d, f.d, f.n, 'Feiertag'));
  for (const t of termineSj(ui.sj)) if (ks.some(k => betrifft(t, k))) ev.push(mk(`tm-${t.id}`, t.von, t.bis || t.von, t.titel + ((t.klassen || []).length ? ' (' + ks.filter(k => t.klassen.includes(k.id)).map(kLabel).join(', ') + ')' : ''), 'Termin'));
  for (const e of dienstEintraege(sj.start, sj.ende)) ev.push(mk(`ds-${e.id}-${e.d}`, e.d, e.d, e.name + (e.pause ? ' · ' + pauseText(e.pause) : '') + (e.ort ? ' · ' + e.ort : ''), 'Dienst'));
  return ev;
}
const icsCal = (name, farbe, evs) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sequenzplaner//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsE(name), 'X-WR-TIMEZONE:Europe/Berlin', ...(farbe ? ['X-APPLE-CALENDAR-COLOR:' + farbe] : []), ...VTZ, ...evs.flat(), 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
export function macOpen(sel) {
  const ks = klassenSj(ui.sj); if (!ks.length) { toast('Lege zuerst Klassen an.'); return; }
  const o = Object.assign({datei: 'je', alarm: '0', lnAlarm: true, ganz: true}, ui.mac || {}), an = sel || (ui.klasse ? [ui.klasse] : ks.map(k => k.id));
  const d = $('dlg'); d.className = '';
  d.innerHTML = `<form method="dialog" id="macForm"><div class="dlgh"><span class="eyebrow">Kalender-Export · Schuljahr ${esc(sjLabel(ui.sj))}</span><h3>In den Mac-Kalender übernehmen</h3></div>
    <p class="hint" style="margin:0">Jede Unterrichtsstunde wird ein Termin mit Uhrzeit, Stundenthema und Lernzielen. Funktioniert genauso mit iPhone, Outlook und Google Kalender.</p>
    <section class="dsec"><h4>Klassen</h4><div class="checks">${ks.map(k => `<label><input type="checkbox" name="kl" value="${esc(k.id)}" ${an.includes(k.id) ? 'checked' : ''}> ${esc(kLabel(k))}${plan(k.id) ? '' : ' <span class="hint">(ohne Sequenz: nur Stunden)</span>'}</label>`).join('')}</div></section>
    <section class="dsec"><h4>Aufteilung</h4><div class="checks" style="display:grid">
      <label><input type="radio" name="datei" value="je" ${o.datei === 'je' ? 'checked' : ''}> Eine Datei je Klasse <span class="hint">– eigener Kalender mit eigener Farbe (empfohlen)</span></label>
      <label><input type="radio" name="datei" value="eine" ${o.datei === 'eine' ? 'checked' : ''}> Alles in einer Datei <span class="hint">– ein gemeinsamer Kalender „Unterricht“</span></label></div></section>
    <section class="dsec"><h4>Inhalt und Erinnerungen</h4><div class="checks" style="display:grid">
      <label><input type="checkbox" name="ganz" ${o.ganz ? 'checked' : ''}> Ferien, Feiertage und Termine als ganztägige Einträge</label>
      <label><input type="checkbox" name="lnAlarm" ${o.lnAlarm ? 'checked' : ''}> Eine Woche vor jeder Schulaufgabe und Kurzarbeit erinnern</label>
      <label>Erinnerung vor jeder Stunde <select name="alarm" style="width:auto">${opts([['0', 'keine'], ['5', '5 Min.'], ['10', '10 Min.'], ['15', '15 Min.'], ['30', '30 Min.']], o.alarm)}</select></label></div></section>
    <section class="dsec"><h4>So kommt es in den Kalender</h4><ol class="hint" style="margin:0;padding-left:20px;display:grid;gap:4px">
      <li>„Kalenderdatei laden“ klicken, die .ics-Datei landet in „Downloads“.</li>
      <li>Datei doppelklicken. Kalender fragt, wohin: <b>„Neuer Kalender“</b> wählen.</li>
      <li>Ändert sich die Planung: den Kalender im Mac-Kalender löschen (Rechtsklick › Löschen) und die neue Datei genauso importieren. So entstehen keine doppelten Stunden.</li>
      <li>Synchronisiert dein Mac mit iCloud, sind die Stunden auch auf iPhone und iPad.</li></ol></section>
    <div class="acts dfoot"><button type="button" class="btn pri" data-act="macGo">Kalenderdatei laden</button><button class="btn" value="x">Abbrechen</button><span class="hint" id="macInfo"></span></div></form>`;
  if (!d.open) d.showModal();
  macInfo();
}
function macWahl() { const f = $('macForm'); return {kl: [...f.querySelectorAll('[name=kl]:checked')].map(x => x.value), datei: f.querySelector('[name=datei]:checked')?.value || 'je', alarm: f.alarm.value, lnAlarm: f.lnAlarm.checked, ganz: f.ganz.checked}; }
export function macInfo() { if (!$('macForm')) return; const o = macWahl(), ks = klassenSj(ui.sj).filter(k => o.kl.includes(k.id)); const n = ks.reduce((a, k) => a + icsStunden(k).filter(r => r.zeit).length, 0); $('macInfo').textContent = ks.length ? `${n} Termine${o.datei === 'je' && ks.length > 1 ? ' in ' + ks.length + ' Dateien' : ''}` : 'Bitte mindestens eine Klasse wählen.'; $('dlg').querySelector('[data-act=macGo]').disabled = !ks.length; }
export async function macGo() {
  const o = macWahl(), {kl, ...rest} = o; ui.mac = rest; saveUi();
  const ks = klassenSj(ui.sj).filter(k => kl.includes(k.id)); if (!ks.length) return;
  const sj = sjInfo(ui.sj), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), lbl = sjLabel(ui.sj).replace('/', '-');
  const files = [];
  if (!app.downloads) o.datei = 'eine'; /* ohne Download-Funktion nur eine Datei zum Kopieren */
  if (o.datei === 'eine') files.push([`Unterricht_${lbl}.ics`, icsCal(`Unterricht ${sjLabel(ui.sj)}`, '#3D5AFE', [...ks.flatMap(k => icsEvents(k, o, stamp)), ...(o.ganz ? icsGanztags(ks, sj, stamp) : [])])]);
  else { ks.forEach(k => files.push([`${kLabel(k)}_${lbl}.ics`.replace(/[^\wäöüÄÖÜß.-]+/g, '_'), icsCal(`${kLabel(k)} ${sjLabel(ui.sj)}`, FARBEN[ks.indexOf(k) % FARBEN.length].toUpperCase(), icsEvents(k, o, stamp))]));
    if (o.ganz) files.push([`Schuljahr_${lbl}_Ferien_Termine.ics`, icsCal(`Schuljahr ${sjLabel(ui.sj)}`, '#8E8E93', icsGanztags(ks, sj, stamp))]); }
  closeDlg();
  for (const [name, t] of files) await speichern(name, new Blob([t], {type: 'text/calendar;charset=utf-8'}), t);
  if (app.downloads) toast(files.length > 1 ? `${files.length} Kalenderdateien gespeichert. Jede doppelklicken und als neuen Kalender importieren.` : 'Kalenderdatei gespeichert. Doppelklicken und als neuen Kalender importieren.');
}
export function closeDlg() { const d = $('dlg'); if (d.open) d.close(); }
/* Stundenplan: sichtbare Zeilen, bevor der Pfeil die übrigen zeigt */
const PLAN_ZEILEN = 6;
const planGewaehltUnten = fs => [...fs.querySelectorAll('input[data-plan]:checked')].some(c => Number(c.value.split('-')[1]) > Number(fs.dataset.zeilen));
/* Pfeil unter dem Stundenplan: weitere Stunden zeigen oder ausblenden (ausblenden nicht, solange dort Stunden angekreuzt sind) */
export function planMehr(btn, auf) {
  const fs = btn.closest('fieldset'); if (!fs) return;
  const offen = auf ?? !fs.hasAttribute('data-offen'), zl = Number(fs.dataset.zeilen);
  if (!offen && planGewaehltUnten(fs)) return;
  fs.toggleAttribute('data-offen', offen);
  btn.setAttribute('aria-expanded', String(offen));
  btn.setAttribute('aria-label', offen ? `Stunden ${zl + 1} bis ${STD} ausblenden` : `Weitere Stunden ${zl + 1} bis ${STD} anzeigen`);
  btn.title = offen ? 'Weniger Stunden' : 'Weitere Stunden';
  btn.dispatchEvent(new CustomEvent('planmehr', {bubbles: true}));
}
/* nach dem Ankreuzen per KI o. ä.: Stundenpläne öffnen, in denen weiter unten etwas gewählt ist */
export function planSync(root) {
  for (const fs of root.querySelectorAll('fieldset[data-zeilen]')) if (!fs.hasAttribute('data-offen') && planGewaehltUnten(fs)) { const b = fs.querySelector('[data-planmehr]'); if (b) planMehr(b, true); }
}
if (typeof document !== 'undefined') document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-planmehr]'); if (b) planMehr(b); });
/* Ein Feld als HTML (ein Feld je Eintrag von fields; val liefert die Werte). Auch der Assistent nutzt das. */
export function feldHtml(f, val) {
  const v = val[f.k] ?? '', id = 'f-' + f.k, cls = f.full || ['area', 'plan', 'multi'].includes(f.t) ? 'full' : '';
  if (f.t === 'mat') return matPickHtml(f, v);
  if (f.t === 'foto') return app.ki ? `<div class="full fotoz"><label class="btn sm"><input type="file" accept="image/*" data-foto="${f.ziel}" hidden>Stundenplan-Foto auswählen</label><span class="hint" data-fotoinfo>${esc(f.l)}</span></div>` : '';
  if (f.t === 'info') return `<div class="full"><span class="lbl">${esc(f.l)}</span><ul class="infol">${(v || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  if (f.t === 'select') return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><select id="${id}" name="${f.k}">${opts(f.o, v)}</select></div>`;
  if (f.t === 'check') return `<div class="${cls}"><label class="sw"><input type="checkbox" id="${id}" name="${f.k}" ${v !== false && v ? 'checked' : ''}> ${esc(f.l)}</label></div>`;
  if (f.t === 'area') return `<div class="full"><label class="lbl" for="${id}">${esc(f.l)}</label><textarea id="${id}" name="${f.k}" rows="3">${esc(v)}</textarea></div>`;
  if (f.t === 'multi') return `<fieldset class="full" style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)}</legend><div class="checks">${f.o.map(([ov, ot]) => `<label><input type="checkbox" name="${f.k}" value="${esc(ov)}" ${(v || []).includes(ov) ? 'checked' : ''}> ${esc(ot)}</label>`).join('') || '<span class="hint">Noch keine Klassen angelegt.</span>'}</div></fieldset>`;
  if (f.t === 'plan') {
    /* zuerst nur die Stunden 1 bis 6 (zeilen), die übrigen hinter einem kleinen Pfeil; belegte Stunden darunter öffnen sie gleich */
    const zl = f.zeilen ?? PLAN_ZEILEN, offen = (v || []).some(x => x.std > zl), mehr = s => s > zl ? ' mehr' : '';
    let h = '<b></b>' + [1, 2, 3, 4, 5].map(t => `<b>${TAGE[t]}</b>`).join('');
    for (let s = 1; s <= STD; s++) h += `<b class="${mehr(s).trim()}">${f.ohnePunkt ? s : s + '.'}</b>` + [1, 2, 3, 4, 5].map(t => `<label class="${mehr(s).trim()}" title="${TAGE[t]} ${s}. Stunde"><input type="checkbox" name="${f.k}" data-plan="1" value="${t}-${s}" ${(v || []).some(x => x.tag === t && x.std === s) ? 'checked' : ''} aria-label="${TAGE[t]} ${s}. Stunde"></label>`).join('');
    const pfeil = STD > zl ? `<button type="button" class="planmehr" data-planmehr aria-expanded="${offen}" aria-label="${offen ? `Stunden ${zl + 1} bis ${STD} ausblenden` : `Weitere Stunden ${zl + 1} bis ${STD} anzeigen`}" title="${offen ? 'Weniger Stunden' : 'Weitere Stunden'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>` : '';
    return `<fieldset class="full" data-k="${f.k}" data-zeilen="${zl}" ${offen ? 'data-offen' : ''} ${f.hide ? 'hidden' : ''} style="border:0;padding:0;margin:0"><legend class="lbl">${esc(f.l)} <span class="planN" data-for="${f.k}"></span></legend><div class="plan">${h}</div>${pfeil}</fieldset>`;
  }
  /* vor: Feld, dessen Wert als fester Vorsatz vor dem Eingabefeld steht (z. B. Jahrgangsstufe vor dem Klassennamen) */
  if (f.vor) return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><div class="vorwort"><span class="vor" data-vor="${f.k}">${esc(val[f.vor] ?? '')}</span><input id="${id}" name="${f.k}" type="text" value="${esc(v)}"></div></div>`;
  /* max: Höchstlänge mit Zähler („x / max“), der beim Tippen mitläuft */
  if (f.max) return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><input id="${id}" name="${f.k}" type="text" maxlength="${f.max}" value="${esc(v)}" aria-describedby="${id}-z"><span class="hint" id="${id}-z" data-zaehl="${f.k}" data-max="${f.max}">${String(v).length} / ${f.max}</span></div>`;
  return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.l)}</label><input id="${id}" name="${f.k}" type="${f.t === 'num' ? 'number' : f.t === 'date' ? 'date' : 'text'}" value="${esc(v)}"></div>`;
}
export function openForm(title, fields, val, onSave, onDelete, extras = [], saveL = 'Speichern') {
  const d = $('dlg'); d.className = '';
  const feld = f => feldHtml(f, val);
  d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><div class="gen">${fields.map(feld).join('')}</div><div class="acts"><button class="btn pri" value="save">${esc(saveL)}</button><button class="btn" value="x">Abbrechen</button>${extras.map(([l], i) => `<button class="btn" value="extra${i}">${esc(l)}</button>`).join('')}${onDelete ? '<button class="btn red" value="del" style="margin-left:auto">Löschen</button>' : ''}</div></form>`;
  const form = d.querySelector('form');
  /* Pflichtfelder (req) mit Stern kennzeichnen; Fehler erscheinen am Feld selbst und verschwinden bei Eingabe */
  for (const f of fields.filter(x => x.req)) form.querySelector(f.t === 'plan' ? `fieldset[data-k=${f.k}] legend` : `label[for="f-${f.k}"]`)?.insertAdjacentHTML('beforeend', ' <span class="pflicht" aria-hidden="true">*</span>');
  const fehlerWeg = el => { el.classList.remove('ungueltig'); el.removeAttribute('aria-invalid'); if (el.nextElementSibling?.matches('.fehl')) el.nextElementSibling.remove(); };
  form.addEventListener('input', ev => { const z = form.querySelector(`[data-zaehl="${ev.target.name}"]`); if (z) z.textContent = `${ev.target.value.length} / ${z.dataset.max}`; fehlerWeg(ev.target); const fs = ev.target.closest('fieldset.ungueltig'); if (fs) { fs.classList.remove('ungueltig'); fs.querySelector(':scope > .fehl')?.remove(); } });
  form.addEventListener('change', ev => { const fs = ev.target.closest('fieldset.ungueltig'); if (fs) { fs.classList.remove('ungueltig'); fs.querySelector(':scope > .fehl')?.remove(); } else fehlerWeg(ev.target); });
  const planN = () => { form.querySelectorAll('.planN').forEach(sp => { sp.textContent = '· ' + form.querySelectorAll(`input[name="${sp.dataset.for}"]:checked`).length + ' Wochenstunden'; }); const w = form.elements.wechsel, fs = form.querySelector('fieldset[data-k=slots2]'); if (w && fs) fs.hidden = !w.checked; };
  form.addEventListener('change', planN); planN(); matPickWire(form);
  /* der Vorsatz folgt dem Feld, das er zeigt (Jahrgangsstufe ändern → Vorsatz ändert sich mit) */
  for (const f of fields.filter(x => x.vor)) { const sp = form.querySelector(`[data-vor="${f.k}"]`), src = form.elements[f.vor]; if (sp && src) form.addEventListener('input', () => { sp.textContent = src.value; }); }
  form.onsubmit = async ev => {
    ev.preventDefault();
    const act = ev.submitter?.value;
    if (act === 'del') { if (!form.dataset.sure) { form.dataset.sure = '1'; ev.submitter.textContent = 'Wirklich löschen?'; return; } if (await onDelete() !== false) closeDlg(); return; }
    if (act?.startsWith('extra')) { await extras[Number(act.slice(5))][1](); closeDlg(); return; }
    if (act !== 'save') { closeDlg(); return; }
    const out = {};
    for (const f of fields) {
      if (f.t === 'foto' || f.t === 'info') continue;
      if (f.t === 'multi' || f.t === 'mat') out[f.k] = [...form.querySelectorAll(`input[name="${f.k}"]:checked`)].map(c => c.value);
      else if (f.t === 'plan') out[f.k] = [...form.querySelectorAll(`input[name="${f.k}"]:checked`)].map(c => { const [t, s] = c.value.split('-').map(Number); return {tag: t, std: s}; });
      else if (f.t === 'check') out[f.k] = form.elements[f.k].checked;
      else out[f.k] = form.elements[f.k].value;
    }
    const fehlt = fields.filter(f => f.req && (f.t === 'plan' || f.t === 'multi' ? !(out[f.k] || []).length : !String(out[f.k] ?? '').trim()));
    form.querySelectorAll('.fehl').forEach(x => x.remove()); form.querySelectorAll('.ungueltig').forEach(x => x.classList.remove('ungueltig'));
    if (fehlt.length) {
      let erst = null;
      for (const f of fehlt) {
        const msg = typeof f.req === 'string' ? f.req : 'Bitte ausfüllen.';
        const el = f.t === 'plan' || f.t === 'multi' ? form.querySelector(`fieldset[data-k=${f.k}]`) || form.querySelector(`input[name="${f.k}"]`)?.closest('fieldset') : form.elements[f.k];
        if (!el) continue;
        el.classList.add('ungueltig'); el.setAttribute('aria-invalid', 'true');
        el.insertAdjacentHTML(el.tagName === 'FIELDSET' ? 'beforeend' : 'afterend', `<p class="fehl" role="alert">${esc(msg)}</p>`);
        erst = erst || el;
      }
      (erst?.matches?.('fieldset') ? erst.querySelector('input') : erst)?.focus?.({preventScroll: true}); erst?.scrollIntoView?.({block: 'center', behavior: 'smooth'});
      return;
    }
    if (await onSave(out) !== false) { closeDlg(); render(); }
  };
  if (!d.open) d.showModal();
}
