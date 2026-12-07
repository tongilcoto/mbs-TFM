import Application
import Domain
import Foundation
import Testing

@testable import ConfigFiles

/// Las duraciones del partido en su fichero (`D-145`, `D-158`), **sin Docker**: el del repositorio, que es el que usa el
/// servidor, y ficheros temporales para lo que pasa cuando se cambia o falta.
@Suite("ConfigFiles · D-145 · las duraciones del partido en un fichero")
struct MatchDurationsFileTests {

    /// `backend/duraciones-partido.txt`, buscado desde este fichero: no depende de dónde se lancen las pruebas.
    static let repositoryFile = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .appendingPathComponent("duraciones-partido.txt")

    static func withFile(_ text: String?, _ body: (URL) throws -> Void) throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("tfm-duraciones-\(UUID().uuidString).txt")
        defer { try? FileManager.default.removeItem(at: file) }
        if let text { try text.write(to: file, atomically: true, encoding: .utf8) }
        try body(file)
    }

    @Test("el del repositorio: todas las categorías de la RFFM con su duración, y solo juvenil y senior calculan (D-159)")
    func repositoryFile() throws {
        let durations = try #require(MatchDurationsFile(file: Self.repositoryFile).read())
        #expect(durations.problems.isEmpty, "\(durations.problems)")
        let expected: [(Modality, TeamCategory, Int, Bool)] = [
            (.futbol7, .prebenjamin, 40, false), (.futbol7, .benjamin, 50, false), (.futbol7, .alevin, 60, false),
            (.futbol11, .alevin, 60, false), (.futbol11, .infantil, 70, false), (.futbol11, .cadete, 80, false),
            (.futbol11, .juvenil, 90, true), (.futbol11, .senior, 90, true),
        ]
        for (modality, category, minutes, fromReport) in expected {
            #expect(durations.minutes(federation: .rffm, modality: modality, category: category) == minutes,
                    "\(modality) \(category)")
            #expect(durations.minutesFromReport(federation: .rffm, modality: modality, category: category) == fromReport,
                    "\(modality) \(category): el fútbol base no apunta los cambios")
        }
        // Las de abajo, solo fútbol 7; las de arriba, solo fútbol 11.
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .benjamin) == nil)
        #expect(durations.minutes(federation: .rffm, modality: .futbol7, category: .infantil) == nil)
    }

    @Test("se lee cada vez: lo cambiado vale en la siguiente lectura, sin relanzar")
    func readEachTime() throws {
        try Self.withFile("RFFM futbol_11 senior 90 sí") { file in
            let source = MatchDurationsFile(file: file)
            #expect(source.read()?.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
            try "RFFM futbol_11 senior 80 sí".write(to: file, atomically: true, encoding: .utf8)
            #expect(source.read()?.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 80)
        }
    }

    @Test("si el fichero no está, nada: los minutos no se calculan")
    func missingFile() throws {
        try Self.withFile(nil) { file in
            #expect(MatchDurationsFile(file: file).read() == nil)
        }
    }
}
