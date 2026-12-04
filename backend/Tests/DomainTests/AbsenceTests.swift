import Foundation
import Testing
@testable import Domain

/// Nivel 1 (§8.1): las reglas de una ausencia (R8.5), **cero I/O**: las fechas, en
/// curso / por empezar / cerrada según el día de Madrid (`D-38`, `D-142`), el inicio
/// dentro de la temporada (`D-140`, punto 4) y el comentario (`D-141`).
@Suite("Absence · D-38, D-140, D-141, D-142 · las reglas de una ausencia")
struct AbsenceTests {

    /// Un día sin hora, como los guarda el dominio: a las 00:00 UTC.
    static func day(_ iso: String) -> Date {
        try! Date("\(iso)T00:00:00Z", strategy: .iso8601)
    }

    static func instant(_ iso: String) -> Date {
        try! Date(iso, strategy: .iso8601)
    }

    static func dates(
        _ start: String, expected: String? = nil, actual: String? = nil
    ) throws -> AbsenceDates {
        try AbsenceDates(
            start: day(start),
            expectedReturn: expected.map { day($0) },
            actualReturn: actual.map { day($0) })
    }

    // ── Las fechas ──────────────────────────────────────────────────────────

    @Test("las vueltas pueden ser el mismo día del inicio o después, y faltar")
    func acceptsReturnsFromTheStart() throws {
        _ = try Self.dates("2026-11-10")
        _ = try Self.dates("2026-11-10", expected: "2026-11-10", actual: "2026-11-10")
        _ = try Self.dates("2026-11-10", expected: "2026-12-01", actual: "2026-11-20")
    }

    @Test("una vuelta anterior al inicio no vale, y dice cuál", arguments: [
        ("2026-11-09", nil, "expectedReturnDate"),
        (nil, "2026-11-09", "actualReturnDate"),
    ] as [(String?, String?, String)])
    func rejectsAReturnBeforeTheStart(_ expected: String?, _ actual: String?, _ field: String) {
        #expect(throws: DomainError.invalidValue(field: field, reason: "no puede ser anterior al inicio")) {
            try Self.dates("2026-11-10", expected: expected, actual: actual)
        }
    }

    // ── En curso, por empezar, cerrada (D-38, D-142) ────────────────────────

    @Test("sin vuelta: por empezar antes del inicio, en curso desde el inicio", arguments: [
        ("2026-11-09T22:59:59Z", AbsenceState.notStarted),  // 23:59:59 del 9 en Madrid
        ("2026-11-09T23:00:00Z", AbsenceState.active),      // 00:00 del 10 en Madrid
    ])
    func withoutReturnItStartsOnItsDay(_ iso: String, _ state: AbsenceState) throws {
        #expect(try Self.dates("2026-11-10").state(on: Self.instant(iso)) == state)
    }

    @Test("con la vuelta futura sigue en curso, y el día de la vuelta está cerrada (D-142)", arguments: [
        ("2026-11-19T22:59:59Z", AbsenceState.active),  // 23:59:59 del 19 en Madrid
        ("2026-11-19T23:00:00Z", AbsenceState.closed),  // 00:00 del 20, el día de la vuelta
    ])
    func aFutureReturnKeepsItActive(_ iso: String, _ state: AbsenceState) throws {
        let dates = try Self.dates("2026-11-10", actual: "2026-11-20")
        #expect(dates.state(on: Self.instant(iso)) == state)
    }

    @Test("la vuelta prevista no cuenta: pasada y sin vuelta, sigue en curso")
    func theExpectedReturnDoesNotClose() throws {
        let dates = try Self.dates("2026-11-10", expected: "2026-11-15")
        #expect(dates.state(on: Self.instant("2026-11-25T12:00:00Z")) == .active)
    }

    @Test("cerrada antes de empezar: con la vuelta el mismo día del inicio, nunca está en curso")
    func aSameDayReturnIsNeverActive() throws {
        let dates = try Self.dates("2026-11-10", actual: "2026-11-10")
        #expect(dates.state(on: Self.instant("2026-11-10T12:00:00Z")) == .closed)
        #expect(dates.state(on: Self.instant("2026-11-09T12:00:00Z")) == .notStarted)
    }

    @Test("solo «en curso» es isActive")
    func onlyActiveIsActive() {
        #expect(AbsenceState.active.isActive)
        #expect(!AbsenceState.notStarted.isActive)
        #expect(!AbsenceState.closed.isActive)
    }

    // ── El inicio, dentro de la temporada (D-140, punto 4) ──────────────────

    static let season = try! Season(
        id: SeasonID(raw: UUID()), label: SeasonLabel("2026/27"), federationSeasonID: nil,
        createdAt: Date(timeIntervalSince1970: 0), updatedAt: Date(timeIntervalSince1970: 0))

    @Test("el inicio, del 1 de julio al 30 de junio; las vueltas, libres", arguments: [
        "2026-07-01", "2027-06-30",
    ])
    func acceptsAStartInsideTheSeason(_ start: String) throws {
        let dates = try Self.dates(start, actual: "2027-09-15")
        try dates.requireStart(in: Self.season)
    }

    @Test("un inicio fuera de la temporada no vale", arguments: ["2026-06-30", "2027-07-01"])
    func rejectsAStartOutsideTheSeason(_ start: String) throws {
        let dates = try Self.dates(start)
        #expect(throws: DomainError.invalidValue(
            field: "startDate", reason: "tiene que caer en la temporada 2026/27")
        ) {
            try dates.requireStart(in: Self.season)
        }
    }

    @Test("la tarjeta que la provocó, solo en una sanción (D-154)", arguments: AbsenceType.allCases)
    func cardOnlyOnASanction(_ type: AbsenceType) throws {
        let card = CardID(raw: UUID())
        try Absence.requireCard(nil, for: type)
        if type == .sancion {
            try Absence.requireCard(card, for: type)
        } else {
            #expect(throws: DomainError.invalidValue(field: "cardId", reason: "solo en una sanción")) {
                try Absence.requireCard(card, for: type)
            }
        }
    }
}
