public import Domain
public import struct Foundation.Date
public import struct Foundation.TimeInterval

/// Caso de uso: **el recorrido de un club** (§2.3-b, §5.6).
///
/// `IngestCalendar` sincroniza **una** competición. Esto decide **cuáles**, en
/// qué orden y qué se hace cuando una falla — que es todo lo que F6 añade sobre
/// F5 por el lado de la Aplicación.
///
/// # Por qué el recorrido no vive en el `AsyncCommand`
///
/// Es la lección literal de `D-83`: *"si la frontera transaccional la pusiera el
/// `AsyncCommand`, sería un detalle que se puede hacer mal desde fuera"*. Aquí
/// pasa lo mismo con dos reglas más caras de equivocar que de escribir —qué
/// temporada entra y qué pasa tras un fallo—, y con una razón añadida que F6
/// trae y F5 no tenía: **hay dos llamantes**. El job (§2.3-b) y el disparador
/// manual del backoffice (§2.3-a) son dos adaptadores primarios del **mismo**
/// caso de uso, así que una regla escrita en cualquiera de los dos sería una
/// regla que el otro no cumple.
public struct IngestClubCalendars: Sendable {
    private let unitOfWork: any TenantUnitOfWork
    private let federationClients: any FederationClientProvider
    private let clock: any Clock
    private let ids: any UUIDProvider
    /// El diccionario de nombres (`D-123`), para los perfiles que crea la pasada de actas (R7.12). Por defecto,
    /// ninguno: los nombres quedan como los publica la federación, ya vueltos. Los llamantes de producción pasan el
    /// del fichero.
    private let names: any NameDictionarySource
    /// Las duraciones del partido (`D-145`), para los minutos de la pasada de actas (`D-147`). Por defecto, ninguna.
    /// `internal` y no `private`: el test de `IngestionWiring` comprueba que lo que monta la raíz avisa en el log
    /// (A-18·H-112).
    let durations: any MatchDurationSource

    public init(
        unitOfWork: any TenantUnitOfWork,
        federationClients: any FederationClientProvider,
        clock: any Clock,
        ids: any UUIDProvider,
        names: any NameDictionarySource = FixedNameDictionary(nil),
        durations: any MatchDurationSource = FixedMatchDurations(nil)
    ) {
        self.unitOfWork = unitOfWork
        self.federationClients = federationClients
        self.clock = clock
        self.ids = ids
        self.names = names
        self.durations = durations
    }

    public func execute(
        scope: IngestionScope = IngestionScope(), actor: ActorContext
    ) async throws -> ClubIngestionReport {
        // TODO(§7): aquí va la comprobación de **quién puede disparar una
        // pasada**, y no es el mismo caso que el de `UpdateClub` (`A-6`/H-41).
        //
        // Los dos llamantes traen actores de naturaleza distinta: el job pone
        // `isSystem: true` (§2.3-b, no hay usuario detrás) y el `POST` de `D-88`
        // pone el actor de la petición, que es una **persona**. Y lo que se
        // escribe detrás son `Team`, `OpponentClub`, `Round` y `Match`, que §7.3
        // asigna a *"la ingesta (actor de sistema)"* — así que un usuario que
        // pulsa el botón está pidiendo una escritura que la tabla de propiedad no
        // le atribuye a él.
        //
        // El *spec* ya se comprometió: `triggerIngestion` dice *"Requiere **rol
        // elevado** (§7.3)"* y declara su `403`. Lo que falta es la decisión de
        // **cómo se expresa** —un verbo propio del disparador, o que el actor
        // pueda decir "actúo por cuenta de la ingesta"—, y esa decisión es de
        // diseño, no de auditoría: va con F10, que estrena el mismo patrón un
        // nivel más allá (el `202` de `D-67` encola una pasada). Hoy `isSystem`
        // se escribe y **no lo lee nadie**, que es el hueco exacto que esto marca.
        //
        // El plan es el **ámbito 1** del club, y también puede ser el primero en
        // enterarse de que la base no está. Si lo es, se dice con su nombre en vez
        // de dejar salir un error de conexión en crudo: el llamante que recorre
        // clubes necesita distinguir *"este club ha fallado"* de *"no hay base"*,
        // porque la segunda no se arregla probando con el siguiente (H-23).
        let plan: Plan
        do {
            plan = try await self.plan(scope: scope, actor: actor)
        } catch {
            if await !databaseResponds(actor: actor) {
                throw ApplicationError.databaseUnavailable
            }
            throw error
        }

        guard let client = federationClients.client(for: plan.federation) else {
            throw ApplicationError.federationAdapterMissing(
                federation: plan.federation.rawValue)
        }

        let ingest = IngestCalendar(
            unitOfWork: unitOfWork, federation: client, clock: clock, ids: ids)
        // **La clasificación va detrás del calendario, y el orden importa** (F7):
        // el *fallback* de `D-15` suma desde `Match`, y el emparejamiento de las
        // filas ingeridas casa contra `Team`. Las dos cosas las escribe la pasada
        // de arriba, así que invertir el orden haría que la primera pasada de una
        // competición calculara sobre partidos que aún no están y descartara por
        // desconocidos a equipos que se acaban de crear.
        let ingestStandings = IngestStandings(
            unitOfWork: unitOfWork, federation: client, clock: clock, ids: ids)
        // **Y los goleadores detrás de las dos** (F8). El orden aquí importa
        // menos que el de arriba —el ranking no se empareja con nada (`D-09`),
        // así que no depende de que `Team` ni `Match` existan— pero se mantiene el
        // criterio: primero lo que crea filas de las que cuelga el resto.
        let ingestScorers = IngestScorers(
            unitOfWork: unitOfWork, federation: client, clock: clock, ids: ids)
        // **Y las actas, la cuarta** (R7.12, D-138): detrás de todo, porque carga las de los partidos que el
        // calendario acaba de escribir, y su convocatoria cuelga de ellos.
        let ingestReports = IngestMatchReports(
            unitOfWork: unitOfWork, federation: client, clock: clock, ids: ids, names: names, durations: durations)

        var report = ClubIngestionReport(
            clubSlug: actor.clubSlug, federation: plan.federation)
        report.skippedByDebounce = plan.skippedByDebounce
        for competition in plan.competitions {
            // **Se continúa, y se apunta** (`D-86`). Las dos mitades son
            // igual de necesarias: continuar sin apuntar convierte un recorrido
            // con fallos en uno que parece haber ido bien, y quien lanza el job
            // no está delante para notar la diferencia (§2.3-b).
            //
            // Lo que aquí se guarda es una **copia** para el llamante: la
            // constancia que sobrevive al proceso ya la escribió `IngestCalendar`
            // en `ingestion_runs`, fuera de la transacción que se deshizo
            // (`D-85`).
            do {
                let run = try await ingest.execute(competitionID: competition.id, actor: actor)

                // **Si la clasificación falla, la competición cuenta como
                // fallida**, aunque el calendario haya ido bien. Es conservador a
                // propósito: el código de salida es la única señal que ve el cron
                // (`D-86`), y un recorrido que se calla media competición es lo
                // que `D-85` existe para evitar.
                //
                // Y no se pierde nada al contarlo así: la pasada del calendario
                // **ya dejó su fila** con su éxito, las de clasificación la suya
                // con su jornada y su motivo, y la de goleadores la suya (`D-85`,
                // `kind`, `round_id`). El informe en memoria es más grueso que la
                // tabla; la tabla es la que se lee tres días después.
                //
                // **Con tres clases de pasada, `D-89` tiene más trabajo del que
                // F7 le dejó apuntado**: `ingestionHealth` se deriva de *"la
                // última pasada de esta competición"*, y ahora *"la última"* son
                // hasta tres cosas distintas por disparo. Sigue sin bloquear
                // nada hasta que el backoffice lea esos campos.
                _ = try await ingestStandings.execute(
                    competitionID: competition.id, actor: actor)

                // **Y lo mismo con los goleadores**: si fallan, la competición
                // cuenta como fallida. `nil` no es fallo — es que esta federación
                // no los publica (`D-48`), y entonces no hay pasada que registrar.
                _ = try await ingestScorers.execute(
                    competitionID: competition.id, actor: actor)

                // **La de actas, igual**, pero un acta que falla no la hace fallar: se cuenta en su fila y se
                // vuelve a pedir (D-138, punto 1). Solo falla si no puede hacer su trabajo (la base, el registro).
                _ = try await ingestReports.execute(
                    competitionID: competition.id, actor: actor)

                report.entries.append(
                    ClubIngestionReport.Entry(
                        competitionID: competition.id, outcome: .synced(run)))
            } catch {
                report.entries.append(
                    ClubIngestionReport.Entry(
                        competitionID: competition.id,
                        outcome: .failed(diagnosticText(for: error))))

                // **Y se para si el que ha fallado es el sitio donde se apunta**
                // (H-23). `D-86` continúa porque `D-85` deja constancia; cuando la
                // base no responde, la constancia no se escribe —el tercer ámbito
                // de `D-83` usa el mismo recurso que acaba de fallar— y seguir
                // sería hacer exactamente lo que `D-86` declara inseguro: recorrer
                // el resto sin dejar rastro de ninguna.
                //
                // **Se le pregunta a la base en vez de clasificar el error**, y es
                // deliberado: un `PSQLError` de conexión, un *pool* agotado y un
                // relevo del *pooler* (§6.4) llegan de formas distintas, así que
                // una lista de códigos sería una premisa sobre un sistema ajeno —
                // lo que `D-84` enseñó a no heredar. Preguntar cuesta una consulta
                // y **solo en el camino de error**, que es raro por definición.
                //
                // Si la sonda se equivoca, se equivoca hacia el lado barato: se
                // aborta un recorrido cuyas competiciones **no han movido su
                // `last_synced_at`** y entran enteras en el disparo siguiente.
                if await !databaseResponds(actor: actor) {
                    report.abortedByInfrastructure = true
                    break
                }
            }
        }
        return report
    }

    /// ¿Sigue ahí la base? La consulta más barata que cruza las tres cosas que
    /// pueden fallar: el *pool*, la conexión y el ámbito de tenant (§6.2).
    ///
    /// No distingue *"caída"* de *"saturada"* **a propósito**: para la decisión
    /// que toma el llamante —seguir o parar— las dos significan lo mismo, que es
    /// que la pasada siguiente tampoco va a poder dejar constancia.
    private func databaseResponds(actor: ActorContext) async -> Bool {
        do {
            _ = try await unitOfWork.withRepositories(actor: actor) { repositories in
                try await repositories.clubs.current()
            }
            return true
        } catch {
            return false
        }
    }

    /// Qué competiciones entran en este recorrido, **antes de ejecutarlo**, y la
    /// constancia de que se han aceptado.
    ///
    /// Existe por el `202` de `POST /ingestion-runs` (`D-87`): la respuesta tiene
    /// que decir *qué* se ha aceptado antes de que el trabajo ocurra. Y de paso
    /// resuelve algo que importa más — una `seasonId` inexistente da **404 antes
    /// del 202**, en vez de un `202` seguido de un fallo que nadie ve.
    ///
    /// El precio es leer la coordenada dos veces. Es el mismo intercambio que
    /// `D-83` ya aceptó por otro motivo, y por menos.
    ///
    /// **Y comprueba el adaptador, que es lo que hace que la promesa del `202` sea
    /// del mismo tamaño por las dos puertas** (H-28). `plan` lee la federación del
    /// club para poder elegir cliente, así que el dato está en la mano **antes** de
    /// responder: dejar la comprobación en `execute` hacía que el mismo club
    /// contestara `501` si se le pedía una competición y `202` si se le pedía la
    /// temporada, con las dos aceptadas y ninguna hecha. Es exactamente lo que
    /// `D-88` dice que planificar antes de responder existe para evitar — *"un
    /// `202` seguido de un fallo que nadie ve"*—, y detrás del `202` no lo ve nadie
    /// literalmente (H-27).
    public func accept(
        scope: IngestionScope = IngestionScope(), actor: ActorContext
    ) async throws -> [CompetitionID] {
        let plan = try await plan(scope: scope, actor: actor)
        guard federationClients.client(for: plan.federation) != nil else {
            throw ApplicationError.federationAdapterMissing(
                federation: plan.federation.rawValue)
        }

        // **Y deja constancia antes de responder** (F10-bis, `H-27`, [D-96]).
        //
        // Se llamaba `plannedCompetitions` y solo miraba. Lo que falta al mirar
        // lo dice el propio código del `202` en su cabecera: *"que la pantalla se
        // entere —sin push, que es como es— necesita que quede **fila** desde el
        // instante en que se acepta"*. Sin ella, detrás del `202` **las tres
        // formas de enterarse se caen a la vez**: la respuesta ya salió, la fila
        // de la pasada se escribe en la base —que es lo que falla en el caso
        // malo— y el código de salida de [D-86] es del comando, no de un servidor
        // que no termina.
        //
        // El nombre cambia porque lo que hace cambió: **aceptar** es planificar
        // *y* dejarlo escrito. Sigue sin llevar ni un campo de la pasada, que es
        // lo que [D-88] pedía y [D-96] no contradice.
        let now = clock.now()
        return try await unitOfWork.withRepositories(actor: actor) { repositories in
            for competition in plan.competitions {
                // **Aceptar dos veces no deja dos filas.** Un doble clic —o el
                // cron solapándose con el botón— dejaría una abierta que nadie
                // cerraría nunca, porque la pasada cierra **una**: el defecto que
                // esta mini-fase quita de en medio, reapareciendo por la puerta
                // de al lado.
                guard try await repositories.ingestionRuns.findAccepted(
                    competitionID: competition.id, kind: .calendar) == nil
                else { continue }

                try await repositories.ingestionRuns.record(try IngestionRun(
                    id: IngestionRunID(raw: ids.next()),
                    competitionID: competition.id, kind: .calendar,
                    startedAt: now, finishedAt: nil, outcome: .accepted))
            }
            return plan.competitions.map(\.id)
        }
    }

    /// Qué se va a sincronizar, resuelto en **un solo ámbito** y antes de tocar
    /// la red — igual que el ámbito 1 de `D-83`, y por el mismo motivo.
    private func plan(
        scope: IngestionScope, actor: ActorContext
    ) async throws -> Plan {
        try await unitOfWork.withRepositories(actor: actor) { repositories in
            guard let club = try await repositories.clubs.current() else {
                throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
            }
            // **La competición concreta gana**, y a propósito no pasa por el
            // filtro de temporada vigente: quien pide una por su id ya sabe cuál
            // quiere —el botón de la ficha en el backoffice— y hacérselo pasar
            // por "¿es de la temporada en curso?" convertiría una petición
            // explícita en un silencio.
            if let requested = scope.competitionIDs, !requested.isEmpty {
                var competitions: [Competition] = []
                // **Se resuelven todas antes de tocar la red.** El plan entero
                // cabe en el ámbito 1 de `D-83`, así que un id equivocado en la
                // lista se ve **antes** de empezar: quien marcó tres casillas se
                // entera de que una estaba mal, en vez de recibir dos pasadas y
                // un silencio.
                for competitionID in requested {
                    guard let competition = try await repositories.competitions.find(competitionID)
                    else {
                        throw ApplicationError.competitionNotFound(id: "\(competitionID)")
                    }
                    competitions.append(competition)
                }
                return Plan(federation: club.federation, due(competitions, scope: scope))
            }

            // **La vigente es el valor por defecto, no una prohibición** (§3.2).
            // El calendario de una temporada terminada ya no cambia, así que
            // recorrerla automáticamente gasta una petición por competición y no
            // trae nada — con un club de diez años a cuestas, eso es la
            // diferencia entre una pasada y decenas. Pero pedirla por su id es
            // otra cosa: es lo que permite recomponer la que se quedó a medias.
            //
            // `current(on:)` vive en el Dominio y ya excluye las archivadas,
            // aunque el repositorio también lo haga: son dos guardas de la misma
            // regla puestas en las dos capas a propósito (§3.5).
            let seasons = try await repositories.seasons.list(includingArchived: false)
            let season: Season?
            if let requested = scope.seasonID {
                // **Si no está, se falla; no se cae a la vigente.** Un `??` aquí
                // sería el `D-84` de nuestra propia casa: quien pidió recomponer
                // la 2024/25 vería una pasada con éxito y los datos de otra.
                guard let found = seasons.first(where: { $0.id == requested }) else {
                    throw ApplicationError.unknownSeason(id: "\(requested)")
                }
                season = found
            } else {
                season = seasons.current(on: clock.now())
            }
            guard let season else { return Plan(federation: club.federation, (due: [], skipped: 0)) }
            let competitions = try await repositories.competitions.list(seasonID: season.id)
            return Plan(federation: club.federation, due(competitions, scope: scope))
        }
    }

    /// El antirrebote de §5.6, aplicado **igual a las tres puertas** —una
    /// competición, una temporada, la vigente—.
    ///
    /// Vive aquí y no en `Competition` porque no es una invariante de la entidad
    /// sino una **política de cadencia**: la misma fila es o no es "reciente"
    /// según con qué intervalo se la mire, y quien elige ese intervalo es el
    /// llamante (el cron con el suyo, el botón sin ninguno).
    ///
    /// **La que nunca se sincronizó entra siempre**, tenga el intervalo el valor
    /// que tenga: `lastSyncedAt` nulo significa *"nunca, con éxito"* (§3.2), y
    /// una guarda que la excluyera dejaría a la competición recién dada de alta
    /// esperando para siempre.
    ///
    /// Devuelve también **cuántas dejó fuera**, porque es lo único que distingue
    /// un disparo de más de un recorrido vacío (`ClubIngestionReport.skippedByDebounce`).
    private func due(
        _ competitions: [Competition], scope: IngestionScope
    ) -> (due: [Competition], skipped: Int) {
        guard let minInterval = scope.minInterval else { return (competitions, 0) }
        let now = clock.now()
        let due = competitions.filter { competition in
            guard let lastSyncedAt = competition.lastSyncedAt else { return true }
            return now.timeIntervalSince(lastSyncedAt) >= minInterval
        }
        return (due, competitions.count - due.count)
    }

    /// El resultado del ámbito 1: qué federación, qué competiciones entran y
    /// cuántas se quedaron fuera por el antirrebote.
    private struct Plan {
        let federation: FederationCode
        let competitions: [Competition]
        let skippedByDebounce: Int

        init(federation: FederationCode, _ due: (due: [Competition], skipped: Int)) {
            self.federation = federation
            self.competitions = due.due
            self.skippedByDebounce = due.skipped
        }
    }
}

/// Qué parte del club entra en esta pasada.
///
/// Los dos filtros son **las dos filas de la coordenada de la federación**, no
/// dos campos sueltos: la URL que teclea el administrador
/// (`temporada=21&competicion=24037548&grupo=24037549`) se reparte entre
/// `Season` —`temporada`— y `Competition` —`competicion` **y** `grupo` juntos,
/// que forman una sola fila (§3.5)—. Por eso no hay filtro de grupo: ya está
/// dentro del de competición.
public struct IngestionScope: Sendable, Equatable {
    /// Solo esta temporada. `nil` ⇒ la **vigente** (§3.2).
    public let seasonID: SeasonID?

    /// Solo éstas. Gana sobre `seasonID`, porque es más específica.
    ///
    /// **Es una lista y no un id suelto** por la pantalla que la usa: el
    /// backoffice enseña los equipos del club con una casilla al lado, y
    /// resincronizar tres es **una** acción del usuario. Partirla en tres
    /// peticiones le traslada al cliente el manejo de tres respuestas, tres
    /// errores parciales y tres estados de carga — y al servidor, tres
    /// recorridos que ya sabía hacer de una vez.
    public let competitionIDs: [CompetitionID]?

    /// **Antirrebote, no el tope semanal.** Una competición sincronizada con
    /// éxito hace menos de esto no se vuelve a pedir.
    ///
    /// No confundirlo con el requisito de §5.6: aquel es un **máximo** de una
    /// semana entre pasadas y lo hace cumplir la **cadencia** del disparador;
    /// esto es un **mínimo** que evita que dos disparos solapados —un reintento
    /// del cron, un doble clic en el backoffice— repitan el trabajo. `nil` ⇒ sin
    /// guarda, que es lo que quiere quien pulsa el botón a mano.
    public let minInterval: TimeInterval?

    public init(
        seasonID: SeasonID? = nil,
        competitionIDs: [CompetitionID]? = nil,
        minInterval: TimeInterval? = nil
    ) {
        self.seasonID = seasonID
        self.competitionIDs = competitionIDs
        self.minInterval = minInterval
    }
}

/// Lo que el recorrido deja dicho de sí mismo.
///
/// **No es `IngestionRun`, y no lo sustituye**: aquél es la fila que `D-85`
/// escribe por competición y sobrevive al proceso; esto es lo que el recorrido
/// devuelve a su llamante —la consola del job o la respuesta del disparador—
/// para que sepa qué acaba de pasar sin volver a consultar.
public struct ClubIngestionReport: Sendable, Equatable {
    public let clubSlug: Slug
    public let federation: FederationCode
    public var entries: [Entry] = []

    /// **El recorrido se paró porque la base dejó de responder** (H-23).
    ///
    /// No es lo mismo que `hasFailures`, y la diferencia es la que `D-86`
    /// enmendada establece: `hasFailures` son competiciones que fallaron **y el
    /// recorrido siguió**, que es la resiliencia que `D-86` quería; esto es que
    /// el recorrido **no** siguió, porque continuar sin poder dejar constancia es
    /// justo lo que `D-86` declara inseguro.
    ///
    /// Las entradas que haya son las competiciones que llegaron a intentarse; las
    /// que faltan **ni se intentaron**, y entran en el disparo siguiente porque su
    /// `last_synced_at` no se ha movido.
    public var abortedByInfrastructure: Bool = false

    /// **Cuántas competiciones saltó el antirrebote** (`D-87`), y por tanto no
    /// están en `entries`.
    ///
    /// Existe para distinguir dos recorridos que sin él dicen lo mismo —*"0
    /// sincronizadas, 0 con fallo"*— y significan lo contrario (Plan launchd
    /// `DL-2`, A-11·H-59): el disparo de más, que encontró todo reciente y es
    /// legítimo, y el recorrido **vacío**, que no tenía nada que recorrer y es el
    /// verde que no acumula un solo dato.
    public var skippedByDebounce: Int = 0

    public init(clubSlug: Slug, federation: FederationCode, entries: [Entry] = []) {
        self.clubSlug = clubSlug
        self.federation = federation
        self.entries = entries
    }

    public struct Entry: Sendable, Equatable {
        public let competitionID: CompetitionID
        public let outcome: Outcome

        public init(competitionID: CompetitionID, outcome: Outcome) {
            self.competitionID = competitionID
            self.outcome = outcome
        }
    }

    public enum Outcome: Sendable, Equatable {
        /// La pasada se hizo y quedó escrita.
        case synced(IngestionRun)
        /// La pasada falló. El motivo ya está en su fila de `ingestion_runs`
        /// (`D-85`); esto es la copia que ve el llamante.
        case failed(String)
    }

    /// `true` si alguna competición falló. Es lo que decide el **código de
    /// salida** del job: un recorrido que continúa tras un fallo (`D-86`) no
    /// puede además callárselo.
    public var hasFailures: Bool {
        entries.contains { if case .failed = $0.outcome { true } else { false } }
    }
}
