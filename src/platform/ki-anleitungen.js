/* Schritt-für-Schritt-Anleitungen zum Einrichten der KI-Anbieter.
   Reine Daten ohne Abhängigkeiten: genutzt im Einstellungen-Menü (je Anbieter aufklappbar) und in der Hilfe (alle).
   Pfade in <i>…</i> wie „Einstellungen › App und KI“ macht die Hilfe zu Sprunglinks. */

const IN_APP = name => `Im Sequenzplaner <i>Einstellungen › App und KI</i> öffnen, als Anbieter „${name}“ wählen, den Schlüssel einfügen und auf <b>Verbindung testen</b> tippen. Klappt es, auf <b>Speichern und verwenden</b> tippen.`;

export const ANLEITUNG = {
  anthropic: {
    kurz: 'Claude von Anthropic, der Standard. Sehr gute Ergebnisse auf Deutsch, Abrechnung nach Verbrauch.',
    schritte: [
      '<b>console.anthropic.com</b> öffnen und ein Konto anlegen (E-Mail bestätigen). Das ist ein eigenes Konto für Entwickler, ein Claude-Abo gilt hier nicht.',
      'Unter <b>Settings › Billing</b> eine Zahlungsmethode hinterlegen und ein kleines Guthaben aufladen (ab 5 US-Dollar).',
      'Links <b>API Keys</b> wählen, <b>Create Key</b> antippen, als Namen „Sequenzplaner“ eintragen und den Schlüssel kopieren. Er beginnt mit <code>sk-ant-</code> und wird nur einmal angezeigt.',
      IN_APP('Anthropic (Claude)'),
      'Empfehlung: unter <b>Settings › Limits</b> ein monatliches Ausgabenlimit festlegen, etwa 10 US-Dollar.',
    ],
    tipp: 'Als Modell ist Claude Opus 5.5 voreingestellt. Sonnet 5.5 ist schneller und günstiger, Haiku 5.5 am günstigsten.',
  },
  openai: {
    kurz: 'GPT von OpenAI. Abrechnung nach Verbrauch über ein API-Konto.',
    schritte: [
      '<b>platform.openai.com</b> öffnen und sich anmelden. Ein ChatGPT-Abo (Plus, Pro) gilt für die API nicht, sie wird getrennt abgerechnet.',
      'Unter <b>Settings › Billing</b> eine Zahlungsmethode hinterlegen und Guthaben aufladen (ab 5 US-Dollar).',
      'Unter <b>API keys</b> auf <b>Create new secret key</b> tippen, als Namen „Sequenzplaner“ eintragen und den Schlüssel kopieren. Er beginnt mit <code>sk-</code> und wird nur einmal angezeigt.',
      IN_APP('OpenAI (GPT)'),
      'Empfehlung: unter <b>Settings › Limits</b> ein monatliches Budget festlegen.',
    ],
    tipp: 'Voreingestellt ist GPT-6 Sol. GPT-6 Luna ist deutlich günstiger und reicht für Stundentitel oft aus.',
  },
  gemini: {
    kurz: 'Gemini von Google. Mit Gemini 4 Hydrogen gibt es ein kostenloses Kontingent.',
    schritte: [
      '<b>aistudio.google.com</b> mit einem Google-Konto öffnen und die Nutzungsbedingungen bestätigen.',
      'Auf <b>Get API key</b> und dann <b>Create API key</b> tippen. Falls gefragt, ein Google-Cloud-Projekt wählen oder neu anlegen. Den Schlüssel kopieren, er beginnt mit <code>AIza</code>.',
      'Kostenlos: als Modell <code>gemini-4-hydrogen</code> wählen. Für Gemini 4 Argon oder Carbon in AI Studio unter <b>Billing</b> die Abrechnung einrichten.',
      IN_APP('Google Gemini'),
    ],
    tipp: 'Im kostenlosen Kontingent darf Google die Anfragen zur Verbesserung seiner Dienste verwenden. Namen von Schülerinnen und Schülern schickt die App ohnehin nie mit.',
  },
  mistral: {
    kurz: 'Mistral aus Frankreich, Verarbeitung in der EU.',
    schritte: [
      '<b>console.mistral.ai</b> öffnen und ein Konto anlegen.',
      'Unter <b>Billing</b> einen Plan wählen: „Experiment“ ist kostenlos mit Begrenzungen (Telefonnummer nötig), „Scale“ wird nach Verbrauch abgerechnet.',
      'Unter <b>API Keys</b> auf <b>Create new key</b> tippen und den Schlüssel kopieren.',
      IN_APP('Mistral (Europa)'),
    ],
    tipp: 'Mistral funktioniert nur in der Mac-App. In der Web-App sperrt Mistral Anfragen direkt aus dem Browser.',
  },
  eigener: {
    kurz: 'Ein Sprachmodell, das auf deinem eigenen Rechner läuft, etwa mit Ollama oder LM Studio. Kostenlos, ohne Konto, die Daten bleiben bei dir.',
    schritte: [
      '<b>Ollama</b> von <b>ollama.com/download</b> laden, installieren und starten. Oben in der Menüleiste erscheint ein Lama-Symbol.',
      'Ein Modell laden: im Programm <i>Terminal</i> zum Beispiel <code>ollama pull gemma3:12b</code> eingeben (braucht etwa 16 GB Arbeitsspeicher, auf Macs mit 8 GB besser <code>gemma3:4b</code>). Der Download dauert einige Minuten.',
      'Im Sequenzplaner <i>Einstellungen › App und KI</i> öffnen, als Anbieter „Eigener Server“ wählen. Die Adresse <code>http://localhost:11434/v1</code> steht schon drin. Auf <b>Modelle abrufen</b> tippen und das geladene Modell ins Modellfeld übernehmen. Das Schlüsselfeld bleibt leer.',
      'Auf <b>Verbindung testen</b> und dann <b>Speichern und verwenden</b> tippen. Ollama muss laufen, solange du die KI nutzt.',
      'Alternativ <b>LM Studio</b> (lmstudio.ai): Modell herunterladen, im Bereich „Developer“ den Server starten und als Adresse <code>http://localhost:1234/v1</code> eintragen.',
    ],
    web: origin => `Für die Web-App muss Ollama Anfragen von <code>${origin}</code> erlauben: im Terminal <code>launchctl setenv OLLAMA_ORIGINS "${origin}"</code> eingeben und Ollama neu starten. Auf dem Handy statt <code>localhost</code> die Adresse des Macs im WLAN eintragen (Systemeinstellungen › WLAN › Details).`,
    tipp: 'Lokale Modelle sind kleiner als die der großen Anbieter. Die Ergebnisse sind oft schlichter, und große Themen dauern länger.',
  },
  apple: {
    kurz: 'Apples Modell direkt auf dem Mac (Apple Intelligence). Kostenlos, ohne Konto und ohne Internet, nur in der Mac-App.',
    schritte: [
      'Voraussetzung: ein Mac mit Apple-Chip (M1 oder neuer) und macOS 26 (Tahoe) oder neuer.',
      '<b>Systemeinstellungen › Apple Intelligence & Siri</b> öffnen und Apple Intelligence einschalten. Falls gefragt, als Sprache Deutsch wählen.',
      'Warten, bis das Modell geladen ist (einige Gigabyte, den Mac dabei am Strom und im WLAN lassen). Der Fortschritt steht in denselben Einstellungen.',
      'Im Sequenzplaner <i>Einstellungen › App und KI</i> öffnen und als Anbieter „Apple Intelligence“ wählen. Die Zeile darunter zeigt, ob das Modell bereit ist. Einen Schlüssel braucht es nicht.',
      'Auf <b>Verbindung testen</b> und dann <b>Speichern und verwenden</b> tippen.',
    ],
    tipp: 'Das Apple-Modell ist klein: Die Formulierungen sind schlichter, große Themen plant die App in mehreren kleinen Schritten, und Stundenpläne von Fotos kann es nicht lesen. Für die besten Ergebnisse einen der großen Anbieter wählen.',
  },
};

/* Anleitung eines Anbieters als HTML; web: Web-App (Zusatzhinweise), origin: Adresse der Web-App */
export function anleitungHtml(id, {web = false, origin = ''} = {}) {
  const a = ANLEITUNG[id];
  if (!a) return '';
  const zusatz = web && a.web ? `<p class="hint" style="margin:6px 0 0">${a.web(origin)}</p>` : '';
  return `<p style="margin:0 0 6px">${a.kurz}</p><ol class="anl">${a.schritte.map(s => `<li>${s}</li>`).join('')}</ol>${zusatz}${a.tipp ? `<p class="hint" style="margin:6px 0 0">${a.tipp}</p>` : ''}`;
}
