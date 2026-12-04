public import Domain
public import Application
public import Fluent
import Foundation
import FluentSQL
import SQLKit

// Las ausencias (R8, §3.2): periodos en que un jugador no puede jugar, internos del
// agregado `Player` (§4.2). El mapeo al dominio llega con sus operaciones (R8.6 a
// R8.8); aquí, la tabla y lo que solo la base puede sostener.

public final class AbsenceRecord: Model, @unchecked Sendable {
    public static let schema = "absences"

    @ID(key: .id) public var id: UUID?

    /// La fila de la temporada del jugador ([D-28]): la temporada y el equipo, por él.
    @Parent(key: "player_id") public var player: PlayerRecord

    @Field(key: "type") public var type: String
    /// Días sin hora (§3.2): `date` en la base, a las 00:00 UTC en el dominio.
    @Field(key: "start_date") public var startDate: Date
    @OptionalField(key: "expected_return_date") public var expectedReturnDate: Date?
    /// Puede ser futura ([D-142]).
    @OptionalField(key: "actual_return_date") public var actualReturnDate: Date?
    @OptionalField(key: "comment") public var comment: String?
    /// La tarjeta que provocó la sanción ([D-154]). La pone `AddCardToAbsences`.
    @OptionalParent(key: "card_id") public var card: CardRecord?

    @Timestamp(key: "deleted_at", on: .delete) public var deletedAt: Date?
    @Timestamp(key: "created_at", on: .create) public var createdAt: Date?
    @Timestamp(key: "updated_at", on: .update) public var updatedAt: Date?

    public init() {}
}

/// **La migración 28ª** (R8.5): la tabla de las ausencias.
///
/// - **`CASCADE` desde el jugador**, como el acta: purgar una temporada se lleva su
///   plantilla ([D-24]), y con ella sus ausencias. La baja de un jugador es lógica
///   ([D-36]) y no borra nada.
/// - **Una sin vuelta real de cada tipo por jugador** ([D-39]), sin las borradas
///   (precisado en R8.2: una borrada por error no puede impedir apuntar la buena). La
///   que tiene la vuelta real apuntada, aunque sea futura, no cuenta ([D-142], punto
///   3): un índice no puede depender del día de hoy.
/// - Los `CHECK` de las dos vueltas, no antes del inicio (`R8.4`, decisión 1), el
///   tipo y el comentario ([D-141]). **El inicio dentro de la temporada** ([D-140],
///   punto 4) no va aquí: la temporada está dos tablas más allá, y lo dice el dominio.
public struct CreateAbsences: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(AbsenceRecord.schema)
            .id()
            .field("player_id", .uuid, .required,
                   .references(PlayerRecord.schema, "id", onDelete: .cascade))
            .field("type", .string, .required)
            .field("start_date", .date, .required)
            .field("expected_return_date", .date)
            .field("actual_return_date", .date)
            .field("comment", .string)
            .field("deleted_at", .datetime)
            .field("created_at", .datetime)
            .field("updated_at", .datetime)
            .create()

        for (name, expression) in [
            ("chk_absences_type", "type IN (\(AbsenceType.sqlValueList))"),
            ("chk_absences_expected_return", "expected_return_date >= start_date"),
            ("chk_absences_actual_return", "actual_return_date >= start_date"),
            ("chk_absences_comment", "char_length(comment) BETWEEN 1 AND \(EntryComment.maximumLength)"),
        ] {
            try await database.checkConstraint(table: AbsenceRecord.schema, name: name, expression: expression)
        }

        try await database.partialUniqueIndex(
            table: AbsenceRecord.schema, name: "uq_absences_open",
            columns: ["player_id", "type"],
            where: "actual_return_date IS NULL AND deleted_at IS NULL")
        // El historial de un jugador. La lista por plantilla llega por `players`
        // (`team_id`, `season_id`), que ya tiene su índice (LLD §4.6).
        try await database.index(
            table: AbsenceRecord.schema, name: "idx_absences_player", columns: ["player_id"])
    }

    public func revert(on database: any Database) async throws {
        try await database.schema(AbsenceRecord.schema).delete()
    }
}

extension AbsenceRecord {
    func toDomain() throws -> Absence {
        let id = try requireID()
        guard let createdAt, let updatedAt else {
            throw PersistenceError.missingTimestamp(table: Self.schema, id: id.uuidString)
        }
        guard let type = try stored(type, AbsenceType.self, table: Self.schema, column: "type") else {
            throw PersistenceError.corruptEnumeration(table: Self.schema, column: "type", value: "")
        }
        return Absence(
            id: AbsenceID(raw: id), playerID: PlayerID(raw: $player.id), type: type,
            dates: try AbsenceDates(start: startDate, expectedReturn: expectedReturnDate,
                                    actualReturn: actualReturnDate),
            comment: try EntryComment.make(comment), card: $card.id.map(CardID.init(raw:)),
            createdAt: createdAt, updatedAt: updatedAt)
    }

    fileprivate func apply(_ absence: Absence) {
        $player.id = absence.playerID.raw
        type = absence.type.rawValue
        startDate = absence.dates.start
        expectedReturnDate = absence.dates.expectedReturn
        actualReturnDate = absence.dates.actualReturn
        comment = absence.comment?.value
        $card.id = absence.card?.raw
    }
}

public struct FluentAbsenceRepository: AbsenceRepository {
    private let database: any Database
    public init(database: any Database) { self.database = database }

    public func find(_ id: AbsenceID) async throws -> Absence? {
        try await AbsenceRecord.find(id.raw, on: database)?.toDomain()
    }

    public func list(playerID: PlayerID) async throws -> [Absence] {
        try await AbsenceRecord.query(on: database).filter(\.$player.$id == playerID.raw).all()
            .map { try $0.toDomain() }
    }

    public func list(playerIDs: [PlayerID]) async throws -> [Absence] {
        guard !playerIDs.isEmpty else { return [] }
        return try await AbsenceRecord.query(on: database).filter(\.$player.$id ~~ playerIDs.map(\.raw)).all()
            .map { try $0.toDomain() }
    }

    public func seasonID(of playerID: PlayerID) async throws -> SeasonID? {
        try await PlayerRecord.query(on: database).withDeleted().filter(\.$id == playerID.raw).first()
            .map { SeasonID(raw: $0.$season.id) }
    }

    public func save(_ absence: Absence) async throws {
        if let existing = try await AbsenceRecord.find(absence.id.raw, on: database) {
            existing.apply(absence)
            try await existing.update(on: database)
        } else {
            let record = AbsenceRecord()
            record.id = absence.id.raw
            record.apply(absence)
            try await record.create(on: database)
        }
    }

    public func delete(_ id: AbsenceID) async throws {
        try await AbsenceRecord.find(id.raw, on: database)?.delete(on: database)
    }
}

/// **La migración 31ª** (R10.6): la ausencia guarda la tarjeta que provocó la
/// sanción ([D-154]), para que su aviso se apague y para avisar si luego la tarjeta
/// se borra o deja de sancionar.
///
/// La FK se vacía si la tarjeta se borra de verdad; el borrado normal de una tarjeta
/// es lógico ([D-36]), y la ausencia la sigue apuntando, que es lo que la web avisa.
/// El `CHECK`, el del dominio: **solo en una sanción**.
public struct AddCardToAbsences: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(AbsenceRecord.schema)
            .field("card_id", .uuid, .references(CardRecord.schema, "id", onDelete: .setNull))
            .update()
        try await database.checkConstraint(
            table: AbsenceRecord.schema, name: "chk_absences_card_only_on_sanction",
            expression: "card_id IS NULL OR type = 'sancion'")
        try await database.index(table: AbsenceRecord.schema, name: "idx_absences_card", columns: ["card_id"])
    }

    public func revert(on database: any Database) async throws {
        try await database.dropIndex(name: "idx_absences_card")
        try await database.dropCheckConstraint(
            table: AbsenceRecord.schema, name: "chk_absences_card_only_on_sanction")
        try await database.schema(AbsenceRecord.schema).deleteField("card_id").update()
    }
}
