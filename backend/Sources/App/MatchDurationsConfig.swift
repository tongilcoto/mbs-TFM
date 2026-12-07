public import struct Foundation.URL
public import ConfigFiles
import Foundation
import Vapor

/// Dónde están las duraciones del partido (`D-145`), por entorno, como el diccionario de nombres
/// (`NamesDictionaryConfig`):
///
/// - **`MATCH_DURATIONS_FILE`**, si está: una ruta absoluta, o relativa a la carpeta desde la que se lanza el
///   servidor (o la ingesta programada).
/// - **Si no, `duraciones-partido.txt`** en esa carpeta: con `swift run Run serve` desde `backend/`, el del
///   repositorio.
public enum MatchDurationsConfig {
    public static let defaultFile = "duraciones-partido.txt"

    public static func fromEnvironment(
        _ value: String? = Environment.get("MATCH_DURATIONS_FILE"),
        workingDirectory: String = FileManager.default.currentDirectoryPath
    ) -> MatchDurationsFile {
        let path = (value?.isEmpty ?? true) ? defaultFile : value!
        let base = URL(fileURLWithPath: workingDirectory, isDirectory: true)
        return MatchDurationsFile(file: URL(fileURLWithPath: path, relativeTo: base).standardizedFileURL)
    }
}
