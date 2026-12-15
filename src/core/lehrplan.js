/* Lehrplantext (z. B. von lehrplanplus.bayern.de kopiert) in Lernbereiche zerlegen.
   Erkannt wird: „Lernbereich N: Titel (ca. X Std.)“, darunter Kompetenzerwartungen und „Inhalte zu den Kompetenzen“.
   Der Parser ist tolerant: mit oder ohne Aufzählungszeichen, Stundenangabe in der Titelzeile oder darunter,
   Übersichten am Anfang (derselbe Lernbereich mehrfach) werden zusammengeführt. */

const KOPF = /^\s*(?:[A-Za-zÄÖÜäöü]{1,6}\d{1,2})?\s*Lernbereich\s*(\d+)\s*[:.\-–—]?\s*(.*?)\s*$/i;
const STD = /\(?\s*ca\.?\s*(\d+)\s*(?:Std|Stunden)\.?\s*\)?/i;
const PUNKT = /^\s*(?:[•●○▪◦▫·*]|[-–—])\s+(.*)$/;
const RAUSCHEN = /^(zurück|weiter|drucken|nach oben|seite drucken|digital|abschnitt hinzufügen|servicematerialien(\s*\(\d+\))?|lehrplanplus.*|lehrplan\s*plus.*)$/i;
/* Beiwerk der Seite: Zeilen, bei denen auch die folgende Zeile (Aufzählung der Bereiche) nicht zum Lehrplantext gehört */
const BEIWERK = /^(Prozessbezogene Kompetenzen|Gegenstandsbereiche)\b/i;
/* ab hier folgt nicht mehr der Lehrplan (Seitenende von lehrplanplus.bayern.de) */
const ENDE = /^(Weitere Informationen|©|Impressum|Das Angebot LehrplanPLUS)/i;
const SSS = /^Die\s+Sch(?:ü|ue)lerinnen\s+und\s+Sch(?:ü|ue)ler\b[\s:,.…]*/i;

export function parseLehrplan(text) {
  const zeilen = String(text || '').replace(/\r/g, '').split('\n').map(z => z.replace(/\u00a0/g, ' ').trimEnd());
  const bloecke = [];
  let b = null;
  for (const z of zeilen) {
    if (ENDE.test(z.trim())) { b = null; continue; }
    const m = z.match(KOPF);
    if (m && m[2] !== undefined && !/^(und|bis|oder)\b/i.test(m[2])) {
      const s = m[2].match(STD);
      b = {nr: Number(m[1]), titel: m[2].replace(STD, '').replace(/[\s:–—-]+$/, '').trim(), std: s ? Number(s[1]) : 0, zeilen: []};
      bloecke.push(b); continue;
    }
    if (b && z.trim()) b.zeilen.push(z);
  }
  const fertig = bloecke.map(bl => {
    /* Stundenangabe in der Zeile unter der Überschrift */
    if (!bl.std && bl.zeilen[0] && /^\(?\s*ca\.?\s*\d+\s*(Std|Stunden)/i.test(bl.zeilen[0].trim())) { bl.std = Number(bl.zeilen[0].match(STD)[1]); bl.zeilen.shift(); }
    const hatPunkte = bl.zeilen.some(z => PUNKT.test(z));
    const k = [], i = []; let modus = 'k', letzte = null, weg = 0;
    for (const roh of bl.zeilen) {
      const z = roh.trim();
      if (!z || RAUSCHEN.test(z)) continue;
      if (weg > 0) { weg--; continue; }
      if (BEIWERK.test(z)) { weg = /:\s*$/.test(z) ? 1 : 0; continue; }
      if (/^Übergreifende Ziele\b/i.test(z) && z.length < 40) { modus = 'x'; letzte = null; continue; }
      if (/^Kompetenzerwartungen?\b/i.test(z) && z.length < 40) { modus = 'k'; letzte = null; continue; }
      if (/^Inhalte\b/i.test(z) && z.length < 60 && !PUNKT.test(roh)) { modus = 'i'; letzte = null; continue; }
      if (SSS.test(z) && z.replace(SSS, '').trim().length < 3) { letzte = null; continue; }
      if (modus === 'x') continue;
      const p = roh.match(PUNKT);
      const ziel = modus === 'k' ? k : i;
      if (p) { ziel.push(p[1].trim()); letzte = ziel; continue; }
      if (hatPunkte && letzte && letzte.length) { letzte[letzte.length - 1] += ' ' + z; continue; }
      ziel.push(z.replace(SSS, '').trim()); letzte = ziel;
    }
    return {nr: bl.nr, titel: bl.titel, std: bl.std, kompetenzen: k.filter(Boolean), inhalte: i.filter(Boolean)};
  });
  /* Übersichten und Mehrfachnennungen: je Nummer den Eintrag mit dem meisten Inhalt behalten, fehlende Angaben ergänzen */
  const nachNr = new Map();
  for (const f of fertig) {
    const alt = nachNr.get(f.nr), mass = x => x.kompetenzen.length + x.inhalte.length;
    if (!alt) { nachNr.set(f.nr, f); continue; }
    const [gut, schwach] = mass(f) > mass(alt) ? [f, alt] : [alt, f];
    nachNr.set(f.nr, {...gut, titel: gut.titel || schwach.titel, std: gut.std || schwach.std});
  }
  return [...nachNr.values()].filter(x => x.titel || x.kompetenzen.length || x.inhalte.length).sort((a, b) => a.nr - b.nr);
}

/* Themen-Dokumente für die Datenbank; feste IDs, damit erneutes Einfügen aktualisiert statt zu verdoppeln */
export function lehrplanThemen(lb, {fach, jgst, kurs}) {
  const k = kurs || 'alle';
  return lb.map(x => ({
    id: `lp-${fach}-${jgst}-${k}-LB${x.nr}`, lehrplan: true, fach, jgst: Number(jgst) || '', kurs: kurs || '',
    lernbereich: `Lernbereich ${x.nr}${x.titel ? ': ' + x.titel : ''}${x.std ? ` (ca. ${x.std} Std.)` : ''}`,
    titel: x.titel || `Lernbereich ${x.nr}`, kompetenzen: x.kompetenzen, inhalte: x.inhalte
  }));
}

/* ----- Lehrpläne verwalten: anzeigen, einzelne Lernbereiche ändern, als Text ausgeben ----- */
/* Nummer des Lernbereichs: aus der ID („…-LB3“), sonst aus dem Text „Lernbereich 3: …“ */
export const lbNummer = t => Number((String(t.id).match(/-LB(\d+)$/) || [])[1]) || Number((String(t.lernbereich).match(/Lernbereich\s*(\d+)/i) || [])[1]) || 0;
/* Lernbereiche eines gespeicherten Lehrplans (ohne selbst eingetragene Themen), nach Nummer sortiert */
export const lbStunden = t => std(t);
export const lehrplanLernbereiche = (themen, key) => themen.filter(t => istLehrplan(t) && lpSchluessel(t) === key)
  .sort((a, b) => (lbNummer(a) || 99) - (lbNummer(b) || 99) || String(a.id).localeCompare(String(b.id)));
/* Lehrpläne zum Anzeigen: Gruppen, die mindestens einen Lernbereich haben, mit Anzahl und Stunden nur der Lernbereiche */
export const lehrplanListe = themen => lehrplanGruppen(themen.filter(istLehrplan));
const lbZeile = (nr, titel, s) => `Lernbereich ${nr}${titel ? ': ' + titel : ''}${s ? ` (ca. ${s} Std.)` : ''}`;
/* geänderter Lernbereich; die Stunden stehen im Text „(ca. N Std.)“, ein früher gesetzter Wert std entfällt */
export function lernbereichGeaendert(t, {titel, std: s, kompetenzen, inhalte}) {
  const neu = {...t, titel: String(titel || '').trim(), kompetenzen: kompetenzen || [], inhalte: inhalte || []};
  neu.lernbereich = lbZeile(lbNummer(t) || 1, neu.titel, Math.max(0, Math.round(Number(s) || 0)));
  delete neu.std; return neu;
}
/* neuer, leerer Lernbereich am Ende des Lehrplans (feste ID wie beim Einfügen, damit Einfügen und Ändern zusammenpassen) */
export function lernbereichNeu(themen, key) {
  const lb = lehrplanLernbereiche(themen, key), z = lb[0]; if (!z) return null;
  const nr = Math.max(0, ...lb.map(lbNummer)) + 1;
  return {id: `lp-${z.fach}-${z.jgst}-${z.kurs || 'alle'}-LB${nr}`, lehrplan: true, fach: z.fach, jgst: z.jgst, kurs: z.kurs || '', lernbereich: lbZeile(nr, '', 0), titel: '', kompetenzen: [], inhalte: []};
}
/* Lehrplan wieder als einfügbarer Text (dasselbe Format, das „Lehrplan einfügen“ liest) */
export const lehrplanAlsText = lb => lb.map(t => [lbZeile(lbNummer(t) || 1, t.titel, std(t)),
  ...((t.kompetenzen || []).length ? ['Kompetenzerwartungen', 'Die Schülerinnen und Schüler', ...t.kompetenzen.map(x => '* ' + x)] : []),
  ...((t.inhalte || []).length ? ['Inhalte zu den Kompetenzen', ...t.inhalte.map(x => '* ' + x)] : [])].join('\n')).join('\n\n');

/* Kopf des kopierten Textes („Informatik 10 (NTG)“, „Gymnasium, Informatik, Jahrgangsstufe 10“), falls vorhanden */
export function lehrplanKopf(text) {
  const t = String(text || '');
  const j = t.match(/^\s*[^\n,]+,\s*([^\n,]+?),\s*Jahrgangsstufe\s*(\d{1,2})\s*$/im);
  const titel = t.match(/^\s*Fachlehrplan\s*\n+\s*(.+?)\s*$/im);
  const k = titel && titel[1].match(/\(([^)]+)\)\s*$/);
  if (!j && !titel) return null;
  const tm = titel && titel[1].match(/^(.+?)\s+(\d{1,2})\b/);
  return {fach: (j ? j[1] : tm ? tm[1] : '').trim(), jgst: j ? Number(j[2]) : tm ? Number(tm[2]) : 0, kurs: k ? k[1].trim() : ''};
}
/* Warnungen, wenn der Text offensichtlich zu einem anderen Fach, einer anderen Stufe oder Kursart gehört */
export function lehrplanPasst(kopf, ziel) {
  if (!kopf) return [];
  const w = [], n = x => String(x || '').toLowerCase().replace(/[^a-zäöüß0-9]/g, '');
  if (kopf.jgst && Number(ziel.jgst) && kopf.jgst !== Number(ziel.jgst)) w.push(`Der Text gehört zu Jahrgangsstufe ${kopf.jgst}, gespeichert wird für Jahrgangsstufe ${ziel.jgst}.`);
  if (kopf.fach && ziel.fachName && !n(ziel.fachName).includes(n(kopf.fach)) && !n(kopf.fach).includes(n(ziel.fachName))) w.push(`Der Text gehört zum Fach „${kopf.fach}“, gespeichert wird für „${ziel.fachName}“.`);
  if (kopf.kurs && ziel.kurs && !n(ziel.kursName).includes(n(kopf.kurs)) && n(ziel.kurs) !== n(kopf.kurs)) w.push(`Der Text gehört zur Kursart „${kopf.kurs}“, gespeichert wird für „${ziel.kursName || ziel.kurs}“.`);
  return w;
}

/* ----- Lehrpläne weitergeben: Auswahl exportieren, Datei lesen ----- */
export const LP_FORMAT = 'sequenzplaner-lehrplaene';
const std = t => Number(t.std) > 0 ? Number(t.std) : (Number((String(t.lernbereich).match(/ca\.?\s*(\d+)\s*Std/i) || [])[1]) || 0);
/* Lehrplan sind eingefügte Lernbereiche und alles, was nicht ausdrücklich „selbst eingetragen“ ist (z. B. früher eingespielte Themen).
   Selbst eingetragen (eigen) gilt nur, solange es nicht in einen Lehrplan übernommen wurde. */
export const istLehrplan = t => !!t.lehrplan || !t.eigen;
export const lpSchluessel = t => `${t.fach}|${t.jgst}|${t.kurs || ''}`;
/* gespeicherte Themen, zusammengefasst je Fach, Jahrgangsstufe und Kursart */
export function lehrplanGruppen(themen) {
  const m = new Map();
  for (const t of themen) {
    const k = lpSchluessel(t), g = m.get(k) || {key: k, fach: t.fach, jgst: t.jgst, kurs: t.kurs || '', n: 0, std: 0, eigen: 0};
    g.n++; g.std += std(t); if (!istLehrplan(t)) g.eigen++; m.set(k, g);
  }
  return [...m.values()].sort((a, b) => String(a.fach).localeCompare(String(b.fach)) || Number(a.jgst) - Number(b.jgst) || a.kurs.localeCompare(b.kurs));
}
/* Datei-Inhalt für die gewählten Gruppen; mitgeschickt werden die Namen der benutzten Fächer und Kursarten */
export function lehrplanPaket(themen, keys, {faecher = [], kurse = []} = {}, datum = '') {
  const wahl = new Set(keys), th = themen.filter(t => wahl.has(lpSchluessel(t))).map(({id, fach, jgst, kurs, lernbereich, titel, kompetenzen, inhalte, std: s, eigen, lehrplan}) =>
    ({id, fach, jgst, kurs: kurs || '', lernbereich: lernbereich || '', titel, kompetenzen: kompetenzen || [], inhalte: inhalte || [], ...(s ? {std: s} : {}), ...(eigen ? {eigen: true} : {}), ...(lehrplan ? {lehrplan: true} : {})}));
  const fa = new Set(th.map(t => t.fach)), ku = new Set(th.map(t => t.kurs).filter(Boolean));
  return {format: LP_FORMAT, version: 1, erzeugt: datum, faecher: faecher.filter(f => fa.has(f.k)), kurse: kurse.filter(f => ku.has(f.k)), themen: th};
}
/* Fächer oder Kursarten aus einer Datei, die es hier noch nicht gibt */
export const fehlende = (vorhanden, neu) => (Array.isArray(neu) ? neu : []).filter(x => x && x.k && x.n && !vorhanden.some(v => v.k === x.k)).map(({k, n, typ}) => ({k, n, ...(typ ? {typ} : {})}));

/* Was für ein Fach/eine Jahrgangsstufe/eine Kursart schon gespeichert ist (für den Hinweis beim Anlegen einer Klasse) */
export function lehrplanUebersicht(themen) {
  const lp = themen.filter(istLehrplan), eigen = themen.filter(t => !istLehrplan(t));
  return {n: themen.length, lehrplan: lp.length, eigen: eigen.length, std: themen.reduce((s, t) => s + std(t), 0), titel: lp.map(t => t.lernbereich || t.titel)};
}

/* Lehrplan-Lage einer Themenliste: 'fehlt' (keine Themen), 'da' (mindestens ein Lehrplanthema), 'eigen' (nur selbst eingetragene) */
export const lehrplanLage = themen => !themen.length ? 'fehlt' : themen.some(istLehrplan) ? 'da' : 'eigen';
/* Selbst eingetragene Themen einer Gruppe als Lehrplan übernehmen: Kennzeichnung ändern, IDs bleiben (bestehende Sequenzen verweisen darauf) */
export const eigeneAlsLehrplan = (themen, key) => themen.filter(t => lpSchluessel(t) === key && !istLehrplan(t)).map(t => { const neu = {...t, lehrplan: true}; delete neu.eigen; return neu; });

/* ----- KI-Prompt: Recherche des Lehrplans durch eine beliebige (nicht verbundene) KI, Antwort im Format von parseLehrplan ----- */
export const PROMPT_BEISPIEL = `Lernbereich 1: Titel des ersten Lernbereichs (ca. 20 Std.)
Kompetenzerwartungen
Die Schülerinnen und Schüler
* erste Kompetenzerwartung, als Satzfortsetzung formuliert
* zweite Kompetenzerwartung
Inhalte zu den Kompetenzen
* erster Inhalt
* zweiter Inhalt

Lernbereich 2: Titel des zweiten Lernbereichs (ca. 12 Std.)
Kompetenzerwartungen
Die Schülerinnen und Schüler
* …
Inhalte zu den Kompetenzen
* …`;
/* ziel: {fach, jgst, kurs} mit Namen statt Kürzeln. Fach und Jahrgangsstufe müssen vorher erfragt sein; fehlende Angaben werden weggelassen, nie durch Platzhalter ersetzt. */
export function lehrplanPrompt({fach, jgst, kurs} = {}) {
  const f = String(fach || '').trim(), j = String(jgst || '').trim(), k = String(kurs || '').trim();
  const zeilen = [`- Bundesland und Schulart: Bayern, Gymnasium (LehrplanPLUS, https://www.lehrplanplus.bayern.de)`, f && `- Fach: ${f}`, j && `- Jahrgangsstufe: ${j}`, k && !/^regul/i.test(k) && `- Kursart bzw. Ausbildungsrichtung: ${k}`].filter(Boolean).join('\n');
  return `Du hilfst mir bei der Unterrichtsplanung an einem bayerischen Gymnasium. Recherchiere den offiziellen Lehrplan und gib ihn mir in genau dem unten beschriebenen Textformat zurück. Ich füge deine Antwort unverändert in ein Planungsprogramm ein.

GEWÜNSCHTER LEHRPLAN
${zeilen}

Nimm den aktuell gültigen Fachlehrplan genau dieser Jahrgangsstufe (bei Fächern mit Varianten genau die genannte). Brauchst du dafür einen Internetzugriff und hast keinen, sag es mir ausdrücklich, statt etwas aus dem Gedächtnis zu schreiben. Erfinde nichts und lass nichts weg. Bist du bei einer Stelle unsicher, schreibe sie trotzdem hin und setze danach „[unsicher]“.

FORMAT DER ANTWORT
Gib ausschließlich einen einzigen Codeblock mit reinem Text aus, ohne Einleitung, ohne Erklärungen davor oder danach. Für jeden Lernbereich genau diese Struktur:

${PROMPT_BEISPIEL}

REGELN
1. Alle Lernbereiche der Jahrgangsstufe, in der Reihenfolge und mit den Nummern des Lehrplans. Jede Überschrift beginnt mit „Lernbereich“, der Nummer, einem Doppelpunkt und dem Titel.
2. Die Stundenzahl steht, wie im Lehrplan angegeben, als „(ca. 20 Std.)“ hinter dem Titel. Nennt der Lehrplan keine Stunden, lass die Klammer weg.
3. Kompetenzerwartungen und Inhalte so wörtlich wie möglich aus dem Lehrplan, je eine Zeile mit „* “ am Anfang. Gliederungen im Lehrplan (Unterpunkte) werden eigene Zeilen mit „* “.
4. Keine Tabellen, keine Markdown-Überschriften, kein Fettdruck, keine Links, kein Inhaltsverzeichnis und keine Zusatzhinweise des Lehrplans (zum Beispiel Verweise auf fächerübergreifende Themen).
5. Gibt es Wahl- oder Alternativbereiche, nimm sie auf und schreibe „(Wahl)“ in den Titel.
6. Prüfe zum Schluss, ob Anzahl und Reihenfolge der Lernbereiche mit der Übersicht des Lehrplans übereinstimmen.`;
}


/* ----- Lehrplan per Link: Seite von lehrplanplus.bayern.de als Text lesen ----- */
const ENTITAETEN = {nbsp: ' ', shy: '', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ndash: '–', mdash: '—', hellip: '…',
  laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', quot: '"', apos: "'", lt: '<', gt: '>'};
/* HTML-Seite in Text mit einer Zeile je Block; ohne Browser-Schnittstellen, damit es überall und im Test läuft */
export function htmlZuText(html) {
  let t = String(html || '').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  t = t.replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr|td|th|section|article|ul|ol|table|header|footer|nav|button|dd|dt)\s*>|<(?:p|div|li|h[1-6]|tr|section|article|ul|ol|table|header|footer|nav)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '');
  t = t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([A-Za-z]+);/g, (m, n) => n in ENTITAETEN ? ENTITAETEN[n] : m).replace(/&amp;/g, '&');
  return t.split('\n').map(z => z.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
}
/* nur https-Links auf Fachlehrpläne von lehrplanplus.bayern.de; liefert den bereinigten Link oder null */
export function lehrplanLinkOk(text) {
  let u; try { u = new URL(String(text || '').trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  if (!/^(www\.)?lehrplanplus\.bayern\.de$/i.test(u.hostname) || !/^\/fachlehrplan\//.test(u.pathname)) return null;
  return u.origin + u.pathname;
}
/* Seite laden und lesen; abrufen(url, optionen) ist fetch (Desktop: Tauri-Abruf ohne Browsersperre). Wirft Fehler mit verständlichem Text. */
export async function lehrplanVonLink(link, abrufen) {
  const url = lehrplanLinkOk(link);
  if (!url) throw new Error('Das ist kein Link zu einem Fachlehrplan. Er beginnt mit https://www.lehrplanplus.bayern.de/fachlehrplan/ …');
  let res;
  try { res = await abrufen(url, {headers: {accept: 'text/html'}}); } catch { throw new Error('Die Lehrplan-Seite ist nicht erreichbar. Bitte die Internetverbindung prüfen.'); }
  if (!res.ok) throw new Error(`Die Lehrplan-Seite hat mit Fehler ${res.status} geantwortet. Bitte den Link prüfen.`);
  const text = htmlZuText(await res.text()), lb = parseLehrplan(text);
  if (!lb.length) throw new Error('Auf der Seite wurden keine Lernbereiche gefunden. Der Link muss zu einem Fachlehrplan führen, zum Beispiel …/fachlehrplan/gymnasium/10/informatik.');
  return {text, lb, url};
}
