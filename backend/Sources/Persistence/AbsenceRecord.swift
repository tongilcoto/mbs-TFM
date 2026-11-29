public import Domain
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
