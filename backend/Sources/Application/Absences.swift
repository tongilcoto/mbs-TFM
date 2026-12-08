public import Domain
import Foundation

// Las ausencias (R8.6 a R8.8): las cinco operaciones de `Absence`.

/// Las lecturas que comparten las escrituras de las ausencias.
public struct AbsenceRepositories: Sendable {
    let seasons: any SeasonRepository
    let players: any PlayerRepository
    let absences: any AbsenceRepository
    let cards: any CardRepository

    public init(seasons: any SeasonRepository, players: any PlayerRepository, absences: any AbsenceRepository,
                cards: any CardRepository) {
        self.seasons = seasons
        self.players = players
        self.absences = absences
        self.cards = cards
    }

    /// **La tarjeta que provocó la sanción** (`D-154`): solo en una sanción, y una
    /// tarjeta **del mismo jugador** que existe. Si llega la misma que ya tenía, no se
    /// vuelve a mirar: la tarjeta puede haberse borrado después, y la ausencia la
    /// guarda igual para que la web lo avise.
    func requireCard(_ card: CardID?, of absence: Absence, keeping previous: CardID? = nil) async throws {
        try Absence.requireCard(card, for: absence.type)
        guard let card, card != previous else { return }
        guard let found = try await cards.find(card) else {
            throw ApplicationError.referenceNotFound(field: "cardId", id: "\(card)")
        }
        guard found.playerID == absence.playerID else {
            throw DomainError.invalidValue(field: "cardId", reason: "la tarjeta es de otro jugador")
        }
    }

    /// La temporada del jugador; si no existe, es un dato roto: el 404 de quien llama.
    func season(of player: Player) async throws -> Season {
        guard let season = try await seasons.find(player.seasonID) else {
            throw ApplicationError.seasonNotFound(id: "\(player.seasonID)")
        }
        return season
    }

    /// La ausencia de la ruta y la temporada de su jugador. La ausencia que no existe, o
    /// está borrada, es el 404 de la ruta. **El jugador dado de baja también cuenta**:
    /// su ausencia abierta se cierra a mano (`D-140`, punto 3).
    func absenceAndSeason(_ id: AbsenceID) async throws -> (Absence, Season) {
        guard let absence = try await absences.find(id) else {
            throw ApplicationError.absenceNotFound(id: "\(id)")
        }
        guard let seasonID = try await absences.seasonID(of: absence.playerID),
              let season = try await seasons.find(seasonID) else {
            throw ApplicationError.absenceNotFound(id: "\(id)")
        }
        return (absence, season)
    }

    /// **Una sin vuelta real de cada tipo** (`D-39`), mirada antes de escribir: el 409.
    /// La base la sostiene también, con `uq_absences_open`.
    func requireFits(_ absence: Absence) async throws {
        guard absence.isOpen else { return }
        let clash = try await absences.list(playerID: absence.playerID)
            .contains { $0.id != absence.id && $0.isOpen && $0.type == absence.type }
        guard !clash else {
            throw ApplicationError.absenceAlreadyOpen(player: "\(absence.playerID)", type: absence.type.rawValue)
        }
    }
}

/// `GET /v1/absences` (R8.7): las de un jugador, o **las de una plantilla** (el equipo
/// y la temporada), en una sola consulta (`D-38`, `D-40`).
public struct ListAbsences: Sendable {
    private let teams: any TeamRepository
    private let seasons: any SeasonRepository
    private let players: any PlayerRepository
    private let absences: any AbsenceRepository

    public init(teams: any TeamRepository, seasons: any SeasonRepository, players: any PlayerRepository,
                absences: any AbsenceRepository) {
        self.teams = teams
        self.seasons = seasons
        self.players = players
        self.absences = absences
    }

    /// El ámbito: un jugador, o una plantilla (`D-40`). **A medias no existe**: el `init` devuelve `nil`, y el
    /// adaptador responde 400 `MISSING_SCOPE` (A-20·H-109).
    public enum Scope: Equatable, Sendable {
        case player(PlayerID)
        case roster(TeamID, SeasonID)

        /// **La regla del ámbito, en un solo sitio**: el jugador solo, o el equipo y la temporada juntos.
        public init?(playerID: PlayerID?, teamID: TeamID?, seasonID: SeasonID?) {
            switch (playerID, teamID, seasonID) {
            case (let player?, nil, nil): self = .player(player)
            case (nil, let team?, let season?): self = .roster(team, season)
            default: return nil
            }
        }
    }

    /// **Por inicio, de la más reciente a la más antigua** (§5.3); el `id` desempata.
    /// `active` mira el día de Madrid de `instant` (`D-38`, `D-142`): `false` son las
    /// cerradas y las que aún no han empezado.
    public func execute(_ scope: Scope, active: Bool?, type: AbsenceType?, on instant: Date)
        async throws -> [Absence]
    {
        let rows: [Absence]
        switch scope {
        case .player(let id):
            // El 404 **del ámbito**: uno sano, sin ninguna, es lista vacía.
            guard try await players.find(id) != nil else { throw ApplicationError.playerNotFound(id: "\(id)") }
            rows = try await absences.list(playerID: id)
        case .roster(let teamID, let seasonID):
            guard try await teams.find(teamID) != nil else { throw ApplicationError.teamNotFound(id: "\(teamID)") }
            guard try await seasons.find(seasonID) != nil else {
                throw ApplicationError.unknownSeason(id: "\(seasonID)")
            }
            let roster = try await players.list(teamID: teamID, seasonID: seasonID)
            rows = try await absences.list(playerIDs: roster.map(\.id))
        }
        return rows
            .filter { active == nil || $0.dates.state(on: instant).isActive == active }
            .filter { type == nil || $0.type == type }
            .sorted { ($0.dates.start, $0.id.raw.uuidString) > ($1.dates.start, $1.id.raw.uuidString) }
    }
}

/// `GET /v1/absences/{id}` (R8.6).
public struct GetAbsence: Sendable {
    private let absences: any AbsenceRepository
    public init(absences: any AbsenceRepository) { self.absences = absences }

    public func execute(_ id: AbsenceID) async throws -> Absence {
        guard let absence = try await absences.find(id) else {
            throw ApplicationError.absenceNotFound(id: "\(id)")
        }
        return absence
    }
}

/// `POST /v1/absences` (R8.6): apuntar una ausencia a un jugador del club. **En una
/// temporada pasada sin archivar, sí; en una archivada, no** (`D-140`); el inicio,
/// dentro de la temporada del jugador (`D-140`, punto 4).
public struct CreateAbsence: Sendable {
    private let r: AbsenceRepositories
    private let clock: any Clock
    private let ids: any UUIDProvider

    public init(repositories: AbsenceRepositories, clock: any Clock, ids: any UUIDProvider) {
        self.r = repositories
        self.clock = clock
        self.ids = ids
    }

    public struct Command: Sendable {
        public let playerID: PlayerID
        public let type: AbsenceType
        public let startDate: Date
        public let expectedReturnDate: Date?
        public let actualReturnDate: Date?
        public let comment: String?
        public let card: CardID?

        public init(playerID: PlayerID, type: AbsenceType, startDate: Date, expectedReturnDate: Date? = nil,
                    actualReturnDate: Date? = nil, comment: String? = nil, card: CardID? = nil) {
            self.playerID = playerID
            self.type = type
            self.startDate = startDate
            self.expectedReturnDate = expectedReturnDate
            self.actualReturnDate = actualReturnDate
            self.comment = comment
            self.card = card
        }
    }

    public func execute(_ command: Command) async throws -> Absence {
        // **422 y no 404**: el jugador llega en el cuerpo, como en la convocatoria.
        guard let player = try await r.players.find(command.playerID) else {
            throw ApplicationError.referenceNotFound(field: "playerId", id: "\(command.playerID)")
        }
        let season = try await r.season(of: player)
        try RosterRules.requireNotArchived(season)
        let dates = try AbsenceDates(start: command.startDate, expectedReturn: command.expectedReturnDate,
                                     actualReturn: command.actualReturnDate)
        try dates.requireStart(in: season)
        let now = clock.now()
        let absence = Absence(
            id: AbsenceID(raw: ids.next()), playerID: player.id, type: command.type, dates: dates,
            comment: try EntryComment.make(command.comment), card: command.card, createdAt: now, updatedAt: now)
        try await r.requireCard(command.card, of: absence)
        try await r.requireFits(absence)
        try await r.absences.save(absence)
        return absence
    }
}

/// `PUT /v1/absences/{id}` (R8.8): corregir con **la ausencia entera** (`D-139`): lo
/// que no llega queda vacío. Es también dar de alta (la vuelta real) y reabrir (la
/// vuelta vacía), con el 409 si ya hay otra del mismo tipo sin vuelta (`D-39`).
public struct UpdateAbsence: Sendable {
    private let r: AbsenceRepositories
    private let clock: any Clock

    public init(repositories: AbsenceRepositories, clock: any Clock) {
        self.r = repositories
        self.clock = clock
    }

    public struct Command: Sendable {
        public let type: AbsenceType
        public let startDate: Date
        public let expectedReturnDate: Date?
        public let actualReturnDate: Date?
        public let comment: String?
        public let card: CardID?

        public init(type: AbsenceType, startDate: Date, expectedReturnDate: Date? = nil,
                    actualReturnDate: Date? = nil, comment: String? = nil, card: CardID? = nil) {
            self.type = type
            self.startDate = startDate
            self.expectedReturnDate = expectedReturnDate
            self.actualReturnDate = actualReturnDate
            self.comment = comment
            self.card = card
        }
    }

    public func execute(_ id: AbsenceID, _ command: Command) async throws -> Absence {
        let (absence, season) = try await r.absenceAndSeason(id)
        try RosterRules.requireNotArchived(season)
        let dates = try AbsenceDates(start: command.startDate, expectedReturn: command.expectedReturnDate,
                                     actualReturn: command.actualReturnDate)
        try dates.requireStart(in: season)
        let updated = Absence(
            id: absence.id, playerID: absence.playerID, type: command.type, dates: dates,
            comment: try EntryComment.make(command.comment), card: command.card, createdAt: absence.createdAt,
            updatedAt: clock.now())
        try await r.requireCard(command.card, of: updated, keeping: absence.card)
        try await r.requireFits(updated)
        try await r.absences.save(updated)
        return updated
    }
}

/// `DELETE /v1/absences/{id}` (R8.8): **lo apuntado por error se borra**, no se cierra
/// (`D-40`). Borrado lógico (`D-36`); la borrada no cuenta para el 409 (`D-39`). En una
/// temporada archivada, no (`D-140`).
public struct DeleteAbsence: Sendable {
    private let r: AbsenceRepositories
    public init(repositories: AbsenceRepositories) { self.r = repositories }

    public func execute(_ id: AbsenceID) async throws {
        let (_, season) = try await r.absenceAndSeason(id)
        try RosterRules.requireNotArchived(season)
        try await r.absences.delete(id)
    }
}

extension ListAbsences {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(teams: r.teams, seasons: r.seasons, players: r.players, absences: r.absences)
    }
}

extension GetAbsence {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(absences: r.absences)
    }
}

extension AbsenceRepositories {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(seasons: r.seasons, players: r.players, absences: r.absences, cards: r.cards)
    }
}
