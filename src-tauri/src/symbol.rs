//! App-Symbol zur Laufzeit wechseln: Die drei Symbole stecken als PNG in der App (src-tauri/icons/wahl/, erzeugt mit `npm run icons`).
//! Mac: Dock-Symbol über NSApplication, solange die App läuft. Windows und Linux: Fenster- und Taskleisten-Symbol.
//! Das eingebaute Symbol der Programmdatei (Finder, Launchpad, Dock bei beendeter App) bleibt unverändert.

use tauri::AppHandle;
#[cfg(not(target_os = "macos"))]
use tauri::Manager;

/// PNG-Bytes zu einer Symbol-ID; unbekannte IDs sind ein Fehler (nie ein Dateipfad aus der Oberfläche).
pub fn symbol_bytes(id: &str) -> Result<&'static [u8], String> {
    match id {
        "pillen" => Ok(include_bytes!("../icons/wahl/pillen.png")),
        "strasse" => Ok(include_bytes!("../icons/wahl/strasse.png")),
        "verlauf" => Ok(include_bytes!("../icons/wahl/verlauf.png")),
        _ => Err(format!("Unbekanntes Symbol: {id}")),
    }
}

#[cfg(target_os = "macos")]
fn dock_symbol_setzen(bytes: &'static [u8]) -> Result<(), String> {
    use objc2::{AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;
    let mtm = MainThreadMarker::new().ok_or("Nicht im Hauptthread")?;
    let daten = NSData::with_bytes(bytes);
    let bild = NSImage::initWithData(NSImage::alloc(), &daten).ok_or("Symbol konnte nicht gelesen werden")?;
    unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(Some(&bild)) };
    Ok(())
}

/// Von der Oberfläche: Symbol wechseln (id: pillen, strasse, verlauf).
#[tauri::command]
pub fn app_symbol_setzen(app: AppHandle, id: String) -> Result<(), String> {
    let bytes = symbol_bytes(&id)?;
    #[cfg(target_os = "macos")]
    {
        app.run_on_main_thread(move || { if let Err(e) = dock_symbol_setzen(bytes) { eprintln!("Dock-Symbol nicht gesetzt: {e}"); } })
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let Some(fenster) = app.get_webview_window("main") else { return Ok(()); };
        fenster.set_icon(tauri::image::Image::from_bytes(bytes).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::symbol_bytes;

    #[test]
    fn bekannte_ids_geben_png() {
        for id in ["pillen", "strasse", "verlauf"] {
            let b = symbol_bytes(id).unwrap();
            assert_eq!(&b[..8], b"\x89PNG\r\n\x1a\n");
        }
    }

    #[test]
    fn unbekannte_ids_sind_fehler() {
        for id in ["", "quatsch", "../pillen", "Pillen", "pillen.png"] {
            assert!(symbol_bytes(id).is_err(), "{id}");
        }
    }
}
