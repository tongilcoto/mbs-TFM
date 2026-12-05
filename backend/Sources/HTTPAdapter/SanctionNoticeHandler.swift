public import APIContract
import Application
import Domain
import Foundation

// Los avisos de sanción (R10.10). Los 404 los traduce el middleware (`A-14`·H-63);
// aquí, los 400 del ámbito y de un id que no es un UUID.
extension APIHandler {
    public func listSanctionNotices(_ input: Operations.listSanctionNotices.Input) async throws
        -> Operations.listSanctionNotices.Output
    {
        let actor = try actors.currentActor()
        func badRequest(_ code: Components.Schemas.ProblemCode, _ title: String, _ detail: String)
            -> Operations.listSanctionNotices.Output
        {
            .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: code, title: title, detail: detail))))
        }
        let scope: ListSanctionNotices.Scope
        do {
            switch (input.query.matchId, input.query.playerId) {
            case (let match?, nil): scope = .match(MatchID(raw: try Self.uuid(match, field: "matchId")))
            case (nil, let player?): scope = .player(PlayerID(raw: try Self.uuid(player, field: "playerId")))
            default:
                return badRequest(.BAD_REQUEST, "Ámbito de los avisos", "Hace falta matchId o playerId, uno de los dos.")
            }
        } catch let error as InvalidUUID {
            return badRequest(.INVALID_UUID, "`\(error.field)` no es un UUID", error.value)
        }
        let notices = try await unitOfWork.withRepositories(actor: actor) { r in
            try await ListSanctionNotices(repositories: Self.sanctionNoticeRepositories(r)).execute(actor: actor, scope)
        }
        return .ok(.init(body: .json(notices.map { notice in
            let trigger = notice.trigger
            return .init(
                cardId: "\(trigger.card.id)", playerId: "\(trigger.card.playerID)", matchId: "\(notice.match.id)",
                matchDate: notice.match.kickoff.date.formatted(.isoDay), opponentName: notice.opponentName,
                reason: trigger.reason.toContract(), yellowNumber: trigger.yellowNumber,
                proposedMatches: trigger.proposedMatches)
        })))
    }

    static func sanctionNoticeRepositories(_ r: any Repositories) -> SanctionNoticeRepositories {
        SanctionNoticeRepositories(
            clubs: r.clubs, teams: r.teams, opponentClubs: r.opponentClubs, players: r.players, cards: r.cards,
            matches: r.matches, absences: r.absences, brackets: r.sanctionBrackets)
    }
}

extension Domain.SanctionReason {
    func toContract() -> Components.Schemas.SanctionReason {
        switch self {
        case .acumulacionAmarillas: .acumulacion_amarillas
        case .rojaDirecta: .roja_directa
        case .dobleAmarilla: .doble_amarilla
        }
    }
}
