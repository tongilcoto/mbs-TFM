public import Domain
import Foundation

/// `PUT /v1/matches/{id}/clock/{mark}` (`AD.2`): **una marca del reloj del directo** (`D-166`), con la hora del toque
/// en el móvil, que puede llegar tarde si no había cobertura (`D-165`).
///
/// Como un gol o una tarjeta: el partido del club, la temporada sin archivar, el acta abierta **a esa hora** (`D-164`)
/// y sin cargar. **Una marca que ya tiene hora no cambia**, y se responde con el reloj como está (`D-168`): un reenvío o
/// un segundo móvil no son un error.
public struct RecordClockMark: Sendable {
    private let matches: any MatchRepository
    private let competitions: any CompetitionRepository
    private let seasons: any SeasonRepository
    private let teams: any TeamRepository
    /// Al pulsar «Fin partido», los minutos de cada jugador (`AD.4b`).
    private let minutes: LiveMinutes?
    private let clock: (any Clock)?

    public init(matches: any MatchRepository, competitions: any CompetitionRepository,
                seasons: any SeasonRepository, teams: any TeamRepository,
                minutes: LiveMinutes? = nil, clock: (any Clock)? = nil) {
        self.matches = matches
        self.competitions = competitions
        self.seasons = seasons
        self.teams = teams
        self.minutes = minutes
        self.clock = clock
    }

    public func execute(matchID: MatchID, mark: MatchClock.Mark, at instant: Date) async throws -> MatchClock {
        let context = try await MatchContext.load(
            matchID, matches: matches, competitions: competitions, seasons: seasons, teams: teams,
            notFound: { .matchNotFound(id: "\($0)") })
        try RosterRules.requireNotArchived(context.season)
        let current = try await matches.clock(of: matchID)
        // Ya apuntada: el reenvío no se vuelve a mirar, aunque entretanto se haya cargado el acta.
        guard current[mark] == nil else { return current }
        try MatchReportRules.requireCanAddEntry(
            started: context.match.kickoff.reportIsOpen(on: instant),
            reportLoaded: try await matches.reportCopies(of: [matchID])[matchID] != nil)
        let next = try current.recording(mark, at: instant)
        try await matches.saveClock(next, for: matchID)
        if mark == .secondHalfEnd { try await minutes?.recalculate(matchID: matchID, at: clock?.now() ?? instant) }
        return try await matches.clock(of: matchID)
    }
}

extension RecordClockMark {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, minutes: LiveMinutes? = nil, clock: (any Clock)? = nil) {
        self.init(matches: r.matches, competitions: r.competitions, seasons: r.seasons, teams: r.teams, minutes: minutes, clock: clock)
    }
}
