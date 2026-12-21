import Domain

/// Las filas con que nace la tabla común de mensajes (`D-175`, `D-176`; plan R14, R14.5).
///
/// - **Los errores** son los que dejó la base de trabajo (la RFFM que no contesta a tiempo, la competición que
///   no encuentra, el fallo al guardar) y los que se ven en `FederationError`. **Ninguno se ciñe a una
///   federación**: `FederationError` es el mismo para todas, y los patrones miran su texto técnico, como lo
///   guarda la ingesta (`diagnosticText`). El orden pone lo más concreto delante: «no contestó a tiempo» antes
///   que «no se pudo hablar».
/// - **Los avisos**, uno por motivo de `IngestionSkip.Reason`, con su bloque. Tres se arreglan solos en una
///   pasada próxima; el resto necesita a alguien.
///
/// Las frases dicen qué ha pasado y qué hacer a quien no programa (la pantalla de Ingesta del backoffice).
enum IngestionMessageSeed {
    static let rows: [IngestionMessage] = errors + warnings

    private static let maintainer = "pasa el texto técnico a quien mantiene la aplicación"

    static let errors: [IngestionMessage] = [
        error(
            10, #"FederationError\.transportFailure.*(deadlineExceeded|connectTimeout|[Tt]imed ?[Oo]ut)"#,
            "La federación no contestó a tiempo",
            "Suele ser pasajero: la próxima pasada lo reintenta, o lánzala ahora con ↻."),
        error(
            20, #"FederationError\.transportFailure"#,
            "No se pudo hablar con la federación",
            "Suele ser pasajero, de la conexión o de la federación: la próxima pasada lo reintenta, o lánzala ahora con ↻."),
        error(
            30, #"FederationError\.unexpectedStatus"#,
            "La federación contestó con un error",
            "Suele ser pasajero: la próxima pasada lo reintenta. Si se repite varios días, \(maintainer)."),
        error(
            40, #"FederationError\.coordinateNotFound"#,
            "La federación no encuentra esta competición",
            "Puede ser un fallo pasajero: repítela con ↻. Si vuelve a fallar, revisa los códigos de la competición."),
        error(
            50, #"FederationError\.malformedResponse"#,
            "La federación mandó algo que la aplicación no entiende",
            "Puede que la federación haya cambiado su web: \(maintainer)."),
        error(
            60, #"^PSQLError"#,
            "Fallo inesperado al guardar los datos",
            "No se arregla repitiendo: \(maintainer)."),
    ]

    private static let detailToMaintainer = "pasa el detalle a quien mantiene la aplicación"

    static let warnings: [IngestionMessage] = [
        warning(
            .ambiguousOpponentClub, .needsAttention,
            "Dos clubes rivales encajan igual de bien, y no se ha elegido ninguno",
            "Sus partidos no se guardan hasta que se aclare cuál es: \(detailToMaintainer)."),
        warning(
            .ambiguousTeam, .needsAttention,
            "Dos equipos rivales encajan igual de bien, y no se ha elegido ninguno",
            "Sus partidos no se guardan hasta que se aclare cuál es: \(detailToMaintainer)."),
        warning(
            .ambiguousMatch, .needsAttention,
            "Dos partidos encajan igual de bien, y eso no debería pasar nunca",
            "Ese partido no se guarda: \(detailToMaintainer)."),
        warning(
            .unresolvedTeam, .fixesItself,
            "Un partido sin guardar porque uno de sus equipos se quedó fuera",
            "Se guardará en una pasada próxima, cuando se arregle su equipo."),
        warning(
            .missingMatchDate, .fixesItself,
            "Un partido que la federación publica sin fecha",
            "Se guardará en una pasada próxima, cuando la federación publique la fecha."),
        warning(
            .unsluggableClubName, .needsAttention,
            "Un club rival con un nombre del que no se puede sacar nada",
            "No se guarda, ni sus partidos: \(detailToMaintainer)."),
        warning(
            .duplicateClubName, .needsAttention,
            "Un club rival con el mismo nombre que otro ya guardado",
            "La federación nombra igual a dos clubes distintos, y el segundo no se guarda, ni sus partidos: \(detailToMaintainer)."),
        warning(
            .unknownStandingTeam, .fixesItself,
            "Una fila de la clasificación de un equipo que el calendario aún no ha nombrado",
            "Se guardará en una pasada próxima, cuando el calendario lo traiga."),
        warning(
            .unidentifiedScorer, .needsAttention,
            "Un goleador que la federación publica sin identificar",
            "Falta en el ranking de goleadores. Si se repite, la federación ha cambiado su web: \(detailToMaintainer)."),
        warning(
            .unidentifiedTeam, .needsAttention,
            "Un equipo que la federación publica sin su código",
            "Se guardó, pero reconocido solo por el nombre: comprueba que es el que toca."),
        warning(
            .unknownMatchReportCode, .needsAttention,
            "Una marca del acta que la aplicación no conoce",
            "El acta se cargó sin ella: \(detailToMaintainer)."),
        warning(
            .unreadableReportPlayerName, .needsAttention,
            "Un nombre de jugador del acta que no se ha podido leer",
            "Ese jugador no se cargó del acta: \(detailToMaintainer)."),
        warning(
            .unreadableMatchReport, .needsAttention,
            "Un acta que no se ha podido leer",
            "Se vuelve a pedir en la próxima pasada. Si se repite, \(detailToMaintainer)."),
    ]

    private static func error(_ position: Int, _ pattern: String, _ message: String, _ advice: String) -> IngestionMessage {
        IngestionMessage(
            kind: .error, federation: nil, key: pattern, message: message, advice: advice, block: nil,
            position: position)
    }

    private static func warning(
        _ reason: IngestionSkip.Reason, _ block: IngestionSkipBlock, _ message: String, _ advice: String
    ) -> IngestionMessage {
        IngestionMessage(
            kind: .warning, federation: nil, key: reason.contractName, message: message, advice: advice,
            block: block, position: 0)
    }
}
