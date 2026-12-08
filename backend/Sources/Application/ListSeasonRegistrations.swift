public import Domain
public import Foundation

/// Caso de uso: los equipos del club en una temporada, cada uno con sus
/// competiciones (`GET /v1/seasons/{seasonId}/registrations`, `D-102`).
///
/// La tabla de inscripciones tiene **una fila por (equipo, competición)**, y la
/// de junio sin competición. La respuesta tiene **un elemento por equipo**, con
/// sus competiciones en una lista, y vacía en junio.
public struct ListSeasonRegistrations: Sendable {
    private let clubs: any ClubRepository
    private let seasons: any SeasonRepository
    private let teams: any TeamRepository
    private let registrations: any TeamRegistrationRepository
    private let summaries: CompetitionSummaries

    public init(
        clubs: any ClubRepository,
        seasons: any SeasonRepository,
        teams: any TeamRepository,
        registrations: any TeamRegistrationRepository,
        summaries: CompetitionSummaries
    ) {
        self.clubs = clubs
        self.seasons = seasons
        self.teams = teams
        self.registrations = registrations
        self.summaries = summaries
    }

    public func execute(actor: ActorContext, seasonID: SeasonID) async throws -> SeasonRegistrations {
        guard let club = try await clubs.current() else {
            throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
        }
        // El id lo puso quien llama: si no existe, es un dato suyo, **404**. Una
        // temporada que existe y no tiene inscripciones da la lista vacía.
        guard try await seasons.find(seasonID) != nil else {
            throw ApplicationError.unknownSeason(id: "\(seasonID)")
        }

        let rows = try await registrations.list(seasonID: seasonID)
        let byTeam = Dictionary(grouping: rows, by: \.teamID)
        let teamList = try await teams.list(ids: Array(byTeam.keys))
        let entries = teamList.map { team in
            SeasonRegistration(team: team, seasonID: seasonID, rows: byTeam[team.id] ?? [])
        }
        // El resumen de cada competición (`D-113`), de una vez para toda la lista.
        let summarized = try await summaries.adding(to: entries, club: club)
        return SeasonRegistrations(club: club, entries: summarized.sorted(by: Self.portadaOrder))
    }

    /// El orden de la portada: por categoría, **de menor a mayor edad** (el orden
    /// de `TeamCategory`, no el alfabético), y dentro de ella por letra, con el
    /// equipo sin letra delante.
    static func portadaOrder(_ lhs: SeasonRegistration, _ rhs: SeasonRegistration) -> Bool {
        let ages = TeamCategory.allCases
        let (left, right) = (ages.firstIndex(of: lhs.team.category)!, ages.firstIndex(of: rhs.team.category)!)
        if left != right { return left < right }
        return (lhs.team.letter ?? "") < (rhs.team.letter ?? "")
    }
}

/// Lo que devuelve `ListSeasonRegistrations`. Lleva el club porque la respuesta de
/// un equipo dice de qué club es (`clubName`, `displayName`).
public struct SeasonRegistrations: Equatable, Sendable {
    public let club: Club
    public let entries: [SeasonRegistration]
}

/// **El equipo en una temporada** (`D-102`): el equipo, la temporada y las
/// competiciones en las que está inscrito.
public struct SeasonRegistration: Equatable, Sendable {
    public let team: Team
    public let seasonID: SeasonID
    public let competitions: [RegisteredCompetition]
    /// La última sincronización de la plantilla (`D-120`): la más reciente de sus
    /// filas, que con liga y copa son dos. Nula si nunca.
    public let rosterSyncedAt: Date?

    public init(team: Team, seasonID: SeasonID, competitions: [RegisteredCompetition], rosterSyncedAt: Date? = nil) {
        self.team = team
        self.seasonID = seasonID
        self.competitions = competitions
        self.rosterSyncedAt = rosterSyncedAt
    }
    /// La inscripción leída de sus filas (una por competición, y la de junio sin
    /// ninguna). La fila de junio no aporta competición: el equipo sale con la
    /// lista vacía. Las demás, en el orden en que se inscribieron.
    init(team: Team, seasonID: SeasonID, rows: [TeamRegistration]) {
        self.init(
            team: team, seasonID: seasonID,
            competitions: rows
                .sorted { $0.createdAt < $1.createdAt }
                .compactMap { row in
                    row.competitionID.map {
                        RegisteredCompetition(competitionID: $0, federationTeamID: row.federationTeamID)
                    }
                },
            rosterSyncedAt: rows.compactMap(\.rosterSyncedAt).max())
    }
}

/// Una competición de la inscripción, con el código del equipo en ella (`D-101`)
/// y su resumen (`D-113`).
public struct RegisteredCompetition: Equatable, Sendable {
    public let competitionID: CompetitionID
    public let federationTeamID: String?
    public let summary: CompetitionSummary

    public init(competitionID: CompetitionID, federationTeamID: String?, summary: CompetitionSummary = .empty) {
        self.competitionID = competitionID
        self.federationTeamID = federationTeamID
        self.summary = summary
    }
}

extension ListSeasonRegistrations {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, summaries: CompetitionSummaries) {
        self.init(clubs: r.clubs, seasons: r.seasons, teams: r.teams, registrations: r.teamRegistrations, summaries: summaries)
    }
}
