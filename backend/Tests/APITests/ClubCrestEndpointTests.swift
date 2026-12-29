import APIContract
import Domain
import Foundation
import Testing
import Vapor
import VaporTesting
@testable import App
import TestSupport

/// Nivel 4 (§8.1): las tres operaciones del escudo del club (`D-177`, R14.7), **con el saneado de verdad** y el
/// almacén en la carpeta temporal del test. Los casos de uso están probados en el nivel 2; aquí, el borde: cada
/// ruta, su respuesta, `crestUrl` en el club y cada error con su estado y su código.
@Suite("Club · R14.7 · el escudo, por HTTP",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct ClubCrestEndpointTests {

    static let slug = "escudo-a"
    static let other = "escudo-b"

    /// Un PNG de verdad, de 16 × 8 puntos rojos (el de la foto).
    static let png = PlayerEndpointTests.Photo.png
    static let hugePNGHeader = PlayerEndpointTests.Photo.hugePNGHeader

    static func withClubs(_ body: (Application) async throws -> Void) async throws {
        try await ClubEndpointTests.withApp { app in
            try await ClubEndpointTests.cleanUp([slug, other], on: app)
            try await ClubEndpointTests.seed(slug, federation: .rffm, on: app)
            try await ClubEndpointTests.seed(other, federation: .rffm, on: app)
            try await body(app)
            try await ClubEndpointTests.cleanUp([slug, other], on: app)
        }
    }

    static func send(
        _ app: Application, _ method: HTTPMethod, _ path: String, club: String = slug,
        bytes: [UInt8]? = nil, type: String = "image/png"
    ) async throws -> TestingHTTPResponse {
        var captured: TestingHTTPResponse!
        try await app.testing().test(method, path, beforeRequest: { request in
            request.headers.add(name: "X-Club", value: club)
            if let bytes {
                request.headers.replaceOrAdd(name: .contentType, value: type)
                request.body = ByteBuffer(bytes: bytes)
            }
        }, afterResponse: { response async in captured = response })
        return captured
    }

    static func club(_ response: TestingHTTPResponse) throws -> Components.Schemas.ClubResponse {
        try ClubEndpointTests.decode(response)
    }

    /// El enlace, sin el prefijo `/api` del recepcionista de la web (`D-117`, punto 5).
    static func serverPath(_ url: String) -> String {
        #expect(url.hasPrefix("/api/v1/club-crests/"))
        return String(url.dropFirst("/api".count))
    }

    static func code(_ r: TestingHTTPResponse) -> String? {
        (try? JSONSerialization.jsonObject(with: Data(r.body.readableBytesView)) as? [String: Any])?["code"] as? String
    }

    @Test("subir un escudo devuelve el club con su crestUrl, y el enlace entrega un PNG (D-177)")
    func uploadThenFetch() async throws {
        try await Self.withClubs { app in
            let uploaded = try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.png)
            #expect(uploaded.status == .ok)
            let url = try #require(try Self.club(uploaded).crestUrl)

            let file = try await Self.send(app, .GET, Self.serverPath(url))
            #expect(file.status == .ok)
            #expect(file.headers.contentType == .png)
            #expect(Array(file.body.readableBytesView.prefix(4)) == [0x89, 0x50, 0x4E, 0x47], "saneado: un PNG")

            // La lectura del club también lo trae, con un enlace nuevo.
            let read = try await Self.send(app, .GET, "/v1/club")
            #expect(try Self.club(read).crestUrl?.hasPrefix("/api/v1/club-crests/") == true)

            // Y cambiar un nombre también: si no, la cabecera perdería el escudo al guardar.
            let renamed = try await Self.send(app, .PATCH, "/v1/club", bytes: Array(#"{"shortName":"Otro"}"#.utf8),
                                              type: "application/json")
            #expect(renamed.status == .ok)
            #expect(try Self.club(renamed).crestUrl?.hasPrefix("/api/v1/club-crests/") == true)
        }
    }

    @Test("cambiar el escudo: el enlace del de antes ya no entrega nada (D-177)")
    func replacingRetiresTheOldFile() async throws {
        try await Self.withClubs { app in
            let first = try #require(try Self.club(try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.png)).crestUrl)
            let second = try #require(try Self.club(try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.png)).crestUrl)
            #expect(first != second)
            #expect(try await Self.send(app, .GET, Self.serverPath(first)).status == .notFound)
            #expect(try await Self.send(app, .GET, Self.serverPath(second)).status == .ok)
        }
    }

    @Test("quitar el escudo es 204 y deja crestUrl nulo; quitarlo otra vez, también 204 (D-177)")
    func deleteIsIdempotent() async throws {
        try await Self.withClubs { app in
            let url = try #require(try Self.club(try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.png)).crestUrl)
            #expect(try await Self.send(app, .DELETE, "/v1/club/crest").status == .noContent)
            #expect(try Self.club(try await Self.send(app, .GET, "/v1/club")).crestUrl == nil)
            #expect(try await Self.send(app, .GET, Self.serverPath(url)).status == .notFound)
            #expect(try await Self.send(app, .DELETE, "/v1/club/crest").status == .noContent)
        }
    }

    @Test("lo que no vale: 400 NOT_AN_IMAGE, 413 IMAGE_TOO_LARGE y 415 UNSUPPORTED_IMAGE_TYPE, y el club sigue sin escudo")
    func rejections() async throws {
        try await Self.withClubs { app in
            let jpegAsPNG = try await Self.send(app, .PUT, "/v1/club/crest", bytes: [0xFF, 0xD8, 0xFF, 0xE0, 0, 0])
            #expect(jpegAsPNG.status == .badRequest)
            #expect(Self.code(jpegAsPNG) == "NOT_AN_IMAGE")

            let huge = try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.hugePNGHeader)
            #expect(huge.status == .payloadTooLarge)
            #expect(Self.code(huge) == "IMAGE_TOO_LARGE")

            let pdf = try await Self.send(app, .PUT, "/v1/club/crest", bytes: Array("%PDF-1.5".utf8), type: "application/pdf")
            #expect(pdf.status == .unsupportedMediaType)
            #expect(Self.code(pdf) == "UNSUPPORTED_IMAGE_TYPE")

            #expect(try Self.club(try await Self.send(app, .GET, "/v1/club")).crestUrl == nil)
        }
    }

    @Test("el enlace del escudo de un club, en la dirección de otro, da 404 (D-117, punto 6)")
    func anotherClubsLinkIsNotFound() async throws {
        try await Self.withClubs { app in
            let url = try #require(try Self.club(try await Self.send(app, .PUT, "/v1/club/crest", bytes: Self.png)).crestUrl)
            #expect(try await Self.send(app, .GET, Self.serverPath(url), club: Self.other).status == .notFound)
        }
    }
}
