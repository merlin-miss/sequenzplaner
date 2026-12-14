/* Sequenzplaner – Einstellungen (Zahnrad) (aus app.js ausgelagert) */
import {D, MONATE, MONLANG, P, add, heute, kurzD, kw, langD, sumL, tageZw, wd} from '../core/datum.js';
import {ERINNERN, STARTS} from '../core/einstellungen.js';
import {sjInfo, sjLabel, tage} from '../core/schuljahr.js';
import {lehrplanGruppen} from '../core/lehrplan.js';
import {zuordnen} from '../core/sequenz.js';
import {betrifft, klassenSj, stunden, termineSj} from '../core/stunden.js';
import {ARTEN, COLL, S, allg, listen, plan} from '../core/zustand.js';
import {platform} from '../platform/index.js';
import {abglOrdnerNamen, abglStatus} from './abgleich.js';
import {darst_} from './ansichten.js';
import {lpWahl, renderTermine} from './einrichtung.js';
import {$, ES, FUNKTIONEN, an, app, esc, kLabel, opts, ui} from './helfer.js';
import {menusZu, tastenTabelle} from './hilfe-tasten.js';
import {korrLastHtml} from './ln.js';
import {zeiten} from './planung.js';
import {BK_NAMEN, sbRender} from './sicherung.js';
import {MAC} from './suche.js';

/* ---------- Einstellungen (Zahnrad) ---------- */
export function einstAuf(bereich) {
  menusZu(); if ($('cmdk').open) $('cmdk').close();
  if (bereich) ui.es = bereich;
  renderEinst();
  const d = $('einst'); if (!d.open) d.showModal();
  d.querySelector(`.einst-n [aria-current]`)?.focus();
}
export function renderEinst() {
  const pl = platform.einstellungenHtml(), bereiche = ES.filter(([k]) => k !== 'app' || pl);
  if (!bereiche.some(([k]) => k === ui.es)) ui.es = 'darst';
  $('einstNav').innerHTML = bereiche.map(([k, n]) => `<button type="button" data-act="es" data-v="${k}" ${ui.es === k ? 'aria-current="true"' : ''}>${esc(n)}</button>`).join('');
  document.querySelectorAll('#einst .es').forEach(x => x.classList.toggle('on', x.dataset.es === ui.es));
  darst_();
  const a = allg();
  if (pl && !$('platOpt').contains(document.activeElement)) $('platOpt').innerHTML = pl;
  $('startOpt').innerHTML = STARTS.map(([v, n]) => `<label class="sw"><input type="radio" name="start" data-uiopt="start" value="${v}" ${(ui.start || '') === v ? 'checked' : ''}> ${esc(n)}</label>`).join('');
  $('bkErOpt').innerHTML = `<select data-uiopt="bkErinnern" aria-label="An die Sicherung erinnern">${opts(ERINNERN, Number(ui.bkErinnern) || 0)}</select><p class="hint" style="margin:6px 0 0">${ui.bkLetzt ? 'Letzte heruntergeladene Sicherung von diesem Gerät: ' + esc(langD(ui.bkLetzt)) + '.' : 'Von diesem Gerät wurde noch keine Sicherung heruntergeladen.'} Die Erinnerung gilt der Datei zum Herunterladen, die automatischen Sicherungsstände oben laufen davon unabhängig.</p>`;
  sbRender();
  $('tastenOpt').innerHTML = `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-uiopt="tasten" ${ui.tasten !== false ? 'checked' : ''}><span>Kürzel ohne Zusatztaste verwenden<br><span class="hint">W, P, K, E, Zahlen, Pfeiltasten, T, N und /. Aus, falls du oft versehentlich springst. Kürzel mit ${MAC ? '⌘' : 'Strg'} und ? gelten immer.</span></span></label>${tastenTabelle()}`;
  $('abglInfo').textContent = abglStatus();
  $('abglAutoOpt').innerHTML = platform.abgleichDatei ? `<label class="chk" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-uiopt="abglAuto" ${ui.abglAuto ? 'checked' : ''}><span>Automatisch abgleichen (beim Start, nach Änderungen und beim Zurückkehren zur App)</span></label>
    <p class="hint" style="margin:6px 0 0">Ordner: ${esc(abglOrdnerNamen())} <button class="btn sm" type="button" data-act="abglOrdner">Ordner wählen …</button></p>` : '';
  $('bkInfo').textContent = 'Aktuell: ' + COLL.map(c => `${S[c].length} ${BK_NAMEN[c] || c}`).join(', ') + '.';
  $('planOpt').innerHTML = `<label class="sw"><input type="checkbox" data-ag="doppel" ${a.doppel !== false ? 'checked' : ''}> Doppelstunden als eine Einheit planen</label>
    <p class="hint" style="margin:0">Zwei direkt aufeinanderfolgende Stunden einer Klasse am selben Tag bekommen ein gemeinsames Stundenthema, werden zusammen verschoben und zählen als ein Termin. Bestehende Sequenzen danach neu erzeugen.</p>` +
    (app.ki ? `<label class="sw" style="margin-top:8px"><input type="checkbox" data-ui="kiAuto" ${ui.kiAuto !== false ? 'checked' : ''}> Beim Erzeugen gleich Stundenthemen und Lernziele mit KI formulieren</label>` : '');
  $('funkOpt').innerHTML = FUNKTIONEN.map(([f, n, h]) => `<label class="sw" style="align-items:flex-start"><input type="checkbox" data-ag="f_${f}" ${an(f) ? 'checked' : ''}><span>${esc(n)}<br><span class="hint">${esc(h)}</span></span></label>`).join('');
  const z = zeiten();
  if (!$('zeitForm').contains(document.activeElement)) $('zeitForm').innerHTML = z.beginn.map((b, i) => `<div><label class="lbl" for="zt-${i}">${i + 1}. Stunde</label><input type="text" inputmode="numeric" pattern="[0-9]{1,2}:[0-9]{2}" id="zt-${i}" data-zt="${i}" value="${esc(b)}"></div>`).join('') + `<div><label class="lbl" for="zt-dauer">Dauer (min)</label><input type="number" id="zt-dauer" data-zt="dauer" value="${z.dauer}"></div>`;
}
export function renderLehrplan() {
  lpListe();
  const zahl = {}; for (const t of S.themen) { const x = t.fach + ' ' + t.jgst; zahl[x] = (zahl[x] || 0) + 1; }
  $('thInfo').textContent = (S.themen.length ? `${S.themen.length} Themen vorhanden: ` + Object.entries(zahl).sort().map(([x, n]) => `${x} (${n})`).join(', ') + '.' : 'Noch keine Lehrplanthemen vorhanden.') + (S.material.length ? ` ${S.material.length} Aufgaben als Material.` : ' Noch kein Material eingespielt.');
  for (const [art, box] of [['faecher', 'lstFaecher'], ['kurse', 'lstKurse']]) {
    const arr = listen()[art];
    $(box).innerHTML = '<table class="t"><tbody>' + arr.map((x, i) => `<tr><td><strong>${esc(x.n)}</strong><br><span class="hint">Kürzel: ${esc(x.k)}</span></td><td class="n"><button class="btn sm" data-act="lstEdit" data-v="${art}" data-i="${i}">Ändern</button></td></tr>`).join('') + '</tbody></table>';
  }
}

export let kTag = {};
export function renderKalender() {
  const sj = sjInfo(ui.sj), T = tage(sj), ks = klassenSj(ui.sj), hjF = ui.kalHj || '';
  const kSel = ks.find(k => k.id === ui.klasse);
  $('kTitel').textContent = kSel ? kLabel(kSel) : 'Schuljahr ' + sjLabel(ui.sj);
  $('kEyebrow').textContent = kSel ? 'Kalender · Schuljahr ' + sjLabel(ui.sj) : 'Kalender · alle Klassen';
  const schultage = Object.values(T).filter(x => x.t === 'sch').length;
  const hj1 = Object.entries(T).filter(([d, x]) => x.t === 'sch' && d <= sj.hj).length;
  $('kSub').textContent = `${langD(sj.start)} bis ${langD(sj.ende)} · ${schultage} Schultage (${hj1} im 1., ${schultage - hj1} im 2. Halbjahr) · Zwischenzeugnis am ${langD(sj.hj)}`;
  const sel = kSel ? [kSel] : ks;
  const all = sel.flatMap(k => stunden(k, sj, T).map(s => ({...s, k})));
  const proTag = {};
  for (const s of all) { const p = proTag[s.d] || (proTag[s.d] = {ok: 0, weg: 0}); if (s.grund) p.weg += s.len; else p.ok += s.len; }
  const ok = all.filter(s => !s.grund), weg = all.filter(s => s.grund);
  const lnTag = {};
  /* Stunden je Tag mit Thema für den Hover-Tipp */
  kTag = {};
  for (const k of sel) { const p = plan(k.id); const rs = p ? [...zuordnen(k, p).rows, ...stunden(k, sj, T).filter(s => s.grund)] : stunden(k, sj, T); for (const r of rs) (kTag[r.d] || (kTag[r.d] = [])).push({k, r, it: p ? r.it || null : undefined}); }
  for (const l of Object.values(kTag)) l.sort((a, b) => a.r.std - b.r.std);
  for (const k of sel) { const p = plan(k.id); if (!p) continue; const {rows} = zuordnen(k, p); for (const r of rows) if (r.it && (r.it.typ === 'sa' || r.it.typ === 'ka' || r.it.ex)) (lnTag[r.d] || (lnTag[r.d] = [])).push({typ: r.it.typ === 'stoff' ? 'ex' : r.it.typ, t: (sel.length > 1 ? kLabel(k) + ': ' : '') + (r.it.typ === 'stoff' ? 'Stegreifaufgabe möglich' : r.it.titel.replace(/ \(.*$/, ''))}); }
  $('kStats').innerHTML = [[sumL(ok), kSel ? 'Stunden verfügbar' : 'Stunden aller Klassen'], [sumL(ok.filter(s => s.hj === 1)), '1. Halbjahr'], [sumL(ok.filter(s => s.hj === 2)), '2. Halbjahr'], [sumL(weg), 'Stunden fallen aus']]
    .map(([n, l]) => `<div class="stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  $('kHj').innerHTML = [['', 'Ganzes Jahr'], ['1', '1. Halbjahr'], ['2', '2. Halbjahr']].map(([v, t]) => `<button data-act="kalHj" data-v="${v}" aria-pressed="${hjF === v}">${t}</button>`).join('');
  /* Monatskarten: nur Mo–Fr, mit Kalenderwoche und Notizen zum Monat */
  const tm = termineSj(ui.sj).filter(t => !kSel || betrifft(t, kSel)), heuteD = heute();
  const monate = []; for (let d = sj.start.slice(0, 8) + '01'; d <= sj.ende; d = D(new Date(P(d).getFullYear(), P(d).getMonth() + 1, 1, 12))) monate.push(d);
  const wt = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  let h = '';
  for (const m of monate) {
    const y = P(m).getFullYear(), mo = P(m).getMonth(), len = new Date(y, mo + 1, 0).getDate(), last = m.slice(0, 8) + String(len).padStart(2, '0');
    if (hjF === '1' && m > sj.hj) continue;
    if (hjF === '2' && last <= sj.hj) continue;
    let g = '<span></span>' + [1, 2, 3, 4, 5].map(i => `<span class="wh">${wt[i]}</span>`).join(''), std = 0;
    let mo1 = m; while (wd(mo1) !== 1) mo1 = add(mo1, -1);
    for (let w = mo1; w <= last; w = add(w, 7)) {
      const days = [0, 1, 2, 3, 4].map(i => add(w, i));
      if (!days.some(d => d.slice(0, 7) === m.slice(0, 7))) continue;
      g += `<span class="kw">${kw(w)}</span>`;
      for (const d of days) {
        if (d.slice(0, 7) !== m.slice(0, 7)) { g += '<span class="dd o"></span>'; continue; }
        const x = T[d] || {t: 'vor', n: ''}, p = proTag[d], tt = tm.filter(t => t.von <= d && (t.bis || t.von) >= d), lt = lnTag[d] || [];
        if (p) std += p.ok;
        const cls = ['dd', x.t, p?.ok ? 'u' : '', tt.some(t => ARTEN[t.art]?.aus) ? 'tm' : tt.length ? 'hw' : '', d === sj.hj ? 'hj' : '', d === heuteD ? 'heute' : ''].filter(Boolean).join(' ');
        const tip = [wt[wd(d)] + ', ' + langD(d), x.n, ...tt.map(t => t.titel), ...lt.map(l => l.t), p ? `${p.ok} Std.${p.weg ? ', ' + p.weg + ' fallen aus' : ''}` : ''].filter(Boolean).join(' · ');
        const inner = `<span class="n">${P(d).getDate()}</span>${p?.ok ? `<span class="c">${p.ok} Std.</span>` : p?.weg ? '<span class="c">aus</span>' : ''}${lt.length ? `<i class="ln ${lt.some(l => l.typ === 'sa') ? 'sa' : ''}"></i>` : ''}`;
        g += x.t === 'sch' ? `<button class="${cls}" data-act="tag" data-v="${d}" data-d="${d}" aria-label="${esc(tip)}">${inner}</button>` : `<span class="${cls}" data-d="${d}">${inner}</span>`;
      }
    }
    /* Notizen: Ferien, Feiertage, Termine, Leistungsnachweise dieses Monats */
    const notes = [];
    const inM = d => d.slice(0, 7) === m.slice(0, 7);
    for (const f of sj.ferien) { if (inM(f.von)) notes.push([f.von, 'fe', f.n, `${P(f.von).getDate()}.–${P(f.bis).getDate()}.${inM(f.bis) ? '' : (P(f.bis).getMonth() + 1) + '.'}`]); else if (inM(f.bis)) notes.push([m, 'fe', f.n + ' (Fortsetzung)', `bis ${P(f.bis).getDate()}.`]); }
    for (const f of sj.ft) if (f.aktiv && inM(f.d) && T[f.d]?.t === 'ft') notes.push([f.d, 'ft', f.n, P(f.d).getDate() + '.']);
    for (const t of tm) if (inM(t.von)) notes.push([t.von, ARTEN[t.art]?.aus ? 'tm' : 'hw', t.titel, P(t.von).getDate() + '.' + (t.bis && t.bis !== t.von ? '–' + P(t.bis).getDate() + '.' : '')]);
    for (const [d, lt] of Object.entries(lnTag)) if (inM(d)) for (const l of lt) notes.push([d, 'ln' + l.typ, l.t, P(d).getDate() + '.']);
    if (inM(sj.hj)) notes.push([sj.hj, 'hj', 'Zwischenzeugnis, Ende 1. Halbjahr', P(sj.hj).getDate() + '.']);
    notes.sort((a, b) => a[0].localeCompare(b[0]));
    h += `<article class="mon"><div class="monh"><b>${MONLANG[mo]}</b><span>${y}</span>${std ? `<em>${std} Std.</em>` : ''}</div><div class="mg">${g}</div>${notes.length ? `<ul class="mnotes">${notes.map(([, c, t, dt]) => `<li><i class="nd ${c}"></i><b>${esc(dt)}</b><span>${esc(t)}</span></li>`).join('')}</ul>` : ''}</article>`;
  }
  $('grid').innerHTML = h;
  /* Als Nächstes */
  const ab = heuteD < sj.start ? sj.start : heuteD, nx = [];
  for (const f of sj.ferien) if (f.von >= ab) nx.push([f.von, 'fe', f.n, 'bis ' + kurzD(f.bis)]);
  for (const f of sj.ft) if (f.aktiv && f.d >= ab && T[f.d]?.t === 'ft') nx.push([f.d, 'ft', f.n, 'Feiertag']);
  for (const t of tm) if ((t.bis || t.von) >= ab) nx.push([t.von, ARTEN[t.art]?.aus ? 'tm' : 'hw', t.titel, ARTEN[t.art]?.n || '']);
  for (const [d, lt] of Object.entries(lnTag)) if (d >= ab) for (const l of lt) if (l.typ !== 'ex') nx.push([d, 'ln' + l.typ, l.t, 'Leistungsnachweis']);
  nx.sort((a, b) => a[0].localeCompare(b[0]));
  const inT = d => { const n = tageZw(heuteD, d); return n <= 0 ? 'heute' : n === 1 ? 'morgen' : n < 14 ? `in ${n} Tagen` : `in ${Math.round(n / 7)} Wochen`; };
  $('kNext').innerHTML = nx.slice(0, 7).map(([d, c, t, s]) => `<li><div class="dchip ${c}"><span>${MONATE[P(d).getMonth()]}</span><b>${P(d).getDate()}</b></div><div><div class="t">${esc(t)}</div><div class="s">${esc(s)} · ${inT(d)}</div></div></li>`).join('') || '<li class="hint">Nichts mehr in diesem Schuljahr.</li>';
  $('kLast').innerHTML = korrLastHtml(); $('kLast').closest('.panel').hidden = !an('korr');
  /* Summen je Klasse */
  const rows = ks.map(k => { const st = stunden(k, sj, T), o = st.filter(s => !s.grund); return {k, h1: sumL(o.filter(s => s.hj === 1)), h2: sumL(o.filter(s => s.hj === 2)), ges: sumL(o), aus: sumL(st) - sumL(o)}; });
  const max = Math.max(1, ...rows.map(r => r.ges + r.aus));
  $('tSum').innerHTML = rows.length ? rows.map(r => `<div class="ksum${r.k.id === ui.klasse ? ' on' : ''}"><div class="ksh"><strong>${esc(kLabel(r.k))}</strong><b>${r.ges}</b></div><div class="bar"><i style="width:${(r.ges / max * 100).toFixed(1)}%"></i></div><div class="hint">${r.h1} im 1. · ${r.h2} im 2. Halbjahr${r.aus ? ` · ${r.aus} fallen aus` : ''}</div></div>`).join('')
    : '<div class="acts"><span class="hint">Noch keine Klassen.</span><button class="btn sm pri" data-act="klNeu">Erste Klasse anlegen</button></div>';
  /* Ausfallliste */
  $('ausTitel').textContent = `Ausfälle anzeigen (${sumL(weg)} Std.)`;
  const grp = {}; for (const s of weg) { const key = s.d + '|' + s.grund; (grp[key] || (grp[key] = {d: s.d, grund: s.grund, n: 0, k: new Set()})).n += s.len; grp[key].k.add(kLabel(s.k)); }
  const gl = Object.values(grp).sort((a, b) => a.d.localeCompare(b.d));
  $('ausList').innerHTML = gl.length ? '<table class="t"><tbody>' + gl.map(g => `<tr><td class="nw">${esc(kurzD(g.d))}</td><td>${esc(g.grund)}${kSel ? '' : `<br><span class="hint">${esc([...g.k].join(', '))}</span>`}</td><td class="n">${g.n} Std.</td></tr>`).join('') + '</tbody></table>' : '<p class="hint" style="margin:0">Keine Ausfälle.</p>';
  renderTermine();
}

/* Liste der gespeicherten Lehrpläne zum Auswählen und Weitergeben */
function lpListe() {
  const box = $('lpListe'); if (!box) return;
  const g = lehrplanGruppen(S.themen), L = listen(), nm = (a, k) => (a.find(x => x.k === k) || {}).n || k;
  for (const k of [...lpWahl]) if (!g.some(x => x.key === k)) lpWahl.delete(k);
  box.innerHTML = g.length ? g.map(x => `<label class="chk lpz"><input type="checkbox" data-lpw="${esc(x.key)}" ${lpWahl.has(x.key) ? 'checked' : ''}><span><b>${esc(nm(L.faecher, x.fach))} · Jahrgangsstufe ${esc(x.jgst)}${x.kurs ? ' · ' + esc(nm(L.kurse, x.kurs)) : ''}</b><br><span class="hint">${x.n} ${x.n === 1 ? 'Thema' : 'Themen'}${x.std ? `, zusammen ca. ${x.std} Std.` : ''}${x.eigen ? ` · davon ${x.eigen} selbst eingetragen` : ''}</span></span></label>`).join('')
    : '<p class="hint" style="margin:0">Noch keine Lehrpläne gespeichert. Mit „Lehrplan einfügen …“ geht es los.</p>';
  const wand = g.filter(x => x.eigen);
  if (wand.length) box.insertAdjacentHTML('beforeend', `<div class="lpstat" style="margin-top:10px"><p class="hint" style="margin:0 0 6px">Selbst eingetragene Themen kannst du als Lehrplan übernehmen, wenn sie einer sind. Sie lassen sich dann wie die anderen Lehrpläne auswählen und weitergeben.</p>${wand.map(x => `<button type="button" class="btn sm" data-act="lpWandeln" data-v="${esc(x.key)}">${esc(nm(L.faecher, x.fach))} ${esc(x.jgst)}${x.kurs ? ' · ' + esc(nm(L.kurse, x.kurs)) : ''}: ${x.eigen} ${x.eigen === 1 ? 'Thema' : 'Themen'} als Lehrplan übernehmen</button>`).join(' ')}</div>`);
  const n = lpWahl.size, aus = n ? '' : ' disabled';
  $('lpAkt').innerHTML = g.length ? `<button class="btn sm" type="button" data-act="lpAlle">${n === g.length ? 'Auswahl aufheben' : 'Alle auswählen'}</button>
    <button class="btn pri" type="button" data-act="lpExp" data-v="datei"${aus}>${n ? `${n} ${n === 1 ? 'Lehrplan' : 'Lehrpläne'} als Datei speichern` : 'Als Datei speichern'}</button>
    <button class="btn" type="button" data-act="lpExp" data-v="kopie"${aus}>Text kopieren</button>` : '';
}
