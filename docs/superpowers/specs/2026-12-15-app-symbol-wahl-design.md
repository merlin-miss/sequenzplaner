# App-Symbol wählbar (Design)

Stand: 2026-12-15. Freigegeben von Merlin im Gespräch („Ja super …“).

## Absicht und Grund

Merlin hat das neue Icon (Straße mit Stationen 1 bis 4, Lehrkraft und Tafel) gesehen und fand es zu detailreich, das alte (Verlauf mit Pillen-S) dagegen schlicht. Daraus ist ein dritter Entwurf entstanden: die Schlichtheit und Formen des alten Icons in der Farbwelt des neuen. Dieses „Pillen-Icon“ wird das Standard-Symbol. Das aktuelle (Straße) und das alte (Verlauf) bleiben in den Einstellungen wählbar. Auf dem Mac soll die Wahl auch das Dock-Icon ändern.

## Ziele

- Neues Standard-Symbol „Pillen“ überall dort, wo heute das Icon eingebaut ist: Web-App und PWA (Favicon, Apple-Touch-Icon, Manifest-Icons), Desktop-App (macOS, Windows, Linux) und `assets/app-icon.png`.
- Unter Einstellungen › Darstellung ein Bereich „App-Symbol“ mit drei Kacheln: **Pillen** (Standard), **Straße** (das Icon vom 15.12. vormittags) und **Verlauf** (das klassische Icon bis 14.12.).
- Die Wahl gilt je Gerät (wie der Rest von „Darstellung“, gespeichert in `ui` / `localStorage`, Schlüssel `sp-ui`) und wird beim Start und bei jeder Änderung angewendet.
- Mac: Dock-Icon wird zur Laufzeit gesetzt. Windows und Linux: Fenster- und Taskleisten-Icon. Browser: Favicon im Tab.
- Die Liste der Symbole ist eine einzelne Tabelle im Code, damit später weitere dazukommen können.

## Nicht-Ziele

- Das Symbol im Finder, im Launchpad, im Programme-Ordner, im angehefteten Dock-Eintrag bei beendeter App und die installierte PWA lassen sich zur Laufzeit nicht ändern. Das ist eine Grenze der Betriebssysteme und wird nicht umgangen.
- Keine eigenen Icons hochladen, keine Farbwahl für das Icon.
- Keine Änderung am Updater, am Installer-Namen oder an den Release-Abläufen.

## Anti-Ziele

- Ein Fehler beim Setzen des Icons darf die App nie am Starten hindern (still ignorieren, im Zweifel bleibt das eingebaute Symbol).
- Die Wahl darf die Daten (Klassen, Termine, Sicherungen) nicht berühren.

## Rahmenbedingungen

- Mac-Code (Dock) lässt sich im Linux-Container nicht ausführen und wird von der CI (Linux) nicht übersetzt. Er muss auf einem Mac mit einem Testbau („Desktop-App bauen“ ohne Versionsnummer) geprüft werden.
- Beim Start der Mac-App erscheint kurz das eingebaute Symbol, bevor die gespeicherte Wahl greift.
- Das eingebaute Symbol (Bundle, `.icns`, `.ico`) ist immer das Standard-Symbol. Wer ein anderes wählt, sieht es nur, solange die App läuft.
- Der Hinweis dazu steht als Satz unter der Auswahl in den Einstellungen.
- Textbausteine im Code und in der Oberfläche sind deutsch, wie im übrigen Projekt.

## Ansätze

1. **Laufzeit-Umschaltung (gewählt):** Alle drei Symbole sind als PNG eingebettet. Die Oberfläche wählt, die Desktop-Hülle setzt das Icon (Mac: `NSApplication.setApplicationIconImage` per `objc2`, nur unter `cfg(target_os = "macos")`; Windows/Linux: `Window::set_icon`). Im Browser wird `<link rel="icon">` ausgetauscht. Ein Nachteil ist das kurze Aufblitzen des eingebauten Symbols beim Start.
2. **Je Symbol ein eigener Build:** Drei Installer mit unterschiedlichem Bundle-Icon. Dann wäre auch das Symbol im Finder anders, aber es gäbe keine Auswahl in der App und dreifachen Aufwand beim Release. Passt nicht zum Wunsch „in den Einstellungen wählen“.
3. **Nur Web-Favicon umstellen:** Einfach, ändert aber das Dock nicht und verfehlt den Wunsch.

## Entschieden

- Standard ist „Pillen“. Namen in der Oberfläche: „Pillen“, „Straße“, „Verlauf (klassisch)“.
- Das Pillen-Icon ist die kräftige Variante (Skalierung 2,15, Strichstärke 46, dunkelrote Endpunkte mit Radius 34, die drei kleinen Punkte alle mit Radius 18: zwei cremeweiß, der mittlere rosa). Farben: Kachel `#e0475b`, Creme `#fdf1f2`, Weinrot `#7a1420`, Rosa `#f7b4bd`. Vorlage: `final-c.svg` aus dem Gespräch, wird als `public/icons/sequenzplaner-icon.svg` abgelegt.
- Umfang: ein kleines Vorhaben (eine Auswahl, eine Tabelle von Symbolen, drei Ausgabewege).

## Dem Umsetzenden überlassen

- Dateinamen und Ordner der eingebetteten PNGs, Größe (512 px reicht für Dock und Fenster), Erzeugung der Größen und der `.icns`/`.ico` (z. B. mit `tauri icon`).
- Die Kachel-Optik der Auswahl im Stil der übrigen Einstellungen, Tastaturbedienung und Beschriftung für Screenreader.
- Tests: Tabelle der Symbole, Speichern und Laden der Wahl, unbekannte Werte fallen auf „Pillen“ zurück. Der Mac-Teil bekommt einen Prüfpunkt für den Testbau.
- Eintrag im `CHANGELOG.md` und kurzer Hinweis in der Hilfe.
