public import APIContract
import Application
import Domain
import Foundation

// Las cifras de cada jugador (R10.9): la Plantilla y la ficha. Los 404 los traduce el
// middleware (`A-14`·H-63); aquí, el 400 de un id que no es un UUID.
extension APIHandler {
    public func listTeamPlayerStats(_ input: Operations.listTeamPlayerStats.Input) async throws
        -> Operations.listTeamPlayerStats.Output
    {
        let actor = try actors.currentActor()
        let (teamID, seasonID): (TeamID, SeasonID)
        do {
            teamID = TeamID(raw: try Self.uuid(input.path.teamId, field: "teamId"))
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let rows = try await unitOfWork.withRepositories(actor: actor) { r in
            try await ListTeamPlayerStats(repositories: Self.playerStatisticsRepositories(r))
                .execute(actor: actor, teamID: teamID, seasonID: seasonID)
        }
        return .ok(.init(body: .json(rows.map { row in
            let line = row.line
            return .init(
                playerId: "\(row.player)", played: line.played, benchOnly: line.benchOnly, goals: line.goals,
                ownGoals: line.ownGoals, conceded: line.conceded, assists: line.assists,
                yellowCards: line.yellowCards, redCards: line.redCards, sanction: row.sanction.toContract(),
                benchGoalMatches: row.benchGoalMatches.map {
                    .init(matchId: "\($0.matchID)", date: $0.date.formatted(.isoDay), opponentName: $0.opponentName)
                })
        })))
    }

    public func getPlayerStats(_ input: Operations.getPlayerStats.Input) async throws
        -> Operations.getPlayerStats.Output
    {
        let actor = try actors.currentActor()
        let playerID: PlayerID
        do {
            playerID = PlayerID(raw: try Self.uuid(input.path.playerId, field: "playerId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let stats = try await unitOfWork.withRepositories(actor: actor) { r in
            try await GetPlayerStats(repositories: Self.playerStatisticsRepositories(r))
                .execute(actor: actor, playerID: playerID)
        }
        return .ok(.init(body: .json(.init(
            playerId: "\(stats.player)", total: .init(value1: stats.total.toContract()),
            byTeam: stats.byTeam.map {
                .init(team: $0.team.toTeamRef(), isOwnTeam: $0.isOwnTeam, stats: $0.line.toContract())
            },
            sanction: stats.sanction.toContract(), scored: .init(value1: stats.scored.toContract()),
            conceded: .init(value1: stats.conceded.toContract()), ownGoals: .init(value1: stats.ownGoals.toContract())))))
    }

    static func playerStatisticsRepositories(_ r: any Repositories) -> PlayerStatisticsRepositories {
        PlayerStatisticsRepositories(
            clubs: r.clubs, seasons: r.seasons, teams: r.teams, opponentClubs: r.opponentClubs,
            registrations: r.teamRegistrations, players: r.players, appearances: r.appearances, goals: r.goals,
            cards: r.cards, matches: r.matches, brackets: r.sanctionBrackets)
    }
}

extension SanctionCountdown {
    func toContract() -> Components.Schemas.SanctionCountdown {
        .init(hasBrackets: hasBrackets, yellowsLeft: yellowsLeft)
    }
}

extension PlayerStatsLine {
    func toContract() -> Components.Schemas.PlayerStatsLine {
        .init(played: played, benchOnly: benchOnly, minutes: minutes, matchesWithMinutes: matchesWithMinutes,
              goals: goals, ownGoals: ownGoals, conceded: conceded, everGoalkeeper: everGoalkeeper, assists: assists,
              yellowCards: yellowCards, redCards: redCards)
    }
}
