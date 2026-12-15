# App-Symbol wählbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das neue „Pillen“-Symbol wird Standard; „Straße“ (Icon vom 15.12.) und „Verlauf“ (klassisch) sind unter Einstellungen › Darstellung wählbar und ändern Favicon, Kopfzeilen-Logo, Mac-Dock und Fenster-/Taskleisten-Icon.

**Architecture:** Eine Tabelle `SYMBOLE` in `src/core/symbol.js` (SVG-Texte, reine Funktionen) ist die einzige Quelle für Oberfläche, Favicon und Kopfzeile. Ein Skript erzeugt daraus alle PNG-Dateien (Web, Desktop-Bundle und je Symbol ein 512-px-PNG, das Rust per `include_bytes!` einbettet). Die Desktop-Hülle bekommt den Befehl `app_symbol_setzen`; die Wahl liegt je Gerät in `ui.symbol` (`localStorage`, Schlüssel `sp-ui`).

**Tech Stack:** Vanilla-JS-Module mit Vite, Vitest, Playwright (Rauchtest und Bildausgabe), Tauri 2 (Rust), `objc2` nur für macOS.

**Spec:** `docs/superpowers/specs/2026-12-15-app-symbol-wahl-design.md`

## Global Constraints

- Texte in Code und Oberfläche sind deutsch; Kommentare im Stil `/* … */` wie im Projekt; Einrückung 2 Leerzeichen, einfache Anführungszeichen.
- Namen in der Oberfläche: „Pillen“, „Straße“, „Verlauf (klassisch)“; IDs: `pillen` (Standard), `strasse`, `verlauf`; Reihenfolge in dieser Folge.
- Farben des Pillen-Symbols: Kachel `#e0475b`, Creme `#fdf1f2`, Weinrot `#7a1420`, Rosa `#f7b4bd`. Vorlage ist `docs/superpowers/plans/assets/pillen-icon.svg` (kräftige Variante: Skalierung 2,15, Strichstärke 46, zwei Endpunkte Radius 34, drei kleine Punkte Radius 18, davon der mittlere rosa).
- Das eingebaute Symbol (Bundle, `.icns`, `.ico`, PWA-Dateien, `assets/app-icon.png`) ist immer „Pillen“.
- Die Wahl wird nur in `ui` / `localStorage` gespeichert, nie in der Datenbank oder in Sicherungen.
- Keine neuen npm-Pakete. Rust: Edition 2021, `rust-version = "1.77"`; macOS-Code nur unter `#[cfg(target_os = "macos")]`.
- Ein Fehler beim Setzen des Symbols darf die App nie stören (still ignorieren).
- `npm run check` (Lint ohne Warnungen, Vitest, Artifact-Build, Rauchtests) und `cargo check` müssen am Ende grün sein.

## Review Focus

- Ein kaputter oder alter Wert in `ui.symbol` (`'quatsch'`, `null`, Zahl, falsche Schreibweise) → Pillen, kein Fehler. (Task 1 und Task 4)
- Mehrfaches Wechseln hintereinander lässt genau ein `<link rel="icon">` im Kopf, es häufen sich keine an. (Task 4)
- Die Artifact-Version (kein `public/`-Ordner, eine einzige HTML-Datei) zeigt die Symbole ohne Dateizugriff. (Task 4)
- Unbekannte oder präparierte ID (`''`, `'../pillen'`) beim Rust-Befehl → `Err`, kein Absturz. (Task 3)
- Das Setzen des Symbols scheitert (Desktop-Befehl wirft, es gibt keinen Befehl) → Wahl und Anzeige in der Oberfläche bleiben richtig, keine Fehlermeldung. (Task 1 und Task 4)

---

### Task 1: Symbol-Tabelle und reine Funktionen

**Files:**
- Create: `src/core/symbol.js`
- Test: `tests/unit/symbol.test.js`

**Interfaces:**
- Produces (alle aus `src/core/symbol.js`):
  - `SYMBOLE: Array<{id: string, name: string, svg: string}>` – `svg` ist ein vollständiges Dokument mit `viewBox="0 0 1024 1024"`, erstes Kind ist die Kachel `<rect x="104" y="104" width="816" height="816" rx="190" fill="…"/>`.
  - `STANDARD_SYMBOL = 'pillen'`
  - `symbolId(wert: unknown): string` – bekannte ID oder `'pillen'`.
  - `symbolSvg(id: string): string` – SVG-Text des Symbols (unbekannt → Pillen).
  - `faviconUrl(id: string): string` – `'data:image/svg+xml,' + encodeURIComponent(symbolSvg(id))`.
  - `symbolHinweis(plattform: 'tauri'|'claude'|'browser', mac: boolean): string` – Satz unter der Auswahl (Texte unten).
  - `symbolSetzenLeise(setzen: ((id: string) => unknown) | undefined, id: string): Promise<boolean>` – `true`, wenn `setzen` aufgerufen wurde und nicht warf; `false` bei fehlender Funktion oder Fehler (auch bei abgelehntem Promise).

- [ ] **Step 1: Test schreiben** (`tests/unit/symbol.test.js`)

```js
import {describe, expect, it} from 'vitest';
import {SYMBOLE, STANDARD_SYMBOL, faviconUrl, symbolHinweis, symbolId, symbolSetzenLeise, symbolSvg} from '../../src/core/symbol.js';

const KACHEL = '<rect x="104" y="104" width="816" height="816" rx="190" fill="#e0475b"/>';

describe('Symbole', () => {
  it('drei Symbole, Standard zuerst', () => {
    expect(SYMBOLE.map(s => [s.id, s.name])).toEqual([['pillen', 'Pillen'], ['strasse', 'Straße'], ['verlauf', 'Verlauf (klassisch)']]);
    expect(STANDARD_SYMBOL).toBe('pillen');
  });
  it('symbolId: unbekannte Werte fallen auf Pillen zurück', () => {
    for (const v of [undefined, null, '', 0, 7, 'quatsch', 'Pillen', {}, ['strasse']]) expect(symbolId(v)).toBe('pillen');
    expect(symbolId('strasse')).toBe('strasse');
    expect(symbolId('verlauf')).toBe('verlauf');
  });
  it('jedes SVG ist vollständig und hat viewBox 1024', () => {
    for (const s of SYMBOLE) { expect(s.svg).toMatch(/^<svg [^>]*viewBox="0 0 1024 1024"/); expect(s.svg.endsWith('</svg>')).toBe(true); }
  });
  it('Pillen: Farben, Punktgrößen und Kachel als erstes Element', () => {
    const svg = symbolSvg('pillen');
    expect(svg.indexOf(KACHEL)).toBe(svg.indexOf('>') + 1);
    for (const f of ['#fdf1f2', '#7a1420', '#f7b4bd']) expect(svg).toContain(f);
    expect(svg.match(/r="18"/g)).toHaveLength(3);
    expect(svg.match(/r="34"/g)).toHaveLength(2);
    expect(svg).toContain('stroke-width="46"');
  });
  it('Straße ist das Icon mit den Stationen 1 bis 4, Verlauf hat die Verlaufsfarben', () => {
    expect(symbolSvg('strasse')).toContain('>4</text>');
    expect(symbolSvg('verlauf')).toMatch(/#fb923c[\s\S]*#be185d/);
  });
  it('symbolSvg: unbekannte ID gibt Pillen', () => {
    expect(symbolSvg('quatsch')).toBe(symbolSvg('pillen'));
  });
  it('faviconUrl ist eine Data-URL mit dem SVG', () => {
    const u = faviconUrl('strasse');
    expect(u.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(u.slice('data:image/svg+xml,'.length))).toBe(symbolSvg('strasse'));
  });
});

describe('Hinweis unter der Auswahl', () => {
  it('Mac, Windows/Linux, Browser, Artifact', () => {
    expect(symbolHinweis('tauri', true)).toBe('Auf dem Mac ändert sich das Symbol im Dock, solange die App läuft. Im Finder und im Dock bei beendeter App bleibt das Symbol „Pillen“.');
    expect(symbolHinweis('tauri', false)).toBe('Das Symbol ändert sich im Fenster und in der Taskleiste, solange die App läuft. Die Programmdatei behält das Symbol „Pillen“.');
    expect(symbolHinweis('browser', false)).toBe('Gilt für das Symbol im Browser-Tab und in der Kopfzeile. Eine installierte Web-App behält das Symbol vom Installieren.');
    expect(symbolHinweis('claude', false)).toBe('Gilt für das Symbol in der Kopfzeile.');
  });
});

describe('symbolSetzenLeise', () => {
  it('ruft die Funktion auf und meldet true', async () => {
    const ids = []; expect(await symbolSetzenLeise(id => { ids.push(id); }, 'verlauf')).toBe(true); expect(ids).toEqual(['verlauf']);
  });
  it('fehlende Funktion, Fehler und abgelehntes Promise geben false, ohne zu werfen', async () => {
    expect(await symbolSetzenLeise(undefined, 'pillen')).toBe(false);
    expect(await symbolSetzenLeise(() => { throw new Error('x'); }, 'pillen')).toBe(false);
    expect(await symbolSetzenLeise(() => Promise.reject(new Error('x')), 'pillen')).toBe(false);
  });
});
```

- [ ] **Step 2: Test laufen lassen, muss scheitern**

Run: `npx vitest run tests/unit/symbol.test.js`
Expected: FAIL (Modul `src/core/symbol.js` fehlt).

- [ ] **Step 3: `src/core/symbol.js` schreiben** mit den Signaturen oben und den Texten aus dem Test.
  Quellen der drei `svg`-Texte: Pillen = Inhalt von `docs/superpowers/plans/assets/pillen-icon.svg` (unverändert); Straße = `git show HEAD:public/icons/sequenzplaner-icon.svg` (vor dem Überschreiben in Task 2 übernehmen); Verlauf = `git show HEAD:assets/logo.svg` (viewBox 512, volle Fläche), eingepackt in `viewBox="0 0 1024 1024"` mit einer Kachelfläche bei 104 bis 920: `<g transform="translate(104 104) scale(1.59375)">…</g>`; die abgerundete Kachel (`rx="116"`) des Originals bleibt darin erhalten, die Verlaufs-IDs (`spb`, `sph`) bleiben. Die Kachel muss nur für „Pillen“ als erstes Element stehen (Test oben); „Verlauf“ und „Straße“ brauchen nur Treffer der Test-Muster.

- [ ] **Step 4: Test laufen lassen, muss bestehen**

Run: `npx vitest run tests/unit/symbol.test.js`
Expected: PASS (alle Tests).

- [ ] **Step 5: Commit**

```bash
git add src/core/symbol.js tests/unit/symbol.test.js docs/superpowers/plans
git commit -m "App-Symbol: Tabelle der Symbole und reine Funktionen"
```

---

### Task 2: Dateien erzeugen (Web, Desktop-Bundle, eingebettete PNGs)

**Files:**
- Create: `scripts/symbole-erzeugen.mjs`, `tests/unit/symbol-dateien.test.js`
- Modify: `package.json` (Skript `"icons": "node scripts/symbole-erzeugen.mjs && tauri icon assets/app-icon.png"`), `README.md` (Zeile zu `assets/app-icon.png`: erwähnt `npm run icons`)
- Create (erzeugt): `src-tauri/icons/wahl/pillen.png`, `strasse.png`, `verlauf.png` (je 512×512)
- Überschrieben (erzeugt): `assets/app-icon.png` (1024), `public/icons/sequenzplaner-icon.svg`, `public/icons/favicon.svg` (beide = `symbolSvg('pillen')`), `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (180), `favicon-48.png`, alle Dateien in `src-tauri/icons/` (durch `tauri icon`)

**Interfaces:**
- Consumes: `SYMBOLE`, `symbolSvg` aus Task 1.
- Produces: die PNG-Dateien oben; Task 3 bettet `src-tauri/icons/wahl/<id>.png` ein.

- [ ] **Step 1: Test schreiben** (`tests/unit/symbol-dateien.test.js`): liest die Dateien und prüft Größe aus dem PNG-Kopf (Signatur `89 50 4E 47 0D 0A 1A 0A`, Breite und Höhe als Big-Endian-Zahlen ab Byte 16 und 20).

```js
const GROESSEN = {
  'assets/app-icon.png': 1024, 'public/icons/icon-192.png': 192, 'public/icons/icon-512.png': 512,
  'public/icons/maskable-512.png': 512, 'public/icons/apple-touch-icon.png': 180, 'public/icons/favicon-48.png': 48,
  'src-tauri/icons/wahl/pillen.png': 512, 'src-tauri/icons/wahl/strasse.png': 512, 'src-tauri/icons/wahl/verlauf.png': 512,
};
// it(`${datei} ist ein PNG mit ${px}×${px}`): Signatur und Breite = Höhe = px
// it('public/icons/sequenzplaner-icon.svg und favicon.svg sind das Pillen-SVG'): readFileSync(...).toString() === symbolSvg('pillen')
// it('jedes Symbol hat sein PNG für die Desktop-Hülle'): für jede id aus SYMBOLE existiert src-tauri/icons/wahl/<id>.png
```

  Die Transparenz der Ecken lässt sich ohne Bildbibliothek nicht in Vitest prüfen; sie wird in Step 5 mit Pillow geprüft.

- [ ] **Step 2: Test laufen lassen, muss scheitern**

Run: `npx vitest run tests/unit/symbol-dateien.test.js`
Expected: FAIL (die Dateien in `src-tauri/icons/wahl/` fehlen, die Größen der alten Dateien stimmen nur teilweise).

- [ ] **Step 3: Skript `scripts/symbole-erzeugen.mjs` schreiben.**
  Es importiert `SYMBOLE` und `symbolSvg` aus `../src/core/symbol.js`, startet Chromium mit `import {chromium} from 'playwright'` und rendert jedes SVG mit transparentem Hintergrund (`page.screenshot({omitBackground: true})`, Seite ohne Rand, `<img>` in Zielgröße) in die Dateien aus der Liste oben. Zuordnung: Pillen → `assets/app-icon.png` (1024), `public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180), `favicon-48.png`; alle drei Symbole → `src-tauri/icons/wahl/<id>.png` (512). `maskable-512.png`: aus dem Pillen-SVG, bei dem die Kachel durch ein deckendes Quadrat über die ganze Fläche (`0 0 1024 1024`, ohne Rundung, Füllung `#e0475b`) ersetzt und der Rest in `<g transform="translate(512 512) scale(0.82) translate(-512 -512)">` gesetzt wird (Sicherheitszone). Außerdem schreibt es `public/icons/sequenzplaner-icon.svg` und `favicon.svg` mit `symbolSvg('pillen')`.
  Reihenfolge: Das Skript läuft nach Task 1 (Straße ist dann schon in der Tabelle gesichert).

- [ ] **Step 4: Dateien erzeugen**

Run: `npm run icons`
Expected: Skript ohne Fehler; `git status` zeigt die erzeugten und geänderten Dateien; `src-tauri/icons/` enthält neue `icon.icns`, `icon.ico`, `icon.png` und `Square*.png`.

- [ ] **Step 5: Test und Sichtprüfung**

Run: `npx vitest run tests/unit/symbol-dateien.test.js`
Expected: PASS.
Run: `python3 -I -c "from PIL import Image; print(Image.open('public/icons/icon-512.png').convert('RGBA').getpixel((3,3)), Image.open('public/icons/maskable-512.png').convert('RGBA').getpixel((3,3)))"`
Expected: `(0, 0, 0, 0)` und danach `(224, 71, 91, 255)`. Danach `src-tauri/icons/wahl/pillen.png` und `verlauf.png` mit dem Read-Werkzeug ansehen: Pillen entspricht der Vorlage, Verlauf dem alten Icon.

- [ ] **Step 6: Commit**

```bash
git add scripts package.json README.md assets public src-tauri/icons tests/unit/symbol-dateien.test.js
git commit -m "App-Symbol: Pillen als Standard, Dateien aus der Tabelle erzeugen"
```

---

### Task 3: Desktop-Hülle: Befehl `app_symbol_setzen`

**Files:**
- Create: `src-tauri/src/symbol.rs`
- Modify: `src-tauri/src/lib.rs` (Modul einbinden, Befehl in `generate_handler!` aufnehmen), `src-tauri/Cargo.toml`

**Interfaces:**
- Consumes: `src-tauri/icons/wahl/{pillen,strasse,verlauf}.png` aus Task 2.
- Produces: `pub fn symbol_bytes(id: &str) -> Result<&'static [u8], String>` und der Befehl `app_symbol_setzen(app: AppHandle, id: String) -> Result<(), String>`; Aufruf aus JS: `invoke('app_symbol_setzen', {id})`.

- [ ] **Step 1: Tests schreiben** (in `symbol.rs`, Modul `#[cfg(test)] mod tests`)

```rust
#[test]
fn bekannte_ids_geben_png() {
    for id in ["pillen", "strasse", "verlauf"] {
        let b = symbol_bytes(id).unwrap();
        assert_eq!(&b[..8], b"\x89PNG\r\n\x1a\n");
    }
}
#[test]
fn unbekannte_ids_sind_fehler() {
    for id in ["", "quatsch", "../pillen", "Pillen", "pillen.png"] { assert!(symbol_bytes(id).is_err(), "{id}"); }
}
```

- [ ] **Step 2: Test laufen lassen, muss scheitern**

Run: `mkdir -p dist && cargo test --manifest-path src-tauri/Cargo.toml symbol`
Expected: FAIL (`symbol_bytes` fehlt). Fehlen im Container die System-Bibliotheken von Tauri, genügt für die Schritte 2 und 4 auch `cargo check --manifest-path src-tauri/Cargo.toml`; die Tests laufen dann in der CI-Prüfung der Desktop-Hülle bzw. auf dem Mac.

- [ ] **Step 3: Umsetzen**
  - `symbol_bytes`: `match id` auf die drei IDs, je `Ok(include_bytes!("../icons/wahl/<id>.png"))`, sonst `Err(format!("Unbekanntes Symbol: {id}"))`.
  - Befehl `app_symbol_setzen`, `#[tauri::command]`: Bytes holen, dann plattformabhängig.
    - macOS (`#[cfg(target_os = "macos")]`): im Hauptthread (`app.run_on_main_thread`) `NSData::with_bytes`, `NSImage::initWithData`, `NSApplication::sharedApplication(mtm).setApplicationIconImage(Some(&bild))`; Fehler beim Bild als `Err` melden.
    - sonst: `app.get_webview_window("main")` und `set_icon(tauri::image::Image::from_bytes(bytes)?)`; kein Fenster → `Ok(())`.
  - `Cargo.toml`: `tauri = { version = "2", features = ["image-png"] }`; neuer Abschnitt `[target.'cfg(target_os = "macos")'.dependencies]` mit `objc2 = "0.6"`, `objc2-app-kit = { version = "0.3", features = ["NSApplication", "NSImage", "NSResponder"] }`, `objc2-foundation = { version = "0.3", features = ["NSData"] }` (diese Versionen stehen schon in `Cargo.lock` über Tauri; Features nach Compilerfehlern ergänzen).
  - `lib.rs`: `mod symbol;` und `symbol::app_symbol_setzen` in `generate_handler!` (in der Liste dahinter `apple_ki`).

- [ ] **Step 4: Prüfen**

Run: `cargo test --manifest-path src-tauri/Cargo.toml symbol` (sonst `cargo check --manifest-path src-tauri/Cargo.toml`)
Expected: PASS bzw. keine Fehler und keine neuen Warnungen. Der macOS-Zweig wird unter Linux nicht übersetzt; das ist bekannt und wird in Task 5 auf dem Mac geprüft.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "App-Symbol: Desktop-Befehl zum Setzen des Dock- und Fenstersymbols"
```

---

### Task 4: Oberfläche: Auswahl, Favicon, Kopfzeile, Plattform-Anbindung

**Files:**
- Create: `src/ui/symbol.js`
- Modify: `index.html` (Auswahl im Bereich Darstellung; Kopfzeilen-Logo = Pillen-SVG), `src/ui/ansichten.js` (`darst_`), `src/app.js` (Aktion `symbol`, Start), `src/platform/index.js`, `src/platform/tauri.js`, `src/styles/app.css` (nur falls die Kacheln eine eigene Größe brauchen)
- Test: `tests/smoke.mjs`

**Interfaces:**
- Consumes: `symbolId`, `symbolSvg`, `faviconUrl`, `symbolHinweis`, `symbolSetzenLeise`, `SYMBOLE` (Task 1); Befehl `app_symbol_setzen` (Task 3).
- Produces: `symbolAnwenden(): Promise<void>` und `symbolKnoepfe(): string` in `src/ui/symbol.js`; `platform.symbolSetzen(id: string): Promise<unknown> | undefined` (optional, nur die Desktop-Umsetzung hat es).

- [ ] **Step 1: Rauchtest ergänzen** (`tests/smoke.mjs`, im Block der Einstellungen nach der Schriftgröße; Helfer `einst`, `einstZu`, `pruefe` gibt es dort schon)

```js
await einst('darst');
pruefe(await p.locator('#symbolSeg button').count() === 3, 'App-Symbol: drei Kacheln');
pruefe(await p.locator('#symbolSeg button[data-v=pillen]').getAttribute('aria-pressed') === 'true', 'App-Symbol: Pillen ist voreingestellt');
const favicon = () => p.evaluate(() => [...document.querySelectorAll('link[rel~=icon]')].map(l => decodeURIComponent(l.href)));
for (const [id, merkmal] of [['strasse', '>4</text>'], ['verlauf', '#fb923c'], ['pillen', '#7a1420'], ['strasse', '>4</text>']]) {
  await p.click(`#symbolSeg [data-v=${id}]`);
  const links = await favicon();
  pruefe(links.length === 1 && links[0].includes(merkmal), `App-Symbol ${id}: genau ein Favicon mit dem richtigen Symbol`);
  pruefe((await p.locator('.brand svg').evaluate(s => s.outerHTML)).includes(merkmal), `App-Symbol ${id}: Kopfzeilen-Logo wechselt mit`);
}
pruefe(JSON.parse(await p.evaluate(() => localStorage.getItem('sp-ui'))).symbol === 'strasse', 'App-Symbol: Wahl liegt in sp-ui');
pruefe(/Kopfzeile/.test(await p.locator('#symbolHint').innerText()), 'App-Symbol: Hinweis unter der Auswahl');
await einstZu();
/* gespeicherte und kaputte Werte beim Start, auf frischen Seiten */
for (const [wert, merkmal, was] of [['verlauf', '#fb923c', 'gespeicherte Wahl wird beim Start angewendet'], ['quatsch', '#7a1420', 'kaputter Wert fällt auf Pillen zurück']]) {
  const q = await b.newPage(); const qFehler = []; q.on('pageerror', e => qFehler.push(e.message));
  await q.route(u => !u.href.startsWith(BASE), r => r.abort());
  await q.addInitScript(w => localStorage.setItem('sp-ui', JSON.stringify({symbol: w})), wert);
  await q.goto(BASE); await q.waitForTimeout(300);
  const l = await q.evaluate(() => [...document.querySelectorAll('link[rel~=icon]')].map(x => decodeURIComponent(x.href)));
  pruefe(l.length === 1 && l[0].includes(merkmal) && !qFehler.length, `App-Symbol: ${was}`);
  await q.close();
}
```

- [ ] **Step 2: Rauchtest laufen lassen, muss scheitern**

Run: `npm run test:smoke`
Expected: FAIL bei „App-Symbol: drei Kacheln“ (die Auswahl gibt es noch nicht).

- [ ] **Step 3: Umsetzen**
  - `src/ui/symbol.js`: `symbolKnoepfe()` baut die Kacheln im Muster der Farbmodus-Knöpfe in `darst_` (`<button type="button" data-act="symbol" data-v="<id>" aria-pressed="…" title="<Name>">` mit dem SVG der Kachel in 44 px und dem Namen darunter); `symbolAnwenden()`: `id = symbolId(ui.symbol)`; alle `link[rel~=icon]` entfernen und genau einen neuen `<link rel="icon" type="image/svg+xml" href=faviconUrl(id)>` anhängen (`apple-touch-icon` bleibt unberührt); `.brand svg` ersetzen durch `symbolSvg(id)` mit `aria-hidden="true"`; `symbolSetzenLeise(platform.symbolSetzen, id)` aufrufen, Ergebnis ignorieren.
  - `index.html`: im Bereich `data-es="darst"` nach der Schriftgröße `<h4 class="eh">App-Symbol</h4><div class="seg2" id="symbolSeg" role="group" aria-label="App-Symbol"></div><p class="hint" id="symbolHint"></p>`; das Logo in `.brand` (inline-SVG) durch den Text von `symbolSvg('pillen')` ersetzen.
  - `darst_()` in `src/ui/ansichten.js`: `$('symbolSeg').innerHTML = symbolKnoepfe()` und `$('symbolHint').textContent = symbolHinweis(platform.name, MAC)` (`MAC` aus `src/ui/suche.js`, `platform` aus `../platform/index.js`).
  - `src/app.js`: Aktion `else if (act === 'symbol') { ui.symbol = symbolId(v); saveUi(); darst_(); symbolAnwenden(); }` bei den übrigen Darstellungs-Aktionen; `symbolAnwenden()` einmal direkt nach `initHelfer1()` aufrufen.
  - `src/platform/index.js`: `symbolSetzen: id => umsetzung.symbolSetzen?.(id)`; Kommentar am Dateianfang um „optional symbolSetzen(id)“ ergänzen. `src/platform/tauri.js`: `export const symbolSetzen = id => invoke('app_symbol_setzen', {id});`.

- [ ] **Step 4: Alles laufen lassen**

Run: `npm run lint && npm test && npm run test:smoke`
Expected: Lint ohne Meldungen, Vitest grün, Rauchtest ohne ✗ und ohne JS-Fehler. Danach `npm run build:artifact`: ohne Fehler (die Auswahl funktioniert dort ohne Dateien, weil alles aus der Tabelle kommt).

- [ ] **Step 5: Commit**

```bash
git add src index.html tests/smoke.mjs
git commit -m "App-Symbol: Auswahl unter Einstellungen › Darstellung, Favicon, Kopfzeile, Desktop-Anbindung"
```

---

### Task 5: Hilfe, Änderungsprotokoll, Prüfung auf dem Mac

**Files:**
- Modify: `CHANGELOG.md` (Abschnitt „0.5.0 (in Vorbereitung)“, neue Überschrift „### App-Symbol“), `src/hilfe.js` (ein Satz im Hilfetext zu den Einstellungen)

- [ ] **Step 1: `CHANGELOG.md` und Hilfe ergänzen.** Änderungsprotokoll: neues Standard-Symbol „Pillen“; unter Einstellungen › Darstellung lassen sich „Straße“ und „Verlauf (klassisch)“ wählen; Mac-Dock, Fenster/Taskleiste und Favicon ändern sich mit; Grenze (nur solange die App läuft, installierte Web-App behält ihr Symbol). Hilfe: ein Satz an der Stelle, wo die Darstellung beschrieben wird (Suche nach `Einstellungen` in `src/hilfe.js`), im Ton der Umgebung.

- [ ] **Step 2: Gesamtprüfung**

Run: `npm run check && cargo check --manifest-path src-tauri/Cargo.toml`
Expected: alles grün. Die Hilfe-Tests (`tests/unit/*.test.js`, z. B. zu Verweisen im Hilfetext) bleiben grün.

- [ ] **Step 3: Commit und Push**

```bash
git add CHANGELOG.md src/hilfe.js
git commit -m "App-Symbol: Hilfe und Änderungsprotokoll"
git push -u origin claude/youthful-johnson-o75ioj
```

- [ ] **Step 4: Prüfung auf dem Mac (von Hand, durch Merlin)** – der macOS-Zweig läuft nur dort. In *Actions › Desktop-App bauen* ohne Versionsnummer einen Testbau starten, die `.dmg` installieren und prüfen:
  1. Start: Dock zeigt das Symbol „Pillen“.
  2. Einstellungen › Darstellung › „Straße“: Dock-Symbol wechselt sofort; „Verlauf (klassisch)“ ebenso; zurück auf „Pillen“.
  3. App beenden und neu starten: die gewählte Wahl ist wieder aktiv (nach kurzem Aufblitzen des eingebauten Symbols).
  4. Finder, Launchpad und das Dock bei beendeter App zeigen „Pillen“.
  5. Windows (falls vorhanden): Wechsel ändert Fenster und Taskleiste.

Bei einem Fehler im Mac-Zweig steht die genaue Meldung im Terminal, wenn die App mit `/Applications/Sequenzplaner.app/Contents/MacOS/sequenzplaner` gestartet wird.

---

## Selbstprüfung

- **Spec-Abdeckung:** Standard-Symbol überall (Task 2), Auswahl mit drei Kacheln und Speicherung je Gerät (Task 4), Dock, Fenster, Favicon, Kopfzeile (Tasks 3 und 4), Hinweis unter der Auswahl (Task 1 und 4), Tabelle für spätere Symbole (Task 1), Fehler beim Setzen still ignorieren (Task 1 `symbolSetzenLeise`), Mac-Prüfpunkt, Changelog, Hilfe (Task 5). Nicht-Ziele: nichts am Updater oder an Installer-Namen.
- **Typen und Namen:** `symbolId`, `symbolSvg`, `faviconUrl`, `symbolHinweis`, `symbolSetzenLeise`, `SYMBOLE`, `STANDARD_SYMBOL`, `symbolAnwenden`, `symbolKnoepfe`, `symbolSetzen` (Plattform) und `app_symbol_setzen` (Rust) heißen in allen Tasks gleich; Dateipfad `src-tauri/icons/wahl/<id>.png` stimmt in Task 2 und 3.
- **Review Focus:** Kaputter Wert (Tasks 1 und 4), ein einziges Favicon (Task 4), Artifact ohne Dateien (Task 4, `build:artifact`), unbekannte ID im Rust-Befehl (Task 3), Fehler beim Setzen (Task 1).
- **Ergänzung zum Spec:** Das Kopfzeilen-Logo in der App folgt der Wahl mit (nicht im Spec genannt, aber dasselbe Symbol); als Annahme in Task 4 festgehalten.
