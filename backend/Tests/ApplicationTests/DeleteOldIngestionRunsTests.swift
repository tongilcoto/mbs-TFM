import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 2 (§8.1): lo que decide el caso de uso es **desde cuándo** se borra (`D-178`): 5 semanas justas antes de
/// ahora. Que el repositorio borre las de antes, y solo esas, lo afirma el nivel 3.
@Suite("DeleteOldIngestionRuns · D-178 · las pasadas de más de 5 semanas se borran")
struct DeleteOldIngestionRunsTests {

    @Test("Se borra la que empezó hace más de 5 semanas; la de 5 semanas justas y la de hoy se quedan")
    func deletesOnlyTheOlder() async throws {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let day: TimeInterval = 24 * 60 * 60
        let store = IngestionStore()
        func add(startedAt: Date) async throws -> IngestionRunID {
            let run = try IngestionRun(
                id: IngestionRunID(raw: UUID()), competitionID: CompetitionID(raw: UUID()), kind: .calendar,
                startedAt: startedAt, finishedAt: startedAt.addingTimeInterval(5), outcome: .succeeded)
            await store.record(run)
            return run.id
        }
        _ = try await add(startedAt: now.addingTimeInterval(-35 * day - 1))
        let edge = try await add(startedAt: now.addingTimeInterval(-35 * day))
        let today = try await add(startedAt: now)

        let deleted = try await DeleteOldIngestionRuns(
            unitOfWork: FakeUnitOfWork(store: store), clock: FixedClock(instant: now)
        ).execute(actor: ActorContext(clubSlug: try Slug("ejemplo"), isSystem: true))

        #expect(deleted == 1)
        #expect(Set(await store.ingestionRuns.map(\.id)) == [edge, today])
    }
}
