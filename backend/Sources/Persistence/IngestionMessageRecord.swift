public import Application
public import Domain
public import Fluent
import Foundation
import SQLKit

/// Una fila de la **tabla común de mensajes de la ingesta** (`D-175`, `D-176`; plan R14, R14.5): la frase en
/// castellano y el qué hacer de un error (por un patrón sobre su texto técnico) o de un aviso (por su motivo,
/// con su bloque).
///
/// **Vive en `public`, como `tenants`, y no en el *schema* de cada club** (LLD §6.3): los errores de una
/// federación son los mismos para todos sus clubs, así que se escribe una vez y sirve a todos. Por eso lleva
/// `space`, igual que `TenantRecord`: Fluent la cualifica y no depende del `search_path` del club.
public final class IngestionMessageRecord: Model, @unchecked Sendable {
    public static let space: String? = "public"
    public static let schema = "ingestion_messages"

    @ID(key: .id) public var id: UUID?
    /// `error` o `warning` (`IngestionMessageKind`).
    @Field(key: "kind") public var kind: String
    /// La federación a la que se ciñe; nula, a todas.
    @OptionalField(key: "federation") public var federation: String?
    /// En un error, la expresión regular; en un aviso, el motivo con el nombre del contrato.
    @Field(key: "key") public var key: String
    @Field(key: "message") public var message: String
    @Field(key: "advice") public var advice: String
    /// Solo en los avisos: `needs_attention` o `fixes_itself` (`IngestionSkipBlock`).
    @OptionalField(key: "block") public var block: String?
    /// En qué orden se prueban los patrones de error: manda el más bajo.
    @Field(key: "position") public var position: Int

    public init() {}

    init(_ message: IngestionMessage) {
        kind = message.kind.rawValue
        federation = message.federation?.rawValue
        key = message.key
        self.message = message.message
        advice = message.advice
        block = message.block?.rawValue
        position = message.position
    }

    /// Una fila que no se entiende se deja fuera, sin romper la lectura: los `CHECK` la impiden, y si algún
    /// día entrara por otro camino, una fila mala no puede dejar sin pantalla a todos los clubs.
    func toDomain() -> IngestionMessage? {
        guard let kind = IngestionMessageKind(rawValue: kind) else { return nil }
        return IngestionMessage(
            kind: kind, federation: federation.flatMap(FederationCode.init(rawValue:)), key: key,
            message: message, advice: advice, block: block.flatMap(IngestionSkipBlock.init(rawValue:)),
            position: position)
    }
}

/// La migración de la tabla común, **con sus filas**. Va en la migración común (`swift run Run migrate`),
/// detrás de `CreateTenants`, y **no** en el juego que recorre los clubs (§4.7).
///
/// Las filas son las de hoy; cambiarlas después es un `UPDATE` o una migración nueva, y vale también para las
/// pasadas antiguas, porque la frase se busca al leer.
public struct CreateIngestionMessages: AsyncMigration {
    public init() {}

    static let table = #""public"."ingestion_messages""#

    public func prepare(on database: any Database) async throws {
        try await database.schema(IngestionMessageRecord.schema, space: IngestionMessageRecord.space)
            .id()
            .field("kind", .string, .required)
            .field("federation", .string)
            .field("key", .string, .required)
            .field("message", .string, .required)
            .field("advice", .string, .required)
            .field("block", .string)
            .field("position", .int, .required)
            .create()

        guard let sql = database as? any SQLDatabase else {
            throw PersistenceError.schemaHelperNeedsSQL(helper: "CreateIngestionMessages", object: "ingestion_messages")
        }
        // Los `CHECK` se derivan de los `enum`, no se teclean (§4.6). El del bloque ata las dos columnas: un
        // aviso sin bloque no sabría dónde ir, y un error con bloque no significa nada. Y una fila por clase,
        // federación y clave: dos filas iguales harían que mandara la que el motor devuelva primero.
        for (name, expression) in [
            ("chk_ingestion_messages_kind", "kind IN (\(IngestionMessageKind.sqlValueList))"),
            ("chk_ingestion_messages_federation", "federation IS NULL OR federation IN (\(FederationCode.sqlValueList))"),
            ("chk_ingestion_messages_block", "block IS NULL OR block IN (\(IngestionSkipBlock.sqlValueList))"),
            ("chk_ingestion_messages_block_of_warnings", "(kind = 'warning') = (block IS NOT NULL)"),
        ] {
            try await sql.raw(
                "ALTER TABLE \(unsafeRaw: Self.table) ADD CONSTRAINT \(ident: name) CHECK (\(unsafeRaw: expression))"
            ).run()
        }
        try await sql.raw("""
            ALTER TABLE \(unsafeRaw: Self.table) ADD CONSTRAINT "uq:ingestion_messages.kind+federation+key"
            UNIQUE NULLS NOT DISTINCT (kind, federation, key)
            """).run()

        for row in IngestionMessageSeed.rows {
            try await IngestionMessageRecord(row).create(on: database)
        }
    }

    public func revert(on database: any Database) async throws {
        try await database.schema(IngestionMessageRecord.schema, space: IngestionMessageRecord.space).delete()
    }
}

/// Lee la tabla común entera, **por la base del plano de control** (la de `tenants`), no por la del club.
public struct FluentIngestionMessageRepository: IngestionMessageRepository {
    let database: any Database

    public init(database: any Database) {
        self.database = database
    }

    public func all() async throws -> [IngestionMessage] {
        try await IngestionMessageRecord.query(on: database).all().compactMap { $0.toDomain() }
    }
}
