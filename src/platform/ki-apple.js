/* KI über Apples lokales Sprachmodell (Foundation Models, Apple Intelligence) – nur in der Mac-App.
   Die Desktop-Hülle ruft dafür das Hilfsprogramm sequenzplaner-apple-ki auf (Befehl apple_ki).
   Das Modell ist klein (Kontext etwa 4096 Tokens für Anfrage und Antwort zusammen) und kann keine Bilder lesen,
   deshalb meldet limits() klein: true und maxEinheiten: die App teilt große Themen dann in kleinere Anfragen. */
import {SYSTEM, jsonAusText} from './ki-gemeinsam.js';

export const MAX_EINHEITEN = 5;

/* Status des Hilfsprogramms → kurzer Text für die Einstellungen */
export const STATUS_TEXT = {
  bereit: 'Apple Intelligence ist bereit.',
  aus: 'Apple Intelligence ist ausgeschaltet. Einschalten unter Systemeinstellungen › Apple Intelligence & Siri.',
  laedt: 'Das Apple-Modell wird noch geladen. Den Mac am Strom lassen und es später erneut versuchen.',
  geraet: 'Dieser Mac unterstützt Apple Intelligence nicht (nötig ist ein Mac mit Apple-Chip, M1 oder neuer).',
  system: 'Dafür braucht es macOS 26 (Tahoe) oder neuer auf einem Mac mit Apple-Chip.',
  fehlt: 'Das Apple-Hilfsprogramm fehlt in dieser App-Version. Bitte die App aktualisieren.',
  unbekannt: 'Apple Intelligence ist gerade nicht verfügbar.',
};
export const statusText = s => STATUS_TEXT[s] || STATUS_TEXT.unbekannt;

/* Antwort des Hilfsprogramms → Text oder Fehler im Format der App */
export function antwortLesen(res) {
  if (res?.text !== undefined) return String(res.text);
  if (res?.status) throw {code: 'not_granted', message: statusText(res.status)};
  const f = res?.fehler;
  if (f === 'zu_lang') throw {code: 'api_error', message: 'Für das kleine Apple-Modell ist die Anfrage zu umfangreich. Für große Themen besser einen anderen Anbieter wählen.'};
  if (f === 'abgelehnt') throw {code: 'refused', message: 'Das Apple-Modell hat die Anfrage abgelehnt.'};
  if (f === 'beschaeftigt') throw {code: 'rate_limited', message: 'Das Apple-Modell ist gerade beschäftigt.'};
  if (f === 'sprache') throw {code: 'api_error', message: 'Das Apple-Modell unterstützt die Sprache nicht. Systemsprache prüfen.'};
  throw {code: 'api_error', message: f ? String(f) : 'Keine Antwort vom Apple-Modell'};
}

/* aufruf(eingabe) → Promise mit der JSON-Antwort des Hilfsprogramms (Desktop: invoke('apple_ki', {eingabe})) */
export async function status(aufruf) {
  try { return (await aufruf({modus: 'status'}))?.status || 'unbekannt'; } catch { return 'fehlt'; }
}

export function erzeugeKi({aufruf}) {
  return {
    async limits() { return {images: false, klein: true, maxEinheiten: MAX_EINHEITEN}; },
    async json(prompt, {signal, modelTier = 'default', schema} = {}) {
      if (signal?.aborted) throw {code: 'cancelled'};
      /* abbrechen: das Hilfsprogramm rechnet zu Ende, die App wartet aber nicht mehr */
      const abbruch = new Promise((_, rej) => signal?.addEventListener('abort', () => rej({code: 'cancelled'}), {once: true}));
      /* Das kleine Modell hält das JSON-Format nicht immer ein: bis zu zweimal mit Erinnerung wiederholen */
      for (let versuch = 0; ; versuch++) {
        const anfrage = aufruf({system: SYSTEM, prompt: versuch ? prompt + '\n\nWICHTIG: Antworte ausschließlich mit dem JSON-Objekt. Das erste Zeichen ist { und das letzte }. Kein Text davor oder danach, kein Markdown.' : prompt, temperatur: versuch ? 0.1 : modelTier === 'quick' ? 0.2 : 0.4, ...(schema ? {schema} : {})});
        let res;
        try { res = await Promise.race([anfrage, abbruch]); }
        catch (e) { if (e?.code) throw e; throw {code: 'api_error', message: String(e?.message || e)}; }
        try { return jsonAusText(antwortLesen(res)); }
        catch (e) { if (e?.code !== 'bad_json' || versuch >= 2) throw e?.code === 'bad_json' ? {...e, message: 'Das Apple-Modell hat dreimal kein gültiges JSON geliefert. Es ist für lange Anfragen recht klein: bei Bedarf einzelne Themen neu versuchen oder einen anderen Anbieter wählen.'} : e; }
      }
    },
  };
}
