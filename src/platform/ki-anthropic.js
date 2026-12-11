/* KI über die Anthropic-API mit eigenem Schlüssel.
   Gleiche Schnittstelle wie die Claude-Artifact-KI: json(prompt, {images, modelTier, signal}) → Objekt/Array.
   Fehler werden auf die Codes der App abgebildet: cancelled, rate_limited, not_granted. */
import Anthropic from '@anthropic-ai/sdk';

const MODELL = 'claude-opus-5-5';
const SYSTEM = 'Du unterstützt eine Lehrkraft an einem bayerischen Gymnasium bei der Unterrichtsplanung. Antworte ausschließlich mit gültigem JSON in genau der verlangten Form, ohne Erklärtext und ohne Markdown.';

const base64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

export function jsonAusText(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { /* weiter unten */ }
  const start = t.search(/[[{]/), ende = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (start >= 0 && ende > start) return JSON.parse(t.slice(start, ende + 1));
  throw {code: 'bad_json', message: 'Antwort war kein JSON'};
}

export function erzeugeKi(apiKey) {
  const client = new Anthropic({apiKey, dangerouslyAllowBrowser: true});
  return {
    async limits() { return {images: true}; },
    async json(prompt, {images = [], modelTier = 'default', signal} = {}) {
      const content = [];
      for (const img of images) content.push({type: 'image', source: {type: 'base64', media_type: img.type || 'image/jpeg', data: await base64(img)}});
      content.push({type: 'text', text: prompt});
      let res;
      try {
        res = await client.beta.messages.create({
          model: MODELL,
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default', /* bei einer Ablehnung übernimmt automatisch ein passendes Modell */
          output_config: {effort: modelTier === 'quick' ? 'low' : 'medium'},
          system: SYSTEM,
          messages: [{role: 'user', content}],
        }, {signal});
      } catch (e) {
        if (e instanceof Anthropic.APIUserAbortError || e?.name === 'AbortError') throw {code: 'cancelled'};
        if (e instanceof Anthropic.RateLimitError) throw {code: 'rate_limited'};
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw {code: 'not_granted', message: 'API-Schlüssel ungültig'};
        if (e instanceof Anthropic.APIError) throw {code: 'api_error', message: `API-Fehler ${e.status}`};
        throw {code: 'network', message: e?.message || 'Keine Verbindung'};
      }
      if (res.stop_reason === 'refusal') throw {code: 'refused', message: 'Die KI hat die Anfrage abgelehnt.'};
      return jsonAusText(res.content.filter(b => b.type === 'text').map(b => b.text).join(''));
    },
  };
}
