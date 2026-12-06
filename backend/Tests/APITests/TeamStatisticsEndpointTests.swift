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

/// `getTeamPerformance` y `getTeamGoalBreakdown` (R10.8): las cifras del equipo de la
/// pestaña Estadísticas. El club de pruebas de la convocatoria, con el Cadete A
/// inscrito en la liga y el marcador del partido jugado puestos por SQL, como los
/// dejan la ingesta y el acta; los goles, por la API.
@Suite("TeamStatistics · §5.1 · el rendimiento y el desglose de goles del equipo, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct TeamStatisticsEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "estadisticasclub"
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

    static func sql(_ app: Application) -> any SQLDatabase { app.db(.control) as! any SQLDatabase }

    /// El Cadete A, inscrito en la liga del partido jugado, que acabó 3-1 en casa.
    static func register(_ app: Application, _ s: A.Seeded) async throws {
        try await sql(app).raw("""
            INSERT INTO \(ident: schema).team_registrations
              (id, team_id, season_id, competition_id, created_at, updated_at)
            SELECT \(bind: UUID()), \(bind: s.cadeteA.raw), \(bind: s.vigente.raw), competition_id, now(), now()
            FROM \(ident: schema).matches WHERE id = \(bind: s.played.raw)
            """).run()
        try await sql(app).raw("""
            UPDATE \(ident: schema).matches SET home_score = 3, away_score = 1, status = 'finalizado'
            WHERE id = \(bind: s.played.raw)
            """).run()
    }

    static func path(_ s: A.Seeded, _ tail: String, team: TeamID? = nil) -> String {
        "/v1/teams/\(team ?? s.cadeteA)/registrations/\(s.vigente)/\(tail)"
    }

    @Test("getTeamPerformance cuenta el partido jugado en total y en casa, con su racha")
    func performance() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.register(app, s)
            try await Self.get(app, Self.path(s, "performance")) { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let body = try A.decode(Components.Schemas.TeamPerformanceResponse.self, response)
                #expect(body.total.played == 1)
                #expect(body.total.won == 1)
                #expect(body.total.drawn == 0)
                #expect(body.total.lost == 0)
                #expect(body.total.goalsFor == 3)
                #expect(body.total.goalsAgainst == 1)
                #expect(body.total.points == 3)
                #expect(body.total.form.map(\.outcome.value1) == [.victoria])
                #expect(body.total.form.first?.roundNumber == 1)
                #expect(body.total.form.first?.matchId == "\(s.played)", "su partido, para ir al acta (D-162)")
                #expect(body.home == body.total)
                #expect(body.away.played == 0)
            }
        }
    }

    @Test("getTeamGoalBreakdown cuenta los marcados y los encajados, con la propia puerta aparte")
    func goalBreakdown() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.register(app, s)
            let goals = [
                #""scoringTeamId": "\#(s.cadeteA)", "zone": "area_chica", "attackSide": "izquierda", "shotSide": "derecha", "playType": "tras_corner""#,
                #""scoringTeamId": "\#(s.cadeteA)""#,
                #""scoringTeamId": "\#(s.rival)", "ownGoal": true, "scorerPlayerId": "\#(s.juan)", "zone": "area_penalti""#,
            ]
            for extra in goals {
                try await Self.send(app, .POST, "/v1/goals", json: #"{"matchId": "\#(s.played)", "# + extra + "}") {
                    (response: TestingHTTPResponse) async throws in
                    #expect(response.status == .created)
                }
            }
            try await Self.get(app, Self.path(s, "goal-breakdown")) { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let body = try A.decode(Components.Schemas.TeamGoalBreakdownResponse.self, response)
                let scored = body.scored.value1
                #expect(scored.total == 2)
                #expect(scored.completed == 1)
                #expect(scored.ownGoals == 0)
                #expect(scored.zone.areaChica.goals == 1)
                #expect(scored.playType.trasCorner.goals == 1)
                #expect(scored.attackSide.value1.izquierda.goals == 1)
                #expect(scored.playsBySide.izquierda.trasCorner == 1)
                #expect(scored.shotSide.value1.centro.goals == 0)
                #expect(scored.zoneByShotSide.areaChica.derecha.goals == 1)
                #expect(scored.zoneByShotSide.areaChica.izquierda.goals == 0)
                #expect(scored.bodyPart.cabeza.goals == 0)
                #expect(scored.assisted == 0)
                // Lo que ningún gol tiene, a cero: nada se cuela en otra casilla.
                #expect(scored.zone.fueraArea.goals == 0)
                #expect([scored.playType.juegoAbierto, scored.playType.faltaDirecta, scored.playType.trasFalta]
                    .allSatisfy { $0.goals == 0 })
                #expect(scored.bodyPart.pieDerecho.goals + scored.bodyPart.pieIzquierdo.goals == 0)
                let right = scored.playsBySide.derecha
                #expect(right.juegoAbierto + right.faltaDirecta + right.trasFalta == 0)
                let conceded = body.conceded.value1
                #expect(conceded.total == 1)
                #expect(conceded.ownGoals == 1)
                #expect(conceded.zone.areaPenalti == .init(goals: 1, ownGoals: 1))
            }
        }
    }

    @Test("un equipo no inscrito en la temporada es 404 TEAM_NOT_REGISTERED; uno que no existe, TEAM_NOT_FOUND",
          arguments: ["performance", "goal-breakdown"])
    func notFound(_ tail: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.get(app, Self.path(s, tail)) { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "TEAM_NOT_REGISTERED")
            }
            try await Self.get(app, Self.path(s, tail, team: TeamID(raw: UUID()))) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "TEAM_NOT_FOUND")
            }
        }
    }

    @Test("un id de la ruta que no es UUID es 400 INVALID_UUID", arguments: ["performance", "goal-breakdown"])
    func invalidUUID(_ tail: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.get(app, "/v1/teams/no-es-uuid/registrations/\(s.vigente)/\(tail)") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .badRequest)
                #expect(try A.code(response) == "INVALID_UUID")
            }
        }
    }
}
