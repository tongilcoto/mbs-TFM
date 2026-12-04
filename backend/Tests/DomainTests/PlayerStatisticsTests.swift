import Foundation
import Testing
@testable import Domain

/// Las cifras de un jugador y el ciclo de amarillas (plan R10, decisiones 4, 7, 11 y 12;
/// `D-45`, `D-132`, `D-152`, `D-153`, `D-155`).
@Suite("PlayerStatistics · D-155 · D-156 · las cifras del jugador y el ciclo de amarillas")
struct PlayerStatisticsTests {
    // ── El ciclo de amarillas ───────────────────────────────────────────────

    @Test("le faltan las que van al final del tramo; recién llegado a uno, cuenta hacia el siguiente")
    func yellowsLeft() {
        let cycle = YellowCycle(thresholds: [5, 10, 15, 20])
        #expect(cycle.yellowsLeft(count: 0) == 5)
        #expect(cycle.yellowsLeft(count: 4) == 1)
        #expect(cycle.yellowsLeft(count: 5) == 5)
        #expect(cycle.yellowsLeft(count: 13) == 2)
    }

    @Test("pasado el último tramo, se repite su anchura (D-155)")
    func repeatsTheLastWidth() {
        let cycle = YellowCycle(thresholds: [5, 10, 13, 16])
        #expect(cycle.yellowsLeft(count: 16) == 3)
        #expect(cycle.isThreshold(19))
        #expect(cycle.isThreshold(22))
        #expect(!cycle.isThreshold(20))
        #expect(YellowCycle(thresholds: [5]).isThreshold(10))
    }

    @Test("el umbral es el final de un tramo, no cualquier amarilla")
    func thresholds() {
        let cycle = YellowCycle(thresholds: [5, 10])
        #expect(cycle.isThreshold(5))
        #expect(!cycle.isThreshold(4))
        #expect(!cycle.isThreshold(0))
    }

    @Test("sin tramos no hay cuenta (D-10)")
    func noBrackets() {
        let cycle = YellowCycle(thresholds: [])
        #expect(!cycle.hasBrackets)
        #expect(cycle.yellowsLeft(count: 7) == nil)
        #expect(!cycle.isThreshold(5))
    }

    // ── Las cifras ──────────────────────────────────────────────────────────

    static let me = PlayerID(raw: UUID())
    static let (ours, other, rival) = (TeamID(raw: UUID()), TeamID(raw: UUID()), TeamID(raw: UUID()))
    static let epoch = Date(timeIntervalSince1970: 1_760_000_000)

    static func appearance(_ team: TeamID, _ status: AppearanceStatus, minutes: Int? = nil,
                           match: MatchID = MatchID(raw: UUID())) throws -> Appearance {
        Appearance(id: AppearanceID(raw: UUID()), playerID: me, matchID: match, teamID: team, status: status,
                   minutes: try minutes.map(MinutesPlayed.init), createdAt: epoch, updatedAt: epoch)
    }

    static func goal(for scoring: TeamID, against conceding: TeamID, ownGoal: Bool = false,
                     match: MatchID = MatchID(raw: UUID())) -> Goal {
        Goal(id: GoalID(raw: UUID()), matchID: match, scoringTeamID: scoring, concedingTeamID: conceding,
             scorer: me, ownGoal: ownGoal, createdAt: epoch, updatedAt: epoch)
    }

    static func card(_ team: TeamID, _ type: CardType) -> Card {
        Card(id: CardID(raw: UUID()), playerID: me, matchID: MatchID(raw: UUID()), teamID: team, type: type,
             createdAt: epoch, updatedAt: epoch)
    }

    @Test("los jugados y los sin minutos aparte; los minutos, de los que los tienen (D-132)")
    func appearances() throws {
        let events = PlayerEvents(
            player: Self.me,
            appearances: [try Self.appearance(Self.ours, .jugado, minutes: 70), try Self.appearance(Self.ours, .jugado),
                          try Self.appearance(Self.ours, .convocadoSinMinutos), try Self.appearance(Self.ours, .bajaMedica)],
            scored: [], assisted: [], conceded: [], cards: [])
        #expect(events.line() == PlayerStatsLine(played: 2, benchOnly: 1, minutes: 70, matchesWithMinutes: 1))
    }

    @Test("los goles sin los de propia puerta, que van aparte; los encajados, de portero (D-152, D-153)")
    func goals() {
        let events = PlayerEvents(
            player: Self.me, appearances: [],
            scored: [Self.goal(for: Self.ours, against: Self.rival),
                     Self.goal(for: Self.rival, against: Self.ours, ownGoal: true)],
            assisted: [Self.goal(for: Self.ours, against: Self.rival)],
            conceded: [Self.goal(for: Self.rival, against: Self.ours), Self.goal(for: Self.rival, against: Self.ours)],
            cards: [Self.card(Self.ours, .amarilla), Self.card(Self.ours, .roja)])
        let line = events.line()
        #expect((line.goals, line.ownGoals, line.conceded, line.assists) == (1, 1, 2, 1))
        #expect((line.yellowCards, line.redCards) == (1, 1))
        #expect(line.everGoalkeeper)
    }

    @Test("con un equipo, solo lo hecho con él: el gol en propia puerta, del equipo que encaja (D-128)")
    func byTeam() throws {
        let events = PlayerEvents(
            player: Self.me,
            appearances: [try Self.appearance(Self.ours, .jugado), try Self.appearance(Self.other, .jugado)],
            scored: [Self.goal(for: Self.other, against: Self.rival),
                     Self.goal(for: Self.rival, against: Self.ours, ownGoal: true)],
            assisted: [], conceded: [], cards: [Self.card(Self.other, .amarilla)])
        #expect(events.teams == [Self.ours, Self.other])
        #expect(events.line(with: Self.ours) == PlayerStatsLine(played: 1, ownGoals: 1))
        #expect(events.line(with: Self.other) == PlayerStatsLine(played: 1, goals: 1, yellowCards: 1))
        #expect(events.line().played == 2)
    }

    @Test("los partidos en que marcó figurando «Convocado sin minutos», una vez cada uno")
    func benchGoals() throws {
        let (bench, played) = (MatchID(raw: UUID()), MatchID(raw: UUID()))
        let events = PlayerEvents(
            player: Self.me,
            appearances: [try Self.appearance(Self.ours, .convocadoSinMinutos, match: bench),
                          try Self.appearance(Self.ours, .jugado, match: played)],
            scored: [Self.goal(for: Self.ours, against: Self.rival, match: bench),
                     Self.goal(for: Self.ours, against: Self.rival, match: bench),
                     Self.goal(for: Self.ours, against: Self.rival, match: played)],
            assisted: [], conceded: [], cards: [])
        #expect(events.benchGoalMatches() == [bench])
    }
}
