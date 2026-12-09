import APIContract
import Foundation
import Testing
import Vapor
import VaporTesting
@testable import App
import TestSupport

/// Nivel 4 (§8.1): `GET` y `PUT /v1/sanction-brackets?competitionId=` (plan R9,
/// R9.7). La derivación de los tramos está probada en el nivel 1
/// (`SanctionBracketTests`); aquí, **el borde**: que el conjunto se guarda y se
/// sustituye entero (`D-50`), el orden, la lista vacía, y cada error con su código.
///
/// Usa el club sembrado de `CompetitionEndpointTests`, sin tramos en ninguna.
@Suite("SanctionBrackets · §5.1 · los tramos de sanción de una competición",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct SanctionBracketEndpointTests {

    /// Su propio club: las baterías corren a la vez entre ellas.
    static let slug = "bracketsclub"


    struct Bracket: Equatable { let seq: Int, from: Int, to: Int }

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

    static func brackets(_ response: TestingHTTPResponse) throws -> [Components.Schemas.SanctionBracketResponse] {
        try JSONDecoder().decode(
            [Components.Schemas.SanctionBracketResponse].self, from: Data(response.body.readableBytesView))
    }

    static func shape(_ response: TestingHTTPResponse) throws -> [Bracket] {
        try brackets(response).map { Bracket(seq: $0.seq, from: $0.yellowFrom, to: $0.yellowTo) }
    }

    static func problem(_ response: TestingHTTPResponse) throws -> Components.Schemas.Problem {
        try JSONDecoder().decode(Components.Schemas.Problem.self, from: Data(response.body.readableBytesView))
    }

    static func path(_ id: Any) -> String { "/v1/sanction-brackets?competitionId=\(id)" }

    static let catalogue = [
        Bracket(seq: 1, from: 0, to: 5), Bracket(seq: 2, from: 6, to: 10),
        Bracket(seq: 3, from: 11, to: 13), Bracket(seq: 4, from: 14, to: 16),
    ]

    // ── getSanctionBrackets ─────────────────────────────────────────────────

    @Test("una competición sin tramos devuelve la lista vacía, no un error (D-10)")
    func noBracketsIsAnEmptyList() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(response.status == .ok)
                #expect(try Self.brackets(response).isEmpty)
            }
        }
    }

    @Test("sin competitionId es 400 BAD_REQUEST; con uno que no es un UUID, 400 INVALID_UUID", arguments: [
        ("/v1/sanction-brackets", "BAD_REQUEST"),
        ("/v1/sanction-brackets?competitionId=no-es-un-uuid", "INVALID_UUID"),
    ])
    func malformedScopeIsBadRequest(_ path: String, _ code: String) async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.request(app, .GET, path) { response async throws in
                #expect(response.status == .badRequest)
                #expect(try Self.problem(response).code?.rawValue == code)
            }
        }
    }

    @Test("la competición que no existe en el club es 404 COMPETITION_NOT_FOUND, al leer y al sustituir",
          arguments: [HTTPMethod.GET, .PUT])
    func unknownCompetitionIsNotFound(_ method: HTTPMethod) async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, _ in
            try await Self.request(
                app, method, Self.path(UUID()), json: method == .PUT ? #"{"thresholds":[5]}"# : nil
            ) { response async throws in
                #expect(response.status == .notFound)
                #expect(try Self.problem(response).code == .COMPETITION_NOT_FOUND)
            }
        }
    }

    // ── replaceSanctionBrackets ─────────────────────────────────────────────

    @Test("sustituir con unos umbrales devuelve los tramos derivados, y se guardan en orden (D-51)")
    func replacesWithTheDerivedBrackets() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(
                app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10,13,16]}"#
            ) { response async throws in
                #expect(response.status == .ok)
                #expect(try Self.shape(response) == Self.catalogue)
                #expect(try Self.brackets(response).allSatisfy { $0.competitionId == "\(seeded.a)" })
            }
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(try Self.shape(response) == Self.catalogue)
            }
            try await Self.request(app, .GET, Self.path(seeded.cadete)) { response async throws in
                #expect(try Self.brackets(response).isEmpty, "los tramos son de su competición, no de todas")
            }
        }
    }

    /// H-128: veinte mil umbrales (109 KB) ocupaban la conexión 17 s y las demás peticiones salían con 500. Ahora
    /// el Dominio los rechaza antes de escribir nada.
    @Test("más de 20 umbrales es 422 INVALID_VALUE, y los tramos que había no se tocan (D-171)")
    func rejectsMoreThanTwentyThresholds() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10,13,16]}"#) { _ in }
            let many = (1...20_000).map(String.init).joined(separator: ",")
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[\#(many)]}"#) {
                response async throws in
                #expect(response.status == .unprocessableEntity)
            }
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(try Self.shape(response) == Self.catalogue)
            }
        }
    }

    @Test("sustituir cambia el conjunto entero: no queda ningún tramo del anterior (D-50)")
    func replacingReplacesTheWholeSet() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10,13,16]}"#) { _ in }
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[4,8]}"#) { _ in }
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(try Self.shape(response) == [Bracket(seq: 1, from: 0, to: 4), Bracket(seq: 2, from: 5, to: 8)])
            }
        }
    }

    @Test("sustituir los tramos de una competición deja los de las demás como estaban")
    func replacingLeavesTheOtherCompetitionsAlone() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PUT, Self.path(seeded.cadete), json: #"{"thresholds":[3,6]}"#) { _ in }
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10,13,16]}"#) { _ in }
            try await Self.request(app, .GET, Self.path(seeded.cadete)) { response async throws in
                #expect(try Self.shape(response) == [Bracket(seq: 1, from: 0, to: 3), Bracket(seq: 2, from: 4, to: 6)])
            }
        }
    }

    @Test("sustituir con la lista vacía borra los tramos (D-51)")
    func emptyThresholdsDeleteTheBrackets() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10]}"#) { _ in }
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[]}"#) { response async throws in
                #expect(response.status == .ok)
                #expect(try Self.brackets(response).isEmpty)
            }
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(try Self.brackets(response).isEmpty)
            }
        }
    }

    @Test("sustituir dos veces con lo mismo deja los mismos tramos: es idempotente")
    func replacingIsIdempotent() async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            for _ in 0..<2 {
                try await Self.request(
                    app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10,13,16]}"#
                ) { response async throws in
                    #expect(response.status == .ok)
                    #expect(try Self.shape(response) == Self.catalogue)
                }
            }
        }
    }

    @Test("unos umbrales que no van de menor a mayor, o con un 0, son 422 INVALID_VALUE en thresholds y no cambian nada",
          arguments: ["[5,3]", "[5,5]", "[0]"])
    func invalidThresholdsAreRejected(_ thresholds: String) async throws {
        try await CompetitionEndpointTests.withSeededClub(slug: Self.slug) { app, seeded in
            try await Self.request(app, .PUT, Self.path(seeded.a), json: #"{"thresholds":[5,10]}"#) { _ in }
            try await Self.request(
                app, .PUT, Self.path(seeded.a), json: #"{"thresholds":\#(thresholds)}"#
            ) { response async throws in
                #expect(response.status == .unprocessableEntity)
                let problem = try Self.problem(response)
                #expect(problem.code == .INVALID_VALUE)
                #expect(problem.detail?.hasPrefix("thresholds: ") == true)
            }
            try await Self.request(app, .GET, Self.path(seeded.a)) { response async throws in
                #expect(try Self.shape(response) == [Bracket(seq: 1, from: 0, to: 5), Bracket(seq: 2, from: 6, to: 10)])
            }
        }
    }
}
