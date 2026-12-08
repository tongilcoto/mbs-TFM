import Foundation
import ConfigFiles
import Testing

@testable import App

/// Dónde busca el servidor las duraciones del partido (`D-145`), como el diccionario de nombres.
@Suite("App · D-145 · dónde están las duraciones del partido")
struct MatchDurationsConfigTests {

    @Test("sin MATCH_DURATIONS_FILE, duraciones-partido.txt en la carpeta desde la que se lanza")
    func defaultFile() {
        #expect(MatchDurationsConfig.fromEnvironment(nil, workingDirectory: "/tmp/backend").file.path
                    == "/tmp/backend/duraciones-partido.txt")
        #expect(MatchDurationsConfig.fromEnvironment("", workingDirectory: "/tmp/backend").file.path
                    == "/tmp/backend/duraciones-partido.txt")
    }

    @Test("MATCH_DURATIONS_FILE manda: absoluta tal cual, relativa desde la carpeta de lanzar")
    func fromEnvironment() {
        #expect(MatchDurationsConfig.fromEnvironment("/srv/tfm/duraciones.txt", workingDirectory: "/tmp/backend")
                    .file.path == "/srv/tfm/duraciones.txt")
        #expect(MatchDurationsConfig.fromEnvironment("../otro/duraciones.txt", workingDirectory: "/tmp/backend")
                    .file.path == "/tmp/otro/duraciones.txt")
    }
}
