/* KI über eine OpenAI-kompatible Schnittstelle (POST …/chat/completions).
   Genutzt für OpenAI, Mistral und eigene Endpunkte wie Ollama oder LM Studio. */
import {SYSTEM, MAX_TOKENS, base64, jsonAusText, jsonAnfrage} from './ki-gemeinsam.js';

/* Basisadresse vereinheitlichen: ohne Schrägstrich am Ende, ohne Pfad wird /v1 ergänzt */
export function basisUrl(url) {
  let u = String(url || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  try { const x = new URL(u); if (x.pathname === '/' || x.pathname === '') u += '/v1'; } catch { /* unten als Fehler sichtbar */ }
  return u.replace(/\/chat\/completions$/, '');
}

/* Text einer Antwort; manche Modelle (z. B. Mistral mit Denkschritten) liefern eine Liste von Teilen */
export function antwortText(msg) {
  const c = msg?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.filter(t => t?.type === 'text' || typeof t === 'string').map(t => typeof t === 'string' ? t : t.text).join('');
  return '';
}

/* art: 'openai' | 'mistral' | 'eigener' – kleine Unterschiede im Anfrageformat */
export function anfrageKoerper({art, modell, prompt, bilder = []}) {
  const bildTeil = b => art === 'mistral' ? {type: 'image_url', image_url: `data:${b.type};base64,${b.data}`} : {type: 'image_url', image_url: {url: `data:${b.type};base64,${b.data}`}};
  const content = bilder.length ? [...bilder.map(bildTeil), {type: 'text', text: prompt}] : prompt;
  const body = {model: modell, messages: [{role: 'system', content: SYSTEM}, {role: 'user', content}]};
  if (art === 'openai') { body.response_format = {type: 'json_object'}; body.max_completion_tokens = MAX_TOKENS; }
  else if (art === 'mistral') { body.response_format = {type: 'json_object'}; body.max_tokens = MAX_TOKENS; }
  /* eigene Endpunkte: kein response_format, weil nicht jeder Server json_object kennt (das JSON liest jsonAusText) */
  return body;
}

const kopf = schluessel => schluessel ? {authorization: 'Bearer ' + schluessel} : {};

export function erzeugeKi({art = 'openai', url, schluessel, modell, fetch: f = globalThis.fetch.bind(globalThis)} = {}) {
  const basis = basisUrl(url);
  return {
    async limits() { return {images: true}; },
    async json(prompt, {images = [], signal} = {}) {
      const bilder = [];
      for (const img of images) bilder.push({type: img.type || 'image/jpeg', data: await base64(img)});
      const daten = await jsonAnfrage(f, basis + '/chat/completions', {headers: kopf(schluessel), body: anfrageKoerper({art, modell, prompt, bilder}), signal});
      const wahl = daten?.choices?.[0];
      if (wahl?.finish_reason === 'content_filter' || wahl?.message?.refusal) throw {code: 'refused', message: 'Die KI hat die Anfrage abgelehnt.'};
      return jsonAusText(antwortText(wahl?.message));
    },
  };
}

/* Chat-Modelle aus …/models; bei OpenAI Bild-, Audio- und Einbettungsmodelle aussortieren */
export function modelleFiltern(art, liste) {
  let l = (liste || []).filter(m => m?.id);
  if (art === 'mistral') l = l.filter(m => m.capabilities?.completion_chat !== false && !/embed|moderation|ocr|transcribe/.test(m.id));
  if (art === 'openai') l = l.filter(m => /^(gpt|o\d|chatgpt)/.test(m.id) && !/audio|realtime|tts|transcribe|image|search|embedding|instruct/.test(m.id));
  return [...new Set(l.map(m => m.id))].sort();
}

export async function modelle({art = 'openai', url, schluessel, fetch: f = globalThis.fetch.bind(globalThis)} = {}) {
  const daten = await jsonAnfrage(f, basisUrl(url) + '/models', {method: 'GET', headers: kopf(schluessel)});
  return modelleFiltern(art, daten?.data || daten?.models);
}
