public import APIContract
import Application
import Domain
import Foundation

// Las ausencias (R8.6 a R8.8). Los errores de dominio y de aplicación —404, 409, 422—
// los traduce el middleware (`A-14`·H-63); aquí, el id que no es un UUID y las fechas
// que no son fechas.
extension APIHandler {
    public func listAbsences(_ input: Operations.listAbsences.Input) async throws
        -> Operations.listAbsences.Output
    {
        let actor = try actors.currentActor()
        let query = input.query
        func badRequest(_ code: Components.Schemas.ProblemCode, _ title: String, _ detail: String)
            -> Operations.listAbsences.Output
        {
            .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: code, title: title, detail: detail))))
        }
        // **El ámbito, obligatorio y entero**: el jugador, o el equipo **y** la temporada
        // (`D-40`); a medias no acota nada.
        let scope: ListAbsences.Scope
        do {
            switch (query.playerId, query.teamId, query.seasonId) {
            case (let player?, nil, nil):
                scope = .player(PlayerID(raw: try Self.uuid(player, field: "playerId")))
            case (nil, let team?, let season?):
                scope = .roster(TeamID(raw: try Self.uuid(team, field: "teamId")),
                                SeasonID(raw: try Self.uuid(season, field: "seasonId")))
            default:
                return badRequest(.MISSING_SCOPE, "Falta el ámbito de las ausencias",
                                  "Hace falta playerId, o teamId y seasonId juntos.")
            }
        } catch let error as InvalidUUID {
            return badRequest(.INVALID_UUID, "`\(error.field)` no es un UUID", error.value)
        }
        let (type, active, now) = (query._type?.toDomain(), query.active, clock.now())
        let (absences, checks) = try await unitOfWork.withRepositories(actor: actor) { r in
            let absences = try await ListAbsences(
                teams: r.teams, seasons: r.seasons, players: r.players, absences: r.absences
            ).execute(scope, active: active, type: type, on: now)
            return (absences, try await Self.cardChecks(absences, in: r))
        }
        return .ok(.init(body: .json(absences.map { $0.toResponse(on: now, check: checks[$0.id]) })))
    }

    public func getAbsence(_ input: Operations.getAbsence.Input) async throws -> Operations.getAbsence.Output {
        let actor = try actors.currentActor()
        guard let id = Self.absenceID(input.path.absenceId) else {
            return .notFound(.init(body: .application_problem_plus_json(Self.absenceNotFound(input.path.absenceId))))
        }
        let (absence, checks) = try await unitOfWork.withRepositories(actor: actor) { r in
            let absence = try await GetAbsence(absences: r.absences).execute(id)
            return (absence, try await Self.cardChecks([absence], in: r))
        }
        return .ok(.init(body: .json(absence.toResponse(on: clock.now(), check: checks[absence.id]))))
    }

    public func createAbsence(_ input: Operations.createAbsence.Input) async throws -> Operations.createAbsence.Output {
        let actor = try actors.currentActor()
        let body: Components.Schemas.CreateAbsenceRequest
        switch input.body {
        case .json(let json): body = json
        }
        let (playerID, card): (PlayerID, CardID?)
        do {
            playerID = PlayerID(raw: try Self.uuid(body.playerId, field: "playerId"))
            card = try body.cardId.map { CardID(raw: try Self.uuid($0, field: "cardId")) }
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let command = CreateAbsence.Command(
            playerID: playerID, type: body._type.toDomain(),
            startDate: try Self.day(body.startDate, field: "startDate"),
            expectedReturnDate: try body.expectedReturnDate.map { try Self.day($0, field: "expectedReturnDate") },
            actualReturnDate: try body.actualReturnDate.map { try Self.day($0, field: "actualReturnDate") },
            comment: body.comment, card: card)
        let (clock, ids) = (self.clock, self.ids)
        let (absence, checks) = try await unitOfWork.withRepositories(actor: actor) { r in
            let absence = try await CreateAbsence(repositories: Self.absenceRepositories(r), clock: clock, ids: ids)
                .execute(command)
            return (absence, try await Self.cardChecks([absence], in: r))
        }
        return .created(.init(body: .json(absence.toResponse(on: clock.now(), check: checks[absence.id]))))
    }

    public func updateAbsence(_ input: Operations.updateAbsence.Input) async throws
        -> Operations.updateAbsence.Output
    {
        let actor = try actors.currentActor()
        guard let id = Self.absenceID(input.path.absenceId) else {
            return .notFound(.init(body: .application_problem_plus_json(Self.absenceNotFound(input.path.absenceId))))
        }
        let body: Components.Schemas.UpdateAbsenceRequest
        switch input.body {
        case .json(let json): body = json
        }
        let card: CardID?
        do {
            card = try body.cardId.map { CardID(raw: try Self.uuid($0, field: "cardId")) }
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        // **La ausencia entera** (`D-139`): lo que no llega queda vacío.
        let command = UpdateAbsence.Command(
            type: body._type.toDomain(), startDate: try Self.day(body.startDate, field: "startDate"),
            expectedReturnDate: try body.expectedReturnDate.map { try Self.day($0, field: "expectedReturnDate") },
            actualReturnDate: try body.actualReturnDate.map { try Self.day($0, field: "actualReturnDate") },
            comment: body.comment, card: card)
        let clock = self.clock
        let (absence, checks) = try await unitOfWork.withRepositories(actor: actor) { r in
            let absence = try await UpdateAbsence(repositories: Self.absenceRepositories(r), clock: clock)
                .execute(id, command)
            return (absence, try await Self.cardChecks([absence], in: r))
        }
        return .ok(.init(body: .json(absence.toResponse(on: clock.now(), check: checks[absence.id]))))
    }

    public func deleteAbsence(_ input: Operations.deleteAbsence.Input) async throws
        -> Operations.deleteAbsence.Output
    {
        let actor = try actors.currentActor()
        guard let id = Self.absenceID(input.path.absenceId) else {
            return .notFound(.init(body: .application_problem_plus_json(Self.absenceNotFound(input.path.absenceId))))
        }
        try await unitOfWork.withRepositories(actor: actor) { r in
            try await DeleteAbsence(repositories: Self.absenceRepositories(r)).execute(id)
        }
        return .noContent(.init())
    }

    // ── Ayudantes ───────────────────────────────────────────────────────────

    /// Cómo está cada sanción ligada a su tarjeta (`D-154`), para la marca de la ficha.
    static func cardChecks(_ absences: [Absence], in r: any Repositories) async throws
        -> [AbsenceID: SanctionCardCheck]
    {
        try await CheckSanctionCards(repositories: Self.sanctionNoticeRepositories(r)).execute(absences)
    }

    static func absenceRepositories(_ r: any Repositories) -> AbsenceRepositories {
        AbsenceRepositories(seasons: r.seasons, players: r.players, absences: r.absences, cards: r.cards)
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
    func toResponse(on instant: Date, check: SanctionCardCheck? = nil) -> Components.Schemas.AbsenceResponse {
        .init(id: "\(id)", playerId: "\(playerID)", _type: type.toContract(),
              startDate: dates.start.formatted(.isoDay),
              expectedReturnDate: dates.expectedReturn?.formatted(.isoDay),
              actualReturnDate: dates.actualReturn?.formatted(.isoDay),
              comment: comment?.value, cardId: card.map { "\($0)" }, cardCheck: check.map {
                  switch $0 {
                  case .vigente: .vigente
                  case .tarjetaBorrada: .tarjeta_borrada
                  case .yaNoSanciona: .ya_no_sanciona
                  }
              }, isActive: dates.state(on: instant).isActive,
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
