public import Vapor

/// **El tope del cuerpo de una petición** (`D-171`, auditoría 003 · H-127).
///
/// # Por qué hace falta, si Vapor ya tiene `defaultMaxBodySize`
///
/// Porque no actúa aquí: `swift-openapi-vapor` registra cada ruta con el cuerpo **en flujo** (`body: .stream`), y el
/// *runtime* generado lo recoge **entero** (`Data(collecting:upTo: .max)`). Medido en la auditoría: un `PATCH` de
/// 300 MB a un id inexistente respondía 404 después de pedir 1,4 GB al proceso, que no los devolvía. Con un club
/// válido —su *slug* es público— bastaba una petición para dejar sin servicio a todos.
///
/// # Lo que hace
///
/// 1. **`Content-Length` mayor que el tope: 413 sin leer nada.**
/// 2. **Sin `Content-Length`** (cuerpo por trozos): lo recoge con `collect(max:)`, que corta al pasarse. Lo recogido
///    queda en búfer y el transporte lo vuelve a leer sin enterarse, como con `RequestTraceMiddleware`.
/// 3. **Y mira el tamaño de lo recogido**, porque `collect(max:)` **no comprueba el máximo** si el cuerpo ya estaba
///    en búfer (lo deja así la traza, o el `VaporTesting`).
///
/// # Lo que no toca
///
/// **La subida de la foto**, que es binaria, tiene su propio tope (5 MB) y su propio código (`IMAGE_TOO_LARGE`,
/// `PhotoHandler`). Aplicarle este dejaría la foto en 256 KB.
public struct RequestBodyLimit: AsyncMiddleware {
    /// 256 KB (`D-171`): unas cien veces el cuerpo legítimo más grande, que son unos pocos KB.
    public static let maxJSONBytes = 256 * 1024

    public init() {}

    public func respond(to request: Request, chainingTo next: any AsyncResponder) async throws -> Response {
        guard !Self.isPhotoUpload(request) else { return try await next.respond(to: request) }
        let limit = Self.maxJSONBytes

        if let declared = request.headers.first(name: .contentLength).flatMap(Int.init), declared > limit {
            throw RequestBodyTooLarge(limit: limit)
        }
        let collected: ByteBuffer?
        do {
            // `+ 1` porque el flujo de Vapor corta con `>=`: con `max: limit`, un cuerpo de justo `limit` bytes no
            // pasaría.
            collected = try await request.body.collect(max: limit + 1).get()
        } catch let abort as Abort where abort.status == .payloadTooLarge {
            throw RequestBodyTooLarge(limit: limit)
        }
        if let collected, collected.readableBytes > limit {
            throw RequestBodyTooLarge(limit: limit)
        }
        return try await next.respond(to: request)
    }

    /// `PUT /v1/players/{playerId}/photo`, la única operación con cuerpo que no es JSON.
    static func isPhotoUpload(_ request: Request) -> Bool {
        let parts = request.url.path.split(separator: "/")
        return request.method == .PUT && parts.count == 4 && parts[0] == "v1" && parts[1] == "players"
            && parts[3] == "photo"
    }
}

/// Lo que lanza `RequestBodyLimit`; `ProblemMiddleware` lo traduce a 413 `BODY_TOO_LARGE`.
public struct RequestBodyTooLarge: Error, Equatable {
    public let limit: Int
}
