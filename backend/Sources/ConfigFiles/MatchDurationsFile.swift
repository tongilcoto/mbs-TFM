public import Application
public import Domain
public import struct Foundation.URL
import Foundation

/// Las duraciones del partido (`D-145`) en un fichero de texto, **leído cada vez que se pide**: cambiar una duración
/// o añadir una competición es editar el fichero, y la siguiente pasada ya lo usa, sin relanzar el servidor. Unas
/// pocas líneas, y una lectura por pasada: leerlo cada vez no cuesta.
///
/// Si el fichero no está, o no se puede leer como texto, da `nil`, y quien lo pide sigue sin duraciones.
public struct MatchDurationsFile: MatchDurationSource {
    public let file: URL

    public init(file: URL) {
        self.file = file
    }

    public func read() -> MatchDurations? {
        guard let text = try? String(contentsOf: file, encoding: .utf8) else { return nil }
        return MatchDurations(text: text)
    }
}
