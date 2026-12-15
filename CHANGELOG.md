# Änderungen

Neue Versionen werden über *Actions › Desktop-App bauen* veröffentlicht (siehe [docs/releases.md](docs/releases.md)); die Versionsnummer trägt der Workflow ein. Den Text der jeweils neuesten Version hier als Release-Beschreibung verwenden.

## 0.5.0 (in Vorbereitung)

### App-Symbol
- Neues Standard-Symbol „Pillen“: die Formen des alten Symbols in der Farbwelt des neuen (rote Kachel, Creme, Weinrot).
- Unter Einstellungen › Darstellung lassen sich „Straße“ (das Symbol vom 15.12.) und „Verlauf“ (das alte) wählen. Die Wahl gilt je Gerät und ändert Browser-Tab, Logo in der Kopfzeile, auf dem Mac das Dock und in der Windows-App Fenster und Taskleiste.
- Grenze: In der Desktop-App gilt die Wahl, solange die App läuft; Finder, Launchpad und das Dock bei beendeter App zeigen „Pillen“. Eine installierte Web-App behält das Symbol vom Installieren.

### Stundenplan
- Neue Ansicht „Stundenplan“ zwischen Woche und Planung: Wochenraster Montag bis Freitag mit den Stunden samt Uhrzeit. Oben wählst du eine Klasse oder „Alle Klassen“; bei allen stehen die Klassen übereinander, bei einer Klasse nur ihre Stunden. Ab dem 2. Halbjahr gilt ein anderer Stundenplan, dann schaltest du zwischen 1. und 2. Halbjahr um. Der Knopf „Stundenplan ändern“ öffnet die Klasse.

### Kalender
- Der erste und der letzte Schultag des Schuljahres sind in den Monatskacheln leicht gestrichelt umrandet und werden für Screenreader als „erster“ bzw. „letzter Schultag“ angesagt. Der August erscheint weiterhin nur, wenn der letzte Schultag dort liegt.

### Woche
- Neu gestaltete Wochenansicht: Klassenwahl oben auf der Seite, drei Kennzahlen (Wochenstunden, Leistungsnachweise, noch nicht geplant), ein Wochenplan mit KW-Navigation (vier Wochen zurück, drei voraus; „Heute“ springt zur aktuellen Woche) und die To-dos als eigene Karte darunter.
- Stunden erscheinen als grüne („✓ Geplant“) oder rote („! Offen, nicht geplant“) Blöcke; ein Klick schaltet den Planungsstatus um (neues Attribut `geplant` an den Plan-Einträgen, unabhängig von „Vorbereitet?“). Die bisherigen Karten bleiben unter „Karten“ erreichbar.

### Für alle Fächer
- Der Sequenzplaner ist nicht mehr auf Wirtschaft und Recht sowie Informatik zugeschnitten: 21 Fächer des bayerischen Gymnasiums sind vorbelegt, eigene lassen sich hinzufügen.
- Regelvorschläge für Leistungsnachweise gibt es für jedes Fach (Kernfächer mit Schulaufgaben, übrige Fächer mit Kurzarbeit und Stegreifaufgabe, dazu Q-Phase). Es sind Richtwerte, bitte mit der Fachschaft abgleichen.
- Lehrplanthemen lassen sich selbst eintragen (ein Thema pro Zeile, optional mit Stunden und Gruppen), aus einer Textdatei oder CSV laden und später bearbeiten.
- Selbst eingetragene Themen lassen sich als Lehrplan übernehmen (Knopf im Assistenten und unter Einrichtung › Fächer und Lehrplan). Früher eingespielte Themen zählen jetzt ohnehin als Lehrplan und werden nicht mehr als „selbst eingetragen“ gemeldet; ein neu eingefügter Lehrplantext ersetzt sie.
- „KI-Prompt kopieren“ überall, wo ein Lehrplan eingefügt werden kann (Lehrplan-Seite, Dialog „Lehrplan einfügen“, Assistent „Klasse anlegen und planen“, Planung): Eine fertige Anweisung mit Fach, Jahrgangsstufe und Kursart (fehlende Angaben fragt ein kleines Popup ab) landet in der Zwischenablage. Eine beliebige KI mit Internetzugang recherchiert damit den Lehrplan und gibt ihn im Format aus, das „Lehrplan einfügen“ versteht.
- Im Assistenten „Klasse anlegen und planen“ steht jetzt, ob für Fach, Jahrgangsstufe und Kursart schon ein Lehrplan gespeichert ist, samt Lernbereichen; er wird dann einfach verwendet. Das Eingabefeld für einen kopierten Lehrplantext liegt hinter dem Knopf „Lehrplantext einfügen“; ein neuer Text ersetzt den gespeicherten Lehrplan.
- Lehrplan einfügen: Den kopierten Text von lehrplanplus.bayern.de zerlegt die App in Lernbereiche mit Stunden, Kompetenzen und Inhalten und speichert ihn für Fach und Jahrgangsstufe; er gilt für alle Klassen und späteren Schuljahre.
- Lehrpläne weitergeben: Unter Einrichtung › Fächer und Lehrplan lassen sich gespeicherte Lehrpläne auswählen und als Datei (.sqlehrplan.json, auf dem Handy über das Teilen-Menü) oder als Text exportieren. Wer die Datei einspielt, bekommt auch fehlende Fächer und Kursarten angelegt.
- Fehlende Pflichtangaben in Formularen werden am Feld markiert.
- Lehrplan einfügen erkennt das echte Kopierformat der LehrplanPLUS-Seite (Präfix vor „Lernbereich“, Stunden in der Folgezeile, Fußzeile) und warnt, wenn der Text zu einem anderen Fach, einer anderen Stufe oder Kursart gehört.
- Lehrplan per Link laden (Mac- und Windows-App): Im Dialog „Lehrplan einfügen“ den Link der Fachlehrplan-Seite von lehrplanplus.bayern.de eintragen, die App holt den Text selbst, wählt Fach, Jahrgangsstufe und Kursart vor und zeigt die erkannten Lernbereiche zur Prüfung. In der Web-App geht das nicht (die Seite erlaubt keinen Abruf aus dem Browser), dort bleibt Einfügen.
- Der Lehrplan-Parser überspringt „Übergreifende Ziele“, „Prozessbezogene Kompetenzen“, „Gegenstandsbereiche“ und „Servicematerialien“ der Seite; sie zählten bisher als Kompetenzen und Inhalte mit.
- Neuer Assistent „Klasse anlegen und planen“ (leere Planung und Einrichtung › Klassen, auch über die Suche): Fach (auch ein neues), Klasse mit Stundenplan, Lehrplan und Themen (oder die Sequenz einer anderen Klasse übernehmen), Leistungsnachweise und Zusammenfassung in vier Schritten. Mit „Zurück“ gehst du Schritte zurück, „Abbrechen“ speichert nichts; erst „Anlegen und planen“ legt Klasse, Regeln und Themen an und erzeugt die Sequenz. Das alte Dialogfeld „Klasse anlegen“ und den getrennten Einrichtungsassistenten gibt es nicht mehr.
- Assistent „Klasse anlegen und planen“ kompakter für Laptops: alle vier Schritte sind nur noch etwa 670 px statt 990 px hoch. Fach, Kursart, Jahrgangsstufe und Name stehen in einer Zeile, der Stundenplan zeigt zuerst die Stunden 1 bis 6 und klappt die Stunden 7 bis 10 über einen dezenten Pfeil auf (auch beim Bearbeiten einer Klasse; belegte Stunden darunter halten ihn offen). Behoben: Der „Stundenplan ab dem 2. Halbjahr“ wurde nach dem Ankreuzen abgeschnitten, das Fenster passt seine Höhe jetzt an.
- Schuljahre hinzufügen (Issue #29): Unter Einrichtung › Schuljahr und Ferien legt „Schuljahr hinzufügen“ ein weiteres Schuljahr an, auch ein vergangenes oder weiter entferntes. Man gibt nur das Beginnjahr an; Beginn und Ende sind vorbelegt, die Ferien holt die App auf Wunsch von OpenHolidays, sonst trägt man sie selbst ein. Ein vorhandenes Schuljahr wird nur geöffnet.
- Gespeicherte Lehrpläne verwalten (Issue #46): Unter Einrichtung › Fächer und Lehrplan zeigt „Gespeicherte Lehrpläne“ (zusammen mit dem Weitergeben: Häkchen, Datei, Kopieren) jeden Lehrplan mit Auge und Mülltonne. Das Auge öffnet eine Übersicht mit Kennzahlen, den Klassen, die ihn nutzen, und den Lernbereichen zum Aufklappen (Kompetenzen und Inhalte). Dort lässt sich jeder Lernbereich mit dem Stift ändern (Titel, Stunden, Kompetenzen, Inhalte) oder löschen, neue Lernbereiche kommen mit „+ Lernbereich hinzufügen“ dazu, und „Als Text bearbeiten“ öffnet den ganzen Lehrplan im Einfüge-Format. Löschen fragt immer nach; bestehende Sequenzen behalten ihre Stundentitel.

### KI
- Fortschrittsbalken mit Schrittzähler, Laufzeit und Restzeit-Schätzung.
- Apple Intelligence: Antworten werden toleranter gelesen und bei Fehlschlag bis zu zweimal neu angefragt; für Stundenthemen nutzt die Mac-App ein festes Antwortschema (sofern es sich bauen lässt).
- Nach einem Abbruch bleiben fertige Stunden erhalten; „Mit KI formulieren › Nur leere Stunden“ setzt fort.

### Handy und Qualität
- Die Versionsanzeige (Build-Nummer unter dem Logo, PR-Nummer neben „Synchronisiert“) erscheint jetzt immer, auch in der veröffentlichten Web-App. Bisher war sie auf `main` ausgeblendet.
- Web-App: Gibt es eine neue Version, erscheint unten der Hinweis „Eine neue Version des Sequenzplaners ist bereit“ mit „Jetzt neu laden“. Bisher blieb eine geöffnete oder installierte App oft auf dem alten Stand. Die App sucht beim Zurückkehren und stündlich nach Updates; unter Einstellungen › App und KI geht es auch von Hand („Nach neuer Version suchen“).
- Die Werkzeugleiste der Planung klebt am Handy nicht mehr über dem Inhalt; gestapelte Tabellen (u. a. die Stundenliste) nutzen die volle Breite.
- Neuer automatischer Handy-Test (390 px) und Einstiegstest im Fach Deutsch; Lint läuft ohne Warnungen.

## 0.4.0
Siehe Release auf GitHub.
