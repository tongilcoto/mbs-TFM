import Foundation
import Testing
@testable import Domain

/// Las cuentas de la pestaña Estadísticas (plan R10, decisiones 2 y 3; `D-156`): el
/// rendimiento con su racha, y el desglose de un conjunto de goles.
@Suite("TeamStatistics · D-156 · el rendimiento y el desglose de goles")
struct TeamStatisticsTests {
    static let us = TeamID(raw: UUID())
    static let them = TeamID(raw: UUID())
    static let epoch = Date(timeIntervalSince1970: 1_760_000_000)

    /// La jornada de cada partido es su día: así la racha dice su número.
    static func match(day: Int, home: Bool, _ ours: Int?, _ theirs: Int?, rest: Bool = false) throws -> Match {
        let result = try ours.flatMap { o in try theirs.map { t in
            try MatchResult(homeScore: home ? o : t, awayScore: home ? t : o) } }
        return try Match(
            id: MatchID(raw: UUID()), competitionID: CompetitionID(raw: UUID()), roundID: round(day),
            kickoff: Kickoff(date: epoch.addingTimeInterval(Double(day) * 86_400)),
            homeTeamID: home ? us : them, awayTeamID: home ? them : us, result: result,
            status: result == nil ? .programado : .finalizado, isRestDay: rest, createdAt: epoch, updatedAt: epoch)
    }

    static let rounds = (1...10).map { _ in RoundID(raw: UUID()) }
    static func round(_ day: Int) -> RoundID { rounds[day - 1] }
    static let numbers = Dictionary(uniqueKeysWithValues: rounds.enumerated().map { ($1, $0 + 1) })
    /// Hoy, por defecto, después de todos los partidos de las pruebas.
    static func of(_ matches: [Match], today: Date = epoch.addingTimeInterval(30 * 86_400)) -> TeamPerformance {
        TeamPerformance.of(us, matches: matches, roundNumbers: numbers, today: today)
    }
    static func form(_ entries: (Int, TeamOutcome)...) -> [Streak] {
        entries.map { Streak(roundNumber: $0.0, outcome: $0.1) }
    }
    /// Las cifras de una línea, con su racha aparte (`streak`), que se compara sin el
    /// partido de cada cuadro.
    static func figures(_ line: PerformanceLine) -> PerformanceLine {
        PerformanceLine(played: line.played, won: line.won, drawn: line.drawn, lost: line.lost,
                        goalsFor: line.goalsFor, goalsAgainst: line.goalsAgainst, points: line.points, form: [])
    }

    // ── El rendimiento ──────────────────────────────────────────────────────

    @Test("total, en casa y fuera cuentan los partidos con marcador, y los puntos son 3, 1, 0")
    func performanceCountsPlayedMatches() throws {
        let matches = [try Self.match(day: 1, home: true, 3, 1), try Self.match(day: 2, home: false, 0, 2),
                       try Self.match(day: 3, home: true, 1, 1), try Self.match(day: 4, home: false, nil, nil)]
        let p = Self.of(matches)
        #expect(Self.figures(p.total) == PerformanceLine(played: 3, won: 1, drawn: 1, lost: 1, goalsFor: 4,
                                                         goalsAgainst: 4, points: 4, form: []))
        #expect(p.total.form.map(\.streak) == Self.form((3, .draw), (2, .loss), (1, .win)))
        #expect(Self.figures(p.home) == PerformanceLine(played: 2, won: 1, drawn: 1, lost: 0, goalsFor: 4,
                                                        goalsAgainst: 2, points: 4, form: []))
        #expect(p.home.form.map(\.streak) == Self.form((3, .draw), (1, .win)))
        #expect(Self.figures(p.away) == PerformanceLine(played: 1, won: 0, drawn: 0, lost: 1, goalsFor: 0,
                                                        goalsAgainst: 2, points: 0, form: []))
        #expect(p.away.form.map(\.streak) == Self.form((2, .loss)))
    }

    @Test("la racha es la de la clasificación: las 5 últimas jornadas con su número; el descanso, solo en la total")
    func formIsTheSharedOne() throws {
        let matches = try (1...7).map { try Self.match(day: $0, home: true, $0 % 2 == 0 ? 1 : 0, 0) }
            + [try Self.match(day: 8, home: true, nil, nil, rest: true)]
        let p = Self.of(matches)
        #expect(p.total.form.map(\.streak) == Self.form((8, .rest), (7, .draw), (6, .win), (5, .draw), (4, .win)))
        #expect(p.home.form.map(\.streak) == Self.form((7, .draw), (6, .win), (5, .draw), (4, .win), (3, .draw)))
    }

    @Test("un descanso que aún no ha llegado no entra en la racha; el que ya pasó, sí")
    func futureRestIsLeftOut() throws {
        let matches = try (1...7).map { try Self.match(day: $0, home: true, $0 % 2 == 0 ? 1 : 0, 0) }
            + [try Self.match(day: 8, home: true, nil, nil, rest: true),
               try Self.match(day: 10, home: true, nil, nil, rest: true)]
        let p = Self.of(matches, today: Self.epoch.addingTimeInterval(9 * 86_400))
        #expect(p.total.form.map(\.streak) == Self.form((8, .rest), (7, .draw), (6, .win), (5, .draw), (4, .win)))
        let before = Self.of(matches, today: Self.epoch.addingTimeInterval(7.5 * 86_400))
        #expect(before.total.form.map(\.streak) == Self.form((7, .draw), (6, .win), (5, .draw), (4, .win), (3, .draw)))
    }

    @Test("sin partidos con marcador, todo a cero y la racha vacía")
    func noPlayedMatches() throws {
        let p = Self.of([try Self.match(day: 1, home: true, nil, nil)])
        #expect(p.total == PerformanceLine(played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0,
                                           points: 0, form: []))
    }

    // ── El desglose ─────────────────────────────────────────────────────────

    static func goal(zone: GoalZone? = nil, attack: GoalSide? = nil, shot: GoalSide? = nil,
                     body: GoalBodyPart? = nil, play: GoalPlayType? = nil, assisted: Bool = false,
                     ownGoal: Bool = false) -> Goal {
        Goal(id: GoalID(raw: UUID()), matchID: MatchID(raw: UUID()), scoringTeamID: us, concedingTeamID: them,
             assisted: assisted, zone: zone, attackSide: attack, shotSide: shot, bodyPart: body, playType: play,
             ownGoal: ownGoal, createdAt: epoch, updatedAt: epoch)
    }

    @Test("cuenta los goles, los completados y los de propia puerta")
    func totals() {
        let b = GoalBreakdown.of([Self.goal(), Self.goal(zone: .areaChica), Self.goal(play: .trasCorner, ownGoal: true)])
        #expect(b.total == 3)
        #expect(b.completed == 2)
        #expect(b.ownGoals == 1)
    }

    @Test("el penalti va aparte: no cuenta en el área grande (plan R10, decisión 2)")
    func penaltyIsApart() {
        let b = GoalBreakdown.of([Self.goal(zone: .areaPenalti, play: .penalti), Self.goal(zone: .areaPenalti),
                                  Self.goal(zone: .areaChica), Self.goal(zone: .fueraArea)])
        #expect(b.zone.penalti == BreakdownCount(goals: 1, ownGoals: 0))
        #expect(b.zone.areaPenalti == BreakdownCount(goals: 1, ownGoals: 0))
        #expect(b.zone.areaChica == BreakdownCount(goals: 1, ownGoals: 0))
        #expect(b.zone.fueraArea == BreakdownCount(goals: 1, ownGoals: 0))
    }

    @Test("cada cifra lleva cuántos fueron en propia puerta")
    func ownGoalsInEachCount() {
        let b = GoalBreakdown.of([Self.goal(zone: .areaPenalti, play: .trasCorner, ownGoal: true),
                                  Self.goal(zone: .areaPenalti, play: .trasCorner)])
        #expect(b.zone.areaPenalti == BreakdownCount(goals: 2, ownGoals: 1))
        #expect(b.playType.trasCorner == BreakdownCount(goals: 2, ownGoals: 1))
    }

    @Test("los lados, la parte del cuerpo y la asistencia")
    func sidesBodyAndAssist() {
        let b = GoalBreakdown.of([Self.goal(attack: .izquierda, shot: .centro, body: .cabeza, assisted: true),
                                  Self.goal(attack: .izquierda, shot: .derecha, body: .pieDerecho)])
        #expect(b.attackSide.izquierda.goals == 2)
        #expect(b.shotSide.centro.goals == 1)
        #expect(b.shotSide.derecha.goals == 1)
        #expect(b.bodyPart.cabeza.goals == 1)
        #expect(b.bodyPart.pieDerecho.goals == 1)
        #expect(b.assisted == 1)
    }

    @Test("el dibujo: la jugada por lado del ataque; un gol sin lado no se pinta, pero cuenta en su jugada")
    func playsBySide() {
        let b = GoalBreakdown.of([Self.goal(attack: .derecha, play: .trasFalta), Self.goal(play: .trasFalta),
                                  Self.goal(attack: .izquierda, play: .trasCorner)])
        #expect(b.playsBySide.derecha.trasFalta == 1)
        #expect(b.playsBySide.izquierda.trasCorner == 1)
        #expect(b.playsBySide.centro == PlaysBySide(juegoAbierto: 0, faltaDirecta: 0, trasFalta: 0, trasCorner: 0))
        #expect(b.playType.trasFalta.goals == 2)
    }

    @Test("las casillas del área: la zona por lado del remate, sin penaltis ni faltas directas (D-163)")
    func zoneByShotSide() {
        // De jugada, atacando por la derecha y rematando por la izquierda desde fuera del área: suma en el icono
        // de la derecha y en la casilla de la izquierda.
        let b = GoalBreakdown.of([
            Self.goal(zone: .fueraArea, attack: .derecha, shot: .izquierda, play: .juegoAbierto),
            Self.goal(zone: .areaChica, attack: .izquierda, shot: .centro, play: .trasCorner, ownGoal: true),
            Self.goal(zone: .areaPenalti, shot: .derecha, play: .trasFalta),
            Self.goal(zone: .fueraArea, shot: .centro, play: .faltaDirecta),
            Self.goal(zone: .areaPenalti, shot: .izquierda, play: .penalti),
            Self.goal(zone: .areaChica),
        ])
        #expect(b.playsBySide.derecha.juegoAbierto == 1)
        #expect(b.zoneByShotSide.fueraArea.izquierda == BreakdownCount(goals: 1, ownGoals: 0))
        #expect(b.zoneByShotSide.areaChica.centro == BreakdownCount(goals: 1, ownGoals: 1))
        #expect(b.zoneByShotSide.areaPenalti.derecha.goals == 1)
        // La falta directa, el penalti y el gol sin lado del remate no entran en ninguna casilla.
        #expect(b.zoneByShotSide.fueraArea.centro.goals == 0)
        #expect(b.zoneByShotSide.areaPenalti.izquierda.goals == 0)
        let all = [b.zoneByShotSide.areaChica, b.zoneByShotSide.areaPenalti, b.zoneByShotSide.fueraArea]
            .flatMap { [$0.izquierda, $0.centro, $0.derecha] }.map(\.goals).reduce(0, +)
        #expect(all == 3)
    }
}
