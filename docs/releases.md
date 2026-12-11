# Neue Version veröffentlichen

Die Installer liegen im öffentlichen Repo **merlin-miss/sequenzplaner-releases**. Die installierte App fragt beim Start
`https://github.com/merlin-miss/sequenzplaner-releases/releases/latest/download/latest.json` ab und bietet neue Versionen an
(Einrichtung › Allgemein › Nach Updates suchen). Updates sind signiert; die App installiert nur, was mit dem
hinterlegten Schlüssel signiert ist. Der öffentliche Teil steht in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).

## Einmalig einrichten

1. Öffentliches Repo `sequenzplaner-releases` anlegen, mit README (es braucht mindestens einen Commit).
2. Fine-grained Personal Access Token anlegen: nur Repo `sequenzplaner-releases`, Berechtigung *Contents: Read and write*.
   Im Repo `sequenzplaner` unter *Settings › Secrets and variables › Actions* als `RELEASE_TOKEN` speichern.
3. Den privaten Signaturschlüssel dort als `TAURI_SIGNING_PRIVATE_KEY` speichern und zusätzlich sicher aufbewahren
   (z. B. Passwortmanager). Neues Schlüsselpaar: `npx @tauri-apps/cli signer generate --ci -p "" -w ~/sequenzplaner-updater.key`,
   danach den Inhalt von `~/sequenzplaner-updater.key.pub` als `pubkey` in `tauri.conf.json` eintragen.
   Geht der private Schlüssel verloren, muss die App einmal von Hand neu installiert werden.

## Jede neue Version

*Actions › Desktop-App bauen › Run workflow* und eine Versionsnummer eintragen (z. B. `0.2.0`, immer höher als die letzte).
Der Workflow setzt die Nummer in `package.json`, legt den Tag `v0.2.0` an, baut macOS- und Windows-Installer und
veröffentlicht sie. Ohne Versionsnummer entsteht nur ein Testbau als Entwurf, den die App nicht sieht.

Die Versionsnummer steht nur in `package.json`; `src-tauri/tauri.conf.json` verweist darauf.
