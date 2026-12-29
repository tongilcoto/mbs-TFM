import Application
import Domain
import Foundation
import Testing
import TestSupport
@testable import Persistence

/// Nivel 3 (§8.1): **Postgres real**. La página de pasadas de `GET /ingestion-runs` (`D-174`, `D-176`; plan R14,
/// R14.6): el ámbito por competición o por temporada, el filtro por estado, y **el orden puesto antes de cortar**.
///
/// Las pasadas de dos competiciones de la misma temporada van **intercaladas en el tiempo**, y dos empiezan a la
/// misma hora: un orden por competición, o uno que ordenara solo la página que ha cortado, no coincide con el
/// esperado. El esperado se calcula aquí, sobre todas las pasadas sembradas, no se le pregunta a la consulta.
@Suite("Ingesta · D-174, D-176 · la página de pasadas",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct IngestionRunPageTests {

    static let base = try! Date("2026-12-14T20:00:00Z", strategy: .iso8601)
    static func at(_ minutes: Double) -> Date { base.addingTimeInterval(minutes * 60) }

    /// Los motivos «para mirar» de la tabla de verdad, como los pediría el caso de uso.
    static let attention = IngestionMessageBook(IngestionMessageSeed.rows).attentionReasons(federation: .rffm)

    enum Class: Sendable { case failed, accepted, warning, succeeded }

    struct Seeded: Sendable {
        let run: IngestionRun
        let seasonIsS: Bool
        let cls: Class
    }

    struct Fixture: Sendable {
        let s: SeasonID, t: SeasonID
        let c1: CompetitionID, c2: CompetitionID, c3: CompetitionID
        let runs: [Seeded]

        /// Las de la temporada `s`, en el orden de toda la temporada: la más nueva primero, y a igual hora el `id`
        /// mayor primero (el orden de los UUID en Postgres es el de su texto).
        var expectedInS: [IngestionRunID] {
            runs.filter(\.seasonIsS).map(\.run)
                .sorted { ($0.startedAt, $0.id.raw.uuidString) > ($1.startedAt, $1.id.raw.uuidString) }
                .map(\.id)
        }
    }

    static func run(
        _ competition: CompetitionID, _ kind: IngestionKind, at minute: Double, _ cls: Class,
        skipped: [IngestionSkip.Reason] = []
    ) throws -> IngestionRun {
        let outcome: IngestionOutcome = switch cls {
        case .failed: .failed
        case .accepted: .accepted
        case .warning, .succeeded: .succeeded
        }
        var run = try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competition, kind: kind,
            roundID: kind == .standings ? RoundID(raw: UUID()) : nil,
            startedAt: at(minute), finishedAt: cls == .accepted ? nil : at(minute + 1),
            outcome: outcome, error: cls == .failed ? "Application.FederationError.transportFailure" : nil)
        run.skipped = skipped.map { IngestionSkip(reason: $0, detail: "dato") }
        return run
    }

    static func withFixture(
        _ slug: String, _ body: @escaping @Sendable (Fixture, TenantFixture) async throws -> Void
    ) async throws {
        try await IngestionPersistenceTests.withTenant(slug) { tenant in
            let s = try Season(
                id: SeasonID(raw: UUID()), label: try SeasonLabel("2026/27"),
                federationSeasonID: "22", createdAt: Date(), updatedAt: Date())
            let t = try Season(
                id: SeasonID(raw: UUID()), label: try SeasonLabel("2025/26"),
                federationSeasonID: "21", createdAt: Date(), updatedAt: Date())
            let (c1, c2, c3) = (CompetitionID(raw: UUID()), CompetitionID(raw: UUID()), CompetitionID(raw: UUID()))
            var runs: [Seeded] = []
            func add(_ competition: CompetitionID, _ kind: IngestionKind, _ minute: Double, _ cls: Class,
                     _ skipped: [IngestionSkip.Reason] = []) throws {
                runs.append(Seeded(
                    run: try run(competition, kind, at: minute, cls, skipped: skipped),
                    seasonIsS: competition != c3, cls: cls))
            }
            try add(c1, .calendar, 0, .failed)
            try add(c2, .calendar, 1, .succeeded)
            try add(c1, .scorers, 2, .succeeded)
            try add(c2, .calendar, 3, .failed)
            try add(c1, .scorers, 4, .warning, [.missingMatchDate, .duplicateClubName])
            try add(c2, .scorers, 5, .warning, [.unidentifiedTeam])
            try add(c1, .calendar, 6, .accepted)
            try add(c2, .scorers, 7, .succeeded)
            try add(c2, .matchReports, 7, .succeeded)
            try add(c1, .matchReports, 8, .succeeded, [.missingMatchDate])
            try add(c2, .matchReports, 9, .failed)
            try add(c3, .calendar, 10, .failed)
            let fixture = Fixture(s: s.id, t: t.id, c1: c1, c2: c2, c3: c3, runs: runs)
            let seeded = runs
            try await tenant.scope { r in
                try await r.seasons.save(s)
                try await r.seasons.save(t)
                for (index, (id, season)) in [(c1, s.id), (c2, s.id), (c3, t.id)].enumerated() {
                    try await r.competitions.save(try Competition(
                        id: id, seasonID: season, modality: .futbol11, gender: .masculino,
                        federationCompetitionID: "2403754\(index)", federationGroupID: "9900\(index)",
                        ageCategory: .cadete, divisionLabel: "Primera", groupLabel: "Grupo \(index)",
                        createdAt: Date(), updatedAt: Date()))
                }
                for one in seeded { try await r.ingestionRuns.record(one.run) }
            }
            try await body(fixture, tenant)
        }
    }

    static func page(_ tenant: TenantFixture, _ request: IngestionRunPageRequest) async throws -> IngestionRunPageResult {
        try await tenant.scope { try await $0.ingestionRuns.page(request) }
    }

    // ── El ámbito y el orden ──

    @Test("Por temporada salen las de todas sus competiciones, de la más nueva a la más antigua, con el id de desempate")
    func seasonScopeInOrder() async throws {
        try await Self.withFixture("page-season") { f, tenant in
            let result = try await Self.page(tenant, .init(seasonID: f.s, perPage: 100))
            #expect(result.runs.map(\.id) == f.expectedInS)
            #expect(result.total == f.expectedInS.count)
        }
    }

    @Test("Cada página sigue a la anterior en el orden de toda la temporada, y total las cuenta todas")
    func pagesFollowTheWholeOrder() async throws {
        try await Self.withFixture("page-pages") { f, tenant in
            var seen: [IngestionRunID] = []
            for number in 1...3 {
                let result = try await Self.page(tenant, .init(seasonID: f.s, page: number, perPage: 4))
                #expect(result.total == f.expectedInS.count, "página \(number)")
                seen += result.runs.map(\.id)
            }
            #expect(seen == f.expectedInS)
        }
    }

    @Test("Al revés, la página 1 trae las más antiguas de toda la temporada, no la página 1 dada la vuelta")
    func ascendingReversesTheWholeOrder() async throws {
        try await Self.withFixture("page-asc") { f, tenant in
            let result = try await Self.page(tenant, .init(seasonID: f.s, ascending: true, page: 1, perPage: 4))
            #expect(result.runs.map(\.id) == Array(f.expectedInS.reversed().prefix(4)))

            // Y la lista entera es la otra dada la vuelta, también en las dos que empezaron a la misma hora: el
            // `id` de desempate cambia de sentido con la fecha.
            let whole = try await Self.page(tenant, .init(seasonID: f.s, ascending: true, perPage: 100))
            #expect(whole.runs.map(\.id) == Array(f.expectedInS.reversed()))
        }
    }

    @Test("Por competición salen solo las suyas; con una temporada que no es la suya, ninguna")
    func competitionScope() async throws {
        try await Self.withFixture("page-competition") { f, tenant in
            let alone = try await Self.page(tenant, .init(competitionID: f.c1, perPage: 100))
            #expect(Set(alone.runs.map(\.competitionID)) == [f.c1])
            #expect(alone.total == f.runs.filter { $0.run.competitionID == f.c1 }.count)

            let mismatched = try await Self.page(tenant, .init(competitionID: f.c1, seasonID: f.t, perPage: 100))
            #expect(mismatched.runs.isEmpty)
            #expect(mismatched.total == 0)
        }
    }

    // ── El filtro por estado ──

    @Test("Cada estado deja las suyas: «Con avisos», solo las que tienen algo para mirar; «Para revisar», fallidas y con avisos",
          arguments: [
              (IngestionRunFilter.failed, [Class.failed]),
              (.accepted, [.accepted]),
              (.warning, [.warning]),
              (.succeeded, [.succeeded]),
              (.review, [.failed, .warning]),
          ])
    func filters(filter: IngestionRunFilter, classes: [Class]) async throws {
        try await Self.withFixture("page-filter-\(filter.rawValue)") { f, tenant in
            let result = try await Self.page(
                tenant, .init(seasonID: f.s, filter: filter, attention: Self.attention, perPage: 100))
            let expected = f.runs.filter { $0.seasonIsS && classes.contains($0.cls) }.map(\.run.id)
            #expect(Set(result.runs.map(\.id)) == Set(expected))
            #expect(result.total == expected.count)
            #expect(result.runs.map(\.id) == f.expectedInS.filter { expected.contains($0) })
        }
    }

    // ── El borrado de las viejas (D-178) ──

    @Test("Se borran las que empezaron antes del límite, de cualquier competición y estado; la del límite justo se queda")
    func deletesOlderRuns() async throws {
        try await Self.withFixture("page-delete") { f, tenant in
            // El límite cae en el minuto 7, donde hay dos: antes hay fallidas, terminadas, con avisos y la pendiente.
            let deleted = try await tenant.scope { try await $0.ingestionRuns.delete(startedBefore: Self.at(7)) }
            let kept = f.runs.map(\.run).filter { $0.startedAt >= Self.at(7) }
            #expect(deleted == f.runs.count - kept.count)

            let left = try await Self.page(tenant, .init(seasonID: f.s, perPage: 100)).runs
                + Self.page(tenant, .init(seasonID: f.t, perPage: 100)).runs
            #expect(Set(left.map(\.id)) == Set(kept.map(\.id)))
        }
    }
}
