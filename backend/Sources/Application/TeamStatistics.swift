public import Domain

// Las cifras del equipo de la pestaña Estadísticas (R10.8; plan R10, decisiones 2 y 3;
// `D-156`): el rendimiento y el desglose de goles, contados en el servidor (LLD §4.5).

/// Lo que comparten las dos lecturas: el equipo inscrito en la temporada, y de qué
/// competiciones son sus partidos.
public struct TeamStatisticsRepositories: Sendable {
    let teams: any TeamRepository
    let seasons: any SeasonRepository
    let registrations: any TeamRegistrationRepository
    let matches: any MatchRepository
    let rounds: any RoundRepository
    let goals: any GoalRepository

    public init(teams: any TeamRepository, seasons: any SeasonRepository,
                registrations: any TeamRegistrationRepository, matches: any MatchRepository,
                rounds: any RoundRepository, goals: any GoalRepository) {
        self.teams = teams
        self.seasons = seasons
        self.registrations = registrations
        self.matches = matches
        self.rounds = rounds
        self.goals = goals
    }

    /// El 404 de cada id, como la ficha del equipo y sus refuerzos; y las
    /// competiciones de su inscripción en la temporada.
    func competitions(of teamID: TeamID, in seasonID: SeasonID) async throws -> Set<CompetitionID> {
        guard try await teams.find(teamID) != nil else { throw ApplicationError.teamNotFound(id: "\(teamID)") }
        guard try await seasons.find(seasonID) != nil else { throw ApplicationError.unknownSeason(id: "\(seasonID)") }
        let rows = try await registrations.list(teamID: teamID, seasonID: seasonID)
        guard !rows.isEmpty else {
            throw ApplicationError.teamNotRegistered(team: "\(teamID)", season: "\(seasonID)")
        }
        return Set(rows.compactMap(\.competitionID))
    }

    /// Todos los goles de un lado, sin página: el desglose los cuenta todos.
    func allGoals(_ filter: GoalFilter) async throws -> [Goal] {
        var (page, rows) = (1, [Goal]())
        while true {
            let (batch, total) = try await goals.list(filter, page: page, perPage: 500)
            rows += batch
            guard rows.count < total, !batch.isEmpty else { return rows }
            page += 1
        }
    }
}

/// `GET /v1/teams/{id}/registrations/{season}/performance` (R10.8).
public struct GetTeamPerformance: Sendable {
    private let r: TeamStatisticsRepositories
    private let clock: any Clock
    public init(repositories: TeamStatisticsRepositories, clock: any Clock) {
        self.r = repositories
        self.clock = clock
    }

    public func execute(teamID: TeamID, seasonID: SeasonID) async throws -> TeamPerformance {
        let competitions = try await r.competitions(of: teamID, in: seasonID)
        let matches = try await r.matches.list(teamID: teamID).filter { competitions.contains($0.competitionID) }
        var numbers: [RoundID: Int] = [:]
        for competition in competitions {
            for round in try await r.rounds.list(competitionID: competition) { numbers[round.id] = round.number }
        }
        return TeamPerformance.of(teamID, matches: matches, roundNumbers: numbers, today: clock.now())
    }
}

/// `GET /v1/teams/{id}/registrations/{season}/goal-breakdown` (R10.8): los goles a
/// favor y en contra, sin *join* (`D-04`), con los de propia puerta dentro.
public struct GetTeamGoalBreakdown: Sendable {
    private let r: TeamStatisticsRepositories
    public init(repositories: TeamStatisticsRepositories) { self.r = repositories }

    public struct Result: Equatable, Sendable {
        public let scored: GoalBreakdown
        public let conceded: GoalBreakdown
    }

    public func execute(teamID: TeamID, seasonID: SeasonID) async throws -> Result {
        _ = try await r.competitions(of: teamID, in: seasonID)
        let scored = try await r.allGoals(GoalFilter(scoringTeamID: teamID, seasonID: seasonID))
        let conceded = try await r.allGoals(GoalFilter(concedingTeamID: teamID, seasonID: seasonID))
        return Result(scored: GoalBreakdown.of(scored), conceded: GoalBreakdown.of(conceded))
    }
}

extension TeamStatisticsRepositories {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(teams: r.teams, seasons: r.seasons, registrations: r.teamRegistrations, matches: r.matches, rounds: r.rounds, goals: r.goals)
    }
}
