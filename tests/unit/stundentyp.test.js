import {describe, expect, it} from 'vitest';
import {TYP_BREITE, TYP_NEUTRAL, lwPanelHtml, stundeAendern, typAuswahl, typTagHtml, typTagText} from '../../src/core/stundentyp.js';

const ARTEN = [{id: 'ein', n: 'Einführung'}, {id: 'erarb', n: 'Erarbeitung'}, {id: 'ue', n: 'Übung'}];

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

describe('Auswahlfenster am Stundentyp', () => {
  const lb = [
    {id: 'a', label: 'Datenmodellierung', voll: 'Datenmodellierung', farbe: '#e11d48'},
    {id: 'b', label: 'Datenbank / …', voll: 'Datenbank / Projekt im Lernbereich', farbe: '#0f766e'},
    {id: null, label: 'Kein Lernbereich', voll: '', farbe: ''},
  ];
  const typ = {editierbar: true, optionen: [{id: 'einf', name: 'Einführung'}, {id: 'uebung', name: 'Übung'}], wert: 'uebung'};
  const h = lwPanelHtml({id: 's1', typ, lb, aktuell: 'a'});
  /* Knopf-Zeile je Option, ohne DOM: das Öffnungs-Tag enthält data-sw, data-v und aria-pressed */
  const knopf = (sw, v) => h.match(new RegExp(`<button[^>]*data-sw="${sw}" data-v="${v}"[^>]*>`))?.[0] || '';
  it('hat zwei Spalten mit den Überschriften Stundentyp und Lernbereich', () => {
    expect(h).toContain('<h4 class="lw-h">Stundentyp</h4>');
    expect(h).toContain('<h4 class="lw-h">Lernbereich</h4>');
    expect(h).toContain('class="lw-spalte lw-links"');
    expect(h).toContain('class="lw-spalte lw-rechts"');
  });
  it('markiert den aktuellen Typ und den aktuellen Lernbereich', () => {
    expect(knopf('lwTyp', 'uebung')).toContain('aria-pressed="true"');
    expect(knopf('lwTyp', 'einf')).toContain('aria-pressed="false"');
    expect(knopf('lwThema', 'a')).toContain('aria-pressed="true"');
    expect(h).toContain('<span class="lw-haken" aria-hidden="true">✓</span>');
  });
  it('setzt „Kein Lernbereich“ ganz unten, abgetrennt, mit gestricheltem Kreis', () => {
    const rechts = h.slice(h.indexOf('lw-rechts'));
    expect(rechts.lastIndexOf('lw-trenn')).toBeLessThan(rechts.indexOf('lw-kein'));
    expect(rechts.indexOf('lw-kein')).toBeGreaterThan(rechts.indexOf('lwThema" data-v="b"'));
    expect(h).toMatch(/class="lw-opt lw-kein"[^>]*aria-pressed="false"[\s\S]*lw-kreis/);
  });
  it('gibt jedem Lernbereich einen Farbpunkt, den vollen Namen als Tooltip und ein aria-label', () => {
    expect(knopf('lwThema', 'b')).toContain('title="Datenbank / Projekt im Lernbereich"');
    expect(knopf('lwThema', 'b')).toContain('aria-label="Lernbereich: Datenbank / Projekt im Lernbereich"');
    expect(h).toContain('style="background:#0f766e"');
    expect(knopf('lwThema', 'a')).toContain('aria-label="Lernbereich: Datenmodellierung, ausgewählt"');
  });
  it('markiert „Kein Lernbereich“, wenn keiner gilt', () => {
    const k = lwPanelHtml({id: 's1', typ, lb, aktuell: null});
    expect(k).toMatch(/class="lw-opt lw-kein"[^>]*aria-label="Kein Lernbereich, ausgewählt"[^>]*aria-pressed="true"/);
  });
  it('zeigt bei festem Typ nur den Namen, ohne auswählbare Typen', () => {
    const f = lwPanelHtml({id: 's2', typ: {editierbar: false, optionen: [{id: '', name: 'Schulaufgabe'}], wert: ''}, lb, aktuell: null});
    expect(f).not.toContain('data-sw="lwTyp"');
    expect(f).toContain('<div class="lw-fest">Schulaufgabe</div>');
  });
  it('hat die neutrale Farbe ohne Lernbereich', () => {
    expect(TYP_NEUTRAL).toBe('background:#f3f1f1;color:#6b5f63');
  });
});
