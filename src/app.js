/* Sequenzplaner – Einstieg: verbindet die Teile der Oberfläche (src/ui), registriert die zentralen Verteiler und startet die App.
   Rechenlogik liegt in src/core (getestet), Daten in src/data. */
import {partner} from './core/alltag.js';
import {add, heute, kurzD, newId, wd} from './core/datum.js';
import {anwenden, groesse, sicherungFaellig} from './core/einstellungen.js';
import {sjInfo} from './core/schuljahr.js';
import {erzeugen, lnStandard} from './core/sequenz.js';
import {hatDoppel, klassenSj, termineSj} from './core/stunden.js';
import {stdRegeln} from './core/fachvorlagen.js';
import {COLL, LNT, S, allg, listen, plan, thema} from './core/zustand.js';
import {platform} from './platform/index.js';
import {updateLeiste, updateWaechter} from './platform/pwa-update.js';
import {darst_, hoehe, initAnsichten1, render, view} from './ui/ansichten.js';
import {sjHinzufuegen, editKlasse, editRegel, editTermin, entkoppeln, ferOH, ferienAuto, klassenKopieren, koppelText, koppelnDlg, lstEdit, eigeneUebernehmen, lehrplanEinfuegen, promptKopieren, lehrplanExport, lpWahl, themaBearbeiten, themenAnlegen, renderTermine, seqUebernehmenDlg, sjSpeichern} from './ui/einrichtung.js';
import {einstAuf, renderEinst, renderKalender, renderLehrplan} from './ui/einstellungen.js';
import {lehrplanGruppen} from './core/lehrplan.js';
import {exportieren, wocheDruck} from './ui/export.js';
import {$, PRESETS, app, esc, initHelfer1, kLabel, loaded, pk, saveUi, toast, ui} from './ui/helfer.js';
import {cfgNeu, hilfeAuf, hilfeGeh, initHilfeTasten1, initHilfeTasten2, initHilfeTasten3, menusZu, themenImport, todoNeu} from './ui/hilfe-tasten.js';
import {closeDlg, macGo, macInfo, macOpen, openForm} from './ui/ical.js';
import {dienstDlg, dienstLoeschenFragen} from './ui/dienste.js';
import {startAssistent} from './ui/start.js';
import {willkommenAuf, wkAutomatisch} from './ui/willkommen.js';
import {initKi1, kiTitel, nachErzeugen, verlaufDlg, verlaufErzeugen, verlaufText} from './ui/ki.js';
import {ankText, ergebnisDlg, initLn1, lnAuto, lnBau, lnDlgRender, lnPdf, lnSpeichern, lnText} from './ui/ln.js';
import {matById, matWahl, matZeig} from './ui/material.js';
import {sequenzKiDlg} from './ui/sequenz-antwort.js';
import {abdeckung, cfgEdit, cfgFuer, cfgOpen, farbenNachholen, schemaPruefen, monatUm, offen, renderSequenz, sicht, zeiten} from './ui/planung.js';
import {abglAnwenden, abglAuto, abglExport, abglOrdnerWaehlen, abglPlan, abglPruefen, initAbgleich1} from './ui/abgleich.js';
import {bkExport, bkPruefen, bkRestore, sbAufraeumen, sbDl, sbGestartet, sbHol, sbHolOk, sbJetzt, sbStart} from './ui/sicherung.js';
import {dbStore, del, memStore, put} from './ui/speicher.js';
import {cmdkAuf, initSuche1} from './ui/suche.js';
import {ichKannDlg, ichKannPdf, ichKannText, spiralKi, vertretungDlg, vertretungPdf, vtStundeDlg} from './ui/unterrichtshilfen.js';
import {drag, initVerschieben1, merk, planSetzen, rueckgaengig} from './ui/verschieben.js';
import {alleAb, editItem, ist, kbText, kopieren, pufNutz, pufferNutzen, stundeVon, wocheSchritt, wocheStart, wocheText} from './ui/woche.js';
import {initVersion} from './ui/version.js';
import {symbolAnwenden} from './ui/symbol.js';
import {symbolId} from './core/symbol.js';
import {initStundenUi} from './ui/stunden-ui.js';
import {initStundenpopup} from './ui/stundenpopup.js';
import {stundeOeffnen, stundeOeffnenNachId} from './ui/stundenpopup.js';

initHelfer1();
symbolAnwenden();
initAbgleich1();
initAnsichten1();
initVerschieben1();
initLn1();
initKi1();
initSuche1();
initHilfeTasten1();
initStundenpopup();
initStundenUi();
initVersion();

document.addEventListener('click', async ev => {
  menusZu(ev.target.closest('details.menu'));
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, v = b.dataset.v;
  if (b.closest('.pop') && !(act === 'kiAlle' && !b.dataset.sure)) menusZu();
  if (act === 'kl') { ui.klasse = v; ui.fTh = ''; render(); }
  else if (act === 'spHj') { ui.sthj = Number(v); render(); }
  else if (act === 'fTh') { ui.fTh = ui.fTh === v ? '' : v; renderSequenz(); }
  else if (act === 'ein') { ui.ein = v; if ($('dlg').open) closeDlg(); if ($('einst').open) $('einst').close(); if (view() === 'einrichtung') render(); }
  else if (act === 'cfgOpen') cfgOpen(pk());
  else if (act === 'theme') { ui.theme = v; saveUi(); darst_(); }
  else if (act === 'akzent') { ui.akzent = v; saveUi(); darst_(); }
  else if (act === 'akzFach') { ui.akzFach = {...(ui.akzFach || {}), [b.dataset.f]: v}; if (!v) delete ui.akzFach[b.dataset.f]; saveUi(); darst_(); anwenden(ui, document.documentElement, b.dataset.f); /* Vorschau */ }
  else if (act === 'symbol') { ui.symbol = symbolId(v); saveUi(); darst_(); symbolAnwenden(); }
  else if (act === 'zoom') { ui.zoom = groesse(v); saveUi(); darst_(); hoehe(); }
  else if (act === 'einst') einstAuf(v);
  else if (act === 'einstZu') $('einst').close();
  else if (act === 'es') { ui.es = v; saveUi(); renderEinst(); }
  else if (act === 'bkErSpaeter') { $('toast').hidden = true; }
  else if (act === 'bkErJetzt') { $('toast').hidden = true; einstAuf('daten'); }
  else if (act === 'kalHj') { ui.kalHj = v; renderKalender(); saveUi(); }
  else if (act === 'thOpen') { ui.ein = 'lehrplan'; closeDlg(); if ($('einst').open) $('einst').close(); location.hash = 'einrichtung'; render(); setTimeout(() => $('drop')?.scrollIntoView({block: 'center'}), 50); }
  else if (act === 'auf') { const tr = b.closest('tr'), auf = !offen.has(v); auf ? offen.add(v) : offen.delete(v); tr.classList.toggle('open', auf); b.setAttribute('aria-expanded', auf); }
  else if (act === 'details') { sicht.details = !sicht.details; renderSequenz(); }
  else if (act === 'mon') { monatUm(v); renderSequenz(); }
  else if (act === 'lnAdd') { const k = pk(), c = cfgFuer(k); c.ln.push({id: newId('l'), typ: v, hj: Number(b.dataset.hj), wunsch: ''}); c.lnAuto = false; cfgNeu(k); }
  else if (act === 'lnDel') { const k = pk(), c = cfgFuer(k); c.ln.splice(Number(b.dataset.i), 1); c.lnAuto = false; cfgNeu(k); }
  else if (act === 'lnReset') { const k = pk(); cfgFuer(k).lnAuto = true; cfgNeu(k); }
  else if (act === 'cfgUp' || act === 'cfgDown') { const k = pk(), c = cfgFuer(k), i = Number(b.dataset.i), j = i + (act === 'cfgUp' ? -1 : 1); [c.themen[i], c.themen[j]] = [c.themen[j], c.themen[i]]; cfgNeu(k); }
  else if (act === 'seqKi') { const k = pk(); if (k) sequenzKiDlg(k); }
  else if (act === 'sqGen') { const k = pk(); if (!k) return; if (plan(k.id) && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = plan(k.id).items.some(x => x.gehalten) ? 'Abgehakte Stunden gehen verloren. Trotzdem?' : 'Wirklich neu erzeugen?'; return; } merk(plan(k.id)); const lnListe = cfgFuer(k).ln || lnStandard(k), p = erzeugen(k, {...cfgFuer(k), ln: []}), war = plan(k.id)?.sync ? koppelText(plan(k.id)) : ''; if (war) { p.sync = null; const r = partner(plan(k.id)); if (r.length === 1) await put('plaene', {...r[0], sync: null}); } closeDlg(); if (await put('plaene', p)) { delete cfgEdit[k.id]; toast('Stunden nach Lehrplan aufgebaut: ' + p.items.length + (p.einheiten && hatDoppel(k) ? ' Einheiten.' : ' Stunden.') + (war ? ` Die Kopplung mit ${war} ist gelöst, bei Bedarf neu koppeln.` : '')); lnFrage(k, lnListe, () => nachErzeugen(k, ui.kiAuto !== false)); } }
  else if (act === 'itEdit') { const k = pk(); stundeOeffnenNachId(k.id, v, 'bearbeiten'); }
  else if (act === 'ex') exportieren(v);
  else if (act === 'macOpen') macOpen();
  else if (act === 'ist') { const [kid, kk] = v.split(/\|(.+)/); ist(kid, kk, b.dataset.a); }
  else if (act === 'pufNutz') pufNutz(v);
  else if (act === 'ausPuf') { const [kid, id] = v.split('|'); $('toast').hidden = true; pufferNutzen(kid, id); }
  else if (act === 'vtStunde') vtStundeDlg(v);
  else if (act === 'koppeln') { const k = pk(); if (k) koppelnDlg(k); }
  else if (act === 'entkoppeln') { const k = pk(); if (k) entkoppeln(k); }
  else if (act === 'ferOH') ferOH();
  else if (act === 'seqVon') { const k = pk(); if (k) { closeDlg(); seqUebernehmenDlg(k); } }
  else if (act === 'mat' || act === 'haEdit') { const {k, r} = stundeVon(v); if (!r?.it) return; const p = plan(k.id);
    if (act === 'mat') await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, mat: !x.mat} : x), r.it.mat ? 'Als nicht vorbereitet markiert.' : 'Als vorbereitet markiert.');
    else openForm('Hausaufgabe · ' + kLabel(k) + ', ' + kurzD(r.d), [{k: 'ha', l: 'Hausaufgabe bis zur nächsten Stunde (leer lassen zum Entfernen)', t: 'area'}], {ha: r.it.ha || ''}, async f => { await planSetzen(plan(k.id), plan(k.id).items.map(x => x.id === r.it.id ? {...x, ha: f.ha.trim()} : x), f.ha.trim() ? 'Hausaufgabe gespeichert. Sie erscheint in der nächsten Stunde.' : 'Hausaufgabe entfernt.'); }); }
  else if (act === 'todoAdd') todoNeu();
  else if (act === 'todoDel') { const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id); if (d) await put('einstellungen', {...d, items: d.items.filter(x => x.id !== v)}); }
  else if (act === 'alleAb') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alle abhaken?'; return; } const ks = klassenSj(ui.sj); alleAb(v ? [v] : (ui.klasse ? [ui.klasse] : ks.map(k => k.id))); }
  else if (act === 'wk') { ui.woche = v === '0' ? '' : wocheSchritt(Number(v)); render(); }
  else if (act === 'wSlot') stundeOeffnen(v);
  else if (act === 'matZeig') matZeig(v);
  else if (act === 'verlauf') verlaufDlg(v);
  else if (act === 'lnBau') lnBau(v);
  else if (act === 'ichKann') ichKannDlg(v);
  else if (act === 'ichKannPdf') ichKannPdf(v);
  else if (act === 'ichKannTxt') { closeDlg(); kopieren(ichKannText(v), 'Checkliste'); }
  else if (act === 'spiral') spiralKi(v, b);
  else if (act === 'lnAuto') { lnAuto(); lnDlgRender(); }
  else if (act === 'lnSave') lnSpeichern();
  else if (act === 'lnPdf') { await lnSpeichern(true); lnPdf(v); }
  else if (act === 'lnKopie') { await lnSpeichern(true); kopieren(lnText(v), 'Aufgaben'); }
  else if (act === 'ankKopie') { const {k, r} = stundeVon(v); if (r?.it) kopieren(ankText(k, r), 'Ankündigung'); }
  else if (act === 'fb') { const {k, r} = stundeVon(v); if (!r?.it) return; const p = plan(k.id), a = b.dataset.a;
    if (a === 'notiz') openForm('Rückmeldung zur Stunde', [{k: 'fbNotiz', l: 'Was soll nächstes Jahr anders laufen?', t: 'area'}], {fbNotiz: r.it.fbNotiz || ''}, async f => { await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, fbNotiz: f.fbNotiz.trim()} : x), 'Rückmeldung gespeichert.'); });
    else await planSetzen(p, p.items.map(x => x.id === r.it.id ? {...x, fb: x.fb === a ? '' : a} : x), 'Rückmeldung gespeichert. Sie erscheint, wenn du die Sequenz nächstes Jahr übernimmst.'); }
  else if (act === 'ergebnis') ergebnisDlg(v);
  else if (act === 'vertretung') vertretungDlg(v);
  else if (act === 'vertPdf') vertretungPdf(v);
  else if (act === 'verlaufNeu') verlaufErzeugen(v);
  else if (act === 'verlaufKopie') { const {r} = stundeVon(v); if (r?.it?.verlauf) kopieren(verlaufText(r.it), 'Stundenverlauf'); }
  else if (act === 'itEditV') { const {k, r} = stundeVon(v); if (r?.it) editItem(k, plan(k.id), r.it.id); }
  else if (act === 'wDruck') wocheDruck(wocheStart());
  else if (act === 'matKopie') { const m = matById(v); if (m) { closeDlg(); kopieren(m.text, 'Aufgabentext'); } }
  else if (act === 'matWahl') { const {k, r} = stundeVon(v); if (r?.it) matWahl(k, plan(k.id), r.it); }
  else if (act === 'cmdk') cmdkAuf();
  else if (act === 'kbIt') { const {r} = stundeVon(v); if (r?.it) kopieren(kbText(r.it), 'Stundenthema'); }
  else if (act === 'kbTag') kopieren(wocheText(wocheStart(), v), 'Klassenbuch-Text');
  else if (act === 'kbWoche') kopieren(wocheText(wocheStart()), 'Wochenübersicht');
  else if (act === 'macGo') macGo();
  else if (act === 'copyExp') { try { await navigator.clipboard.writeText($('expTxt').value); toast('Kopiert.'); } catch { $('expTxt').select(); toast('Bitte mit Strg+C kopieren.'); } }
  else if (act === 'kiThema') { const k = pk(); kiTitel(k, plan(k.id), true, v); }
  else if (act === 'kiTitel' || act === 'kiAlle') { const k = pk(); if (act === 'kiAlle' && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alle überschreiben?'; return; } kiTitel(k, plan(k.id), act === 'kiAlle'); }
  else if (act === 'undo') rueckgaengig();
  else if (act === 'abd') abdeckung(pk());
  else if (act === 'kiStop') app.ctl?.abort();
  else if (act.startsWith('pl:')) platform.aktion(act, {toast, neu: () => { $('platOpt').innerHTML = platform.einstellungenHtml(); }});
  else if (act === 'bkExport') bkExport();
  else if (act === 'sbJetzt') sbJetzt();
  else if (act === 'sbHol') sbHol(v);
  else if (act === 'sbHolOk') sbHolOk(b);
  else if (act === 'sbDl') sbDl(v);
  else if (act === 'hilfe') $('hilfe').open ? $('hilfe').close() : hilfeAuf(v);
  else if (act === 'hilfeT') hilfeAuf(v);
  else if (act === 'hilfeGeh') { ev.preventDefault(); hilfeGeh(v); }
  else if (act === 'hilfeZu') $('hilfe').close();
  else if (act === 'bkRestore') bkRestore(b);
  else if (act === 'abglAnwenden') abglAnwenden(true);
  else if (act === 'abglNurHier') abglAnwenden(false);
  else if (act === 'abglExport') abglExport();
  else if (act === 'abglOrdner') abglOrdnerWaehlen();
  else if (act === 'tag') { const t = termineSj(ui.sj).find(x => x.von <= v && (x.bis || x.von) >= v); editTermin(t || null, {von: v, art: 'tag'}); }
  else if (act === 'klNeu') startAssistent();
  else if (act === 'willkommen') { if ($('hilfe').open) $('hilfe').close(); willkommenAuf(); }
  else if (act === 'lpNeu') lehrplanEinfuegen(null);
  else if (act === 'lpPrompt') { const k = v === 'leer' ? null : pk(); promptKopieren(k ? {fach: k.fach, jgst: k.jgst, kurs: k.kurs || ''} : null, b); }
  else if (act === 'lpExp') lehrplanExport(v);
  else if (act === 'lpWandeln') { if (await eigeneUebernehmen(v)) renderLehrplan(); }
  else if (act === 'lpAlle') { const g = lehrplanGruppen(S.themen); if (lpWahl.size === g.length) lpWahl.clear(); else g.forEach(x => lpWahl.add(x.key)); renderLehrplan(); }
  else if (act === 'lpKlasse') { const k = pk(), wieder = $('dlg').open && $('cfgBox'); lehrplanEinfuegen({fach: k.fach, jgst: Number(k.jgst), kurs: k.kurs || ''}, () => { if (wieder) setTimeout(() => cfgOpen(k), 0); else cfgNeu(k); }); }
  else if (act === 'klEdit') editKlasse(S.klassen.find(k => k.id === v));
  else if (act === 'klKal') { ui.klasse = v; location.hash = 'kalender'; }
  else if (act === 'klPlan') { ui.klasse = v; location.hash = 'planung'; }
  else if (act === 'klCopy') klassenKopieren();
  else if (act === 'lstNeu') lstEdit(v, null);
  else if (act === 'lstEdit') lstEdit(v, Number(b.dataset.i));
  else if (act === 'tmNeu') editTermin(null);
  else if (act === 'tmEdit') editTermin(S.termine.find(t => t.id === v));
  else if (act === 'tmDel') toast(`„${S.termine.find(t => t.id === v)?.titel || 'Termin'}“ löschen?`, undefined, [['tmDelJa', v, 'Löschen']]);
  else if (act === 'tmDelJa') { const t = S.termine.find(x => x.id === v); if (await del('termine', v)) toast(`„${t?.titel || 'Termin'}“ gelöscht.`); }
  else if (act === 'preset') { const [art, titel, tage] = PRESETS[Number(b.dataset.i)]; let von = heute(); while (wd(von) > 5) von = add(von, 1); editTermin(null, {art, titel, von, bis: tage > 1 ? add(von, tage - 1) : ''}); }
  else if (act === 'dienstNeu') dienstDlg(null);
  else if (act === 'dienstEdit') dienstDlg(S.dienste.find(x => x.id === v));
  else if (act === 'dienstDel') dienstLoeschenFragen(v);
  else if (act === 'rgNeu') editRegel(null);
  else if (act === 'rgEdit') editRegel(S.regeln.find(r => r.id === v));
  else if (act === 'rgStd') { const fs = listen().faecher, genutzt = fs.filter(f => S.klassen.some(k => k.fach === f.k)), neu = stdRegeln(genutzt.length ? genutzt : fs, S.regeln); for (const r of neu) await put('regeln', {id: newId('r'), ...r}); toast(neu.length ? 'Vorschläge angelegt. Bitte prüfen.' : 'Alle Fächer haben schon Regeln.'); }
  else if (act === 'thNeu') { const k = pk(), wieder = $('dlg').open && $('cfgBox'); themenAnlegen(k, () => { if (wieder) setTimeout(() => cfgOpen(k), 0); else cfgNeu(k); }); }
  else if (act === 'thEdit') { const k = pk(), wieder = $('dlg').open && $('cfgBox'); themaBearbeiten(v, gel => { if (gel) { const c = cfgFuer(k); c.themen = c.themen.filter(x => x.id !== gel); } if (wieder) setTimeout(() => cfgOpen(k), 0); else cfgNeu(k); }); }
  else if (act === 'ferNeu') { const s = sjInfo(ui.sj); await sjSpeichern({ferien: [...s.ferien, {n: 'Zusätzlich frei', von: s.start, bis: s.start}]}); }
  else if (act === 'ferDel') { const s = sjInfo(ui.sj); await sjSpeichern({ferien: s.ferien.filter((_, i) => i !== Number(b.dataset.i))}); }
  else if (act === 'sjNeu') sjHinzufuegen();
  else if (act === 'sjReset') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich zurücksetzen?'; return; } delete b.dataset.sure; b.textContent = 'Amtliche Termine wiederherstellen'; if (S.schuljahre.find(x => x.id === ui.sj)) await del('schuljahre', ui.sj); toast('Amtliche Termine wiederhergestellt.'); }
});initHilfeTasten2();

document.addEventListener('change', async ev => {
  if (ev.target.dataset?.thfarbe !== undefined) { const t = thema(ev.target.dataset.thfarbe); if (t) await put('themen', {...t, farbe: Number(ev.target.value)}); return; }
  if (ev.target.dataset?.lpw !== undefined) { ev.target.checked ? lpWahl.add(ev.target.dataset.lpw) : lpWahl.delete(ev.target.dataset.lpw); renderLehrplan(); return; }
  if (ev.target.dataset?.todo) { const id = 'todo-' + wocheStart(), d = S.einstellungen.find(x => x.id === id); if (d) await put('einstellungen', {...d, items: d.items.map(x => x.id === ev.target.dataset.todo ? {...x, done: ev.target.checked} : x)}); return; }
  if (ev.target.dataset?.todoAuto) { const d = S.einstellungen.find(x => x.id === 'todoAuto') || {id: 'todoAuto', done: {}}; await put('einstellungen', {...d, done: {...d.done, [ev.target.dataset.todoAuto]: ev.target.checked}}); return; }
  if (ev.target.dataset?.uiopt) { const t = ev.target, k = t.dataset.uiopt; ui[k] = t.type === 'checkbox' ? t.checked : ['bkErinnern', 'bkAuto', 'bkBehalten'].includes(k) ? Number(t.value) || 0 : t.value; saveUi();
    if (k === 'ruhig') darst_(); else if (k === 'bkErinnern' || k === 'bkAuto') renderEinst(); else if (k === 'bkBehalten') sbAufraeumen(); else if (k === 'abglAuto') { renderEinst(); abglAuto(); }
    toast(k === 'start' ? 'Gilt beim nächsten Öffnen.' : 'Gespeichert.'); return; }
  if (ev.target.dataset?.plchg) { platform.aktion(ev.target.dataset.plchg, {toast, neu: () => { $('platOpt').innerHTML = platform.einstellungenHtml(); }}); return; }
  if (ev.target.closest?.('#macForm')) { macInfo(); return; }
  const t = ev.target;
  if (t.id === 'thFile' && t.files[0]) { themenImport(await t.files[0].text()); t.value = ''; }
  if (t.id === 'abglFile' && t.files[0]) { abglPruefen(await t.files[0].text()); t.value = ''; }
  if (t.id === 'bkFile' && t.files[0]) { bkPruefen(await t.files[0].text()); t.value = ''; }
  if (t.id === 'selSj') { ui.sj = t.value; ui.klasse = ''; t.blur(); render(); }
  if (t.id === 'tmArt') { ui.tmArt = t.value; renderTermine(); }
  if (t.dataset.sjf && t.value) await sjSpeichern({[t.dataset.sjf]: t.value});
  if (t.dataset.fer !== undefined) { const s = sjInfo(ui.sj), f = s.ferien.map(x => ({...x})); f[Number(t.dataset.fer)][t.dataset.f] = t.value; await sjSpeichern({ferien: f}); }
  if (t.dataset.ft) { const s = sjInfo(ui.sj); await sjSpeichern({aus: t.checked ? s.aus.filter(d => d !== t.dataset.ft) : [...s.aus, t.dataset.ft]}); }
  if (t.dataset.ln) { const k = pk(), c = cfgFuer(k), x = c.ln[Number(t.dataset.i)]; c.lnAuto = false; if (t.dataset.ln === 'typ') x.typ = t.value; else { x.wunsch = t.value; if (t.value) x.hj = t.value <= sjInfo(k.sj).hj ? 1 : 2; } cfgNeu(k); }
  if (t.dataset.cfg) { const k = pk(), c = cfgFuer(k); if (t.dataset.cfg === 'uebung') c.uebung = t.checked; else if (t.dataset.cfg === 'on') c.themen[Number(t.dataset.i)].on = t.checked; else c.themen[Number(t.dataset.i)].std = Math.max(1, Number(t.value) || 1); cfgNeu(k); }
  if (t.dataset.zt) { const z = zeiten(); if (t.dataset.zt === 'dauer') z.dauer = Number(t.value) || 45; else if (/^\d{1,2}:\d{2}$/.test(t.value)) z.beginn[Number(t.dataset.zt)] = t.value.padStart(5, '0'); else { toast('Bitte Uhrzeit als hh:mm eingeben.'); return; } await put('einstellungen', {id: 'zeiten', ...z}); toast('Gespeichert.'); }
  if (t.dataset.ag) { await put('einstellungen', {...allg(), id: 'allg', [t.dataset.ag]: t.type === 'checkbox' ? t.checked : Number(t.value) || 0}); toast(t.dataset.ag === 'doppel' ? (t.checked ? 'Doppelstunden zählen jetzt als eine Einheit.' : 'Jede Stunde wird einzeln geplant.') + ' Sequenzen bitte neu erzeugen.' : t.dataset.ag.startsWith('f_') ? (t.checked ? 'Eingeblendet.' : 'Ausgeblendet.') : 'Gespeichert.'); }
});initHilfeTasten3();

render();
let abglGestartet = false, ohGestartet = false, wkGeprueft = false;
(async () => {
  /* Plattform-Adapter: Claude-Artifact heute, später Tauri und Browser (PWA) */
  const {store: db, ai: sm, files: dl} = await platform.init();
  app.ki = sm || null; app.downloads = dl || null;
  let timer;
  const onChange = () => { if (loaded.size === COLL.length) { farbenNachholen(); schemaPruefen(); if (!wkGeprueft) { wkGeprueft = true; setTimeout(() => { if (wkAutomatisch() && !document.querySelector('dialog[open]')) willkommenAuf(); }, 500); } clearTimeout(timer); if (!sbGestartet) setTimeout(sbStart, 1500); abglPlan(!abglGestartet); abglGestartet = true; if (!ohGestartet) { ohGestartet = true; setTimeout(ferienAuto, 4000); } $('state').textContent = 'Synchronisiert'; $('state').title = 'Mit der Datenbank synchronisiert'; $('state').className = 'state ok'; } if (!$('dlg').open && !drag) render(); };
  if (db) {
    app.store = dbStore(db, onChange, e => { clearTimeout(timer); $('state').textContent = 'Datenbank nicht erreichbar (' + (e?.code || 'Fehler') + ')'; $('state').className = 'state err'; });
    timer = setTimeout(() => { $('state').textContent = 'Datenbank antwortet noch nicht'; }, 10000);
  } else { app.store = memStore(() => { farbenNachholen(); schemaPruefen(); render(); }); $('state').textContent = 'Ohne Datenbank: Änderungen bleiben nur bis zum Schließen'; $('state').className = 'state err'; }
  app.store.start();
  platform.start({toast});
  updateWaechter({zeigen: anwenden => updateLeiste(anwenden)});
  if (sicherungFaellig(ui, heute())) setTimeout(() => { ui.bkErinnert = heute(); saveUi();
    const t = $('toast'); t.innerHTML = `<span>${ui.bkLetzt ? 'Deine letzte Datensicherung ist vom ' + esc(kurzD(ui.bkLetzt)) + '.' : 'Du hast noch keine Datensicherung heruntergeladen.'}</span><button class="tbtn" data-act="bkErJetzt">Jetzt sichern</button><button class="tbtn" data-act="bkErSpaeter">Später</button>`; t.hidden = false; clearTimeout(app.toastT); app.toastT = setTimeout(() => { t.hidden = true; }, 12000); }, 2500);
})();

/* Nach dem Aufbau der Stunden: wo sollen die Leistungsnachweise hin? Leer = gleichmäßig verteilen. */
function lnFrage(k, L, danach) {
  if (!L.length) { danach?.(); return; }
  openForm('Wo sollen die Leistungsnachweise hin?', L.map((x, i) => ({k: 'w' + i, l: `${LNT[x.typ]} im ${x.hj}. Halbjahr (Datum, leer = automatisch)`, t: 'date'})),
    Object.fromEntries(L.map((x, i) => ['w' + i, x.wunsch || ''])), async v => {
      const ln = L.map((x, i) => ({...x, wunsch: v['w' + i] || ''}));
      const p = erzeugen(k, {...cfgFuer(k), ln});
      if (await put('plaene', p)) { delete cfgEdit[k.id]; toast(`Leistungsnachweise eingeplant (${ln.length}).`); danach?.(); }
    }, null, [['Später festlegen', () => { toast('Leistungsnachweise bleiben offen. Festlegen kannst du sie später in der Planung.'); danach?.(); }]], 'Einplanen');
}
