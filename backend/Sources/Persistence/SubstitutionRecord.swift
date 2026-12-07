public import Application
public import Domain
public import FluentKit
import FluentSQL
import Foundation

/// Modelo de persistencia de un cambio del directo (`AD.4a`, [D-169]): los que salen y los que entran, **dos listas
/// sin emparejar** en columnas `uuid[]`. Sin clave ajena a cada jugador: Postgres no la pone en una lista; los
/// comprueba el caso de uso, contra la convocatoria.
public final class SubstitutionRecord: Model, @unchecked Sendable {
    public static let schema = "substitutions"

    @ID(key: .id) public var id: UUID?

    @Parent(key: "match_id") public var match: MatchRecord
    @Parent(key: "team_id") public var team: TeamRecord

    @Field(key: "minute") public var minute: Int
    @Field(key: "players_out") public var playersOut: [UUID]
    @Field(key: "players_in") public var playersIn: [UUID]

    @Timestamp(key: "deleted_at", on: .delete) public var deletedAt: Date?
    @Timestamp(key: "created_at", on: .create) public var createdAt: Date?
    @Timestamp(key: "updated_at", on: .update) public var updatedAt: Date?

    public init() {}
}

extension SubstitutionRecord {
    func toDomain() throws -> Substitution {
        let id = try requireID()
        guard let createdAt, let updatedAt else {
            throw PersistenceError.missingTimestamp(table: Self.schema, id: id.uuidString)
        }
        return try Substitution(
            id: SubstitutionID(raw: id), matchID: MatchID(raw: $match.id), teamID: TeamID(raw: $team.id),
            minute: try MatchMinute(minute), playersOut: playersOut.map(PlayerID.init(raw:)),
            playersIn: playersIn.map(PlayerID.init(raw:)), createdAt: createdAt, updatedAt: updatedAt)
    }

    fileprivate func apply(_ change: Substitution) {
        $match.id = change.matchID.raw
        $team.id = change.teamID.raw
        minute = change.minute.value
        playersOut = change.playersOut.map(\.raw)
        playersIn = change.playersIn.map(\.raw)
    }
}

public struct FluentSubstitutionRepository: SubstitutionRepository {
    private let database: any Database
    public init(database: any Database) { self.database = database }

    public func find(_ id: SubstitutionID) async throws -> Substitution? {
        try await SubstitutionRecord.find(id.raw, on: database)?.toDomain()
    }

    public func findIncludingDeleted(_ id: SubstitutionID) async throws -> Substitution? {
        try await SubstitutionRecord.query(on: database).withDeleted().filter(\.$id == id.raw).first()?.toDomain()
    }

    /// **Por minuto**, y a igual minuto en el orden en que se apuntaron; el `id` desempata.
    public func list(matchID: MatchID, teamID: TeamID?) async throws -> [Substitution] {
        var query = SubstitutionRecord.query(on: database).filter(\.$match.$id == matchID.raw)
        if let teamID { query = query.filter(\.$team.$id == teamID.raw) }
        return try await query.sort(\.$minute).sort(\.$createdAt).sort(\.$id).all().map { try $0.toDomain() }
    }

    public func save(_ change: Substitution) async throws {
        if let existing = try await SubstitutionRecord.find(change.id.raw, on: database) {
            existing.apply(change)
            try await existing.update(on: database)
        } else {
            let record = SubstitutionRecord()
            record.id = change.id.raw
            record.apply(change)
            try await record.create(on: database)
        }
    }

    public func delete(_ id: SubstitutionID) async throws {
        try await SubstitutionRecord.find(id.raw, on: database)?.delete(on: database)
    }
}

/// **La migración 33ª** (`AD.4a`): los cambios del directo ([D-169]). El minuto, de 0 a 120 como el de un gol; tantos
/// entran como salen, y al menos uno.
public struct CreateSubstitutions: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(SubstitutionRecord.schema)
            .id()
            .field("match_id", .uuid, .required, .references(MatchRecord.schema, "id", onDelete: .cascade))
            .field("team_id", .uuid, .required, .references(TeamRecord.schema, "id"))
            .field("minute", .int, .required)
            .field("players_out", .array(of: .uuid), .required)
            .field("players_in", .array(of: .uuid), .required)
            .field("deleted_at", .datetime)
            .field("created_at", .datetime)
            .field("updated_at", .datetime)
            .create()
        try await database.checkConstraint(
            table: SubstitutionRecord.schema, name: "chk_substitutions_minute", expression: "minute BETWEEN 0 AND 120")
        try await database.checkConstraint(
            table: SubstitutionRecord.schema, name: "chk_substitutions_players",
            expression: "cardinality(players_out) >= 1 AND cardinality(players_in) = cardinality(players_out)")
        try await database.index(
            table: SubstitutionRecord.schema, name: "idx_substitutions_match", columns: ["match_id"])
    }

    public func revert(on database: any Database) async throws {
        try await database.schema(SubstitutionRecord.schema).delete()
    }
}

/// **La migración 34ª** (`AD.8b`): el titular de la convocatoria ([D-170]). Por defecto «no»: las filas de antes no lo
/// sabían. Solo con `jugado`, como los minutos ([D-42]).
public struct AddStarterToAppearances: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(AppearanceRecord.schema)
            .field("is_starter", .bool, .required, .sql(.default(false)))
            .update()
        try await database.checkConstraint(
            table: AppearanceRecord.schema, name: "chk_appearances_starter_played",
            expression: "NOT is_starter OR status = 'jugado'")
    }

    public func revert(on database: any Database) async throws {
        try await database.schema(AppearanceRecord.schema).deleteField("is_starter").update()
    }
}
