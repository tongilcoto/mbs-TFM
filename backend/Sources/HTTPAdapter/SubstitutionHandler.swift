public import APIContract
import Application
import Domain
import Foundation

// Los cambios del directo (AD.4a). Los errores de dominio y de aplicación —404, 422— los traduce el middleware
// (`A-14`·H-63); aquí solo los de un id que no es un UUID.
extension APIHandler {
    public func listSubstitutions(_ input: Operations.listSubstitutions.Input) async throws
        -> Operations.listSubstitutions.Output
    {
        let actor = try actors.currentActor()
        let matchID: MatchID
        do {
            matchID = MatchID(raw: try Self.uuid(input.query.matchId, field: "matchId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let changes = try await unitOfWork.withRepositories(actor: actor) { r in
            try await ListSubstitutions(repositories: Self.substitutionRepositories(r)).execute(matchID: matchID)
        }
        return .ok(.init(body: .json(changes.map { $0.toResponse() })))
    }

    public func createSubstitution(_ input: Operations.createSubstitution.Input) async throws
        -> Operations.createSubstitution.Output
    {
        let actor = try actors.currentActor()
        let body: Components.Schemas.CreateSubstitutionRequest
        switch input.body {
        case .json(let json): body = json
        }
        let command: CreateSubstitution.Command
        do {
            command = .init(
                id: try body.id.map { SubstitutionID(raw: try Self.uuid($0, field: "id")) },
                matchID: MatchID(raw: try Self.uuid(body.matchId, field: "matchId")),
                teamID: TeamID(raw: try Self.uuid(body.teamId, field: "teamId")),
                minute: body.minute,
                playersOut: try body.playersOut.map { PlayerID(raw: try Self.uuid($0, field: "playersOut")) },
                playersIn: try body.playersIn.map { PlayerID(raw: try Self.uuid($0, field: "playersIn")) })
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let (clock, ids, durations) = (self.clock, self.ids, self.durations)
        let recorded = try await unitOfWork.withRepositories(actor: actor) { r in
            try await CreateSubstitution(repositories: Self.substitutionRepositories(r), clock: clock, ids: ids,
                                         minutes: Self.liveMinutes(r, durations)).record(command)
        }
        // El reenvío del móvil, con un id ya apuntado: 200 con el que había (D-165).
        guard recorded.created else { return .ok(.init(body: .json(recorded.value.toResponse()))) }
        return .created(.init(body: .json(recorded.value.toResponse())))
    }

    public func updateSubstitution(_ input: Operations.updateSubstitution.Input) async throws
        -> Operations.updateSubstitution.Output
    {
        let actor = try actors.currentActor()
        guard let id = Self.substitutionID(input.path.substitutionId) else {
            return .notFound(Self.substitutionNotFound(input.path.substitutionId))
        }
        let minute: Int
        switch input.body {
        case .json(let json): minute = json.minute
        }
        let (clock, durations) = (self.clock, self.durations)
        let change = try await unitOfWork.withRepositories(actor: actor) { r in
            try await UpdateSubstitution(repositories: Self.substitutionRepositories(r), clock: clock,
                                         minutes: Self.liveMinutes(r, durations)).execute(id, minute: minute)
        }
        return .ok(.init(body: .json(change.toResponse())))
    }

    public func deleteSubstitution(_ input: Operations.deleteSubstitution.Input) async throws
        -> Operations.deleteSubstitution.Output
    {
        let actor = try actors.currentActor()
        guard let id = Self.substitutionID(input.path.substitutionId) else {
            return .notFound(Self.substitutionNotFound(input.path.substitutionId))
        }
        let (clock, durations) = (self.clock, self.durations)
        try await unitOfWork.withRepositories(actor: actor) { r in
            try await DeleteSubstitution(repositories: Self.substitutionRepositories(r), clock: clock,
                                         minutes: Self.liveMinutes(r, durations)).execute(id)
        }
        return .noContent(.init())
    }

    // ── Ayudantes ───────────────────────────────────────────────────────────

    static func substitutionRepositories(_ r: any Repositories) -> SubstitutionRepositories {
        SubstitutionRepositories(matches: r.matches, competitions: r.competitions, seasons: r.seasons, teams: r.teams,
                                 appearances: r.appearances, cards: r.cards, substitutions: r.substitutions)
    }

    /// Los minutos del directo al terminar (`AD.4b`), con las duraciones del servidor.
    static func liveMinutes(_ r: any Repositories, _ durations: any MatchDurationSource) -> LiveMinutes {
        LiveMinutes(clubs: r.clubs, competitions: r.competitions, matches: r.matches, teams: r.teams,
                    appearances: r.appearances, cards: r.cards, substitutions: r.substitutions, durations: durations)
    }

    /// Un id que no es UUID no es de ningún cambio: el 404 de la ruta.
    static func substitutionID(_ raw: String) -> SubstitutionID? {
        (try? Self.uuid(raw, field: "substitutionId")).map(SubstitutionID.init(raw:))
    }

    static func substitutionNotFound(_ raw: String) -> Components.Responses.NotFound {
        .init(body: .application_problem_plus_json(
            Self.problem(status: 404, code: .SUBSTITUTION_NOT_FOUND, title: "Cambio desconocido", detail: raw)))
    }
}

extension Substitution {
    func toResponse() -> Components.Schemas.SubstitutionResponse {
        .init(id: "\(id)", matchId: "\(matchID)", teamId: "\(teamID)", minute: minute.value,
              playersOut: playersOut.map { "\($0)" }, playersIn: playersIn.map { "\($0)" },
              createdAt: createdAt, updatedAt: updatedAt)
    }
}
