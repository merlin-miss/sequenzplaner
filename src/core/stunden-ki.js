/* KI-Konfigurator für eine Stunde (reine Funktionen, ohne Oberfläche und ohne Zugriff auf Daten).
   Ablauf: Prompt bauen → Antwort der KI lesen (ein JSON-Codeblock) → Zeiten prüfen → als Phasen übernehmen. */
import {MIN_SCHRITT} from './stunde.js';

const zeile = v => String(v ?? '').replace(/\s+/g, ' ').trim();

/* Felder je Phase im Ausgabeformat der KI. Die Namen sind fest, die KI darf sie nicht umbenennen. */
export const PHASEN_TEXTFELDER = ['name', 'sozialform', 'ziel', 'methode', 'material', 'ergebnis'];
export const PHASEN_FORMAT = '{"phasen":[{"name":"","minuten":0,"sozialform":"","ziel":"","methode":"","ablauf":["",""],"material":"","ergebnis":""}]}';

/* Schlüssel der Methoden-Datei eines Fachs im Speicher (Sammlung einstellungen) */
export const methodenId = fach => `methode-${fach}`;

/* Prompt für die KI. d: {fach, jgst, thema, lehrplanThema?, gesamt (Minuten), ideen, methoden?} */
export function konfiguratorPrompt(d = {}) {
  const fach = zeile(d.fach), jgst = zeile(d.jgst), thema = zeile(d.thema), gesamt = Number(d.gesamt) || 0;
  const ideen = String(d.ideen ?? '').trim();
  const methoden = String(d.methoden ?? '').trim();
  const lehrplan = zeile(d.lehrplanThema);
  return `Du bist erfahrene Lehrkraft für ${fach} an einem bayerischen Gymnasium (LehrplanPLUS) und planst eine einzelne Unterrichtsstunde.

RAHMEN
- Fach: ${fach}
- Jahrgangsstufe: ${jgst}
- Thema der Stunde: ${thema}${lehrplan ? `\n- Lehrplanthema: ${lehrplan}` : ''}
- Gesamtzeit der Stunde: ${gesamt} Minuten

GROBE IDEEN DER LEHRKRAFT
${ideen || '(keine Angabe)'}
${methoden ? `
METHODEN-DATEI ${fach.toUpperCase()}
Diese Methoden sind an der Schule vereinbart. Nutze sie, wo sie passen.
${methoden}
` : ''}
VORGABEN
1. Gliedere die Stunde in Phasen, z. B. Einstieg, Erarbeitung, Übung, Sicherung. Die Minuten aller Phasen ergeben zusammen genau ${gesamt}.
2. Jede Phase hat ein eigenes Ziel, eine Methode, einen Ablauf in konkreten Schritten, Material und ein Ergebnis, das man sehen oder festhalten kann.
3. Jede Phasenzeit ist ein Vielfaches von ${MIN_SCHRITT} Minuten.
4. Greife die groben Ideen der Lehrkraft auf und mache sie zu einem realistischen Ablauf für diese Jahrgangsstufe.
5. Erfinde keine Fachinhalte, die nicht zum Thema passen. Unklares mit [unsicher] markieren.

AUSGABEFORMAT (verbindlich)
Gib genau ein JSON-Objekt in genau einem Codeblock aus, ohne Text davor oder danach. Die Felder müssen genau so heißen und dürfen nicht fehlen oder umbenannt werden. Leere Texte sind als "" anzugeben:
${PHASEN_FORMAT}
Bedeutung: name = Name der Phase; minuten = Ganzzahl; sozialform = z. B. Plenum, Einzelarbeit, Partnerarbeit, Gruppenarbeit; ziel = ein Satz; methode = z. B. Impuls, PRIMM, Think-Pair-Share; ablauf = Liste der Schritte, je Schritt ein Text; material = was gebraucht wird; ergebnis = was am Ende festgehalten ist.`;
}

/* Ersten Codeblock aus der Antwort lesen und prüfen. Ergebnis: {phasen, fehler: [Klartext]}.
   Phasen werden nur zurückgegeben, wenn alle Felder stimmen; sonst leer. */
export function parseStundenKi(text) {
  const m = String(text ?? '').match(/```[a-zA-Z]*[ \t]*\r?\n?([\s\S]*?)```/);
  if (!m) return {phasen: [], fehler: ['Kein Codeblock gefunden. Die Antwort muss das JSON in genau einem Codeblock enthalten.']};
  let obj;
  try { obj = JSON.parse(m[1].trim()); }
  catch { return {phasen: [], fehler: ['Das JSON ist nicht lesbar. Bitte die Antwort vollständig und unverändert einfügen.']}; }
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.phasen)) return {phasen: [], fehler: ['Feld „phasen“ fehlt oder ist keine Liste.']};
  if (!obj.phasen.length) return {phasen: [], fehler: ['Die Liste „phasen“ ist leer.']};

  const fehler = [];
  obj.phasen.forEach((p, i) => {
    const n = i + 1;
    if (!p || typeof p !== 'object' || Array.isArray(p)) { fehler.push(`Phase ${n}: kein Objekt mit Feldern`); return; }
    for (const f of PHASEN_TEXTFELDER) {
      if (!(f in p)) fehler.push(`Phase ${n}: Feld '${f}' fehlt`);
      else if (typeof p[f] !== 'string') fehler.push(`Phase ${n}: Feld '${f}' muss Text sein`);
    }
    if (typeof p.name === 'string' && !p.name.trim() && 'name' in p) fehler.push(`Phase ${n}: Feld 'name' ist leer`);
    if (!('minuten' in p)) fehler.push(`Phase ${n}: Feld 'minuten' fehlt`);
    else if (!Number.isInteger(p.minuten) || p.minuten < 0) fehler.push(`Phase ${n}: Feld 'minuten' muss eine ganze Zahl ab 0 sein`);
    else if (p.minuten % MIN_SCHRITT !== 0) fehler.push(`Phase ${n}: Feld 'minuten' muss ein Vielfaches von ${MIN_SCHRITT} sein`);
    if (!('ablauf' in p)) fehler.push(`Phase ${n}: Feld 'ablauf' fehlt`);
    else if (!Array.isArray(p.ablauf) || p.ablauf.some(x => typeof x !== 'string')) fehler.push(`Phase ${n}: Feld 'ablauf' muss eine Liste von Texten sein`);
  });
  return fehler.length ? {phasen: [], fehler} : {phasen: obj.phasen, fehler: []};
}

/* Summe der Minuten gegen die Gesamtzeit. Ergebnis: {summe, diff, ok, zeile, status}
   zeile: „Summe: 10 + 35 + 30 + 15 = 90 Min.“; status: Klartext für die Statuszeile. */
export function zeitPruefung(phasen, gesamt) {
  const min = phasen.map(p => Number(p.minuten) || 0), summe = min.reduce((a, b) => a + b, 0), diff = summe - (Number(gesamt) || 0);
  const ok = diff === 0;
  const zeile = `Summe: ${min.join(' + ')} = ${summe} Min.`;
  const status = ok ? `✓ ${phasen.length} Phasen erkannt, Zeiten passen zur Gesamtzeit`
    : diff > 0 ? `Zu viel: ${summe} statt ${gesamt} Min. (+${diff} Min.)`
      : `Zu wenig: ${summe} statt ${gesamt} Min. (−${-diff} Min.)`;
  return {summe, diff, ok, zeile, status};
}

/* Geprüfte KI-Phasen in die Form der Stunde bringen. Der Ablauf wird als Text mit einem Schritt je Zeile gespeichert,
   damit Lesen und Bearbeiten wie bisher funktionieren. neueId liefert eine neue Phasen-ID. */
export function phasenAusKi(phasen, neueId) {
  return phasen.map(p => ({
    id: neueId(),
    name: zeile(p.name),
    min: Number(p.minuten) || 0,
    text: p.ablauf.map(x => String(x).trim()).filter(Boolean).join('\n'),
    sozialform: zeile(p.sozialform),
    ziel: zeile(p.ziel),
    methode: zeile(p.methode),
    material: zeile(p.material),
    ergebnis: zeile(p.ergebnis)
  }));
}
