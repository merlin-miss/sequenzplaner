/* KI-Prompt für die konkrete Sequenzplanung einer Klasse (reiner Text, ohne Zugriff auf Daten).
   Die Oberfläche sammelt die Angaben und reicht sie hier durch. Leere Abschnitte fallen weg. */

const zeile = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const lines = (arr) => arr.filter(Boolean).join('\n');

/* Lehrplanthemen als Text: je Thema eine Überschrift (Lernbereich, sonst Titel), je Inhalt eine Zeile mit „* “.
   t: {lernbereich?, titel, std?, inhalte?} */
export function themenText(themen) {
  return themen.map(t => {
    let kopf = zeile(t.lernbereich) || `Thema: ${zeile(t.titel)}`;
    if (Number(t.std) > 0 && !/Std/.test(kopf)) kopf += ` (ca. ${Number(t.std)} Std.)`;
    const inh = (t.inhalte || []).map(zeile).filter(Boolean).map(x => `* ${x}`);
    return lines([kopf, ...inh]);
  }).join('\n\n');
}

/* d: {fach, jgst, kurs, klasse, schuljahr, stundenplan, einheiten: [{datum, len}], doppel,
        themen: [{nr, titel, std, inhalte}], vorjahre: [{jgst, themen}], ln: [{typ, hj, wunsch}], sequenz: [{datum, titel, art}] | null} */
export function sequenzPrompt(d = {}) {
  const fach = zeile(d.fach), jgst = zeile(d.jgst), kurs = zeile(d.kurs);
  const ln = (d.ln || []).map(x => `- ${x.name}, ${x.hj}. Halbjahr${x.wunsch ? `, Wunschtermin ${x.wunsch}` : ', Termin offen'}`);
  const einh = (d.einheiten || []).map((e, i) => `${i + 1}. ${e.datum}${e.len > 1 ? ' (Doppelstunde)' : ''}`);
  const vor = (d.vorjahre || []).filter(v => (v.themen || []).length);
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

VERFÜGBARE EINHEITEN (ohne Ferien, Feiertage und ausfallende Tage)
${einh.length ? einh.join('\n') : 'Noch keine Einheiten eingetragen.'}

LEHRPLAN DIESER JAHRGANGSSTUFE (Reihenfolge einhalten)
${d.themen?.length ? themenText(d.themen) : 'Noch keine Lehrplanthemen eingetragen.'}
${vor.length ? `
LEHRPLÄNE FRÜHERER JAHRGANGSSTUFEN DIESES FACHES (zum Anknüpfen, nicht selbst zu unterrichten)
${vor.map(v => `Jahrgangsstufe ${zeile(v.jgst)}\n${themenText(v.themen)}`).join('\n\n')}
` : ''}
LEISTUNGSNACHWEISE
${ln.length ? ln.join('\n') : 'Keine festgelegt. Schlage sinnvolle Termine vor und kennzeichne sie als Vorschlag.'}
${seq ? `
BISHERIGE SEQUENZ (bitte überarbeiten, nicht von null beginnen)
${seq.join('\n')}
` : ''}
AUFGABE
1. Verteile die Lehrplanthemen in der Reihenfolge des Lehrplans auf die verfügbaren Einheiten. Die Stundenzahl je Lernbereich ist ein Richtwert.
2. Plane vor den Ferien Übungs- und Wiederholungseinheiten und einen Puffer ein.
3. Setze die Leistungsnachweise an passende Stellen und halte Wunschtermine ein.
4. Erfinde keine Lehrplaninhalte. Ist etwas unklar, schreibe es hin und setze „[unsicher]“ dahinter.

FORMAT DER ANTWORT
Gib ausschließlich einen einzigen Codeblock aus, ohne Einleitung und ohne Erklärungen davor oder danach. Eine Zeile je verfügbarer Einheit, in dieser Form:
Datum | Thema | Art
Als Art erlaubt sind: Unterricht, Übung, Puffer, Schulaufgabe, Kurzarbeit, Stegreifaufgabe. Bei Unterricht steht im Thema der Lernbereich und, falls nötig, der Inhalt.`;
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
  const zeilen = [], fehler = [];
  for (const roh of String(text || '').split(/\r?\n/)) {
    const z = roh.trim();
    if (!z || z.startsWith('```') || /^datum\s*\|/i.test(z)) continue;
    const teile = z.split('|').map(x => x.trim());
    if (teile.length < 3) { fehler.push({zeile: z, grund: 'Format: Datum | Thema | Art'}); continue; }
    const dm = teile[0].match(/(\d{1,2})\.\s*(\d{1,2})\./);
    const art = artAntwort(teile[teile.length - 1]), thema = teile.slice(1, -1).join(' | ').trim();
    if (!dm) { fehler.push({zeile: z, grund: 'Datum nicht erkannt'}); continue; }
    if (!art) { fehler.push({zeile: z, grund: 'Art nicht erkannt'}); continue; }
    zeilen.push({zeile: z, datum: {t: Number(dm[1]), m: Number(dm[2])}, thema, art});
  }
  return {zeilen, fehler};
}
/* Antwort auf die Einheiten legen. einheiten: [{key, d}] in Reihenfolge; themen: [{id, titel}].
   Jede Zeile wird dem nächsten freien Termin mit gleichem Tag und Monat zugeordnet, die Reihenfolge bleibt erhalten.
   Leistungsnachweise bekommen ihren Termin fest (fix). Ergebnis: {items, fehler, offen} */
export function sequenzAusAntwort({text, einheiten, themen = [], neueId = () => Math.random().toString(36).slice(2)}) {
  const {zeilen, fehler} = parseSequenzAntwort(text);
  const items = [], frei = einheiten.map(e => ({...e, belegt: false})), gesucht = [];
  let pos = 0;
  for (const z of zeilen) {
    const i = frei.findIndex((e, j) => j >= pos && !e.belegt && dTM(e.d, z.datum));
    if (i < 0) { gesucht.push({zeile: z.zeile, grund: 'Kein freier Termin an diesem Datum'}); continue; }
    frei[i].belegt = true; pos = i + 1;
    const basis = {id: neueId('i'), inhalte: [], notiz: ''};
    if (z.art.typ === 'sa' || z.art.typ === 'ka') items.push({...basis, typ: z.art.typ, titel: z.thema, fix: frei[i].key});
    else {
      const t = z.art.typ === 'stoff' ? themaZu(z.thema, themen) : null;
      items.push({...basis, typ: z.art.typ, titel: z.thema, ...(t ? {themaId: t} : {}), ...(z.art.ex ? {ex: true} : {})});
    }
  }
  return {items, fehler: [...fehler, ...gesucht], offen: frei.filter(e => !e.belegt).length};
}
const dTM = (iso, {t, m}) => { const [, mo, d] = String(iso).split('-').map(Number); return d === t && mo === m; };
/* Thema zur Zeile suchen: Titel enthält den Antworttext oder umgekehrt (ohne Groß-/Kleinschreibung) */
const themaZu = (text, themen) => {
  const x = zeile(text).toLowerCase();
  if (!x) return null;
  const t = themen.find(t => { const n = zeile(t.titel).toLowerCase(); return n && (n === x || x.includes(n) || n.includes(x)); });
  return t ? t.id : null;
};
