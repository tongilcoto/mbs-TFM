public import APIContract
import Application
import Domain
import Foundation

// Las cifras del equipo de la pestaña Estadísticas (R10.8). Los 404 los traduce el
// middleware (`A-14`·H-63); aquí, el 400 de un id que no es un UUID.
extension APIHandler {
    public func getTeamPerformance(_ input: Operations.getTeamPerformance.Input) async throws
        -> Operations.getTeamPerformance.Output
    {
        let actor = try actors.currentActor()
        let (teamID, seasonID): (TeamID, SeasonID)
        do {
            teamID = TeamID(raw: try Self.uuid(input.path.teamId, field: "teamId"))
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let performance = try await unitOfWork.withRepositories(actor: actor) { r in
            try await GetTeamPerformance(repositories: Self.teamStatisticsRepositories(r), clock: clock)
                .execute(teamID: teamID, seasonID: seasonID)
        }
        return .ok(.init(body: .json(.init(
            total: performance.total.toContract(), home: performance.home.toContract(),
            away: performance.away.toContract()))))
    }

    public func getTeamGoalBreakdown(_ input: Operations.getTeamGoalBreakdown.Input) async throws
        -> Operations.getTeamGoalBreakdown.Output
    {
        let actor = try actors.currentActor()
        let (teamID, seasonID): (TeamID, SeasonID)
        do {
            teamID = TeamID(raw: try Self.uuid(input.path.teamId, field: "teamId"))
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let result = try await unitOfWork.withRepositories(actor: actor) { r in
            try await GetTeamGoalBreakdown(repositories: Self.teamStatisticsRepositories(r))
                .execute(teamID: teamID, seasonID: seasonID)
        }
        return .ok(.init(body: .json(.init(
            scored: .init(value1: result.scored.toContract()),
            conceded: .init(value1: result.conceded.toContract())))))
    }

    static func teamStatisticsRepositories(_ r: any Repositories) -> TeamStatisticsRepositories {
        TeamStatisticsRepositories(teams: r.teams, seasons: r.seasons, registrations: r.teamRegistrations,
                                   matches: r.matches, rounds: r.rounds, goals: r.goals)
    }
}

extension PerformanceLine {
    func toContract() -> Components.Schemas.PerformanceLine {
        .init(played: played, won: won, drawn: drawn, lost: lost, goalsFor: goalsFor, goalsAgainst: goalsAgainst,
              points: points,
              form: form.map { $0.toContract() })
    }
}

extension BreakdownCount {
    func toContract() -> Components.Schemas.BreakdownCount { .init(goals: goals, ownGoals: ownGoals) }
}

extension BreakdownSides {
    func toContract() -> Components.Schemas.BreakdownSides {
        .init(izquierda: izquierda.toContract(), centro: centro.toContract(), derecha: derecha.toContract())
    }
}

extension PlaysBySide {
    func toContract() -> Components.Schemas.BreakdownPlaysBySide {
        .init(juegoAbierto: juegoAbierto, faltaDirecta: faltaDirecta, trasFalta: trasFalta, trasCorner: trasCorner)
    }
}

extension GoalBreakdown {
    func toContract() -> Components.Schemas.GoalBreakdown {
        .init(
            total: total, completed: completed, ownGoals: ownGoals,
            zone: .init(areaChica: zone.areaChica.toContract(), areaPenalti: zone.areaPenalti.toContract(),
                        penalti: zone.penalti.toContract(), fueraArea: zone.fueraArea.toContract()),
            playType: .init(juegoAbierto: playType.juegoAbierto.toContract(),
                            faltaDirecta: playType.faltaDirecta.toContract(),
                            trasFalta: playType.trasFalta.toContract(), trasCorner: playType.trasCorner.toContract(),
                            penalti: playType.penalti.toContract()),
            attackSide: .init(value1: attackSide.toContract()), shotSide: .init(value1: shotSide.toContract()),
            bodyPart: .init(pieIzquierdo: bodyPart.pieIzquierdo.toContract(),
                            pieDerecho: bodyPart.pieDerecho.toContract(), cabeza: bodyPart.cabeza.toContract(),
                            otro: bodyPart.otro.toContract()),
            assisted: assisted,
            playsBySide: .init(izquierda: playsBySide.izquierda.toContract(),
                               centro: playsBySide.centro.toContract(), derecha: playsBySide.derecha.toContract()),
            zoneByShotSide: .init(areaChica: zoneByShotSide.areaChica.toContract(),
                                  areaPenalti: zoneByShotSide.areaPenalti.toContract(),
                                  fueraArea: zoneByShotSide.fueraArea.toContract()))
    }
}
