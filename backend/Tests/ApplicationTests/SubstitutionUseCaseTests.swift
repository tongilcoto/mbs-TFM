import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 2 (§8.1): los cambios del directo (AD.4a, D-169), con los repositorios falseados. El partido de
/// `AppearanceUseCaseTests`; Juan, titular con «Jugado», y Pedro y el refuerzo, convocados en el banquillo.
@Suite("Substitutions · AD.4a · los cambios del directo")
struct SubstitutionUseCaseTests {
    typealias A = AppearanceUseCaseTests

    static func repositories(_ s: A.Seeded) -> SubstitutionRepositories {
        SubstitutionRepositories(
            matches: FakeMatchRepository(store: s.store), competitions: FakeCompetitionRepository(store: s.store),
            seasons: FakeSeasonRepository(store: s.store), teams: FakeTeamRepository(store: s.store),
            appearances: FakeAppearanceRepository(store: s.store), cards: FakeCardRepository(store: s.store),
            substitutions: FakeSubstitutionRepository(store: s.store))
    }

    static func create(_ s: A.Seeded) -> CreateSubstitution {
        CreateSubstitution(repositories: repositories(s), clock: FixedClock(instant: A.after), ids: SequentialUUIDProvider())
    }

    static func command(_ s: A.Seeded, _ minute: Int, out: [Player], in players: [Player],
                        id: SubstitutionID? = nil) -> CreateSubstitution.Command {
        .init(id: id, matchID: s.match.id, teamID: s.cadeteA.id, minute: minute,
              playersOut: out.map(\.id), playersIn: players.map(\.id))
    }

    /// Juan titular; Pedro y el refuerzo, en el banquillo.
    static func lineup(_ s: A.Seeded) async throws {
        _ = try await A.recorded(s, s.juan, .jugado)
        _ = try await A.recorded(s, s.pedro, .convocadoSinMinutos)
        _ = try await A.recorded(s, s.refuerzo, .convocadoSinMinutos)
    }

    static func status(_ s: A.Seeded, _ player: Player) async -> AppearanceStatus? {
        await s.store.appearances.first { $0.playerID == player.id }?.status
    }

    @Test("un cambio se guarda, y el que entra pasa a «Jugado»")
    func recordsAChange() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        let recorded = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        #expect(recorded.created)
        #expect(recorded.value.minute.value == 27)
        #expect(await Self.status(s, s.pedro) == .jugado)
        let list = try await ListSubstitutions(repositories: Self.repositories(s)).execute(matchID: s.match.id)
        #expect(list.map(\.id) == [recorded.value.id])
    }

    @Test("el que salió puede volver a entrar")
    func aPlayerCanComeBack() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        _ = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        let back = try await Self.create(s).record(Self.command(s, 40, out: [s.pedro], in: [s.juan]))
        #expect(back.created)
    }

    @Test("el que sale tiene que estar en el campo; tampoco el expulsado")
    func whoLeavesMustBeOnTheField() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        await #expect(throws: DomainError.invalidValue(field: "playersOut", reason: "\(s.pedro.id) no está en el campo")) {
            try await Self.create(s).record(Self.command(s, 27, out: [s.pedro], in: [s.refuerzo]))
        }
        await s.store.save(Card(id: CardID(raw: UUID()), playerID: s.juan.id, matchID: s.match.id, teamID: s.cadeteA.id,
                                type: .roja, minute: try MatchMinute(20), createdAt: A.epoch, updatedAt: A.epoch))
        await #expect(throws: DomainError.invalidValue(field: "playersOut", reason: "\(s.juan.id) no está en el campo")) {
            try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        }
    }

    @Test("el que entra tiene que estar convocado y fuera del campo")
    func whoComesOnMustBeOnTheBench() async throws {
        let s = try await A.seed()
        _ = try await A.recorded(s, s.juan, .jugado)
        _ = try await A.recorded(s, s.refuerzo, .jugado)
        await #expect(throws: DomainError.invalidValue(field: "playersIn", reason: "\(s.pedro.id) no está convocado")) {
            try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        }
        await #expect(throws: DomainError.invalidValue(field: "playersIn", reason: "\(s.refuerzo.id) ya está en el campo")) {
            try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.refuerzo]))
        }
    }

    @Test("con el id del móvil, un reenvío devuelve el mismo cambio y no crea otro (D-165)")
    func aResendWithTheMobileIDIsHarmless() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        let id = SubstitutionID(raw: UUID())
        let first = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro], id: id))
        let again = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro], id: id))
        #expect(first.created && !again.created)
        #expect(again.value == first.value)
        #expect(await s.store.substitutions.count == 1)
    }

    @Test("deshacer quita el cambio entero, y el que entró vuelve a «Convocado sin minutos» (DW-48)")
    func undoingAChange() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        let change = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro])).value
        try await DeleteSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.after))
            .execute(change.id)
        #expect(await s.store.substitutions.isEmpty)
        #expect(await Self.status(s, s.pedro) == .convocadoSinMinutos)
        #expect(await Self.status(s, s.juan) == .jugado)
    }

    @Test("deshacer la vuelta del que salió le deja en «Jugado»: ya jugó antes")
    func undoingAComebackKeepsPlayed() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        _ = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        let back = try await Self.create(s).record(Self.command(s, 40, out: [s.pedro], in: [s.juan])).value
        try await DeleteSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.after))
            .execute(back.id)
        #expect(await Self.status(s, s.juan) == .jugado)
    }

    @Test("corregir el minuto, desde la web normal")
    func correctingTheMinute() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        let change = try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro])).value
        let moved = try await UpdateSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.after))
            .execute(change.id, minute: 29)
        #expect(moved.minute.value == 29)
        #expect(await s.store.substitutions.first?.minute.value == 29)
    }

    @Test("corregir o deshacer uno que no existe es 404")
    func unknownChange() async throws {
        let s = try await A.seed()
        let id = SubstitutionID(raw: UUID())
        await #expect(throws: ApplicationError.substitutionNotFound(id: "\(id)")) {
            try await UpdateSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.after))
                .execute(id, minute: 10)
        }
        await #expect(throws: ApplicationError.substitutionNotFound(id: "\(id)")) {
            try await DeleteSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.after)).execute(id)
        }
    }

    @Test("antes de abrirse el acta, o con ella cargada, no (D-164)")
    func notBeforeOpeningNorWithReport() async throws {
        let s = try await A.seed()
        try await Self.lineup(s)
        let early = CreateSubstitution(repositories: Self.repositories(s), clock: FixedClock(instant: A.before),
                                       ids: SequentialUUIDProvider())
        await #expect(throws: DomainError.matchNotStarted) {
            try await early.record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        }
        await s.store.seed(reportCopy: MatchReportCopy(loadedAt: A.after, lineup: []), for: s.match.id)
        await #expect(throws: DomainError.matchReportLoaded) {
            try await Self.create(s).record(Self.command(s, 27, out: [s.juan], in: [s.pedro]))
        }
    }
}
