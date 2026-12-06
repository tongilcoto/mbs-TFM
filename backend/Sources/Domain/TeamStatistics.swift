import struct Foundation.Date


// Las cuentas de la pestaña Estadísticas (plan R10, decisiones 2 y 3; `D-156`). Son
// modelos de lectura (LLD §3.4, §4.5): no se guardan, se cuentan de los partidos y de
// los goles cada vez.

// ── El rendimiento ──────────────────────────────────────────────────────────

/// Una línea de la tabla «Rendimiento»: los partidos con marcador y su racha.
public struct PerformanceLine: Equatable, Sendable {
    public let played: Int
    public let won: Int
    public let drawn: Int
    public let lost: Int
    public let goalsFor: Int
    public let goalsAgainst: Int
    public let points: Int
    /// La racha, **la misma de la clasificación y la portada** (`D-34`, `D-114`): las 5
    /// últimas jornadas, la más reciente primero, cada una con su número.
    public let form: [FormEntry]

    public init(played: Int, won: Int, drawn: Int, lost: Int, goalsFor: Int, goalsAgainst: Int, points: Int,
                form: [FormEntry]) {
        self.played = played
        self.won = won
        self.drawn = drawn
        self.lost = lost
        self.goalsFor = goalsFor
        self.goalsAgainst = goalsAgainst
        self.points = points
        self.form = form
    }
}

/// El rendimiento del equipo: total, en casa y fuera.
public struct TeamPerformance: Equatable, Sendable {
    public let total: PerformanceLine
    public let home: PerformanceLine
    public let away: PerformanceLine

    /// **Solo los partidos con marcador** del equipo cuentan en las cifras. **La racha es
    /// `Form`, la de la clasificación y la portada**, con el número de cada jornada: la
    /// total cuenta el descanso como una más (`D-114`); la de casa y la de fuera, solo
    /// sus partidos. **La racha llega hasta lo ya pasado**: la última jornada con marcador
    /// del equipo, o la de un descanso cuya fecha ya llegó (`today`). Un descanso por
    /// venir no entra (el «21» del alevín, visto en la `R10.14`).
    public static func of(_ team: TeamID, matches: [Match], roundNumbers: [RoundID: Int], today: Date)
        -> TeamPerformance
    {
        let played: [(home: Bool, scored: Int, conceded: Int, date: Date)] = matches.compactMap { match in
            guard !match.isRestDay, let result = match.result else { return nil }
            switch team {
            case match.homeTeamID: return (true, result.homeScore, result.awayScore, match.kickoff.date)
            case match.awayTeamID: return (false, result.awayScore, result.homeScore, match.kickoff.date)
            default: return nil
            }
        }
        let reached = matches.compactMap { match -> Int? in
            guard match.homeTeamID == team || match.awayTeamID == team else { return nil }
            let past = match.isRestDay ? match.kickoff.date <= today : match.result != nil
            return past ? roundNumbers[match.roundID] : nil
        }.max() ?? 0
        func line(_ rows: [(home: Bool, scored: Int, conceded: Int, date: Date)], form: [Match]) -> PerformanceLine {
            func outcome(_ row: (home: Bool, scored: Int, conceded: Int, date: Date)) -> TeamOutcome {
                row.scored > row.conceded ? .win : row.scored == row.conceded ? .draw : .loss
            }
            let outcomes = rows.map(outcome)
            let (won, drawn) = (outcomes.filter { $0 == .win }.count, outcomes.filter { $0 == .draw }.count)
            return PerformanceLine(
                played: rows.count, won: won, drawn: drawn, lost: rows.count - won - drawn,
                goalsFor: rows.reduce(0) { $0 + $1.scored }, goalsAgainst: rows.reduce(0) { $0 + $1.conceded },
                points: won * 3 + drawn,
                form: Form.of(team, upTo: reached, matches: form, roundNumbers: roundNumbers))
        }
        let notRest = matches.filter { !$0.isRestDay }
        return TeamPerformance(
            total: line(played, form: matches),
            home: line(played.filter(\.home), form: notRest.filter { $0.homeTeamID == team }),
            away: line(played.filter { !$0.home }, form: notRest.filter { $0.awayTeamID == team }))
    }
}

// ── El desglose de goles ────────────────────────────────────────────────────

/// Una cifra del desglose, con cuántos fueron en propia puerta (`D-152`).
public struct BreakdownCount: Equatable, Sendable {
    public var goals: Int
    public var ownGoals: Int

    public init(goals: Int = 0, ownGoals: Int = 0) {
        self.goals = goals
        self.ownGoals = ownGoals
    }

    mutating func add(_ goal: Goal) {
        goals += 1
        if goal.ownGoal { ownGoals += 1 }
    }
}

public struct BreakdownZones: Equatable, Sendable {
    public var areaChica = BreakdownCount()
    /// Sin los penaltis, que van en `penalti` (plan R10, decisión 2).
    public var areaPenalti = BreakdownCount()
    public var penalti = BreakdownCount()
    public var fueraArea = BreakdownCount()
}

public struct BreakdownPlayTypes: Equatable, Sendable {
    public var juegoAbierto = BreakdownCount()
    public var faltaDirecta = BreakdownCount()
    public var trasFalta = BreakdownCount()
    public var trasCorner = BreakdownCount()
    public var penalti = BreakdownCount()
}

public struct BreakdownSides: Equatable, Sendable {
    public var izquierda = BreakdownCount()
    public var centro = BreakdownCount()
    public var derecha = BreakdownCount()

    mutating func add(_ goal: Goal, on side: GoalSide) {
        switch side {
        case .izquierda: izquierda.add(goal)
        case .centro: centro.add(goal)
        case .derecha: derecha.add(goal)
        }
    }
}

public struct BreakdownBodyParts: Equatable, Sendable {
    public var pieIzquierdo = BreakdownCount()
    public var pieDerecho = BreakdownCount()
    public var cabeza = BreakdownCount()
    public var otro = BreakdownCount()
}

/// Los goles de un lado del ataque por jugada: los iconos y los banderines del dibujo.
public struct PlaysBySide: Equatable, Sendable {
    public var juegoAbierto: Int
    public var faltaDirecta: Int
    public var trasFalta: Int
    public var trasCorner: Int

    public init(juegoAbierto: Int = 0, faltaDirecta: Int = 0, trasFalta: Int = 0, trasCorner: Int = 0) {
        self.juegoAbierto = juegoAbierto
        self.faltaDirecta = faltaDirecta
        self.trasFalta = trasFalta
        self.trasCorner = trasCorner
    }
}

public struct BreakdownPlaysBySide: Equatable, Sendable {
    public var izquierda = PlaysBySide()
    public var centro = PlaysBySide()
    public var derecha = PlaysBySide()
}

/// Las casillas del área (`D-163`): cada zona partida en tres por el lado del remate. Sin los
/// penaltis (van en su punto) ni las faltas directas (su icono ya lo dice todo).
public struct BreakdownZoneSides: Equatable, Sendable {
    public var areaChica = BreakdownSides()
    public var areaPenalti = BreakdownSides()
    public var fueraArea = BreakdownSides()
}

/// El desglose de un conjunto de goles (`D-156`): **cada cifra cuenta solo los goles
/// con ese dato**, y `completed` dice cuántos tienen alguno.
public struct GoalBreakdown: Equatable, Sendable {
    public var total = 0
    public var completed = 0
    public var ownGoals = 0
    public var zone = BreakdownZones()
    public var playType = BreakdownPlayTypes()
    public var attackSide = BreakdownSides()
    public var shotSide = BreakdownSides()
    public var bodyPart = BreakdownBodyParts()
    public var assisted = 0
    public var playsBySide = BreakdownPlaysBySide()
    public var zoneByShotSide = BreakdownZoneSides()

    public init() {}

    public static func of(_ goals: [Goal]) -> GoalBreakdown {
        var b = GoalBreakdown()
        for goal in goals { b.add(goal) }
        return b
    }

    private mutating func add(_ goal: Goal) {
        total += 1
        if goal.ownGoal { ownGoals += 1 }
        let hasData = goal.zone != nil || goal.attackSide != nil || goal.shotSide != nil || goal.bodyPart != nil
            || goal.playType != nil || goal.assisted
        if hasData { completed += 1 }

        // El penalti, solo en el punto: ni en el área grande ni en ninguna otra zona.
        if goal.playType == .penalti {
            zone.penalti.add(goal)
        } else {
            switch goal.zone {
            case .areaChica: zone.areaChica.add(goal)
            case .areaPenalti: zone.areaPenalti.add(goal)
            case .fueraArea: zone.fueraArea.add(goal)
            case nil: break
            }
        }
        switch goal.playType {
        case .juegoAbierto: playType.juegoAbierto.add(goal)
        case .faltaDirecta: playType.faltaDirecta.add(goal)
        case .trasFalta: playType.trasFalta.add(goal)
        case .trasCorner: playType.trasCorner.add(goal)
        case .penalti: playType.penalti.add(goal)
        case nil: break
        }
        if let side = goal.attackSide { attackSide.add(goal, on: side) }
        if let side = goal.shotSide { shotSide.add(goal, on: side) }
        switch goal.bodyPart {
        case .pieIzquierdo: bodyPart.pieIzquierdo.add(goal)
        case .pieDerecho: bodyPart.pieDerecho.add(goal)
        case .cabeza: bodyPart.cabeza.add(goal)
        case .otro: bodyPart.otro.add(goal)
        case nil: break
        }
        if goal.assisted { assisted += 1 }

        // Las casillas del área (D-163): zona y lado del remate, menos el penalti y la falta directa.
        if let side = goal.shotSide, goal.playType != .penalti, goal.playType != .faltaDirecta {
            switch goal.zone {
            case .areaChica: zoneByShotSide.areaChica.add(goal, on: side)
            case .areaPenalti: zoneByShotSide.areaPenalti.add(goal, on: side)
            case .fueraArea: zoneByShotSide.fueraArea.add(goal, on: side)
            case nil: break
            }
        }

        // El dibujo: sin lado del ataque, el gol no se pinta (sale en las cifras).
        guard let side = goal.attackSide, let play = goal.playType else { return }
        func bump(_ plays: inout PlaysBySide) {
            switch play {
            case .juegoAbierto: plays.juegoAbierto += 1
            case .faltaDirecta: plays.faltaDirecta += 1
            case .trasFalta: plays.trasFalta += 1
            case .trasCorner: plays.trasCorner += 1
            case .penalti: break
            }
        }
        switch side {
        case .izquierda: bump(&playsBySide.izquierda)
        case .centro: bump(&playsBySide.centro)
        case .derecha: bump(&playsBySide.derecha)
        }
    }
}
