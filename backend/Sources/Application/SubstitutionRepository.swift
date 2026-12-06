public import Domain

/// Los cambios del directo (`AD.4a`). **Solo ve los no borrados**: deshacer un cambio es un borrado lógico (`D-36`).
public protocol SubstitutionRepository: Sendable {
    func find(_ id: SubstitutionID) async throws -> Substitution?

    /// Por su id, **también si está borrado** (`D-165`): el reenvío de un cambio ya deshecho no lo vuelve a crear.
    func findIncludingDeleted(_ id: SubstitutionID) async throws -> Substitution?

    /// Los de un partido, acotados al equipo si se pide: **por minuto**, y a igual minuto en el orden en que se
    /// apuntaron.
    func list(matchID: MatchID, teamID: TeamID?) async throws -> [Substitution]

    /// *Upsert* por `id`.
    func save(_ substitution: Substitution) async throws

    /// Borrado **lógico** (`D-36`).
    func delete(_ id: SubstitutionID) async throws
}
