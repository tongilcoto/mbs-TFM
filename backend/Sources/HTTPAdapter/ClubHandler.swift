public import APIContract
public import Application
import Domain
import Foundation
import Logging
import Tenancy
import Vapor

/// Adaptador primario (§2.2): traduce entrada HTTP a caso de uso y entidad de
/// dominio a DTO. **Los DTOs cruzan la frontera; las entidades no** (§4.1).
///
/// Conforma el `APIProtocol` **generado** del *spec* (D-65): si el contrato
/// cambia y esto no, **no compila**. Ese es el motivo entero de *design-first*.
///
/// Es una **sola instancia para todo el transporte** —así lo registra el código
/// generado—, de modo que no puede guardar nada de la petición. El tenant llega
/// por `TenantContext` (`@TaskLocal`), que fija el middleware.
public struct APIHandler: APIProtocol {
    // `internal` y no `private`: los handlers viven en varios ficheros desde F6
    // —`ClubHandler` y `IngestionHandler`—, y `private` es de fichero.
    let unitOfWork: any TenantUnitOfWork

    /// Los tres de F6. Llegan por el `init` y no se construyen aquí dentro por lo
    /// de siempre: un `Date()` o un `UUID()` escondidos en el adaptador son un
    /// valor que ningún test puede afirmar (§4.3).
    let federationClients: any FederationClientProvider

    /// **La ingesta, ya montada por la raíz de composición** (A-18·H-112): los dos *handlers* que la lanzan
    /// —el disparador y el enganche— no la construyen. Sin valor por omisión a propósito: un montaje que la
    /// olvidara perdería en silencio la política del aviso de las duraciones, que es justo lo que H-112 cerró.
    let ingestion: IngestClubCalendars
    let clock: any Clock
    let ids: any UUIDProvider
    let background: any BackgroundWork

    /// **De dónde sale quién pide** (`C-E.2`, `A-6`/H-42). Se inyecta por lo
    /// mismo que el reloj: mientras el actor se derive del ambiente dentro de
    /// este tipo, la guarda de §6.1 compara un valor consigo mismo y **ningún
    /// test puede hacerla saltar**.
    let actors: any ActorResolver

    /// **La única salida que tiene el trabajo que sobrevive a su respuesta**
    /// (H-27). Lo que corre detrás de un `202` no puede contar nada por la
    /// respuesta —ya salió— ni por `ingestion_runs` cuando la que falla es la
    /// base (H-23), ni por un código de salida, que es del comando y no del
    /// servidor. Queda el log, que va a `stderr` y sale del proceso.
    ///
    /// **Se inyecta para poder afirmarlo en un test**: un `Logger` creado aquí
    /// dentro sería un efecto que ninguna aserción alcanza (§4.3, el mismo
    /// argumento que el reloj y el `UUIDProvider`). El valor por omisión sale del
    /// `LoggingSystem.bootstrap` de `main.swift`, así que en producción escribe
    /// por el mismo sitio y con el mismo nivel que el resto del servidor; la
    /// etiqueta propia es para poder filtrarlo.
    let logger: Logger

    /// Las competiciones que este proceso tiene sincronizando (A-11·H-55). **No se
    /// inyecta**: es estado del proceso, y un *handler* nuevo es un proceso nuevo
    /// —que es justo lo que un test necesita para imitar un reinicio—.
    let inFlight = IngestionsInFlight()

    /// R6.9: el almacén de las fotos (`D-115`) y su saneado (`D-116`). Por omisión, uno
    /// que falla si se usa: lo construyen así los tests que no tocan fotos.
    let photos: any PhotoStore
    let sanitizer: any PhotoSanitizer
    /// R6.19: el diccionario de nombres (`D-123`), que la sincronización lee cada vez. Por omisión, ninguno: lo
    /// construyen así los tests que no sincronizan.
    let names: any NameDictionarySource
    /// Las duraciones del partido (`D-145`), que el acta lee cada vez para decir si se calculan los minutos
    /// (`DW-35`). Por omisión, ninguna: lo construyen así los tests que no las miran.
    let durations: any MatchDurationSource
    /// R14.6: la tabla común de mensajes de la ingesta (`D-175`, `D-176`), que se lee al servir una pasada. Por
    /// omisión, vacía: todo sale con la frase genérica.
    let messages: any IngestionMessageRepository

    public init(
        unitOfWork: any TenantUnitOfWork,
        federationClients: any FederationClientProvider,
        ingestion: IngestClubCalendars,
        clock: any Clock = SystemClock(),
        ids: any UUIDProvider = SystemUUIDProvider(),
        background: any BackgroundWork = DetachedBackgroundWork(),
        // El de producción deriva el actor del tenant ambiental, que es la deuda
        // declarada de F0: hoy los dos coinciden siempre. Cuando llegue JWKS se
        // cambia **este valor**, no los *handlers*.
        actors: any ActorResolver = AmbientTenantActorResolver(),
        logger: Logger = Logger(label: "ingestion"),
        photos: any PhotoStore = NoPhotoStore(),
        sanitizer: any PhotoSanitizer = NoPhotoStore(),
        names: any NameDictionarySource = FixedNameDictionary(nil),
        durations: any MatchDurationSource = FixedMatchDurations(nil),
        messages: any IngestionMessageRepository = NoIngestionMessages()
    ) {
        self.unitOfWork = unitOfWork
        self.federationClients = federationClients
        self.ingestion = ingestion
        self.clock = clock
        self.ids = ids
        self.background = background
        self.actors = actors
        self.logger = logger
        self.photos = photos
        self.sanitizer = sanitizer
        self.names = names
        self.durations = durations
        self.messages = messages
    }

    public func getClub(_ input: Operations.getClub.Input) async throws
        -> Operations.getClub.Output
    {
        let actor = try actors.currentActor()
        let club = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await GetClub(repositories).execute(actor: actor)
        }
        return .ok(.init(body: .json(club.toResponse(crestUrl: photoURL(club.crestKey)))))
    }

}

/// El actor **derivado del tenant ambiental**, que es lo que había antes de que
/// existiera el puerto y sigue siendo lo que corre en producción (`C-E.2`).
///
/// Es la **deuda declarada de F0** puesta donde se ve: §6.1 quiere el actor del
/// *claim* firmado, y esto lo saca del `Host` que resolvió el middleware. La
/// consecuencia, escrita para que nadie la lea como diseño: mientras este sea el
/// adaptador, `TenancyError.tenantMismatch` **no puede ocurrir en producción**
/// — los dos lados de la comparación salen de la misma fuente.
///
/// Lo que el puerto compra hoy no es la auth: es que **el 403 tenga un test**
/// sin esperar a JWKS, y que el día que llegue se cambie **esta clase** y nada
/// más.
public struct AmbientTenantActorResolver: ActorResolver {
    public init() {}

    public func currentActor() throws -> ActorContext {
        guard let tenant = TenantContext.current else {
            throw TenancyError.tenantNotResolved
        }
        return ActorContext(clubSlug: try Slug(tenant.slug))
    }
}

extension Domain.Club {
    /// Mapeo `Entidad → DTO`, trabajo del adaptador primario (§2.2).
    /// `crestUrl`, el enlace firmado del escudo, lo compone quien tiene el almacén (`APIHandler.photoURL`, `D-117`,
    /// `D-177`): la entidad solo sabe la clave.
    func toResponse(crestUrl: String?) -> Components.Schemas.ClubResponse {
        .init(
            // Se interpola, y la minúscula de RFC 4122 §3 la pone `TypedIdentifier`
            // (F10-ter): nunca `raw.uuidString`, que sale en mayúsculas.
            id: "\(id)",
            name: name,
            shortName: shortName,
            slug: slug.value,
            crestUrl: crestUrl,
            federation: .init(value1: federation.toContract()),
            // **Derivados del catálogo en código, no almacenados** (D-17): por eso
            // salen de la entidad y no de una columna.
            federationProvidesRoundStandings: federationCapabilities.providesRoundStandings,
            federationProvidesScorers: federationCapabilities.providesScorers,
            federationProvidesTeamRoster: federationCapabilities.providesTeamRoster,
            settings: .init(),
            createdAt: createdAt,
            updatedAt: updatedAt
        )
    }
}

extension Domain.FederationCode {
    /// `switch` exhaustivo a propósito, en vez de `init(rawValue:) ?? .rffm`.
    ///
    /// Los dos enumerados —el del Dominio y el generado del *spec*— tienen hoy
    /// los mismos casos, pero son **tipos distintos que pueden divergir**. Un
    /// `??` convertiría esa divergencia en un dato equivocado servido en silencio;
    /// así, añadir una federación al Dominio **no compila** hasta que también se
    /// declare en el contrato. Es el mismo criterio de D-61: la integridad en el
    /// sistema de tipos, no en la disciplina.
    func toContract() -> Components.Schemas.FederationCode {
        switch self {
        case .rffm: .rffm
        case .fcf: .fcf
        }
    }
}

extension APIHandler {
    /// `PATCH /v1/club` (§5.1). El camino de escritura completo:
    /// DTO generado → comando → Dominio (que revalida) → repositorio.
    ///
    /// # Lo que el contrato declara se **devuelve**; el resto se lanza
    ///
    /// Y no es una preferencia de estilo, sino la frontera entre *"esto es una
    /// respuesta prevista"* y *"esto es un fallo"*:
    ///
    /// - **Devolver** un caso del `Output` generado es la única forma de emitir
    ///   una respuesta **que el *spec* declara**, porque los casos son
    ///   literalmente los códigos declarados (D-65). Un cliente generado del
    ///   contrato la decodifica como valor tipado. Lo de aquí abajo —los dos 400
    ///   que el *handler* decide porque no hay error de Dominio detrás— es eso.
    ///   **El 422 de la invariante, no**: ese lo lanza el Dominio y lo traduce el
    ///   middleware, que sirve exactamente el mismo cuerpo (`A-14`·H-63).
    /// - **Lanzar** vale para todo lo demás, y hay red: el transporte generado
    ///   envuelve el error en un `ServerError` y lo **propaga**, así que
    ///   `ProblemMiddleware` lo ve y lo traduce con su `switch` exhaustivo,
    ///   desenvolviéndolo primero para no degradar un 422 nuestro a 500 por venir
    ///   envuelto.
    ///
    /// **Aquí hubo escrito lo contrario durante tres fases** —que el transporte
    /// convertía en 500 cualquier cosa que se lanzase *"antes de que ningún
    /// middleware lo vea"*— y era falso: lo desmentía el propio
    /// `ProblemMiddleware`, cuyo `case ServerError` existe justo para esto.
    /// La corrección es de `A-6`/H-40, y lo que lo sostiene ahora es un test
    /// (`ErrorBoundaryTests`) y no un comentario.
    ///
    /// La consecuencia práctica, que es la que decide al escribir un *handler*
    /// nuevo: **no hace falta un `catch` por caso**. Solo se atrapa lo que se
    /// quiera servir como respuesta declarada; enumerar el resto a mano duplica
    /// el `switch` del middleware y, al ser `catch` por caso, el compilador no
    /// avisa de lo que falte.
    public func updateClub(_ input: Operations.updateClub.Input) async throws
        -> Operations.updateClub.Output
    {
        let actor = try actors.currentActor()
        guard case .json(let body) = input.body else {
            return .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: .BAD_REQUEST,
                             title: "El cuerpo debe ser application/json"))))
        }

        let command = UpdateClub.Command(name: body.name, shortName: body.shortName)

        // **`minProperties: 1` lo comprueba aquí el adaptador**, porque el
        // generador lo ignora (D-65, tabla de reparto de §5.5). Un `PATCH {}` es
        // un cuerpo sintácticamente válido que no pide nada: 400, no 422.
        guard !command.isEmpty else {
            return .badRequest(.init(body: .application_problem_plus_json(
                Self.problem(status: 400, code: .EMPTY_PATCH,
                             title: "El cuerpo debe traer al menos un campo",
                             detail: "minProperties: 1"))))
        }

        // El 422 de la invariante rota **lo traduce el middleware** (§5.4): aquí
        // había un `catch` que lo reconstruía igual, campo a campo (`A-14`·H-63).
        let updated = try await unitOfWork.withRepositories(actor: actor) { repositories in
            try await UpdateClub(repositories)
                .execute(actor: actor, command: command)
        }
        return .ok(.init(body: .json(updated.toResponse(crestUrl: photoURL(updated.crestKey)))))
    }

    /// Construye el cuerpo RFC 7807 con el **tipo generado del spec**, no con un
    /// diccionario suelto: así el cuerpo de error también está atado al contrato.
    /// El código sale de la **lista cerrada** del catálogo (`ProblemCode`): uno
    /// que no esté en ella no compila.
    static func problem(
        status: Int, code: Components.Schemas.ProblemCode, title: String, detail: String? = nil
    ) -> Components.Schemas.Problem {
        let slug = code.rawValue.lowercased().replacingOccurrences(of: "_", with: "-")
        return .init(_type: "https://api.example.com/problems/\(slug)",
                     title: title, status: status, detail: detail, code: code)
    }
}
