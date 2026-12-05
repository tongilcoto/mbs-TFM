import Application
import Domain
import Foundation
import Logging
import Testing

@testable import HTTPAdapter

/// Las líneas mal escritas del fichero de duraciones, al log (decisión 8 de la mini-fase «Mejora del acta»).
@Suite("HTTPAdapter · D-145 · las líneas malas de las duraciones, al log")
struct LoggedMatchDurationsTests {

    final class Lines: @unchecked Sendable {
        private let lock = NSLock()
        private var stored: [(Logger.Level, String)] = []
        func append(_ level: Logger.Level, _ text: String) { lock.withLock { stored.append((level, text)) } }
        var all: [(Logger.Level, String)] { lock.withLock { stored } }
    }

    struct Capture: LogHandler {
        let lines: Lines
        var metadata: Logger.Metadata = [:]
        var logLevel: Logger.Level = .trace
        subscript(metadataKey key: String) -> Logger.Metadata.Value? {
            get { metadata[key] }
            set { metadata[key] = newValue }
        }
        func log(level: Logger.Level, message: Logger.Message, metadata: Logger.Metadata?, source: String,
                 file: String, function: String, line: UInt) {
            lines.append(level, message.description)
        }
    }

    static func read(_ text: String) -> (MatchDurations?, [(Logger.Level, String)]) {
        let lines = Lines()
        let logger = Logger(label: "pruebas") { _ in Capture(lines: lines) }
        let durations = LoggedMatchDurations(FixedMatchDurations(MatchDurations(text: text)), logger: logger).read()
        return (durations, lines.all)
    }

    @Test("una línea mala, un aviso con su número y su texto; las buenas se usan igual")
    func badLineIsLogged() {
        let (durations, logged) = Self.read("RFFM futbol_11 senior 90 sí\nRFFM futbol_11 juvenil noventa sí")
        #expect(durations?.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        #expect(logged.count == 1)
        #expect(logged.first?.0 == .warning)
        #expect(logged.first?.1.contains("línea 2") == true)
        #expect(logged.first?.1.contains("RFFM futbol_11 juvenil noventa") == true)
    }

    @Test("sin líneas malas, nada al log")
    func goodFileLogsNothing() {
        #expect(Self.read("RFFM futbol_11 senior 90 sí").1.isEmpty)
    }
}
