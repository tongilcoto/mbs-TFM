public import Domain
public import struct Foundation.Date

/// Puerto de salida de `Round` (§4.3).
///
/// **Sin `delete` y sin `find`**, como los de F1: la ingesta no borra jornadas
/// —lo que la fuente deja de publicar no se destruye (`D-75`)— y no busca una
/// suelta, porque carga las de la competición entera para emparejar.
public protocol RoundRepository: Sendable {
    /// Todas las jornadas de la competición. Es la lista contra la que la pasada
    /// decide crear o actualizar.
    func list(competitionID: CompetitionID) async throws -> [Round]

    /// Una jornada por su `id`, o `nil` si no está (`GET /v1/rounds/{id}`, R4.6).
    func find(_ id: RoundID) async throws -> Round?

    /// *Upsert* por `id` (§4.3). El id lo pone el caso de uso, no la base:
    /// así la fila recién creada puede entrar en los candidatos de la misma
    /// pasada sin releerla.
    func save(_ round: Round) async throws
}

/// Puerto de salida de `OpponentClub` (§4.3).
public protocol OpponentClubRepository: Sendable {
    /// **Todos los del tenant, sin filtro de competición**, y es deliberado: un
    /// club rival es identidad de club y **no lleva temporada ni competición**
    /// (§3.2, `D-28`). El mismo "C.D. Galapagar" que juega en cadete es el que
    /// juega en juvenil, y emparejarlo solo contra los de esta competición
    /// crearía un duplicado por categoría.
    func list() async throws -> [OpponentClub]

    func save(_ club: OpponentClub) async throws
}

/// Puerto de salida de `Team` (§4.3).
public protocol TeamRepository: Sendable {
    /// **Todos los del tenant**, por el mismo motivo que los clubes: `Team`
    /// tampoco lleva temporada (`D-28`). Incluye los **propios**, que el paso 1
    /// de la cadena sí tiene que poder reconocer si ya están enganchados
    /// (`D-67`).
    func list() async throws -> [Team]

    /// **Los de esos `id`**, de una vez (`listSeasonRegistrations`, `D-102`). Sin
    /// orden en el resultado; un `id` que no existe no sale. Existe para no traer
    /// todos los equipos —que incluyen los rivales, cientos— cuando se quieren los
    /// de unas pocas inscripciones.
    func list(ids: [TeamID]) async throws -> [Team]

    /// **Uno por su id**, que es lo que estrena F10 (`C-D.1`).
    ///
    /// Hasta aquí este puerto solo sabía servir la lista entera, y era
    /// suficiente: la ingesta carga todos los candidatos para emparejar (§3.7) y
    /// nadie llegaba a un equipo **por su id**. El enganche sí — la ruta es
    /// `/v1/teams/{id}/federation-link` (`D-67`), así que el equipo llega
    /// designado desde fuera y lo primero que hay que poder decir es *"ése no
    /// existe"* (**404**, `C-E.6`).
    ///
    /// Filtrar `list()` en el caso de uso habría dado la misma respuesta
    /// trayéndose el tenant entero para descartarlo, y habría dejado la decisión
    /// de *"no está"* repartida entre dos capas.
    func find(_ id: TeamID) async throws -> Team?

    /// Como `find`, y **deja la fila bloqueada hasta que cierre el ámbito**, que
    /// es una transacción (§6.2) (A-12·H-73).
    ///
    /// Es lo primero que hace el ámbito que **escribe** del enganche. El equipo
    /// se lee también antes de la red —para el 404—, pero lo que se decide con él
    /// se decide con **esta** copia: otro enganche puede haber escrito su código
    /// mientras éste esperaba a la federación, y con la de antes se pisaba. Es
    /// `CompetitionRepository.lock` (A-11·H-55) aplicado a `Team`.
    func lock(_ id: TeamID) async throws -> Team?

    func save(_ team: Team) async throws
}

/// Puerto de salida de `TeamRegistration` (`D-68`, §4.3).
///
/// # Por qué la consulta es por la pareja y no por la terna
///
/// Porque **la terna es lo que se decide**, no lo que se busca. La cascada del
/// enganche tiene que distinguir tres situaciones sobre el mismo `(equipo,
/// temporada)`: que ya esté inscrito **en esta competición** —no hay nada que
/// hacer—, que exista la fila **con competición nula** —la de junio, que se
/// *completa*— o que no haya ninguna. Preguntando por la terna entera, los dos
/// últimos casos llegan indistinguibles como `nil` y el enganche añadiría una
/// segunda fila al equipo que el club ya había inscrito.
///
/// # Y por qué no hay `delete`
///
/// Por lo mismo que sus vecinas (`D-75`): lo que se escribió no se destruye. Dar
/// de baja una inscripción es del backoffice, que no tiene fase.
public protocol TeamRegistrationRepository: Sendable {
    /// Las inscripciones de **ese equipo en esa temporada**. Son pocas por
    /// definición —liga y copa (`D-12`)— y el `UNIQUE` de tres columnas con
    /// `NULLS NOT DISTINCT` (`C-D.3`) garantiza que no se repitan.
    func list(teamID: TeamID, seasonID: SeasonID) async throws -> [TeamRegistration]

    /// Las inscripciones **de esa competición**, de todos los equipos propios
    /// (`D-101`). Es lo que la pasada necesita para reconocer a los propios: su
    /// código es el de la fila de la competición que recorre, no el del equipo.
    func list(competitionID: CompetitionID) async throws -> [TeamRegistration]

    /// Las de **esa temporada**, de todos los equipos propios (`D-102`): es el
    /// equipo en una temporada, leído. Una fila por (equipo, competición), y la de
    /// junio sin competición. Sin orden en el resultado.
    func list(seasonID: SeasonID) async throws -> [TeamRegistration]

    /// *Upsert* por `id`, igual que los demás: el id lo pone el caso de uso.
    /// **Completar la fila de junio es un `save` con el mismo `id`**, no una
    /// fila nueva.
    func save(_ registration: TeamRegistration) async throws
}

/// Puerto de salida de `Match` (§4.3).
public protocol MatchRepository: Sendable {
    func list(competitionID: CompetitionID) async throws -> [Match]

    /// Los partidos de una jornada (`GET /v1/matches?roundId=`, R4.8).
    func list(roundID: RoundID) async throws -> [Match]

    /// Los partidos de un equipo, **de local o de visitante**, de todas sus
    /// competiciones (`GET /v1/matches?teamId=`, R4.8).
    func list(teamID: TeamID) async throws -> [Match]

    func save(_ match: Match) async throws

    /// Un partido por su id (R7.6, la cabecera del acta).
    func find(_ id: MatchID) async throws -> Match?

    /// **La copia del acta** de cada partido que la tiene (`D-133`, `D-134`): la
    /// fecha de la carga y la convocatoria tal como llegó. Los que no la tienen no
    /// salen. La escribe la carga del acta (R7.12); **`save` no la toca**, así que la
    /// ingesta del calendario no la pisa.
    func reportCopies(of ids: [MatchID]) async throws -> [MatchID: MatchReportCopy]

    /// **Escribe la copia del acta** en el partido (R7.12, `D-133` punto 3): con ella queda marcado como cargado, y
    /// la pasada de actas ya no lo vuelve a pedir. Solo la escribe la carga.
    func saveReportCopy(_ copy: MatchReportCopy, for match: MatchID) async throws

    /// **El reloj del directo** del partido (`D-166`), vacío si no tiene ninguna marca. Como la copia del acta, `save`
    /// no lo toca: la ingesta del calendario no lo pisa.
    func clock(of match: MatchID) async throws -> MatchClock

    /// Escribe el reloj del partido. **Una marca que ya tiene hora no se pisa** (`D-168`), tampoco si dos móviles
    /// llegan a la vez.
    func saveClock(_ clock: MatchClock, for match: MatchID) async throws
}

/// Puerto de salida de `IngestionRun` (§4.3): **el registro de las pasadas**.
///
/// # Es el único de F5 con un ciclo de vida propio
///
/// Los otros cuatro se usan **dentro** del ámbito de la pasada. Éste no puede:
/// la pasada es una transacción (`D-83`), así que un registro escrito dentro de
/// ella se desharía con el `rollback` **justo en el caso que más importa** — la
/// pasada que falla, que es la que nadie ve porque no hay usuario delante
/// (§2.3-b). Se escribe en su propio ámbito, después, gane o pierda (`D-85`).
public protocol IngestionRunRepository: Sendable {
    /// Escribe el registro, **por `id`**.
    ///
    /// # Decía "solo inserta", y F10-bis lo enmienda con su argumento
    ///
    /// El texto era: *"una pasada ocurrió o no ocurrió, y reescribir la historia
    /// de una sincronización no significa nada"*. Era bueno **mientras toda fila
    /// naciera acabada**. [D-96] crea la excepción y la crea entera: una fila
    /// `accepted` dice *"todavía no ha ocurrido"*, así que cerrarla no reescribe
    /// ninguna historia — **la termina**.
    ///
    /// Escribir el resultado como fila nueva dejaría **dos versiones de la misma
    /// pasada**, una eternamente abierta y el cliente siguiendo la suya sin
    /// enterarse de que ya hay resultado: el desenlace que
    /// `IngestionRun.closed(as:at:)` describe como el peor posible.
    ///
    /// Lo que **no** cambia es que una pasada acabada no se retoca: lo impide el
    /// Dominio, que solo deja cerrar lo que está abierto (`C-A.6`).
    ///
    /// # Y lo hace cumplir también aquí, porque el Dominio no puede (A-11·H-55)
    ///
    /// `closed(as:)` comprueba que la pasada esté abierta **en la copia que leyó
    /// quien la cierra**. Dos pasadas que adoptan la misma fila —un doble clic, el
    /// cron encima del botón— leen las dos una copia abierta, y con un *upsert*
    /// ciego la segunda pisaba lo que cerró la primera: una fila `failed` de una
    /// pasada cuyos datos estaban escritos. Así que una fila que **ya existe y ya
    /// no está `accepted`** no se toca, y se devuelve `.alreadyClosed` para que
    /// quien llegó tarde escriba **la suya**. La comprobación y la escritura van
    /// en el mismo ámbito, con la fila bloqueada: si no, la carrera se muda de
    /// sitio en vez de desaparecer.
    ///
    /// Solo importa a quien escribe con un `id` que puede existir ya —la pasada
    /// que adopta—; quien estrena `id` recibe siempre `.recorded`, y por eso el
    /// resultado se puede descartar.
    @discardableResult
    func record(_ run: IngestionRun) async throws -> IngestionRunWrite

    /// Las últimas pasadas de una competición, **de la más reciente a la más
    /// antigua**, que es el orden en el que se leen: la pregunta es *"¿qué pasó
    /// la última vez?"*.
    func list(competitionID: CompetitionID, limit: Int) async throws -> [IngestionRun]

    /// **Una página de pasadas**, de una competición o de una temporada (`D-174`), filtrada por estado
    /// (`D-176`) y **ordenada antes de cortar**: por `startedAt`, con el `id` de desempate, para que una página
    /// sea siempre la misma. `total` cuenta todas las que cumplen el filtro, no solo las de la página.
    func page(_ request: IngestionRunPageRequest) async throws -> IngestionRunPageResult

    /// **Borra las que empezaron antes de `limit`**, acabadas o no, de cualquier competición (`D-178`), y
    /// devuelve cuántas. La que empezó justo en `limit` se queda.
    @discardableResult
    func delete(startedBefore limit: Date) async throws -> Int

    /// **La pasada que está pedida y todavía no ha corrido**, si la hay
    /// ([D-96], F10-bis).
    ///
    /// Es lo que permite que la pasada **adopte** en vez de abrir otra fila. Va
    /// por `kind` porque el `202` promete una cosa concreta —el calendario— y las
    /// de clasificación y goleadores que vengan detrás son suyas, no lo que
    /// alguien pidió.
    ///
    /// # Por qué es su propia consulta y no un filtro sobre `list`
    ///
    /// Porque `list` está paginada por definición —*"las últimas N"*— y una fila
    /// aceptada que se quedó abierta hace tres semanas **no está en las últimas
    /// N**. Buscarla con un `limit` sería fijar un número que nada justifica y
    /// fallar en silencio justo en el caso que esto viene a arreglar: el de la
    /// pasada que nadie cerró.
    func findAccepted(
        competitionID: CompetitionID, kind: IngestionKind
    ) async throws -> IngestionRun?

    /// **Las `perKind` últimas pasadas de cada clase**, de cada una de esas
    /// competiciones, por cuándo empezaron (`D-89`, enmienda). Es lo que lee el
    /// estado de la ingesta: la última de cada clase decide, y la anterior dice
    /// qué había antes de una pasada en marcha. Sin orden en el resultado.
    ///
    /// Por clase y no las N últimas a secas: una pasada deja una fila de
    /// clasificación **por jornada**, y treinta jornadas taparían el calendario.
    func recent(competitionIDs: [CompetitionID], perKind: Int) async throws -> [IngestionRun]

    /// Cuándo acabó la última pasada de cada una de esas competiciones, **bien o
    /// mal** (`lastIngestionAt`, `D-89`). La que nunca acabó una no sale.
    func lastFinishedAt(competitionIDs: [CompetitionID]) async throws -> [CompetitionID: Date]

    /// Cuándo acabó la última pasada **del club**, de cualquier competición, bien
    /// o mal: es lo que pone a cero el reloj de los 15 minutos (`D-89`, enmienda).
    /// La tabla es de un solo club por construcción (§6).
    func lastFinishedAt() async throws -> Date?
}

/// Qué hizo `IngestionRunRepository.record` con la fila (A-11·H-55).
public enum IngestionRunWrite: Sendable, Equatable {
    /// Escrita: era nueva, o estaba `accepted` y se ha cerrado.
    case recorded
    /// **No escrita**: esa fila ya la había cerrado otra pasada. Quien llama no
    /// pierde su resultado — lo escribe con un `id` propio.
    case alreadyClosed
}

/// Puerto de salida de `StandingRow` (§4.3, F7).
///
/// # Dos operaciones, y la segunda es la que no se ve venir
///
/// `save` es el *upsert* de siempre. `list(roundID:)` está porque **la columna
/// PREV se calcula comparando con la jornada anterior** (`D-33`): sin poder leer
/// ese *snapshot*, la pasada no tiene con qué rellenarla y la pantalla pintaría
/// *"–"* en toda la temporada.
///
/// # Por qué se lee por jornada y no por competición
///
/// Porque la unidad del modelo es **(jornada, equipo)** y la pregunta que se le
/// hace es siempre *"¿cómo estaba la tabla tras la jornada N?"* — la de la
/// pantalla y la de PREV son la misma. Traerse la competición entera serían 30
/// jornadas × 16 equipos para usar 16 filas.
///
/// # Y no hay `delete`
///
/// Por lo mismo que en el resto de la salida de la ingesta (`D-75`): lo que la
/// fuente deja de publicar no se destruye. Una fila que sobra —un equipo
/// retirado a mitad de liga— deja de aparecer en las jornadas siguientes porque
/// la fuente ya no la manda, no porque alguien la borre.
public protocol StandingRowRepository: Sendable {
    /// La tabla de una jornada, **ordenada por posición**: una clasificación
    /// desordenada no es una clasificación (§5.1).
    func list(roundID: RoundID) async throws -> [StandingRow]

    /// Las filas de **varias jornadas a la vez**, sin orden: la fila de cada
    /// lado de los partidos de una página en una sola consulta (`D-112`, R4.8).
    func list(roundIDs: [RoundID]) async throws -> [StandingRow]

    /// **La última tabla de una competición** (`D-113`): las filas de su jornada
    /// de número más alto que tenga alguna, sin orden; vacía si no hay ninguna. Es
    /// lo que el resumen de la portada necesita, sin leer las de todas las
    /// jornadas (R5.5: leerlas todas costaba la mayor parte del tiempo).
    func latest(competitionID: CompetitionID) async throws -> [StandingRow]

    /// *Upsert* por `id`, igual que sus hermanas de F5: el id lo pone el caso de
    /// uso para que la fila recién escrita entre en los candidatos de la misma
    /// pasada sin releerla.
    func save(_ row: StandingRow) async throws
}

/// Puerto de salida de `LeagueScorer` (§4.3, F8).
///
/// # Tres operaciones, y la tercera **no la tiene ningún otro puerto de ingesta**
///
/// `list` y `save` son lo de siempre. **`retire` borra**, y es la excepción del
/// modelo: `D-75` dice que lo que la fuente deja de publicar no se destruye, y
/// por eso `StandingRowRepository`, `MatchRepository` y `RoundRepository` no
/// tienen `delete`.
///
/// La condición que autoriza la excepción es **"la tabla es estado vigente y no
/// histórico"** (`D-94`), y en toda la salida de la ingesta solo la cumple ésta:
/// una fila de clasificación es la foto de una jornada que ya pasó y sigue siendo
/// verdad; un ranking de goleadores dice *"cómo va la cosa ahora"*, y un goleador
/// que el proveedor dejó de publicar no es un dato viejo identificable — es una
/// fila indistinguible de las buenas dentro de una tabla que afirma ser la de
/// hoy.
///
/// > **Al añadir la séptima salida de la ingesta: si tiene jornada, es histórico
/// > y no se borra.**
///
/// # Por qué se lee por competición y no hay `find`
///
/// Porque la unidad de consumo es **la tabla entera de una competición** —el
/// ranking—, igual que en la clasificación es la de una jornada. Y no hay acceso
/// por id (`D-34`): el `id` existe porque toda tabla tiene PK (§3.5).
public protocol LeagueScorerRepository: Sendable {
    /// El ranking de una competición, **en su orden** (`D-49`, §5.1): puesto
    /// ascendente con los nulos al final, goles descendente como criterio real y
    /// el nombre como desempate estable.
    ///
    /// **Hoy el puesto es nulo siempre** —ninguna de las dos federaciones lo
    /// publica—, así que en la práctica ordena por goles y nombre. El orden se
    /// escribe entero igualmente: el día que una fuente lo publique, `D-49` dice
    /// que se respeta el suyo, y esa regla no puede vivir en el llamante.
    func list(competitionID: CompetitionID) async throws -> [LeagueScorer]

    /// *Upsert* por `id`, igual que sus hermanas: el id lo pone el caso de uso
    /// para que la fila recién escrita entre en los candidatos de la misma pasada
    /// sin releerla.
    func save(_ scorer: LeagueScorer) async throws

    /// **Retira los que el proveedor dejó de publicar** (`D-94`): borra las filas
    /// de **esta competición** que no lleven la marca de esta pasada.
    ///
    /// Devuelve cuántas borró, porque ese número va al registro (`D-85`) y es el
    /// que delata una pasada que en vez de limpiar ha vaciado.
    ///
    /// # Las dos mitades del filtro son igual de obligatorias
    ///
    /// Sin `keepingMark` esto vacía la competición. **Y sin `competitionID` esto
    /// vacía el club entero** — que es la clase de fallo que no da error, se lleva
    /// los datos y solo se nota al mirar la pantalla equivocada. Van juntas en la
    /// firma para que no se pueda llamar con una sola.
    ///
    /// # Es "distinto de", no "anterior a", y eso lo enseñó un test
    ///
    /// La primera versión era `syncedBefore:` con un `<`, que se lee igual de bien
    /// y **es frágil**: hace depender la regla de la resolución del reloj. Dos
    /// pasadas que cayeran en el mismo instante —un reintento rápido, un reloj con
    /// poca resolución— no retirarían nada, porque lo viejo tendría exactamente la
    /// misma marca que lo nuevo. Lo destapó el test de la retirada con
    /// `TickingClock`, cuya primera lectura es el instante de partida.
    ///
    /// Lo que se quiere decir no es *"lo anterior"* sino **"lo que esta pasada no
    /// ha tocado"**, y eso se expresa exacto: marca distinta de la mía. Incluye
    /// las filas **sin marca**, que son las que ninguna pasada ha confirmado —
    /// dejarlas fuera las haría inmortales.
    ///
    /// # Y por qué la marca y no la resta de conjuntos
    ///
    /// Comparar *"lo que había"* contra *"lo que vino"* en memoria da el mismo
    /// resultado y obliga a releer la tabla entera. La marca lo resuelve en el
    /// `WHERE`, y sobre todo **es correcta si la pasada se interrumpe**: todo
    /// ocurre dentro de la transacción de `D-83`, así que o se escriben las nuevas
    /// y se retiran las viejas, o no pasa ninguna de las dos cosas. Con la
    /// variante ingenua —*"borro todo y vuelvo a insertar"*— una caída a mitad
    /// dejaría la tabla vacía; aquí eso no es representable.
    @discardableResult
    func retire(competitionID: CompetitionID, keepingMark: Date) async throws -> Int
}

/// Lo que se pide a `IngestionRunRepository.page` (`D-174`, `D-176`).
public struct IngestionRunPageRequest: Equatable, Sendable {
    /// El ámbito: la competición, la temporada o las dos (la competición dentro de la temporada).
    public var competitionID: CompetitionID?
    public var seasonID: SeasonID?
    /// Qué estado; nulo, todos.
    public var filter: IngestionRunFilter?
    /// Los motivos que dejan una pasada «Con avisos» (`IngestionMessageBook.attentionReasons`): el
    /// repositorio filtra con ellos, pero no los decide.
    public var attention: Set<IngestionSkip.Reason>
    /// De la más antigua a la más nueva; si no, al revés.
    public var ascending: Bool
    public var page: Int
    public var perPage: Int

    public init(
        competitionID: CompetitionID? = nil, seasonID: SeasonID? = nil, filter: IngestionRunFilter? = nil,
        attention: Set<IngestionSkip.Reason> = [], ascending: Bool = false, page: Int = 1, perPage: Int = 25
    ) {
        self.competitionID = competitionID
        self.seasonID = seasonID
        self.filter = filter
        self.attention = attention
        self.ascending = ascending
        self.page = page
        self.perPage = perPage
    }
}

public struct IngestionRunPageResult: Equatable, Sendable {
    public let runs: [IngestionRun]
    public let total: Int

    public init(runs: [IngestionRun], total: Int) {
        self.runs = runs
        self.total = total
    }
}
