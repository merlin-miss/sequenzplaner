/* KI-Anbieter zur Auswahl: Anthropic (Standard), OpenAI, Google Gemini, Mistral und ein eigener
   OpenAI-kompatibler Server (Ollama, LM Studio …). Pro Anbieter ein eigener Schlüssel und ein Modell.
   Die Auswahl (Anbieter, Modelle, Server-Adresse) gilt pro Gerät und liegt im localStorage,
   die Schlüssel legt die Plattform ab (Desktop: Schlüsselbund, Web-App: nur in diesem Browser).
   kiBereich() liefert den gemeinsamen Teil „KI-Funktionen“ im Einstellungen-Menü für tauri.js und browser.js. */
import * as anthropic from './ki-anthropic.js';
import * as openai from './ki-openai.js';
import * as gemini from './ki-gemini.js';
import * as appleKi from './ki-apple.js';
import {anleitungHtml} from './ki-anleitungen.js';

export const ANBIETER = [
  {id: 'anthropic', name: 'Anthropic (Claude)', modell: anthropic.STANDARD_MODELL, platzhalter: 'sk-ant-…', konsole: 'console.anthropic.com › API Keys',
    modelle: [['claude-opus-5-5', 'Claude Opus 5.5 (empfohlen)'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5, schneller und günstiger'], ['claude-haiku-5-5', 'Claude Haiku 5.5, am günstigsten'], ['claude-fable-5-2', 'Claude Fable 5.2, am stärksten, deutlich teurer']]},
  {id: 'openai', name: 'OpenAI (GPT)', modell: 'gpt-6-sol', platzhalter: 'sk-…', konsole: 'platform.openai.com › API keys',
    modelle: [['gpt-6-sol', 'GPT-6 Sol (empfohlen)'], ['gpt-6-luna', 'GPT-6 Luna, schnell und sehr günstig']]},
  {id: 'gemini', name: 'Google Gemini', modell: 'gemini-4-argon', platzhalter: 'AIza…', konsole: 'aistudio.google.com › Get API key',
    modelle: [['gemini-4-argon', 'Gemini 4 Argon (empfohlen)'], ['gemini-4-carbon', 'Gemini 4 Carbon'], ['gemini-4-hydrogen', 'Gemini 4 Hydrogen, schnell, mit kostenlosem Kontingent']]},
  {id: 'mistral', name: 'Mistral (Europa)', modell: 'mistral-large-latest', platzhalter: 'Mistral-API-Schlüssel', konsole: 'console.mistral.ai › API Keys', ohneBrowser: true,
    modelle: [['mistral-large-latest', 'Mistral Large (empfohlen)'], ['mistral-medium-latest', 'Mistral Medium, günstiger'], ['mistral-small-latest', 'Mistral Small, am günstigsten']]},
  {id: 'eigener', name: 'Eigener Server (Ollama, LM Studio)', modell: '', platzhalter: 'nur falls dein Server einen verlangt', schluesselOptional: true, mitUrl: true, url: 'http://localhost:11434/v1',
    modelle: []},
  {id: 'apple', name: 'Apple Intelligence (lokal auf dem Mac)', modell: 'apple-lokal', ohneSchluessel: true, schluesselOptional: true, nurMac: true,
    modelle: []},
];
export const anbieter = id => ANBIETER.find(a => a.id === id) || ANBIETER[0];

const KONFIG = 'sequenzplaner-ki';

/* Auswahl lesen/schreiben: {anbieter, modell: {anbieterId: modell}, url} */
export function konfigLesen(speicher = globalThis.localStorage) {
  let k;
  try { k = JSON.parse(speicher?.getItem(KONFIG) || '{}') || {}; } catch { k = {}; }
  return {anbieter: anbieter(k.anbieter).id, modell: k.modell && typeof k.modell === 'object' ? k.modell : {}, url: typeof k.url === 'string' ? k.url : ''};
}
export function konfigSchreiben(k, speicher = globalThis.localStorage) {
  speicher?.setItem(KONFIG, JSON.stringify({anbieter: k.anbieter, modell: k.modell || {}, url: k.url || ''}));
}
export const modellVon = (k, id) => (k.modell?.[id] || '').trim() || anbieter(id).modell;
export const urlVon = k => (k.url || '').trim() || anbieter('eigener').url;

/* KI-Objekt für einen Anbieter oder null, wenn etwas Nötiges fehlt.
   fetch: eigene fetch-Funktion (Desktop: Tauri-HTTP ohne Browser-Sperren), sonst die des Browsers. */
export function kiErzeugen({anbieter: id, modell, url, schluessel, fetch, apple}) {
  const a = anbieter(id), m = (modell || '').trim() || a.modell;
  if (a.id === 'apple') return apple ? appleKi.erzeugeKi({aufruf: apple}) : null;
  if (!m || (!schluessel && !a.schluesselOptional)) return null;
  if (a.id === 'anthropic') return anthropic.erzeugeKi({schluessel, modell: m});
  if (a.id === 'gemini') return gemini.erzeugeKi({schluessel, modell: m, fetch});
  const basis = a.id === 'openai' ? 'https://api.openai.com/v1' : a.id === 'mistral' ? 'https://api.mistral.ai/v1' : url;
  if (!openai.basisUrl(basis)) return null;
  return openai.erzeugeKi({art: a.id, url: basis, schluessel, modell: m, fetch});
}

/* verfügbare Modelle beim Anbieter abfragen */
export function modelleAbrufen({anbieter: id, url, schluessel, fetch}) {
  const a = anbieter(id);
  if (a.id === 'apple') return Promise.resolve([]);
  if (a.id === 'anthropic') return anthropic.modelle({schluessel});
  if (a.id === 'gemini') return gemini.modelle({schluessel, fetch});
  const basis = a.id === 'openai' ? 'https://api.openai.com/v1' : a.id === 'mistral' ? 'https://api.mistral.ai/v1' : url;
  return openai.modelle({art: a.id, url: basis, schluessel, fetch});
}

/* Fehler verständlich machen */
export function fehlerMeldung(e) {
  const m = e?.message ? ` (${e.message})` : '';
  if (e?.code === 'not_granted') return 'Der Schlüssel wurde abgelehnt' + m + '.';
  if (e?.code === 'rate_limited') return 'Nutzungslimit oder Guthaben erschöpft' + m + '.';
  if (e?.code === 'refused') return 'Die KI hat die Anfrage abgelehnt.';
  if (e?.code === 'bad_json') return 'Verbindung klappt, aber die Antwort war kein JSON. Ein anderes Modell wählen.';
  if (e?.code === 'network') return 'Keine Verbindung' + m + '.';
  return 'Fehler' + (e?.message ? ': ' + e.message : '') + '.';
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* Gemeinsamer Bereich „KI-Funktionen“.
   speicher: {lesen(id) → Schlüssel|null, setzen(id, wert), loeschen(id)} der Plattform
   ort: Satzteil, wo der Schlüssel liegt; web: true in der Web-App (Hinweise zu Browser-Sperren)
   fetch: optionale fetch-Funktion für alle Anbieter außer Anthropic (das SDK nutzt die des Browsers)
   apple: optional (nur Mac-App) – aufruf(eingabe) für Apples lokales Modell; ohne apple ist der Anbieter nicht wählbar */
export function kiBereich({speicher, ort, web = false, fetch, apple, lokal = globalThis.localStorage}) {
  const liste_ = ANBIETER.filter(a => !a.nurMac || apple);
  let konfig = konfigLesen(lokal), wahl = konfig.anbieter, status = '', appleStatus = null;
  /* Apple gewählt, aber hier nicht verfügbar (z. B. Sicherung auf anderem Gerät) → Standard */
  if (!liste_.some(a => a.id === wahl)) wahl = 'anthropic';
  const appleStatusHolen = async () => { if (apple && appleStatus === null) appleStatus = await appleKi.status(apple); };
  const hat = {}, liste = {}, entwurf = {};

  const feld = id => document.getElementById(id);
  /* Eingaben vor dem Neuzeichnen merken */
  const merken = () => {
    const e = entwurf[wahl] || (entwurf[wahl] = {});
    if (feld('plModell')) e.modell = feld('plModell').value.trim();
    if (feld('plUrl')) e.url = feld('plUrl').value.trim();
    if (feld('plKey')?.value.trim()) e.schluessel = feld('plKey').value.trim();
  };
  const modellEntwurf = () => entwurf[wahl]?.modell ?? (konfig.modell[wahl] || anbieter(wahl).modell);
  const urlEntwurf = () => entwurf[wahl]?.url ?? urlVon(konfig);
  const schluesselHolen = async () => entwurf[wahl]?.schluessel || (await speicher.lesen(wahl).catch(() => null)) || '';

  async function init() {
    konfig = konfigLesen(lokal); wahl = konfig.anbieter;
    if (!liste_.some(a => a.id === wahl)) { konfig = {...konfig, anbieter: 'anthropic'}; wahl = 'anthropic'; }
    if (wahl === 'apple') { await appleStatusHolen(); return appleStatus === 'bereit' ? kiErzeugen({anbieter: 'apple', apple}) : null; }
    const schluessel = await speicher.lesen(wahl).catch(() => null);
    hat[wahl] = !!schluessel;
    return kiErzeugen({anbieter: wahl, modell: modellVon(konfig, wahl), url: urlVon(konfig), schluessel, fetch: wahl === 'anthropic' ? undefined : fetch});
  }

  function html() {
    const a = anbieter(wahl), aktiv = anbieter(konfig.anbieter), aktivHat = aktiv.id === 'apple' ? appleStatus === 'bereit' : hat[aktiv.id] || aktiv.schluesselOptional;
    const kopf = aktivHat
      ? `KI-Funktionen sind aktiv mit <b>${esc(aktiv.name)}</b>${aktiv.ohneSchluessel ? '' : ` · <code>${esc(modellVon(konfig, aktiv.id))}</code>`}.${aktiv.schluesselOptional ? '' : ` Der Schlüssel liegt ${esc(ort)}.`}`
      : aktiv.id === 'apple' && appleStatus ? `Apple Intelligence ist gewählt, aber nicht bereit: ${esc(appleKi.statusText(appleStatus))}`
      : 'Für Stundentitel, Lernziele und das Stundenplan-Foto braucht die App einen KI-Dienst. Wähle einen Anbieter und trage deinen eigenen API-Schlüssel ein. Abgerechnet wird nach Verbrauch über dein Konto beim Anbieter.';
    const vorschlaege = [...new Map([...a.modelle, ...(liste[wahl] || []).map(id => [id, ''])]).entries()];
    const hinweise = [];
    if (a.mitUrl) hinweise.push('Ollama: Programm starten, Modell laden (z. B. <code>ollama pull …</code>), Adresse <code>http://localhost:11434/v1</code>. LM Studio: Server starten, Adresse <code>http://localhost:1234/v1</code>. Kostenlos, die Daten bleiben auf deinem Rechner. Kleine Modelle liefern oft schwächere Ergebnisse.');
    if (web && a.ohneBrowser) hinweise.push('Achtung: Mistral lässt Anfragen direkt aus dem Browser vermutlich nicht zu. In der Web-App klappt es daher wohl nicht, in der Desktop-App schon. „Verbindung testen“ zeigt es.');
    if (web && a.mitUrl) hinweise.push(`In der Web-App muss dein Server Anfragen von <code>${esc(location.origin)}</code> erlauben, bei Ollama mit der Umgebungsvariable <code>OLLAMA_ORIGINS=${esc(location.origin)}</code>. Auf dem Handy erreicht die App einen Server auf dem Rechner nur über dessen Adresse im WLAN.`);
    if (!a.mitUrl && !a.ohneSchluessel) hinweise.push(`Schlüssel anlegen unter ${esc(a.konsole)}.`);
    if (a.id === 'apple') hinweise.unshift(`<b>Status:</b> ${appleStatus ? esc(appleKi.statusText(appleStatus)) : 'wird geprüft …'}`, 'Das Apple-Modell ist klein und hat nur einen kurzen Kontext. Es eignet sich für kurze Aufgaben. Für Stundenthemen zu Themen mit vielen Lehrplaninhalten liefern ein größeres lokales Modell (Anbieter „Eigener Server“ mit Ollama) oder ein Cloud-Anbieter zuverlässigere Ergebnisse (Hilfe › KI-Unterstützung).');
    const darfLoeschen = hat[wahl] === true;
    return `<h3 style="margin-top:18px">KI-Funktionen</h3>
    <p class="hint" style="margin-top:-4px">${kopf}</p>
    <div class="row first" style="gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 8px">
      <label style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">Anbieter <select id="plAnbieter" data-plchg="pl:kiAnbieter" aria-label="KI-Anbieter" style="width:auto;min-width:340px">${liste_.map(x => `<option value="${x.id}" ${x.id === wahl ? 'selected' : ''}>${esc(x.name)}${x.id === konfig.anbieter ? ' · aktiv' : ''}</option>`).join('')}</select></label>
    </div>
    ${a.mitUrl ? `<div class="row first" style="gap:8px;flex-wrap:wrap;margin:0 0 8px"><input type="url" id="plUrl" value="${esc(urlEntwurf())}" placeholder="${esc(a.url)}" aria-label="Adresse des Servers" style="flex:1;min-width:220px"></div>` : ''}
    ${a.ohneSchluessel ? '' : `<div class="row first" style="gap:8px;flex-wrap:wrap;margin:0 0 8px">
      <input type="text" id="plModell" list="plModelle" value="${esc(modellEntwurf())}" placeholder="${a.mitUrl ? 'Modellname, z. B. von „Modelle abrufen“' : esc(a.modell)}" aria-label="Modell" style="flex:1;min-width:220px">
      <datalist id="plModelle">${vorschlaege.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('')}</datalist>
      <button class="btn" data-act="pl:kiModelle">Modelle abrufen</button>
    </div>`}
    <div class="row first" style="gap:8px;flex-wrap:wrap">
      ${a.ohneSchluessel ? '' : `<input type="password" id="plKey" autocomplete="off" placeholder="${hat[wahl] ? 'Schlüssel hinterlegt. Neuen eingeben, um ihn zu ersetzen' : esc(a.platzhalter)}" aria-label="API-Schlüssel für ${esc(a.name)}" style="flex:1;min-width:220px">`}
      <button class="btn pri" data-act="pl:keySet">${wahl === konfig.anbieter ? 'Speichern' : 'Speichern und verwenden'}</button>
      <button class="btn" data-act="pl:kiTest">Verbindung testen</button>
      ${darfLoeschen ? '<button class="btn" data-act="pl:keyDel">Schlüssel entfernen</button>' : ''}
    </div>
    <p class="hint" id="plKiStatus" role="status" style="margin:6px 0 0">${esc(status)}</p>
    ${hinweise.map(h => `<p class="hint" style="margin:6px 0 0">${h}</p>`).join('')}
    <details class="anl-box" style="margin-top:10px"${!aktivHat && wahl === konfig.anbieter ? ' open' : ''}><summary>Anleitung: ${esc(a.name)} einrichten</summary>${anleitungHtml(a.id, {web, origin: globalThis.location?.origin || ''})}</details>`;
  }

  async function aktion(act, {toast, neu}) {
    const zeichne = () => neu?.();
    if (act === 'pl:kiAnbieter') {
      merken();
      wahl = anbieter(feld('plAnbieter')?.value).id; status = '';
      if (wahl === 'apple') { appleStatus = null; zeichne(); await appleStatusHolen(); }
      else if (hat[wahl] === undefined && !anbieter(wahl).schluesselOptional) hat[wahl] = !!(await speicher.lesen(wahl).catch(() => null));
      zeichne(); return;
    }
    if (act === 'pl:kiModelle') {
      merken(); status = 'Frage Modelle ab …'; zeichne();
      try {
        const l = await modelleAbrufen({anbieter: wahl, url: urlEntwurf(), schluessel: await schluesselHolen(), fetch: wahl === 'anthropic' ? undefined : fetch});
        liste[wahl] = l; status = l.length ? `${l.length} Modelle gefunden. Zur Auswahl ins Modellfeld tippen.` : 'Keine passenden Modelle gefunden.';
      } catch (e) { status = 'Modelle abrufen nicht möglich: ' + fehlerMeldung(e); }
      zeichne(); return;
    }
    if (act === 'pl:kiTest') {
      merken(); status = 'Teste …'; zeichne();
      if (wahl === 'apple') { appleStatus = null; await appleStatusHolen(); if (appleStatus !== 'bereit') { status = appleKi.statusText(appleStatus); zeichne(); return; } }
      const ki = kiErzeugen({anbieter: wahl, modell: modellEntwurf(), url: urlEntwurf(), schluessel: wahl === 'apple' ? '' : await schluesselHolen(), fetch: wahl === 'anthropic' ? undefined : fetch, apple});
      if (!ki) { status = anbieter(wahl).mitUrl ? 'Bitte Adresse und Modell eintragen.' : 'Bitte zuerst einen Schlüssel eingeben.'; zeichne(); return; }
      try {
        const r = await ki.json('Antworte nur mit diesem JSON: {"ok": true}', {modelTier: 'quick'});
        status = r && typeof r === 'object' ? `Verbindung klappt (${wahl === 'apple' ? 'Apple-Modell auf diesem Mac' : modellEntwurf() || anbieter(wahl).modell}).` : 'Antwort erhalten, aber unerwartet.';
      } catch (e) { status = 'Test fehlgeschlagen: ' + fehlerMeldung(e); }
      zeichne(); return;
    }
    if (act === 'pl:keySet') {
      merken();
      const a = anbieter(wahl), neuerSchluessel = entwurf[wahl]?.schluessel || '';
      if (!neuerSchluessel && !hat[wahl] && !a.schluesselOptional) { toast('Bitte zuerst einen Schlüssel eingeben.'); return; }
      if (a.mitUrl && (!openai.basisUrl(urlEntwurf()) || !modellEntwurf())) { toast('Bitte Adresse und Modell des Servers eintragen.'); return; }
      try { if (neuerSchluessel) await speicher.setzen(wahl, neuerSchluessel); }
      catch (e) { toast('Schlüssel speichern nicht möglich: ' + (e?.message || e)); return; }
      if (a.id === 'apple') { appleStatus = null; await appleStatusHolen(); if (appleStatus !== 'bereit') { toast(appleKi.statusText(appleStatus)); return; } }
      const modell = {...konfig.modell, [wahl]: a.ohneSchluessel ? a.modell : modellEntwurf()};
      if (modell[wahl] === a.modell) delete modell[wahl];
      konfigSchreiben({anbieter: wahl, modell, url: a.mitUrl ? urlEntwurf() : konfig.url}, lokal);
      location.reload(); return;
    }
    if (act === 'pl:keyDel') {
      try { await speicher.loeschen(wahl); } catch (e) { toast('Schlüssel entfernen nicht möglich: ' + (e?.message || e)); return; }
      if (wahl === konfig.anbieter) { location.reload(); return; }
      hat[wahl] = false; if (entwurf[wahl]) delete entwurf[wahl].schluessel; status = 'Schlüssel entfernt.'; zeichne();
    }
  }

  return {init, html, aktion, behandelt: act => /^pl:(ki|key)/.test(act)};
}
