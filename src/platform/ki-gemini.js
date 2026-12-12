/* KI über die Gemini-API von Google (generateContent) mit eigenem Schlüssel aus Google AI Studio. */
import {SYSTEM, MAX_TOKENS, base64, jsonAusText, jsonAnfrage} from './ki-gemeinsam.js';

const BASIS = 'https://generativelanguage.googleapis.com/v1beta';

export function anfrageKoerper({prompt, bilder = []}) {
  return {
    systemInstruction: {parts: [{text: SYSTEM}]},
    contents: [{role: 'user', parts: [...bilder.map(b => ({inline_data: {mime_type: b.type, data: b.data}})), {text: prompt}]}],
    generationConfig: {responseMimeType: 'application/json', maxOutputTokens: MAX_TOKENS},
  };
}

/* Antworttext; Sperren durch Sicherheitsfilter als Ablehnung melden */
export function antwortText(daten) {
  if (daten?.promptFeedback?.blockReason) throw {code: 'refused', message: 'Die KI hat die Anfrage abgelehnt.'};
  const k = daten?.candidates?.[0];
  if (!k) throw {code: 'api_error', message: 'Leere Antwort'};
  if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(k.finishReason) && !k.content?.parts?.length) throw {code: 'refused', message: 'Die KI hat die Anfrage abgelehnt.'};
  return (k.content?.parts || []).filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('');
}

const modellPfad = m => 'models/' + encodeURIComponent(String(m).replace(/^models\//, ''));

export function erzeugeKi({schluessel, modell, fetch: f = globalThis.fetch.bind(globalThis)} = {}) {
  return {
    async limits() { return {images: true}; },
    async json(prompt, {images = [], signal} = {}) {
      const bilder = [];
      for (const img of images) bilder.push({type: img.type || 'image/jpeg', data: await base64(img)});
      const daten = await jsonAnfrage(f, `${BASIS}/${modellPfad(modell)}:generateContent`, {headers: {'x-goog-api-key': schluessel}, body: anfrageKoerper({prompt, bilder}), signal});
      return jsonAusText(antwortText(daten));
    },
  };
}

export function modelleFiltern(liste) {
  return (liste || [])
    .filter(m => (m.supportedGenerationMethods || ['generateContent']).includes('generateContent'))
    .map(m => String(m.name || '').replace(/^models\//, ''))
    .filter(id => /^gemini/.test(id) && !/embedding|image|tts|live|audio/.test(id))
    .sort();
}

export async function modelle({schluessel, fetch: f = globalThis.fetch.bind(globalThis)} = {}) {
  const daten = await jsonAnfrage(f, `${BASIS}/models?pageSize=200`, {method: 'GET', headers: {'x-goog-api-key': schluessel}});
  return modelleFiltern(daten?.models);
}
