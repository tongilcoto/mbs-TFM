/// Una fila de la tabla de mensajes de la ingesta (`D-175`, `D-176`; plan R14, decisiones 3 y 4): la frase en
/// castellano y el qué hacer de un error (por un patrón sobre su texto técnico) o de un aviso (por su motivo,
/// con su bloque). La tabla vive en la parte común de la base, una para todos los clubs.
public struct IngestionMessage: Equatable, Sendable {
    public let kind: IngestionMessageKind
    public let federation: FederationCode?
    public let key: String
    public let message: String
    public let advice: String
    public let block: IngestionSkipBlock?
    public let position: Int

    public init(
        kind: IngestionMessageKind, federation: FederationCode?, key: String, message: String,
        advice: String, block: IngestionSkipBlock?, position: Int
    ) {
        self.kind = kind
        self.federation = federation
        self.key = key
        self.message = message
        self.advice = advice
        self.block = block
        self.position = position
    }
}

/// Error de una pasada fallida, o aviso de lo que una pasada dejó señalado.
public enum IngestionMessageKind: String, Equatable, Sendable, CaseIterable {
    case error
    case warning
}

/// Dónde va un aviso: «para mirar», si necesita a alguien, o «se arregla solo en una pasada próxima».
public enum IngestionSkipBlock: String, Equatable, Sendable, CaseIterable {
    case needsAttention = "needs_attention"
    case fixesItself = "fixes_itself"
}

/// Lo que la pantalla enseña de un error o de un aviso: la frase, el qué hacer y, en los avisos, su bloque.
public struct IngestionMessageText: Equatable, Sendable {
    public let message: String
    public let advice: String
    public let block: IngestionSkipBlock?

    public init(message: String, advice: String, block: IngestionSkipBlock?) {
        self.message = message
        self.advice = advice
        self.block = block
    }
}

/// La tabla de mensajes ya leída, y la regla que elige la fila de cada error y de cada aviso (`D-175`,
/// `D-176`). Se aplica **al leer las pasadas**, no al guardarlas: corregir una frase o añadir un patrón vale
/// también para las antiguas.
///
/// - **Un error** se busca por patrón: las filas de error de la federación del club o de ninguna, por su
///   orden, y manda la primera cuya expresión regular aparece en el texto técnico. Un patrón que no es una
///   expresión regular válida se salta: una fila mal escrita no puede dejar sin pantalla a todo el club.
/// - **Un aviso** se busca por su motivo, con el nombre del contrato (`duplicate_club_name`); la fila de la
///   federación del club manda sobre la que vale para todas.
/// - **Lo que no tiene fila** dice la frase genérica, y un aviso así va a «para mirar»: lo que la aplicación no
///   sabe explicar no se esconde.
public struct IngestionMessageBook: Sendable {
    public static let unknownError = IngestionMessageText(
        message: "Un fallo que la aplicación no sabe explicar todavía",
        advice: "Pasa el texto técnico a quien mantiene la aplicación.",
        block: nil)
    public static let unknownWarning = IngestionMessageText(
        message: "Algo que la aplicación no sabe explicar todavía",
        advice: "Pasa el detalle a quien mantiene la aplicación.",
        block: .needsAttention)

    /// El patrón se guarda como texto, ya comprobado: `Regex` no se puede compartir entre hilos, y esto sí.
    private let errors: [(federation: FederationCode?, pattern: String, text: IngestionMessageText)]
    private let warnings: [IngestionMessage]

    public init(_ messages: [IngestionMessage]) {
        errors = messages
            .filter { $0.kind == .error }
            .sorted { $0.position < $1.position }
            .compactMap { row in
                guard (try? Regex(row.key)) != nil else { return nil }
                return (row.federation, row.key, IngestionMessageText(message: row.message, advice: row.advice, block: nil))
            }
        warnings = messages.filter { $0.kind == .warning }
    }

    public func forError(_ text: String, federation: FederationCode) -> IngestionMessageText {
        errors.first { row in
            guard row.federation == nil || row.federation == federation,
                let pattern = try? Regex(row.pattern)
            else { return false }
            return text.contains(pattern)
        }?.text ?? Self.unknownError
    }

    public func forSkip(_ reason: IngestionSkip.Reason, federation: FederationCode) -> IngestionMessageText {
        let rows = warnings.filter { $0.key == reason.contractName }
        guard let row = rows.first(where: { $0.federation == federation }) ?? rows.first(where: { $0.federation == nil })
        else { return Self.unknownWarning }
        return IngestionMessageText(
            message: row.message, advice: row.advice, block: row.block ?? .needsAttention)
    }
}

extension IngestionSkip.Reason {
    /// El nombre del motivo en el contrato y en la tabla de mensajes: el del código, en minúsculas y con
    /// guiones bajos (`duplicateClubName` → `duplicate_club_name`). Se deriva, no se teclea: un motivo nuevo
    /// tiene su nombre sin acordarse de nadie.
    public var contractName: String {
        rawValue.reduce(into: "") { name, character in
            if character.isUppercase {
                name += "_" + character.lowercased()
            } else {
                name.append(character)
            }
        }
    }
}

/// Cómo se lee una pasada (`D-176`): su desenlace y, si terminó bien, si dejó algo «para mirar». Son las mismas
/// palabras que el filtro, para que la pantalla no traduzca nada. **No se guarda**: sale de `skipped` y de la
/// tabla de mensajes al leer.
public enum IngestionRunStatus: String, Equatable, Sendable, CaseIterable {
    case failed, warning, succeeded, accepted
}

/// Qué pasadas se piden (`D-176`): un valor por cada opción del filtro de la pantalla de Ingesta. Los cuatro
/// estados, y `review`, que junta las fallidas y las que tienen avisos: **solo aquí se sabe qué junta**.
public enum IngestionRunFilter: String, Equatable, Sendable, CaseIterable {
    case review, failed, warning, succeeded, accepted

    public func includes(_ status: IngestionRunStatus) -> Bool {
        switch self {
        case .review: status == .failed || status == .warning
        case .failed: status == .failed
        case .warning: status == .warning
        case .succeeded: status == .succeeded
        case .accepted: status == .accepted
        }
    }
}

extension IngestionMessageBook {
    /// Los motivos que dejan una pasada «Con avisos»: los del bloque «para mirar» y los que no tienen fila.
    public func attentionReasons(federation: FederationCode) -> Set<IngestionSkip.Reason> {
        Set(IngestionSkip.Reason.allCases.filter { forSkip($0, federation: federation).block == .needsAttention })
    }

    public func status(of run: IngestionRun, federation: FederationCode) -> IngestionRunStatus {
        switch run.outcome {
        case .failed: return .failed
        case .accepted: return .accepted
        case .succeeded:
            let attention = attentionReasons(federation: federation)
            return run.skipped.contains { attention.contains($0.reason) } ? .warning : .succeeded
        }
    }

    /// **El motivo de la fila**: en una fallida, el de su error; en una con avisos, el de su motivo «para mirar»
    /// que más se repite (a igualdad, el primero que salió). Nulo en las demás.
    public func reason(of run: IngestionRun, federation: FederationCode) -> IngestionMessageText? {
        switch status(of: run, federation: federation) {
        case .failed:
            return forError(run.error ?? "", federation: federation)
        case .warning:
            let attention = attentionReasons(federation: federation)
            let reasons = run.skipped.map(\.reason).filter { attention.contains($0) }
            var counts: [IngestionSkip.Reason: Int] = [:]
            for reason in reasons { counts[reason, default: 0] += 1 }
            guard let top = reasons.max(by: { counts[$0]! < counts[$1]! }) else { return nil }
            return forSkip(top, federation: federation)
        case .succeeded, .accepted:
            return nil
        }
    }
}
