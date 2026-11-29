public import Domain

/// Las ausencias de los jugadores (§3.2, R8.6). **Solo ve las no borradas** (`D-36`).
public protocol AbsenceRepository: Sendable {
    func find(_ id: AbsenceID) async throws -> Absence?

    /// El historial de un jugador, sin orden: lo pone el caso de uso.
    func list(playerID: PlayerID) async throws -> [Absence]

    /// Las de varios jugadores a la vez, sin orden (R8.7): la plantilla entera en una
    /// sola consulta, sin el N+1 (`D-38`).
    func list(playerIDs: [PlayerID]) async throws -> [Absence]

    /// La temporada de la fila del jugador, **también si está dada de baja** (`D-140`,
    /// punto 3: la ausencia que se queda abierta al cambiarlo de equipo se cierra a mano).
    func seasonID(of playerID: PlayerID) async throws -> SeasonID?

    /// *Upsert* por `id`; el id lo pone el caso de uso.
    func save(_ absence: Absence) async throws

    /// Borrado **lógico** (`D-36`).
    func delete(_ id: AbsenceID) async throws
}
