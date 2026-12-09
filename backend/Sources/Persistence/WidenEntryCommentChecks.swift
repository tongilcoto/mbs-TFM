public import Fluent

/// **El `CHECK` del comentario pasa a ser un tope de seguridad** (`D-172`, auditoría 003 · H-136).
///
/// Los tres —goles, tarjetas, ausencias— decían `char_length(comment) BETWEEN 1 AND 500`, una copia del tope de
/// `EntryComment`. Pero el VO cuenta **caracteres que se ven** y `char_length` cuenta **puntos de código**: un
/// comentario con emojis que el Dominio aceptaba lo rechazaba la base, con un 500. Postgres no sabe contar grafemas,
/// así que el `CHECK` no puede ser una copia exacta: pasa a 2.000 puntos de código, que es más de lo que pueden ocupar
/// 500 caracteres corrientes, y el tope de verdad lo sigue poniendo el VO.
///
/// **Las cifras, escritas aquí y no tomadas de `EntryComment`** ([D-90]): una migración aplicada no cambia aunque
/// cambie el código de alrededor.
public struct WidenEntryCommentChecks: AsyncMigration {
    public init() {}

    static let checks = [
        (GoalRecord.schema, "chk_goals_comment"),
        (CardRecord.schema, "chk_cards_comment"),
        (AbsenceRecord.schema, "chk_absences_comment"),
    ]

    public func prepare(on database: any Database) async throws {
        for (table, name) in Self.checks {
            try await database.replaceCheckConstraint(
                table: table, name: name, expression: "char_length(comment) BETWEEN 1 AND 2000")
        }
    }

    public func revert(on database: any Database) async throws {
        for (table, name) in Self.checks {
            try await database.replaceCheckConstraint(
                table: table, name: name, expression: "char_length(comment) BETWEEN 1 AND 500")
        }
    }
}
