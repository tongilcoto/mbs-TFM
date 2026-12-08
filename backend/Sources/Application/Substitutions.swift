public import Domain
import Foundation

// Los cambios del directo (AD.4a, D-169): apuntarlos, leerlos, corregir su minuto y deshacerlos.

/// Las lecturas que comparten las operaciones de los cambios.
public struct SubstitutionRepositories: Sendable {
    let matches: any MatchRepository
    let competitions: any CompetitionRepository
    let seasons: any SeasonRepository
    let teams: any TeamRepository
    let appearances: any AppearanceRepository
    let cards: any CardRepository
    let substitutions: any SubstitutionRepository

    public init(matches: any MatchRepository, competitions: any CompetitionRepository, seasons: any SeasonRepository,
                teams: any TeamRepository, appearances: any AppearanceRepository, cards: any CardRepository,
                substitutions: any SubstitutionRepository) {
        self.matches = matches
        self.competitions = competitions
        self.seasons = seasons
        self.teams = teams
        self.appearances = appearances
        self.cards = cards
        self.substitutions = substitutions
    }

    func context(of id: MatchID, notFound: (MatchID) -> ApplicationError) async throws -> MatchContext {
        try await MatchContext.load(id, matches: matches, competitions: competitions, seasons: seasons,
                                    teams: teams, notFound: notFound)
    }

    /// Quién está en el campo de un equipo: sus titulares (`D-170`), sus cambios y sus rojas con minuto.
    func lineup(matchID: MatchID, teamID: TeamID, without excluded: SubstitutionID? = nil) async throws -> Lineup {
        let starters = Set(try await appearances.list(matchID: matchID, teamID: teamID)
            .filter { $0.status == .jugado && $0.isStarter }.map(\.playerID))
        let changes = try await substitutions.list(matchID: matchID, teamID: teamID).filter { $0.id != excluded }
        let sentOff = try await cards.list(matchID: matchID, teamID: teamID, playerID: nil)
            .filter { $0.type == .roja }
            .compactMap { card in card.minute.map { (player: card.playerID, minute: $0.value) } }
        return Lineup(starters: starters, substitutions: changes, sentOff: sentOff)
    }
}

/// `GET /v1/substitutions?matchId=` (AD.4a): los cambios de un partido del club, por minuto.
public struct ListSubstitutions: Sendable {
    private let r: SubstitutionRepositories

    public init(repositories: SubstitutionRepositories) { self.r = repositories }

    public func execute(matchID: MatchID) async throws -> [Substitution] {
        _ = try await r.context(of: matchID) { .matchNotFound(id: "\($0)") }
        return try await r.substitutions.list(matchID: matchID, teamID: nil)
    }
}

/// `POST /v1/substitutions` (AD.4a): **un cambio**, con los que salen y los que entran, sin emparejar.
///
/// Como un gol: partido del club, equipo propio que lo juega, temporada sin archivar, acta abierta (`D-164`) y sin
/// cargar. **Los que salen tienen que estar en el campo** en ese minuto, y **los que entran, convocados y en el
/// banquillo**. Los que entran con «Convocado sin minutos» pasan a «Jugado».
public struct CreateSubstitution: Sendable {
    private let r: SubstitutionRepositories
    private let clock: any Clock
    private let ids: any UUIDProvider
    /// Si el partido ya terminó, los minutos se vuelven a calcular (`AD.4b`): un cambio que llega tarde, sin cobertura.
    private let minutes: LiveMinutes?

    public init(repositories: SubstitutionRepositories, clock: any Clock, ids: any UUIDProvider,
                minutes: LiveMinutes? = nil) {
        self.r = repositories
        self.clock = clock
        self.ids = ids
        self.minutes = minutes
    }

    public struct Command: Sendable {
        /// El que pone el móvil (`D-165`); sin él, lo pone el servidor.
        public let id: SubstitutionID?
        public let matchID: MatchID
        public let teamID: TeamID
        public let minute: Int
        public let playersOut: [PlayerID]
        public let playersIn: [PlayerID]

        public init(id: SubstitutionID? = nil, matchID: MatchID, teamID: TeamID, minute: Int,
                    playersOut: [PlayerID], playersIn: [PlayerID]) {
            self.id = id
            self.matchID = matchID
            self.teamID = teamID
            self.minute = minute
            self.playersOut = playersOut
            self.playersIn = playersIn
        }
    }

    /// Con **el id que pone el móvil** (`D-165`): si ya hay un cambio con él, también deshecho, no se crea otro y se
    /// devuelve el que hay —si es del mismo partido y equipo (`D-173`); si no, 409—.
    public func record(_ command: Command) async throws -> Recorded<Substitution> {
        if let id = command.id, let existing = try await r.substitutions.findIncludingDeleted(id) {
            // `D-173`: el mismo partido y el mismo equipo; si no, el id choca.
            guard existing.matchID == command.matchID, existing.teamID == command.teamID else {
                throw ApplicationError.idAlreadyUsed(id: "\(id)")
            }
            return Recorded(existing, created: false)
        }
        // **422 y no 404**: el partido y el equipo llegan en el cuerpo.
        let context = try await r.context(of: command.matchID) { .referenceNotFound(field: "matchId", id: "\($0)") }
        guard try await r.teams.find(command.teamID) != nil else {
            throw ApplicationError.referenceNotFound(field: "teamId", id: "\(command.teamID)")
        }
        try RosterRules.requireNotArchived(context.season)
        try MatchReportRules.requireTeam(
            command.teamID, isOwn: context.ownTeams.contains(command.teamID),
            playsIn: (context.match.homeTeamID, context.match.awayTeamID))
        let now = clock.now()
        try MatchReportRules.requireCanAddEntry(
            started: context.match.kickoff.reportIsOpen(on: now),
            reportLoaded: try await r.matches.reportCopies(of: [command.matchID])[command.matchID] != nil)

        let change = try Substitution(
            id: command.id ?? SubstitutionID(raw: ids.next()), matchID: command.matchID, teamID: command.teamID,
            minute: try MatchMinute(command.minute), playersOut: command.playersOut, playersIn: command.playersIn,
            createdAt: now, updatedAt: now)

        let rows = Dictionary(
            try await r.appearances.list(matchID: command.matchID, teamID: command.teamID).map { ($0.playerID, $0) },
            uniquingKeysWith: { first, _ in first })
        for player in change.playersIn {
            guard let row = rows[player], row.status == .convocadoSinMinutos || row.status == .jugado else {
                throw DomainError.invalidValue(field: "playersIn", reason: "\(player) no está convocado")
            }
        }
        let field = try await r.lineup(matchID: command.matchID, teamID: command.teamID)
            .onField(atMinute: change.minute.value)
        for player in change.playersOut where !field.contains(player) {
            throw DomainError.invalidValue(field: "playersOut", reason: "\(player) no está en el campo")
        }
        for player in change.playersIn where field.contains(player) {
            throw DomainError.invalidValue(field: "playersIn", reason: "\(player) ya está en el campo")
        }

        try await r.substitutions.save(change)
        for player in change.playersIn {
            guard let row = rows[player], row.status == .convocadoSinMinutos else { continue }
            try await r.appearances.save(Appearance(
                id: row.id, playerID: row.playerID, matchID: row.matchID, teamID: row.teamID, status: .jugado,
                shirtNumber: row.shirtNumber, minutes: nil, createdAt: row.createdAt, updatedAt: now))
        }
        try await minutes?.recalculate(matchID: command.matchID, at: now)
        return Recorded(change, created: true)
    }
}

/// `PUT /v1/substitutions/{id}` (AD.4a): **corregir el minuto** de un cambio, desde la web normal. Lo demás no se
/// corrige: se deshace y se vuelve a apuntar. Los minutos de los jugadores se recalculan (`AD.4b`).
public struct UpdateSubstitution: Sendable {
    private let r: SubstitutionRepositories
    private let clock: any Clock
    /// Con el partido terminado, los minutos se vuelven a calcular (`AD.4b`).
    private let minutes: LiveMinutes?

    public init(repositories: SubstitutionRepositories, clock: any Clock, minutes: LiveMinutes? = nil) {
        self.r = repositories
        self.clock = clock
        self.minutes = minutes
    }

    public func execute(_ id: SubstitutionID, minute: Int) async throws -> Substitution {
        guard let change = try await r.substitutions.find(id) else {
            throw ApplicationError.substitutionNotFound(id: "\(id)")
        }
        let context = try await r.context(of: change.matchID) { .matchNotFound(id: "\($0)") }
        try RosterRules.requireNotArchived(context.season)
        let now = clock.now()
        let moved = change.moved(to: try MatchMinute(minute), updatedAt: now)
        try await r.substitutions.save(moved)
        try await minutes?.recalculate(matchID: change.matchID, at: now)
        return moved
    }
}

/// `DELETE /v1/substitutions/{id}` (AD.4a): **deshacer un cambio** entero (`DW-48`). Borrado lógico. El que había
/// entrado y ya no tiene ningún otro movimiento vuelve a «Convocado sin minutos».
public struct DeleteSubstitution: Sendable {
    private let r: SubstitutionRepositories
    private let clock: any Clock
    /// Con el partido terminado, los minutos se vuelven a calcular (`AD.4b`).
    private let minutes: LiveMinutes?

    public init(repositories: SubstitutionRepositories, clock: any Clock, minutes: LiveMinutes? = nil) {
        self.r = repositories
        self.clock = clock
        self.minutes = minutes
    }

    public func execute(_ id: SubstitutionID) async throws {
        guard let change = try await r.substitutions.find(id) else {
            throw ApplicationError.substitutionNotFound(id: "\(id)")
        }
        let context = try await r.context(of: change.matchID) { .matchNotFound(id: "\($0)") }
        try RosterRules.requireNotArchived(context.season)
        try await r.substitutions.delete(id)

        let remaining = try await r.substitutions.list(matchID: change.matchID, teamID: change.teamID)
        let moving = Set(remaining.flatMap { $0.playersIn + $0.playersOut })
        let rows = try await r.appearances.list(matchID: change.matchID, teamID: change.teamID)
        let now = clock.now()
        for row in rows where change.playersIn.contains(row.playerID)
            && !moving.contains(row.playerID) && row.status == .jugado {
            try await r.appearances.save(Appearance(
                id: row.id, playerID: row.playerID, matchID: row.matchID, teamID: row.teamID,
                status: .convocadoSinMinutos, shirtNumber: row.shirtNumber, minutes: nil,
                createdAt: row.createdAt, updatedAt: now))
        }
        try await minutes?.recalculate(matchID: change.matchID, at: now)
    }
}

extension SubstitutionRepositories {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(matches: r.matches, competitions: r.competitions, seasons: r.seasons, teams: r.teams, appearances: r.appearances, cards: r.cards, substitutions: r.substitutions)
    }
}
