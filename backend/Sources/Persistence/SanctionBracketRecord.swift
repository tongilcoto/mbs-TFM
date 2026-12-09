public import Domain
public import Application
public import Fluent
import Foundation

// Los tramos de sanción por amarillas de una competición (`D-10`, §3.2), internos
// del agregado `Competition` (§4.2) y escritos como conjunto (`D-50`).

public final class SanctionBracketRecord: Model, @unchecked Sendable {
    public static let schema = "competition_sanction_brackets"

    @ID(key: .id) public var id: UUID?

    @Parent(key: "competition_id") public var competition: CompetitionRecord

    @Field(key: "seq") public var seq: Int
    @Field(key: "yellow_from") public var yellowFrom: Int
    @Field(key: "yellow_to") public var yellowTo: Int

    public init() {}
}

/// R9.7: la tabla de los tramos. Sin `deleted_at` ni marcas de tiempo: la fila no
/// se actualiza nunca, el conjunto se sustituye entero (`D-50`), y cuándo cambió la
/// configuración lo dice la competición (catálogo, `SanctionBracketResponse`).
public struct CreateSanctionBrackets: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(SanctionBracketRecord.schema)
            .id()
            .field("competition_id", .uuid, .required,
                   .references(CompetitionRecord.schema, "id", onDelete: .cascade))
            .field("seq", .int, .required)
            .field("yellow_from", .int, .required)
            .field("yellow_to", .int, .required)
            // Normal, no parcial: no hay borrado lógico (LLD §4.6). También sirve de
            // índice de la lectura, que es siempre por competición.
            .unique(on: "competition_id", "seq", name: "uq_competition_sanction_brackets_seq")
            .create()

        // La invariante de `SanctionBracket` bajada al esquema (§3.5). La
        // contigüidad entre filas no cabe en un `CHECK`, ni hace falta: el `PUT` de
        // los umbrales la hace irrepresentable (`D-51`).
        for (name, expression) in [
            ("chk_competition_sanction_brackets_seq", "seq >= 1"),
            ("chk_competition_sanction_brackets_range", "yellow_from >= 0 AND yellow_from <= yellow_to"),
        ] {
            try await database.checkConstraint(
                table: SanctionBracketRecord.schema, name: name, expression: expression)
        }
    }

    public func revert(on database: any Database) async throws {
        try await database.schema(SanctionBracketRecord.schema).delete()
    }
}

public struct FluentSanctionBracketRepository: SanctionBracketRepository {
    private let database: any Database
    public init(database: any Database) { self.database = database }

    public func list(competitionID: CompetitionID) async throws -> [StoredSanctionBracket] {
        try await SanctionBracketRecord.query(on: database)
            .filter(\.$competition.$id == competitionID.raw)
            .sort(\.$seq)
            .all()
            .map {
                StoredSanctionBracket(
                    id: try $0.requireID(), competitionID: competitionID,
                    bracket: SanctionBracket(seq: $0.seq, yellowFrom: $0.yellowFrom, yellowTo: $0.yellowTo))
            }
    }

    public func replace(competitionID: CompetitionID, with brackets: [SanctionBracket]) async throws {
        try await SanctionBracketRecord.query(on: database)
            .filter(\.$competition.$id == competitionID.raw)
            .delete()
        // **Un solo `INSERT`** (auditoría 003 · H-128): uno por tramo, en la fila única de conexiones de `D-100`,
        // era una transacción que crecía con la lista y bloqueaba a todos los clubes mientras duraba.
        let records = brackets.map { bracket in
            let record = SanctionBracketRecord()
            record.id = UUID()
            record.$competition.id = competitionID.raw
            record.seq = bracket.seq
            record.yellowFrom = bracket.yellowFrom
            record.yellowTo = bracket.yellowTo
            return record
        }
        guard !records.isEmpty else { return }
        try await records.create(on: database)
    }
}
