import Application
import Domain
import Fluent
import Foundation
import SQLKit
import Testing
import Vapor

@testable import App
import TestSupport
@testable import Persistence
@testable import Tenancy

/// Nivel 3 (§8.1): la tabla de las ausencias (R8.5, la migración 28ª) y lo que solo la
/// base puede sostener: **una sin vuelta real de cada tipo por jugador**, sin contar
/// las borradas (`D-39`, precisado en R8.2), y los `CHECK` de las fechas, el tipo y el
/// comentario, que protegen la tabla de los *scripts* (`D-28`). Se atacan con SQL
/// crudo, como lo haría un *script*: el repositorio llega con sus operaciones (R8.6).
@Suite("Absence · D-39, D-141 · la tabla de las ausencias y sus reglas",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct AbsenceSchemaTests {

    static let prefix = "test_absence_"

    /// Un club con un jugador en la plantilla de su equipo, en 2025/26.
    struct Fixture: Sendable {
        let tenant: TenantFixture
        let player: UUID

        var schema: String { tenant.schema }
        var sql: any SQLDatabase { tenant.raw }

        func absence(type: String = "lesion", start: String = "2025-11-10",
                     expected: String? = nil, actual: String? = nil,
                     comment: String? = nil, deleted: Bool = false) async throws {
            try await sql.raw("""
                INSERT INTO \(ident: schema).absences
                  (id, player_id, type, start_date, expected_return_date, actual_return_date, comment, deleted_at)
                VALUES (\(bind: UUID()), \(bind: player), \(bind: type), \(bind: start)::date,
                        \(bind: expected)::date, \(bind: actual)::date, \(bind: comment),
                        \(unsafeRaw: deleted ? "now()" : "NULL"))
                """).run()
        }
    }

    static func withFixture(
        _ slug: String, _ body: @escaping @Sendable (Fixture) async throws -> Void
    ) async throws {
        try await TestEnvironment.withApp { app in
            try await TestEnvironment.dropClubs([slug], schemaPrefix: prefix, on: app)
            try await TestEnvironment.provisionClub(
                slug, federation: .rffm, schemaPrefix: prefix, on: app)
            let tenant = TenantFixture(app: app, slug: slug, schema: "\(prefix)\(slug)")
            let sql = tenant.raw
            let schema = tenant.schema

            let (season, competition, round, club) = (UUID(), UUID(), UUID(), UUID())
            let (own, rival, match) = (UUID(), UUID(), UUID())
            try await sql.raw("""
                INSERT INTO \(ident: schema).seasons (id, label, start_date, end_date)
                VALUES (\(bind: season), '2025/26', '2025-07-01', '2026-06-30')
                """).run()
            try await sql.raw("""
                INSERT INTO \(ident: schema).competitions (id, season_id, modality, gender, age_category,
                    federation_competition_id, federation_group_id, division_label, group_label)
                VALUES (\(bind: competition), \(bind: season), 'futbol_11', 'masculino', 'cadete',
                    '1', '2', 'Primera', 'Grupo 1')
                """).run()
            try await sql.raw("""
                INSERT INTO \(ident: schema).rounds (id, competition_id, number, start_date, end_date)
                VALUES (\(bind: round), \(bind: competition), 1, '2025-09-13', '2025-09-14')
                """).run()
            try await sql.raw("""
                INSERT INTO \(ident: schema).opponent_clubs (id, name, short_name, slug)
                VALUES (\(bind: club), 'C.D. LOS ALMENDROS', 'Los Almendros', 'cd-los-almendros')
                """).run()
            try await sql.raw("""
                INSERT INTO \(ident: schema).teams (id, opponent_club_id, season_id, category, letter, gender, modality)
                VALUES (\(bind: own), NULL, NULL, 'cadete', 'A', 'masculino', 'futbol_11'),
                       (\(bind: rival), \(bind: club), \(bind: season), 'cadete', 'B', 'masculino', 'futbol_11')
                """).run()
            try await sql.raw("""
                INSERT INTO \(ident: schema).matches (id, competition_id, round_id, match_date, home_team_id, away_team_id, status)
                VALUES (\(bind: match), \(bind: competition), \(bind: round), '2025-09-13', \(bind: own), \(bind: rival), 'finalizado')
                """).run()

            func player(_ name: String) async throws -> UUID {
                let (profile, row) = (UUID(), UUID())
                try await sql.raw("""
                    INSERT INTO \(ident: schema).player_profiles (id, full_name) VALUES (\(bind: profile), \(bind: name))
                    """).run()
                try await sql.raw("""
                    INSERT INTO \(ident: schema).players (id, profile_id, team_id, season_id)
                    VALUES (\(bind: row), \(bind: profile), \(bind: own), \(bind: season))
                    """).run()
                return row
            }
            let fixture = Fixture(tenant: tenant, player: try await player("JUAN GARCÍA"))

            try await body(fixture)
            try await TestEnvironment.dropClubs([slug], schemaPrefix: prefix, on: app)
        }
    }

    static func isUniqueViolation(_ error: any Error, index: String) -> Bool {
        let text = String(reflecting: error)
        return text.contains("23505") && text.contains(index)
    }

    static func isCheckViolation(_ error: any Error, check: String) -> Bool {
        let text = String(reflecting: error)
        return text.contains("23514") && text.contains(check)
    }

    // ── Una sin vuelta real de cada tipo (D-39) ─────────────────────────────

    @Test("un jugador no tiene dos ausencias del mismo tipo sin vuelta real (D-39)")
    func oneOpenAbsencePerType() async throws {
        try await Self.withFixture("open-same") { f in
            try await f.absence()
            await #expect {
                try await f.absence(start: "2025-12-01")
            } throws: { Self.isUniqueViolation($0, index: "uq_absences_open") }
        }
    }

    @Test("de tipos distintos, sí: lesionado y sancionado a la vez (D-39)")
    func openAbsencesOfDifferentTypes() async throws {
        try await Self.withFixture("open-types") { f in
            try await f.absence(type: "lesion")
            try await f.absence(type: "sancion")
        }
    }

    @Test("con la vuelta real apuntada, aunque sea futura, no cuenta (D-142, punto 3)")
    func aReturnedAbsenceDoesNotCount() async throws {
        try await Self.withFixture("open-returned") { f in
            try await f.absence(actual: "2099-01-01")
            try await f.absence(start: "2025-12-01")
        }
    }

    @Test("la borrada no cuenta (D-39, precisado en R8.2)")
    func aDeletedAbsenceDoesNotCount() async throws {
        try await Self.withFixture("open-deleted") { f in
            try await f.absence(deleted: true)
            try await f.absence(start: "2025-12-01")
        }
    }

    // ── Los CHECK ───────────────────────────────────────────────────────────

    @Test("el tipo, de los cuatro del catálogo")
    func typeIsOneOfTheCatalogue() async throws {
        try await Self.withFixture("chk-type") { f in
            await #expect {
                try await f.absence(type: "vacaciones")
            } throws: { Self.isCheckViolation($0, check: "chk_absences_type") }
        }
    }

    @Test("una vuelta anterior al inicio no entra", arguments: [
        ("2025-11-09", nil, "chk_absences_expected_return"),
        (nil, "2025-11-09", "chk_absences_actual_return"),
    ] as [(String?, String?, String)])
    func returnsNotBeforeTheStart(_ expected: String?, _ actual: String?, _ check: String) async throws {
        try await Self.withFixture("chk-dates") { f in
            await #expect {
                try await f.absence(expected: expected, actual: actual)
            } throws: { Self.isCheckViolation($0, check: check) }
        }
    }

    @Test("las vueltas el mismo día del inicio sí entran")
    func returnsOnTheStartDay() async throws {
        try await Self.withFixture("chk-same-day") { f in
            try await f.absence(expected: "2025-11-10", actual: "2025-11-10")
        }
    }

    /// El tope de verdad lo pone el VO, en caracteres que se ven (500, `D-172`); la base, que cuenta puntos de código,
    /// guarda uno de seguridad amplio: 500 banderas son 1.000 puntos y tienen que caber.
    @Test("el comentario, de 1 a 2.000 puntos de código (D-141, D-172)", arguments: [
        ("", false), (String(repeating: "🇪🇸", count: 500), true), (String(repeating: "a", count: 2_000), true),
        (String(repeating: "a", count: 2_001), false),
    ])
    func commentLength(_ comment: String, _ fits: Bool) async throws {
        try await Self.withFixture("chk-comment") { f in
            if fits {
                try await f.absence(comment: comment)
            } else {
                await #expect {
                    try await f.absence(comment: comment)
                } throws: { Self.isCheckViolation($0, check: "chk_absences_comment") }
            }
        }
    }
}
