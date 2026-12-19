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
