public import APIContract
import Application
import Domain
import Foundation

// Las ausencias (R8.6 a R8.8). Los errores de dominio y de aplicación —404, 409, 422—
// los traduce el middleware (`A-14`·H-63); aquí, el id que no es un UUID y las fechas
// que no son fechas.
extension APIHandler {
    public func getAbsence(_ input: Operations.getAbsence.Input) async throws -> Operations.getAbsence.Output {
        let actor = try actors.currentActor()
        guard let id = Self.absenceID(input.path.absenceId) else {
            return .notFound(.init(body: .application_problem_plus_json(Self.absenceNotFound(input.path.absenceId))))
        }
        let absence = try await unitOfWork.withRepositories(actor: actor) { r in
            try await GetAbsence(absences: r.absences).execute(id)
        }
        return .ok(.init(body: .json(absence.toResponse(on: clock.now()))))
    }

    public func createAbsence(_ input: Operations.createAbsence.Input) async throws -> Operations.createAbsence.Output {
        let actor = try actors.currentActor()
        let body: Components.Schemas.CreateAbsenceRequest
        switch input.body {
        case .json(let json): body = json
        }
        let playerID: PlayerID
        do {
            playerID = PlayerID(raw: try Self.uuid(body.playerId, field: "playerId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let command = CreateAbsence.Command(
            playerID: playerID, type: body._type.toDomain(),
            startDate: try Self.day(body.startDate, field: "startDate"),
            expectedReturnDate: try body.expectedReturnDate.map { try Self.day($0, field: "expectedReturnDate") },
            actualReturnDate: try body.actualReturnDate.map { try Self.day($0, field: "actualReturnDate") },
            comment: body.comment)
        let (clock, ids) = (self.clock, self.ids)
        let absence = try await unitOfWork.withRepositories(actor: actor) { r in
            try await CreateAbsence(repositories: Self.absenceRepositories(r), clock: clock, ids: ids).execute(command)
        }
        return .created(.init(body: .json(absence.toResponse(on: clock.now()))))
    }

    // ── Ayudantes ───────────────────────────────────────────────────────────

    static func absenceRepositories(_ r: any Repositories) -> AbsenceRepositories {
        AbsenceRepositories(seasons: r.seasons, players: r.players, absences: r.absences)
    }

    /// Un id que no es UUID no es de ninguna ausencia: el 404 de la ruta.
    static func absenceID(_ raw: String) -> AbsenceID? {
        (try? Self.uuid(raw, field: "absenceId")).map(AbsenceID.init(raw:))
    }

    static func absenceNotFound(_ raw: String) -> Components.Schemas.Problem {
        Self.problem(status: 404, code: .ABSENCE_NOT_FOUND, title: "Ausencia desconocida", detail: raw)
    }

    /// Un día sin hora del catálogo (`AAAA-MM-DD`), a las 00:00 UTC como los guarda el
    /// dominio. **El generador no comprueba el formato** (`D-65`): uno que no se lee es
    /// un valor que no cumple su regla, 422 `INVALID_VALUE` con su campo.
    static func day(_ raw: String, field: String) throws -> Date {
        guard raw.count == 10, let date = try? Date(raw, strategy: Date.ISO8601FormatStyle.isoDay),
              date.formatted(.isoDay) == raw else {
            throw DomainError.invalidValue(field: field, reason: "tiene que ser una fecha AAAA-MM-DD")
        }
        return date
    }
}

extension Absence {
    func toResponse(on instant: Date) -> Components.Schemas.AbsenceResponse {
        .init(id: "\(id)", playerId: "\(playerID)", _type: type.toContract(),
              startDate: dates.start.formatted(.isoDay),
              expectedReturnDate: dates.expectedReturn?.formatted(.isoDay),
              actualReturnDate: dates.actualReturn?.formatted(.isoDay),
              comment: comment?.value, isActive: dates.state(on: instant).isActive,
              createdAt: createdAt, updatedAt: updatedAt)
    }
}

extension Domain.AbsenceType {
    func toContract() -> Components.Schemas.AbsenceType {
        switch self {
        case .lesion: .lesion
        case .enfermedad: .enfermedad
        case .sancion: .sancion
        case .otro: .otro
        }
    }
}

extension Components.Schemas.AbsenceType {
    func toDomain() -> Domain.AbsenceType {
        switch self {
        case .lesion: .lesion
        case .enfermedad: .enfermedad
        case .sancion: .sancion
        case .otro: .otro
        }
    }
}
