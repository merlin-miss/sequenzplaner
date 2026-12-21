/* KI-Prompt für die konkrete Sequenzplanung einer Klasse (reiner Text, ohne Zugriff auf Daten).
   Die Oberfläche sammelt die Angaben und reicht sie hier durch. Leere Abschnitte fallen weg. */

const zeile = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const lines = (arr) => arr.filter(Boolean).join('\n');

/* Name des Lernbereichs, ohne Nummer und ohne Stundenangabe: „Lernbereich 2: Grundlagen … (ca. 10 Std.)“ → „Grundlagen …“ */
export const lbName = t => {
  const n = zeile(t.lernbereich).replace(/^lernbereich\s*\d+\s*[:.\-–—]?\s*/i, '').replace(/\s*\(?\s*ca\.?\s*\d+\s*(std|stunden)\.?\)?\s*$/i, '').trim();
  return n || zeile(t.titel);
};
/* Lehrplanthemen als Text: je Thema eine Überschrift (Lernbereich, sonst Titel), je Inhalt eine Zeile mit „* “.
   t: {lernbereich?, titel, std?, inhalte?}. Die Nummer des Lernbereichs wird nicht ausgegeben. */
export function themenText(themen) {
  return themen.map(t => {
    const h = Number(t.std) || Number((zeile(t.lernbereich).match(/ca\.?\s*(\d+)\s*Std/i) || [])[1]) || 0;
    const kopf = lbName(t) + (h > 0 ? ` (ca. ${h} Std.)` : '');
    const inh = (t.inhalte || []).map(zeile).filter(Boolean).map(x => `* ${x}`);
    return lines([kopf, ...inh]);
  }).join('\n\n');
}

/* d: {fach, jgst, kurs, klasse, schuljahr, stundenplan, einheiten: [{datum, len}], doppel,
        themen: [{lernbereich, titel, std, inhalte}], vorjahre: [{jgst, themen}], ln: [{name, hj, wunsch}],
        sequenz: [{datum, titel, art}] | null, operatoren: {name} | null, methoden: Text der Methoden des Fachs | ''} */
export function sequenzPrompt(d = {}) {
  const fach = zeile(d.fach), jgst = zeile(d.jgst), kurs = zeile(d.kurs);
  const ln = (d.ln || []).map(x => `- ${x.name}, ${x.hj}. Halbjahr${x.wunsch ? `, Wunschtermin ${x.wunsch}` : ', Termin offen'}`);
  const einh = (d.einheiten || []).map((e, i) => `${i + 1}. ${e.datum}${e.len > 1 ? ' (Doppelstunde)' : ''}`);
  const n = (d.einheiten || []).length;
  const vor = (d.vorjahre || []).filter(v => (v.themen || []).length);
  const meth = String(d.methoden ?? '').trim();
  const seq = d.sequenz && d.sequenz.length ? d.sequenz.map(s => `- ${s.datum}: ${zeile(s.titel)} (${s.art})`) : null;

  const rahmen = lines([
    '- Bundesland und Schulart: Bayern, Gymnasium (LehrplanPLUS)',
    fach && `- Fach: ${fach}`,
    jgst && `- Jahrgangsstufe: ${jgst}`,
    kurs && !/^regul/i.test(kurs) && `- Kursart: ${kurs}`,
    d.klasse && `- Klasse: ${zeile(d.klasse)}`,
    d.schuljahr && `- Schuljahr: ${zeile(d.schuljahr)}`,
    d.stundenplan && `- Stundenplan: ${zeile(d.stundenplan)}`,
    `- Doppelstunden als eine Einheit planen: ${d.doppel === false ? 'nein' : 'ja'}`
  ]);

  return `Du hilfst mir bei der Sequenzplanung für eine Klasse an einem bayerischen Gymnasium. Plane die Stunden des Schuljahrs auf Grundlage des Lehrplans. Ich füge deine Antwort unverändert in ein Planungsprogramm ein.

RAHMEN
${rahmen}

VERFÜGBARE EINHEITEN
${einh.length ? einh.join('\n') : 'Noch keine Einheiten eingetragen.'}

LEHRPLAN
${d.themen?.length ? themenText(d.themen) : 'Noch keine Lehrplanthemen eingetragen.'}
${vor.length ? `
LEHRPLÄNE FRÜHERER JAHRGANGSSTUFEN (zum Anknüpfen, nicht selbst zu unterrichten)
${vor.map(v => `Jahrgangsstufe ${zeile(v.jgst)}\n${themenText(v.themen)}`).join('\n\n')}
` : ''}
LEISTUNGSNACHWEISE
${ln.length ? ln.join('\n') : 'Keine festgelegt. Schlage sinnvolle Termine vor und kennzeichne sie als Vorschlag.'}
${seq ? `
BISHERIGE SEQUENZ (bitte überarbeiten, nicht von null beginnen)
${seq.join('\n')}
` : ''}
DIDAKTISCHE VORGABEN
1. Reihenfolge des Lehrplans einhalten. Ein Thema beginnt erst, wenn das vorhergehende eingeführt ist.
2. Jedes neue Konzept wird in einer Einheit eingeführt und in den folgenden Einheiten geübt. Nach jedem Konzeptblock folgt mindestens eine Übungseinheit.
3. Bei SQL und Joins plane mindestens vier Übungseinheiten, verteilt über das Halbjahr, nicht nur am Ende.
4. Die Stundenzahlen je Lernbereich sind Richtwerte. Die Richtwerte ergeben zusammen mehr Einheiten als verfügbar. Setze deshalb Prioritäten: Verbindliche Inhalte und Übungen haben Vorrang, Puffer werden knapp gehalten.
5. Puffer höchstens eine Einheit vor einer Ferienpause oder Leistung, nicht mehr.
6. Chancen und Risiken aus den Kompetenzerwartungen müssen eingeplant werden.
7. Kurzarbeiten und Schulaufgaben nur über bereits behandelten Stoff. Kennzeichne sie als Vorschlag.
8. Erfinde keine Lehrplaninhalte. Unklares mit [unsicher] markieren.

PRÜFUNG VOR DER AUSGABE (intern)
- Es müssen genau ${n} Zeilen entstehen, eine je verfügbarer Einheit.
- Keine Einheit doppelt belegen, keine Einheit auslassen.
- Jeder Lernbereich muss vollständig vorkommen.

FORMAT DER ANTWORT
Gib ausschließlich einen einzigen Codeblock aus, ohne Einleitung und ohne Erklärungen davor oder danach. Eine Zeile je verfügbarer Einheit:
Datum | Thema | Art
Als Art erlaubt sind: Unterricht, Übung, Puffer, Schulaufgabe, Kurzarbeit, Stegreifaufgabe.
Bei Unterricht steht im Thema der Name des Lernbereichs (ohne Nummer), dann das Konzept. Bei Übungen steht „Übung zu ...“ und das Thema.
Kürzungen gegenüber den Richtwerten kennzeichne in einer Zeile am Ende des Codeblocks, die mit # beginnt.${d.operatoren ? `

OPERATORENLISTE
Die Operatorenliste des Fachs ${fach || ''} liegt als Datei bei: ${zeile(d.operatoren.name)}.` : ''}${meth ? `

METHODEN
Diese Unterrichtsmethoden des Fachs ${fach || ''} stehen zur Auswahl. Die Dauer steht jeweils in der Beschreibung.
${meth}
Setze Methoden dort ein, wo sie zum Inhalt und zur Länge der Einheit passen, nicht in jeder Stunde. Nenne die gewählte Methode in Klammern am Ende des Themas, zum Beispiel „Schleifen (PRIMM)“. Verwende nur Methoden aus dieser Liste.` : ''}`;
}

/* ----- Antwort der KI einlesen ----- */
const ARTEN_ANTWORT = {
  unterricht: {typ: 'stoff'}, uebung: {typ: 'uebung'}, puffer: {typ: 'puffer'},
  schulaufgabe: {typ: 'sa'}, kurzarbeit: {typ: 'ka'}, stegreifaufgabe: {typ: 'stoff', ex: true}
};
/* Art aus der Antwort (Groß-/Kleinschreibung egal, Zusätze wie „Übung / Wiederholung“ erlaubt) → Stundentyp, sonst null */
export function artAntwort(art) {
  const a = zeile(art).toLowerCase().replace(/ü/g, 'ue').replace(/\s*\/.*$/, '');
  const k = Object.keys(ARTEN_ANTWORT).find(x => a === x || a.startsWith(x));
  return k ? ARTEN_ANTWORT[k] : null;
}
/* Zeilen „Datum | Thema | Art“ lesen. Codezäune, Kopfzeile und Leerzeilen fallen weg. Datum wird als {t, m} (Tag, Monat) gelesen. */
export function parseSequenzAntwort(text) {
  const zeilen = [], fehler = [], hinweise = [];
  for (const roh of String(text || '').split(/\r?\n/)) {
    const z = roh.trim();
    if (!z || z.startsWith('```') || /^datum\s*\|/i.test(z)) continue;
    if (z.startsWith('#')) { hinweise.push(z.replace(/^#+\s*/, '')); continue; }
    const teile = z.split('|').map(x => x.trim());
    if (teile.length < 3) { fehler.push({zeile: z, grund: 'Format: Datum | Thema | Art'}); continue; }
    const dm = teile[0].match(/(\d{1,2})\.\s*(\d{1,2})\./);
    const art = artAntwort(teile[teile.length - 1]), thema = teile.slice(1, -1).join(' | ').trim();
    if (!dm) { fehler.push({zeile: z, grund: 'Datum nicht erkannt'}); continue; }
    if (!art) { fehler.push({zeile: z, grund: 'Art nicht erkannt'}); continue; }
    zeilen.push({zeile: z, datum: {t: Number(dm[1]), m: Number(dm[2])}, thema, art});
  }
  return {zeilen, fehler, hinweise};
}
/* Antwort auf die Einheiten legen. einheiten: [{key, d}] in Reihenfolge; themen: [{id, titel}].
   Jede Zeile wird dem nächsten freien Termin mit gleichem Tag und Monat zugeordnet, die Reihenfolge bleibt erhalten.
   Leistungsnachweise bekommen ihren Termin fest (fix). Ergebnis: {items, fehler, offen} */
export function sequenzAusAntwort({text, einheiten, themen = [], neueId = () => Math.random().toString(36).slice(2)}) {
  const {zeilen, fehler, hinweise} = parseSequenzAntwort(text);
  const items = [], frei = einheiten.map(e => ({...e, belegt: false})), gesucht = [];
  let pos = 0, ohneThema = 0, letzt = null;
  for (const z of zeilen) {
    const i = frei.findIndex((e, j) => j >= pos && !e.belegt && dTM(e.d, z.datum));
    if (i < 0) { gesucht.push({zeile: z.zeile, grund: 'Kein freier Termin an diesem Datum'}); continue; }
    frei[i].belegt = true; pos = i + 1;
    const basis = {id: neueId('i'), inhalte: [], notiz: ''};
    z.thema = z.thema.replace(/lernbereich\s*\d+\s*[:.\-–—]?\s*/gi, '').replace(/^\s*[,:–—-]\s*/, '').trim() || z.thema;
    if (z.art.typ === 'sa' || z.art.typ === 'ka') items.push({...basis, typ: z.art.typ, titel: z.thema, fix: frei[i].key});
    else {
      if (z.art.typ === 'uebung') {
        /* Übung gehört zum Thema, das sie wiederholt: bei Gleichstand (oder ohne Treffer) das davorliegende Thema */
        const p = themaPunkte(z.thema, themen), best = p.reduce((m, x) => (x.s > m.s ? x : m), {t: null, s: 0});
        const vor = p.find(x => x.t.id === letzt);
        const wahl = vor && vor.s >= best.s ? vor.t : best.s > 0 ? best.t : null;
        if (wahl) { items.push({...basis, typ: 'uebung', titel: `Übung zu ${zeile(wahl.titel)}`, themaId: wahl.id}); continue; }
        items.push({...basis, typ: 'uebung', titel: z.thema}); continue;
      }
      const t = z.art.typ === 'stoff' ? themaZu(z.thema, themen) : null;
      if (z.art.typ === 'stoff' && !t) ohneThema++;
      if (t) letzt = t;
      items.push({...basis, typ: z.art.typ, titel: z.thema, ...(t ? {themaId: t} : {}), ...(z.art.ex ? {ex: true} : {})});
    }
  }
  return {items, fehler: [...fehler, ...gesucht], hinweise, ohneThema, offen: frei.filter(e => !e.belegt).length};
}
const dTM = (iso, {t, m}) => { const [, mo, d] = String(iso).split('-').map(Number); return d === t && mo === m; };
/* Thema zur Zeile suchen. Die KI nummeriert Lernbereiche oft anders als der Lehrplan, deshalb zählen vor allem die Stichwörter:
   Wörter des Thementitels und der Inhalte gegen den Text der Zeile. Die Nummer „Lernbereich N“ bringt nur einen Zusatzpunkt. */
const NORM = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const STOPP = new Set(['lernbereich', 'unterricht', 'wiederholung', 'vertiefung', 'vorschlag', 'uebung', 'pufferstunde', 'vorbereitung', 'bedingungen', 'verknuepfung', 'einfuehrung', 'erarbeitung']);
/* Stichwörter: Wörter ab 6 Buchstaben, verglichen über die ersten sechs Buchstaben; so passen auch Zusammensetzungen („Softwareentwicklungsprojekt“ zu „Projekt“) */
const stichwoerter = s => [...new Set(NORM(s).split(/[^a-z0-9]+/).filter(w => w.length >= 6 && !STOPP.has(w)).map(w => w.slice(0, 6)))];
/* Punkte je Thema für einen Text (siehe themaZu) */
export function themaPunkte(text, themen) {
  const kw = stichwoerter(text), kwText = NORM(text).replace(/\s+/g, ' ');
  return themen.map(t => {
    const thema = NORM(`${t.titel} ${(t.inhalte || []).join(' ')}`);
    let s = kw.filter(w => thema.includes(w)).length;
    /* steht der volle Name des Lernbereichs in der Zeile, zählt das besonders */
    const name = NORM(lbName(t)).replace(/\s+/g, ' ').trim();
    if (s && name.length > 3 && kwText.includes(name)) s += 3;
    return {t, s};
  });
}
export function themaZu(text, themen) {
  const best = themaPunkte(text, themen).reduce((m, x) => (x.s > m.s ? x : m), {t: null, s: 0});
  return best.s > 0 ? best.t.id : null;
}
