import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 2 (§8.1): apuntar una marca del reloj del directo (`AD.2`, `D-166`, `D-168`), con los repositorios
/// falseados. El partido de `AppearanceUseCaseTests`: el 4 de octubre a las 18:00 de Madrid.
@Suite("RecordClockMark · AD.2 · el reloj del directo")
struct MatchClockUseCaseTests {
    typealias A = AppearanceUseCaseTests

    static func record(_ s: A.Seeded) -> RecordClockMark {
        RecordClockMark(matches: FakeMatchRepository(store: s.store), competitions: FakeCompetitionRepository(store: s.store),
                        seasons: FakeSeasonRepository(store: s.store), teams: FakeTeamRepository(store: s.store))
    }

    @Test("una marca queda con la hora del móvil, y la cabecera del acta la lleva")
    func recordsAMark() async throws {
        let s = try await A.seed()
        let clock = try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.after)
        #expect(clock.firstHalfStart == A.after)
        #expect(await s.store.clocks[s.match.id]?.firstHalfStart == A.after)
        let detail = try await A.getMatch(s).execute(actor: A.actor, id: s.match.id)
        #expect(detail.clock.firstHalfStart == A.after)
    }

    @Test("sin marcas, la cabecera lleva el reloj vacío")
    func headerWithoutMarks() async throws {
        let s = try await A.seed()
        #expect(try await A.getMatch(s).execute(actor: A.actor, id: s.match.id).clock == .empty)
    }

    @Test("otra vez la misma marca: vale la primera, sin escribir (D-168)")
    func theFirstOneWins() async throws {
        let s = try await A.seed()
        _ = try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.opening)
        let writes = await s.store.writes
        let clock = try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.after)
        #expect(clock.firstHalfStart == A.opening)
        #expect(await s.store.writes == writes)
    }

    @Test("un reenvío de una marca ya apuntada vale aunque entretanto se haya cargado el acta (D-165)")
    func aResendAfterTheReportLoads() async throws {
        let s = try await A.seed()
        _ = try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.after)
        await s.store.seed(reportCopy: MatchReportCopy(loadedAt: A.after, lineup: []), for: s.match.id)
        let clock = try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.after)
        #expect(clock.firstHalfStart == A.after)
    }

    @Test("con una hora de antes de abrirse el acta, o con el acta cargada, no (D-164, D-137)")
    func notBeforeOpeningNorWithReport() async throws {
        let s = try await A.seed()
        await #expect(throws: DomainError.matchNotStarted) {
            try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.before)
        }
        await s.store.seed(reportCopy: MatchReportCopy(loadedAt: A.after, lineup: []), for: s.match.id)
        await #expect(throws: DomainError.matchReportLoaded) {
            try await Self.record(s).execute(matchID: s.match.id, mark: .firstHalfStart, at: A.after)
        }
    }

    @Test("una marca fuera de orden no vale")
    func outOfOrder() async throws {
        let s = try await A.seed()
        await #expect(throws: DomainError.invalidValue(field: "mark", reason: "falta la marca anterior")) {
            try await Self.record(s).execute(matchID: s.match.id, mark: .secondHalfStart, at: A.after)
        }
    }

    @Test("un partido entre rivales es 404, como el que no existe (D-130); en una temporada archivada, no se apunta")
    func matchOfTheClubInAnOpenSeason() async throws {
        let s = try await A.seed()
        await #expect(throws: ApplicationError.matchNotFound(id: "\(s.rivals.id)")) {
            try await Self.record(s).execute(matchID: s.rivals.id, mark: .firstHalfStart, at: A.after)
        }
        await #expect(throws: DomainError.seasonArchived(label: "2023/24")) {
            try await Self.record(s).execute(matchID: s.archivedMatch.id, mark: .firstHalfStart, at: A.after)
        }
    }
}
