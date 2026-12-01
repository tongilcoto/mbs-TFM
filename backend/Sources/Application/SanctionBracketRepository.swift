public import Domain
public import struct Foundation.UUID

/// Puerto de salida (§4.3) de los tramos de sanción, internos de `Competition`
/// (§4.2). **Se leen y se escriben como conjunto** (`D-50`): no hay operación por
/// fila.
public protocol SanctionBracketRepository: Sendable {
    /// Los de una competición, por `seq` ascendente: su orden **es** su significado.
    func list(competitionID: CompetitionID) async throws -> [StoredSanctionBracket]

    /// Sustituye el conjunto entero: borra los que hay y escribe estos. Dentro del
    /// ámbito transaccional del club (§6.2), así que nadie ve el conjunto a medias.
    func replace(competitionID: CompetitionID, with brackets: [SanctionBracket]) async throws
}

/// Un tramo guardado: el tramo, con el `id` de su fila. El `id` **no direcciona
/// nada** y cambia en cada sustitución (`D-50`): sirve de clave de lista al cliente.
public struct StoredSanctionBracket: Equatable, Sendable {
    public let id: UUID
    public let competitionID: CompetitionID
    public let bracket: SanctionBracket

    public init(id: UUID, competitionID: CompetitionID, bracket: SanctionBracket) {
        self.id = id
        self.competitionID = competitionID
        self.bracket = bracket
    }
}
