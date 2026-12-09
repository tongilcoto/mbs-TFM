import APIContract
import Application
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

/// Nivel 4 (§8.1): los cambios del directo (AD.4a, D-169). Los casos de uso están probados en el nivel 2; aquí, **el
/// borde**, contra Postgres: cada ruta, cada campo de la respuesta y cada error con su estado y su código. El club es el
/// de `AppearanceEndpointTests`, en su propio *schema*: Juan titular con «Jugado», Pedro en el banquillo.
@Suite("Substitutions · AD.4a · los cambios del directo, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct SubstitutionEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "cambiosclub"

    static func send(
        _ app: Application, _ method: HTTPMethod, _ path: String, json: String? = nil,
        _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await A.send(app, method, path, json: json, slug: slug, check)
    }

    /// Juan, titular con «Jugado» (`D-170`); Pedro, «Convocado sin minutos».
    static func lineup(_ app: Application, _ s: A.Seeded) async throws {
        for (player, status, starter) in [(s.juan, "jugado", true), (s.pedro, "convocado_sin_minutos", false)] {
            try await send(app, .POST, "/v1/appearances",
                           json: A.appearanceJSON(player: player, match: s.played, team: s.cadeteA, status: status,
                                                  starter: starter)) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .created)
            }
        }
    }

    static func changeJSON(_ s: A.Seeded, id: String? = nil, minute: Int = 27,
                           out: PlayerID? = nil, in player: PlayerID? = nil) -> String {
        let idField = id.map { #""id": "\#($0)", "# } ?? ""
        return "{" + idField + #""matchId": "\#(s.played)", "teamId": "\#(s.cadeteA)", "minute": \#(minute), "#
            + #""playersOut": ["\#(out ?? s.juan)"], "playersIn": ["\#(player ?? s.pedro)"]}"#
    }

    /// `D-173` (auditoría 003, H-137).
    @Test("el id de un cambio con otro equipo es 409 ID_ALREADY_USED (D-173)")
    func aReusedIdIsAClash() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.lineup(app, s)
            let id = UUID().uuidString.lowercased()
            try await Self.send(app, .POST, "/v1/substitutions", json: Self.changeJSON(s, id: id)) { _ in }
            let other = Self.changeJSON(s, id: id).replacingOccurrences(of: "\(s.cadeteA)", with: "\(s.rival)")
            try await Self.send(app, .POST, "/v1/substitutions", json: other) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .conflict)
                #expect(try JSONDecoder().decode(Components.Schemas.Problem.self, from: Data(response.body.readableBytesView)).code == .ID_ALREADY_USED)
            }
        }
    }

    @Test("POST apunta el cambio con el id del móvil (201, y 200 al reenviarlo); GET lo lista; el que entra, «Jugado»")
    func createAndList() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.lineup(app, s)
            let id = UUID().uuidString.lowercased()
            for expected in [HTTPStatus.created, .ok] {
                try await Self.send(app, .POST, "/v1/substitutions", json: Self.changeJSON(s, id: id)) {
                    (response: TestingHTTPResponse) async throws in
                    #expect(response.status == expected)
                    let change = try A.decode(Components.Schemas.SubstitutionResponse.self, response)
                    #expect(change.id.lowercased() == id)
                    #expect(change.matchId == "\(s.played)")
                    #expect(change.teamId == "\(s.cadeteA)")
                    #expect(change.minute == 27)
                    #expect(change.playersOut == ["\(s.juan)"])
                    #expect(change.playersIn == ["\(s.pedro)"])
                }
            }
            try await Self.send(app, .GET, "/v1/substitutions?matchId=\(s.played)") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                #expect(try A.decode([Components.Schemas.SubstitutionResponse].self, response).count == 1)
            }
            try await Self.send(app, .GET, "/v1/appearances?matchId=\(s.played)") {
                (response: TestingHTTPResponse) async throws in
                let rows = try A.decode([Components.Schemas.AppearanceResponse].self, response)
                #expect(rows.first { $0.playerId == "\(s.pedro)" }?.status == .jugado)
            }
        }
    }

    @Test("PUT corrige el minuto; DELETE lo deshace (204), y otra vez es 404 SUBSTITUTION_NOT_FOUND")
    func correctAndUndo() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.lineup(app, s)
            let id = UUID().uuidString.lowercased()
            try await Self.send(app, .POST, "/v1/substitutions", json: Self.changeJSON(s, id: id)) { _ in }
            try await Self.send(app, .PUT, "/v1/substitutions/\(id)", json: #"{"minute": 29}"#) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                #expect(try A.decode(Components.Schemas.SubstitutionResponse.self, response).minute == 29)
            }
            try await Self.send(app, .DELETE, "/v1/substitutions/\(id)") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .noContent)
            }
            for path in ["/v1/substitutions/\(id)", "/v1/substitutions/x"] {
                try await Self.send(app, .DELETE, path) { (response: TestingHTTPResponse) async throws in
                    #expect(response.status == .notFound)
                    #expect(try A.code(response) == "SUBSTITUTION_NOT_FOUND")
                }
            }
        }
    }

    @Test("el que sale tiene que estar en el campo: 422 INVALID_VALUE")
    func whoLeavesMustBeOnTheField() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.lineup(app, s)
            try await Self.send(app, .POST, "/v1/substitutions", json: Self.changeJSON(s, out: s.pedro, in: s.juan)) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .unprocessableEntity)
                #expect(try A.code(response) == "INVALID_VALUE")
            }
        }
    }

    @Test("los cambios de un partido entre rivales: 404 MATCH_NOT_FOUND (D-130)")
    func listOfARivalsMatch() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.send(app, .GET, "/v1/substitutions?matchId=\(s.rivals)") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "MATCH_NOT_FOUND")
            }
        }
    }

    @Test("al pulsar «Fin partido», los minutos de cada uno en su convocatoria (AD.4b, D-169)")
    func minutesAtTheEnd() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.lineup(app, s)
            try await Self.send(app, .POST, "/v1/substitutions", json: Self.changeJSON(s)) { _ in }
            for mark in ["first_half_start", "first_half_end", "second_half_start", "second_half_end"] {
                try await Self.send(app, .PUT, "/v1/matches/\(s.played)/clock/\(mark)",
                                    json: #"{"at": "2025-10-04T17:00:00Z"}"#) { (response: TestingHTTPResponse) async throws in
                    #expect(response.status == .ok, "\(mark)")
                }
            }
            // Cadete de la RFFM: 80 minutos en el fichero del repositorio (D-159).
            try await Self.send(app, .GET, "/v1/appearances?matchId=\(s.played)") {
                (response: TestingHTTPResponse) async throws in
                let rows = try A.decode([Components.Schemas.AppearanceResponse].self, response)
                #expect(rows.first { $0.playerId == "\(s.juan)" }?.minutes == 27)
                #expect(rows.first { $0.playerId == "\(s.pedro)" }?.minutes == 53)
            }
        }
    }
}
