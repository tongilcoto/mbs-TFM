public import Domain

/// `GET /v1/competitions/{competitionId}` (§5.1, plan R9): una competición, con
/// su estado de la ingesta, como en la lista (`ListCompetitions`).
public struct GetCompetition: Sendable {
    private let competitions: any CompetitionRepository
    private let listings: ListCompetitions

    public init(
        competitions: any CompetitionRepository, ingestionRuns: any IngestionRunRepository, clock: any Clock
    ) {
        self.competitions = competitions
        self.listings = ListCompetitions(competitions: competitions, ingestionRuns: ingestionRuns, clock: clock)
    }

    public func execute(competitionID: CompetitionID) async throws -> CompetitionListing {
        guard let competition = try await competitions.find(competitionID) else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        return try await listings.listings(of: [competition])[0]
    }
}

/// `PATCH /v1/competitions/{competitionId}` (§5.1, plan R9): corregir una
/// competición. La regla —los rótulos siempre; las coordenadas, el género y la
/// categoría solo sin sincronizar (`D-22`, `D-58`, `D-151`)— está en
/// `Competition.applying`, para que valga también fuera de HTTP. La plantilla es
/// la de `UpdateClub`: cargar, aplicar, guardar.
public struct UpdateCompetition: Sendable {
    private let competitions: any CompetitionRepository
    private let listings: ListCompetitions

    public init(
        competitions: any CompetitionRepository, ingestionRuns: any IngestionRunRepository, clock: any Clock
    ) {
        self.competitions = competitions
        self.listings = ListCompetitions(competitions: competitions, ingestionRuns: ingestionRuns, clock: clock)
    }

    public func execute(competitionID: CompetitionID, command: Command) async throws -> CompetitionListing {
        guard let current = try await competitions.find(competitionID) else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        // TODO(§7): la comprobación de rol elevado (D-22), aplazada como en las
        // demás rebanadas (plan R9, decisión 7).
        let updated = try current.applying(
            gender: command.gender, ageCategory: command.ageCategory,
            divisionLabel: command.divisionLabel, groupLabel: command.groupLabel,
            federationCompetitionID: command.federationCompetitionID,
            federationGroupID: command.federationGroupID)
        try await competitions.save(updated)
        return try await listings.listings(of: [updated])[0]
    }

    /// Lo que el caso de uso acepta; `nil` es «no se modifica» (§5.5).
    public struct Command: Sendable {
        public let gender: Gender?
        public let ageCategory: TeamCategory?
        public let divisionLabel: String?
        public let groupLabel: String?
        public let federationCompetitionID: String?
        public let federationGroupID: String?

        public init(
            gender: Gender? = nil, ageCategory: TeamCategory? = nil, divisionLabel: String? = nil,
            groupLabel: String? = nil, federationCompetitionID: String? = nil, federationGroupID: String? = nil
        ) {
            self.gender = gender
            self.ageCategory = ageCategory
            self.divisionLabel = divisionLabel
            self.groupLabel = groupLabel
            self.federationCompetitionID = federationCompetitionID
            self.federationGroupID = federationGroupID
        }

        /// `minProperties: 1` del *spec*, que el generador ignora (`D-65`): lo
        /// comprueba el adaptador antes de construir esto.
        public var isEmpty: Bool {
            gender == nil && ageCategory == nil && divisionLabel == nil && groupLabel == nil
                && federationCompetitionID == nil && federationGroupID == nil
        }
    }
}

/// `GET /v1/sanction-brackets?competitionId=` (§5.1, plan R9): los tramos de una
/// competición, por `seq`. Sin tramos, lista vacía (`D-10`); la competición que no
/// existe, 404 del ámbito.
public struct GetSanctionBrackets: Sendable {
    private let competitions: any CompetitionRepository
    private let brackets: any SanctionBracketRepository

    public init(competitions: any CompetitionRepository, brackets: any SanctionBracketRepository) {
        self.competitions = competitions
        self.brackets = brackets
    }

    public func execute(competitionID: CompetitionID) async throws -> [StoredSanctionBracket] {
        guard try await competitions.find(competitionID) != nil else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        return try await brackets.list(competitionID: competitionID)
    }
}

/// `PUT /v1/sanction-brackets?competitionId=` (§5.1, plan R9): sustituir el
/// conjunto entero con unos umbrales (`D-50`, `D-51`). La derivación y su regla
/// están en `SanctionBracket.derive`; `[]` los borra. Vale hacia atrás (`D-51`):
/// las pendientes se calculan en vivo (R10).
public struct ReplaceSanctionBrackets: Sendable {
    private let competitions: any CompetitionRepository
    private let brackets: any SanctionBracketRepository

    public init(competitions: any CompetitionRepository, brackets: any SanctionBracketRepository) {
        self.competitions = competitions
        self.brackets = brackets
    }

    public func execute(competitionID: CompetitionID, thresholds: [Int]) async throws -> [StoredSanctionBracket] {
        guard try await competitions.find(competitionID) != nil else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        // TODO(§7): la comprobación de rol elevado (D-22), aplazada (plan R9, decisión 7).
        let derived = try SanctionBracket.derive(thresholds: thresholds)
        try await brackets.replace(competitionID: competitionID, with: derived)
        return try await brackets.list(competitionID: competitionID)
    }
}

extension GetCompetition {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, clock: any Clock) {
        self.init(competitions: r.competitions, ingestionRuns: r.ingestionRuns, clock: clock)
    }
}

extension UpdateCompetition {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, clock: any Clock) {
        self.init(competitions: r.competitions, ingestionRuns: r.ingestionRuns, clock: clock)
    }
}

extension GetSanctionBrackets {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(competitions: r.competitions, brackets: r.sanctionBrackets)
    }
}

extension ReplaceSanctionBrackets {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(competitions: r.competitions, brackets: r.sanctionBrackets)
    }
}
