import Application
import Domain
import Fluent
import Foundation
import SQLKit
import Testing
import TestSupport
@testable import Persistence
import Tenancy
import Vapor

/// Nivel 3 (§8.1): **Postgres real**. La tabla común de mensajes de la ingesta (`D-175`, `D-176`; plan R14,
/// R14.5): que la migración común la deja rellena con lo que se sabe hoy, que el repositorio la lee, y que sus
/// restricciones no dejan entrar una fila que la regla no sabría leer. Cómo se elige una fila lo prueba el
/// nivel 1 (`IngestionMessageBookTests`); aquí, **qué trae la tabla de verdad**.
///
/// - Note: `docker compose up -d` antes de correrlos.
@Suite("Ingesta · D-175, D-176 · la tabla común de mensajes",
       .serialized,
       .enabled(if: DatabaseAvailability.isReachable, "\(DatabaseAvailability.skipReason)"))
struct IngestionMessagesTableTests {

    static func withBook(_ body: (IngestionMessageBook, [IngestionMessage]) async throws -> Void) async throws {
        try await TestEnvironment.withApp { app in
            let rows = try await FluentIngestionMessageRepository(database: app.db(.control)).all()
            try await body(IngestionMessageBook(rows), rows)
        }
    }

    // ── Lo que la migración deja ──

    @Test("Hay una fila de aviso por cada motivo que puede dejar una pasada, cada una con su bloque")
    func oneWarningPerReason() async throws {
        try await Self.withBook { book, rows in
            let keys = Set(rows.filter { $0.kind == .warning }.map(\.key))
            #expect(keys == Set(IngestionSkip.Reason.allCases.map(\.contractName)))
            for reason in IngestionSkip.Reason.allCases {
                #expect(book.forSkip(reason, federation: .rffm) != IngestionMessageBook.unknownWarning, "\(reason)")
            }
        }
    }

    @Test("Los tres motivos que se arreglan solos van a «se arregla solo»; los demás, a «para mirar»")
    func blocks() async throws {
        try await Self.withBook { book, _ in
            let fixesItself: Set<IngestionSkip.Reason> = [.missingMatchDate, .unknownStandingTeam, .unresolvedTeam]
            for reason in IngestionSkip.Reason.allCases {
                let expected: IngestionSkipBlock = fixesItself.contains(reason) ? .fixesItself : .needsAttention
                #expect(book.forSkip(reason, federation: .rffm).block == expected, "\(reason)")
            }
        }
    }

    @Test("Todos los patrones de error son expresiones regulares válidas")
    func patternsCompile() async throws {
        try await Self.withBook { _, rows in
            for row in rows where row.kind == .error {
                #expect((try? Regex(row.key)) != nil, "\(row.key)")
            }
        }
    }

    /// Los textos, como los guarda la ingesta (`diagnosticText`), de los errores que dejó la base de trabajo y
    /// de los que se ven en el código. Cada uno, a una frase distinta: si dos casaran con la misma, la tabla
    /// no los distinguiría.
    @Test("Cada error conocido casa con su propia frase, y ninguno con la genérica")
    func knownErrorsMatch() async throws {
        let texts = [
            FederationError.transportFailure(url: "https://www.rffm.es/api/standings", reason: "HTTPClientError: HTTPClientError.deadlineExceeded"),
            FederationError.transportFailure(url: "https://www.rffm.es/api/standings", reason: "HTTPClientError: HTTPClientError.connectTimeout"),
            FederationError.transportFailure(url: "https://www.rffm.es/api/standings", reason: "NIOConnectionError"),
            FederationError.unexpectedStatus(status: 500, url: "https://www.rffm.es/competicion/calendario"),
            FederationError.coordinateNotFound(detail: "la respuesta llegó a `null`"),
            FederationError.malformedResponse(field: "calendar.rounds", reason: "no es una lista"),
        ].map { diagnosticText(for: $0) } + [
            #"PSQLError(code: server, serverInfo: [sqlState: 23505, detail: Key (season_id)=(x) already exists])"#
        ]
        try await Self.withBook { book, _ in
            let messages = texts.map { book.forError($0, federation: .rffm) }
            for (text, message) in zip(texts, messages) {
                #expect(message != IngestionMessageBook.unknownError, "\(text)")
            }
            #expect(Set(messages.map(\.message)).count == 6, "deadline y connectTimeout comparten «no contestó a tiempo»")
        }
    }

    // ── Lo que la tabla no deja entrar ──

    @Test("Un aviso sin bloque, o un error con bloque, no entra")
    func blockGoesWithWarnings() async throws {
        try await TestEnvironment.withApp { app in
            let sql = app.db(.control) as! any SQLDatabase
            for (kind, block) in [("warning", "NULL"), ("error", "'needs_attention'")] {
                await #expect(throws: (any Error).self, "\(kind)") {
                    try await sql.raw("""
                        INSERT INTO public.ingestion_messages (id, kind, key, message, advice, block, position)
                        VALUES (gen_random_uuid(), \(unsafeRaw: "'\(kind)'"), 'x', 'x', 'x', \(unsafeRaw: block), 0)
                        """).run()
                }
            }
        }
    }
}
