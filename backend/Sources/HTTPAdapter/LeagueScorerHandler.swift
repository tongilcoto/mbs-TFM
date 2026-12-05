public import APIContract
import Application
import Domain
import Foundation

// Los goleadores de la liga (R10.7). Los 404 los traduce el middleware (`A-14`·H-63);
// aquí, los 400 de un id que no es un UUID y de la página.
extension APIHandler {
    public func listLeagueScorers(_ input: Operations.listLeagueScorers.Input) async throws
        -> Operations.listLeagueScorers.Output
    {
        let actor = try actors.currentActor()
        let query = input.query
        func badRequest(_ code: Components.Schemas.ProblemCode, _ title: String, _ detail: String)
            -> Operations.listLeagueScorers.Output
        {
            .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: code, title: title, detail: detail))))
        }
        // `page` y `perPage` los comprueba el adaptador: el generador ignora los límites (`D-65`).
        let (page, perPage) = (query.page ?? 1, query.perPage ?? 25)
        guard page >= 1, (1...100).contains(perPage) else {
            return badRequest(.BAD_REQUEST, "Página fuera de rango", "page empieza en 1, y perPage va de 1 a 100.")
        }
        let competitionID: CompetitionID
        do {
            competitionID = CompetitionID(raw: try Self.uuid(query.competitionId, field: "competitionId"))
        } catch let error as InvalidUUID {
            return badRequest(.INVALID_UUID, "`\(error.field)` no es un UUID", error.value)
        }
        let federations = federationClients
        let result = try await unitOfWork.withRepositories(actor: actor) { r in
            try await ListLeagueScorers(
                clubs: r.clubs, competitions: r.competitions, scorers: r.leagueScorers, players: r.players,
                profiles: r.playerProfiles, federations: federations
            ).execute(competitionID: competitionID, page: page, perPage: perPage)
        }
        return .ok(.init(body: .json(.init(
            value1: .init(page: result.page, perPage: result.perPage, total: result.total),
            value2: .init(data: result.rows.map { $0.toResponse() })))))
    }
}

extension ListLeagueScorers.Row {
    func toResponse() -> Components.Schemas.LeagueScorerResponse {
        .init(
            id: "\(scorer.id)", competitionId: "\(scorer.competitionID)", playerId: player.map { "\($0)" },
            fullName: scorer.fullName, teamLabel: scorer.teamLabel, goals: scorer.goals, rank: position,
            createdAt: scorer.createdAt, updatedAt: scorer.updatedAt)
    }
}
