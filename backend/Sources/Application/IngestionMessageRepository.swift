public import Domain

/// La tabla común de mensajes de la ingesta (`D-175`, `D-176`): se lee entera, al servir las pasadas, y la
/// regla de `IngestionMessageBook` elige la fila de cada error y de cada aviso. Vive en la parte común de la
/// base, no en la del club: los errores de una federación son los mismos para todos sus clubs.
public protocol IngestionMessageRepository: Sendable {
    func all() async throws -> [IngestionMessage]
}

/// Una tabla vacía: todo sale con la frase genérica. La usan los montajes que no leen pasadas, como los tests
/// que no las miran; el servidor lee la de verdad.
public struct NoIngestionMessages: IngestionMessageRepository {
    public init() {}
    public func all() async throws -> [IngestionMessage] { [] }
}
