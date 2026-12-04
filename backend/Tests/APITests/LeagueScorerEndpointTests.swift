import APIContract
import Domain
import Fluent
import Foundation
import SQLKit
import Testing
import Vapor
import VaporTesting
@testable import App
import TestSupport
@testable import Tenancy

/// `listLeagueScorers` (R10.7): el ranking con el puesto siempre (`D-156`) y el
/// jugador del club en las filas que el conector reconoce (`D-157`). Los goleadores
/// los escribe la ingesta; aquí, por SQL, como los deja ella.
@Suite("LeagueScorers · §5.1 · el ranking de goleadores, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct LeagueScorerEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "goleadoresclub"
    static var schema: String { "\(A.prefix)\(slug)" }

    static func send(
        _ app: Application, _ path: String,
        _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await A.send(app, .GET, path, json: nil, slug: slug, check)
    }

    static func sql(_ app: Application) -> any SQLDatabase { app.db(.control) as! any SQLDatabase }

    /// La competición del partido jugado, y sus goleadores como los deja la ingesta:
    /// sin puesto, con dos empatados, y uno con el código del perfil de Juan.
    static func seedRanking(_ app: Application, _ s: A.Seeded) async throws -> UUID {
        let competition = try #require(try await sql(app).raw("""
            SELECT competition_id FROM \(ident: schema).matches WHERE id = \(bind: s.played.raw)
            """).first(decodingColumn: "competition_id", as: UUID.self))
        try await sql(app).raw("""
            UPDATE \(ident: schema).player_profiles SET federation_player_id = '555'
            WHERE id = (SELECT profile_id FROM \(ident: schema).players WHERE id = \(bind: s.juan.raw))
            """).run()
        for (code, name, goals) in [("100", "UNO, RIVAL", 12), ("200", "DOS, RIVAL", 11),
                                    ("555", "GARCIA, JUAN", 11), ("300", "TRES, RIVAL", 10)] {
            try await sql(app).raw("""
                INSERT INTO \(ident: schema).league_scorers
                  (id, competition_id, federation_player_id, full_name, team_label, goals, created_at, updated_at)
                VALUES (\(bind: UUID()), \(bind: competition), \(bind: code), \(bind: name), 'EQUIPO', \(bind: goals),
                        now(), now())
                """).run()
        }
        return competition
    }

    @Test("listLeagueScorers trae el ranking con el puesto sacado de los goles y el jugador del club (D-156, D-157)")
    func rankingWithPositionsAndClubPlayer() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let competition = try await Self.seedRanking(app, s)
            try await Self.send(app, "/v1/league-scorers?competitionId=\(competition)") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let page = try A.decode(Operations.listLeagueScorers.Output.Ok.Body.jsonPayload.self, response)
                #expect(page.value1.total == 4)
                let rows = page.value2.data
                #expect(rows.map(\.goals) == [12, 11, 11, 10])
                #expect(rows.map(\.rank) == [1, 2, 2, 4])
                #expect(rows.first { $0.fullName == "GARCIA, JUAN" }?.playerId == "\(s.juan)")
                #expect(rows.filter { $0.playerId != nil }.count == 1, "un rival no es jugador del club")
                #expect(rows.allSatisfy { $0.teamLabel == "EQUIPO" }, "el equipo, como lo publica la federación")
            }
        }
    }

    @Test("una página de en medio conserva el puesto de todo el ranking")
    func pagesKeepTheWholeRankingPosition() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let competition = try await Self.seedRanking(app, s)
            try await Self.send(app, "/v1/league-scorers?competitionId=\(competition)&page=2&perPage=2") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let page = try A.decode(Operations.listLeagueScorers.Output.Ok.Body.jsonPayload.self, response)
                #expect(page.value2.data.map(\.rank) == [2, 4])
            }
        }
    }

    @Test("una competición sin goleadores es una página vacía; la que no existe, 404 COMPETITION_NOT_FOUND")
    func emptyAndNotFound() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let competition = try #require(try await Self.sql(app).raw("""
                SELECT competition_id FROM \(ident: Self.schema).matches WHERE id = \(bind: s.played.raw)
                """).first(decodingColumn: "competition_id", as: UUID.self))
            try await Self.send(app, "/v1/league-scorers?competitionId=\(competition)") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let page = try A.decode(Operations.listLeagueScorers.Output.Ok.Body.jsonPayload.self, response)
                #expect(page.value2.data.isEmpty)
            }
            try await Self.send(app, "/v1/league-scorers?competitionId=\(UUID())") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "COMPETITION_NOT_FOUND")
            }
        }
    }

    @Test("un competitionId que no es UUID es 400 INVALID_UUID")
    func invalidUUID() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.send(app, "/v1/league-scorers?competitionId=no-es-uuid") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .badRequest)
                #expect(try A.code(response) == "INVALID_UUID")
            }
        }
    }
}
