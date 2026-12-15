/* Seite „Fächer und Lehrplan“: Import-Karte, Auswahl, Export-Knöpfe und das Ein- und Ausklappen der Fach-Gruppen */
import {readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it} from 'vitest';
import {fachUmschalten, fachOffen, fussHtml, listeHtml, lpListeHtml, nachFach, zugeklappt} from '../../src/ui/fachlehrplan.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf-8');
const fachName = k => ({inf: 'Informatik', d: 'Deutsch'})[k] || k;
const kursName = k => ({eA: 'erhöhtes Anforderungsniveau (eA)', NTG: 'NTG'})[k] || k;
/* Gruppen wie lehrplanGruppen() sie liefert */
const gruppen = [
  {key: 'inf|9|NTG', fach: 'inf', jgst: 9, kurs: 'NTG', n: 83, std: 564, eigen: 78},
  {key: 'inf|10|NTG', fach: 'inf', jgst: 10, kurs: 'NTG', n: 3, std: 56, eigen: 0},
  {key: 'd|9|', fach: 'd', jgst: 9, kurs: '', n: 4, std: 40, eigen: 0},
];
const info = () => ({lernbereiche: 1, klassen: []});
const basis = (extra = {}) => ({gruppen, fachName, kursName, info, wahl: new Set(), ...extra});

beforeEach(() => zugeklappt.clear());

describe('Lehrplan importieren (Karte oben)', () => {
  const karte = html.slice(html.indexOf('aria-labelledby="flImpT"'), html.indexOf('aria-labelledby="flGesT"'));
  it('zwei Knöpfe: Lehrplan einfügen (primär) und KI-Prompt kopieren', () => {
    expect(karte).toMatch(/class="btn pri" data-act="lpNeu">Lehrplan einfügen</);
    expect(karte).toMatch(/data-act="lpPrompt" data-v="leer"[^>]*>KI-Prompt kopieren</);
  });
  it('Trennzeile „oder aus Datei“ und Dropzone mit der Datei-Auswahl', () => {
    expect(karte).toContain('class="fl-oder">oder aus Datei');
    expect(karte).toMatch(/<label class="drop fl-drop" id="drop"><input type="file" id="thFile"/);
    expect(karte).toContain('Datei hierher ziehen');
  });
  it('kein Textfeld und keine Statuszeile mehr', () => {
    expect(karte).not.toMatch(/<textarea|<input(?![^>]*type="file")/);
    expect(html).not.toMatch(/id="thJson"|id="thInfo"/);
  });
});

describe('Auswahl der gespeicherten Lehrpläne', () => {
  it('nur die gewählten Lehrpläne sind angehakt', () => {
    const h = lpListeHtml(basis({wahl: new Set(['inf|9|NTG'])}));
    expect(h).toMatch(/data-lpw="inf\|9\|NTG" checked/);
    expect(h).toMatch(/data-lpw="inf\|10\|NTG" aria-label/);
    expect(h).not.toMatch(/data-lpw="inf\|10\|NTG" checked/);
  });
  it('Fußzeile: „Alle auswählen“, solange nicht alles gewählt ist', () => {
    expect(fussHtml({anzahl: 3, gewaehlt: 1})).toContain('>Alle auswählen</button>');
  });
  it('Fußzeile: „Auswahl aufheben“, wenn alle gewählt sind', () => {
    expect(fussHtml({anzahl: 3, gewaehlt: 3})).toContain('>Auswahl aufheben</button>');
  });
  it('ohne Lehrpläne keine Fußzeile', () => {
    expect(fussHtml({anzahl: 0, gewaehlt: 0})).toBe('');
  });
  it('jede Zeile trägt die Auswahl-Kennung für den Klick (data-lpw)', () => {
    const h = lpListeHtml(basis());
    expect((h.match(/data-lpw="/g) || [])).toHaveLength(3);
  });
});

describe('Export', () => {
  it('beide Knöpfe sind immer klickbar (kein deaktivierter Zustand) und nennen Datei und Text', () => {
    const f = fussHtml({anzahl: 3, gewaehlt: 0});
    expect(f).toMatch(/data-act="lpExp" data-v="datei">Als Datei exportieren<\/button>/);
    expect(f).toMatch(/data-act="lpExp" data-v="kopie">Als Text exportieren<\/button>/);
    expect(f).not.toContain('disabled');
  });
});

describe('Fach-Gruppen aufklappen und zuklappen', () => {
  it('nach Fach gruppiert, Reihenfolge bleibt erhalten', () => {
    const f = nachFach(gruppen, fachName);
    expect(f.map(x => x.name)).toEqual(['Informatik', 'Deutsch']);
    expect(f[0].gruppen.map(g => g.jgst)).toEqual([9, 10]);
  });
  it('Standard: alle Gruppen geöffnet', () => {
    const h = lpListeHtml(basis());
    expect(h.match(/<details class="fl-fach"[^>]* open>/g)).toHaveLength(2);
  });
  it('Zuklappen merkt sich die Gruppe; die andere bleibt offen', () => {
    fachUmschalten('inf', false);
    expect(fachOffen('inf')).toBe(false);
    expect(fachOffen('d')).toBe(true);
    const h = lpListeHtml(basis());
    expect(h).toMatch(/<details class="fl-fach" data-fach="inf">/);
    expect(h).toMatch(/<details class="fl-fach" data-fach="d" open>/);
  });
  it('Wieder aufklappen öffnet die Gruppe erneut', () => {
    fachUmschalten('inf', false);
    fachUmschalten('inf', true);
    expect(fachOffen('inf')).toBe(true);
    expect(lpListeHtml(basis())).toMatch(/data-fach="inf" open>/);
  });
  it('der Zustand überlebt eine Auswahl (Neuzeichnen mit anderer Auswahl)', () => {
    fachUmschalten('d', false);
    const vorher = lpListeHtml(basis({wahl: new Set()}));
    const nachher = lpListeHtml(basis({wahl: new Set(['d|9|'])}));
    expect(vorher).toMatch(/data-fach="d">/);
    expect(nachher).toMatch(/data-fach="d">/);
    expect(nachher).toMatch(/data-lpw="d\|9\|" checked/);
  });
});

describe('Eigene Themen und Aktionen je Lehrplan', () => {
  it('Lehrpläne mit eigenen Themen bekommen den Kasten „Als Lehrplan übernehmen“', () => {
    const h = lpListeHtml(basis());
    expect((h.match(/class="fl-eigen"/g) || [])).toHaveLength(1);
    expect(h).toContain('78 selbst eingetragene Themen können als Lehrplan übernommen werden.');
    expect(h).toContain('data-act="lpWandeln" data-v="inf|9|NTG"');
  });
  it('Auge und Papierkorb führen über die bestehende Logik (data-lv)', () => {
    const h = lpListeHtml(basis());
    expect(h).toContain('data-lv="auf" data-k="inf|9|NTG" aria-label="Ansehen"');
    expect(h).toContain('data-lv="weg" data-k="inf|9|NTG" aria-label="Löschen"');
  });
  it('Meta-Zeile wie im Entwurf', () => {
    const h = lpListeHtml(basis());
    expect(h).toContain('83 Themen · ca. 564 Std. · davon 78 selbst eingetragen');
    expect(h).toContain('3 Lernbereiche · ca. 56 Std.');
  });
  it('ohne Lehrpläne ein Hinweis statt einer Liste', () => {
    expect(lpListeHtml(basis({gruppen: []}))).toContain('Noch keine Lehrpläne gespeichert');
  });
});

describe('Fächer und Kursarten', () => {
  const arr = [{k: 'D', n: 'Deutsch'}, {k: 'M', n: 'Mathematik'}];
  it('jede Zeile: Name, Kürzel und Stift mit Index für lstEdit', () => {
    const h = listeHtml(arr, 'faecher');
    expect(h).toContain('<span class="fl-name">Deutsch</span><span class="fl-kz">D</span>');
    expect(h).toContain('data-act="lstEdit" data-v="faecher" data-i="1" aria-label="Ändern"');
  });
});
