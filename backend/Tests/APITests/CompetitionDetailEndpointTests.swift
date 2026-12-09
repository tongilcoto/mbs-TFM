import APIContract
import Foundation
import Testing
import Vapor
import VaporTesting
@testable import App
import TestSupport

/// Nivel 4 (§8.1): `GET` y `PATCH /v1/competitions/{competitionId}` (plan R9, R9.6).
/// La guarda de `D-22`, `D-58` y `D-151` está probada en el nivel 1
/// (`CompetitionTests`); aquí, **el borde**: que cada caso llega con su estado y su
/// código, que la corrección se guarda, y el `PATCH {}` que el generador no mira.
///
/// Usa el club sembrado de `CompetitionEndpointTests`: la `a`, sincronizada y con
/// una pasada en marcha; la de fútbol 7, sin sincronizar.
@Suite("Competitions · §5.1 · leer y corregir una competición",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct CompetitionDetailEndpointTests {

    /// Su propio club: las baterías corren a la vez entre ellas.
    static let slug = "compdetail"


    typealias Seeded = CompetitionEndpointTests.Seeded

    static func request(
        _ app: Application, _ method: HTTPMethod, _ path: String, json: String? = nil,
        _ check: @escaping @Sendable (TestingHTTPResponse) async throws -> Void
    ) async throws {
        try await app.testing().test(
            method, path,
            beforeRequest: { request in
                request.headers.add(name: "X-Club", value: Self.slug)
                if let json {
                    request.headers.contentType = .json
                    request.body = ByteBuffer(string: json)
                }
            }, afterResponse: check)
    }

    static func competition(_ response: TestingHTTPResponse) throws -> Components.Schemas.CompetitionResponse {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return try decoder.decode(
            Components.Schemas.CompetitionResponse.self, from: Data(response.body.readableBytesView))
    }

    static func problem(_ response: TestingHTTPResponse) throws -> Components.Schemas.Problem {
        try JSONDecoder().decode(Components.Schemas.Problem.self, from: Data(response.body.readableBytesView))
    }

    // ── getCompetition ──────────────────────────────────────────────────────

    @Test("una competición, con los mismos campos que en la lista, también el estado de la ingesta")
    func getsOne() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .GET, "/v1/competitions/\(seeded.a)") { response async throws in
                #expect(response.status == .ok)
                let body = try Self.competition(response)
                #expect(body.id == "\(seeded.a)")
                #expect(body.seasonId == "\(seeded.first)")
                #expect(body.displayName == "Infantil · Primera División Autonómica · Grupo 1")
                #expect(body.lastSyncedAt == CompetitionEndpointTests.syncedAt)
                #expect(body.ingestionHealth == .pending)
                #expect(body.previousIngestionHealth?.value1 == .failing)
            }
        }
    }

    @Test("la que no existe en el club es 404 COMPETITION_NOT_FOUND")
    func getUnknownIsNotFound() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.request(app, .GET, "/v1/competitions/\(UUID())") { response async throws in
                #expect(response.status == .notFound)
                #expect(try Self.problem(response).code == .COMPETITION_NOT_FOUND)
            }
        }
    }

    @Test("un id que no es un UUID es 400 INVALID_UUID")
    func getMalformedIDIsBadRequest() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.request(app, .GET, "/v1/competitions/no-es-un-uuid") { response async throws in
                #expect(response.status == .badRequest)
                #expect(try Self.problem(response).code == .INVALID_UUID)
            }
        }
    }

    // ── updateCompetition ───────────────────────────────────────────────────

    @Test("sincronizada, corregir la división y el grupo se guarda, y el nombre sale con ellos")
    func correctsTheLabelsOfASyncedOne() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            let path = "/v1/competitions/\(seeded.a)"
            try await Self.request(
                app, .PATCH, path, json: #"{"divisionLabel":"Primera Infantil","groupLabel":"Grupo Uno"}"#
            ) { response async throws in
                #expect(response.status == .ok)
                let body = try Self.competition(response)
                #expect(body.divisionLabel == "Primera Infantil")
                #expect(body.groupLabel == "Grupo Uno")
                #expect(body.displayName == "Infantil · Primera Infantil · Grupo Uno")
                #expect(body.ingestionHealth == .pending, "la respuesta trae también el estado de la ingesta")
            }
            try await Self.request(app, .GET, path) { response async throws in
                #expect(try Self.competition(response).displayName == "Infantil · Primera Infantil · Grupo Uno")
            }
        }
    }

    @Test("sincronizada, cambiar la categoría es 409 NOT_EDITABLE_AFTER_SYNC con su campo (D-151)")
    func ageCategoryOfASyncedOneIsConflict() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            let path = "/v1/competitions/\(seeded.a)"
            try await Self.request(app, .PATCH, path, json: #"{"ageCategory":"cadete"}"#) { response async throws in
                #expect(response.status == .conflict)
                let problem = try Self.problem(response)
                #expect(problem.code == .NOT_EDITABLE_AFTER_SYNC)
                #expect(problem.detail?.hasPrefix("ageCategory: ") == true)
            }
            try await Self.request(app, .GET, path) { response async throws in
                #expect(try Self.competition(response).ageCategory == .infantil, "no se ha guardado")
            }
        }
    }

    @Test("sincronizada, cambiar un código de la federación también es 409 (D-22)")
    func coordinateOfASyncedOneIsConflict() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.a)", json: #"{"federationGroupId":"12345"}"#
            ) { response async throws in
                #expect(response.status == .conflict)
                #expect(try Self.problem(response).detail?.hasPrefix("federationGroupId: ") == true)
            }
        }
    }

    @Test("sincronizada, reenviar la categoría y el género que ya tiene no es un cambio")
    func resendingTheSameValuesIsNotAConflict() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.a)",
                json: #"{"ageCategory":"infantil","gender":"masculino","groupLabel":"Grupo 9"}"#
            ) { response async throws in
                #expect(response.status == .ok)
                #expect(try Self.competition(response).groupLabel == "Grupo 9")
            }
        }
    }

    @Test("sin sincronizar, se corrigen la categoría, el género y los códigos")
    func everythingIsEditableBeforeTheFirstSync() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.futbol7)",
                json: #"{"ageCategory":"alevin","gender":"femenino","federationCompetitionId":"111","federationGroupId":"222"}"#
            ) { response async throws in
                #expect(response.status == .ok)
                let body = try Self.competition(response)
                #expect(body.ageCategory == .alevin)
                #expect(body.gender == .femenino)
                #expect(body.federationCompetitionId == "111")
                #expect(body.federationGroupId == "222")
            }
        }
    }

    @Test("un PATCH sin campos es 400 EMPTY_PATCH")
    func emptyPatchIsBadRequest() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PATCH, "/v1/competitions/\(seeded.a)", json: "{}") { response async throws in
                #expect(response.status == .badRequest)
                #expect(try Self.problem(response).code == .EMPTY_PATCH)
            }
        }
    }

    @Test("un rótulo solo con espacios es 422 INVALID_VALUE con su campo")
    func blankLabelIsInvalid() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.a)", json: #"{"groupLabel":"   "}"#
            ) { response async throws in
                #expect(response.status == .unprocessableEntity)
                let problem = try Self.problem(response)
                #expect(problem.code == .INVALID_VALUE)
                #expect(problem.detail?.hasPrefix("groupLabel: ") == true)
            }
        }
    }

    /// H-130: el código va dentro de la URL de la federación; con `&` pedía dos `temporada` (`D-171`).
    @Test("sin sincronizar, un código de la federación con otra cosa que letras, números y guion es 422 (D-171)",
          arguments: ["1&temporada=999", "7#jornada-3", "1 2"])
    func federationCodesHaveTheirAlphabet(code: String) async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.futbol7)", json: #"{"federationGroupId":"\#(code)"}"#
            ) { response async throws in
                #expect(response.status == .unprocessableEntity)
                #expect(try Self.problem(response).detail?.hasPrefix("federationGroupId: ") == true)
            }
        }
    }

    /// H-134: un rótulo de solo espacio de ancho cero contaba como texto.
    @Test("un rótulo invisible o de más de 120 es 422 INVALID_VALUE (D-171)",
          arguments: [#"\u200B"#, String(repeating: "x", count: 121)])
    func invisibleOrLongLabelsAreInvalid(label: String) async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(seeded.a)", json: #"{"divisionLabel":"\#(label)"}"#
            ) { response async throws in
                #expect(response.status == .unprocessableEntity)
                #expect(try Self.problem(response).detail?.hasPrefix("divisionLabel: ") == true)
            }
        }
    }

    @Test("corregir la que no existe en el club es 404 COMPETITION_NOT_FOUND")
    func patchUnknownIsNotFound() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.request(
                app, .PATCH, "/v1/competitions/\(UUID())", json: #"{"groupLabel":"Grupo 2"}"#
            ) { response async throws in
                #expect(response.status == .notFound)
                #expect(try Self.problem(response).code == .COMPETITION_NOT_FOUND)
            }
        }
    }
}
