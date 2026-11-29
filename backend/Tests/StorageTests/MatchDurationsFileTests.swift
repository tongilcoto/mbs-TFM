import Application
import Domain
import Foundation
import Testing

@testable import Storage

/// Las duraciones del partido en su fichero (`D-145`), **sin Docker**: el del repositorio, que es el que usa el
/// servidor, y ficheros temporales para lo que pasa cuando se cambia o falta.
@Suite("Storage · D-145 · las duraciones del partido en un fichero")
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

    @Test("el del repositorio: juvenil y senior de la RFFM, 90 minutos, y ninguna línea mala (D-146)")
    func repositoryFile() throws {
        let durations = try #require(MatchDurationsFile(file: Self.repositoryFile).read())
        #expect(durations.problems.isEmpty, "\(durations.problems)")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .juvenil) == 90)
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        for category in TeamCategory.allCases where category != .juvenil && category != .senior {
            #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: category) == nil,
                    "\(category): el fútbol base no apunta los cambios")
        }
    }

    @Test("se lee cada vez: lo cambiado vale en la siguiente lectura, sin relanzar")
    func readEachTime() throws {
        try Self.withFile("RFFM futbol_11 senior 90") { file in
            let source = MatchDurationsFile(file: file)
            #expect(source.read()?.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
            try "RFFM futbol_11 senior 80".write(to: file, atomically: true, encoding: .utf8)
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
