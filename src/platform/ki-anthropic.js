/* KI über die Anthropic-API mit eigenem Schlüssel (offizielles SDK).
   Gleiche Schnittstelle wie die Claude-Artifact-KI: json(prompt, {images, modelTier, signal}) → Objekt/Array. */
import Anthropic from '@anthropic-ai/sdk';
import {SYSTEM, MAX_TOKENS, base64, jsonAusText} from './ki-gemeinsam.js';

export {jsonAusText};
export const STANDARD_MODELL = 'claude-opus-5-5';

/* Serverseitiger Ersatz bei Ablehnung gibt es nur für diese Modelle (nicht für Haiku) */
export const mitFallback = m => /^claude-(fable-5|opus-5|sonnet-5-5)/.test(m);
/* Steuerung der Denktiefe (effort) verstehen die Claude-5-Modelle und Opus/Sonnet ab 4.6 */
export const mitEffort = m => /^claude-(fable|mythos|opus|sonnet|haiku)-5|^claude-opus-4-[5-8]|^claude-sonnet-4-6/.test(m);

function fehler(e) {
  if (e instanceof Anthropic.APIUserAbortError || e?.name === 'AbortError') return {code: 'cancelled'};
  if (e instanceof Anthropic.RateLimitError) return {code: 'rate_limited'};
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return {code: 'not_granted', message: 'API-Schlüssel ungültig'};
  if (e instanceof Anthropic.NotFoundError) return {code: 'api_error', message: 'Modell nicht gefunden'};
  if (e instanceof Anthropic.APIError && e.status) return {code: 'api_error', message: `API-Fehler ${e.status}`};
  return {code: 'network', message: e?.message || 'Keine Verbindung'};
}

const client = ({schluessel, fetch}) => new Anthropic({apiKey: schluessel, dangerouslyAllowBrowser: true, ...(fetch ? {fetch} : {})});

export function erzeugeKi({schluessel, modell = STANDARD_MODELL, fetch} = {}) {
  const c = client({schluessel, fetch});
  return {
    async limits() { return {images: true}; },
    async json(prompt, {images = [], modelTier = 'default', signal} = {}) {
      const content = [];
      for (const img of images) content.push({type: 'image', source: {type: 'base64', media_type: img.type || 'image/jpeg', data: await base64(img)}});
      content.push({type: 'text', text: prompt});
      const anfrage = {model: modell, max_tokens: MAX_TOKENS, system: SYSTEM, messages: [{role: 'user', content}]};
      if (mitEffort(modell)) anfrage.output_config = {effort: modelTier === 'quick' ? 'low' : 'medium'};
      let res;
      try {
        res = mitFallback(modell)
          /* bei einer Ablehnung übernimmt automatisch ein passendes Modell */
          ? await c.beta.messages.create({...anfrage, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'}, {signal})
          : await c.messages.create(anfrage, {signal});
      } catch (e) { throw fehler(e); }
      if (res.stop_reason === 'refusal') throw {code: 'refused', message: 'Die KI hat die Anfrage abgelehnt.'};
      return jsonAusText(res.content.filter(b => b.type === 'text').map(b => b.text).join(''));
    },
  };
}

export async function modelle({schluessel, fetch} = {}) {
  const c = client({schluessel, fetch}), out = [];
  try { for await (const m of c.models.list({limit: 100})) out.push(m.id); } catch (e) { throw fehler(e); }
  return out;
}
