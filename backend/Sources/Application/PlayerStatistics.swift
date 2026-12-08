public import Domain
import Foundation

// Las cifras de cada jugador (R10.9; plan R10, decisiones 4, 5 y 7; `D-155`, `D-156`):
// la Plantilla (`listTeamPlayerStats`) y la ficha del jugador (`getPlayerStats`).

/// Las amarillas que le faltan al jugador para el final del tramo de su competición.
public struct SanctionCountdown: Equatable, Sendable {
    public let hasBrackets: Bool
    /// Nulo sin tramos.
    public let yellowsLeft: Int?
}

/// Un partido en que marcó figurando «Convocado sin minutos»: el ⚠ de la Plantilla.
public struct BenchGoalMatch: Equatable, Sendable {
    public let matchID: MatchID
    public let date: Date
    public let opponentName: String
}

/// Lo que comparten las dos lecturas.
public struct PlayerStatisticsRepositories: Sendable {
    let clubs: any ClubRepository
    let seasons: any SeasonRepository
    let teams: any TeamRepository
    let opponentClubs: any OpponentClubRepository
    let registrations: any TeamRegistrationRepository
    let players: any PlayerRepository
    let appearances: any AppearanceRepository
    let goals: any GoalRepository
    let cards: any CardRepository
    let matches: any MatchRepository
    let brackets: any SanctionBracketRepository

    public init(clubs: any ClubRepository, seasons: any SeasonRepository, teams: any TeamRepository,
                opponentClubs: any OpponentClubRepository, registrations: any TeamRegistrationRepository,
                players: any PlayerRepository, appearances: any AppearanceRepository, goals: any GoalRepository,
                cards: any CardRepository, matches: any MatchRepository,
                brackets: any SanctionBracketRepository) {
        self.clubs = clubs
        self.seasons = seasons
        self.teams = teams
        self.opponentClubs = opponentClubs
        self.registrations = registrations
        self.players = players
        self.appearances = appearances
        self.goals = goals
        self.cards = cards
        self.matches = matches
        self.brackets = brackets
    }

    /// Todo lo del jugador en su temporada: su fila es de una temporada (`D-05`), y
    /// lo que la apunta, también.
    func events(of player: PlayerID) async throws -> PlayerEvents {
        func all(_ filter: GoalFilter) async throws -> [Goal] {
            var (page, rows) = (1, [Goal]())
            while true {
                let (batch, total) = try await goals.list(filter, page: page, perPage: 500)
                rows += batch
                guard rows.count < total, !batch.isEmpty else { return rows }
                page += 1
            }
        }
        return PlayerEvents(
            player: player, appearances: try await appearances.list(playerID: player),
            scored: try await all(GoalFilter(scorer: player)), assisted: try await all(GoalFilter(assist: player)),
            conceded: try await all(GoalFilter(goalkeeper: player)), cards: try await cards.list(playerID: player))
    }

    /// La competición de un equipo en una temporada: la de su inscripción.
    func competition(of team: TeamID, in season: SeasonID) async throws -> CompetitionID? {
        try await registrations.list(teamID: team, seasonID: season).compactMap(\.competitionID).first
    }

    /// **Las amarillas se cuentan en toda la competición** (`D-155`), con los tramos de
    /// hoy (`D-51`); las de una doble amarilla no se guardan (`D-45`).
    func countdown(_ events: PlayerEvents, competition: CompetitionID?) async throws -> SanctionCountdown {
        guard let competition else { return SanctionCountdown(hasBrackets: false, yellowsLeft: nil) }
        let cycle = YellowCycle(thresholds: try await brackets.list(competitionID: competition).map(\.bracket.yellowTo))
        guard cycle.hasBrackets else { return SanctionCountdown(hasBrackets: false, yellowsLeft: nil) }
        var count = 0
        for card in events.cards where card.type == .amarilla {
            if try await matches.find(card.matchID)?.competitionID == competition { count += 1 }
        }
        return SanctionCountdown(hasBrackets: true, yellowsLeft: cycle.yellowsLeft(count: count))
    }

    /// El rival de cada partido, con el nombre que enseña la web en Resultados: el del
    /// club más la letra (`D-111`).
    func benchGoalMatches(_ ids: [MatchID], club: Club, from team: TeamID) async throws -> [BenchGoalMatch] {
        var found: [(Match, TeamID)] = []
        for id in ids {
            guard let match = try await matches.find(id) else { continue }
            found.append((match, match.homeTeamID == team ? match.awayTeamID : match.homeTeamID))
        }
        let labels = try await TeamLabels.resolve(found.map(\.1), club: club, teams: teams, opponentClubs: opponentClubs)
        return found.map { match, rival in
            let label = labels[rival]
            let name = [label?.clubName, label?.team.letter].compactMap { $0 }.joined(separator: " ")
            return BenchGoalMatch(matchID: match.id, date: match.kickoff.date, opponentName: name)
        }.sorted { $0.date < $1.date }
    }
}

/// Las cifras de un jugador de la plantilla, con el equipo (DW-42).
public struct TeamPlayerStats: Equatable, Sendable {
    public let player: PlayerID
    public let line: PlayerStatsLine
    public let sanction: SanctionCountdown
    public let benchGoalMatches: [BenchGoalMatch]
}

/// `GET /v1/teams/{id}/registrations/{season}/player-stats` (R10.9): una fila por
/// jugador de la plantilla, **solo con lo que hizo con este equipo** (`D-128`).
public struct ListTeamPlayerStats: Sendable {
    private let r: PlayerStatisticsRepositories
    public init(repositories: PlayerStatisticsRepositories) { self.r = repositories }

    public func execute(actor: ActorContext, teamID: TeamID, seasonID: SeasonID) async throws -> [TeamPlayerStats] {
        guard let club = try await r.clubs.current() else {
            throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
        }
        guard try await r.teams.find(teamID) != nil else { throw ApplicationError.teamNotFound(id: "\(teamID)") }
        guard try await r.seasons.find(seasonID) != nil else { throw ApplicationError.unknownSeason(id: "\(seasonID)") }
        guard !(try await r.registrations.list(teamID: teamID, seasonID: seasonID)).isEmpty else {
            throw ApplicationError.teamNotRegistered(team: "\(teamID)", season: "\(seasonID)")
        }
        let competition = try await r.competition(of: teamID, in: seasonID)
        var rows: [TeamPlayerStats] = []
        for player in try await r.players.list(teamID: teamID, seasonID: seasonID) {
            let events = try await r.events(of: player.id)
            rows.append(TeamPlayerStats(
                player: player.id, line: events.line(with: teamID),
                sanction: try await r.countdown(events, competition: competition),
                benchGoalMatches: try await r.benchGoalMatches(
                    events.benchGoalMatches(with: teamID), club: club, from: teamID)))
        }
        return rows
    }
}

/// Lo que hizo el jugador con un equipo del club.
public struct PlayerTeamStats: Equatable, Sendable {
    public let team: LabeledTeam
    public let isOwnTeam: Bool
    public let line: PlayerStatsLine
}

/// Las cifras y los goles del jugador en su temporada (DW-43).
public struct PlayerStats: Equatable, Sendable {
    public let player: PlayerID
    public let total: PlayerStatsLine
    public let byTeam: [PlayerTeamStats]
    public let sanction: SanctionCountdown
    public let scored: GoalBreakdown
    public let conceded: GoalBreakdown
    public let ownGoals: GoalBreakdown
}

/// `GET /v1/players/{id}/stats` (R10.9).
public struct GetPlayerStats: Sendable {
    private let r: PlayerStatisticsRepositories
    public init(repositories: PlayerStatisticsRepositories) { self.r = repositories }

    public func execute(actor: ActorContext, playerID: PlayerID) async throws -> PlayerStats {
        guard let club = try await r.clubs.current() else {
            throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
        }
        guard let player = try await r.players.find(playerID) else {
            throw ApplicationError.playerNotFound(id: "\(playerID)")
        }
        let events = try await r.events(of: playerID)
        // Primero su equipo, aunque aún no haya jugado; luego los que reforzó.
        let others = events.teams.subtracting([player.teamID]).sorted { $0.raw.uuidString < $1.raw.uuidString }
        let teamIDs = [player.teamID] + others
        let labels = try await TeamLabels.resolve(teamIDs, club: club, teams: r.teams, opponentClubs: r.opponentClubs)
        let byTeam = teamIDs.compactMap { id in
            labels[id].map { PlayerTeamStats(team: $0, isOwnTeam: id == player.teamID, line: events.line(with: id)) }
        }
        let competition = try await r.competition(of: player.teamID, in: player.seasonID)
        return PlayerStats(
            player: playerID, total: events.line(), byTeam: byTeam,
            sanction: try await r.countdown(events, competition: competition),
            scored: GoalBreakdown.of(events.scored.filter { !$0.ownGoal }),
            conceded: GoalBreakdown.of(events.conceded),
            ownGoals: GoalBreakdown.of(events.scored.filter(\.ownGoal)))
    }
}

extension PlayerStatisticsRepositories {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(clubs: r.clubs, seasons: r.seasons, teams: r.teams, opponentClubs: r.opponentClubs, registrations: r.teamRegistrations, players: r.players, appearances: r.appearances, goals: r.goals, cards: r.cards, matches: r.matches, brackets: r.sanctionBrackets)
    }
}
