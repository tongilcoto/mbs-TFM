import APIContract
import Foundation
import Testing
import Vapor
import VaporTesting
@testable import App
import Domain
@testable import HTTPAdapter
import TestSupport

/// El tope del cuerpo de una petición JSON (`D-171`, auditoría 003 · H-127).
///
/// El transporte generado registra cada ruta con el cuerpo **en flujo**, así que el `defaultMaxBodySize` de Vapor
/// no actúa, y el *runtime* recoge el JSON **entero**: 300 MB pedían 1,4 GB al proceso. Nivel 4 (§8.1): lo que se
/// prueba es el borde —qué código sale, y que el *handler* no llega a ver lo que se pasa del tope—.
@Suite("El cuerpo de una petición tiene tope (D-171, H-127)",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct RequestBodyLimitTests {
    static let slug = "tope-cuerpo"

    /// Un `PATCH /v1/club` válido, relleno con espacios —que el JSON admite— hasta `size` bytes.
    static func paddedPatch(name: String, size: Int) -> String {
        let json = #"{"name":"\#(name)"}"#
        return String(json.dropLast()) + String(repeating: " ", count: size - json.utf8.count) + "}"
    }

    static func patch(_ app: Application, _ body: String, contentLength: Bool = true) async throws
        -> TestingHTTPResponse
    {
        var captured: TestingHTTPResponse!
        try await app.testing().test(.PATCH, "/v1/club", beforeRequest: { request in
            request.headers.add(name: "X-Club", value: slug)
            request.headers.contentType = .json
            request.body = ByteBuffer(string: body)
            if !contentLength { request.headers.remove(name: .contentLength) }
        }, afterResponse: { response async in
            captured = response
        })
        return captured
    }

    static func code(_ r: TestingHTTPResponse) -> String? {
        (try? JSONSerialization.jsonObject(with: Data(r.body.readableBytesView)) as? [String: Any])?["code"] as? String
    }

    static func clubName(_ app: Application) async throws -> String {
        let response = try await ClubUpdateTests.send(app, .GET, "/v1/club", club: slug)
        return try ClubEndpointTests.decode(response).name
    }

    static func withClub(_ body: @escaping @Sendable (Application) async throws -> Void) async throws {
        try await ClubEndpointTests.withApp { app in
            try await ClubEndpointTests.cleanUp([slug], on: app)
            try await ClubEndpointTests.seed(slug, federation: .rffm, on: app)
            try await body(app)
            try await ClubEndpointTests.cleanUp([slug], on: app)
        }
    }

    @Test("justo en el tope, la operación responde como siempre")
    func atTheLimit() async throws {
        try await Self.withClub { app in
            let body = Self.paddedPatch(name: "En el tope", size: RequestBodyLimit.maxJSONBytes)
            #expect(body.utf8.count == RequestBodyLimit.maxJSONBytes)
            let response = try await Self.patch(app, body)
            #expect(response.status == .ok)
            #expect(try await Self.clubName(app) == "En el tope")
        }
    }

    @Test("un byte más, 413 BODY_TOO_LARGE, y el handler no llega a escribir")
    func overTheLimit() async throws {
        try await Self.withClub { app in
            let before = try await Self.clubName(app)
            let body = Self.paddedPatch(name: "Pasado", size: RequestBodyLimit.maxJSONBytes + 1)
            let response = try await Self.patch(app, body)
            #expect(response.status == .payloadTooLarge)
            #expect(Self.code(response) == "BODY_TOO_LARGE")
            #expect(try await Self.clubName(app) == before)
        }
    }

    @Test("sin Content-Length, el tope se cuenta sobre el flujo (el `Abort` de Vapor)")
    func overTheLimitWithoutLength() async throws {
        try await Self.withClub { app in
            let before = try await Self.clubName(app)
            let body = Self.paddedPatch(name: "Pasado", size: RequestBodyLimit.maxJSONBytes + 1)
            let response = try await Self.patch(app, body, contentLength: false)
            #expect(response.status == .payloadTooLarge)
            #expect(Self.code(response) == "BODY_TOO_LARGE")
            #expect(try await Self.clubName(app) == before)
        }
    }

    /// **El cuerpo que ya llega en búfer** —lo deja así `RequestTraceMiddleware` con `HTTP_TRACE=1`—: ahí
    /// `collect(max:)` de Vapor **no mira el máximo**, y el tope lo pone la comprobación de lo recogido. Por HTTP no
    /// se alcanza (`VaporTesting` entrega el cuerpo en flujo), así que se llama al *middleware* directamente.
    @Test("un cuerpo ya en búfer que se pasa del tope tampoco llega al siguiente")
    func collectedBodyOverTheLimit() async throws {
        try await ClubEndpointTests.withApp { app in
            let body = ByteBuffer(repeating: UInt8(ascii: " "), count: RequestBodyLimit.maxJSONBytes + 1)
            let request = Request(application: app, method: .PATCH, url: "/v1/club", collectedBody: body,
                                  on: app.eventLoopGroup.next())
            // Sin `Content-Length`, como lo deja la traza. **Comprobado con una mutación**: con la cabecera, el
            // corte llega antes por ella, y este test seguía en verde sin la comprobación de lo recogido.
            request.headers.remove(name: .contentLength)
            let reached = Reached()
            await #expect(throws: RequestBodyTooLarge(limit: RequestBodyLimit.maxJSONBytes)) {
                _ = try await RequestBodyLimit().respond(to: request, chainingTo: reached)
            }
            #expect(!reached.value)
        }
    }

    final class Reached: AsyncResponder, @unchecked Sendable {
        var value = false
        func respond(to request: Request) async throws -> Response {
            value = true
            return Response(status: .ok)
        }
    }
}
