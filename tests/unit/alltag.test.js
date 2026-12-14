import {describe, it, expect, beforeEach} from 'vitest';
import {S} from '../../src/core/zustand.js';
import {sjInfo} from '../../src/core/schuljahr.js';
import {themenFuer, stdVorschlag, lnStandard, erzeugen, zuordnen} from '../../src/core/sequenz.js';
import {key} from '../../src/core/datum.js';
import {ausfallEintragen, ausfallFolgen, ampel, verzugVon, angleichen, nurHier, ferienAusOH, sjAusFerien, ferienUnterschiede, LOKAL} from '../../src/core/alltag.js';
import {laden, klasse} from './helfer.js';

const cfgNeu = k => { const th = themenFuer(k); return {themen: th.map(t => ({id: t.id, std: stdVorschlag(t, th), on: true})), uebung: true, ln: lnStandard(k)}; };
const neuerPlan = kid => { const k = klasse(kid), p = erzeugen(k, cfgNeu(k)); S.plaene = [...S.plaene.filter(x => x.id !== kid), p]; return {k, p}; };

beforeEach(() => laden());

describe('Stundenausfall mit einem Klick', () => {
  it('Ausfall bindet einen Platzhalter, der Stoff rückt eine Einheit weiter', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p);
    const r = rows[3], vorher = r.it.id;
    const p2 = {...p, items: ausfallEintragen(p.items, key(r))};
    const rows2 = zuordnen(k, p2).rows;
    expect(rows2[3].it.ist).toBe('weg');
    expect(rows2[4].it.id).toBe(vorher);
    expect(verzugVon(p2)).toBe(1);
  });
  it('meldet, welcher Stoff hinter den nächsten Leistungsnachweis rutscht', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p);
    const iLn = rows.findIndex(r => r.it.typ === 'sa');
    /* direkt vor der Wiederholungsstunde liegt Stoff; fällt eine frühe Stunde aus, wandert genau eine Einheit Stoff dahinter, falls kein Puffer davor */
    const ab = rows[1].d, p2 = {...p, items: ausfallEintragen(p.items, key(rows[1]))};
    const f = ausfallFolgen(k, p, p2, ab);
    expect(f.ln.id).toBe(rows[iLn].it.id);
    expect(f.rutscht.length + f.puffer.length).toBeGreaterThan(0);
    expect(f.rutscht.every(x => x.typ === 'stoff' || x.typ === 'uebung')).toBe(true);
  });
});

describe('Ist gegen Soll', () => {
  it('grün ohne Rückstand', () => {
    const {k, p} = neuerPlan('k9a');
    const a = ampel(k, p, '2026-10-01');
    expect(a.farbe).toBe('gruen');
    expect(a.grenzeArt).toBe('hj');
    expect(a.einheitenBis).toBeGreaterThan(10);
  });
  it('gelb bei aufholbarem Rückstand, rot wenn die Puffer nicht reichen', () => {
    const {k, p} = neuerPlan('k9a'), {rows} = zuordnen(k, p), hd = '2026-10-01';
    const vergangen = rows.filter(r => r.d <= hd && r.it.typ === 'stoff');
    let items = ausfallEintragen(p.items, key(vergangen[0]));
    const a1 = ampel(k, {...p, items}, hd);
    expect(a1.verzug).toBe(1);
    expect(a1.farbe).toBe('gelb'); /* Überhang am Jahresende fangen die Puffer noch auf */
    expect(a1.ueberhang).toBe(0);
    for (const r of vergangen.slice(1)) items = ausfallEintragen(items, key(r));
    const a2 = ampel(k, {...p, items}, hd);
    expect(a2.verzug).toBe(vergangen.length);
    if (a2.verzug > a2.pufG) expect(a2.farbe).toBe('rot');
    expect(a2.text).toMatch(/Rückstand/);
  });
  it('genutzter Puffer baut Rückstand ab', () => {
    const {p} = neuerPlan('k9a');
    const items = ausfallEintragen(p.items, '2026-09-22|03');
    const pu = items.find(x => x.typ === 'puffer' && !x.ist);
    expect(verzugVon({items: items.map(x => x === pu ? {...x, verbraucht: true} : x)})).toBe(0);
  });
});

describe('Parallelklassen angleichen', () => {
  const A = [{id: 'a', typ: 'stoff', titel: 'A'}, {id: 'b', typ: 'stoff', titel: 'B', ha: 'S. 12'}, {id: 's', typ: 'sa', titel: '1. SA', fix: '2026-11-10|03'}];
  it('übernimmt Reihenfolge und Inhalte, lässt Ist-Stand und Termine der Zielklasse', () => {
    const B = [{id: 'b', typ: 'stoff', titel: 'alt', gehalten: '2026-09-20|01', ist: 'ok'}, {id: 'a', typ: 'stoff', titel: 'A'}, {id: 's', typ: 'sa', titel: '1. SA', fix: '2026-11-12|01'}];
    const r = angleichen([A[1], A[0], A[2]].map(x => ({...x, titel: x.titel + '!'})), B);
    expect(r.map(x => x.id)).toEqual(['b', 'a', 's']);
    expect(r[0]).toMatchObject({titel: 'B!', ha: 'S. 12', gehalten: '2026-09-20|01', ist: 'ok'});
    expect(r[2].fix).toBe('2026-11-12|01');
  });
  it('neue Einheiten kommen dazu, gelöschte gehen, eigene Ausfälle bleiben', () => {
    const B = [{id: 'a', typ: 'stoff', titel: 'A'}, {id: 'w', typ: 'puffer', titel: 'Ausgefallen', ist: 'weg', gehalten: '2026-09-22|01'}, {id: 'x', typ: 'stoff', titel: 'weg damit'}];
    const r = angleichen(A, B, kk => kk.replace('10|03', '12|01'));
    expect(r.map(x => x.id)).toEqual(['a', 'w', 'b', 's']);
    expect(r.find(x => x.id === 's').fix).toBe('2026-11-12|01');
  });
  it('Einheiten, die nur eine Klasse hat, wandern nicht zur anderen', () => {
    const src = [...A, {id: 'n', typ: 'stoff', titel: 'Fortsetzung', nach: true}];
    expect(angleichen(src, []).map(x => x.id)).toEqual(['a', 'b', 's']);
    const behalten = angleichen([], [{id: 'g', typ: 'stoff', titel: 'G', gehalten: '2026-09-15|01'}]);
    expect(behalten).toHaveLength(1);
    expect(nurHier(behalten[0])).toBe(true);
  });
  it('hin und zurück ändert nichts', () => {
    const {k, p} = neuerPlan('k9a');
    const B = angleichen(p.items, []), A2 = angleichen(B, p.items);
    expect(A2).toEqual(p.items);
    expect(zuordnen(k, {...p, items: A2}).rows.length).toBeGreaterThan(0);
  });
});

describe('Ferien aus OpenHolidays', () => {
  const e = (n, von, bis) => ({startDate: von, endDate: bis, type: 'School', name: [{language: 'DE', text: n}], subdivisions: [{code: 'DE-BY'}]});
  const API = [e('Sommerferien', '2026-08-03', '2026-09-14'), e('Herbstferien', '2026-11-02', '2026-11-06'), e('Buß- und Bettag', '2026-11-18', '2026-11-18'),
    e('Weihnachtsferien', '2026-12-24', '2027-01-08'), e('Winterferien', '2027-02-08', '2027-02-12'), e('Osterferien', '2027-03-22', '2027-04-02'),
    e('Pfingstferien', '2027-05-18', '2027-05-28'), e('Sommerferien', '2027-08-02', '2027-09-13')];
  it('ergibt dieselben Daten wie die amtliche Tabelle', () => {
    const oh = ferienAusOH(API, '2026-27');
    expect(oh.se).toBe('2026-09-14');
    expect(oh.ns).toBe('2027-08-02');
    expect(oh.ferien.map(f => f.n)).toEqual(['Allerheiligenferien', 'Weihnachtsferien', 'Frühjahrsferien', 'Osterferien', 'Pfingstferien']);
    const neu = sjAusFerien(oh), sj = sjInfo('2026-27');
    expect(neu.start).toBe(sj.start);
    expect(neu.ende).toBe(sj.ende);
    expect(ferienUnterschiede(sj, neu)).toEqual([]);
  });
  it('meldet Abweichungen lesbar', () => {
    const anders = API.map(x => x.name[0].text === 'Osterferien' ? {...x, startDate: '2027-03-23'} : x);
    const u = ferienUnterschiede(sjInfo('2026-27'), sjAusFerien(ferienAusOH(anders, '2026-27')));
    expect(u).toEqual(['Osterferien: 22.3.2027 – 2.4.2027 → 23.3.2027 – 2.4.2027']);
  });
  it('unvollständige Antwort ergibt nichts', () => {
    expect(ferienAusOH(API.slice(1), '2026-27')).toBeNull();
    expect(ferienAusOH(null, '2026-27')).toBeNull();
  });
});

describe('Schuljahr ohne Daten', () => {
  it('ergibt sich aus dem Kalender: ab August das neue', async () => {
    const {sjNachDatum} = await import('../../src/core/schuljahr.js');
    expect(sjNachDatum('2030-09-01')).toBe('2030-31');
    expect(sjNachDatum('2031-03-15')).toBe('2030-31');
    expect(sjNachDatum('2031-08-01')).toBe('2031-32');
  });
});

describe('Planungsstatus „geplant“ je Klasse', () => {
  it('bleibt bei der Angleichung an eine Parallelklasse eigen', () => {
    const {p} = neuerPlan('k9a');
    const quelle = p.items.map(x => ({...x, geplant: true}));
    const ziel = p.items.map(x => ({...x, geplant: undefined}));
    const neu = angleichen(quelle, ziel);
    expect(neu.length).toBeGreaterThan(0);
    expect(neu.some(x => x.geplant)).toBe(false);
  });
  it('steht in der Liste der klasseneigenen Felder', () => {
    expect(LOKAL).toContain('geplant');
  });
});
