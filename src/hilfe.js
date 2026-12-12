/* Kleine Hilfeseite: Themen links, Text rechts (gleicher Aufbau wie das Einstellungen-Menü).
   Reines HTML ohne Daten; Tastenkürzel und Sicherungs-Hinweise ergänzt app.js je nach Gerät. */

export const HILFE = [
  ['start', 'Erste Schritte', `
    <p>Der Sequenzplaner verteilt die Lehrplanthemen einer Klasse auf die Stunden, die im Schuljahr wirklich stattfinden, und plant die Leistungsnachweise mit ein. In vier Schritten zur ersten Sequenz:</p>
    <ol>
      <li><b>Klasse anlegen</b> unter <i>Einrichtung › Klassen</i>: Fach, Jahrgangsstufe, Kursart und die Stunden im Stundenplan.</li>
      <li><b>Termine eintragen</b> im <i>Kalender</i>: Klassenfahrt, Wandertag, Fortbildung. Ferien und Feiertage in Bayern sind schon drin.</li>
      <li><b>Sequenz erzeugen</b> in der <i>Planung</i>: Rahmen prüfen, Lehrplanthemen wählen, Leistungsnachweise festlegen, erzeugen.</li>
      <li><b>Anpassen</b>: Stunden verschieben, Themen umbenennen, Prüfungstermine festlegen. Danach in der <i>Woche</i> den Unterricht begleiten.</li>
    </ol>
    <p class="hint">Fehlen Lehrplanthemen für ein Fach, übernimmst du sie unter <i>Einrichtung › Fächer und Lehrplan</i> aus der Aufgabenwerkstatt.</p>`],
  ['ansichten', 'Die vier Ansichten', `
    <dl>
      <dt>Woche</dt><dd>Die Stunden dieser Woche mit Heute-Karte, Hausaufgaben, Material und To-dos. Stunden abhaken, als vorbereitet markieren, die Woche kopieren oder als PDF drucken. Auf dem Handy nach links oder rechts wischen, um die Woche zu wechseln.</dd>
      <dt>Planung</dt><dd>Die Sequenz der gewählten Klasse: jede Stunde mit Thema, Lernzielen und Inhalten. Hier verschiebst du, ergänzt und exportierst.</dd>
      <dt>Kalender</dt><dd>Das ganze Schuljahr auf einen Blick, mit Ferien, Feiertagen, Ausfällen und Leistungsnachweisen. Auf einen Schultag tippen trägt dort einen Termin ein.</dd>
      <dt>Einrichtung</dt><dd>Klassen, Regeln für Leistungsnachweise, Schuljahr und Ferien, Fächer und Lehrplan.</dd>
    </dl>
    <p>Schuljahr und Klasse wählst du einmal oben, sie gelten für alle Ansichten. Die Lupe (<b>Suchen</b>) findet Klassen, Stunden, Themen, Material, Termine und Aktionen.</p>`],
  ['planung', 'Planung anpassen', `
    <ul>
      <li><b>Verschieben:</b> eine Stunde am Griff (⋮⋮) ziehen. Während des Ziehens siehst du, was früher oder später rutscht. Mit der Tastatur: Griff anwählen und ↑ oder ↓ drücken.</li>
      <li><b>Rückgängig:</b> nach jeder Änderung erscheint unten „Rückgängig“, außerdem gilt ⌘Z bzw. Strg+Z.</li>
      <li><b>Stunde öffnen:</b> auf eine Zeile tippen, um Titel, Lernziele, Inhalte, Hausaufgabe, Material und Notizen zu bearbeiten.</li>
      <li><b>Nur ein Thema zeigen:</b> oben auf ein Lehrplanthema tippen, noch einmal tippen zeigt wieder alles.</li>
      <li><b>Themen und Prüfungen ändern</b> öffnet die Auswahl aus dem Erzeugen-Ablauf erneut. Danach neu erzeugen. Achtung: Neu erzeugen ersetzt eigene Änderungen an den Stunden.</li>
      <li><b>Leistungsnachweise</b> liegen fest auf ihrem Termin. Übung vor Schulaufgaben und Puffer vor den Ferien plant der Planer selbst ein.</li>
    </ul>`],
  ['kalender', 'Termine und Ausfälle', `
    <p>Unter <i>Kalender › Termin eintragen</i> gibt es Vorlagen für Klassenfahrt, Wandertag, unterrichtsfreie Tage, Fortbildung und Sperrzeiten für Leistungsnachweise. Ein Termin kann alle Klassen betreffen oder nur einzelne, ganztägig sein oder nur bestimmte Stunden.</p>
    <p>Ausfallende Stunden fehlen sofort in der Planung: die Sequenz rückt nach, nur Leistungsnachweise bleiben auf ihrem Termin.</p>
    <p><b>Mac-Kalender:</b> „In Kalender-App“ lädt die Stunden als .ics-Datei herunter (auch für Outlook und Google). Nach größeren Änderungen einfach erneut exportieren.</p>`],
  ['export', 'Exportieren', `
    <p>In der Planung unter <b>Exportieren</b>: PDF zum Drucken, Excel, Word, CSV, Mac-Kalender, Stoffverteilungsplan für die Fachbetreuung, Sicherungsdatei des Plans oder als Text in die Zwischenablage.</p>
    <p>In der Woche: <b>Kopieren</b> (Text) und <b>Woche als PDF</b> mit Stunden, Hausaufgaben, Material und To-dos.</p>
    <p class="hint">In der Desktop-App fragt ein Speichern-Dialog nach dem Ort, auf dem Handy öffnet sich das Teilen-Menü.</p>`],
  ['sicherung', 'Datensicherung', `<div data-hilfe="sicherung"></div>`],
  ['ki', 'KI-Unterstützung', `
    <p>Mit einem KI-Dienst formuliert die App Stundenthemen und Lernziele, plant Stundenverläufe mit Tafelbild und liest Stundenpläne aus Fotos. Den Anbieter wählst du unter <i>Einstellungen › App und KI</i>. Ohne KI funktioniert alles andere genauso.</p>
    <p>Die KI sieht nur, was für die jeweilige Aufgabe nötig ist (Thema, Jahrgangsstufe, Lehrplaninhalte), keine Namen von Schülerinnen und Schülern.</p>
    <h4 class="eh" style="font-size:14px">Anbieter einrichten, Schritt für Schritt</h4>
    <div data-hilfe="ki"></div>`],
  ['tasten', 'Tastenkürzel', `<div data-hilfe="tasten"></div>`],
];
