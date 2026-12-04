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

/// `listTeamPlayerStats` y `getPlayerStats` (R10.9): las cifras de la Plantilla y de la
/// ficha. El club de pruebas de la convocatoria, con el Cadete A inscrito en la liga
/// por SQL, como lo deja el enganche; las convocatorias, los goles, las tarjetas y los
/// tramos, por la API.
@Suite("PlayerStatistics · §5.1 · las cifras de cada jugador, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct PlayerStatisticsEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "cifrasclub"
    static var schema: String { "\(A.prefix)\(slug)" }

    static func send(
        _ app: Application, _ method: HTTPMethod, _ path: String, json: String? = nil,
        _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await A.send(app, method, path, json: json, slug: slug, check)
    }

    static func get(
        _ app: Application, _ path: String, _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await send(app, .GET, path, check)
    }

    static func post(_ app: Application, _ path: String, _ json: String) async throws {
        try await send(app, method(path), path, json: json) { (response: TestingHTTPResponse) async throws in
            #expect([.created, .ok].contains(response.status))
        }
    }

    static func method(_ path: String) -> HTTPMethod { path.hasPrefix("/v1/sanction-brackets") ? .PUT : .POST }

    /// El Cadete A inscrito en la liga del partido jugado, con tramos 2 · 4. Juan juega,
    /// marca un gol y ve una amarilla; Pedro figura «Convocado sin minutos» y marca.
    static func seedMatch(_ app: Application, _ s: A.Seeded) async throws {
        let sql = app.db(.control) as! any SQLDatabase
        let competition = try #require(try await sql.raw("""
            SELECT competition_id FROM \(ident: schema).matches WHERE id = \(bind: s.played.raw)
            """).first(decodingColumn: "competition_id", as: UUID.self))
        try await sql.raw("""
            INSERT INTO \(ident: schema).team_registrations
              (id, team_id, season_id, competition_id, created_at, updated_at)
            VALUES (\(bind: UUID()), \(bind: s.cadeteA.raw), \(bind: s.vigente.raw), \(bind: competition), now(), now())
            """).run()
        try await post(app, "/v1/sanction-brackets?competitionId=\(competition)", #"{"thresholds":[2,4]}"#)
        try await post(app, "/v1/appearances", A.appearanceJSON(
            player: s.juan, match: s.played, team: s.cadeteA, status: "jugado", minutes: 60))
        try await post(app, "/v1/appearances", A.appearanceJSON(
            player: s.pedro, match: s.played, team: s.cadeteA, status: "convocado_sin_minutos"))
        for scorer in [s.juan, s.pedro] {
            try await post(app, "/v1/goals", #"{"matchId": "\#(s.played)", "scoringTeamId": "\#(s.cadeteA)", "#
                + #""scorerPlayerId": "\#(scorer)", "zone": "area_chica"}"#)
        }
        try await post(app, "/v1/cards", #"{"playerId": "\#(s.juan)", "matchId": "\#(s.played)", "#
            + #""teamId": "\#(s.cadeteA)", "type": "amarilla"}"#)
    }

    // ── La Plantilla ────────────────────────────────────────────────────────

    @Test("listTeamPlayerStats trae las cifras de cada jugador, con «Sanción a» y los partidos del ⚠")
    func rosterStats() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.seedMatch(app, s)
            try await Self.get(app, "/v1/teams/\(s.cadeteA)/registrations/\(s.vigente)/player-stats") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let rows = try A.decode([Components.Schemas.TeamPlayerStatsResponse].self, response)
                let juan = try #require(rows.first { $0.playerId == "\(s.juan)" })
                #expect((juan.played, juan.benchOnly, juan.goals, juan.ownGoals) == (1, 0, 1, 0))
                #expect((juan.conceded, juan.assists, juan.yellowCards, juan.redCards) == (0, 0, 1, 0))
                #expect(juan.sanction == .init(hasBrackets: true, yellowsLeft: 1))
                #expect(juan.benchGoalMatches.isEmpty)
                let pedro = try #require(rows.first { $0.playerId == "\(s.pedro)" })
                #expect((pedro.played, pedro.benchOnly, pedro.goals) == (0, 1, 1))
                let bench = try #require(pedro.benchGoalMatches.first)
                #expect(bench.matchId == "\(s.played)")
                #expect(bench.date == "2025-10-04")
                #expect(bench.opponentName == "C.D. RIVAL A")
            }
        }
    }

    @Test("un equipo no inscrito en la temporada es 404 TEAM_NOT_REGISTERED")
    func rosterNotRegistered() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.get(app, "/v1/teams/\(s.cadeteA)/registrations/\(s.vigente)/player-stats") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "TEAM_NOT_REGISTERED")
            }
        }
    }

    // ── La ficha ────────────────────────────────────────────────────────────

    @Test("getPlayerStats trae el total, su equipo y sus goles, con «Sanción a»")
    func playerStats() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.seedMatch(app, s)
            try await Self.get(app, "/v1/players/\(s.juan)/stats") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let body = try A.decode(Components.Schemas.PlayerStatsResponse.self, response)
                #expect(body.playerId == "\(s.juan)")
                let total = body.total.value1
                #expect((total.played, total.benchOnly, total.minutes, total.matchesWithMinutes) == (1, 0, 60, 1))
                #expect((total.goals, total.ownGoals, total.conceded, total.everGoalkeeper) == (1, 0, 0, false))
                #expect((total.assists, total.yellowCards, total.redCards) == (0, 1, 0))
                let team = try #require(body.byTeam.first)
                #expect(body.byTeam.count == 1)
                #expect(team.isOwnTeam)
                #expect(team.team.teamId == "\(s.cadeteA)")
                #expect(team.stats == total)
                #expect(body.sanction.hasBrackets)
                #expect(body.sanction.yellowsLeft == 1)
                #expect(body.scored.value1.zone.areaChica.goals == 1)
                #expect(body.conceded.value1.total == 0)
                #expect(body.ownGoals.value1.total == 0)
            }
        }
    }

    @Test("un jugador que no existe es 404 PLAYER_NOT_FOUND; un id que no es UUID, 400 INVALID_UUID")
    func playerNotFound() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.get(app, "/v1/players/\(UUID())/stats") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "PLAYER_NOT_FOUND")
            }
            try await Self.get(app, "/v1/players/no-es-uuid/stats") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .badRequest)
                #expect(try A.code(response) == "INVALID_UUID")
            }
        }
    }
}
