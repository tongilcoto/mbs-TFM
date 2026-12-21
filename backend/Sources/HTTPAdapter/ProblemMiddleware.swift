import Application
import Domain
import Foundation
// `HTTPTypes` no llega de gratis desde `OpenAPIRuntime`: `MemberImportVisibility`
// (SE-0444) exige declarar el módulo que define `.code` de `HTTPResponse.Status`,
// aunque el tipo que lo lleva venga de otro. Quinta fase seguida en que esta
// bandera cobra pieza.
import HTTPTypes
import OpenAPIRuntime
import Tenancy
public import Vapor

/// Traduce **todo** error a RFC 7807 *Problem Details* (§5.4).
///
/// Sin esto, Vapor sirve su propio `{"error":true,"reason":"…"}`, que no es lo
/// que el *spec* declara: **todas** las respuestas de error del contrato son
/// `application/problem+json`. Un cliente generado del *spec* no sabría leer la
/// otra forma.
///
/// Es también el sitio donde el error de dominio se convierte en código HTTP —
/// **la traducción vive aquí, no en el Dominio** (§2.2): `DomainError` y
/// `ApplicationError` no conocen HTTP, y ése es justo el punto.
public struct ProblemMiddleware: AsyncMiddleware {
    /// Prefijo de los `type` de problema. Debe ser una URI (§5.4).
    private let typeBaseURI: String
    /// Con `false` (producción), `detail` se omite en los 5xx: un mensaje de
    /// PostgreSQL o una traza filtran estructura interna al cliente.
    private let exposesInternalDetail: Bool

    /// Fechas de los problemas en ISO y en UTC (`D-91`). El Dominio entrega
    /// `Date` sin formatear porque no conoce zona ni idioma (§5.4); el formato
    /// es cosa de la frontera, y aquí es el mismo que usa el contrato.
    private static let isoDay: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "UTC")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    public init(typeBaseURI: String = "https://api.example.com/problems",
                exposesInternalDetail: Bool) {
        self.typeBaseURI = typeBaseURI
        self.exposesInternalDetail = exposesInternalDetail
    }

    public func respond(to request: Request, chainingTo next: any AsyncResponder) async throws -> Response {
        do {
            return try await next.respond(to: request)
        } catch {
            let problem = translate(error)
            // **El log va con `diagnosticText` y no solo con `report`** (`A-6`/H-43).
            // `report(error:)` imprime la descripción del error, y la de un
            // `PSQLError` está **enmascarada** a propósito por PostgresNIO — así
            // que en producción, donde el `detail` de un 5xx se calla, no quedaba
            // ni una salida con el motivo verdadero. Se conserva `report` porque
            // añade la ubicación en el fuente, y se le pone al lado lo que de
            // verdad se necesita para depurar.
            request.logger.report(error: error)
            if problem.status.code >= 500 {
                request.logger.error("\(diagnosticText(for: Self.rootCause(of: error)))")
            }
            return try problem.response(on: request, exposesDetail: exposesInternalDetail)
        }
    }

    /// El error que de verdad interesa para depurar: si el transporte generado lo
    /// envolvió en un `ServerError`, **el de dentro**.
    ///
    /// Sin desenvolver, `String(reflecting:)` refleja el envoltorio — y el
    /// envoltorio describe a su contenido con `String(describing:)`, que es
    /// exactamente el enmascaramiento del que se venía huyendo. La primera
    /// versión de este arreglo caía en eso, y lo delató el propio log de los
    /// tests: dos líneas seguidas con el mismo *"Generic description…"*.
    private static func rootCause(of error: any Error) -> any Error {
        (error as? ServerError)?.underlyingError ?? error
    }

    /// El mapa error → HTTP. **Un `switch`, no una cadena de `if`**: cuando
    /// aparezca un caso nuevo de `DomainError`, el compilador lo señalará aquí.
    private func translate(_ error: any Error) -> Problem {
        switch error {
        // ── Dominio: una invariante rota es 422, no 400 ──────────────────────
        case let domain as DomainError:
            switch domain {
            case .invalidValue(let field, let reason):
                // **422 y no 400** (§5.4): el JSON estaba bien formado y el tipo
                // era el correcto; lo que falla es la *regla*. El 400 se reserva
                // para lo que ni siquiera se pudo decodificar.
                return Problem(status: .unprocessableEntity, code: "INVALID_VALUE",
                               title: "Valor no válido", detail: "\(field): \(reason)",
                               base: typeBaseURI, slug: "invalid-value")

            case .teamNotOwn(let team):
                // **422 y no 404** (§5.1): el equipo llega en el cuerpo del alta, no
                // en la ruta, y `/players` sí existe.
                return Problem(status: .unprocessableEntity, code: "TEAM_NOT_OWN",
                               title: "El equipo no es del club",
                               detail: "el equipo \(team) es rival: no tiene plantilla",
                               base: typeBaseURI, slug: "team-not-own")

            case .seasonArchived(let label):
                // **422** (§5.1): la temporada archivada es de solo lectura entera
                // (R6.3). No es un 409: no hay otra escritura con la que choque.
                return Problem(status: .unprocessableEntity, code: "SEASON_ARCHIVED",
                               title: "La temporada está archivada",
                               detail: "la temporada \(label) está archivada: solo se puede leer",
                               base: typeBaseURI, slug: "season-archived")

            case .seasonEnded(let label):
                // **422**, como la archivada (decisión 3 de R6.17): una temporada
                // terminada se ve, pero no se cambia (decisión 4 de R6.14).
                return Problem(status: .unprocessableEntity, code: "SEASON_ENDED",
                               title: "La temporada ya terminó",
                               detail: "la temporada \(label) ya terminó: solo se puede leer",
                               base: typeBaseURI, slug: "season-ended")

            case .teamNotRegistered(let team, let season):
                // **422 y no 404** (decisión 2 de R6.17): en el alta, el equipo y la
                // temporada existen y llegan en el cuerpo; lo que falla es la regla.
                // El mismo código que el 404 de leer una inscripción que no existe.
                return Problem(status: .unprocessableEntity, code: "TEAM_NOT_REGISTERED",
                               title: "El equipo no está inscrito en esa temporada",
                               detail: "equipo \(team), temporada \(season): sin inscripción no hay plantilla",
                               base: typeBaseURI, slug: "team-not-registered")

            case .seasonNotCurrent(let label):
                // **422**, como la archivada (R6.14): la ficha de equipo de la
                // federación es la de hoy, y en otra temporada metería a los de hoy.
                return Problem(status: .unprocessableEntity, code: "SEASON_NOT_CURRENT",
                               title: "No es la temporada en curso",
                               detail: "la plantilla solo se sincroniza en la temporada en curso, no en \(label)",
                               base: typeBaseURI, slug: "season-not-current")

            // ── El acta del partido (R7.5): todos **422**, reglas que el cuerpo no
            // cumple en este momento; el partido, el equipo y el jugador llegan en
            // el cuerpo, no en la ruta (`D-37`).

            case .teamNotInMatch(let team):
                return Problem(status: .unprocessableEntity, code: "TEAM_NOT_IN_MATCH",
                               title: "El equipo no juega este partido",
                               detail: "el equipo \(team) no es del club o no juega este partido",
                               base: typeBaseURI, slug: "team-not-in-match")

            case .playerNotInSeason(let player):
                return Problem(status: .unprocessableEntity, code: "PLAYER_NOT_IN_SEASON",
                               title: "El jugador no es de esta temporada",
                               detail: "el jugador \(player) no está en el club en la temporada del partido",
                               base: typeBaseURI, slug: "player-not-in-season")

            case .matchNotStarted:
                return Problem(status: .unprocessableEntity, code: "MATCH_NOT_STARTED",
                               title: "Aún no se puede apuntar el partido",
                               detail: "hasta dos horas antes de la hora de comienzo solo se apunta la convocatoria, sin «Jugado»",
                               base: typeBaseURI, slug: "match-not-started")

            case .matchReportLoaded:
                return Problem(status: .unprocessableEntity, code: "MATCH_REPORT_LOADED",
                               title: "El acta ya está cargada",
                               detail: "con el acta de la federación cargada no se añaden goles ni tarjetas",
                               base: typeBaseURI, slug: "match-report-loaded")

            case .lockedByMatchReport(let field):
                return Problem(status: .unprocessableEntity, code: "LOCKED_BY_MATCH_REPORT",
                               title: "Lo trajo el acta",
                               detail: "\(field): lo trajo el acta de la federación y no se cambia ni se borra",
                               base: typeBaseURI, slug: "locked-by-match-report")

            case .statusChangeNotAllowed(let from, let to):
                return Problem(status: .unprocessableEntity, code: "STATUS_CHANGE_NOT_ALLOWED",
                               title: "Ese cambio de estado no vale",
                               detail: "de \(from) a \(to) no se cambia: se borra y se vuelve a apuntar",
                               base: typeBaseURI, slug: "status-change-not-allowed")

            case .looseYellowExists:
                return Problem(status: .unprocessableEntity, code: "LOOSE_YELLOW_EXISTS",
                               title: "Hay una amarilla suelta",
                               detail: "el jugador ya tiene una amarilla en el partido: bórrala antes de apuntar la segunda",
                               base: typeBaseURI, slug: "loose-yellow-exists")

            case .notEditableAfterSync(let field):
                // **409 y no 422** (§5.4, D-22): el valor puede ser
                // perfectamente válido — lo que no lo es, es el *momento*. La
                // competición ya se sincronizó, así que cambiar la coordenada
                // sería repuntar a otro calendario con datos ya colgando, y
                // cambiar `gender` o `ageCategory` desalinearía los equipos que
                // la ingesta creó desde ella (D-58, D-151).
                return Problem(status: .conflict, code: "NOT_EDITABLE_AFTER_SYNC",
                               title: "El campo ya no es editable",
                               detail: "\(field): la competición ya se ha sincronizado",
                               base: typeBaseURI, slug: "not-editable-after-sync")

            case .federationSourceMismatch(let expected, let found):
                // **502 y no 409** (§5.4, `D-84`). Nada de lo que el cliente
                // mandó está mal: lo que ha cambiado es lo que el tercero
                // devuelve en esa coordenada. Es el mismo criterio con el que
                // §5.1 trata la latencia de la federación en `/preview` — la
                // familia 5xx dice "el fallo no es tuyo", y un 409 invitaría a
                // reintentar con otro cuerpo, que aquí no arregla nada.
                return Problem(status: .badGateway, code: "FEDERATION_SOURCE_MISMATCH",
                               title: "La coordenada apunta a otra competición",
                               detail: "se esperaba '\(expected)' y la fuente devolvió '\(found)'",
                               base: typeBaseURI, slug: "federation-source-mismatch")

            case .federationSeasonMismatch(let seasonLabel, let median):
                // **502, igual que su hermano de arriba y por la misma razón**
                // (`D-91`): la coordenada es válida, la fuente contesta, y lo que
                // devuelve es el calendario de **otra temporada**. El cliente no
                // ha mandado nada mal; lo que está mal es la coordenada guardada,
                // y eso no lo arregla reintentar con otro cuerpo.
                //
                // **La fecha se formatea aquí y no en el Dominio** (§5.4): en ISO
                // y en UTC, que es como viaja todo en el contrato, y no en el
                // idioma ni la zona de quien lea el problema.
                return Problem(status: .badGateway, code: "FEDERATION_SEASON_MISMATCH",
                               title: "El calendario es de otra temporada",
                               detail: "la temporada es '\(seasonLabel)' y el calendario "
                                   + "tiene su mitad en \(Self.isoDay.string(from: median))",
                               base: typeBaseURI, slug: "federation-season-mismatch")

            case .alreadyLinkedToFederation(let existing, let incoming):
                // **409, y el código lo decide este renglón** (`D-67`, F10). El
                // caso lo escribió `C-A.2` en el Dominio y el compilador paró
                // aquí, que es para lo que el `switch` es exhaustivo: un error
                // nuevo no pasa sin que alguien diga qué se responde.
                //
                // **409 y no 422**, como su hermano de arriba: el
                // `codigo_equipo` que llega es perfectamente válido — lo que no
                // lo es, es el estado del equipo. Y a diferencia del 409 de
                // `D-21`, éste **tiene salida**: se engancha otro equipo, o se
                // corrige la URL antes de confirmar.
                //
                // Lo afirma por código `C-E.8`, y `C-E.5` lo sirve además por la
                // puerta del `Output` generado, que es la que el contrato declara.
                return Problem(status: .conflict, code: "ALREADY_LINKED_TO_FEDERATION",
                               title: "El equipo ya está enganchado",
                               detail: "ya tiene el código '\(existing)' y se ha pedido "
                                   + "engancharlo a '\(incoming)'",
                               base: typeBaseURI, slug: "already-linked-to-federation")

            case .federationTeamIDTaken(let code, let owner):
                // **409, y es la tercera causa del mismo 409 que el *spec*
                // declara** (`C-E.10`): *"ese `federationTeamId` ya pertenece a
                // otro equipo"*. Sus dos hermanas ya estaban; ésta llegaba a
                // Postgres y volvía como un `23505` dentro de un **500** con el
                // SQL en crudo — encontrado ejecutando contra la base de trabajo,
                // que es lo que §3 del plan manda y lo que ningún test de la
                // batería veía, porque en los montajes el código estaba libre.
                //
                // Mismo criterio que sus dos hermanas: lo que llega es válido, lo
                // que no encaja es **el estado**, y **tiene salida** — se elige
                // otro código, o se reclama el equipo que ya lo tiene con
                // `/ownership` (`D-20`).
                //
                // **El `detail` lleva el `id` del dueño** y no solo el código:
                // sin él, la salida —ir a mirar ese equipo— exige una búsqueda
                // que la pantalla no puede hacer con lo que se le ha dicho.
                return Problem(status: .conflict, code: "FEDERATION_TEAM_ID_TAKEN",
                               title: "Ese código de equipo ya es de otro equipo",
                               detail: "el código '\(code)' lo tiene el equipo \(owner)",
                               base: typeBaseURI, slug: "federation-team-id-taken")

            case .ownTeamNotInCalendar(let code, let group):
                // **409, la cuarta causa del mismo 409** (A-12·H-74), y con el
                // argumento de sus hermanas: el código llega bien formado; lo que
                // no encaja es lo que la fuente publica en ese grupo, y **tiene
                // salida** — se elige uno de los de `teams[]`. No es 422 porque
                // la ruta no lo declara (`C-0.5`), ni 400, que es para lo que ni
                // siquiera se pudo decodificar.
                return Problem(status: .conflict, code: "OWN_TEAM_NOT_IN_CALENDAR",
                               title: "Ese código no es de ningún equipo del calendario",
                               detail: "el código '\(code)' no aparece en el calendario del "
                                   + "grupo \(group): elige uno de los equipos del preview",
                               base: typeBaseURI, slug: "own-team-not-in-calendar")

            case .competitionIdentityMismatch(let team, let competition):
                // **409, y el mismo argumento que su hermano de arriba**
                // (`D-67`, F10): los datos que llegan son perfectamente válidos
                // —una URL que se lee, un `codigo_equipo` que existe—; lo que no
                // encaja es **el estado**, que es lo que separa un 409 de un 422.
                //
                // Y como `alreadyLinkedToFederation`, **tiene salida**: se
                // engancha otro equipo, o se corrige antes de confirmar. El
                // `/preview` lo dice por adelantado con `identityMatches`
                // (`C-C.4`), así que llegar aquí es haber confirmado a pesar del
                // aviso.
                //
                // **El `detail` lleva las dos ternas enteras** porque quien lo
                // lee es un administrador mirando dos rótulos: con los dos lados
                // delante no hace falta un campo que diga cuál de los tres falla.
                //
                // Lo afirma por código `C-E.8`, y `C-E.5` lo sirve además por la
                // puerta del `Output` generado.
                return Problem(status: .conflict, code: "COMPETITION_IDENTITY_MISMATCH",
                               title: "El equipo y la competición no cuadran",
                               detail: "el equipo es \(team) y la competición es "
                                   + "\(competition)",
                               base: typeBaseURI, slug: "competition-identity-mismatch")

            case .unreadableFederationURL(let url, let reason):
                // **400, y el criterio lo escribe `invalidValue` cien líneas más
                // arriba**: el 422 es para el cuerpo que se decodificó y dice
                // algo que la regla no admite; el 400, *"para lo que ni siquiera
                // se pudo decodificar"*. Una URL de calendario no es un campo del
                // modelo — es **el sobre del que salen los cuatro parámetros de
                // la coordenada** (`D-22`), así que cuando no se puede leer no
                // hay ningún valor que juzgar: no se decodificó nada.
                //
                // Y es además lo único que el contrato deja decir: las dos
                // puertas del enganche declaran `400`, y **no** declaran 422
                // (`C-0.5`), así que un cliente generado del *spec* no sabría
                // leer el otro.
                //
                // **El motivo se sirve entero y la URL también**: es un 4xx, así
                // que `detail` no se calla (solo los 5xx lo esconden), y quien
                // lo va a leer es el administrador que acaba de pegarla.
                return Problem(status: .badRequest, code: "UNREADABLE_FEDERATION_URL",
                               title: "La URL del calendario no se puede leer",
                               detail: "\(reason): \(url)",
                               base: typeBaseURI, slug: "unreadable-federation-url")
            }

        // ── Aplicación ───────────────────────────────────────────────────────
        case let app as ApplicationError:
            switch app {
            case .tenantNotProvisioned(let slug):
                // 500, no 404: el club existe (el plano de control lo resolvió),
                // pero su *schema* está a medio aprovisionar. Es un fallo nuestro.
                return Problem(status: .internalServerError, code: "TENANT_NOT_PROVISIONED",
                               title: "Club sin aprovisionar",
                               detail: "El schema del club '\(slug)' no tiene datos.",
                               base: typeBaseURI, slug: "tenant-not-provisioned")

            // Los dos siguientes los levanta la pasada de ingesta, y **sí cruzan
            // la frontera**: `triggerIngestion` con una competición ejecuta la
            // pasada dentro de la petición (§2.3-c), y `listIngestionRuns` lanza
            // `competitionNotFound` por su cuenta. (Decía aquí que la pasada no
            // pasaba por HTTP y que el `/preview` la ejecutaba en línea; lo
            // primero dejó de ser verdad en F6 y lo segundo no lo fue nunca —
            // `A-14`·H-70.)
            case .competitionNotFound(let id):
                // 404 literal: para esta petición la competición no está.
                return Problem(status: .notFound, code: "COMPETITION_NOT_FOUND",
                               title: "Competición desconocida", detail: id,
                               base: typeBaseURI, slug: "competition-not-found")
            case .seasonNotFound(let id):
                // **500 y no 404**, al revés que la de arriba: la FK
                // `competitions.season_id` es `NOT NULL` y con integridad
                // referencial, así que una competición sin temporada no es un
                // dato que falte — es el *schema* roto. Mismo criterio que
                // `tenantNotProvisioned`.
                return Problem(status: .internalServerError, code: "SEASON_NOT_FOUND",
                               title: "Temporada inexistente", detail: id,
                               base: typeBaseURI, slug: "season-not-found")

            case .unknownSeason(let id):
                // 404, al revés que `seasonNotFound`: aquí el id lo puso quien
                // llama, así que es un dato suyo que no existe — no un *schema*
                // roto.
                return Problem(status: .notFound, code: "SEASON_NOT_FOUND",
                               title: "Temporada desconocida", detail: id,
                               base: typeBaseURI, slug: "season-not-found")

            case .teamNotFound(let id):
                // **404, y el código lo decide este renglón** (`D-67`, F10). El
                // caso lo estrena el Bloque C —el enganche es el primer caso de
                // uso que llega a un equipo **por su id**— y el compilador paró
                // aquí, que es para lo que el `switch` es exhaustivo.
                //
                // Mismo criterio que `unknownSeason` y opuesto al de
                // `seasonNotFound`: el id lo puso quien llama, así que es un dato
                // **suyo** que no existe, no un *schema* roto. Y las dos puertas
                // del enganche declaran `404` (`C-0.5`), que es la otra mitad del
                // criterio: solo se puede devolver lo que el contrato admite.
                //
                // Lo afirma por código `C-E.6`.
                return Problem(status: .notFound, code: "TEAM_NOT_FOUND",
                               title: "Equipo desconocido", detail: id,
                               base: typeBaseURI, slug: "team-not-found")

            case .teamNotRegistered(let team, let season):
                // 404 con su código (R4.5): los dos existen, y la diferencia con
                // `TEAM_NOT_FOUND` es la que la ficha del backoffice enseña.
                return Problem(status: .notFound, code: "TEAM_NOT_REGISTERED",
                               title: "El equipo no está inscrito en esa temporada",
                               detail: "equipo \(team), temporada \(season)",
                               base: typeBaseURI, slug: "team-not-registered")

            case .roundNotFound(let id):
                // 404 con su código (R4.6), como `teamNotFound`.
                return Problem(status: .notFound, code: "ROUND_NOT_FOUND",
                               title: "Jornada desconocida", detail: id,
                               base: typeBaseURI, slug: "round-not-found")

            case .playerNotFound(let id):
                // 404 con su código (R6.6): el id lo puso quien llama.
                return Problem(status: .notFound, code: "PLAYER_NOT_FOUND",
                               title: "Jugador desconocido", detail: id,
                               base: typeBaseURI, slug: "player-not-found")

            case .playerProfileMissing(let player):
                // 500, como `seasonNotFound`: la FK no lo deja pasar, así que es la
                // base rota y no un dato que falte.
                return Problem(status: .internalServerError, code: "PLAYER_PROFILE_MISSING",
                               title: "Jugador sin perfil", detail: player,
                               base: typeBaseURI, slug: "player-profile-missing")

            case .referenceNotFound(let field, let id):
                // **422 y no 404** (§5.1): lo que no existe llega en el cuerpo. El
                // `detail` lleva la forma `<campo>: <motivo>` de `INVALID_VALUE`,
                // para que el cliente sepa cuál.
                return Problem(status: .unprocessableEntity, code: "REFERENCE_NOT_FOUND",
                               title: "No existe en el club",
                               detail: "\(field): no existe en el club (\(id))",
                               base: typeBaseURI, slug: "reference-not-found")

            case .shirtNumberTaken(let number):
                // 409 **solo con su código** (R6.4): quién lo tiene lo sabe la web.
                return Problem(status: .conflict, code: "SHIRT_NUMBER_TAKEN",
                               title: "Dorsal ocupado",
                               detail: "el dorsal \(number) ya lo tiene otro jugador del equipo",
                               base: typeBaseURI, slug: "shirt-number-taken")

            case .playerAlreadyInRoster(let profile, let season):
                // 409, solo con su código (R6.4, `D-121`): el buscador ya dijo dónde está.
                return Problem(status: .conflict, code: "PLAYER_ALREADY_IN_ROSTER",
                               title: "Ya está en una plantilla",
                               detail: "el perfil \(profile) ya tiene fila en la temporada \(season)",
                               base: typeBaseURI, slug: "player-already-in-roster")

            case .matchNotFound(let id):
                // 404 con su código (R7.6): también el partido entre dos rivales, que
                // no tiene acta (`D-130`).
                return Problem(status: .notFound, code: "MATCH_NOT_FOUND",
                               title: "Partido desconocido", detail: id,
                               base: typeBaseURI, slug: "match-not-found")

            case .appearanceNotFound(let id):
                return Problem(status: .notFound, code: "APPEARANCE_NOT_FOUND",
                               title: "Convocatoria desconocida", detail: id,
                               base: typeBaseURI, slug: "appearance-not-found")

            case .goalNotFound(let id):
                return Problem(status: .notFound, code: "GOAL_NOT_FOUND",
                               title: "Gol desconocido", detail: id,
                               base: typeBaseURI, slug: "goal-not-found")

            case .cardNotFound(let id):
                return Problem(status: .notFound, code: "CARD_NOT_FOUND",
                               title: "Tarjeta desconocida", detail: id,
                               base: typeBaseURI, slug: "card-not-found")

            case .substitutionNotFound(let id):
                return Problem(status: .notFound, code: "SUBSTITUTION_NOT_FOUND",
                               title: "Cambio desconocido", detail: id,
                               base: typeBaseURI, slug: "substitution-not-found")

            case .absenceNotFound(let id):
                return Problem(status: .notFound, code: "ABSENCE_NOT_FOUND",
                               title: "Ausencia desconocida", detail: id,
                               base: typeBaseURI, slug: "absence-not-found")

            case .absenceAlreadyOpen(let player, let type):
                // 409, solo con su código (`D-39`): de tipos distintos sí conviven.
                return Problem(status: .conflict, code: "ABSENCE_ALREADY_OPEN",
                               title: "Ya tiene una ausencia abierta de ese tipo",
                               detail: "el jugador \(player) ya tiene una ausencia \(type) sin vuelta",
                               base: typeBaseURI, slug: "absence-already-open")

            case .idAlreadyUsed(let id):
                // 409 (`D-173`): el móvil reutilizó un id. Con 200 se perdía el evento nuevo sin aviso (H-137).
                return Problem(status: .conflict, code: "ID_ALREADY_USED",
                               title: "Ese id ya es de otro apunte",
                               detail: "\(id) es de otro partido, equipo o jugador: no es un reenvío",
                               base: typeBaseURI, slug: "id-already-used")

            case .cardAlreadyRecorded(let player, let type):
                // 409, solo con su código (§3.5): amarilla y roja sí conviven.
                return Problem(status: .conflict, code: "CARD_ALREADY_RECORDED",
                               title: "Ya tiene esa tarjeta",
                               detail: "el jugador \(player) ya tiene una tarjeta \(type) en el partido",
                               base: typeBaseURI, slug: "card-already-recorded")

            case .playerAlreadyConvoked(let player, let match):
                // 409, solo con su código (§3.5): corregir es el `PATCH`.
                return Problem(status: .conflict, code: "PLAYER_ALREADY_CONVOKED",
                               title: "Ya está en la convocatoria",
                               detail: "el jugador \(player) ya tiene convocatoria en el partido \(match)",
                               base: typeBaseURI, slug: "player-already-convoked")

            case .seasonLabelUnavailable(let federationSeasonID):
                // **400, y el criterio es el de `unreadableFederationURL`**: el
                // 422 es para el cuerpo que se decodificó y dice algo que la
                // regla no admite; el 400, *"para lo que ni siquiera se pudo
                // decodificar"*. Aquí no hay ningún valor que juzgar — **falta**
                // el que hacía falta, y el `spec` no lo puede exigir porque solo
                // es obligatorio cuando la temporada no existe, que es una
                // condición que un esquema no sabe expresar.
                //
                // Y es lo único que el contrato deja decir: las dos puertas del
                // enganche declaran `400` y **no** declaran 422 (`C-0.5`).
                //
                // **El `detail` dice qué hacer**, no solo qué pasó: quien lo lee
                // es el administrador que acaba de pegar la URL, y la salida
                // —dar de alta la temporada antes— no es deducible del título.
                return Problem(status: .badRequest, code: "SEASON_LABEL_UNAVAILABLE",
                               title: "La federación no dice qué temporada es",
                               detail: "No hay etiqueta para la temporada "
                                   + "'\(federationSeasonID)' y no se inventa (D-91). "
                                   + "Da de alta la temporada con su etiqueta y repite.",
                               base: typeBaseURI, slug: "season-label-unavailable")

            case .seasonWithoutFederationCode(let label):
                // **Hoy no lo alcanza ninguna ruta**: lo lanzan las pasadas, y el
                // recorrido recoge sus fallos —por `/ingestion-runs` llega como
                // `INGESTION_FAILED` (502), con este caso dentro del motivo—. Está
                // porque el `switch` es exhaustivo, y con el criterio de
                // `seasonNotFound`: **500**, porque no es un dato que alguien haya
                // mandado mal, es una competición que no debería existir así —
                // solo nace en un enganche, que le pone el código a su temporada
                // (`D-106`)—. Sin código propio en la lista: es un fallo nuestro.
                return Problem(status: .internalServerError, code: "INTERNAL",
                               title: "Temporada sin código de la federación",
                               detail: "La temporada \(label) no tiene código de la federación, y "
                                   + "sin él no se puede sincronizar (D-106). Engancha un equipo "
                                   + "de esa temporada para ponérselo.",
                               base: typeBaseURI, slug: "season-without-federation-code")

            case .seasonAlreadyExists(let field, let value):
                // **409**, el criterio de `FEDERATION_TEAM_ID_TAKEN`: lo que llega
                // es válido, lo que no encaja es **el estado** —esa etiqueta o ese
                // código ya son de otra temporada—, y tiene salida: elegirla en el
                // selector, o recuperarla si está archivada. **El `detail` es
                // `campo: motivo`**, como el de `INVALID_VALUE`, para que la web
                // sepa de qué campo es (LLD-B §4.5 *a*).
                return Problem(status: .conflict, code: "SEASON_ALREADY_EXISTS",
                               title: "Esa temporada ya existe",
                               detail: "\(field): ya hay una temporada con '\(value)'",
                               base: typeBaseURI, slug: "season-already-exists")

            case .seasonAlreadyLinked(let label, let existing, let incoming):
                // **409**, el criterio de `ALREADY_LINKED_TO_FEDERATION`, que es su
                // paralelo en el equipo: la URL es válida, lo que no encaja es el
                // estado —esa temporada ya está enganchada con otro código— y tiene
                // salida: revisar que la URL sea de la temporada correcta. **El
                // `detail` lleva los dos códigos**, que es lo que hace falta para
                // saber cuál de los dos está mal (`D-106`).
                return Problem(status: .conflict, code: "SEASON_ALREADY_LINKED",
                               title: "La temporada ya está enganchada con otro código",
                               detail: "la temporada \(label) ya tiene el código '\(existing)' y "
                                   + "la URL trae '\(incoming)'",
                               base: typeBaseURI, slug: "season-already-linked")

            case .teamAlreadyRegistered(let team, let season):
                // **409**: lo que llega es válido, lo que no encaja es el estado —el
                // equipo ya está en esa temporada (`D-107`)—. Que exista en otra
                // temporada no llega aquí: se inscribe.
                return Problem(status: .conflict, code: "TEAM_ALREADY_REGISTERED",
                               title: "El equipo ya está dado de alta en esta temporada",
                               detail: "el equipo \(team) ya está inscrito en la temporada \(season)",
                               base: typeBaseURI, slug: "team-already-registered")

            case .federationAdapterMissing(let federation):
                // **501 y no 500**: no se ha roto nada. La federación del club
                // está en el catálogo (`D-17`) y su adaptador todavía no se ha
                // escrito —la FCF es F9—, así que la funcionalidad no existe aún
                // en este servidor. Un 500 invitaría a reintentar y a abrir una
                // incidencia; un 501 dice la verdad: vuelve cuando esté.
                return Problem(status: .notImplemented, code: "FEDERATION_ADAPTER_MISSING",
                               title: "Federación todavía sin adaptador",
                               detail: "No hay adaptador de ingesta para '\(federation)'.",
                               base: typeBaseURI, slug: "federation-adapter-missing")

            case .federationRosterUnavailable(let federation):
                // **422** (R6.14): no falta nada en este servidor; es que esa
                // federación no publica plantillas (`providesTeamRoster`). La web
                // no enseña el botón.
                return Problem(status: .unprocessableEntity, code: "FEDERATION_ROSTER_UNAVAILABLE",
                               title: "La federación no publica las plantillas",
                               detail: "la federación '\(federation)' no publica las plantillas: se hacen a mano",
                               base: typeBaseURI, slug: "federation-roster-unavailable")

            case .teamNotLinked(let team, let season):
                // **422** (R6.14, `D-101`): el código va en la inscripción, y sin él
                // no hay ficha que pedir. La web no enseña el botón.
                return Problem(status: .unprocessableEntity, code: "TEAM_NOT_LINKED",
                               title: "El equipo no está enganchado a la federación",
                               detail: "el equipo \(team) no tiene código de la federación en la temporada \(season)",
                               base: typeBaseURI, slug: "team-not-linked")

            case .databaseUnavailable:
                // **503 y no 500** (H-23): 500 dice *"me he roto"* y 503 dice *"no
                // estoy disponible ahora"*, que es la verdad y además la única de
                // las dos ante la que un cliente hace lo correcto — reintentar más
                // tarde en vez de abrir una incidencia. Es la misma distinción que
                // `federationAdapterMissing` hace con el 501.
                return Problem(status: .serviceUnavailable, code: "DATABASE_UNAVAILABLE",
                               title: "La base de datos no responde",
                               detail: "El recorrido se detuvo sin dejar constancia (D-86).",
                               base: typeBaseURI, slug: "database-unavailable")

            case .runNotRecorded(let competitionID, let reason):
                // **500, y es el caso raro en que el 500 es exacto**: la petición
                // estaba bien y los datos **sí se escribieron**, pero la operación
                // no terminó como el contrato dice —la pasada de `D-88` responde
                // con su `IngestionRun`, y esa fila no existe—. Lo importante es
                // el `detail`: sin él, quien lo reciba creerá que la ingesta no se
                // hizo y la repetirá, cuando lo que falta es el apunte.
                return Problem(status: .internalServerError, code: "RUN_NOT_RECORDED",
                               title: "La pasada se escribió y no se pudo registrar",
                               detail: "Competición \(competitionID): los datos están escritos; "
                                   + "falló el registro de D-85 (\(reason)).",
                               base: typeBaseURI, slug: "run-not-recorded")
            }

        // ── La fuente ajena (§4.3, §5.4) ─────────────────────────────────────
        //
        // **Las cuatro señales dejan de ser el mismo 500** (`A-6`/H-15, `C-E.1`).
        // `FederationError` nació con la taxonomía cuidada —*"un caso de uso
        // tiene que poder distinguir «la fuente no contesta» de «la fuente
        // contesta algo que no entiendo»"*— y hasta aquí **no la distinguía
        // nadie en producción**: se lanzaba solo dentro de `Sources/Federation/`
        // y se discriminaba solo en `Tests/`.
        //
        // Lo que lo destapa es F10: el `/preview` llama a la federación **dentro
        // de la petición** (§2.3-c), así que *"la RFFM está caída"* y *"la RFFM
        // cambió de formato"* llegan a un cliente que tiene que reaccionar
        // distinto a cada una. El `202` de `D-88` respondía antes de llamar, y
        // por eso no se notaba.
        //
        // **Los códigos los fija el contrato, no el gusto**: las dos puertas del
        // enganche declaran **504** —*"la federación no respondió dentro del
        // timeout"*— y **502** —*"respondió con un error o con un cuerpo no
        // interpretable"*—. Solo se puede devolver lo que el *spec* admite.
        case let federation as FederationError:
            switch federation {
            case .transportFailure(let url, let reason):
                // **504 y no 502**: no hubo respuesta que interpretar. Es la
                // única de las cuatro en que no llegamos a hablar con la fuente,
                // y la distinción no es cosmética — ante un 504 un cliente
                // reintenta más tarde; ante un 502, avisa.
                return Problem(status: .gatewayTimeout, code: "FEDERATION_UNREACHABLE",
                               title: "La federación no respondió",
                               detail: "\(url): \(reason)",
                               base: typeBaseURI, slug: "federation-unreachable")

            case .malformedResponse(let field, let reason):
                // **502**: la respuesta llegó y no tiene la forma documentada en
                // el anexo. Es *"la fuente cambió de forma"*, que es lo que el
                // canario de Plan §4.4 existe para ver venir — y el `field` es la
                // coordenada **dentro del cuerpo ajeno**, no una columna nuestra:
                // lo que hay que mirar para arreglarlo es el volcado.
                return Problem(status: .badGateway, code: "FEDERATION_MALFORMED_RESPONSE",
                               title: "La federación respondió algo que no se entiende",
                               detail: "\(field): \(reason)",
                               base: typeBaseURI, slug: "federation-malformed-response")

            case .unexpectedStatus(let status, let url):
                // **502**, y existe porque [Anexo RFFM §F.7] documenta el fallo
                // de la app heredada: *"imprime el código HTTP pero no lo
                // valida"*, así que un 500 ajeno acababa en el parser de JSON y
                // salía un error engañoso sobre el cuerpo.
                return Problem(status: .badGateway, code: "FEDERATION_UNEXPECTED_STATUS",
                               title: "La federación respondió con un error",
                               detail: "\(status) en \(url)",
                               base: typeBaseURI, slug: "federation-unexpected-status")

            case .coordinateNotFound(let detail):
                // **502, y es el que costó decidir.** La lectura alternativa era
                // un 400 —*"la URL que has pegado no apunta a nada"*—, y la
                // descarta lo medido, no el gusto:
                //
                // 1. Para cuando se pregunta a la fuente, la URL **ya pasó** por
                //    `coordinate(fromCalendarURL:)`, que rechaza con 400 la que
                //    no se puede leer (`C-B.2`, `D-97`). Los cuatro parámetros
                //    están bien formados; lo que falla es la respuesta.
                // 2. Y por [D-84] **no se puede afirmar que la coordenada no
                //    exista**: la RFFM devuelve `200` con `calendar: null` igual
                //    para una coordenada inventada que para lo que hoy no
                //    publique. Un 400 le diría al administrador *"tu URL está
                //    mal"* afirmando algo que está medido que no se sabe.
                //
                // El `detail` lleva la coordenada entera, que es lo único
                // accionable: con ella se compara contra la web de la federación.
                return Problem(status: .badGateway, code: "FEDERATION_COORDINATE_NOT_FOUND",
                               title: "La coordenada no devuelve calendario",
                               detail: detail,
                               base: typeBaseURI, slug: "federation-coordinate-not-found")
            }

        // ── El tope del cuerpo (D-171, H-127) ────────────────────────────────
        case let tooLarge as RequestBodyTooLarge:
            // De todas las operaciones y no de una: va en el `default` del *spec* (D-99).
            return Problem(status: .payloadTooLarge, code: "BODY_TOO_LARGE",
                           title: "El cuerpo de la petición es demasiado grande",
                           detail: "como mucho \(tooLarge.limit / 1024) KB",
                           base: typeBaseURI, slug: "body-too-large")

        // ── Tenancy (§6.1) ───────────────────────────────────────────────────
        case let tenancy as TenancyError:
            switch tenancy {
            case .tenantNotResolved:
                return Problem(status: .badRequest, code: "TENANT_NOT_RESOLVED",
                               title: "La petición no identifica ningún club",
                               detail: nil, base: typeBaseURI, slug: "tenant-not-resolved")
            case .unknownTenant(let slug):
                // 404 **literal**: para esta consulta el club no existe. No es el
                // 404 defensivo que D-64 descarta.
                return Problem(status: .notFound, code: "UNKNOWN_TENANT",
                               title: "Club desconocido", detail: slug,
                               base: typeBaseURI, slug: "unknown-tenant")
            case .tenantMismatch(let host, let claim):
                // §6.1: no se da prioridad a ninguno de los dos, se rechaza.
                return Problem(status: .forbidden, code: "TENANT_MISMATCH",
                               title: "El club del token no coincide con el del dominio",
                               detail: "host=\(host) claim=\(claim)",
                               base: typeBaseURI, slug: "tenant-mismatch")
            case .notASQLDatabase:
                return Problem(status: .internalServerError, code: "INTERNAL",
                               title: "Error interno", detail: nil,
                               base: typeBaseURI, slug: "internal")
            }

        // ── Vapor: 404 de ruta, cuerpo indecodificable, `Abort` explícito ─────
        case let abort as any AbortError:
            return Problem(status: abort.status, code: abort.status.code == 404 ? "NOT_FOUND" : "BAD_REQUEST",
                           title: abort.reason, detail: nil,
                           base: typeBaseURI, slug: abort.status.code == 404 ? "not-found" : "bad-request")

        // ── Lo que el transporte generado rechaza antes de llegar al handler ──
        //
        // F6 lo descubrió con un test: `GET /ingestion-runs` **sin**
        // `competitionId` daba **500**, aunque el *spec* declara 400 para ese
        // caso. El motivo es que un parámetro obligatorio ausente ni siquiera
        // llega al handler — lo rechaza el código generado, y ese error caía en
        // el `default` de aquí abajo.
        //
        // El runtime ya sabe qué código HTTP le corresponde a cada uno
        // (`RuntimeError: HTTPResponseConvertible`), así que se reutiliza en vez
        // de reimplementar la tabla. Lo que **no** se usa es su
        // `ErrorHandlingMiddleware`: devuelve el código **sin cuerpo**, y §5.4
        // exige `application/problem+json` en *todo* error del contrato.
        case let server as ServerError:
            // Primero, desenvolver: si dentro hay un error nuestro, manda el
            // nuestro. Sin esto, un `DomainError` que escapara de un handler
            // pasaría de 422 a 500 solo por venir envuelto.
            let inner = server.underlyingError
            if inner is DomainError || inner is ApplicationError || inner is TenancyError
                // **`FederationError` entra en la lista con `C-E.1`, y sin esto
                // el `switch` de arriba no lo vería nunca**: lo que sale de un
                // *handler* llega aquí **envuelto**, así que las cuatro señales
                // seguirían dando 500 aunque tuvieran su caso escrito. Es la
                // mitad silenciosa de H-15 — la traducción existía y el
                // desenvoltorio no la alcanzaba.
                || inner is FederationError
            {
                return translate(inner)
            }
            let status = HTTPStatus(statusCode: Int(server.httpStatus.code))
            // R6.9: las operaciones que no son JSON, la foto y, desde la R14.7, el escudo (`D-177`). Un tipo que no
            // es `image/jpeg` ni `image/png` lo rechaza el código generado (415) antes de llegar al handler.
            if status == .unsupportedMediaType,
               ["uploadPlayerPhoto", "uploadClubCrest"].contains(server.operationID) {
                return Problem(status: status, code: "UNSUPPORTED_IMAGE_TYPE",
                               title: "Tipo de imagen no admitido",
                               detail: "solo image/jpeg o image/png",
                               base: typeBaseURI, slug: "unsupported-image-type")
            }
            return Problem(status: status,
                           code: status.code >= 500 ? "INTERNAL" : "BAD_REQUEST",
                           title: status.code >= 500
                               ? "Error interno" : "La petición no cumple el contrato",
                           // **`causeDescription` no basta para un 5xx** (`A-6`/H-43):
                           // el literal que trae es `"User handler threw an error."`,
                           // que no dice nada — el motivo está en el error envuelto y
                           // hay que pedírselo con `String(reflecting:)` porque un
                           // `PSQLError` esconde el suyo. En los 4xx sí sirve: los
                           // pone el propio runtime y describen qué falta del
                           // contrato ("Missing required query parameter named: …").
                           detail: status.code >= 500
                               ? diagnosticText(for: server.underlyingError)
                               : server.causeDescription,
                           base: typeBaseURI,
                           slug: status.code >= 500 ? "internal" : "bad-request")

        default:
            // Mismo motivo que arriba: éste es el cajón de lo que nadie clasificó,
            // así que es justo donde más falta hace el motivo completo.
            return Problem(status: .internalServerError, code: "INTERNAL",
                           title: "Error interno", detail: diagnosticText(for: error),
                           base: typeBaseURI, slug: "internal")
        }
    }
}

/// Cuerpo RFC 7807 (§5.4). Coincide campo a campo con `components/schemas/Problem`.
struct Problem {
    let status: HTTPStatus
    let code: String
    let title: String
    let detail: String?
    let base: String
    let slug: String

    func response(on request: Request, exposesDetail: Bool) throws -> Response {
        // En 5xx el `detail` puede llevar el mensaje crudo del driver; fuera de
        // desarrollo se calla.
        let safeDetail = (status.code >= 500 && !exposesDetail) ? nil : detail

        var body: [String: Any] = [
            "type": "\(base)/\(slug)",
            "title": title,
            "status": Int(status.code),
            "code": code,
        ]
        if let safeDetail { body["detail"] = safeDetail }

        let data = try JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])
        let response = Response(status: status)
        // El `Content-Type` que declara el contrato, no `application/json`.
        response.headers.contentType = HTTPMediaType(type: "application", subType: "problem+json")
        response.body = .init(data: data)
        return response
    }
}
