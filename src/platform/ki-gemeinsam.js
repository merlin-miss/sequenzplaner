/* Gemeinsame Bausteine aller KI-Anbieter: gleicher Systemtext, gleiches JSON-Lesen, gleiche Fehlercodes.
   So wirken die Prompts der App (z. B. die Grenzen für Stundentitel) bei jedem Anbieter gleich.
   Fehlercodes der App: cancelled, rate_limited, not_granted, refused, api_error, network, bad_json. */

export const SYSTEM = 'Du unterstützt eine Lehrkraft an einem bayerischen Gymnasium bei der Unterrichtsplanung. Antworte ausschließlich mit gültigem JSON in genau der verlangten Form, ohne Erklärtext und ohne Markdown.';

/* Höchstlänge einer Antwort in Tokens (wie bisher bei Anthropic) */
export const MAX_TOKENS = 16000;

export const base64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

/* Häufige Macken kleiner Modelle glätten: typografische Anführungszeichen, Kommas vor } oder ], abgeschnittene Antwort */
function reparieren(t) {
  let r = t.replace(/[\u201C\u201D\u201E]/g, '"').replace(/,\s*([}\]])/g, '$1');
  const stack = []; let inStr = false, esc = false;
  for (const c of r) {
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']'); else if (c === '}' || c === ']') stack.pop();
  }
  if (inStr) r += '"';
  return r.replace(/,\s*$/, '') + stack.reverse().join('');
}
export function jsonAusText(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { /* weiter unten */ }
  const start = t.search(/[[{]/), ende = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (start >= 0 && ende > start) {
    try { return JSON.parse(t.slice(start, ende + 1)); } catch { /* unten */ }
  }
  if (start >= 0) { try { return JSON.parse(reparieren(t.slice(start))); } catch { /* unten */ } }
  throw {code: 'bad_json', message: 'Antwort war kein JSON', roh: t.slice(0, 200)};
}

/* Kurzer Text aus einer Fehlerantwort (OpenAI, Mistral, Gemini und Ollama verpacken ihn verschieden) */
export function fehlerText(daten) {
  if (!daten) return '';
  if (typeof daten === 'string') return daten.slice(0, 200);
  const e = daten.error ?? daten.detail ?? daten.message;
  if (typeof e === 'string') return e.slice(0, 200);
  if (e?.message) return String(e.message).slice(0, 200);
  if (Array.isArray(e) && e[0]?.msg) return String(e[0].msg).slice(0, 200);
  return '';
}

/* HTTP-Status → Fehlercode der App */
export function fehlerAusStatus(status, daten) {
  const text = fehlerText(daten);
  if (status === 429) return {code: 'rate_limited', message: text || 'Nutzungslimit erreicht'};
  const grund = JSON.stringify(daten?.error?.details || '');
  if (status === 401 || status === 403 || /API[_ ]?KEY[_ ]?INVALID|api key not valid|invalid api key|incorrect api key/i.test(text + grund)) return {code: 'not_granted', message: 'API-Schlüssel ungültig' + (text ? ': ' + text : '')};
  return {code: 'api_error', message: `API-Fehler ${status}${text ? ': ' + text : ''}`};
}

/* fetch-Fehler (Abbruch, keine Verbindung, vom Browser blockiert) → Fehlercode der App */
export function fehlerAusAusnahme(e, signal) {
  if (e?.code) return e;
  if (e?.name === 'AbortError' || signal?.aborted || /request cancell?ed/i.test(e?.message || e || '')) return {code: 'cancelled'};
  return {code: 'network', message: 'Keine Verbindung zum KI-Dienst' + (e?.message ? ' (' + e.message + ')' : '')};
}

/* POST/GET mit JSON und einheitlicher Fehlerbehandlung */
export async function jsonAnfrage(fetchFn, url, {method = 'POST', headers = {}, body, signal} = {}) {
  let res;
  try {
    res = await fetchFn(url, {method, headers: body ? {'content-type': 'application/json', ...headers} : headers, body: body ? JSON.stringify(body) : undefined, signal});
  } catch (e) { throw fehlerAusAusnahme(e, signal); }
  const text = await res.text().catch(() => '');
  let daten;
  try { daten = text ? JSON.parse(text) : null; } catch { daten = text; }
  if (!res.ok) throw fehlerAusStatus(res.status, daten);
  return daten;
}
