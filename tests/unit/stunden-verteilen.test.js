import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {offeneThemen, themenFuer, stdVorschlag, lnStandard, erzeugen, zuordnen, pruef, stoffItems, verteilenAnwenden, inhalteGleichmaessig, unverteilt, stundenTitel, lbTitel,
  lnEinfuegen, lnEntfernen, lnNummeriere, lnKandidaten, lnNachVerschieben, verschieben, doppelTeilen, doppelZusammen} from '../../src/core/sequenz.js';
import {STANDARD_ARTEN, artenListe, artFuer, artStandard, ersteStunden} from '../../src/core/stundenarten.js';
import {key} from '../../src/core/datum.js';
import {laden, klasse} from './helfer.js';

const cfgNeu = k => { const th = themenFuer(k); return {themen: th.map(t => ({id: t.id, std: stdVorschlag(t, th), on: true})), uebung: true, ln: lnStandard(k)}; };
const neuerPlan = kid => { const k = klasse(kid), p = erzeugen(k, cfgNeu(k)); S.plaene = [...S.plaene.filter(x => x.id !== kid), {...p, cfg: cfgNeu(k)}]; return {k, p: S.plaene.find(x => x.id === kid)}; };
beforeEach(() => laden());

describe('Stundenarten', () => {
  it('Standardliste und Bereinigung', () => {
    expect(artenListe(undefined).map(a => a.n)).toEqual(['Einführung', 'Erarbeitung', 'Übung', 'Wiederholung', 'Vertiefung', 'Projekt']);
    const L = artenListe([{id: 'a', n: ' Input '}, {id: 'a', n: 'doppelt'}, {id: 'b', n: ''}, {id: 'c', n: 'Test'}]);
    expect(L.slice(0, 2)).toEqual([{id: 'a', n: 'Input'}, {id: 'c', n: 'Test'}]);
    expect(L.map(a => a.id)).toEqual(['a', 'c', 'ein', 'erarb', 'ue', 'wh']); /* Pflichtarten kommen zurück */
    expect(artenListe([{id: 'x', n: ''}])).toEqual(STANDARD_ARTEN);
  });
  it('Standardart: erste Stunde Einführung, weitere Erarbeitung, Übung Übung', () => {
    expect(artStandard({typ: 'stoff'}, true)).toBe('ein');
    expect(artStandard({typ: 'stoff'}, false)).toBe('erarb');
    expect(artStandard({typ: 'uebung'}, true)).toBe('ue');
    expect(artStandard({typ: 'uebung', titel: 'Wiederholung und Übung zur 1. Schulaufgabe'})).toBe('wh');
  });
  it('gewählte Art zählt, eine gelöschte fällt auf die Standardart zurück', () => {
    expect(artFuer({typ: 'stoff', art: 'vt'}).n).toBe('Vertiefung');
    const ohneVt = artenListe(STANDARD_ARTEN.filter(a => a.id !== 'vt'));
    expect(artFuer({typ: 'stoff', art: 'vt'}, ohneVt, false).n).toBe('Erarbeitung');
    /* eine Pflichtart lässt sich nicht löschen, ein umbenannter Standard bleibt sichtbar */
    const umbenannt = artenListe(STANDARD_ARTEN.filter(a => a.id !== 'erarb').concat([{id: 'erarb', n: 'Aufbau'}]));
    expect(artFuer({typ: 'stoff'}, umbenannt, false).n).toBe('Aufbau');
    expect(artenListe(STANDARD_ARTEN.filter(a => a.id !== 'erarb')).some(a => a.id === 'erarb')).toBe(true);
  });
  it('ersteStunden findet die erste Stunde je Themenblock', () => {
    const {k, p} = neuerPlan('k9a'), rows = zuordnen(k, p).rows, ids = ersteStunden(rows);
    const themen = [...new Set(p.items.filter(x => x.typ === 'stoff').map(x => x.themaId))];
    expect(ids.size).toBeGreaterThanOrEqual(themen.length);
    expect(ids.has(p.items.find(x => x.typ === 'stoff').id)).toBe(true);
  });
});

describe('Stunden verteilen', () => {
  it('neue Klasse: jede Unterrichtsstunde trägt nur den Lernbereich und gilt als nicht verteilt', () => {
    const {p} = neuerPlan('k9a'), st = p.items.filter(x => x.typ === 'stoff');
    expect(st.length).toBeGreaterThan(0);
    expect(st.every(x => x.verteilt === false && x.inhalte.length === 0 && /^Lernbereich \d: /.test(x.titel))).toBe(true);
    expect(unverteilt(p.items, st[0].themaId)).toBe(true);
  });
  it('stundenTitel nimmt die Köpfe der Inhalte, ohne Fachbegriffe', () => {
    expect(stundenTitel(['Kaufvertrag: Abschluss', 'Zahlung', 'Fachbegriffe: x'])).toBe('Kaufvertrag, Zahlung');
  });
  it('inhalteGleichmaessig: alle Inhalte, Reihenfolge, Wiederholung bei zu wenigen', () => {
    const t = {inhalte: ['a', 'b', 'c', 'd', 'e']};
    expect(inhalteGleichmaessig(t, 2).flatMap(x => x.inhalte)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(inhalteGleichmaessig(t, 5).map(x => x.inhalte)).toEqual([['a'], ['b'], ['c'], ['d'], ['e']]);
    expect(inhalteGleichmaessig({inhalte: ['a', 'b']}, 4).map(x => x.inhalte)).toEqual([['a'], ['a'], ['b'], ['b']]);
    expect(inhalteGleichmaessig({inhalte: []}, 3)).toEqual([{inhalte: []}, {inhalte: []}, {inhalte: []}]);
  });
  it('verteilenAnwenden: Titel aus Inhalten, eigener Titel bleibt, leer = nicht verteilt, Fachbegriffe an letzter Stunde', () => {
    const t = {id: 't', titel: 'Wirtschaft', lernbereich: 'Lernbereich 2 (ca. 6 Std.)', inhalte: ['A: x', 'B', 'Fachbegriffe: f1']};
    const items = stoffItems(t, 3);
    expect(items.every(x => x.verteilt === false)).toBe(true);
    const neu = verteilenAnwenden(items, t, [{id: items[0].id, inhalte: ['A: x']}, {id: items[1].id, inhalte: ['B'], eigen: true, titel: 'Mein Titel'}, {id: items[2].id, inhalte: []}]);
    expect(neu[0]).toMatchObject({titel: 'A', inhalte: ['A: x']}); expect('verteilt' in neu[0]).toBe(false);
    expect(neu[1].titel).toBe('Mein Titel');
    expect(neu[2]).toMatchObject({verteilt: false, titel: 'Lernbereich 2: Wirtschaft', inhalte: ['Fachbegriffe: f1']});
    expect(unverteilt(neu, 't')).toBe(true);
  });
  it('eigene Themen ohne Inhalte haben nichts zu verteilen', () => {
    const items = stoffItems({id: 'e', titel: 'Projekt', lernbereich: '', inhalte: []}, 2);
    expect(items.map(x => x.titel)).toEqual(['Einstieg: Projekt', 'Fortsetzung: Projekt']);
    expect(items.some(x => x.verteilt === false)).toBe(false);
  });
  it('Prüfungsstoff: nicht verteilte Stunden bringen alle Inhalte des Themas mit', () => {
    const {k, p} = neuerPlan('k9a'), rows = zuordnen(k, p).rows, i = rows.findIndex(r => r.it.typ === 'sa');
    const th = themenFuer(k).find(t => t.id === rows.find(r => r.it.typ === 'stoff').it.themaId), stoff = pruef(rows, i).find(x => x.id === th.id);
    expect(stoff).toBeTruthy();
    expect(stoff.inhalte.length).toBeGreaterThan(0);
  });
});

describe('Ältere Pläne ohne Feld verteilt', () => {
  it('gelten als verteilt: nicht offen, Prüfungsstoff aus den eigenen Inhalten', () => {
    const {k, p} = neuerPlan('k9a'), th = themenFuer(k).find(t => t.id === p.items.find(x => x.typ === 'stoff').themaId);
    const alt = p.items.map(x => { const {verteilt, ...rest} = x; return rest.typ === 'stoff' ? {...rest, inhalte: ['Eigener Inhalt']} : rest; });
    expect(offeneThemen(p.items)).toEqual(expect.arrayContaining([th.id]));
    expect(offeneThemen(alt)).toEqual([]);
    expect(unverteilt(alt, th.id)).toBe(false);
    /* schon eine Stunde ohne Markierung: das Thema ist nicht mehr offen, es wird geprüft */
    const einzeln = [...p.items]; const i = einzeln.findIndex(x => x.themaId === th.id && x.typ === 'stoff'); const {verteilt, ...erste} = einzeln[i]; einzeln[i] = erste;
    expect(offeneThemen(einzeln)).not.toContain(th.id);
    const q = {...p, items: alt}, rows = zuordnen(k, q).rows, i2 = rows.findIndex(r => r.it.typ === 'sa');
    const stoff = pruef(rows, i2).find(g => g.id === th.id);
    expect(stoff.inhalte).toEqual(['Eigener Inhalt']); /* die eigenen Inhalte der Stunden, nicht alle des Themas */
    const neuRows = zuordnen(k, p).rows, mit = pruef(neuRows, neuRows.findIndex(r => r.it.typ === 'sa')).find(g => g.id === th.id);
    expect(mit.inhalte).toEqual(th.inhalte.filter(c => !/^fachbegriffe/i.test(c))); /* nicht verteilt: alle Inhalte des Lernbereichs */
  });
});

describe('Leistungsnachweise hinzufügen, entfernen, verschieben', () => {
  const lnItems = (k, p) => zuordnen(k, p).rows.filter(r => r.it && (r.it.typ === 'sa' || r.it.typ === 'ka'));
  it('Kandidaten sind freie Stunden, Warnung bei Mindestabstand', () => {
    const {k, p} = neuerPlan('k9a'), kand = lnKandidaten(k, p), sa = lnItems(k, p)[0];
    expect(kand.some(c => c.key === key(sa))).toBe(false);
    const nah = kand.find(c => Math.abs((new Date(c.d) - new Date(sa.d)) / 864e5) < 14 && c.d !== sa.d);
    expect(nah?.warn).toBeTruthy();
  });
  it('Kurzarbeit einfügen: Puffer wird aufgebraucht, Stundenzahl bleibt, cfg.ln wächst', () => {
    const {k, p} = neuerPlan('k9a'), alle = zuordnen(k, p).rows, vorher = alle.length, pi = alle.findIndex(r => r.it.typ === 'puffer' && !r.it.fix), ziel = lnKandidaten(k, p).find(c => c.key === key(alle[pi - 2]));
    const res = lnEinfuegen(k, p, {art: 'ka', key: ziel.key});
    expect(res.cfgLn.length).toBe(p.cfg.ln.length + 1);
    const q = {...p, items: res.items};
    const rows = zuordnen(k, q).rows;
    expect(rows.length).toBe(vorher);
    expect(rows.find(r => key(r) === ziel.key).it.typ).toBe('ka');
    expect(res.verdraengt).toBeLessThanOrEqual(0);
  });
  it('Schulaufgabe mit Wiederholungsstunde, Nummerierung nach Reihenfolge', () => {
    const {k, p} = neuerPlan('k9a'), alle = zuordnen(k, p).rows, pi = alle.findIndex(r => r.it.typ === 'puffer' && !r.it.fix), ziel = lnKandidaten(k, p).find(c => c.key === key(alle[pi - 2]));
    const res = lnEinfuegen(k, p, {art: 'sa', key: ziel.key, wh: true});
    const rows = zuordnen(k, {...p, items: res.items}).rows, sa = rows.filter(r => r.it.typ === 'sa').map(r => r.it.titel);
    expect(sa).toHaveLength(3);
    expect(sa.map(t => t[0])).toEqual(['1', '2', '3']);
    const i = rows.findIndex(r => key(r) === ziel.key);
    expect(rows[i - 1].it).toMatchObject({typ: 'uebung', fix: key(rows[i - 1])});
    expect(rows[i - 1].it.titel).toMatch(/zur \d\. Schulaufgabe/);
  });
  it('nicht freie Stunde: null', () => {
    const {k, p} = neuerPlan('k9a'), sa = lnItems(k, p)[0];
    expect(lnEinfuegen(k, p, {art: 'ka', key: key(sa)})).toBeNull();
    expect(lnEinfuegen(k, p, {art: 'ex', key: key(sa)})).toBeNull();
  });
  it('Entfernen nimmt die Wiederholungsstunde mit und ergänzt Puffer am Ende', () => {
    const {k, p} = neuerPlan('k9a'), sa = lnItems(k, p).find(r => r.it.typ === 'sa'), n = zuordnen(k, p).rows.length;
    const res = lnEntfernen(k, p, sa.it.id);
    expect(res.items.length).toBe(p.items.length);
    expect(res.items.some(x => x.id === sa.it.id)).toBe(false);
    expect(res.cfgLn.length).toBe(p.cfg.ln.length - 1);
    const rows = zuordnen(k, {...p, items: res.items}).rows;
    expect(rows).toHaveLength(n);
    expect(rows.filter(r => r.it.typ === 'sa')).toHaveLength(1);
    expect(rows.filter(r => r.it.typ === 'sa')[0].it.titel).toMatch(/^1\. Schulaufgabe/);
  });
  it('Entfernen eines gehaltenen oder normalen Eintrags ist nicht möglich', () => {
    const {k, p} = neuerPlan('k9a'), st = p.items.find(x => x.typ === 'stoff');
    expect(lnEntfernen(k, p, st.id)).toBeNull();
  });
  it('lnNummeriere fasst selbst benannte Titel nicht an', () => {
    const {k, p} = neuerPlan('k9a'), sa = p.items.find(x => x.typ === 'sa');
    const items = p.items.map(x => x.id === sa.id ? {...x, titel: 'Meine Prüfung'} : x);
    expect(lnNummeriere(k, {...p, items}).find(x => x.id === sa.id).titel).toBe('Meine Prüfung');
  });
  it('Verschieben: Wunschtermin in cfg.ln wird nachgezogen', () => {
    const {k, p} = neuerPlan('k9a'), rows = zuordnen(k, p).rows, i = rows.findIndex(r => r.it.typ === 'sa'), sa = rows[i];
    const ziel = rows[i + 4], items = verschieben(k, p, sa.it.id, key(ziel));
    const res = lnNachVerschieben(k, p, items, sa.it.id, sa.d);
    expect(res.cfgLn.some(x => x.typ === 'sa' && x.wunsch === ziel.d)).toBe(true);
    expect(res.cfgLn.some(x => x.typ === 'sa' && x.wunsch === sa.d)).toBe(false);
  });
});

describe('Doppelstunden teilen', () => {
  const erste = (k, p) => { const rows = zuordnen(k, p).rows; return rows.findIndex(r => r.len === 2 && r.it && !r.it.fix && r.it.typ === 'stoff'); };
  it('ohne geteilt ändert sich nichts (alte Pläne)', () => {
    const {k, p} = neuerPlan('k9a'); expect(p.geteilt).toBeUndefined();
    const rows = zuordnen(k, p).rows; expect(rows.some(r => r.len === 2)).toBe(true); expect(rows.every(r => r.len <= 2)).toBe(true);
  });
  it('Teilen: eine Einheit mehr, zwei Einzelstunden, der Rest rutscht nicht', () => {
    const {k, p} = neuerPlan('k9a'), i = erste(k, p), rows = zuordnen(k, p).rows, r = rows[i];
    const res = doppelTeilen(p, rows, i), q = {...p, items: res.items, geteilt: res.geteilt}, neu = zuordnen(k, q).rows;
    expect(res.items.length).toBe(p.items.length + 1);
    expect(neu.length).toBe(rows.length + 1);
    expect(neu[i].len).toBe(1); expect(neu[i + 1].len).toBe(1); expect(neu[i].std).toBe(r.std); expect(neu[i + 1].std).toBe(r.bis);
    expect(neu[i].it.id).toBe(r.it.id); expect(neu[i + 1].it.teilVon).toBe(r.it.id); expect(neu[i + 1].it.lokal).toBe(true);
    /* alles hinter der Doppelstunde liegt unverändert in der gleichen Stunde */
    rows.slice(i + 1).forEach((x, j) => expect(neu[i + 2 + j].it.id).toBe(x.it.id));
    expect(neu.every(x => x.it)).toBe(true);
  });
  it('nicht verteilte Stunde: zweite Hälfte ist ebenfalls nicht verteilt, verteilte Inhalte werden halbiert', () => {
    const {k, p} = neuerPlan('k9a'), i = erste(k, p), rows = zuordnen(k, p).rows, a = rows[i].it;
    expect(a.verteilt).toBe(false);
    expect(doppelTeilen(p, rows, i).items.find(x => x.teilVon === a.id)).toMatchObject({verteilt: false, themaId: a.themaId, titel: a.titel, inhalte: []});
    const inh = ['A: a', 'B: b', 'C: c'], items = p.items.map(x => x.id === a.id ? {...x, inhalte: inh, titel: stundenTitel(inh), verteilt: undefined} : x), p2 = {...p, items};
    const res = doppelTeilen(p2, zuordnen(k, p2).rows, i), a2 = res.items.find(x => x.id === a.id), b = res.items.find(x => x.teilVon === a.id);
    expect(a2.inhalte).toEqual(['A: a', 'B: b']); expect(b.inhalte).toEqual(['C: c']); expect(a2.titel).toBe('A, B'); expect(b.titel).toBe('C');
  });
  it('Leistungsnachweise, abgehakte Stunden und Einzelstunden lassen sich nicht teilen', () => {
    const {k, p} = neuerPlan('k9a'), rows = zuordnen(k, p).rows;
    const einzel = rows.findIndex(r => r.len === 1), sa = rows.findIndex(r => r.len === 2 && r.it.typ === 'sa');
    expect(doppelTeilen(p, rows, einzel)).toBeNull();
    if (sa >= 0) expect(doppelTeilen(p, rows, sa)).toBeNull();
    const i = erste(k, p), h = {...p, items: p.items.map(x => x.id === rows[i].it.id ? {...x, gehalten: key(rows[i])} : x)};
    expect(doppelTeilen(h, zuordnen(k, h).rows, zuordnen(k, h).rows.findIndex(r => r.it?.id === rows[i].it.id))).toBeNull();
  });
  it('Zusammenlegen macht Teilen rückgängig', () => {
    const {k, p} = neuerPlan('k9a'), i = erste(k, p), rows = zuordnen(k, p).rows, t = doppelTeilen(p, rows, i), q = {...p, items: t.items, geteilt: t.geteilt};
    const res = doppelZusammen(q, zuordnen(k, q).rows, i);
    expect(res.geteilt).toEqual([]); expect(res.items.map(x => x.id)).toEqual(p.items.map(x => x.id));
    const z = zuordnen(k, {...q, items: res.items, geteilt: res.geteilt}).rows; expect(z.length).toBe(rows.length); expect(z[i].len).toBe(2);
  });
  it('Zusammenlegen hängt Inhalte der zweiten Stunde an und stoppt bei festem Termin oder anderem Thema', () => {
    const {k, p} = neuerPlan('k9a'), i = erste(k, p), rows = zuordnen(k, p).rows, t = doppelTeilen(p, rows, i), a = rows[i].it;
    const mit = t.items.map(x => x.teilVon === a.id ? {...x, inhalte: ['Z: z'], ziele: ['Ziel']} : x), q = {...p, items: mit, geteilt: t.geteilt};
    const res = doppelZusammen(q, zuordnen(k, q).rows, i), a2 = res.items.find(x => x.id === a.id);
    expect(a2.inhalte).toEqual(['Z: z']); expect(a2.ziele).toEqual(['Ziel']); expect(a2.verteilt).toBeUndefined();
    const fest = {...q, items: mit.map(x => x.teilVon === a.id ? {...x, gehalten: key(zuordnen(k, q).rows[i + 1])} : x)};
    expect(doppelZusammen(fest, zuordnen(k, fest).rows, i).fehler).toMatch(/abgehakt|festen Termin/);
    const fremd = {...q, items: mit.map(x => x.teilVon === a.id ? {...x, teilVon: undefined, typ: 'uebung', themaId: 'anderes'} : x)};
    expect(doppelZusammen(fremd, zuordnen(k, fremd).rows, i).fehler).toMatch(/anderen Thema/);
  });
});
