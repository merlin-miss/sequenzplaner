//! Sequenzplaner – Desktop-Hülle.
//! Daten liegen als eine JSON-Datei je Sammlung im App-Datenordner (daten/),
//! bei jedem Start wird ein Sicherungsstand angelegt (sicherungen/<Zeitstempel>-start/), sofern sich seit dem letzten etwas geändert hat.
//! Weitere Stände legt die Oberfläche an (regelmäßig, von Hand, vor dem Zurückholen) und räumt auch auf.
//! Die API-Schlüssel der KI-Anbieter liegen im Schlüsselbund des Betriebssystems (ein Eintrag je Anbieter).
//! Anfragen an KI-Anbieter laufen über tauri-plugin-http (keine CORS-Sperren des Browsers).

mod symbol;

use serde_json::Value;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const SAMMLUNGEN: [&str; 10] = ["klassen", "termine", "regeln", "schuljahre", "einstellungen", "themen", "plaene", "material", "operatoren", "dienste"];
/// Notbremse, falls die Oberfläche nie aufräumt; die eigentliche Regel (neueste N + je Tag einer) steckt in src/core/sicherung.js.
const SICHERUNGEN_HOECHSTENS: usize = 200;
const SCHLUESSEL_DIENST: &str = "Sequenzplaner";
/// Erlaubte KI-Anbieter; Anthropic behält den bisherigen Eintrag "anthropic-api-key".
const KI_ANBIETER: [&str; 5] = ["anthropic", "openai", "gemini", "mistral", "eigener"];

fn fehler<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn app_ordner(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(fehler)
}

fn daten_ordner(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app_ordner(app)?.join("daten");
    fs::create_dir_all(&d).map_err(fehler)?;
    Ok(d)
}

fn pruefe_sammlung(name: &str) -> Result<(), String> {
    if SAMMLUNGEN.contains(&name) { Ok(()) } else { Err(format!("Unbekannte Sammlung: {name}")) }
}

/// Datei sicher schreiben: erst in eine Hilfsdatei, dann umbenennen.
fn atomar_schreiben(ziel: &Path, inhalt: &[u8]) -> Result<(), String> {
    let tmp = ziel.with_extension("tmp");
    fs::write(&tmp, inhalt).map_err(fehler)?;
    fs::rename(&tmp, ziel).map_err(fehler)
}

fn sicherungen_ordner(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app_ordner(app)?.join("sicherungen");
    fs::create_dir_all(&d).map_err(fehler)?;
    Ok(d)
}

/// Name eines Sicherungsstands prüfen: JJJJ-MM-TT_HHMMSS oder JJJJ-MM-TT_HHMMSS-art (nur Ziffern, Kleinbuchstaben, _ und -).
fn pruefe_stand(name: &str) -> Result<(), String> {
    let ok = name.len() >= 17 && name.len() <= 40
        && name.chars().all(|c| c.is_ascii_digit() || c.is_ascii_lowercase() || c == '_' || c == '-')
        && name.as_bytes()[4] == b'-' && name.as_bytes()[10] == b'_';
    if ok { Ok(()) } else { Err(format!("Ungültiger Sicherungsstand: {name}")) }
}

fn json_dateien(ordner: &Path) -> Result<Vec<(String, Vec<u8>)>, String> {
    let mut v: Vec<(String, Vec<u8>)> = fs::read_dir(ordner).map_err(fehler)?.flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x == "json"))
        .map(|e| Ok((e.file_name().to_string_lossy().into_owned(), fs::read(e.path()).map_err(fehler)?)))
        .collect::<Result<_, String>>()?;
    v.sort();
    Ok(v)
}

fn staende(basis: &Path) -> Result<Vec<String>, String> {
    let mut v: Vec<String> = fs::read_dir(basis).map_err(fehler)?.flatten()
        .filter(|e| e.path().is_dir())
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| pruefe_stand(n).is_ok())
        .collect();
    v.sort();
    Ok(v)
}

/// Aktuellen Datenstand als sicherungen/<Zeitstempel>-<art>/ ablegen.
/// Ohne `immer` wird nichts angelegt, wenn der neueste Stand genau dieselben Dateien enthält. Gibt den Namen zurück (oder None).
fn stand_anlegen(app: &AppHandle, art: &str, immer: bool) -> Result<Option<String>, String> {
    let dateien = json_dateien(&daten_ordner(app)?)?;
    if dateien.is_empty() { return Ok(None); }
    let basis = sicherungen_ordner(app)?;
    let mut alle = staende(&basis)?;
    if !immer {
        if let Some(letzter) = alle.last() {
            if json_dateien(&basis.join(letzter)).ok().as_ref() == Some(&dateien) { return Ok(None); }
        }
    }
    let name = format!("{}-{art}", chrono::Local::now().format("%Y-%m-%d_%H%M%S"));
    if basis.join(&name).exists() { return Ok(Some(name)); } /* gleiche Sekunde, gleiche Art */
    let ziel = basis.join(&name);
    fs::create_dir_all(&ziel).map_err(fehler)?;
    for (datei, inhalt) in dateien { fs::write(ziel.join(datei), inhalt).map_err(fehler)?; }
    alle.push(name.clone());
    while alle.len() > SICHERUNGEN_HOECHSTENS { let _ = fs::remove_dir_all(basis.join(alle.remove(0))); }
    Ok(Some(name))
}

/// Von der Oberfläche: Stand anlegen (art: auto, hand, vorher).
#[tauri::command]
fn sicherung_anlegen(app: AppHandle, art: String, immer: Option<bool>) -> Result<Option<String>, String> {
    if !["auto", "hand", "vorher", "start"].contains(&art.as_str()) { return Err(format!("Unbekannte Art: {art}")); }
    stand_anlegen(&app, &art, immer.unwrap_or(false))
}

/// Namen aller Sicherungsstände, älteste zuerst.
#[tauri::command]
fn sicherungen_liste(app: AppHandle) -> Result<Vec<String>, String> {
    staende(&sicherungen_ordner(&app)?)
}

/// Inhalt eines Stands: {sammlung: [dokumente]}
#[tauri::command]
fn sicherung_lesen(app: AppHandle, name: String) -> Result<BTreeMap<String, Value>, String> {
    pruefe_stand(&name)?;
    let d = sicherungen_ordner(&app)?.join(&name);
    let mut out = BTreeMap::new();
    for s in SAMMLUNGEN {
        let p = d.join(format!("{s}.json"));
        let v = if p.exists() { serde_json::from_str(&fs::read_to_string(&p).map_err(fehler)?).map_err(|e| format!("{s}.json ist beschädigt: {e}"))? } else { Value::Array(vec![]) };
        out.insert(s.to_string(), v);
    }
    Ok(out)
}

#[tauri::command]
fn sicherung_loeschen(app: AppHandle, name: String) -> Result<(), String> {
    pruefe_stand(&name)?;
    let d = sicherungen_ordner(&app)?.join(&name);
    if d.is_dir() { fs::remove_dir_all(d).map_err(fehler)?; }
    Ok(())
}

/// Alle Sammlungen lesen: {sammlung: [dokumente]}
#[tauri::command]
fn daten_laden(app: AppHandle) -> Result<BTreeMap<String, Value>, String> {
    let d = daten_ordner(&app)?;
    let mut out = BTreeMap::new();
    for s in SAMMLUNGEN {
        let p = d.join(format!("{s}.json"));
        let v = if p.exists() {
            let text = fs::read_to_string(&p).map_err(fehler)?;
            serde_json::from_str(&text).map_err(|e| format!("{s}.json ist beschädigt: {e}"))?
        } else { Value::Array(vec![]) };
        out.insert(s.to_string(), v);
    }
    Ok(out)
}

/// Eine Sammlung vollständig speichern.
#[tauri::command]
fn daten_speichern(app: AppHandle, sammlung: String, inhalt: Value) -> Result<(), String> {
    pruefe_sammlung(&sammlung)?;
    if !inhalt.is_array() { return Err("Inhalt muss eine Liste sein".into()); }
    let p = daten_ordner(&app)?.join(format!("{sammlung}.json"));
    atomar_schreiben(&p, serde_json::to_string(&inhalt).map_err(fehler)?.as_bytes())
}

/// Export an den im Speichern-Dialog gewählten Ort schreiben.
#[tauri::command]
fn datei_schreiben(pfad: String, inhalt: Vec<u8>) -> Result<(), String> {
    fs::write(pfad, inhalt).map_err(fehler)
}

/// Abgleichsdatei (Einstellungen › Datensicherung): Ordner „Sequenzplaner“ in iCloud Drive, falls es iCloud Drive auf diesem Rechner gibt.
fn icloud_ordner() -> Option<PathBuf> {
    let home = std::env::var_os("HOME")?;
    let basis = PathBuf::from(home).join("Library/Mobile Documents/com~apple~CloudDocs");
    if basis.is_dir() { Some(basis.join("Sequenzplaner")) } else { None }
}

/// Nur .json-Dateien: die Oberfläche liest und schreibt nur die Abgleichsdatei.
fn pruefe_abgleich_pfad(pfad: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(pfad);
    if p.extension().and_then(|e| e.to_str()) == Some("json") && p.is_absolute() { Ok(p) } else { Err(format!("Ungültiger Pfad für die Abgleichsdatei: {pfad}")) }
}

#[tauri::command]
fn abgleich_standardordner() -> Option<String> {
    icloud_ordner().map(|p| p.to_string_lossy().into_owned())
}

/// Inhalt der Abgleichsdatei; None, wenn es sie noch nicht gibt.
#[tauri::command]
fn abgleich_lesen(pfad: String) -> Result<Option<String>, String> {
    let p = pruefe_abgleich_pfad(&pfad)?;
    match fs::read_to_string(&p) {
        Ok(t) => Ok(Some(t)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(fehler(e)),
    }
}

#[tauri::command]
fn abgleich_schreiben(pfad: String, inhalt: String) -> Result<(), String> {
    let p = pruefe_abgleich_pfad(&pfad)?;
    if let Some(dir) = p.parent() { fs::create_dir_all(dir).map_err(fehler)?; }
    atomar_schreiben(&p, inhalt.as_bytes())
}

#[tauri::command]
fn ordner_info(app: AppHandle) -> Result<String, String> {
    Ok(app_ordner(&app)?.to_string_lossy().into_owned())
}

/// Name des Schlüsselbund-Eintrags für einen Anbieter (ohne Angabe: Anthropic, wie bisher).
fn schluessel_konto(anbieter: Option<&str>) -> Result<String, String> {
    let a = anbieter.unwrap_or("anthropic");
    if KI_ANBIETER.contains(&a) { Ok(format!("{a}-api-key")) } else { Err(format!("Unbekannter KI-Anbieter: {a}")) }
}

fn schluessel_eintrag(anbieter: Option<&str>) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SCHLUESSEL_DIENST, &schluessel_konto(anbieter)?).map_err(fehler)
}

#[tauri::command]
fn ki_schluessel_lesen(anbieter: Option<String>) -> Result<Option<String>, String> {
    match schluessel_eintrag(anbieter.as_deref())?.get_password() {
        Ok(s) => Ok(Some(s)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(fehler(e)),
    }
}

#[tauri::command]
fn ki_schluessel_setzen(anbieter: Option<String>, schluessel: String) -> Result<(), String> {
    let s = schluessel.trim();
    if s.is_empty() { return Err("Leerer Schlüssel".into()); }
    schluessel_eintrag(anbieter.as_deref())?.set_password(s).map_err(fehler)
}

#[tauri::command]
fn ki_schluessel_loeschen(anbieter: Option<String>) -> Result<(), String> {
    match schluessel_eintrag(anbieter.as_deref())?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(fehler(e)),
    }
}

/// Apples lokales Sprachmodell über das Hilfsprogramm `sequenzplaner-apple-ki` (liegt neben der App).
/// Eingabe und Ausgabe sind JSON (siehe apple-ki/main.swift). Startet das Hilfsprogramm nicht
/// (z. B. macOS zu alt), lautet die Antwort {"status":"system"}.
#[tauri::command]
async fn apple_ki(eingabe: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || apple_ki_lauf(&eingabe)).await.map_err(fehler)?
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn apple_ki_antwort(stdout: &[u8]) -> Value {
    serde_json::from_slice::<Value>(stdout)
        .ok()
        .filter(|v| v.is_object())
        .unwrap_or_else(|| serde_json::json!({"status": "system"}))
}

#[cfg(target_os = "macos")]
fn apple_ki_lauf(eingabe: &Value) -> Result<Value, String> {
    use std::io::Write;
    use std::process::{Command, Stdio};
    let Some(pfad) = std::env::current_exe().ok().and_then(|e| e.parent().map(|d| d.join("sequenzplaner-apple-ki"))).filter(|p| p.exists()) else {
        return Ok(serde_json::json!({"status": "fehlt"}));
    };
    let Ok(mut kind) = Command::new(pfad).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn() else {
        return Ok(serde_json::json!({"status": "system"}));
    };
    if let Some(mut ein) = kind.stdin.take() {
        let _ = ein.write_all(serde_json::to_string(eingabe).map_err(fehler)?.as_bytes());
    }
    let aus = kind.wait_with_output().map_err(fehler)?;
    Ok(apple_ki_antwort(&aus.stdout))
}

#[cfg(not(target_os = "macos"))]
fn apple_ki_lauf(_eingabe: &Value) -> Result<Value, String> {
    Ok(serde_json::json!({"status": "system"}))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_http::init())
        .setup(|app| {
            if let Err(e) = stand_anlegen(app.handle(), "start", false) { eprintln!("Sicherung beim Start fehlgeschlagen: {e}"); }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            daten_laden, daten_speichern, datei_schreiben, ordner_info,
            abgleich_standardordner, abgleich_lesen, abgleich_schreiben,
            sicherung_anlegen, sicherungen_liste, sicherung_lesen, sicherung_loeschen,
            ki_schluessel_lesen, ki_schluessel_setzen, ki_schluessel_loeschen, apple_ki,
            symbol::app_symbol_setzen
        ])
        .run(tauri::generate_context!())
        .expect("Sequenzplaner konnte nicht gestartet werden");
}

#[cfg(test)]
mod tests {
    use super::{apple_ki_antwort, pruefe_abgleich_pfad, pruefe_stand, schluessel_konto};

    #[test]
    fn stand_namen() {
        assert!(pruefe_stand("2026-12-12_101500").is_ok());
        assert!(pruefe_stand("2026-12-12_101500-auto").is_ok());
        assert!(pruefe_stand("../daten").is_err());
        assert!(pruefe_stand("2026-12-12_101500/../x").is_err());
        assert!(pruefe_stand("2026-12-12_101500-Auto").is_err());
    }

    #[test]
    fn abgleich_pfade() {
        assert!(pruefe_abgleich_pfad("/Users/x/Library/Mobile Documents/com~apple~CloudDocs/Sequenzplaner/a.json").is_ok());
        assert!(pruefe_abgleich_pfad("/etc/passwd").is_err());
        assert!(pruefe_abgleich_pfad("relativ/a.json").is_err());
    }

    #[test]
    fn schluessel_konten() {
        assert_eq!(schluessel_konto(None).unwrap(), "anthropic-api-key");
        assert_eq!(schluessel_konto(Some("anthropic")).unwrap(), "anthropic-api-key");
        assert_eq!(schluessel_konto(Some("gemini")).unwrap(), "gemini-api-key");
        assert!(schluessel_konto(Some("../x")).is_err());
        assert!(schluessel_konto(Some("apple")).is_err());
    }

    #[test]
    fn apple_ki_antworten() {
        assert_eq!(apple_ki_antwort(br#"{"text":"{}"}"#)["text"], "{}");
        assert_eq!(apple_ki_antwort(b"")["status"], "system");
        assert_eq!(apple_ki_antwort(b"[1]")["status"], "system");
    }
}
