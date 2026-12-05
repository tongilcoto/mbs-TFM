// Las cifras de un jugador (R10.9; plan R10, decisiones 4, 5 y 7; `D-155`, `D-156`):
// la Plantilla y la ficha. Modelos de lectura: se cuentan cada vez (LLD §4.5).

// ── El ciclo de amarillas (D-10, D-51, D-155) ───────────────────────────────

/// Los umbrales de sanción de una competición, **con el último tramo repetido** sin
/// fin (`D-155`): con 5, 10, 15, 20, el siguiente es 25, 30… El reinicio del ciclo
/// tras cumplir no se guarda: es pasar al umbral siguiente.
public struct YellowCycle: Equatable, Sendable {
    /// Los finales de tramo, de menor a mayor (`yellowTo`). Vacío: sin tramos.
    public let thresholds: [Int]

    public init(thresholds: [Int]) { self.thresholds = thresholds.sorted() }

    public var hasBrackets: Bool { !thresholds.isEmpty }

    /// La anchura con que se repite el último tramo.
    private var lastWidth: Int {
        guard let last = thresholds.last else { return 0 }
        return thresholds.count > 1 ? last - thresholds[thresholds.count - 2] : last
    }

    /// Si con esa amarilla el jugador llega al final de un tramo.
    public func isThreshold(_ count: Int) -> Bool {
        guard let last = thresholds.last, count > 0 else { return false }
        if count <= last { return thresholds.contains(count) }
        return lastWidth > 0 && (count - last) % lastWidth == 0
    }

    /// El primer umbral **después** de `count`: el que viene.
    public func nextThreshold(after count: Int) -> Int? {
        guard let last = thresholds.last else { return nil }
        if let next = thresholds.first(where: { $0 > count }) { return next }
        guard lastWidth > 0 else { return nil }
        return last + ((count - last) / lastWidth + 1) * lastWidth
    }

    /// Las que le faltan para el final del tramo en que está; nulo sin tramos.
    public func yellowsLeft(count: Int) -> Int? {
        nextThreshold(after: count).map { $0 - count }
    }
}

// ── Las cifras ──────────────────────────────────────────────────────────────

/// Las cifras de un jugador con un equipo, o en total (`D-156`).
public struct PlayerStatsLine: Equatable, Sendable {
    /// Partidos con «Jugado» (`D-132`).
    public let played: Int
    /// Partidos con «Convocado sin minutos», aparte.
    public let benchOnly: Int
    /// Los minutos de los partidos que los tienen, y cuántos son.
    public let minutes: Int
    public let matchesWithMinutes: Int
    /// Sus goles, sin los de propia puerta (`D-52`, `D-152`).
    public let goals: Int
    public let ownGoals: Int
    /// Los goles del rival en los que fue «Nuestro portero» (`D-153`).
    public let conceded: Int
    public let assists: Int
    /// Amarillas sueltas: las de una doble amarilla no se guardan (`D-45`).
    public let yellowCards: Int
    /// Rojas directas y dobles amarillas.
    public let redCards: Int

    /// Si ha sido «Nuestro portero» en algún gol: sin ello, la web pone una raya.
    public var everGoalkeeper: Bool { conceded > 0 }

    public init(played: Int = 0, benchOnly: Int = 0, minutes: Int = 0, matchesWithMinutes: Int = 0, goals: Int = 0,
                ownGoals: Int = 0, conceded: Int = 0, assists: Int = 0, yellowCards: Int = 0, redCards: Int = 0) {
        self.played = played
        self.benchOnly = benchOnly
        self.minutes = minutes
        self.matchesWithMinutes = matchesWithMinutes
        self.goals = goals
        self.ownGoals = ownGoals
        self.conceded = conceded
        self.assists = assists
        self.yellowCards = yellowCards
        self.redCards = redCards
    }
}

/// Lo de un jugador en una temporada, de donde salen sus cifras: sus convocatorias,
/// los goles que marcó (también en propia puerta), los que asistió, los que encajó
/// de portero y sus tarjetas.
public struct PlayerEvents: Sendable {
    public let player: PlayerID
    public let appearances: [Appearance]
    public let scored: [Goal]
    public let assisted: [Goal]
    public let conceded: [Goal]
    public let cards: [Card]

    public init(player: PlayerID, appearances: [Appearance], scored: [Goal], assisted: [Goal], conceded: [Goal],
                cards: [Card]) {
        self.player = player
        self.appearances = appearances
        self.scored = scored
        self.assisted = assisted
        self.conceded = conceded
        self.cards = cards
    }

    /// **Los equipos con que jugó**: de las convocatorias, los goles y las tarjetas
    /// (`D-128`).
    public var teams: Set<TeamID> {
        Set(appearances.map(\.teamID) + scored.map(\.scorerTeamID) + assisted.map(\.scoringTeamID)
            + conceded.map(\.concedingTeamID) + cards.map(\.teamID))
    }

    /// Solo lo hecho con ese equipo; con `nil`, todo.
    public func line(with team: TeamID? = nil) -> PlayerStatsLine {
        func mine(_ id: TeamID) -> Bool { team == nil || team == id }
        let appearances = self.appearances.filter { mine($0.teamID) }
        let played = appearances.filter { $0.status == .jugado }
        let scored = self.scored.filter { mine($0.scorerTeamID) }
        let cards = self.cards.filter { mine($0.teamID) }
        return PlayerStatsLine(
            played: played.count,
            benchOnly: appearances.filter { $0.status == .convocadoSinMinutos }.count,
            minutes: played.compactMap(\.minutes?.value).reduce(0, +),
            matchesWithMinutes: played.filter { $0.minutes != nil }.count,
            goals: scored.filter { !$0.ownGoal }.count,
            ownGoals: scored.filter(\.ownGoal).count,
            conceded: conceded.filter { mine($0.concedingTeamID) }.count,
            assists: assisted.filter { mine($0.scoringTeamID) }.count,
            yellowCards: cards.filter { $0.type == .amarilla }.count,
            redCards: cards.filter { $0.type == .roja }.count)
    }

    /// **Los partidos en que marcó figurando «Convocado sin minutos»** (`D-132`,
    /// `D-156`): el ⚠ de la Plantilla, para que se corrija el acta.
    public func benchGoalMatches(with team: TeamID? = nil) -> [MatchID] {
        let bench = Set(appearances.filter { $0.status == .convocadoSinMinutos && (team == nil || $0.teamID == team) }
            .map(\.matchID))
        var seen = Set<MatchID>()
        return scored.filter { !$0.ownGoal && bench.contains($0.matchID) }.map(\.matchID)
            .filter { seen.insert($0).inserted }
    }
}
