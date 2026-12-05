import Domain
public import Fluent
import Foundation
import FluentSQL
import SQLKit

/// **La migración 30ª** (R10.5): «en propia puerta» pasa a ser una marca del gol,
/// aparte del tipo de jugada ([D-152], enmienda a [D-52]), y el gol del rival lleva
/// «nuestro portero» ([D-153]).
///
/// # En qué orden
///
/// 1. Las dos columnas: `own_goal`, obligatoria y falsa por omisión, y
///    `goalkeeper_player_id`, una FK a `players` que se vacía si se borra la fila.
/// 2. **Los goles en propia puerta que ya hay pasan a la marca**, con el tipo vacío
///    para que el club elija la jugada del rival. Va **antes** de rehacer el `CHECK`
///    del tipo: con el viejo, `en_propia_puerta` sigue valiendo hasta que se mueve.
/// 3. Los dos `CHECK` que hablaban del tipo, rehechos: el del tipo, con los cinco
///    de hoy; el de la propia puerta sin asistencia, con la marca.
///
/// En un alta limpia, la 25ª ya crea el `CHECK` del tipo con los cinco de hoy y no
/// hay filas que mover: llega aquí y lo rehace igual (`replaceCheckConstraint`).
public struct MarkOwnGoalsAndGoalkeeper: AsyncMigration {
    public init() {}

    public func prepare(on database: any Database) async throws {
        try await database.schema(GoalRecord.schema)
            .field("own_goal", .bool, .required, .sql(.default(false)))
            .field("goalkeeper_player_id", .uuid,
                   .references(PlayerRecord.schema, "id", onDelete: .setNull))
            .update()

        guard let sql = database as? any SQLDatabase else {
            throw PersistenceError.schemaHelperNeedsSQL(helper: "MarkOwnGoalsAndGoalkeeper", object: GoalRecord.schema)
        }
        try await sql.raw("""
            UPDATE \(ident: GoalRecord.schema)
            SET own_goal = true, play_type = NULL
            WHERE play_type = 'en_propia_puerta'
            """).run()

        try await database.replaceCheckConstraint(
            table: GoalRecord.schema, name: "chk_goals_play_type",
            expression: "play_type IN (\(GoalPlayType.sqlValueList))")
        try await database.replaceCheckConstraint(
            table: GoalRecord.schema, name: "chk_goals_own_goal_no_assist",
            expression: "NOT own_goal OR (NOT assisted AND assist_player_id IS NULL)")
        try await database.index(
            table: GoalRecord.schema, name: "idx_goals_goalkeeper", columns: ["goalkeeper_player_id"])
    }

    /// Hacia atrás, la marca vuelve a ser el tipo: **se pierde la jugada del rival**
    /// que se apuntara en un gol en propia puerta, porque el tipo viejo no la cabía.
    public func revert(on database: any Database) async throws {
        guard let sql = database as? any SQLDatabase else {
            throw PersistenceError.schemaHelperNeedsSQL(helper: "MarkOwnGoalsAndGoalkeeper", object: GoalRecord.schema)
        }
        let withOwnGoal = (GoalPlayType.allCases.map { "'\($0.rawValue)'" } + ["'en_propia_puerta'"])
            .joined(separator: ", ")
        try await database.replaceCheckConstraint(
            table: GoalRecord.schema, name: "chk_goals_play_type", expression: "play_type IN (\(withOwnGoal))")
        try await sql.raw("""
            UPDATE \(ident: GoalRecord.schema)
            SET play_type = 'en_propia_puerta'
            WHERE own_goal
            """).run()
        try await database.replaceCheckConstraint(
            table: GoalRecord.schema, name: "chk_goals_own_goal_no_assist",
            expression: "play_type IS DISTINCT FROM 'en_propia_puerta' OR (NOT assisted AND assist_player_id IS NULL)")
        try await database.dropIndex(name: "idx_goals_goalkeeper")
        try await database.schema(GoalRecord.schema)
            .deleteField("own_goal")
            .deleteField("goalkeeper_player_id")
            .update()
    }
}
