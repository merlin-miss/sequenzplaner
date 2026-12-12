fn main() {
    // macOS: Hilfsprogramm für Apples lokales Sprachmodell bauen (vor tauri_build, das externalBin prüft)
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        println!("cargo:rerun-if-changed=apple-ki/main.swift");
        println!("cargo:rerun-if-changed=apple-ki/bauen.sh");
        let ok = std::process::Command::new("sh").arg("apple-ki/bauen.sh").status().map(|s| s.success()).unwrap_or(false);
        if !ok {
            panic!("Apple-KI-Hilfsprogramm konnte nicht gebaut werden (Xcode bzw. Command Line Tools nötig)");
        }
    }
    tauri_build::build()
}
