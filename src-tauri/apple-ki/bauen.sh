#!/bin/sh
# Baut das Apple-KI-Hilfsprogramm als Universal-Binary und legt es dort ab, wo Tauri es erwartet
# (src-tauri/binaries/sequenzplaner-apple-ki-<Ziel>). Wird von build.rs auf macOS aufgerufen.
# arm64: mit Foundation Models (falls das SDK es kennt), x86_64: Platzhalter (Apple Intelligence braucht Apple-Chips).
set -e
cd "$(dirname "$0")"
AUS=../binaries
mkdir -p "$AUS" bau
SDK=$(xcrun --sdk macosx --show-sdk-path)
echo "Apple-KI-Hilfsprogramm: SDK $(xcrun --sdk macosx --show-sdk-version)"
# Zuerst mit Schema-Ausgabe (garantiert gültiges JSON). Kennt das SDK sie nicht, fällt der Bau auf freien Text zurück.
if ! xcrun swiftc -O -parse-as-library -sdk "$SDK" -target arm64-apple-macos12.0 \
  -Xlinker -weak_framework -Xlinker FoundationModels \
  main.swift -o bau/apple-ki-arm64; then
  echo "Hinweis: Schema-Ausgabe nicht übersetzbar, baue ohne (-D OHNE_SCHEMA)"
  xcrun swiftc -O -parse-as-library -sdk "$SDK" -target arm64-apple-macos12.0 -D OHNE_SCHEMA \
    -Xlinker -weak_framework -Xlinker FoundationModels \
    main.swift -o bau/apple-ki-arm64
fi
xcrun swiftc -O -parse-as-library -sdk "$SDK" -target x86_64-apple-macos12.0 -D KEIN_APPLE_KI \
  main.swift -o bau/apple-ki-x86_64
lipo -create bau/apple-ki-arm64 bau/apple-ki-x86_64 -output bau/apple-ki
for ziel in aarch64-apple-darwin x86_64-apple-darwin universal-apple-darwin; do
  cp bau/apple-ki "$AUS/sequenzplaner-apple-ki-$ziel"
done
