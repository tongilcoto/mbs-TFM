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

/// Nivel 4 (§8.1): las operaciones de las ausencias (R8.6 a R8.8), **por HTTP y contra
/// Postgres**: cada ruta, cada campo de la respuesta y cada error con su estado y su
/// código. Las reglas de las fechas están probadas en el nivel 1 (`AbsenceTests`) y
/// las de la tabla en el 3 (`AbsenceSchemaTests`). El club es el de
/// `AppearanceEndpointTests`, en su propio *schema*: hoy es el 4 de octubre de 2025, en
/// la temporada 2025/26; Luis es de la 2024/25 (pasada) y Raúl de la 2023/24
/// (archivada).
@Suite("Absences · §5.1 · apuntar y leer una ausencia, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct AbsenceEndpointTests {
    typealias A = AppearanceEndpointTests
    static let slug = "ausenciasclub"

    static func send(
        _ app: Application, _ method: HTTPMethod, _ path: String, json: String? = nil,
        _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await A.send(app, method, path, json: json, slug: slug, check)
    }

    static func absenceJSON(_ s: A.Seeded, player: PlayerID? = nil, type: String = "lesion",
                            start: String = "2025-10-01", extra: String = "") -> String {
        let base = #""playerId": "\#(player ?? s.juan)", "type": "\#(type)", "startDate": "\#(start)""#
        return "{" + base + (extra.isEmpty ? "" : ", \(extra)") + "}"
    }

    static func create(_ app: Application, _ json: String) async throws -> Components.Schemas.AbsenceResponse {
        let box = ResponseBox()
        try await send(app, .POST, "/v1/absences", json: json) { (response: TestingHTTPResponse) async throws in
            #expect(response.status == .created)
            box.absence = try A.decode(Components.Schemas.AbsenceResponse.self, response)
        }
        return try #require(box.absence)
    }

    final class ResponseBox: @unchecked Sendable { var absence: Components.Schemas.AbsenceResponse? }

    // ── Apuntar ─────────────────────────────────────────────────────────────

    @Test("createAbsence responde 201 con cada campo de la ausencia")
    func createReturnsEveryField() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let absence = try await Self.create(app, Self.absenceJSON(
                s, extra: #""expectedReturnDate": "2025-10-20", "comment": "  esguince de tobillo  ""#))
            #expect(absence.playerId == "\(s.juan)")
            #expect(absence._type == .lesion)
            #expect(absence.startDate == "2025-10-01")
            #expect(absence.expectedReturnDate == "2025-10-20")
            #expect(absence.actualReturnDate == nil)
            #expect(absence.comment == "esguince de tobillo")
            #expect(absence.isActive)
        }
    }

    @Test("isActive, con el día de hoy (D-38, D-142)", arguments: [
        ("2025-10-05", nil, false),           // empieza mañana
        ("2025-10-04", nil, true),            // empieza hoy
        ("2025-10-01", "2025-10-05", true),   // vuelve mañana: sigue en curso
        ("2025-10-01", "2025-10-04", false),  // vuelve hoy: ya está disponible
    ] as [(String, String?, Bool)])
    func isActiveDependsOnToday(_ start: String, _ actual: String?, _ active: Bool) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let extra = actual.map { #""actualReturnDate": "\#($0)""# } ?? ""
            let absence = try await Self.create(app, Self.absenceJSON(s, start: start, extra: extra))
            #expect(absence.isActive == active)
            #expect(absence.actualReturnDate == actual)
        }
    }

    @Test("un comentario en blanco se guarda vacío (D-141)")
    func blankCommentIsNull() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let absence = try await Self.create(app, Self.absenceJSON(s, extra: #""comment": "   ""#))
            #expect(absence.comment == nil)
        }
    }

    @Test("la segunda del mismo tipo sin vuelta es 409 ABSENCE_ALREADY_OPEN; de otro tipo, 201 (D-39)")
    func secondOpenOfTheSameTypeIsConflict() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            _ = try await Self.create(app, Self.absenceJSON(s))
            try await Self.send(app, .POST, "/v1/absences", json: Self.absenceJSON(s, start: "2025-10-03")) {
                (response: TestingHTTPResponse) async throws in
                #expect(response.status == .conflict)
                #expect(try A.code(response) == "ABSENCE_ALREADY_OPEN")
            }
            _ = try await Self.create(app, Self.absenceJSON(s, type: "sancion"))
        }
    }

    @Test("con la vuelta apuntada, aunque sea futura, se apunta otra del mismo tipo (D-142, punto 3)")
    func aReturnedOneDoesNotBlock() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            _ = try await Self.create(app, Self.absenceJSON(s, extra: #""actualReturnDate": "2025-10-20""#))
            _ = try await Self.create(app, Self.absenceJSON(s, start: "2025-10-03"))
        }
    }

    @Test("en una temporada pasada sin archivar, se apunta (D-140)")
    func pastSeasonIsWritable() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let absence = try await Self.create(app, Self.absenceJSON(
                s, player: s.deOtraTemporada, start: "2025-03-01", extra: #""actualReturnDate": "2025-09-15""#))
            #expect(absence.playerId == "\(s.deOtraTemporada)")
            #expect(absence.actualReturnDate == "2025-09-15")
        }
    }

    @Test("lo que el cuerpo no cumple es 422, con su código", arguments: [
        ("jugador que no existe", "REFERENCE_NOT_FOUND"),
        ("temporada archivada", "SEASON_ARCHIVED"),
        ("vuelta prevista antes del inicio", "INVALID_VALUE"),
        ("vuelta antes del inicio", "INVALID_VALUE"),
        ("inicio fuera de la temporada", "INVALID_VALUE"),
        ("comentario largo", "INVALID_VALUE"),
        ("fecha que no es fecha", "INVALID_VALUE"),
    ])
    func createRejections(_ case: String, _ code: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let json: String
            switch `case` {
            case "jugador que no existe": json = Self.absenceJSON(s, player: PlayerID(raw: UUID()))
            case "temporada archivada": json = Self.absenceJSON(s, player: s.enArchivada, start: "2023-10-01")
            case "vuelta prevista antes del inicio":
                json = Self.absenceJSON(s, extra: #""expectedReturnDate": "2025-09-30""#)
            case "vuelta antes del inicio": json = Self.absenceJSON(s, extra: #""actualReturnDate": "2025-09-30""#)
            case "inicio fuera de la temporada": json = Self.absenceJSON(s, start: "2025-06-30")
            case "comentario largo":
                json = Self.absenceJSON(s, extra: #""comment": "\#(String(repeating: "a", count: 501))""#)
            default: json = Self.absenceJSON(s, start: "1 de octubre")
            }
            try await Self.send(app, .POST, "/v1/absences", json: json) { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .unprocessableEntity)
                #expect(try A.code(response) == code)
            }
        }
    }

    @Test("el campo de una fecha mal puesta va en el detail", arguments: [
        ("expectedReturnDate", "2025-09-30"), ("actualReturnDate", "2025-09-30"),
    ])
    func invalidDateNamesItsField(_ field: String, _ value: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            try await Self.send(app, .POST, "/v1/absences",
                                json: Self.absenceJSON(s, extra: #""\#(field)": "\#(value)""#)) {
                (response: TestingHTTPResponse) async throws in
                let problem = try A.decode(Components.Schemas.Problem.self, response)
                #expect(problem.detail?.hasPrefix("\(field):") == true)
            }
        }
    }

    // ── Leer una ────────────────────────────────────────────────────────────

    @Test("getAbsence trae la ausencia, con cada campo")
    func getReturnsTheAbsence() async throws {
        try await A.withSeededClub(slug: Self.slug) { app, s in
            let created = try await Self.create(app, Self.absenceJSON(
                s, type: "sancion", extra: #""expectedReturnDate": "2025-10-12", "comment": "2 partidos""#))
            try await Self.send(app, .GET, "/v1/absences/\(created.id)") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .ok)
                let absence = try A.decode(Components.Schemas.AbsenceResponse.self, response)
                #expect(absence.id == created.id)
                #expect(absence.playerId == "\(s.juan)")
                #expect(absence._type == .sancion)
                #expect(absence.startDate == "2025-10-01")
                #expect(absence.expectedReturnDate == "2025-10-12")
                #expect(absence.comment == "2 partidos")
                #expect(absence.isActive)
            }
        }
    }

    @Test("una ausencia que no existe, o un id que no es UUID, es 404 ABSENCE_NOT_FOUND", arguments: [
        UUID().uuidString, "no-es-un-uuid",
    ])
    func unknownIsNotFound(_ id: String) async throws {
        try await A.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.send(app, .GET, "/v1/absences/\(id)") { (response: TestingHTTPResponse) async throws in
                #expect(response.status == .notFound)
                #expect(try A.code(response) == "ABSENCE_NOT_FOUND")
            }
        }
    }
}
