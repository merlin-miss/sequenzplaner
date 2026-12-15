/* Kennzahl-Karte und Klassenfilter (Entwurf „Meine Woche“): Markup, Akzente und aktiver Chip */
import {describe, it, expect} from 'vitest';
import {kennzahl, fuelleKennzahlen, klassenfilter} from '../../src/ui/bausteine.js';

describe('Kennzahl-Karte', () => {
  it('neutrale Karte: ohne Akzentkante und ohne Akzentzahl', () => {
    const h = kennzahl({wert: 0, label: 'Leistungsnachweise diese Woche'});
    expect(h).toContain('class="kz"');
    expect(h).toContain('<b>0</b>');
    expect(h).toContain('<span>Leistungsnachweise diese Woche</span>');
  });
  it('Akzentkante: Karte bekommt die Klasse kz-kante, die Zahl bleibt in Textfarbe', () => {
    const h = kennzahl({wert: 2, label: 'Wochenstunden', akzent: true});
    expect(h).toContain('class="kz kz-kante"');
    expect(h).toContain('<b>2</b>');
  });
  it('Zahlenfarbe: nur die Zahl bekommt kz-zahl, wenn zahlAkzent gesetzt ist', () => {
    const h = kennzahl({wert: 2, label: 'Noch nicht geplant', akzent: true, zahlAkzent: true});
    expect(h).toContain('class="kz kz-kante"');
    expect(h).toContain('<b class="kz-zahl">2</b>');
  });
  it('escapt Wert und Beschriftung', () => {
    const h = kennzahl({wert: '<i>', label: 'A & B'});
    expect(h).toContain('&lt;i&gt;');
    expect(h).toContain('A &amp; B');
    expect(h).not.toContain('<i>');
  });
});

describe('Kennzahl-Feld füllen', () => {
  /* Feld ohne DOM: nur style.setProperty und innerHTML werden gebraucht */
  const feld = () => ({style: {v: {}, setProperty(k, w) { this.v[k] = w; }}, innerHTML: ''});
  it('eine Spalte je Karte und die Karten in Reihenfolge', () => {
    const el = feld();
    fuelleKennzahlen(el, [{wert: 2, label: 'a', akzent: true}, {wert: 0, label: 'b'}, {wert: 2, label: 'c', akzent: true, zahlAkzent: true}]);
    expect(el.style.v['--kz-spalten']).toBe('3');
    expect(el.innerHTML.match(/<div class="kz[ "]/g)).toHaveLength(3);
    expect(el.innerHTML.indexOf('>a<')).toBeLessThan(el.innerHTML.indexOf('>c<'));
  });
  it('mindestens eine Spalte, auch bei leerer Liste', () => {
    const el = feld();
    fuelleKennzahlen(el, []);
    expect(el.style.v['--kz-spalten']).toBe('1');
    expect(el.innerHTML).toBe('');
  });
});

describe('Klassenfilter', () => {
  const klassen = [{id: 'k9a', text: '9a Deutsch'}, {id: 'k9b', text: '9b Mathe'}];
  it('mit „Alle Klassen“: ist aktiv, wenn keine Klasse gewählt ist', () => {
    const h = klassenfilter({klassen, aktiv: '', alle: true});
    expect(h).toContain('data-v="" aria-pressed="true">Alle Klassen');
    expect(h).toContain('data-v="k9a" aria-pressed="false"');
    expect(h).toContain('data-v="k9b" aria-pressed="false"');
  });
  it('aktiver Chip ist genau die gewählte Klasse, „Alle Klassen“ ist dann nicht aktiv', () => {
    const h = klassenfilter({klassen, aktiv: 'k9b', alle: true});
    expect(h.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(h).toContain('data-v="k9b" aria-pressed="true"');
    expect(h).toContain('data-v="" aria-pressed="false"');
  });
  it('ohne „Alle Klassen“ gibt es keinen Sammel-Chip', () => {
    const h = klassenfilter({klassen, aktiv: 'k9a'});
    expect(h).not.toContain('Alle Klassen');
    expect(h).toContain('data-v="k9a" aria-pressed="true"');
  });
  it('Markierung kommt vor den Namen, der Name wird escapt, Zusatz steht am Ende', () => {
    const h = klassenfilter({
      klassen: [{id: 'x', text: '<b>', markierung: '<i class="cdot ok"></i>'}],
      aktiv: '', extra: '<button class="chip add">+ Klasse</button>',
    });
    expect(h).toContain('<i class="cdot ok"></i>&lt;b&gt;');
    expect(h).toMatch(/&lt;b&gt;<\/button><button class="chip add">\+ Klasse<\/button><\/div>$/);
  });
  it('Gruppe mit Beschriftung für Hilfstechnik', () => {
    expect(klassenfilter({klassen, aktiv: ''})).toContain('role="group" aria-label="Klasse wählen"');
  });
});
