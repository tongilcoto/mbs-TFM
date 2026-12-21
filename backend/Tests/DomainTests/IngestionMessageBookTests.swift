import Testing
@testable import Domain

/// Nivel 1 (§8.1): la regla que pone en castellano lo que deja una pasada (`D-175`, `D-176`; plan R14,
/// decisiones 3 y 4). Las filas de cada prueba se escriben aquí, no se leen de la migración: lo que se
/// prueba es cómo se eligen, no qué dicen.
@Suite("IngestionMessageBook · D-175, D-176 · el motivo en castellano")
struct IngestionMessageBookTests {

    static func error(
        _ pattern: String, _ message: String, federation: FederationCode? = nil, position: Int
    ) -> IngestionMessage {
        IngestionMessage(
            kind: .error, federation: federation, key: pattern, message: message,
            advice: "qué hacer con \(message)", block: nil, position: position)
    }

    static func warning(
        _ reason: String, _ message: String, block: IngestionSkipBlock,
        federation: FederationCode? = nil
    ) -> IngestionMessage {
        IngestionMessage(
            kind: .warning, federation: federation, key: reason, message: message,
            advice: "qué hacer con \(message)", block: block, position: 0)
    }

    static let timeout =
        #"Application.FederationError.transportFailure(url: "https://www.rffm.es/x", reason: "HTTPClientError.deadlineExceeded")"#

    // ── Los errores, por patrón ──

    @Test("Un error toma la frase y el qué hacer de la fila cuyo patrón casa con su texto")
    func errorMatchesItsPattern() {
        let book = IngestionMessageBook([
            Self.error(#"FederationError\.coordinateNotFound"#, "no encuentra", position: 1),
            Self.error(#"FederationError\.transportFailure"#, "no contesta", position: 2),
        ])

        let text = book.forError(Self.timeout, federation: .rffm)

        #expect(text.message == "no contesta")
        #expect(text.advice == "qué hacer con no contesta")
    }

    @Test("Si casan dos patrones, manda el de orden más bajo, aunque esté después en la lista")
    func lowestPositionWins() {
        let book = IngestionMessageBook([
            Self.error(#"FederationError\.transportFailure"#, "no se pudo hablar", position: 20),
            Self.error(#"transportFailure.*deadlineExceeded"#, "no contestó a tiempo", position: 10),
        ])

        #expect(book.forError(Self.timeout, federation: .rffm).message == "no contestó a tiempo")
    }

    @Test("Una fila de otra federación no casa; una sin federación casa con todas")
    func federationOfTheRow() {
        let book = IngestionMessageBook([
            Self.error(#"transportFailure"#, "la de la FCF", federation: .fcf, position: 1),
            Self.error(#"transportFailure"#, "la de todas", position: 2),
        ])

        #expect(book.forError(Self.timeout, federation: .rffm).message == "la de todas")
        #expect(book.forError(Self.timeout, federation: .fcf).message == "la de la FCF")
    }

    @Test("Un error que no casa con ningún patrón dice la frase genérica")
    func unknownErrorGetsTheGenericText() {
        let book = IngestionMessageBook([
            Self.error(#"FederationError\.coordinateNotFound"#, "no encuentra", position: 1)
        ])

        #expect(book.forError("PSQLError(code: server)", federation: .rffm) == IngestionMessageBook.unknownError)
    }

    @Test("Un patrón que no es una expresión regular válida se salta, sin romper la lectura")
    func brokenPatternIsSkipped() {
        let book = IngestionMessageBook([
            Self.error(#"transportFailure("#, "rota", position: 1),
            Self.error(#"transportFailure"#, "la buena", position: 2),
        ])

        #expect(book.forError(Self.timeout, federation: .rffm).message == "la buena")
    }

    @Test("Un patrón de error no casa como aviso, ni uno de aviso como error")
    func kindsDoNotMix() {
        let book = IngestionMessageBook([
            Self.warning("missing_match_date", "sin fecha", block: .fixesItself),
            Self.error(#"missing_match_date"#, "un error", position: 1),
        ])

        #expect(book.forSkip(.missingMatchDate, federation: .rffm).message == "sin fecha")
        #expect(book.forError("missing_match_date", federation: .rffm).message == "un error")
    }

    // ── Los avisos, por motivo ──

    @Test("Un aviso toma la frase, el qué hacer y el bloque de la fila de su motivo, con el nombre del contrato")
    func warningMatchesItsReason() {
        let book = IngestionMessageBook([
            Self.warning("duplicate_club_name", "club repetido", block: .needsAttention),
            Self.warning("missing_match_date", "sin fecha", block: .fixesItself),
        ])

        let text = book.forSkip(.missingMatchDate, federation: .rffm)

        #expect(text.message == "sin fecha")
        #expect(text.advice == "qué hacer con sin fecha")
        #expect(text.block == .fixesItself)
    }

    @Test("La fila del aviso de su federación manda sobre la que vale para todas")
    func federationRowWinsForWarnings() {
        let book = IngestionMessageBook([
            Self.warning("missing_match_date", "la de todas", block: .fixesItself),
            Self.warning("missing_match_date", "la de la RFFM", block: .needsAttention, federation: .rffm),
        ])

        #expect(book.forSkip(.missingMatchDate, federation: .rffm).message == "la de la RFFM")
        #expect(book.forSkip(.missingMatchDate, federation: .fcf).message == "la de todas")
    }

    @Test("Un aviso sin fila dice la frase genérica, y va a «para mirar»")
    func unknownWarningNeedsAttention() {
        let book = IngestionMessageBook([])

        let text = book.forSkip(.unidentifiedScorer, federation: .rffm)

        #expect(text == IngestionMessageBook.unknownWarning)
        #expect(text.block == .needsAttention)
    }

    @Test("Cada motivo tiene el nombre del contrato: el del código, en minúsculas y con guiones bajos")
    func contractNames() {
        #expect(IngestionSkip.Reason.duplicateClubName.contractName == "duplicate_club_name")
        #expect(IngestionSkip.Reason.ambiguousOpponentClub.contractName == "ambiguous_opponent_club")
        #expect(IngestionSkip.Reason.unreadableMatchReport.contractName == "unreadable_match_report")
    }
}
