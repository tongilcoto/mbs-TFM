public import Domain

/// De dónde salen las duraciones del partido (`D-145`), como **puerto** (§4.3): hoy, un fichero de texto que se
/// cambia en caliente, como el diccionario de nombres (`NameDictionarySource`); la pieza `Storage` lo lee.
///
/// Lo que cada adaptador promete:
/// 1. **Se lee cada vez que se pide**: lo cambiado vale desde la siguiente pasada, sin relanzar el servidor.
/// 2. **Si no está, o no se puede leer, da `nil`**, y quien lo pide sigue sin duraciones: no se calcula ningún minuto,
///    pero la carga del acta no se para por eso. Las líneas malas, en las propias duraciones
///    (`MatchDurations.problems`).
public protocol MatchDurationSource: Sendable {
    func read() -> MatchDurations?
}

/// Unas duraciones fijas, las que se le den: para las pruebas, y para quien no tiene fichero.
public struct FixedMatchDurations: MatchDurationSource {
    private let durations: MatchDurations?

    public init(_ durations: MatchDurations?) {
        self.durations = durations
    }

    public func read() -> MatchDurations? { durations }
}
