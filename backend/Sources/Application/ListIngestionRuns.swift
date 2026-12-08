public import Domain

/// **Las últimas pasadas de una competición** (`GET /v1/ingestion-runs`, F6, `D-85`), de la más reciente a la más
/// antigua.
///
/// Era la única operación del BFF sin caso de uso (A-20·H-102): el handler llamaba a los dos repositorios y
/// decidía él la regla del ámbito. Ahora el handler traduce, y la regla vive aquí, como en `ListRounds`.
public struct ListIngestionRuns: Sendable {
    private let competitions: any CompetitionRepository
    private let ingestionRuns: any IngestionRunRepository

    public init(competitions: any CompetitionRepository, ingestionRuns: any IngestionRunRepository) {
        self.competitions = competitions
        self.ingestionRuns = ingestionRuns
    }

    public func execute(competitionID: CompetitionID, limit: Int) async throws -> [IngestionRun] {
        // **El 404 es del ámbito**, no de la lista: una competición sin pasadas devuelve una lista vacía, que es
        // distinto de una competición que no existe. Sin esta comprobación, pedir la de otro club daría un 200
        // mintiendo.
        guard try await competitions.find(competitionID) != nil else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        return try await ingestionRuns.list(competitionID: competitionID, limit: limit)
    }
}

extension ListIngestionRuns {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(competitions: r.competitions, ingestionRuns: r.ingestionRuns)
    }
}
