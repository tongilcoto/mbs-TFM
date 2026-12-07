import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 2 (§8.1): `ListIngestionRuns` con los repositorios en memoria (A-20·H-102). El orden y el `limit` los
/// promete el puerto y los afirma el nivel 3; aquí, lo que decide el caso de uso: **el 404 es del ámbito, no de la
/// lista**.
@Suite("ListIngestionRuns · F6 · D-85 · las pasadas de una competición")
struct ListIngestionRunsTests {
    static let epoch = Date(timeIntervalSince1970: 0)

    static func competition(_ season: SeasonID) throws -> Competition {
        try Competition(
            id: CompetitionID(raw: UUID()), seasonID: season, modality: .futbol11, gender: .masculino,
            federationCompetitionID: "1", federationGroupID: "2", ageCategory: .cadete,
            divisionLabel: "PRIMERA CADETE", groupLabel: "Grupo 1", createdAt: epoch, updatedAt: epoch)
    }

    static func run(_ competition: CompetitionID, at seconds: TimeInterval) throws -> IngestionRun {
        try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competition, kind: .calendar,
            startedAt: Date(timeIntervalSince1970: seconds), finishedAt: Date(timeIntervalSince1970: seconds + 1))
    }

    static func useCase(_ store: IngestionStore) -> ListIngestionRuns {
        ListIngestionRuns(
            competitions: FakeCompetitionRepository(store: store),
            ingestionRuns: FakeIngestionRunRepository(store: store))
    }

    @Test("una competición que no existe en el club es 404, no una lista vacía")
    func unknownCompetition() async throws {
        let store = IngestionStore()
        let missing = CompetitionID(raw: UUID())
        await #expect(throws: ApplicationError.competitionNotFound(id: "\(missing)")) {
            try await Self.useCase(store).execute(competitionID: missing, limit: 20)
        }
    }

    @Test("una competición sin pasadas es una lista vacía, no un 404")
    func competitionWithoutRuns() async throws {
        let store = IngestionStore()
        let season = SeasonID(raw: UUID())
        let competition = try Self.competition(season)
        await store.seed(competitions: [competition])
        let runs = try await Self.useCase(store).execute(competitionID: competition.id, limit: 20)
        #expect(runs.isEmpty)
    }

    @Test("devuelve las de esa competición, y no las de otra")
    func onlyThatCompetition() async throws {
        let store = IngestionStore()
        let season = SeasonID(raw: UUID())
        let (mine, other) = (try Self.competition(season), try Self.competition(season))
        await store.seed(competitions: [mine, other])
        let (first, second, foreign) = (try Self.run(mine.id, at: 10), try Self.run(mine.id, at: 20),
                                        try Self.run(other.id, at: 30))
        for run in [first, second, foreign] { await store.record(run) }
        let runs = try await Self.useCase(store).execute(competitionID: mine.id, limit: 20)
        #expect(Set(runs.map(\.id)) == [first.id, second.id])
    }
}
