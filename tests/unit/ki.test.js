import {describe, it, expect, vi} from 'vitest';
import {jsonAusText, fehlerAusStatus, fehlerAusAusnahme, SYSTEM} from '../../src/platform/ki-gemeinsam.js';
import * as oai from '../../src/platform/ki-openai.js';
import * as gem from '../../src/platform/ki-gemini.js';
import {mitFallback, mitEffort} from '../../src/platform/ki-anthropic.js';
import {ANBIETER, anbieter, konfigLesen, konfigSchreiben, modellVon, urlVon, kiErzeugen, fehlerMeldung} from '../../src/platform/ki-anbieter.js';

describe('KI-Antwort als JSON lesen', () => {
  it('reines JSON', () => expect(jsonAusText('{"a":1}')).toEqual({a: 1}));
  it('mit Markdown-Zaun', () => expect(jsonAusText('```json\n[{"frage":"x"}]\n```')).toEqual([{frage: 'x'}]));
  it('mit Text davor und danach', () => expect(jsonAusText('Hier ist es: {"stunden":[{"tag":1,"std":3}]} Fertig.')).toEqual({stunden: [{tag: 1, std: 3}]}));
  it('ohne JSON', () => expect(() => jsonAusText('keine Ahnung')).toThrow());
  it('kaputtes JSON meldet bad_json', () => { try { jsonAusText('{a: [1}'); } catch (e) { expect(e.code).toBe('bad_json'); } });
});

/* fetch-Ersatz: merkt sich die Anfrage und gibt eine feste Antwort zurück */
const fakeFetch = (status, antwort) => {
  const f = vi.fn(async () => ({ok: status < 400, status, text: async () => typeof antwort === 'string' ? antwort : JSON.stringify(antwort)}));
  return f;
};
const koerper = f => JSON.parse(f.mock.calls[0][1].body);

describe('Fehlercodes', () => {
  it('429 → rate_limited', () => expect(fehlerAusStatus(429, {error: {message: 'zu viel'}}).code).toBe('rate_limited'));
  it('401 → not_granted', () => expect(fehlerAusStatus(401, {}).code).toBe('not_granted'));
  it('Gemini: ungültiger Schlüssel kommt als 400', () => expect(fehlerAusStatus(400, {error: {message: 'API key not valid', status: 'INVALID_ARGUMENT', details: [{reason: 'API_KEY_INVALID'}]}}).code).toBe('not_granted'));
  it('anderer 400 bleibt api_error', () => expect(fehlerAusStatus(400, {error: {message: 'Invalid JSON payload'}}).code).toBe('api_error'));
  it('Fehlertext wird mitgegeben', () => expect(fehlerAusStatus(404, {error: {message: 'model not found'}}).message).toMatch(/404: model not found/));
  it('Abbruch → cancelled', () => expect(fehlerAusAusnahme({name: 'AbortError'}).code).toBe('cancelled'));
  it('Tauri-Abbruch → cancelled', () => expect(fehlerAusAusnahme(new Error('Request cancelled')).code).toBe('cancelled'));
  it('Netzfehler → network', () => expect(fehlerAusAusnahme(new TypeError('Failed to fetch')).code).toBe('network'));
  it('verständliche Meldung', () => expect(fehlerMeldung({code: 'not_granted'})).toMatch(/Schlüssel/));
});

describe('OpenAI-kompatibel (OpenAI, Mistral, eigener Server)', () => {
  it('Basisadresse', () => {
    expect(oai.basisUrl('http://localhost:11434')).toBe('http://localhost:11434/v1');
    expect(oai.basisUrl('localhost:1234/v1/')).toBe('http://localhost:1234/v1');
    expect(oai.basisUrl('https://api.openai.com/v1/chat/completions')).toBe('https://api.openai.com/v1');
    expect(oai.basisUrl('')).toBe('');
  });
  it('OpenAI: JSON-Modus, Systemtext, Bilder als Objekt', () => {
    const b = oai.anfrageKoerper({art: 'openai', modell: 'gpt-6-sol', prompt: 'P', bilder: [{type: 'image/png', data: 'QQ=='}]});
    expect(b.response_format).toEqual({type: 'json_object'});
    expect(b.max_completion_tokens).toBe(16000);
    expect(b.messages[0]).toEqual({role: 'system', content: SYSTEM});
    expect(b.messages[1].content[0]).toEqual({type: 'image_url', image_url: {url: 'data:image/png;base64,QQ=='}});
    expect(b.messages[1].content[1]).toEqual({type: 'text', text: 'P'});
  });
  it('Mistral: max_tokens, Bild als Text-URL', () => {
    const b = oai.anfrageKoerper({art: 'mistral', modell: 'm', prompt: 'P', bilder: [{type: 'image/jpeg', data: 'x'}]});
    expect(b.max_tokens).toBe(16000);
    expect(b.messages[1].content[0].image_url).toBe('data:image/jpeg;base64,x');
  });
  it('eigener Server: ohne response_format', () => {
    const b = oai.anfrageKoerper({art: 'eigener', modell: 'llama', prompt: 'P'});
    expect(b.response_format).toBeUndefined();
    expect(b.messages[1].content).toBe('P');
  });
  it('Antwort mit Teilen (Mistral mit Denkschritten)', () => expect(oai.antwortText({content: [{type: 'thinking', thinking: []}, {type: 'text', text: '{"a":1}'}]})).toBe('{"a":1}'));
  it('ganze Anfrage: Adresse, Schlüssel, JSON zurück', async () => {
    const f = fakeFetch(200, {choices: [{message: {content: '```json\n{"ok":true}\n```'}, finish_reason: 'stop'}]});
    const ki = oai.erzeugeKi({art: 'openai', url: 'https://api.openai.com/v1', schluessel: 'sk-1', modell: 'gpt-6-sol', fetch: f});
    expect(await ki.json('Hallo')).toEqual({ok: true});
    expect(f.mock.calls[0][0]).toBe('https://api.openai.com/v1/chat/completions');
    expect(f.mock.calls[0][1].headers.authorization).toBe('Bearer sk-1');
    expect(koerper(f).model).toBe('gpt-6-sol');
  });
  it('eigener Server ohne Schlüssel schickt keinen Authorization-Kopf', async () => {
    const f = fakeFetch(200, {choices: [{message: {content: '[1]'}}]});
    await oai.erzeugeKi({art: 'eigener', url: 'http://localhost:11434', modell: 'llama', fetch: f}).json('x');
    expect(f.mock.calls[0][0]).toBe('http://localhost:11434/v1/chat/completions');
    expect(f.mock.calls[0][1].headers.authorization).toBeUndefined();
  });
  it('Inhaltsfilter → refused', async () => {
    const f = fakeFetch(200, {choices: [{message: {content: ''}, finish_reason: 'content_filter'}]});
    await expect(oai.erzeugeKi({url: 'https://x/v1', schluessel: 'k', modell: 'm', fetch: f}).json('x')).rejects.toMatchObject({code: 'refused'});
  });
  it('401 → not_granted', async () => {
    const f = fakeFetch(401, {error: {message: 'Incorrect API key'}});
    await expect(oai.erzeugeKi({url: 'https://x/v1', schluessel: 'k', modell: 'm', fetch: f}).json('x')).rejects.toMatchObject({code: 'not_granted'});
  });
  it('Modelle filtern', () => {
    expect(oai.modelleFiltern('openai', [{id: 'gpt-6-sol'}, {id: 'text-embedding-3-small'}, {id: 'gpt-6-luna'}, {id: 'gpt-realtime'}, {id: 'dall-e-3'}])).toEqual(['gpt-6-luna', 'gpt-6-sol']);
    expect(oai.modelleFiltern('mistral', [{id: 'mistral-large-latest', capabilities: {completion_chat: true}}, {id: 'mistral-embed', capabilities: {completion_chat: false}}])).toEqual(['mistral-large-latest']);
    expect(oai.modelleFiltern('eigener', [{id: 'llama3.2:3b'}])).toEqual(['llama3.2:3b']);
  });
});

describe('Gemini', () => {
  it('Anfrage: Systemtext, JSON-Ausgabe, Bild vor Text', () => {
    const b = gem.anfrageKoerper({prompt: 'P', bilder: [{type: 'image/png', data: 'x'}]});
    expect(b.systemInstruction.parts[0].text).toBe(SYSTEM);
    expect(b.generationConfig.responseMimeType).toBe('application/json');
    expect(b.contents[0].parts).toEqual([{inline_data: {mime_type: 'image/png', data: 'x'}}, {text: 'P'}]);
  });
  it('Antwort ohne Gedanken-Teile', () => expect(gem.antwortText({candidates: [{content: {parts: [{text: 'denk', thought: true}, {text: '{"a":1}'}]}, finishReason: 'STOP'}]})).toBe('{"a":1}'));
  it('Sperre → refused', () => expect(() => gem.antwortText({promptFeedback: {blockReason: 'SAFETY'}})).toThrow(expect.objectContaining({code: 'refused'})));
  it('ganze Anfrage: Adresse und Schlüssel im Kopf', async () => {
    const f = fakeFetch(200, {candidates: [{content: {parts: [{text: '{"ok":true}'}]}, finishReason: 'STOP'}]});
    expect(await gem.erzeugeKi({schluessel: 'AIza1', modell: 'gemini-4-argon', fetch: f}).json('x')).toEqual({ok: true});
    expect(f.mock.calls[0][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-4-argon:generateContent');
    expect(f.mock.calls[0][1].headers['x-goog-api-key']).toBe('AIza1');
  });
  it('Modelle filtern', () => expect(gem.modelleFiltern([
    {name: 'models/gemini-4-argon', supportedGenerationMethods: ['generateContent', 'countTokens']},
    {name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent']},
    {name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent']},
  ])).toEqual(['gemini-4-argon', 'gemini-4-hydrogen']));
});

describe('Anthropic', () => {
  it('Ersatzmodell bei Ablehnung nur, wo es das gibt', () => {
    expect(mitFallback('claude-opus-5-5')).toBe(true);
    expect(mitFallback('claude-sonnet-5-5')).toBe(true);
    expect(mitFallback('claude-fable-5-2')).toBe(true);
    expect(mitFallback('claude-haiku-5-5')).toBe(false);
  });
  it('effort nur bei Modellen, die es kennen', () => {
    expect(mitEffort('claude-haiku-5-5')).toBe(true);
    expect(mitEffort('claude-opus-4-8')).toBe(true);
    expect(mitEffort('claude-haiku-4-5')).toBe(false);
  });
});

describe('Anbieter-Auswahl', () => {
  const speicher = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v))}; };
  it('ohne Einstellung: Anthropic mit Opus 5.5 (wie bisher)', () => {
    const k = konfigLesen(speicher());
    expect(k.anbieter).toBe('anthropic');
    expect(modellVon(k, 'anthropic')).toBe('claude-opus-5-5');
  });
  it('speichern und lesen', () => {
    const s = speicher();
    konfigSchreiben({anbieter: 'gemini', modell: {gemini: 'gemini-4-hydrogen'}, url: ''}, s);
    const k = konfigLesen(s);
    expect(k.anbieter).toBe('gemini');
    expect(modellVon(k, 'gemini')).toBe('gemini-4-hydrogen');
    expect(modellVon(k, 'openai')).toBe('gpt-6-sol');
    expect(urlVon(k)).toBe('http://localhost:11434/v1');
  });
  it('unbekannter Anbieter oder kaputte Einstellung → Anthropic', () => {
    const s = speicher(); s.setItem('sequenzplaner-ki', '{kaputt'); expect(konfigLesen(s).anbieter).toBe('anthropic');
    s.setItem('sequenzplaner-ki', '{"anbieter":"xyz"}'); expect(konfigLesen(s).anbieter).toBe('anthropic');
  });
  it('jeder Anbieter hat Name und (außer eigener Server) ein Standardmodell', () => {
    for (const a of ANBIETER) { expect(a.name).toBeTruthy(); if (!a.mitUrl) expect(a.modell).toBeTruthy(); }
    expect(anbieter('mistral').ohneBrowser).toBe(true);
  });
  it('ohne Schlüssel keine KI, eigener Server auch ohne', () => {
    expect(kiErzeugen({anbieter: 'openai', schluessel: ''})).toBeNull();
    expect(kiErzeugen({anbieter: 'eigener', url: 'http://localhost:11434', modell: ''})).toBeNull();
    expect(kiErzeugen({anbieter: 'eigener', url: 'http://localhost:11434', modell: 'llama'})).not.toBeNull();
    expect(kiErzeugen({anbieter: 'anthropic', schluessel: 'sk-ant-x'})).not.toBeNull();
  });
  it('Mistral nutzt die Mistral-Adresse', async () => {
    const f = fakeFetch(200, {choices: [{message: {content: '{}'}}]});
    await kiErzeugen({anbieter: 'mistral', schluessel: 'k', fetch: f}).json('x');
    expect(f.mock.calls[0][0]).toBe('https://api.mistral.ai/v1/chat/completions');
    expect(koerper(f).model).toBe('mistral-large-latest');
  });
});

import * as apple from '../../src/platform/ki-apple.js';
import {ANLEITUNG, anleitungHtml} from '../../src/platform/ki-anleitungen.js';

describe('Apple Intelligence (lokal)', () => {
  it('Text wird als JSON gelesen, Systemtext geht mit', async () => {
    const aufruf = vi.fn(async () => ({text: '```json\n{"stunden":[]}\n```'}));
    expect(await apple.erzeugeKi({aufruf}).json('P')).toEqual({stunden: []});
    expect(aufruf.mock.calls[0][0]).toMatchObject({system: SYSTEM, prompt: 'P'});
  });
  it('wiederholt bei ungültigem JSON und gibt das Schema weiter', async () => {
    const aufruf = vi.fn().mockResolvedValueOnce({text: 'Gern! Hier ist nichts'}).mockResolvedValueOnce({text: '{"stunden":[{"titel":"A"}]}'});
    expect(await apple.erzeugeKi({aufruf}).json('P', {schema: 'stunden'})).toEqual({stunden: [{titel: 'A'}]});
    expect(aufruf).toHaveBeenCalledTimes(2);
    expect(aufruf.mock.calls[0][0].schema).toBe('stunden');
    expect(aufruf.mock.calls[1][0].prompt).toMatch(/WICHTIG/);
  });
  it('gibt nach drei Fehlversuchen eine verständliche Meldung', async () => {
    const aufruf = vi.fn().mockResolvedValue({text: 'kein json'});
    await expect(apple.erzeugeKi({aufruf}).json('P')).rejects.toMatchObject({code: 'bad_json', message: expect.stringMatching(/dreimal/)});
    expect(aufruf).toHaveBeenCalledTimes(3);
  });
  it('kleines Modell: keine Bilder, große Themen in Teilen', async () => expect(await apple.erzeugeKi({aufruf: async () => ({})}).limits()).toEqual({images: false, klein: true, maxEinheiten: apple.MAX_EINHEITEN}));
  it('nicht bereit → not_granted mit Erklärung', () => expect(() => apple.antwortLesen({status: 'aus'})).toThrow(expect.objectContaining({code: 'not_granted', message: expect.stringMatching(/Systemeinstellungen/)})));
  it('zu lang, abgelehnt, beschäftigt', () => {
    expect(() => apple.antwortLesen({fehler: 'zu_lang'})).toThrow(expect.objectContaining({code: 'api_error', message: expect.stringMatching(/zu umfangreich/)}));
    expect(() => apple.antwortLesen({fehler: 'abgelehnt'})).toThrow(expect.objectContaining({code: 'refused'}));
    expect(() => apple.antwortLesen({fehler: 'beschaeftigt'})).toThrow(expect.objectContaining({code: 'rate_limited'}));
  });
  it('Abbrechen wartet nicht auf das Modell', async () => {
    const ctl = new AbortController();
    const p = apple.erzeugeKi({aufruf: () => new Promise(() => {})}).json('P', {signal: ctl.signal});
    ctl.abort();
    await expect(p).rejects.toMatchObject({code: 'cancelled'});
  });
  it('Status: Fehler beim Aufruf heißt Hilfsprogramm fehlt', async () => {
    expect(await apple.status(async () => ({status: 'bereit'}))).toBe('bereit');
    expect(await apple.status(async () => { throw new Error('unbekannter Befehl'); })).toBe('fehlt');
  });
  it('jeder Status hat einen Text', () => { for (const s of ['bereit', 'aus', 'laedt', 'geraet', 'system', 'fehlt', 'xyz']) expect(apple.statusText(s)).toBeTruthy(); });
  it('Anbieter-Auswahl: Apple nur mit Aufruf', () => {
    expect(kiErzeugen({anbieter: 'apple'})).toBeNull();
    expect(kiErzeugen({anbieter: 'apple', apple: async () => ({})})).not.toBeNull();
    expect(anbieter('apple').nurMac).toBe(true);
  });
});

describe('Einrichtungsanleitungen', () => {
  it('für jeden Anbieter eine Anleitung mit mehreren Schritten', () => {
    for (const a of ANBIETER) {
      expect(ANLEITUNG[a.id], a.id).toBeTruthy();
      expect(ANLEITUNG[a.id].schritte.length, a.id).toBeGreaterThanOrEqual(3);
      expect(anleitungHtml(a.id)).toMatch(/<ol class="anl">/);
    }
  });
  it('Verweis auf die Einstellungen als Sprungweg', () => expect(anleitungHtml('anthropic')).toMatch(/<i>Einstellungen › App und KI<\/i>/));
  it('Web-App: Ollama-Hinweis mit der eigenen Adresse', () => {
    expect(anleitungHtml('eigener', {web: true, origin: 'https://beispiel.de'})).toMatch(/OLLAMA_ORIGINS "https:\/\/beispiel.de"/);
    expect(anleitungHtml('eigener')).not.toMatch(/OLLAMA_ORIGINS/);
  });
});

describe('jsonAusText: Reparatur kleiner Modelle', () => {
  it('Komma am Ende, Text drumherum, abgeschnittene Antwort', async () => {
    const {jsonAusText} = await import('../../src/platform/ki-gemeinsam.js');
    expect(jsonAusText('Hier: {"a":[1,2,],}')).toEqual({a: [1, 2]});
    expect(jsonAusText('{"stunden":[{"titel":"A","lernziele":["x"]},{"titel":"B"')).toEqual({stunden: [{titel: 'A', lernziele: ['x']}, {titel: 'B'}]});
    expect(() => jsonAusText('kein json')).toThrow();
  });
});
