import Domain
import Foundation
import SQLKit
import Testing
import Vapor

@testable import App
import TestSupport
@testable import Persistence
@testable import Tenancy

/// Nivel 3 (§8.1): la tabla de los tramos de sanción (R9.7, la migración 29ª) y lo
/// que solo la base puede sostener (§3.5): **un tramo por posición** en cada
/// competición, y `yellow_from ≤ yellow_to`, la invariante de `SanctionBracket`
/// bajada al esquema. La contigüidad entre filas no se expresa en SQL: la hace
/// irrepresentable el `PUT` de los umbrales (`D-51`). Se atacan con SQL crudo, como
/// lo haría un *script* (`D-28`).
@Suite("SanctionBracket · D-50 · la tabla de los tramos y sus reglas",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct SanctionBracketSchemaTests {

    static let prefix = "test_bracket_"

    struct Fixture: Sendable {
        let tenant: TenantFixture
        let competition: UUID

        var schema: String { tenant.schema }
        var sql: any SQLDatabase { tenant.raw }

        func bracket(seq: Int = 1, from: Int = 0, to: Int = 5) async throws {
            try await sql.raw("""
                INSERT INTO \(ident: schema).competition_sanction_brackets
                  (id, competition_id, seq, yellow_from, yellow_to)
                VALUES (\(bind: UUID()), \(bind: competition), \(bind: seq), \(bind: from), \(bind: to))
                """).run()
        }

        func count() async throws -> Int {
            try await sql.raw("""
                SELECT count(*) AS n FROM \(ident: schema).competition_sanction_brackets
                """).first(decodingColumn: "n", as: Int.self) ?? -1
        }
    }

    static func withFixture(
        _ slug: String, _ body: @escaping @Sendable (Fixture) async throws -> Void
    ) async throws {
        try await TestEnvironment.withApp { app in
            try await TestEnvironment.dropClubs([slug], schemaPrefix: prefix, on: app)
            try await TestEnvironment.provisionClub(slug, federation: .rffm, schemaPrefix: prefix, on: app)
            let tenant = TenantFixture(app: app, slug: slug, schema: "\(prefix)\(slug)")
            let (season, competition) = (UUID(), UUID())
            try await tenant.raw.raw("""
                INSERT INTO \(ident: tenant.schema).seasons (id, label, start_date, end_date)
                VALUES (\(bind: season), '2025/26', '2025-07-01', '2026-06-30')
                """).run()
            try await tenant.raw.raw("""
                INSERT INTO \(ident: tenant.schema).competitions (id, season_id, modality, gender, age_category,
                    federation_competition_id, federation_group_id, division_label, group_label)
                VALUES (\(bind: competition), \(bind: season), 'futbol_11', 'masculino', 'cadete',
                    '1', '2', 'Primera', 'Grupo 1')
                """).run()

            try await body(Fixture(tenant: tenant, competition: competition))
            try await TestEnvironment.dropClubs([slug], schemaPrefix: prefix, on: app)
        }
    }

    static func violates(_ error: any Error, _ sqlState: String, _ name: String) -> Bool {
        let text = String(reflecting: error)
        return text.contains(sqlState) && text.contains(name)
    }

    @Test("una competición no tiene dos tramos en la misma posición (§3.5)")
    func oneBracketPerPosition() async throws {
        try await Self.withFixture("seq-unique") { f in
            try await f.bracket(seq: 1, from: 0, to: 5)
            await #expect {
                try await f.bracket(seq: 1, from: 6, to: 10)
            } throws: { Self.violates($0, "23505", "uq_competition_sanction_brackets_seq") }
        }
    }

    @Test("un tramo de una sola amarilla entra: yellow_from igual a yellow_to")
    func aOneYellowBracketIsValid() async throws {
        try await Self.withFixture("one-yellow") { f in
            try await f.bracket(seq: 1, from: 6, to: 6)
            #expect(try await f.count() == 1)
        }
    }

    @Test("un tramo que acaba antes de empezar no entra (§3.5)")
    func fromNotAfterTo() async throws {
        try await Self.withFixture("chk-range") { f in
            await #expect {
                try await f.bracket(seq: 1, from: 6, to: 5)
            } throws: { Self.violates($0, "23514", "chk_competition_sanction_brackets_range") }
        }
    }

    @Test("ni la posición 0, ni una amarilla negativa", arguments: [
        (0, 0, "chk_competition_sanction_brackets_seq"),
        (1, -1, "chk_competition_sanction_brackets_range"),
    ])
    func positionFromOneAndNoNegativeYellows(_ seq: Int, _ from: Int, _ check: String) async throws {
        try await Self.withFixture("chk-lower") { f in
            await #expect {
                try await f.bracket(seq: seq, from: from, to: 5)
            } throws: { Self.violates($0, "23514", check) }
        }
    }

    @Test("borrar la competición se lleva sus tramos")
    func deletingTheCompetitionDeletesItsBrackets() async throws {
        try await Self.withFixture("cascade") { f in
            try await f.bracket()
            try await f.sql.raw("""
                DELETE FROM \(ident: f.schema).competitions WHERE id = \(bind: f.competition)
                """).run()
            #expect(try await f.count() == 0)
        }
    }
}
