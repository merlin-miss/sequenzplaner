import {describe, it, expect} from 'vitest';
import {wd} from '../../src/core/datum.js';
import {hjZeitraum, beschriftung, imHalbjahr, kurzDatumZ, monatsListe, relativ, tagArt, tagMarkierung, wochenRaster, wochentagDatum} from '../../src/core/kalender.js';

/* Schuljahr 2026/27 mit Zwischenzeugnis am 19.02.2027 (wie in den amtlichen Daten) */
const sj = {start: '2026-09-14', ende: '2027-07-30', hj: '2027-02-19'};

describe('Monatsliste und Halbjahresfilter', () => {
  it('liefert alle Monatsanfänge vom Schuljahresbeginn bis zum Ende', () => {
    const m = monatsListe(sj);
    expect(m[0]).toBe('2026-09-01');
    expect(m.at(-1)).toBe('2027-07-01');
    expect(m).toHaveLength(11);
  });

  it('1. Halbjahr: September bis Januar', () => {
    const m = monatsListe(sj).filter(x => imHalbjahr(x, '1'));
    expect(m.map(x => x.slice(5, 7))).toEqual(['09', '10', '11', '12', '01']);
  });

  it('2. Halbjahr: Februar bis Juli, auch wenn das Zwischenzeugnis im Februar liegt', () => {
    const m = monatsListe(sj).filter(x => imHalbjahr(x, '2'));
    expect(m.map(x => x.slice(5, 7))).toEqual(['02', '03', '04', '05', '06', '07']);
  });

  it('ganzes Jahr: alle Monate', () => {
    expect(monatsListe(sj).filter(x => imHalbjahr(x, '')))
      .toHaveLength(monatsListe(sj).length);
  });
});

describe('Zeitraum je Halbjahr', () => {
  it('ganzes Jahr, 1. und 2. Halbjahr', () => {
    expect(hjZeitraum(sj, '')).toEqual(['2026-09-14', '2027-07-30']);
    expect(hjZeitraum(sj, '1')).toEqual(['2026-09-14', '2027-01-31']);
    expect(hjZeitraum(sj, '2')).toEqual(['2027-02-01', '2027-07-30']);
  });
});

describe('Wochenraster', () => {
  it('beginnt jede Woche am Montag und enthält nur Mo–Fr', () => {
    for (const w of wochenRaster('2026-10-01')) {
      expect(w.tage).toHaveLength(5);
      expect(wd(w.mo)).toBe(1);
      w.tage.forEach((d, i) => { if (d) expect(wd(d)).toBe(i + 1); });
    }
  });

  it('Monatsanfang am Donnerstag: Mo und Mi bis Fr der ersten Woche sind leer, Do ist der 1.', () => {
    /* 1. Oktober 2026 ist ein Donnerstag */
    const erste = wochenRaster('2026-10-01')[0];
    expect(erste.mo).toBe('2026-09-28');
    expect(erste.tage).toEqual([null, null, null, '2026-10-01', '2026-10-02']);
  });

  it('Monatsanfang am Montag beginnt ohne Leerfeld', () => {
    /* 1. Februar 2027 ist ein Montag */
    const erste = wochenRaster('2027-02-01')[0];
    expect(erste.tage[0]).toBe('2027-02-01');
  });

  it('Monatsende: letzte Woche enthält nur Tage des Monats, keine Folgewoche', () => {
    /* Oktober 2026 endet am Samstag, dem 31. */
    const letzte = wochenRaster('2026-10-01').at(-1);
    expect(letzte.tage).toEqual(['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30']);
    expect(wochenRaster('2026-10-01').flatMap(w => w.tage).filter(Boolean)).toHaveLength(22);
  });
});

describe('Markierungslogik', () => {
  const sch = {t: 'sch', n: ''};
  it('Unterricht, wenn Stunden stattfinden', () => {
    expect(tagArt(sch, {std: 2})).toBe('unterricht');
  });
  it('Ausfall, wenn alle Stunden entfallen', () => {
    expect(tagArt(sch, {ausStd: 2})).toBe('ausfall');
  });
  it('Schultag ohne Stunden für die Auswahl ist neutral', () => {
    expect(tagArt(sch)).toBe('schultag');
  });
  it('Ferien und Feiertag kommen aus dem Tagestyp', () => {
    expect(tagArt({t: 'fe', n: 'Osterferien'}, {std: 2})).toBe('ferien');
    expect(tagArt({t: 'ft', n: 'Pfingstmontag'}, {ausStd: 2})).toBe('feiertag');
  });
  it('Feiertag hat Vorrang vor Ausfall (die Stunden des Feiertags sind kein Ausfall)', () => {
    const m = tagMarkierung('2027-05-17', {t: 'ft', n: 'Pfingstmontag'}, {ausStd: 2, ausGrund: ['Pfingstmontag']});
    expect(m.art).toBe('feiertag');
    expect(m.ausStd).toBe(0);
    expect(m.caption).toBe('');
  });
  it('Unterricht und Leistungsnachweis am selben Tag: beides bleibt erhalten', () => {
    const m = tagMarkierung('2026-10-12', sch, {std: 2, leistung: [{typ: 'sa', t: 'Schulaufgabe 8c'}]});
    expect(m.art).toBe('unterricht');
    expect(m.std).toBe(2);
    expect(m.lnTyp).toBe('sa');
    expect(m.label).toContain('Leistungsnachweis: Schulaufgabe 8c');
  });
  it('Schulaufgabe hat Vorrang vor Kurzarbeit als Punkt', () => {
    const m = tagMarkierung('2026-10-12', sch, {leistung: [{typ: 'ka', t: 'Kurzarbeit'}, {typ: 'sa', t: 'Schulaufgabe'}]});
    expect(m.lnTyp).toBe('sa');
  });
  it('Ausfall-Termin: Titel steht als Grund und nicht doppelt bei den Terminen', () => {
    const m = tagMarkierung('2026-12-16', sch, {ausStd: 2, ausGrund: ['Wandertag'], termine: ['Wandertag']});
    expect(m.art).toBe('ausfall');
    expect(m.caption).toBe('Wandertag');
    expect(m.termine).toEqual([]);
  });
  it('Hinweistermin ohne Ausfall erscheint nur als Beschriftung, nicht als Hintergrund', () => {
    const m = tagMarkierung('2026-10-06', sch, {std: 2, termine: ['Elternsprechtag']});
    expect(m.art).toBe('unterricht');
    expect(m.caption).toBe('Elternsprechtag');
  });
});

describe('Beschriftung und Angaben', () => {
  it('Screenreader-Bezeichnung mit Wochentag, Datum und Stunden', () => {
    /* 6. Oktober 2026 ist ein Dienstag */
    const m = tagMarkierung('2026-10-06', {t: 'sch'}, {std: 2});
    expect(m.label).toBe('Dienstag 6. Oktober, Unterricht 2 Stunden');
  });
  it('erster und letzter Schultag stehen in der Bezeichnung', () => {
    const e = tagMarkierung('2026-09-15', {t: 'sch'}, {std: 4, rand: 'erster'}), l = tagMarkierung('2027-07-30', {t: 'sch'}, {rand: 'letzter'});
    expect(e.rand).toBe('erster'); expect(e.label).toBe('Dienstag 15. September, erster Schultag, Unterricht 4 Stunden');
    expect(l.label).toBe('Freitag 30. Juli, letzter Schultag');
    expect(tagMarkierung('2026-09-16', {t: 'sch'}, {std: 4}).rand).toBe('');
  });
  it('Einzahl bei einer Stunde', () => {
    expect(beschriftung('2026-10-06', {art: 'unterricht', std: 1, ausStd: 0, termine: [], grund: [], leistung: [], name: ''}))
      .toContain('Unterricht 1 Stunde');
  });
  it('Wochentag und Datum für die Terminliste', () => {
    expect(wochentagDatum('2026-12-16')).toBe('Mi, 16.12.');
    expect(wochentagDatum('2026-10-07')).toBe('Mi, 07.10.');
  });
  it('Zweistelliges Datum für „Als Nächstes“', () => {
    expect(kurzDatumZ('2027-02-08')).toBe('08.02.');
    expect(kurzDatumZ('2026-12-16')).toBe('16.12.');
  });
  it('relative Angaben', () => {
    expect(relativ('2026-12-14', '2026-12-14')).toBe('heute');
    expect(relativ('2026-12-15', '2026-12-14')).toBe('morgen');
    expect(relativ('2026-12-16', '2026-12-14')).toBe('in 2 Tagen');
    expect(relativ('2026-12-24', '2026-12-14')).toBe('in 10 Tagen');
    expect(relativ('2027-02-08', '2026-12-14')).toBe('in 8 Wochen');
  });
});
