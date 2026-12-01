public import APIContract
import Application
import Domain
import Foundation

/// `GET /v1/seasons/{seasonId}/registrations` (`D-102`, Plan R1): los equipos del
/// club en una temporada, cada uno con sus competiciones.
extension APIHandler {
    public func listSeasonRegistrations(_ input: Operations.listSeasonRegistrations.Input) async throws
        -> Operations.listSeasonRegistrations.Output
    {
        let actor = try actors.currentActor()
        let seasonID: SeasonID
        do {
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        // La temporada que no existe la lanza el caso de uso y la traduce el
        // middleware (404 `SEASON_NOT_FOUND`), como manda H-63.
        let result = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await ListSeasonRegistrations(
                clubs: repositories.clubs, seasons: repositories.seasons,
                teams: repositories.teams, registrations: repositories.teamRegistrations,
                summaries: Self.summaries(repositories)
            ).execute(actor: actor, seasonID: seasonID)
        }
        return .ok(.init(body: .json(result.entries.map { $0.toResponse(club: result.club) })))
    }
}

/// `GET /v1/teams/{teamId}/registrations/{seasonId}` (R4.5): el equipo en una
/// temporada, con la forma de cada elemento de la lista de arriba.
extension APIHandler {
    public func getTeamRegistration(_ input: Operations.getTeamRegistration.Input) async throws
        -> Operations.getTeamRegistration.Output
    {
        let actor = try actors.currentActor()
        let teamID: TeamID
        let seasonID: SeasonID
        do {
            teamID = TeamID(raw: try Self.uuid(input.path.teamId, field: "teamId"))
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        // Los tres 404 los lanza el caso de uso y los traduce el middleware: el
        // equipo, la temporada y que no esté inscrito (`TEAM_NOT_REGISTERED`).
        let result = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await GetTeamRegistration(
                clubs: repositories.clubs, seasons: repositories.seasons,
                teams: repositories.teams, registrations: repositories.teamRegistrations,
                summaries: Self.summaries(repositories)
            ).execute(actor: actor, teamID: teamID, seasonID: seasonID)
        }
        return .ok(.init(body: .json(result.registration.toResponse(club: result.club))))
    }
}

/// `POST /v1/teams/{teamId}/registrations/{seasonId}/roster-sync` (R6.14,
/// `D-120`): sincronizar la plantilla con la federación. Contesta al momento, con
/// el resumen. Los errores los lanza el caso de uso y los traduce el middleware:
/// los dos 404 (el equipo y que no esté inscrito), los 422 (la temporada archivada
/// o que no es la en curso, la federación que no publica plantillas, el equipo sin
/// enganchar) y los 502 y 504 de la federación.
extension APIHandler {
    public func syncTeamRoster(_ input: Operations.syncTeamRoster.Input) async throws
        -> Operations.syncTeamRoster.Output
    {
        let actor = try actors.currentActor()
        let teamID: TeamID
        let seasonID: SeasonID
        do {
            teamID = TeamID(raw: try Self.uuid(input.path.teamId, field: "teamId"))
            seasonID = SeasonID(raw: try Self.uuid(input.path.seasonId, field: "seasonId"))
        } catch let error as InvalidUUID {
            return .badRequest(Self.invalidUUID(error))
        }
        let summary = try await SyncTeamRoster(
            unitOfWork: unitOfWork, federations: federationClients, clock: clock, ids: ids, names: names
        ).execute(actor: actor, teamID: teamID, seasonID: seasonID)
        return .ok(.init(body: .json(summary.toResponse())))
    }
}

extension RosterSyncSummary {
    /// Mapeo `Caso de uso → DTO` (§2.2). Los nombres, en mayúsculas como se
    /// guardan (`D-120`): la web los pinta como «Nombre Apellidos».
    func toResponse() -> Components.Schemas.RosterSyncResponse {
        .init(
            syncedAt: syncedAt,
            added: added,
            alreadyInRoster: alreadyInRoster,
            withoutBirthYear: withoutBirthYear,
            deletedInClub: deletedInClub,
            duplicateName: duplicateName.map {
                .init(playerId: "\($0.player.id)", fullName: $0.profile.fullName.value)
            },
            inOtherTeam: inOtherTeam.map {
                .init(profileId: "\($0.profile.id)", fullName: $0.profile.fullName.value,
                      team: LabeledTeam(team: $0.team, clubName: club.name, clubShortName: club.shortName)
                        .toTeamRef())
            },
            invalidName: invalidName,
            namesDictionary: .init(
                found: namesDictionary.found,
                skippedLines: namesDictionary.skippedLines.map(\.toResponse)))
    }
}

extension CastilianNames.Problem {
    /// Una línea del diccionario que no se ha usado (R6.19), con su motivo; si es repetida, dónde está la que vale.
    var toResponse: Components.Schemas.NamesDictionarySkippedLine {
        switch reason {
        case .noMark:
            .init(line: line, text: text, reason: .noMark)
        case .notOneUppercaseWord:
            .init(line: line, text: text, reason: .notOneUppercaseWord)
        case .repeated(let first):
            .init(line: line, text: text, reason: .repeated, repeatedLine: first)
        }
    }
}

extension APIHandler {
    /// El resumen de cada competición (`D-113`), con los repositorios del ámbito.
    static func summaries(_ repositories: any Repositories) -> CompetitionSummaries {
        CompetitionSummaries(
            rounds: repositories.rounds, matches: repositories.matches, standingRows: repositories.standingRows,
            teams: repositories.teams, opponentClubs: repositories.opponentClubs)
    }
}

extension SeasonRegistration {
    /// Mapeo `Caso de uso → DTO` (§2.2). `team` es la respuesta de un equipo, que
    /// **no cambia nunca de forma** (`D-102`): lo de la temporada viaja fuera.
    func toResponse(club: Domain.Club) -> Components.Schemas.TeamRegistrationResponse {
        .init(
            team: team.toResponse(club: club),
            seasonId: "\(seasonID)",
            competitions: competitions.map {
                .init(
                    competitionId: "\($0.competitionID)", federationTeamId: $0.federationTeamID,
                    summary: .init(value1: $0.summary.toResponse()))
            },
            rosterSyncedAt: rosterSyncedAt)
    }
}

extension Domain.Team {
    /// Mapeo `Entidad → DTO` de un equipo **propio**, que es lo único que se
    /// inscribe (`D-68`). Los derivados se componen aquí (§3.6):
    ///
    /// - `clubName` es el **nombre corto** del club, el de las cabeceras;
    /// - `displayName`, `clubName` + categoría + letra («Celtic Castilla Cadete B»);
    /// - `crestUrl`, nulo hasta que exista el adaptador de Storage, como el del club.
    ///
    /// `federationTeamId` es nulo en un propio (`D-101`): su código va en la
    /// inscripción de cada competición.
    func toResponse(club: Domain.Club) -> Components.Schemas.TeamResponse {
        .init(
            id: "\(id)",
            category: category.toContract(),
            letter: letter,
            gender: .init(value1: gender.toContract()),
            modality: .init(value1: modality.toContract()),
            opponentClubId: nil,
            // Un propio no tiene temporada (`D-104`): la suya es la de la inscripción.
            seasonId: seasonID.map { "\($0)" },
            federationTeamId: federationTeamID,
            isOwn: isOwn,
            clubName: club.shortName,
            // El nombre de la categoría, del catálogo (`D-109`).
            displayName: [club.shortName, category.toContract().displayName, letter]
                .compactMap { $0 }.joined(separator: " "),
            crestUrl: nil,
            createdAt: createdAt,
            updatedAt: updatedAt
        )
    }
}

extension Domain.Team {
    /// Mapeo `Entidad → DTO` de un **rival** (R3.7), con los derivados de su
    /// club: `clubName` es su nombre corto y `displayName`, ese + categoría +
    /// letra, como en el propio. Lleva su club, su temporada (`D-104`) y su
    /// código, que en un rival sí es del equipo (`D-101`).
    func toResponse(opponentClub club: OpponentClub) -> Components.Schemas.TeamResponse {
        .init(
            id: "\(id)",
            category: category.toContract(),
            letter: letter,
            gender: .init(value1: gender.toContract()),
            modality: .init(value1: modality.toContract()),
            opponentClubId: "\(club.id)",
            seasonId: seasonID.map { "\($0)" },
            federationTeamId: federationTeamID,
            isOwn: isOwn,
            clubName: club.shortName,
            displayName: [club.shortName, category.toContract().displayName, letter]
                .compactMap { $0 }.joined(separator: " "),
            crestUrl: nil,
            createdAt: createdAt,
            updatedAt: updatedAt
        )
    }
}

extension CompetitionSummary {
    /// Mapeo `Caso de uso → DTO` del resumen (`D-113`): el último y el próximo
    /// partido con la forma de `GET /matches` (el mismo mapeo), y la racha con la
    /// de la clasificación.
    func toResponse() -> Components.Schemas.TeamCompetitionSummary {
        .init(
            position: position,
            positionRoundNumber: positionRoundNumber,
            form: form.map { .init(roundNumber: $0.roundNumber, outcome: .init(value1: $0.outcome.toContract())) },
            // Sin partido, **nada**, y la clave no viaja (`DW-21`), como la fila
            // de cada lado de un partido.
            lastMatch: lastMatch.map { .init(value1: $0.toResponse()) },
            nextMatch: nextMatch.map { .init(value1: $0.toResponse()) },
            nextOpponentPosition: nextOpponentPosition)
    }
}
