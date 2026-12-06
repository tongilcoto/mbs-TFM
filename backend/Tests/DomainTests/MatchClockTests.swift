import Foundation
import Testing
@testable import Domain

/// Nivel 1 (§8.1): el reloj del directo (`D-166`, `D-168`), **cero I/O**: las cuatro marcas, en orden, y la primera
/// que llega es la que vale.
@Suite("MatchClock · D-166, D-168 · el reloj del directo")
struct MatchClockTests {

    static func instant(_ iso: String) -> Date { try! Date(iso, strategy: .iso8601) }
    static let t0 = instant("2026-12-13T10:00:00Z")
    static let t1 = instant("2026-12-13T10:36:00Z")
    static let t2 = instant("2026-12-13T10:50:00Z")
    static let t3 = instant("2026-12-13T11:27:00Z")

    @Test("sin marcas, el reloj está vacío")
    func emptyClock() {
        let clock = MatchClock.empty
        for mark in MatchClock.Mark.allCases { #expect(clock[mark] == nil) }
    }

    @Test("las cuatro marcas, en orden, quedan con su hora")
    func recordsTheFourMarksInOrder() throws {
        let clock = try MatchClock.empty
            .recording(.firstHalfStart, at: Self.t0)
            .recording(.firstHalfEnd, at: Self.t1)
            .recording(.secondHalfStart, at: Self.t2)
            .recording(.secondHalfEnd, at: Self.t3)
        #expect(clock == MatchClock(firstHalfStart: Self.t0, firstHalfEnd: Self.t1,
                                    secondHalfStart: Self.t2, secondHalfEnd: Self.t3))
    }

    @Test("una marca ya apuntada se queda como estaba: vale la primera (D-168)")
    func theFirstOneWins() throws {
        let clock = try MatchClock.empty.recording(.firstHalfStart, at: Self.t0)
        #expect(try clock.recording(.firstHalfStart, at: Self.t1) == clock)
    }

    @Test("una marca sin la anterior no vale", arguments: [
        MatchClock.Mark.firstHalfEnd, .secondHalfStart, .secondHalfEnd,
    ])
    func needsThePreviousMark(_ mark: MatchClock.Mark) {
        #expect(throws: DomainError.invalidValue(field: "mark", reason: "falta la marca anterior")) {
            try MatchClock.empty.recording(mark, at: Self.t1)
        }
    }

    @Test("una marca antes que la anterior no vale")
    func cannotGoBackInTime() throws {
        let clock = try MatchClock.empty.recording(.firstHalfStart, at: Self.t1)
        #expect(throws: DomainError.invalidValue(field: "at", reason: "es anterior a la marca anterior")) {
            try clock.recording(.firstHalfEnd, at: Self.t0)
        }
    }

    @Test("a la misma hora que la anterior, sí")
    func sameInstantAsThePreviousIsFine() throws {
        let clock = try MatchClock.empty.recording(.firstHalfStart, at: Self.t0)
        #expect(try clock.recording(.firstHalfEnd, at: Self.t0).firstHalfEnd == Self.t0)
    }
}
