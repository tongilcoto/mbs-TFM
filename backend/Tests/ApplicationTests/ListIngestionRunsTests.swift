import Domain
import Foundation
import Synchronization
import Testing
@testable import Application

/// Nivel 2 (§8.1): `ListIngestionRuns` con los repositorios en memoria (A-20·H-102; R14.6, `D-174`, `D-176`). El
/// orden, el filtro y la página los promete el puerto y los afirma el nivel 3; aquí, lo que decide el caso de uso:
/// **el 404 es del ámbito, no de la lista**, y **qué motivos dejan una pasada «Con avisos»**, que salen de la tabla
/// de mensajes y de la federación del club, no del repositorio.
@Suite("ListIngestionRuns · D-85, D-174, D-176 · las pasadas de una competición o de una temporada")
struct ListIngestionRunsTests {
    static let epoch = Date(timeIntervalSince1970: 0)

    static func competition(_ season: SeasonID) throws -> Competition {
        try Competition(
            id: CompetitionID(raw: UUID()), seasonID: season, modality: .futbol11, gender: .masculino,
            federationCompetitionID: "1", federationGroupID: "2", ageCategory: .cadete,
            divisionLabel: "PRIMERA CADETE", groupLabel: "Grupo 1", createdAt: epoch, updatedAt: epoch)
    }

    /// Lo que se le pidió al repositorio, para mirarlo.
    final class SpyRuns: IngestionRunRepository, @unchecked Sendable {
        let requests = Mutex<[IngestionRunPageRequest]>([])
        func page(_ request: IngestionRunPageRequest) async throws -> IngestionRunPageResult {
            requests.withLock { $0.append(request) }
            return IngestionRunPageResult(runs: [], total: 0)
        }
        func record(_ run: IngestionRun) async throws -> IngestionRunWrite { .recorded }
        func list(competitionID: CompetitionID, limit: Int) async throws -> [IngestionRun] { [] }
        func findAccepted(competitionID: CompetitionID, kind: IngestionKind) async throws -> IngestionRun? { nil }
        func delete(startedBefore limit: Date) async throws -> Int { 0 }
        func recent(competitionIDs: [CompetitionID], perKind: Int) async throws -> [IngestionRun] { [] }
        func lastFinishedAt(competitionIDs: [CompetitionID]) async throws -> [CompetitionID: Date] { [:] }
        func lastFinishedAt() async throws -> Date? { nil }
    }

    struct Messages: IngestionMessageRepository {
        func all() async throws -> [IngestionMessage] {
            [
                IngestionMessage(kind: .warning, federation: nil, key: "duplicate_club_name", message: "club",
                                 advice: "a", block: .needsAttention, position: 0),
                IngestionMessage(kind: .warning, federation: nil, key: "missing_match_date", message: "fecha",
                                 advice: "a", block: .fixesItself, position: 0),
            ]
        }
    }

    static func seeded() async throws -> (IngestionStore, Season, Competition) {
        let store = IngestionStore()
        let season = try Season(
            id: SeasonID(raw: UUID()), label: try SeasonLabel("2026/27"), federationSeasonID: "22",
            createdAt: epoch, updatedAt: epoch)
        let competition = try Self.competition(season.id)
        await store.seed(club: try Club(
            id: ClubID(raw: UUID()), name: "C.D. Ejemplo", shortName: "Ejemplo",
            slug: try Slug("ejemplo"), federation: .rffm, createdAt: epoch, updatedAt: epoch))
        await store.seed(seasons: [season], competitions: [competition])
        return (store, season, competition)
    }

    static func useCase(_ store: IngestionStore, runs: any IngestionRunRepository) -> ListIngestionRuns {
        ListIngestionRuns(
            clubs: FakeClubRepository(store: store), seasons: FakeSeasonRepository(store: store),
            competitions: FakeCompetitionRepository(store: store), ingestionRuns: runs, messages: Messages())
    }

    static let actor = ActorContext(clubSlug: try! Slug("ejemplo"))

    @Test("una competición que no existe en el club es 404, no una página vacía")
    func unknownCompetition() async throws {
        let (store, _, _) = try await Self.seeded()
        let missing = CompetitionID(raw: UUID())
        await #expect(throws: ApplicationError.competitionNotFound(id: "\(missing)")) {
            try await Self.useCase(store, runs: SpyRuns()).execute(.init(competitionID: missing), actor: Self.actor)
        }
    }

    @Test("una temporada que no existe en el club es 404, no una página vacía")
    func unknownSeason() async throws {
        let (store, _, _) = try await Self.seeded()
        let missing = SeasonID(raw: UUID())
        await #expect(throws: ApplicationError.unknownSeason(id: "\(missing)")) {
            try await Self.useCase(store, runs: SpyRuns()).execute(.init(seasonID: missing), actor: Self.actor)
        }
    }

    @Test("al repositorio le pide la página con los motivos «para mirar» de la tabla, y no los que se arreglan solos")
    func passesTheAttentionReasons() async throws {
        let (store, season, _) = try await Self.seeded()
        let spy = SpyRuns()
        let page = try await Self.useCase(store, runs: spy).execute(
            .init(seasonID: season.id, filter: .review, ascending: true, page: 2, perPage: 20), actor: Self.actor)

        let request = try #require(spy.requests.withLock { $0.first })
        #expect(request.seasonID == season.id)
        #expect(request.filter == .review)
        #expect(request.ascending)
        #expect((request.page, request.perPage) == (2, 20))
        #expect(request.attention.contains(.duplicateClubName))
        #expect(request.attention.contains(.unidentifiedScorer), "un motivo sin fila también es «para mirar»")
        #expect(!request.attention.contains(.missingMatchDate))
        #expect(page.federation == .rffm)
        #expect((page.page, page.perPage) == (2, 20))
    }
}
