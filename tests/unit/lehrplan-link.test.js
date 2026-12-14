import {describe, expect, it} from 'vitest';
import {htmlZuText, lehrplanLinkOk, lehrplanVonLink, parseLehrplan} from '../../src/core/lehrplan.js';

/* nachgebaute Seite im Aufbau von lehrplanplus.bayern.de (eigener Text) */
const SEITE = `<!DOCTYPE html><html><head><title>LehrplanPLUS - Gymnasium - 9 - Beispiel - Fachlehrpläne</title>
<style>.x{color:red}</style><script>var a = "Lernbereich 9: Skript";</script></head><body>
<nav><a href="#main">Inhalt</a></nav>
<h1>Fachlehrplan<br>Beispiel 9</h1><p>Gymnasium, Beispiel, Jahrgangsstufe 9</p>
<section><h2>Bsp9 Lernbereich 1: Zahlen &amp; Mengen</h2><p>ca. 12 Std.</p><button>Abschnitt hinzufügen</button>
<p>Übergreifende Ziele:</p><p>Medienbildung<br>| Politische Bildung</p>
<h3>Kompetenzerwartungen</h3><p>Die Schülerinnen und Schüler ...</p>
<p>rechnen sicher mit Brüchen.</p><p>Prozessbezogene Kompetenzen:</p><p>strukturieren | analysieren</p>
<p>erklären Mengen&nbsp;sprachlich.</p><p>Prozessbezogene Kompetenzen:</p><p>darstellen | begründen</p>
<h3>Inhalte zu den Kompetenzen:</h3><ul><li>Bruch: Zähler, Nenner</li></ul><p>Gegenstandsbereiche:</p><p>Modelle | Daten</p>
<p>Servicematerialien (3)</p><p>Digital</p></section>
<section><h2>Bsp9 Lernbereich 2: Figuren (ca. 8 Std.)</h2>
<h3>Kompetenzerwartungen</h3><p>zeichnen Dreiecke.</p><h3>Inhalte zu den Kompetenzen:</h3><ul><li>Dreieck</li></ul></section>
<footer>Weitere Informationen<br>Impressum</footer></body></html>`;

describe('htmlZuText', () => {
  it('entfernt Skripte, Formatierung und Tags, löst Entitäten auf und trennt Blöcke durch Zeilen', () => {
    const t = htmlZuText(SEITE);
    expect(t).not.toContain('<'); expect(t).not.toContain('Skript'); expect(t).not.toContain('color:red');
    expect(t).toContain('Lernbereich 1: Zahlen & Mengen'); expect(t).toContain('erklären Mengen sprachlich.');
    expect(t.split('\n').some(z => z.trim() === 'Fachlehrplan')).toBe(true);
  });
  it('liefert Text, den der Lehrplan-Parser ohne Beiwerk liest', () => {
    const r = parseLehrplan(htmlZuText(SEITE));
    expect(r.map(x => [x.nr, x.titel, x.std])).toEqual([[1, 'Zahlen & Mengen', 12], [2, 'Figuren', 8]]);
    expect(r[0].kompetenzen).toEqual(['rechnen sicher mit Brüchen.', 'erklären Mengen sprachlich.']);
    expect(r[0].inhalte).toEqual(['Bruch: Zähler, Nenner']);
  });
});

describe('Beiwerk aus eingefügtem Seitentext', () => {
  it('überspringt Übergreifende Ziele, Prozessbezogene Kompetenzen, Gegenstandsbereiche und Servicematerialien', () => {
    const r = parseLehrplan(`Lernbereich 1: A (ca. 5 Std.)
Übergreifende Ziele:
Medienbildung
| Technische Bildung
Kompetenzerwartungen
Die Schülerinnen und Schüler ...
können x.
Prozessbezogene Kompetenzen:
modellieren | implementieren
Inhalte zu den Kompetenzen:
Datenbank
Gegenstandsbereiche:
Modelle | Daten
Servicematerialien (2)`);
    expect(r[0].kompetenzen).toEqual(['können x.']); expect(r[0].inhalte).toEqual(['Datenbank']);
  });
});

describe('lehrplanLinkOk', () => {
  it('erlaubt nur https-Links auf Fachlehrpläne von lehrplanplus.bayern.de', () => {
    expect(lehrplanLinkOk(' https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/10/informatik ')).toBe('https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/10/informatik');
    expect(lehrplanLinkOk('https://lehrplanplus.bayern.de/fachlehrplan/gymnasium/9/mathematik#kap1')).toBe('https://lehrplanplus.bayern.de/fachlehrplan/gymnasium/9/mathematik');
    for (const schlecht of ['', 'abc', 'http://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/9/mathematik', 'https://example.com/fachlehrplan/x',
      'https://www.lehrplanplus.bayern.de.evil.de/fachlehrplan/x', 'https://www.lehrplanplus.bayern.de/wizard?x=1', 'https://user:pw@www.lehrplanplus.bayern.de/fachlehrplan/a'])
      expect(lehrplanLinkOk(schlecht)).toBe(null);
  });
});

describe('lehrplanVonLink', () => {
  const antwort = (status, text) => ({ok: status < 400, status, text: async () => text});
  it('holt die Seite, wandelt sie in Text und meldet die erkannten Lernbereiche', async () => {
    let url;
    const r = await lehrplanVonLink('https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/9/beispiel', async u => { url = u; return antwort(200, SEITE); });
    expect(url).toBe('https://www.lehrplanplus.bayern.de/fachlehrplan/gymnasium/9/beispiel');
    expect(r.lb).toHaveLength(2); expect(r.text).toContain('Lernbereich 2: Figuren');
  });
  it('wirft verständliche Fehler bei falschem Link, Netzfehler, Fehlerstatus und Seite ohne Lehrplan', async () => {
    await expect(lehrplanVonLink('https://example.com/x', async () => antwort(200, SEITE))).rejects.toThrow(/Link/);
    await expect(lehrplanVonLink('https://www.lehrplanplus.bayern.de/fachlehrplan/a/1/b', async () => { throw new Error('offline'); })).rejects.toThrow(/erreichbar/);
    await expect(lehrplanVonLink('https://www.lehrplanplus.bayern.de/fachlehrplan/a/1/b', async () => antwort(404, ''))).rejects.toThrow(/404/);
    await expect(lehrplanVonLink('https://www.lehrplanplus.bayern.de/fachlehrplan/a/1/b', async () => antwort(200, '<html><body><p>Startseite</p></body></html>'))).rejects.toThrow(/Lernbereich/);
  });
});
