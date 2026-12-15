/* Sequenzplaner – Ansicht „Stundenplan“: Wochenraster Mo–Fr × Stunden mit den Stunden der gewählten Klasse oder aller Klassen */
import {heute} from '../core/datum.js';
import {sjInfo, sjLabel} from '../core/schuljahr.js';
import {klassenSj} from '../core/stunden.js';
import {fuelleKennzahlen, klassenfilter} from './bausteine.js';
import {$, esc, fachName, kLabel, ui} from './helfer.js';
import {WT, zeiten} from './planung.js';

/* Stunden einer Klasse in einem Halbjahr (ab dem 2. HJ gilt ggf. ein anderer Stundenplan) */
const slotsFuer = (k, hj) => hj === 2 && k.wechsel && (k.slots2 || []).length ? k.slots2 : (k.slots || []);
/* Klassen mit Zeitraum nur 1. oder nur 2. Halbjahr erscheinen nur in ihrem Halbjahr */
const imHj = (k, hj) => k.zeitraum === 'hj1' ? hj === 1 : k.zeitraum === 'hj2' ? hj === 2 : true;

export function renderStundenplan() {
  const sj = sjInfo(ui.sj), ks = klassenSj(ui.sj);
  const kSel = ks.find(k => k.id === ui.klasse) || null, sel = kSel ? [kSel] : ks;
  /* Halbjahr: Vorgabe nach Datum, umschaltbar, wenn es einen zweiten Stundenplan oder Halbjahres-Klassen gibt */
  const hjAuto = heute() <= sj.hj ? 1 : 2, hj = ui.sthj === 1 || ui.sthj === 2 ? ui.sthj : hjAuto;
  const teilt = ks.some(k => k.wechsel || k.zeitraum !== 'jahr');

  /* Einträge: jede Stunde einer Klasse mit Tag und Stunde */
  const eintraege = sel.filter(k => imHj(k, hj)).flatMap(k => slotsFuer(k, hj).map(s => ({k, tag: s.tag, std: s.std})));
  const maxStd = Math.max(6, ...eintraege.map(e => e.std));
  const {beginn, dauer} = zeiten();
  /* Endzeit = Beginn + Stundenlänge, z. B. 08:00 – 08:45 */
  const ende = b => { const [h, m] = b.split(':').map(Number), t = h * 60 + m + dauer; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const mehrere = sel.length > 1;

  $('spTitel').textContent = kSel ? kLabel(kSel) : 'Stundenplan';
  $('spEyebrow').textContent = 'Stundenplan · Schuljahr ' + sjLabel(ui.sj);
  $('spSub').textContent = kSel ? `${fachName(kSel.fach)}${kSel.wechsel ? ' · ab 2. Halbjahr anderer Plan' : ''}` : 'Alle Klassen übereinander. Wer zur selben Stunde unterrichtet, steht in derselben Zelle.';
  fuelleKennzahlen($('spStats'), [{wert: eintraege.length, label: 'Wochenstunden', akzent: true}, {wert: sel.filter(k => imHj(k, hj)).length, label: mehrere ? 'Klassen' : 'Klasse'}]);
  $('spStats').hidden = false;
  $('spKlassen').innerHTML = ks.length ? klassenfilter({klassen: ks.map(k => ({id: k.id, text: kLabel(k)})), aktiv: ui.klasse, alle: true}) : '';
  $('spHj').innerHTML = teilt ? `<div class="seg2" role="group" aria-label="Halbjahr wählen">${[[1, '1. Halbjahr'], [2, '2. Halbjahr']].map(([n, t]) => `<button type="button" data-act="spHj" data-v="${n}" aria-pressed="${hj === n}">${t}</button>`).join('')}</div>` : '';

  let body;
  if (!ks.length) body = `<div class="empty">Für das Schuljahr ${esc(sjLabel(ui.sj))} sind noch keine Klassen angelegt. Unter Einrichtung › Klassen lassen sie sich anlegen.</div>`;
  else if (!eintraege.length) body = `<div class="empty">${kSel ? `Die Klasse ${esc(kSel.name)} hat im ${hj}. Halbjahr noch keine Stunden im Stundenplan.` : `Im ${hj}. Halbjahr hat noch keine Klasse Stunden im Stundenplan.`} Die Stunden trägst du unter Einrichtung › Klassen (Stundenplan) ein.</div>`;
  else {
    const kopf = `<tr><th scope="col" aria-label="Stunde"></th>${[1, 2, 3, 4, 5].map(t => `<th scope="col">${WT[t]}</th>`).join('')}</tr>`;
    const zeilen = Array.from({length: maxStd}, (_, i) => i + 1).map(std => `<tr><th scope="row" class="stz">${std}. Std.${beginn[std - 1] ? `<span>${esc(beginn[std - 1])} – ${ende(beginn[std - 1])}</span>` : ''}</th>${[1, 2, 3, 4, 5].map(tag => {
      const z = eintraege.filter(e => e.tag === tag && e.std === std);
      return `<td>${z.map(e => `<div class="stpe"><b>${esc(mehrere ? e.k.name : fachName(e.k.fach))}</b>${mehrere ? `<span>${esc(fachName(e.k.fach))}</span>` : ''}</div>`).join('')}</td>`;
    }).join('')}</tr>`).join('');
    body = `<div class="panel stpw"><table class="stp" aria-label="Stundenplan ${esc(kSel ? kLabel(kSel) : 'alle Klassen')}, ${hj}. Halbjahr"><thead>${kopf}</thead><tbody>${zeilen}</tbody></table></div>`;
  }
  $('spBody').innerHTML = body;
}
