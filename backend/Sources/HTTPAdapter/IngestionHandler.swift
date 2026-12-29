public import APIContract
// **`internal` y no `public`**: los dos `public func` de abajo solo exponen
// tipos de `APIContract` —`Operations.*`—, así que nada de `Application` cruza
// la firma. Lo que se usa de ahí (`ActorContext`, `ApplicationError`,
// `IngestClubCalendars`) vive dentro de los cuerpos. Es el mismo trato que
// `ProblemMiddleware`, y lo pide `UnusedImportAccess`.
import Application
import Domain
import Foundation
import Logging

/// `GET /v1/ingestion-runs` y `POST /v1/ingestion-runs` (§5.6, `D-85`, `D-87`).
///
/// **Los dos primeros endpoints desde F0**, y no es casualidad que sean éstos:
/// el módulo de ingesta no expone superficie HTTP propia (§5.6), así que lo
/// único que asoma de él es *lo que la ingesta dejó dicho* y *el botón de volver
/// a pasar*.
///
/// # El disparador no es una segunda puerta de escritura
///
/// Un `POST` sobre un recurso que escribe la ingesta parecería romper la
/// frontera de propiedad de §5.1 —*"el BFF corrige lo que la ingesta trae; no
/// crea ni borra filas emparejadas"*— y no la rompe: **este `POST` no crea la
/// fila**. Pide que el job pase, y la fila la escribe él con la misma política
/// de §3.7. El cuerpo de la petición no lleva ni un solo dato de la pasada.
///
/// # Lo que el contrato declara se **devuelve**; el resto se lanza
///
/// Igual que en `updateClub`, y con su misma corrección de `A-6`/H-40: aquí
/// decía que el transporte convertía en 500 lo que se lanzara antes de que
/// `ProblemMiddleware` lo viese, y **es falso** — lo propaga envuelto en un
/// `ServerError` y el middleware lo traduce. Lo que sí es cierto y es el motivo
/// de los `catch` de abajo: **solo se puede devolver un código que el *spec*
/// declare**, porque los casos del `Output` generado son esos códigos. Se
/// atrapa, entonces, lo que se quiera servir como respuesta **del contrato**
/// —los dos 404, el 501, el 502— y se deja volar lo demás.
extension APIHandler {

    public func listIngestionRuns(_ input: Operations.listIngestionRuns.Input) async throws
        -> Operations.listIngestionRuns.Output
    {
        // **Sin `do/catch`** (`A-14`·H-64): aquí se servía cualquier error del
        // resolutor como `400 TENANT_NOT_RESOLVED`, y con la auth eso convierte
        // un 401 en *"no identifica ningún club"*. Lo traduce el middleware,
        // igual que en las otras cuatro puertas.
        let actor = try actors.currentActor()

        func badRequest(_ code: Components.Schemas.ProblemCode, _ title: String, _ detail: String)
            -> Operations.listIngestionRuns.Output
        {
            .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: code, title: title, detail: detail))))
        }
        let query = input.query

        // `page` y `perPage` los comprueba el adaptador, como en `listGoals`: el generador ignora los límites
        // (`D-65`). Y recortar en silencio sería peor que un 400: el cliente creería haber pedido lo que no pidió.
        let (page, perPage) = (query.page ?? 1, query.perPage ?? 25)
        guard page >= 1, (1...100).contains(perPage) else {
            return badRequest(.BAD_REQUEST, "Página fuera de rango", "page empieza en 1, y perPage va de 1 a 100.")
        }
        let competitionID: CompetitionID?
        let seasonID: SeasonID?
        do {
            competitionID = try query.competitionId.map { CompetitionID(raw: try Self.uuid($0, field: "competitionId")) }
            seasonID = try query.seasonId.map { SeasonID(raw: try Self.uuid($0, field: "seasonId")) }
        } catch let error as InvalidUUID {
            return badRequest(.INVALID_UUID, "`\(error.field)` no es un UUID", error.value)
        }
        // **El ámbito** (`D-174`): la competición o la temporada, al menos una.
        guard competitionID != nil || seasonID != nil else {
            return badRequest(.MISSING_SCOPE, "Falta el ámbito de las pasadas", "Hace falta competitionId o seasonId.")
        }

        // La regla del ámbito —el 404 es de la competición o de la temporada, no de la lista— vive en el caso de
        // uso (A-20·H-102), y su error lo traduce el middleware (`A-14`·H-63).
        let result = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await ListIngestionRuns(repositories, messages: messages).execute(
                ListIngestionRuns.Query(
                    competitionID: competitionID, seasonID: seasonID, filter: query.outcome?.toDomain(),
                    ascending: query.order == .asc, page: page, perPage: perPage),
                actor: actor)
        }
        return .ok(.init(body: .json(.init(
            value1: .init(page: result.page, perPage: result.perPage, total: result.total),
            value2: .init(data: result.runs.map {
                $0.toResponse(messages: result.messages, federation: result.federation)
            })))))
    }

    public func triggerIngestion(_ input: Operations.triggerIngestion.Input) async throws
        -> Operations.triggerIngestion.Output
    {
        // Sin `do/catch`, por lo mismo que `listIngestionRuns` (H-64).
        let actor = try actors.currentActor()

        var seasonID: SeasonID?
        var competitionIDs: [CompetitionID]?
        if case .json(let payload) = input.body {
            do {
                seasonID = try payload.seasonId.map {
                    SeasonID(raw: try Self.uuid($0, field: "seasonId"))
                }
                competitionIDs = try payload.competitionIds.map { list in
                    try list.map { CompetitionID(raw: try Self.uuid($0, field: "competitionIds")) }
                }
            } catch let error as InvalidUUID {
                return .badRequest(Self.invalidUUID(error))
            }
        }

        // **`minItems: 1` lo comprueba aquí el adaptador**, porque el generador
        // lo ignora (`D-65`). Una lista vacía **no significa "todas"**: significa
        // que el cliente no ha decidido, y adivinar por él sería lanzar el
        // recorrido entero de un club por una casilla sin marcar.
        if let competitionIDs, competitionIDs.isEmpty {
            return .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: .EMPTY_SELECTION,
                             title: "`competitionIds` no puede venir vacío",
                             detail: "minItems: 1. Para la temporada vigente entera, omítelo."))))
        }

        // **Y `maxItems`, también aquí** (`D-171`, auditoría 003 · H-128): cada id es un `find` en la fila única de
        // conexiones de `D-100`. Deduplicada primero —la misma competición dos veces es **una**, y con una sola la
        // respuesta es 200, no 202— y con tope después.
        competitionIDs = competitionIDs.map { ids in
            var seen = Set<CompetitionID>()
            return ids.filter { seen.insert($0).inserted }
        }
        if let competitionIDs, competitionIDs.count > Self.maxCompetitions {
            return .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: .TOO_MANY_ITEMS,
                             title: "Demasiadas competiciones en `competitionIds`",
                             detail: "maxItems: \(Self.maxCompetitions); llegaron \(competitionIDs.count) distintas"))))
        }

        // **Sin antirrebote** (§5.6): quien pulsa el botón lo pulsa porque quiere
        // ahora, y una guarda silenciosa le diría que ya está sincronizado sin
        // haber ido a mirar.
        let scope = IngestionScope(
            seasonID: seasonID, competitionIDs: competitionIDs, minInterval: nil)

        let useCase = ingestion

        // **Sin `do/catch`** (`A-14`·H-63): los 404 de la competición y de la
        // temporada y el 501 del club sin adaptador los traduce el middleware.
        // Aquí se reconstruían idénticos, y quitarlos no cambiaba ni un byte de
        // la respuesta: eran un segundo sitio decidiendo el mismo código.

        // ── Una sola competición: se hace aquí y se devuelve (§2.3-c) ────
        //
        // **Lo decide la petición, no los datos.** Con `{}` sobre un club que
        // solo tiene una competición la respuesta sigue siendo 202: que un
        // cliente reciba 200 o 202 según cuántos equipos tenga el club sería
        // una forma de respuesta imposible de programar.
        if competitionIDs?.count == 1 {
            let report = try await useCase.execute(scope: scope, actor: actor)
            switch report.entries.first?.outcome {
            case .synced(let run):
                let (book, federation) = try await messageBook(actor: actor)
                return .ok(.init(body: .json(run.toResponse(messages: book, federation: federation))))
            case .failed(let reason):
                // **502**: el fallo es del tercero, no del cliente. Mismo
                // criterio que `D-84` en `ProblemMiddleware` — un 4xx
                // invitaría a reintentar con otro cuerpo, y eso aquí no
                // arregla nada. La constancia ya está en `ingestion_runs`.
                return .badGateway(.init(body: .application_problem_plus_json(
                    Self.problem(status: 502, code: .INGESTION_FAILED,
                                 title: "La pasada no terminó",
                                 detail: reason))))
            case nil:
                // Inalcanzable por construcción —el plan de una competición
                // encontrada tiene exactamente un elemento—, pero el tipo de
                // retorno exige un valor y un `fatalError` aquí tumbaría el
                // servidor por una rama que no debería existir.
                return .badGateway(.init(body: .application_problem_plus_json(
                    Self.problem(status: 502, code: .INGESTION_FAILED,
                                 title: "La pasada no llegó a ejecutarse"))))
            }
        }

        // ── Una temporada entera: se acepta y se hace después (D-67) ─────
        //
        // **Aceptar, no solo planificar** (F10-bis, `H-27`): además de decidir
        // qué entra —lo que hace que una `seasonId` inexistente dé 404 y no un
        // `202` con un fallo invisible detrás—, deja una fila `accepted` por
        // competición, que es lo único que el backoffice puede consultar
        // mientras el trabajo ocurre.
        let planned = try await useCase.accept(scope: scope, actor: actor)
        // **Solo se lanza lo que no está ya en marcha** (A-11·H-55). La fila
        // ya la deduplica `accept`; esto deduplica el trabajo, que es lo que
        // un doble clic multiplicaba. La respuesta sigue diciendo todo lo
        // aceptado: lo que ya corría, también lo está.
        let toRun = await inFlight.reserve(planned, club: actor.clubSlug)
        if !toRun.isEmpty {
            let runScope = IngestionScope(competitionIDs: toRun, minInterval: nil)
            await background.enqueue {
                await self.runAccepted(
                    useCase, scope: runScope, actor: actor, planned: toRun)
                await self.inFlight.release(toRun, club: actor.clubSlug)
            }
        }
        return .accepted(.init(body: .json(.init(
            competitionIds: planned.map { "\($0)" }))))
    }

    /// El trabajo que el `202` prometió, con la **única salida que le queda**
    /// (H-27).
    ///
    /// # Por qué esto no puede ser `_ = try? await …`
    ///
    /// Así estaba, y así el `202` aceptaba dos competiciones, no hacía ninguna y
    /// **nadie se enteraba jamás**. Las tres formas de enterarse se caen a la vez
    /// en este camino: la **respuesta** ya salió; la fila de `ingestion_runs`
    /// (`D-85`) se escribe *en la base*, que es justo lo que falla en el caso malo
    /// (H-23); y el **código de salida** de `D-86` es del comando `ingest`, no de
    /// un servidor, que no termina. Queda el log.
    ///
    /// # Qué se registra y qué no
    ///
    /// - **El recorrido abortado** y **el error que sale del caso de uso** son
    ///   `error`: de esos dos no queda constancia en ningún otro sitio.
    /// - **Las competiciones que fallaron** con la base viva son `warning`, y a
    ///   propósito más flojo: cada una **ya tiene su fila** con su motivo
    ///   (`D-85`), así que esto es una miga para el que lee el log, no la fuente.
    ///
    /// **Y lo que esto no arregla, para que nadie lo confunda con la solución:**
    /// un log lo lee el operador, no el backoffice. Que la pantalla se entere
    /// —sin *push*, que es como es— necesita que quede **fila** desde el instante
    /// en que se acepta, y eso ya lo hace `D-96`: la fila `accepted` que deja
    /// `accept` y que la pasada adopta. Lo que sigue sin decidir es cómo la lee
    /// `ingestionHealth` (`D-89`), que hoy no tiene caso para una aceptada
    /// huérfana (A-11·H-58, dueño: la rebanada 1).
    func runAccepted(
        _ useCase: IngestClubCalendars,
        scope: IngestionScope,
        actor: ActorContext,
        planned: [CompetitionID]
    ) async {
        let ids: @Sendable ([CompetitionID]) -> String = { list in
            list.map { "\($0)" }.joined(separator: ", ")
        }
        do {
            let report = try await useCase.execute(scope: scope, actor: actor)
            let attempted = Set(report.entries.map(\.competitionID))
            let untouched = planned.filter { !attempted.contains($0) }

            if report.abortedByInfrastructure {
                // El mensaje **no** afirma que quedara algo detrás: cuando la que
                // se cae es la última, no queda nada, y decirlo igual sería el
                // tipo de imprecisión que hace desconfiar de un log.
                logger.error(
                    "El recorrido aceptado con 202 se paró: la base dejó de responder",
                    metadata: [
                        "club": .string(actor.clubSlug.value),
                        "intentadas": .string("\(report.entries.count)"),
                        "sin-intentar": .string(
                            untouched.isEmpty ? "ninguna" : ids(untouched)),
                    ])
            } else if report.hasFailures {
                logger.warning(
                    "Alguna competición del recorrido aceptado con 202 falló",
                    metadata: [
                        "club": .string(actor.clubSlug.value),
                        "detalle": .string("en ingestion_runs"),
                    ])
            }
        } catch {
            logger.error(
                "El trabajo aceptado con 202 no se hizo",
                metadata: [
                    "club": .string(actor.clubSlug.value),
                    "aceptadas": .string(ids(planned)),
                    "motivo": .string(diagnosticText(for: error)),
                ])
        }
    }

    /// Veinte: una competición hace ~2 pasadas por semana (§5.6), así que la cola
    /// reciente por defecto cubre un par de meses — que es el horizonte de la
    /// pregunta *«¿desde cuándo falta este partido?»*.
    static let defaultRunLimit = 20
    static let maxRunLimit = 100
    /// `D-171`: el tope de `competitionIds`. Un club tiene unas pocas por temporada (5 medidas).
    static let maxCompetitions = 100

    struct InvalidUUID: Error { let field: String; let value: String }

    static func uuid(_ raw: String, field: String) throws -> UUID {
        guard let value = UUID(uuidString: raw) else {
            throw InvalidUUID(field: field, value: raw)
        }
        return value
    }

    /// El 400 de un identificador que no se pudo decodificar, **en un solo
    /// sitio** (`A-14`·H-63): estaba copiado cuatro veces en tres ficheros, y
    /// cada *handler* con un `{id}` en la ruta lo habría copiado otra vez.
    ///
    /// Es un 400 del *handler* y no del middleware porque no hay error de
    /// Dominio detrás: es la decodificación de un parámetro, que el generador
    /// entrega como `String` (`D-65`).
    static func invalidUUID(_ error: InvalidUUID) -> Components.Responses.BadRequest {
        .init(body: .application_problem_plus_json(
            problem(status: 400, code: .INVALID_UUID,
                    title: "`\(error.field)` no es un UUID",
                    detail: error.value)))
    }
}

extension APIHandler {
    /// La tabla común de mensajes, ya leída, y la federación del club: lo que hace falta para decir el estado y
    /// las frases de una pasada (`D-175`, `D-176`). La tabla se lee en cada petición, así que una frase
    /// corregida vale al momento.
    func messageBook(actor: ActorContext) async throws -> (IngestionMessageBook, FederationCode) {
        let book = IngestionMessageBook(try await messages.all())
        let club = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await GetClub(repositories).execute(actor: actor)
        }
        return (book, club.federation)
    }
}

extension Domain.IngestionRun {
    /// Mapeo `Entidad → DTO` (§2.2).
    ///
    /// Los ocho contadores viajan **anidados** aunque en la tabla sean ocho
    /// columnas planas: la forma del DTO no es la de la fila (§5.2), y ocho
    /// claves sueltas en la raíz de la respuesta esconderían los cuatro campos
    /// que de verdad se leen.
    ///
    /// **El estado y las frases se leen aquí, no se guardan** (`D-175`, `D-176`): salen de la tabla común de
    /// mensajes, por eso la piden. Corregir una frase vale también para las pasadas antiguas.
    func toResponse(messages book: IngestionMessageBook, federation: FederationCode) -> Components.Schemas.IngestionRunResponse {
        let reason = book.reason(of: self, federation: federation)
        return .init(
            id: "\(id)",
            competitionId: "\(competitionID)",
            kind: kind.toContract(),
            roundId: roundID.map { "\($0)" },
            startedAt: startedAt,
            finishedAt: finishedAt,
            outcome: outcome.toContract(),
            error: error,
            status: book.status(of: self, federation: federation).toContract(),
            message: reason?.message,
            advice: reason?.advice,
            counters: .init(
                opponentClubsCreated: opponentClubsCreated,
                opponentClubsUpdated: opponentClubsUpdated,
                teamsCreated: teamsCreated,
                teamsUpdated: teamsUpdated,
                roundsCreated: roundsCreated,
                roundsUpdated: roundsUpdated,
                matchesCreated: matchesCreated,
                matchesUpdated: matchesUpdated,
                standingRowsCreated: standingRowsCreated,
                standingRowsUpdated: standingRowsUpdated,
                leagueScorersCreated: leagueScorersCreated,
                leagueScorersUpdated: leagueScorersUpdated,
                leagueScorersRetired: leagueScorersRetired,
                matchReportsLoaded: matchReportsLoaded,
                matchReportsNotClosed: matchReportsNotClosed,
                matchReportsFailed: matchReportsFailed,
                matchReportPlayersAdded: matchReportPlayersAdded),
            skipped: skipped.map { skip in
                let text = book.forSkip(skip.reason, federation: federation)
                return .init(
                    reason: skip.reason.toContract(), message: text.message,
                    block: (text.block ?? .needsAttention).toContract(), detail: skip.detail)
            })
    }
}

extension Domain.IngestionKind {
    /// `switch` exhaustivo, como sus hermanos y por lo mismo (`D-61`): es lo que
    /// hace que añadir `scorers` en F8 **no compile** hasta que el caso exista
    /// también en el *spec*, que es la fuente de verdad del contrato (`D-25`).
    func toContract() -> Components.Schemas.IngestionKind {
        switch self {
        case .calendar: .calendar
        case .standings: .standings
        case .scorers: .scorers
        case .matchReports: .match_reports
        }
    }
}

extension Domain.IngestionOutcome {
    func toContract() -> Components.Schemas.IngestionOutcome {
        switch self {
        // `C-A.4` añadió este caso al Dominio y el compilador paró aquí, que es
        // lo que `D-61` compra. **Obliga a escribir la línea, no a escribirla
        // bien**: mapearlo a `.succeeded` compilaría igual y el backoffice daría
        // por terminada una pasada que no ha empezado. Lo que lo afirma es
        // `C-E.9`, que exige que los tres valores del contrato sean distintos.
        case .accepted: .accepted
        case .succeeded: .succeeded
        case .failed: .failed
        }
    }
}

extension Domain.IngestionSkip.Reason {
    /// `switch` exhaustivo, igual que `FederationCode.toContract()` y por lo
    /// mismo (`D-61`): son dos enumerados distintos que pueden divergir.
    ///
    /// **Y aquí la traducción no es cosmética.** Los valores del Dominio se
    /// serializan tal cual dentro del `jsonb` de `skipped` desde F5, así que ya
    /// hay datos escritos con ellos; el contrato, en cambio, usa `snake_case`
    /// como el resto de sus enumerados (§5.2). Cambiar cualquiera de los dos
    /// lados para que coincidan rompería una cosa u otra: esto es lo que permite
    /// que las dos convenciones convivan sin que nadie tenga que acordarse.
    func toContract() -> Components.Schemas.IngestionSkipReason {
        switch self {
        case .ambiguousOpponentClub: .ambiguous_opponent_club
        case .ambiguousTeam: .ambiguous_team
        case .ambiguousMatch: .ambiguous_match
        case .unresolvedTeam: .unresolved_team
        case .missingMatchDate: .missing_match_date
        case .unsluggableClubName: .unsluggable_club_name
        case .duplicateClubName: .duplicate_club_name
        case .unknownStandingTeam: .unknown_standing_team
        case .unidentifiedScorer: .unidentified_scorer
        case .unidentifiedTeam: .unidentified_team
        case .unknownMatchReportCode: .unknown_match_report_code
        case .unreadableReportPlayerName: .unreadable_report_player_name
        case .unreadableMatchReport: .unreadable_match_report
        }
    }
}

extension Domain.IngestionRunStatus {
    /// `switch` exhaustivo (`D-61`): un estado nuevo no compila hasta existir también en el contrato.
    func toContract() -> Components.Schemas.IngestionRunStatus {
        switch self {
        case .failed: .failed
        case .warning: .warning
        case .succeeded: .succeeded
        case .accepted: .accepted
        }
    }
}

extension Domain.IngestionSkipBlock {
    func toContract() -> Components.Schemas.IngestionSkipBlock {
        switch self {
        case .needsAttention: .needs_attention
        case .fixesItself: .fixes_itself
        }
    }
}

extension Components.Schemas.IngestionRunFilter {
    func toDomain() -> Domain.IngestionRunFilter {
        switch self {
        case .review: .review
        case .failed: .failed
        case .warning: .warning
        case .succeeded: .succeeded
        case .accepted: .accepted
        }
    }
}
