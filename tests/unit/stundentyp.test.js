import {describe, expect, it} from 'vitest';
import {TYP_BREITE, lernbereichAnzeige, stundeAendern, typAuswahl, typTagHtml, typTagText} from '../../src/core/stundentyp.js';

const ARTEN = [{id: 'ein', n: 'Einführung'}, {id: 'erarb', n: 'Erarbeitung'}, {id: 'ue', n: 'Übung'}];

describe('Lernbereich-Anzeige ohne Stift', () => {
  it('hat kein Stift-Symbol und keinen Knopf mehr', () => {
    const h = lernbereichAnzeige({thema: {titel: 'Lernbereich 1: Haushalt'}, farbe: '#e11d48', kurz: 'Haushalt'});
    expect(h).not.toMatch(/lbstift|✎|<button/);
    expect(h).toContain('Haushalt');
  });
  it('zeigt ohne Lernbereich einen nicht klickbaren Hinweis', () => {
    const h = lernbereichAnzeige({thema: null});
    expect(h).toContain('+ Lernbereich');
    expect(h).not.toMatch(/<button|✎/);
  });
});

describe('Stundentyp-Tag', () => {
  it('ist ein Knopf mit aria-expanded und vollem Namen im Tooltip und aria-label', () => {
    const h = typTagHtml({txt: 'Übung / Wiederholung mit sehr langem Namen', stil: 'background:#fff', id: 's1', aktiv: true});
    expect(h).toContain('aria-expanded="true"');
    expect(h).toContain('title="Übung / Wiederholung mit sehr langem Namen"');
    expect(h).toContain('aria-label="Stundentyp: Übung / Wiederholung mit sehr langem Namen. Bearbeiten"');
    expect(h).toContain(`width:${TYP_BREITE}px`);
  });
  it('hat für alle Typen dieselbe Breite und zentrierten Text', () => {
    for (const txt of ['Einführung', 'Schulaufgabe', 'Übung']) {
      const h = typTagHtml({txt, id: 'x'});
      expect(h).toContain('width:128px');
      expect(h).toContain('text-align:center');
    }
    expect(typTagText({txt: 'fällt aus'})).toContain('width:128px');
  });
  it('kürzt lange Namen per Ellipsis, nicht im Markup', () => {
    const h = typTagHtml({txt: 'Übung / Wiederholung', id: 'x'});
    expect(h).toContain('title="Übung / Wiederholung"');
    expect(h).toContain('class="tag typtag"');
  });
});

describe('Auswahl Stundentyp', () => {
  it('ist für Stoff und Übung änderbar und zeigt den aktuellen Typ', () => {
    const a = typAuswahl({typ: 'stoff', art: 'erarb'}, ARTEN, false, 'Schulaufgabe');
    expect(a.editierbar).toBe(true);
    expect(a.wert).toBe('erarb');
    expect(a.optionen.map(o => o.name)).toEqual(['Einführung', 'Erarbeitung', 'Übung']);
  });
  it('ist für Schulaufgabe fest', () => {
    const a = typAuswahl({typ: 'sa'}, ARTEN, false, 'Schulaufgabe');
    expect(a.editierbar).toBe(false);
    expect(a.optionen).toEqual([{id: '', name: 'Schulaufgabe'}]);
  });
});

describe('Speichern von Typ und Lernbereich', () => {
  const items = [
    {id: 'a', typ: 'stoff', titel: 'Thema A', art: 'erarb', themaId: null},
    {id: 'b', typ: 'uebung', titel: 'Übung zu Alt', themaId: 'alt'},
  ];
  const rows = [{it: items[0]}, {it: items[1]}];
  const titelVon = id => ({neu: 'Neues Thema', alt: 'Altes Thema'})[id];

  it('speichert Typ und Lernbereich gemeinsam', () => {
    const r = stundeAendern({items, rows, id: 'a', typ: 'ue', tid: 'neu', arten: ARTEN, erste: false, titelVon});
    expect(r.find(x => x.id === 'a')).toMatchObject({art: 'ue', themaId: 'neu'});
  });
  it('gibt null zurück, wenn nichts geändert ist', () => {
    expect(stundeAendern({items, rows, id: 'a', typ: 'erarb', tid: null, arten: ARTEN, erste: false, titelVon})).toBeNull();
  });
  it('setzt „Kein Lernbereich“ als null', () => {
    const it2 = [{id: 'a', typ: 'stoff', titel: 'T', themaId: 'neu'}];
    const r = stundeAendern({items: it2, rows: [{it: it2[0]}], id: 'a', typ: '', tid: null, arten: ARTEN, erste: false, titelVon});
    expect(r[0].themaId).toBeNull();
  });
  it('benennt Übungen danach um, die das alte Thema wiederholen', () => {
    const alt = [{id: 'a', typ: 'stoff', titel: 'Thema A', art: 'erarb', themaId: 'alt'}, {id: 'b', typ: 'uebung', titel: 'Übung zu Altes Thema', themaId: 'alt'}];
    const r = stundeAendern({items: alt, rows: [{it: alt[0]}, {it: alt[1]}], id: 'a', typ: 'erarb', tid: 'neu', arten: ARTEN, erste: false, titelVon});
    expect(r.find(x => x.id === 'b')).toMatchObject({themaId: 'neu', titel: 'Übung zu Neues Thema'});
  });
  it('ändert keine feste Stunde beim Typ', () => {
    const sa = [{id: 's', typ: 'sa', titel: 'SA', themaId: null}];
    const r = stundeAendern({items: sa, rows: [{it: sa[0]}], id: 's', typ: 'ue', tid: null, arten: ARTEN, erste: false, titelVon});
    expect(r).toBeNull();
  });
});
