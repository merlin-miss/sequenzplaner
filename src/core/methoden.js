/* Unterrichtsmethoden je Fach: {id = Fach-Kürzel, fach, liste: [{id, name, beschreibung}]}.
   Eine Zeitangabe hat keine eigene Spalte, sie steht als „Dauer: …“ in der Beschreibung und ist aus dem Text zu lesen. */
import {newId} from './datum.js';

const klar = x => String(x ?? '').trim();
/* **Zweck:** → neue Zeile „Zweck: …“; *kursiv* und ** entfallen; Absätze bleiben als Zeilen erhalten */
function beschreibungAus(t) {
  return klar(t).replace(/\s*\*\*([^*]+?):\*\*\s*/g, '\n$1: ').replace(/\*\*/g, '').replace(/\*([^*\n]+)\*/g, '$1').replace(/<br\s*\/?>/gi, '\n')
    .split('\n').map(z => z.trim()).filter(Boolean).join('\n');
}
const zellen = z => z.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
/* Methoden aus eingefügtem Text lesen: Markdown-Tabelle (Name | Zeit | Beschreibung oder Name | Beschreibung), JSON-Liste
   ([{name, beschreibung, zeit?}]) oder Zeilen „Name: Beschreibung“. Gibt [{id, name, beschreibung}] zurück. */
export function methodenParsen(text) {
  const t = klar(text); if (!t) return [];
  let roh;
  if (/^[[{]/.test(t)) {
    try {
      const j = JSON.parse(t), arr = Array.isArray(j) ? j : Array.isArray(j.methoden) ? j.methoden : [];
      roh = arr.map(x => ({name: x?.name ?? x?.methode, zeit: x?.zeit ?? x?.dauer, text: x?.beschreibung ?? x?.text}));
    } catch { return []; }
  } else if (t.split('\n').some(z => z.trim().startsWith('|'))) {
    const zeilen = t.split('\n').filter(z => z.trim().startsWith('|')).map(zellen).filter(c => !c.every(x => /^:?-{2,}:?$/.test(x) || !x));
    const kopf = zeilen[0] && /^(methode|name)$/i.test(zeilen[0][0]) ? 1 : 0;
    roh = zeilen.slice(kopf).map(c => c.length >= 3 ? {name: c[0], zeit: c[1], text: c.slice(2).join(' | ')} : {name: c[0], text: c[1]});
  } else {
    roh = t.split('\n').map(z => z.trim()).filter(Boolean).map(z => { const i = z.indexOf(':'); return i > 0 ? {name: z.slice(0, i), text: z.slice(i + 1)} : {name: z, text: ''}; });
  }
  return roh.filter(x => klar(x.name)).map(x => {
    const b = beschreibungAus(x.text), z = klar(x.zeit);
    return {id: newId('m'), name: klar(x.name).replace(/\*\*/g, ''), beschreibung: z && !/^\s*Dauer\b/i.test(b) ? `Dauer: ${z}${b ? '\n' + b : ''}` : b};
  });
}
/* Methoden als lesbarer Text: je Methode Name, darunter die Beschreibung, getrennt durch eine Leerzeile */
export const methodenAlsText = liste => liste.map(m => `${m.name}${m.beschreibung ? '\n' + m.beschreibung : ''}`).join('\n\n');
/* Eingefügte Tabelle oder JSON-Liste wird zu lesbarem Text, normaler Text bleibt unverändert */
export function methodenNormieren(text) {
  const t = klar(String(text ?? '').replace(/<!--[\s\S]*?-->/g, ''));
  if (!/^[|[{]/.test(t)) return t;
  const l = methodenParsen(t);
  return l.length ? methodenAlsText(l) : t;
}
