public import Domain
import Foundation

/// Caso de uso: **borrar del registro las pasadas viejas** (`D-178`, plan R14, R14.8b).
///
/// El registro de las pasadas crece en cada disparo y solo sirve para ver qué ha fallado hace poco. Las que
/// empezaron hace más de `IngestionRun.retention` se borran **todas, sin excepciones**: también las que se quedaron
/// pendientes, y también la última de una competición. Los datos que trajeron no se tocan: nada cuelga de una
/// pasada, y la última sincronización con éxito vive en `Competition.lastSyncedAt`.
///
/// Lo llama el comando `ingest` al terminar cada club, no el botón de la web.
public struct DeleteOldIngestionRuns: Sendable {
    private let unitOfWork: any TenantUnitOfWork
    private let clock: any Clock

    public init(unitOfWork: any TenantUnitOfWork, clock: any Clock) {
        self.unitOfWork = unitOfWork
        self.clock = clock
    }

    /// Devuelve cuántas ha borrado.
    @discardableResult
    public func execute(actor: ActorContext) async throws -> Int {
        let limit = clock.now().addingTimeInterval(-IngestionRun.retention)
        return try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await repositories.ingestionRuns.delete(startedBefore: limit)
        }
    }
}
