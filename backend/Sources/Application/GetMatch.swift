public import Domain
import Foundation

// La cabecera del acta (R7.6). Vivía en `Appearances.swift`, con la convocatoria (A-21·H-118): es el caso de
// uso de `GET /v1/matches/{id}`, y un fichero por recurso.

/// `GET /v1/matches/{id}` (R7.6): el partido con sus dos lados, como en la lista
/// (`D-112`), la fecha de la carga del acta, **los que el club ha quitado** de la
/// convocatoria que trajo (`D-134`), **la duración de su competición** y si el acta calcula los minutos (`D-160`).
public struct GetMatch: Sendable {
    private let list: ListMatches
    private let clubs: any ClubRepository
    private let competitions: any CompetitionRepository
    private let matches: any MatchRepository
    private let teams: any TeamRepository
    private let appearances: any AppearanceRepository
    private let durations: any MatchDurationSource

    public init(
        clubs: any ClubRepository, seasons: any SeasonRepository, competitions: any CompetitionRepository,
        rounds: any RoundRepository, matches: any MatchRepository, standingRows: any StandingRowRepository,
        teams: any TeamRepository, opponentClubs: any OpponentClubRepository,
        appearances: any AppearanceRepository,
        durations: any MatchDurationSource = FixedMatchDurations(nil)
    ) {
        self.list = ListMatches(clubs: clubs, seasons: seasons, competitions: competitions, rounds: rounds,
                                matches: matches, standingRows: standingRows, teams: teams,
                                opponentClubs: opponentClubs)
        self.clubs = clubs
        self.competitions = competitions
        self.matches = matches
        self.teams = teams
        self.appearances = appearances
        self.durations = durations
    }

    public struct Detail: Equatable, Sendable {
        public let line: ListMatches.Line
        public let reportLoadedAt: Date?
        public let removedFromReport: [ReportLineupEntry]
        /// La duración de su competición en el fichero de duraciones (`D-145`, `D-160`), o `nil` si no tiene línea.
        public let matchDurationMinutes: Int?
        /// Si la carga del acta calcula los minutos de cada jugador: su línea dice «sí» (`D-158`, `D-160`). Si no,
        /// se apuntan a mano, y la web lo avisa (`DW-35`).
        public let minutesFromReport: Bool
        /// El reloj del directo (`D-166`): la hora de cada «Comienzo» y «Fin», tomada en el móvil.
        public let clock: MatchClock
    }

    public func execute(actor: ActorContext, id: MatchID) async throws -> Detail {
        guard let match = try await matches.find(id) else {
            throw ApplicationError.matchNotFound(id: "\(id)")
        }
        // Entre dos rivales, sin acta (`D-130`): el mismo 404 que el que no existe.
        var isOwn = false
        for teamID in [match.homeTeamID, match.awayTeamID] {
            if let team = try await teams.find(teamID), team.isOwn { isOwn = true }
        }
        guard isOwn else { throw ApplicationError.matchNotFound(id: "\(id)") }

        // **Con la misma lectura que la lista**, para que el partido salga igual en
        // los dos sitios: la jornada entera cabe en una página.
        let page = try await list.execute(
            actor: actor, query: .round(match.roundID, perPage: 100))
        guard let line = page.lines.first(where: { $0.match.id == id }) else {
            throw ApplicationError.matchNotFound(id: "\(id)")
        }
        let duration = try await duration(of: match)
        let clock = try await matches.clock(of: id)
        guard let copy = try await matches.reportCopies(of: [id])[id] else {
            return Detail(line: line, reportLoadedAt: nil, removedFromReport: [],
                          matchDurationMinutes: duration.minutes, minutesFromReport: duration.fromReport,
                          clock: clock)
        }
        let rows = try await appearances.list(matchID: id, teamID: nil)
        return Detail(line: line, reportLoadedAt: copy.loadedAt, removedFromReport: copy.removed(keeping: rows),
                      matchDurationMinutes: duration.minutes, minutesFromReport: duration.fromReport,
                      clock: clock)
    }

    /// Por la federación del club, la modalidad y la categoría de la competición (`D-145`, `D-160`).
    private func duration(of match: Match) async throws -> (minutes: Int?, fromReport: Bool) {
        guard let club = try await clubs.current(),
              let competition = try await competitions.find(match.competitionID),
              let read = durations.read() else { return (nil, false) }
        let federation = club.federation, modality = competition.modality, category = competition.ageCategory
        return (read.minutes(federation: federation, modality: modality, category: category),
                read.minutesFromReport(federation: federation, modality: modality, category: category))
    }
}

extension GetMatch {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, durations: any MatchDurationSource = FixedMatchDurations(nil)) {
        self.init(clubs: r.clubs, seasons: r.seasons, competitions: r.competitions, rounds: r.rounds, matches: r.matches, standingRows: r.standingRows, teams: r.teams, opponentClubs: r.opponentClubs, appearances: r.appearances, durations: durations)
    }
}
