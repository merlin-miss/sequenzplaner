// Sequenzplaner – Hilfsprogramm für Apples lokales Sprachmodell (Foundation Models, Apple Intelligence).
// Liest eine JSON-Anfrage von stdin und schreibt eine JSON-Antwort nach stdout:
//   {"modus":"status"}                                   → {"status":"bereit"|"aus"|"laedt"|"geraet"|"system"|"unbekannt"}
//   {"system":"…","prompt":"…","temperatur":0.3,"schema":"stunden"?} → {"text":"…"} oder {"status":"…"} oder {"fehler":"zu_lang"|"abgelehnt"|"…"}
// Läuft als eigenes Programm neben der App, damit die App selbst auf älteren macOS-Versionen startet.
// Ohne passendes SDK oder auf Intel (KEIN_APPLE_KI) meldet es immer "system".
import Foundation
#if canImport(FoundationModels) && !KEIN_APPLE_KI
import FoundationModels
#endif

struct Anfrage: Decodable {
    var modus: String?
    var system: String?
    var prompt: String?
    var temperatur: Double?
    var schema: String?
}

func ausgabe(_ d: [String: String]) {
    let data = (try? JSONSerialization.data(withJSONObject: d)) ?? Data("{}".utf8)
    FileHandle.standardOutput.write(data)
}

@main
struct AppleKI {
    static func main() async {
        let eingabe = FileHandle.standardInput.readDataToEndOfFile()
        let a = (try? JSONDecoder().decode(Anfrage.self, from: eingabe)) ?? Anfrage()
        #if canImport(FoundationModels) && !KEIN_APPLE_KI
        if #available(macOS 26.0, *) {
            await mitModell(a)
            return
        }
        #endif
        ausgabe(["status": "system"])
    }

    #if canImport(FoundationModels) && !KEIN_APPLE_KI
    @available(macOS 26.0, *)
    static func mitModell(_ a: Anfrage) async {
        switch SystemLanguageModel.default.availability {
        case .available:
            break
        case .unavailable(let grund):
            switch grund {
            case .deviceNotEligible: ausgabe(["status": "geraet"])
            case .appleIntelligenceNotEnabled: ausgabe(["status": "aus"])
            case .modelNotReady: ausgabe(["status": "laedt"])
            @unknown default: ausgabe(["status": "unbekannt"])
            }
            return
        }
        if a.modus == "status" { ausgabe(["status": "bereit"]); return }
        guard let prompt = a.prompt, !prompt.isEmpty else { ausgabe(["fehler": "Leere Anfrage"]); return }
        let session = LanguageModelSession(instructions: a.system ?? "")
        let optionen = GenerationOptions(temperature: a.temperatur ?? 0.3)
        do {
            #if !OHNE_SCHEMA
            // Mit Schema erzeugt das Modell garantiert gültiges JSON in der verlangten Form (kein freier Text).
            if a.schema == "stunden", let schema = try? stundenSchema() {
                if let antwort = try? await session.respond(to: prompt, schema: schema, options: optionen) {
                    ausgabe(["text": antwort.content.jsonString])
                    return
                }
                // Schema-Antwort fehlgeschlagen (z. B. Kontext voll): weiter mit freiem Text, der Fehler zeigt sich dort
            }
            #endif
            let antwort = try await session.respond(to: prompt, options: optionen)
            ausgabe(["text": antwort.content])
        } catch {
            // Fehlernamen unterscheiden sich zwischen macOS-Versionen, daher am Text erkennen
            let t = String(describing: error)
            if t.range(of: "context", options: .caseInsensitive) != nil { ausgabe(["fehler": "zu_lang"]) }
            else if t.range(of: "guardrail", options: .caseInsensitive) != nil || t.range(of: "refusal", options: .caseInsensitive) != nil { ausgabe(["fehler": "abgelehnt"]) }
            else if t.range(of: "rateLimited", options: .caseInsensitive) != nil || t.range(of: "concurrent", options: .caseInsensitive) != nil { ausgabe(["fehler": "beschaeftigt"]) }
            else if t.range(of: "unsupportedLanguage", options: .caseInsensitive) != nil { ausgabe(["fehler": "sprache"]) }
            else { ausgabe(["fehler": String(t.prefix(300))]) }
        }
    }
    #endif

    #if canImport(FoundationModels) && !KEIN_APPLE_KI && !OHNE_SCHEMA
    // {"stunden":[{"titel":"…","lernziele":["…"],"inhalte":["…"]}],"hinweis":"…"}
    @available(macOS 26.0, *)
    static func stundenSchema() throws -> GenerationSchema {
        let text = DynamicGenerationSchema(type: String.self)
        let liste = DynamicGenerationSchema(arrayOf: text)
        let stunde = DynamicGenerationSchema(name: "Stunde", properties: [
            .init(name: "titel", schema: text),
            .init(name: "lernziele", schema: liste),
            .init(name: "inhalte", schema: liste),
        ])
        let wurzel = DynamicGenerationSchema(name: "Stundenplanung", properties: [
            .init(name: "stunden", schema: DynamicGenerationSchema(arrayOf: stunde)),
            .init(name: "hinweis", schema: text),
        ])
        return try GenerationSchema(root: wurzel, dependencies: [])
    }
    #endif
}
