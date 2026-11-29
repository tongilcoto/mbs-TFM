public import Domain
import Foundation

// Las ausencias (R8.6 a R8.8): las cinco operaciones de `Absence`.

/// Las lecturas que comparten las escrituras de las ausencias.
public struct AbsenceRepositories: Sendable {
    let seasons: any SeasonRepository
    let players: any PlayerRepository
    let absences: any AbsenceRepository

    public init(seasons: any SeasonRepository, players: any PlayerRepository, absences: any AbsenceRepository) {
        self.seasons = seasons
        self.players = players
        self.absences = absences
    }

    /// La temporada del jugador; si no existe, es un dato roto: el 404 de quien llama.
    func season(of player: Player) async throws -> Season {
        guard let season = try await seasons.find(player.seasonID) else {
            throw ApplicationError.seasonNotFound(id: "\(player.seasonID)")
        }
        return season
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

        public init(playerID: PlayerID, type: AbsenceType, startDate: Date, expectedReturnDate: Date? = nil,
                    actualReturnDate: Date? = nil, comment: String? = nil) {
            self.playerID = playerID
            self.type = type
            self.startDate = startDate
            self.expectedReturnDate = expectedReturnDate
            self.actualReturnDate = actualReturnDate
            self.comment = comment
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
            comment: try EntryComment.make(command.comment), createdAt: now, updatedAt: now)
        try await r.requireFits(absence)
        try await r.absences.save(absence)
        return absence
    }
}
