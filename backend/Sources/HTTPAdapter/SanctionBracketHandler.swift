public import APIContract
import Application
import Domain
import Foundation

/// `GET` y `PUT /v1/sanction-brackets?competitionId=` (§5.1, plan R9, R9.7): los
/// tramos de sanción de una competición, leídos y sustituidos como conjunto
/// (`D-50`). La que no existe la lanzan los casos de uso (404
/// `COMPETITION_NOT_FOUND`), y los umbrales mal escritos, el Dominio (422
/// `INVALID_VALUE`); los traduce el middleware. Sin `competitionId`, el 400 lo
/// da el generador (`BAD_REQUEST`), porque el parámetro es obligatorio.
extension APIHandler {
    public func getSanctionBrackets(_ input: Operations.getSanctionBrackets.Input) async throws
        -> Operations.getSanctionBrackets.Output
    {
        let actor = try actors.currentActor()
        let competitionID: CompetitionID
        do {
            competitionID = CompetitionID(raw: try Self.uuid(input.query.competitionId, field: "competitionId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let stored = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await GetSanctionBrackets(
                competitions: repositories.competitions, brackets: repositories.sanctionBrackets
            ).execute(competitionID: competitionID)
        }
        return .ok(.init(body: .json(stored.map { $0.toResponse() })))
    }

    public func replaceSanctionBrackets(_ input: Operations.replaceSanctionBrackets.Input) async throws
        -> Operations.replaceSanctionBrackets.Output
    {
        let actor = try actors.currentActor()
        let competitionID: CompetitionID
        do {
            competitionID = CompetitionID(raw: try Self.uuid(input.query.competitionId, field: "competitionId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        guard case .json(let body) = input.body else {
            return .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: .BAD_REQUEST,
                             title: "El cuerpo debe ser application/json"))))
        }
        let stored = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await ReplaceSanctionBrackets(
                competitions: repositories.competitions, brackets: repositories.sanctionBrackets
            ).execute(competitionID: competitionID, thresholds: body.thresholds)
        }
        return .ok(.init(body: .json(stored.map { $0.toResponse() })))
    }
}

extension StoredSanctionBracket {
    /// Mapeo `Caso de uso → DTO` (§2.2): el tramo ya derivado, con su fila.
    func toResponse() -> Components.Schemas.SanctionBracketResponse {
        .init(
            id: id.uuidString.lowercased(), competitionId: "\(competitionID)", seq: bracket.seq,
            yellowFrom: bracket.yellowFrom, yellowTo: bracket.yellowTo)
    }
}
