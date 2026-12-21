public import Domain

/// **Una página de pasadas, de una competición o de una temporada** (`GET /v1/ingestion-runs`; F6, `D-85`, y
/// desde la R14, `D-174` a `D-176`).
///
/// Era la única operación del BFF sin caso de uso (A-20·H-102): el handler llamaba a los dos repositorios y
/// decidía él la regla del ámbito. Ahora el handler traduce, y la regla vive aquí, como en `ListRounds`.
///
/// Lee además **la tabla común de mensajes** y la federación del club: con ellas se sabe qué motivos dejan una
/// pasada «Con avisos» —el repositorio filtra con ellos— y se dicen, al servirla, su estado y sus frases.
public struct ListIngestionRuns: Sendable {
    private let clubs: any ClubRepository
    private let seasons: any SeasonRepository
    private let competitions: any CompetitionRepository
    private let ingestionRuns: any IngestionRunRepository
    private let messages: any IngestionMessageRepository

    public init(
        clubs: any ClubRepository, seasons: any SeasonRepository, competitions: any CompetitionRepository,
        ingestionRuns: any IngestionRunRepository, messages: any IngestionMessageRepository
    ) {
        self.clubs = clubs
        self.seasons = seasons
        self.competitions = competitions
        self.ingestionRuns = ingestionRuns
        self.messages = messages
    }

    /// Lo que se pide. **Sin ámbito no se llega aquí**: el handler responde antes con su 400.
    public struct Query: Equatable, Sendable {
        public var competitionID: CompetitionID?
        public var seasonID: SeasonID?
        public var filter: IngestionRunFilter?
        public var ascending: Bool
        public var page: Int
        public var perPage: Int

        public init(
            competitionID: CompetitionID? = nil, seasonID: SeasonID? = nil, filter: IngestionRunFilter? = nil,
            ascending: Bool = false, page: Int = 1, perPage: Int = 25
        ) {
            self.competitionID = competitionID
            self.seasonID = seasonID
            self.filter = filter
            self.ascending = ascending
            self.page = page
            self.perPage = perPage
        }
    }

    public struct Page: Sendable {
        public let runs: [IngestionRun]
        public let page: Int
        public let perPage: Int
        public let total: Int
        /// Con qué decir el estado y las frases de cada pasada.
        public let messages: IngestionMessageBook
        public let federation: FederationCode
    }

    public func execute(_ query: Query, actor: ActorContext) async throws -> Page {
        // **El 404 es del ámbito**, no de la lista: una competición o una temporada sin pasadas devuelven una
        // página vacía, que es distinto de una que no existe. Sin esta comprobación, pedir la de otro club daría
        // un 200 mintiendo.
        if let competitionID = query.competitionID, try await competitions.find(competitionID) == nil {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        if let seasonID = query.seasonID, try await seasons.find(seasonID) == nil {
            throw ApplicationError.unknownSeason(id: "\(seasonID)")
        }
        guard let club = try await clubs.current() else {
            throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
        }
        let book = IngestionMessageBook(try await messages.all())
        let result = try await ingestionRuns.page(IngestionRunPageRequest(
            competitionID: query.competitionID, seasonID: query.seasonID, filter: query.filter,
            attention: book.attentionReasons(federation: club.federation), ascending: query.ascending,
            page: query.page, perPage: query.perPage))
        return Page(
            runs: result.runs, page: query.page, perPage: query.perPage, total: result.total,
            messages: book, federation: club.federation)
    }
}

extension ListIngestionRuns {
    /// Desde los repositorios del ámbito (A-20·H-110), más la tabla común, que no es del club.
    public init(_ r: any Repositories, messages: any IngestionMessageRepository) {
        self.init(
            clubs: r.clubs, seasons: r.seasons, competitions: r.competitions, ingestionRuns: r.ingestionRuns,
            messages: messages)
    }
}
