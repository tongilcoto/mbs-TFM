import Foundation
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

    // ── El estado de la pasada y su motivo (D-176) ──

    static let book = IngestionMessageBook([
        Self.error(#"transportFailure"#, "no contesta", position: 1),
        Self.warning("duplicate_club_name", "club repetido", block: .needsAttention),
        Self.warning("unidentified_team", "sin código", block: .needsAttention),
        Self.warning("missing_match_date", "sin fecha", block: .fixesItself),
    ])

    static func run(
        _ outcome: IngestionOutcome, error: String? = nil, skipped: [IngestionSkip.Reason] = []
    ) -> IngestionRun {
        let start = Date(timeIntervalSince1970: 1_800_000_000)
        var run = try! IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: CompetitionID(raw: UUID()), kind: .calendar,
            startedAt: start, finishedAt: outcome == .accepted ? nil : start.addingTimeInterval(5),
            outcome: outcome, error: outcome == .failed ? (error ?? "transportFailure") : nil)
        run.skipped = skipped.enumerated().map { IngestionSkip(reason: $1, detail: "dato \($0)") }
        return run
    }

    @Test("Una pasada fallida o pendiente tiene el estado de su desenlace")
    func statusOfFailedAndAccepted() {
        #expect(Self.book.status(of: Self.run(.failed), federation: .rffm) == .failed)
        #expect(Self.book.status(of: Self.run(.accepted), federation: .rffm) == .accepted)
    }

    @Test("Terminada bien con algo «para mirar» está «Con avisos»; con solo lo que se arregla solo, «Terminada bien»")
    func warningOnlyWithAttention() {
        #expect(Self.book.status(of: Self.run(.succeeded, skipped: [.missingMatchDate, .duplicateClubName]),
                                 federation: .rffm) == .warning)
        #expect(Self.book.status(of: Self.run(.succeeded, skipped: [.missingMatchDate, .missingMatchDate]),
                                 federation: .rffm) == .succeeded)
        #expect(Self.book.status(of: Self.run(.succeeded), federation: .rffm) == .succeeded)
    }

    @Test("Un aviso sin fila en la tabla cuenta como «para mirar»: la pasada está «Con avisos»")
    func unknownReasonMakesAWarning() {
        #expect(Self.book.status(of: Self.run(.succeeded, skipped: [.unidentifiedScorer]), federation: .rffm) == .warning)
    }

    @Test("Los motivos «para mirar» son los de ese bloque y los que no tienen fila")
    func attentionReasons() {
        let reasons = Self.book.attentionReasons(federation: .rffm)
        #expect(reasons.contains(.duplicateClubName))
        #expect(reasons.contains(.unidentifiedScorer))
        #expect(!reasons.contains(.missingMatchDate))
    }

    @Test("El motivo de una fallida es el de su error")
    func reasonOfFailed() {
        let text = Self.book.reason(of: Self.run(.failed), federation: .rffm)
        #expect(text?.message == "no contesta")
        #expect(text?.advice == "qué hacer con no contesta")
    }

    @Test("El motivo de una con avisos es el de su aviso «para mirar» más repetido, con cuántas veces sale")
    func reasonOfWarning() {
        let run = Self.run(.succeeded, skipped: [
            .missingMatchDate, .missingMatchDate, .missingMatchDate,
            .unidentifiedTeam, .duplicateClubName, .duplicateClubName,
        ])
        let text = Self.book.reason(of: run, federation: .rffm)
        #expect(text?.message == "club repetido")
        #expect(text?.advice == "qué hacer con club repetido")
    }

    @Test("Si dos avisos «para mirar» se repiten igual, el motivo es el del primero que salió")
    func reasonOfWarningOnATie() {
        let one = Self.run(.succeeded, skipped: [.unidentifiedTeam, .duplicateClubName])
        #expect(Self.book.reason(of: one, federation: .rffm)?.message == "sin código")
        let other = Self.run(.succeeded, skipped: [.duplicateClubName, .unidentifiedTeam])
        #expect(Self.book.reason(of: other, federation: .rffm)?.message == "club repetido")
    }

    @Test("Una pasada terminada bien sin avisos, o pendiente, no tiene motivo")
    func noReason() {
        #expect(Self.book.reason(of: Self.run(.succeeded, skipped: [.missingMatchDate]), federation: .rffm) == nil)
        #expect(Self.book.reason(of: Self.run(.accepted), federation: .rffm) == nil)
    }

    @Test("Cada opción del filtro deja pasar sus estados; «Para revisar», las fallidas y las con avisos")
    func filters() {
        #expect(IngestionRunFilter.review.includes(.failed))
        #expect(IngestionRunFilter.review.includes(.warning))
        #expect(!IngestionRunFilter.review.includes(.succeeded))
        #expect(!IngestionRunFilter.review.includes(.accepted))
        for status in IngestionRunStatus.allCases {
            #expect(IngestionRunFilter(rawValue: status.rawValue)?.includes(status) == true, "\(status)")
        }
        #expect(!IngestionRunFilter.succeeded.includes(.warning))
    }
}
