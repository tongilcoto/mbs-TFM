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

/// `listSanctionNotices` (R10.10) y la marca `cardCheck` de las sanciones ligadas a su
/// tarjeta (`D-154`, `D-155`). El club de pruebas de la convocatoria: un solo partido
/// jugado, así que el umbral de la prueba es la 1.ª amarilla. Las tarjetas, los tramos
/// y las sanciones, por la API.
@Suite("SanctionNotices · §5.1 · los avisos de sanción, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct SanctionNoticeEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "avisosclub"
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

    static func competition(_ app: Application, _ s: A.Seeded) async throws -> UUID {
        try #require(try await (app.db(.control) as! any SQLDatabase).raw("""
            SELECT competition_id FROM \(ident: schema).matches WHERE id = \(bind: s.played.raw)
            """).first(decodingColumn: "competition_id", as: UUID.self))
    }

    static func brackets(_ app: Application, _ s: A.Seeded, _ thresholds: String) async throws {
        try await send(app, .PUT, "/v1/sanction-brackets?competitionId=\(try await competition(app, s))",
                       json: #"{"thresholds":\#(thresholds)}"#) { (response: TestingHTTPResponse) async throws in
            #expect(response.status == .ok)
        }
    }

    static func card(_ app: Application, _ s: A.Seeded, _ player: PlayerID, _ type: String) async throws -> String {
        let box = A.Box()
        try await send(app, .POST, "/v1/cards", json: #"{"playerId": "\#(player)", "matchId": "\#(s.played)", "#
            + #""teamId": "\#(s.cadeteA)", "type": "\#(type)"}"#) { (response: TestingHTTPResponse) async throws in
            #expect(response.status == .created)
            box.id = try A.decode(Components.Schemas.CardResponse.self, response).id
        }
        return box.id
    }

    static func notices(_ app: Application, _ query: String) async throws -> [Components.Schemas.SanctionNoticeResponse] {
        let box = NoticesBox()
        try await get(app, "/v1/sanction-notices?\(query)") { (response: TestingHTTPResponse) async throws in
            #expect(response.status == .ok)
            box.notices = try A.decode([Components.Schemas.SanctionNoticeResponse].self, response)
        }
        return box.notices
    }

    final class NoticesBox: @unchecked Sendable { var notices: [Components.Schemas.SanctionNoticeResponse] = [] }

    /// Una sanción apuntada desde el aviso de esa tarjeta.
    static func sanction(_ app: Application, _ s: A.Seeded, card: String) async throws
        -> Components.Schemas.AbsenceResponse
    {
        let box = AbsenceEndpointTests.ResponseBox()
        try await send(app, .POST, "/v1/absences", json: #"{"playerId": "\#(s.juan)", "type": "sancion", "#
            + #""startDate": "2025-10-05", "cardId": "\#(card)"}"#) { (response: TestingHTTPResponse) async throws in
            #expect(response.status == .created)
            box.absence = try A.decode(Components.Schemas.AbsenceResponse.self, response)
        }
        return try #require(box.absence)
    }

    // ── Los avisos ──────────────────────────────────────────────────────────

    @Test("los avisos del partido: la amarilla del umbral y la roja, con su motivo, su rival y 1 partido")
    func noticesOfAMatch() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.brackets(app, s, "[1, 3]")
            let yellow = try await Self.card(app, s, s.juan, "amarilla")
            let red = try await Self.card(app, s, s.pedro, "roja")
            let notices = try await Self.notices(app, "matchId=\(s.played)")
            #expect(notices.count == 2)
            let byYellow = try #require(notices.first { $0.cardId == yellow })
            #expect(byYellow.reason == .acumulacion_amarillas)
            #expect(byYellow.yellowNumber == 1)
            #expect(byYellow.playerId == "\(s.juan)")
            #expect(byYellow.matchId == "\(s.played)")
            #expect(byYellow.matchDate == "2025-10-04")
            #expect(byYellow.opponentName == "C.D. RIVAL A")
            #expect(byYellow.proposedMatches == 1)
            let byRed = try #require(notices.first { $0.cardId == red })
            #expect(byRed.reason == .roja_directa)
            #expect(byRed.yellowNumber == nil)
        }
    }

    @Test("sin tramos, una amarilla no tiene aviso; la roja, sí (D-10)")
    func noBracketsOnlyReds() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            _ = try await Self.card(app, s, s.juan, "amarilla")
            let red = try await Self.card(app, s, s.pedro, "roja")
            #expect(try await Self.notices(app, "matchId=\(s.played)").map(\.cardId) == [red])
        }
    }

    @Test("una sanción ligada a la tarjeta apaga su aviso, y está vigente (D-154)")
    func linkedSanctionTurnsTheNoticeOff() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.brackets(app, s, "[1]")
            let yellow = try await Self.card(app, s, s.juan, "amarilla")
            #expect(try await Self.notices(app, "playerId=\(s.juan)").map(\.cardId) == [yellow])
            let absence = try await Self.sanction(app, s, card: yellow)
            #expect(absence.cardCheck == .vigente)
            #expect(try await Self.notices(app, "playerId=\(s.juan)").isEmpty)
        }
    }

    // ── La sanción que ya no cuadra ─────────────────────────────────────────

    @Test("si se borra su tarjeta, la sanción lo dice: tarjeta_borrada (D-154)")
    func deletedCard() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.brackets(app, s, "[1]")
            let yellow = try await Self.card(app, s, s.juan, "amarilla")
            let absence = try await Self.sanction(app, s, card: yellow)
            try await Self.send(app, .DELETE, "/v1/cards/\(yellow)") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .noContent)
            }
            try await Self.get(app, "/v1/absences/\(absence.id)") { (response: TestingHTTPResponse) async throws in
                #expect(try A.decode(Components.Schemas.AbsenceResponse.self, response).cardCheck == .tarjeta_borrada)
            }
        }
    }

    @Test("si los tramos cambian y su amarilla ya no llega a un umbral, la sanción lo dice: ya_no_sanciona (D-51)")
    func bracketsChanged() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.brackets(app, s, "[1]")
            let yellow = try await Self.card(app, s, s.juan, "amarilla")
            _ = try await Self.sanction(app, s, card: yellow)
            try await Self.brackets(app, s, "[2]")
            try await Self.get(app, "/v1/absences?playerId=\(s.juan)") { (response: TestingHTTPResponse) async throws in
                let absences = try A.decode([Components.Schemas.AbsenceResponse].self, response)
                #expect(absences.map(\.cardCheck) == [.ya_no_sanciona])
            }
        }
    }

    // ── El ámbito ───────────────────────────────────────────────────────────

    @Test("sin ámbito, o con los dos, es 400 BAD_REQUEST", arguments: ["", "matchId=X&playerId=Y"])
    func scope(_ query: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let filled = query.replacingOccurrences(of: "X", with: "\(s.played)")
                .replacingOccurrences(of: "Y", with: "\(s.juan)")
            try await Self.get(app, "/v1/sanction-notices?\(filled)") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .badRequest)
                #expect(try A.code(response) == "BAD_REQUEST")
            }
        }
    }

    @Test("el partido o el jugador que no existen son 404, con su código", arguments: [
        ("matchId", "MATCH_NOT_FOUND"), ("playerId", "PLAYER_NOT_FOUND"),
    ])
    func notFound(_ field: String, _ code: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.get(app, "/v1/sanction-notices?\(field)=\(UUID())") {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == code)
            }
        }
    }
}
