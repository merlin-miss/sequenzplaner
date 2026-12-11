# Neue Version veröffentlichen

Die Installer liegen unter **Releases** dieses Repos. Die installierte App fragt beim Start
`https://github.com/merlin-miss/sequenzplaner/releases/latest/download/latest.json` ab und bietet neue Versionen an
(Einrichtung › Allgemein › Nach Updates suchen). Updates sind signiert; die App installiert nur, was mit dem
hinterlegten Schlüssel signiert ist. Der öffentliche Teil steht in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).

## Einmalig einrichten

Das Repo muss öffentlich sein, sonst kann die App die Updates nicht abrufen.

1. Den privaten Signaturschlüssel unter *Settings › Secrets and variables › Actions* als `TAURI_SIGNING_PRIVATE_KEY` speichern und zusätzlich sicher aufbewahren
   (z. B. Passwortmanager). Neues Schlüsselpaar: `npx @tauri-apps/cli signer generate --ci -p "" -w ~/sequenzplaner-updater.key`,
   danach den Inhalt von `~/sequenzplaner-updater.key.pub` als `pubkey` in `tauri.conf.json` eintragen.
   Geht der private Schlüssel verloren, muss die App einmal von Hand neu installiert werden.

## Jede neue Version

*Actions › Desktop-App bauen › Run workflow* und eine Versionsnummer eintragen (z. B. `0.2.0`, immer höher als die letzte).
Der Workflow setzt die Nummer in `package.json`, legt den Tag `v0.2.0` an, baut macOS- und Windows-Installer und
veröffentlicht sie. Ohne Versionsnummer entsteht nur ein Testbau als Entwurf, den die App nicht sieht.

Die Versionsnummer steht nur in `package.json`; `src-tauri/tauri.conf.json` verweist darauf.
