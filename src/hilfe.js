/* Kleine Hilfeseite: Themen links, Text rechts (gleicher Aufbau wie das Einstellungen-Menü).
   Reines HTML ohne Daten; Tastenkürzel und Sicherungs-Hinweise ergänzt app.js je nach Gerät. */

export const HILFE = [
  ['start', 'Erste Schritte', `
    <p>Der Sequenzplaner verteilt die Lehrplanthemen einer Klasse auf die Stunden, die im Schuljahr wirklich stattfinden, und plant die Leistungsnachweise mit ein. In vier Schritten zur ersten Sequenz:</p>
    <ol>
      <li><b>Klasse anlegen und planen</b> unter <i>Einrichtung › Klassen</i> (oder mit dem Knopf auf der leeren Planung): Ein Assistent führt dich in vier Schritten durch Klasse mit Stundenplan, Lehrplan und Themen, Leistungsnachweise und die Zusammenfassung. Mit „Zurück“ änderst du Eingaben, „Abbrechen“ speichert nichts. Erst „Anlegen und planen“ legt die Klasse an und erzeugt die Sequenz.</li>
      <li><b>Willkommensfenster:</b> Beim ersten Start fragt die App, ob du neu einrichten, eine Sicherung wiederherstellen oder einen Lehrplan aus einer Datei laden willst. <button class="btn sm" data-act="willkommen">Willkommensfenster erneut öffnen</button></li>
      <li><b>Termine eintragen</b> im <i>Kalender</i>: Klassenfahrt, Wandertag, Fortbildung. Ferien und Feiertage in Bayern sind schon drin.</li>
      <li><b>Leistungsnachweise prüfen</b> in der <i>Planung</i>: Die Anzahl hast du im Assistenten festgelegt, die Termine legst du dort fest.</li>
      <li><b>Anpassen</b>: Stunden verschieben, Themen umbenennen, Prüfungstermine festlegen. Danach in der <i>Woche</i> den Unterricht begleiten.</li>
    </ol>
    <p class="hint">Der Sequenzplaner ist für alle Fächer gedacht. Für den Lehrplan kopierst du den Text der Lernbereiche von lehrplanplus.bayern.de und fügst ihn im Assistenten (Schritt „Lehrplan“) oder später unter <i>Planung › Lehrplan einfügen</i> ein. In der Mac- und Windows-App kannst du stattdessen den Link der Fachlehrplan-Seite eintragen, die App holt den Text selbst. Er wird für Fach und Jahrgangsstufe gespeichert und gilt für alle Klassen, auch in späteren Schuljahren. Unter <i>Einrichtung › Fächer und Lehrplan › Gespeicherte Lehrpläne</i> siehst du alle Lehrpläne (Auge), änderst ihre Lernbereiche (Stift im geöffneten Lehrplan) oder löschst sie (Mülltonne, mit Rückfrage). Gibt es schon eine Klasse im gleichen Fach, kannst du im Assistenten stattdessen ihre Sequenz übernehmen. Fehlen Lehrplanthemen für ein Fach, trägst du sie in der <i>Planung</i> unter „Themen selbst eintragen“ ein (ein Thema pro Zeile, optional mit Stunden) oder lädst sie unter <i>Einrichtung › Fächer und Lehrplan</i> aus einer Datei. Mit „KI-Prompt kopieren“ legst du eine fertige Anweisung in die Zwischenablage: Eine KI mit Internetzugang (z. B. Claude oder ChatGPT) recherchiert damit den Lehrplan und gibt ihn im passenden Format aus, das du dann einfügst. Gespeicherte Lehrpläne kannst du dort auch auswählen und als Datei an Kolleginnen und Kollegen schicken. Regeln für Leistungsnachweise legst du unter <i>Einrichtung › Leistungsnachweise</i> mit „Vorschläge für meine Fächer anlegen“ an und passt sie an.</p>
    <p class="hint"><b>App-Symbol:</b> Unter <i>Einstellungen › Darstellung</i> wählst du, ob die App als „Pillen“, „Straße“ oder „Verlauf“ erscheint. Das gilt für Browser-Tab, Kopfzeile, auf dem Mac für das Dock und in der Windows-App für Fenster und Taskleiste, solange die App läuft.</p>`],
  ['ansichten', 'Die vier Ansichten', `
    <dl>
      <dt>Woche</dt><dd>Der Wochenplan zeigt die Stunden dieser Woche: grün für geplant, rot für offen. Ein Klick auf eine Stunde schaltet den Status um. Oben wählst du die Klasse, mit ‹ und › wechselst du die Woche, <i>Heute</i> springt zur aktuellen zurück. Darunter stehen die To-dos dieser Woche und der Stand „Ist gegen Soll“ je Klasse. Auf dem Handy nach links oder rechts wischen, um die Woche zu wechseln.</dd>
      <dt>Planung</dt><dd>Die Sequenz der gewählten Klasse: jede Stunde mit Thema, Lernzielen und Inhalten. Hier verschiebst du, ergänzt und exportierst.</dd>
      <dt>Kalender</dt><dd>Das ganze Schuljahr auf einen Blick, mit Ferien, Feiertagen, Ausfällen und Leistungsnachweisen. Auf einen Schultag tippen trägt dort einen Termin ein.</dd>
      <dt>Einrichtung</dt><dd>Klassen, Regeln für Leistungsnachweise, Schuljahr und Ferien (dort lässt sich auch ein weiteres Schuljahr hinzufügen), Fächer und Lehrplan, Operatoren (je Fach eine PDF-Operatorenliste), Methoden (je Fach Unterrichtsmethoden, die die KI beim Planen nutzt).</dd>
    </dl>
    <p>Schuljahr und Klasse wählst du einmal oben, sie gelten für alle Ansichten. Die Lupe (<b>Suchen</b>) findet Klassen, Stunden, Themen, Material, Termine und Aktionen.</p>`],
  ['planung', 'Planung anpassen', `
    <ul>
      <li><b>Verschieben:</b> eine Stunde am Griff (⋮⋮) ziehen. Während des Ziehens siehst du, was früher oder später rutscht. Mit der Tastatur: Griff anwählen und ↑ oder ↓ drücken.</li>
      <li><b>Rückgängig:</b> nach jeder Änderung erscheint unten „Rückgängig“, außerdem gilt ⌘Z bzw. Strg+Z.</li>
      <li><b>Stunden verteilen:</b> Neue Stunden tragen zunächst nur den Lernbereich („noch nicht verteilt“). Tippe die Markierung an: Inhalt antippen, dann die Stunde, in die er kommt. Das Stundenthema folgt den Inhalten und lässt sich überschreiben. „Fertig“ speichert.</li>
      <li><b>Etikett und Stift:</b> Das Etikett (Einführung, Erarbeitung, Übung …) antippen wählt die Art der Stunde, „Arten anpassen …“ ändert die Namen. Der Stift ändert das Stundenthema direkt in der Zeile.</li>
      <li><b>Doppelstunde teilen:</b> Bei einer Doppelstunde (Stunde 3–4) erscheint rechts ein Symbol mit zwei Kästchen: Es teilt sie in zwei Einzelstunden, die zweite Stunde bekommt dasselbe Thema, der Rest der Planung bleibt, wo er ist. Bei geteilten Stunden legt das Symbol mit einem Kästchen sie wieder zusammen. Gilt nur für diese Klasse, nicht für Leistungsnachweise oder vergangene Stunden.</li>
      <li><b>Leistungsnachweise:</b> „+ Leistungsnachweis“ über der Liste fügt eine Schulaufgabe oder Kurzarbeit ein (der nächste Puffer wird aufgebraucht), der Griff verschiebt sie, die Tonne entfernt sie.</li>
      <li><b>Stunde öffnen:</b> auf eine Zeile tippen, um Titel, Lernziele, Inhalte, Hausaufgabe, Material und Notizen zu bearbeiten.</li>
      <li><b>Nur ein Thema zeigen:</b> oben auf ein Lehrplanthema tippen, noch einmal tippen zeigt wieder alles.</li>
      <li><b>Themen und Prüfungen ändern</b> öffnet die Auswahl aus dem Erzeugen-Ablauf erneut. Danach neu erzeugen. Achtung: Neu erzeugen ersetzt eigene Änderungen an den Stunden.</li>
      <li>Leistungsnachweise liegen fest auf ihrem Termin. Übung vor Schulaufgaben und Puffer vor den Ferien plant der Planer selbst ein.</li>
    </ul>`],
  ['alltag', 'Ausfall, Stand und Vertretung', `
    <ul>
      <li><b>Stundenausfall mit einem Klick:</b> in der Woche unter <i>Mehr › Fällt aus</i> (oder in der Planung bei der Stunde). Das geht auch im Voraus, etwa wenn du morgen krank bist. Der Stoff rückt eine Stunde nach, und eine Meldung sagt dir sofort, ob der Prüfungsstoff noch vor die nächste Schulaufgabe passt. Liegt davor ein Puffer, fängt <i>Puffer nutzen</i> den Ausfall auf. <i>Rückgängig</i> oder <i>Zurücknehmen</i> macht alles wieder rückgängig.</li>
      <li><b>Ist gegen Soll:</b> Die Ampel je Klasse steht oben in der Woche und in der Planung. Grün heißt im Plan, Gelb heißt Rückstand, der sich mit den Puffern bis zum Halbjahr aufholen lässt (oder es wird vor dem nächsten Leistungsnachweis knapp), Rot heißt, dass bis zum Halbjahr bzw. Schuljahresende Stunden fehlen. Dazu siehst du, wie viele Stunden bis dahin noch bleiben.</li>
      <li><b>Vertretung:</b> Bei eigener Abwesenheit (Termin „Fortbildung“) macht der Planer für alle betroffenen Stunden auf einmal ein Blatt für die Vertretung: Thema, Ziel, Arbeitsauftrag, Hinweise, Material und Aufgaben, unten Platz für eine Rückmeldung.</li>
    </ul>
    <p class="hint">Rückstand zählt Ausfälle und nachgeholte Reste, die du eingetragen hast, abzüglich genutzter Puffer. Ausfälle durch Termine im Kalender plant die Sequenz ohnehin neu ein.</p>`],
  ['parallel', 'Parallelklassen', `
    <p>Unterrichtest du zwei Klassen der gleichen Stufe im gleichen Fach, kannst du sie in der <i>Planung</i> mit <b>Mit Parallelklasse koppeln</b> verbinden. Dann gilt eine Planung für beide:</p>
    <ul>
      <li><b>Gemeinsam:</b> Stundenthemen, Lernziele, Inhalte, Material, Hausaufgaben, Stundenverlauf und Reihenfolge. Änderst du etwas in einer Klasse, ändert es sich in der anderen mit.</li>
      <li><b>Je Klasse:</b> Stundenplan und Kalender, Ausfälle, Abhaken, Rückmeldungen und die Termine der Leistungsnachweise. Fällt in der 8a eine Stunde aus, rückt nur dort der Stoff nach.</li>
    </ul>
    <p>Über den Knopf <i>⇄ gekoppelt mit …</i> löst du die Kopplung wieder. Beide Planungen bleiben dabei erhalten. Neu erzeugen löst die Kopplung ebenfalls.</p>`],
  ['kalender', 'Termine und Ausfälle', `
    <p>Unter <i>Kalender › Termin eintragen</i> gibt es Vorlagen für Klassenfahrt, Wandertag, unterrichtsfreie Tage, Fortbildung und Sperrzeiten für Leistungsnachweise. Ein Termin kann alle Klassen betreffen oder nur einzelne, ganztägig sein oder nur bestimmte Stunden.</p>
    <p>Ausfallende Stunden fehlen sofort in der Planung: die Sequenz rückt nach, nur Leistungsnachweise bleiben auf ihrem Termin.</p>
    <p><b>Mac-Kalender:</b> „In Kalender-App“ lädt die Stunden als .ics-Datei herunter (auch für Outlook und Google). Nach größeren Änderungen einfach erneut exportieren.</p>
    <p><b>Ferien:</b> Bis 2029/30 sind die amtlichen Termine eingebaut. Spätere Schuljahre holt die App automatisch von <a href="https://www.openholidaysapi.org" target="_blank" rel="noopener">OpenHolidays</a>, sobald sie dort stehen (dafür braucht es Internet). Unter <i>Einrichtung › Schuljahr und Ferien › Mit OpenHolidays abgleichen</i> prüfst du jedes Schuljahr von Hand und übernimmst Abweichungen.</p>`],
  ['export', 'Exportieren', `
    <p>In der Planung unter <b>Exportieren</b>: PDF zum Drucken, Excel, Word, CSV, Mac-Kalender, Stoffverteilungsplan für die Fachbetreuung, Sicherungsdatei des Plans oder als Text in die Zwischenablage.</p>
    <p>Die Woche lässt sich über die Suche (⌘K) als <b>Text kopieren</b> oder als <b>PDF drucken</b>.</p>
    <p class="hint">In der Desktop-App fragt ein Speichern-Dialog nach dem Ort, auf dem Handy öffnet sich das Teilen-Menü.</p>`],
  ['sicherung', 'Datensicherung', `<div data-hilfe="sicherung"></div>`],
  ['ki', 'KI-Unterstützung', `
    <p>Mit einem KI-Dienst formuliert die App Stundenthemen und Lernziele, plant Stundenverläufe mit Tafelbild und liest Stundenpläne aus Fotos. Den Anbieter wählst du unter <i>Einstellungen › App und KI</i>. Ohne KI funktioniert alles andere genauso.</p>
    <p>Die KI sieht nur, was für die jeweilige Aufgabe nötig ist (Thema, Jahrgangsstufe, Lehrplaninhalte), keine Namen von Schülerinnen und Schülern.</p>
    <h4 class="eh" style="font-size:14px">Welcher Anbieter passt?</h4>
    <table class="t"><thead><tr><th>Anbieter</th><th>Eignung für Stundenthemen</th><th>Hinweis</th></tr></thead><tbody>
      <tr><td>Apple Intelligence</td><td>einfache, kurze Themen</td><td>kostenlos, lokal, kleines Modell mit kurzem Kontext; große Themen werden in Teile zerlegt</td></tr>
      <tr><td>Ollama oder LM Studio</td><td>gut ab etwa 12 Mrd. Parametern</td><td>kostenlos, lokal; braucht etwa 16 GB Arbeitsspeicher (<code>gemma3:12b</code>), mit 8 GB nur kleine Modelle</td></tr>
      <tr><td>Anthropic, OpenAI, Gemini, Mistral</td><td>sehr gut</td><td>eigener Schlüssel, Abrechnung nach Verbrauch; nur Thema, Jahrgangsstufe und Lehrplaninhalte werden gesendet</td></tr>
    </tbody></table>
    <h4 class="eh" style="font-size:14px">Anbieter einrichten, Schritt für Schritt</h4>
    <div data-hilfe="ki"></div>`],
  ['tasten', 'Tastenkürzel', `<div data-hilfe="tasten"></div>`],
];
