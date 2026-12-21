# Änderungen

Neue Versionen werden über *Actions › Desktop-App bauen* veröffentlicht (siehe [docs/releases.md](docs/releases.md)); die Versionsnummer trägt der Workflow ein. Den Text der jeweils neuesten Version hier als Release-Beschreibung verwenden.

## 0.5.0 (in Vorbereitung)

### Stundenplanung
- Im Fenster „Stunde bearbeiten“ gibt es den Knopf „✦ Mit KI erstellen“. Er öffnet einen Konfigurator in drei Schritten: grobe Ideen eintragen, den Prompt kopieren und die Antwort der KI einfügen, dann den Vorschlag prüfen und übernehmen. Die Phasen (Ziel, Methode, Ablauf, Material, Ergebnis) landen in der Stunde, gespeichert wird mit „Speichern“.
- Die Zeiten der Phasen müssen zur Gesamtzeit der Stunde passen, sonst bleibt „Übernehmen“ aus.
- Einrichtung › Methoden (eigener Reiter neben „Operatoren“): je Fach eine Methoden-Datei hinterlegen. Der Konfigurator legt sie dem Prompt bei.

### Methoden
- Die Methoden je Fach stehen nicht mehr unter „Fächer und Lehrplan“, sondern in einem eigenen Reiter „Methoden“ neben „Operatoren“, je Fach aufklappbar. Jede Methode steht einzeln in der Liste (zugeklappt mit Name und Dauer, aufgeklappt mit Beschreibung) und lässt sich wie ein Lernbereich im Lehrplan mit Stift bearbeiten, mit Mülltonne löschen (mit Rückfrage) und über „+ Methode hinzufügen“ ergänzen; „Als Text bearbeiten / Datei einlesen“ bleibt für ganze Listen. „Format für KI kopieren“ legt einen Prompt-Teil in die Zwischenablage, der einer KI das Format erklärt (mit Beispiel). Eine Methode pro Absatz mit Name und Beschreibung; die Dauer steht in der Beschreibung („Dauer: …“), ein eigenes Zeitfeld gibt es nicht. Eine eingefügte Tabelle (Methode | Zeit | Beschreibung) wird beim Speichern in Text umgewandelt. Bereits gespeicherte Texte bleiben erhalten.
- Nichts ist im Programm vorbelegt. Die Methoden gibst du ein, fügst sie ein oder liest eine Datei ein (.txt, .md, .csv, .json); sie liegen wie Lehrplaninhalte und Operatoren in deinen Daten und in der Datensicherung. Eine Beispieldatei mit 16 Informatik-Methoden liegt unter `docs/beispiele/methoden-informatik.md`.
- Der KI-Prompt der Sequenz enthält die Methoden des Fachs und bittet die KI, passende Methoden in Klammern am Ende des Stundenthemas zu nennen.
- Die Desktop-App speichert jetzt auch Operatorenlisten und Dienste (sie standen nicht in der Liste der erlaubten Sammlungen).

### Stundendetails
- In den Details einer Stunde entfallen die Knöpfe „Vertretungsblatt“, „Thema kopieren“ und „Nur teilweise geschafft“. Das Vertretungsblatt bei eigener Abwesenheit (Termin „Fortbildung“) bleibt. Schon eingetragene Teil-Stände und Vertretungsblätter bleiben in den Daten und werden angezeigt bzw. mitgeführt.

### Erster Start
- Beim ersten Öffnen der leeren App (Web-App und Desktop-Programm) erscheint ein Willkommensfenster mit zwei Wegen: „Neu einrichten“ öffnet den Assistenten „Klasse anlegen und planen“, „Sicherung wiederherstellen“ liest eine Gesamtsicherung ein. Darunter lädt der Link „Lehrplan einer Kollegin oder eines Kollegen schon als Datei?“ eine Lehrplan-Datei (`.sqlehrplan.json`) mit Vorschau und öffnet danach den Assistenten mit Fach, Stufe und Kursart aus der Datei.
- „Später“ (oder Esc) merkt sich das Gerät: das Fenster kommt nicht von selbst wieder. Auf der leeren Planung steht dann ein Hinweis „Jetzt einrichten“, und unter Hilfe lässt es sich erneut öffnen.

### Dienste
- Neu unter Einrichtung › Sonstiges: Dienste wie Pausenaufsicht, Schulfest-Aufbau oder Elternsprechtag, einmalig oder wiederholend an gewählten Wochentagen zwischen Start- und Enddatum. Die Pause (aus den Zeiteinstellungen) ist Pflicht, der Ort optional. In der Woche erscheint ein Dienst in der Pausenzeile nach der gewählten Stunde.
- Termine in Ferien und an Feiertagen werden nicht angelegt. Die Vorschau im Dialog rechnet dieselbe Regel wie das Speichern.
- Dienste erscheinen in der Woche (Tageskarten und Zeile „Dienste“ im Wochenraster), im Kalender und im Kalenderexport als ganztägige Einträge.
- Die Gesamtsicherung und der Abgleich enthalten die neue Sammlung „Dienste“.

### App-Symbol
- Neues Standard-Symbol „Pillen“: die Formen des alten Symbols in der Farbwelt des neuen (rote Kachel, Creme, Weinrot).
- Unter Einstellungen › Darstellung lassen sich „Straße“ (das Symbol vom 15.12.) und „Verlauf“ (das alte) wählen. Die Wahl gilt je Gerät und ändert Browser-Tab, Logo in der Kopfzeile, auf dem Mac das Dock und in der Windows-App Fenster und Taskleiste.
- Grenze: In der Desktop-App gilt die Wahl, solange die App läuft; Finder, Launchpad und das Dock bei beendeter App zeigen „Pillen“. Eine installierte Web-App behält das Symbol vom Installieren.

### Planung: Stunden verteilen
- Beim Anlegen einer Klasse verteilt der Planer die Inhalte des Lehrplans nicht mehr von selbst auf die Stunden. Jede Unterrichtsstunde trägt zunächst nur den Lernbereich („Lernbereich 2: …“, grau) und die Markierung „noch nicht verteilt“. Die Planung bleibt wie gewohnt nach Monaten gegliedert; Anzahl der Stunden, Übungen, Puffer und Leistungsnachweise ändern sich nicht.
- Neues Fenster „Stunden verteilen“ (Markierung antippen, bei einem gefilterten Thema oder in der Lehrplan-Abdeckung): Inhalt antippen, dann die Stunde antippen. Das Stundenthema ergibt sich aus den Inhalten und lässt sich überschreiben. „Gleichmäßig verteilen“, „Leeren“, bei verbundener KI „Mit KI vorschlagen“. Gespeichert wird mit „Fertig“.
- Die Lehrplan-Abdeckung prüft nur verteilte Lernbereiche; noch nicht verteilte stehen getrennt, mit Knopf zum Verteilen. Der Prüfungsstoff einer Schulaufgabe umfasst bei nicht verteilten Stunden alle Inhalte des Lernbereichs.
- Das Etikett jeder Stunde zeigt jetzt die Art (Einführung, Erarbeitung, Übung, Wiederholung, Vertiefung, Projekt) in der Farbe des Lernbereichs; Antippen öffnet ein kleines Menü, „Arten anpassen …“ benennt, ergänzt und löscht Arten (Löschen mit Rückfrage). Schulaufgabe, Kurzarbeit und Puffer behalten ihre festen Farben. Die Stegreifaufgabe zeigt kein eigenes Etikett mehr, sie bleibt in den Leistungsnachweisen und im Prüfungsstoff.
- Ein Stift an jeder Stunde ändert das Stundenthema direkt in der Zeile, ohne Fenster (Enter speichert, Esc verwirft).
- Die Stundenthemen werden beim Anlegen einer Klasse und beim Erzeugen nie mehr automatisch mit KI formuliert; die Option „gleich mit KI formulieren“ entfällt. KI gibt es nur auf Knopfdruck („Mit KI vorschlagen“ im Fenster „Stunden verteilen“, Menü „Mit KI formulieren“).
- Doppelstunden lassen sich einzeln in zwei Einzelstunden teilen und wieder zusammenlegen (Symbol in der Zeile, ohne Neuerzeugen). Die zweite Stunde ist eine eigene Einheit hinter der ersten, die restliche Planung rutscht nicht. Leistungsnachweise, abgehakte und vergangene Stunden bleiben ganz; die Teilung gilt je Klasse und lässt sich rückgängig machen (neues optionales Feld `geteilt`, siehe `docs/datenformat.md`).
- Leistungsnachweise lassen sich in der Planung hinzufügen („+ Leistungsnachweis“: Art, freier Termin mit Warnungen zu Abstand und Sperrterminen, auf Wunsch Wiederholungsstunde davor), per Griff verschieben (der Wunschtermin in „Themen und Prüfungen ändern“ zieht mit, Nummern werden neu vergeben) und mit der Tonne entfernen (mit Rückfrage; die Wiederholungsstunde entfällt mit, am Ende entsteht ein Puffer). Rückgängig stellt auch diese Wünsche wieder her.
- Unter 860 px Breite waren Titel und Etikett der Stunden unsichtbar (die Spalte rutschte); jetzt stehen sie, das Etikett unter dem Titel, in der Liste.

### Aufgeräumt
- Die Ansicht „Stundenplan“ entfällt, die Woche zeigt dieselben Stunden. Der Stundenplan der Klasse lässt sich weiter in Einrichtung › Klassen ändern.
- Bei den Ferien ersetzt ein schlichtes Kreuz den roten Knopf „Entfernen“.
- Der Ankündigungstext zum Kopieren entfällt (Knopf „Text“ bei den To-dos, „Ankündigung kopieren“ im Stundenmenü und im Fenster der Leistungsnachweise).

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
