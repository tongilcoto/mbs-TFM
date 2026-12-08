/// Fallos de orquestación, distintos de los de invariante (`DomainError`).
///
/// Como el Dominio, **no conoce HTTP**: la traducción a RFC 7807 la hace el
/// adaptador primario (§5.4).
public enum ApplicationError: Error, Equatable, Sendable {
    /// El *schema* del tenant existe pero no tiene club dentro. Es un fallo de
    /// **provisión** (§6.3), no un 404 de negocio.
    case tenantNotProvisioned(slug: String)

    /// La pasada de ingesta se lanzó sobre una competición que no está. No es un
    /// 404 del BFF: quien la lanza es el job (§2.3-b), con un id que sacó de la
    /// propia base — así que esto significa que alguien la borró entre medias.
    case competitionNotFound(id: String)

    /// La competición apunta a una temporada que no está. Es integridad rota:
    /// la FK lo impide, así que solo puede venir de un *schema* a medio migrar.
    case seasonNotFound(id: String)

    /// El recorrido se pidió sobre una temporada que este club no tiene.
    ///
    /// **No es `seasonNotFound`, y la diferencia es quién puso el id.** Aquél lo
    /// pone la FK de una competición y significa *schema* roto → 500. Éste lo
    /// pone quien llama —el `--season` del job o el cuerpo del disparador— y
    /// significa que ese id no existe aquí → 404.
    ///
    /// Que sean dos y no uno es la lección de `D-84` aplicada a nuestro propio
    /// código: lo que **no** puede hacer un id desconocido es caer a la temporada
    /// vigente y sincronizar otra cosa con cara de éxito.
    case unknownSeason(id: String)

    /// El club declara una federación que **está en el catálogo pero todavía no
    /// tiene adaptador** (`D-17`): hoy, la FCF hasta F9.
    ///
    /// No es un fallo de la pasada —no llega a haber pasada— y por eso no deja
    /// fila en `ingestion_runs`: es un club que aún no se puede sincronizar.
    case federationAdapterMissing(federation: String)

    /// **La federación del club no publica las plantillas** (`D-120`, R6.14): su
    /// capacidad `providesTeamRoster` es falsa, y la plantilla se hace a mano. 422.
    case federationRosterUnavailable(federation: String)

    /// **El equipo no está enganchado a la federación en esa temporada** (R6.14):
    /// ninguna fila de su inscripción tiene código, así que no hay ficha que pedir
    /// (`D-101`). 422.
    case teamNotLinked(team: String, season: String)

    /// **El equipo que designa la ruta no existe** (F10, `C-E.6` → **404**).
    ///
    /// Lo estrena el enganche, que es el primer caso de uso que llega a un equipo
    /// **por su id**: `/v1/teams/{id}/federation-link` (`D-67`). Hasta aquí la
    /// ingesta solo cargaba la lista entera para emparejar (§3.7), así que
    /// *"ese equipo no está"* no era una situación que nadie pudiera provocar.
    ///
    /// Es 404 y no 500, al revés que `tenantNotProvisioned`: el id lo puso quien
    /// llama, así que es un dato suyo que no existe, no un *schema* roto. Mismo
    /// criterio que `unknownSeason`.
    case teamNotFound(id: String)

    /// **El equipo y la temporada existen, pero el equipo no está inscrito en
    /// ella** (`GET /v1/teams/{id}/registrations/{seasonId}`, R4.5). Un rival
    /// nunca lo está (`D-68`). 404 como los otros dos, pero con su propio código:
    /// la ficha del backoffice lo enseña como «no jugó esa temporada», no como
    /// «no se ha encontrado».
    case teamNotRegistered(team: String, season: String)

    /// La jornada no existe en el club (`GET /v1/rounds/{id}`, R4.6). 404: el id
    /// lo puso quien llama, como `teamNotFound`.
    case roundNotFound(id: String)

    /// El jugador que designa la ruta no existe, o está dado de baja (R6.6). 404:
    /// el id lo puso quien llama, como `teamNotFound`.
    case playerNotFound(id: String)

    /// Una fila sin su perfil (R6.6). **500**: la FK es `RESTRICT` y no deja borrar
    /// un perfil con filas, así que es la base rota, como `seasonNotFound`.
    case playerProfileMissing(player: String)

    /// Algo que el **cuerpo** nombra no existe en el club: el equipo, la temporada
    /// o el perfil del alta (R6.6). **422 y no 404**: la ruta sí existe; lo que no
    /// existe es un dato del cuerpo (§5.1).
    case referenceNotFound(field: String, id: String)

    /// Ese dorsal ya lo tiene otro jugador del mismo equipo y temporada (`D-118`).
    /// 409, **solo con su código**: quién lo tiene lo sabe la web (R6.4).
    case shirtNumberTaken(number: Int)

    /// El perfil ya tiene fila en esa temporada (`D-121`). 409, solo con su código.
    case playerAlreadyInRoster(profile: String, season: String)

    /// El partido que designa la ruta o el ámbito no existe, **o no tiene acta**: es
    /// entre dos rivales (`D-130`, R7.6). 404: el id lo puso quien llama.
    case matchNotFound(id: String)

    /// La convocatoria que designa la ruta no existe, o está borrada (R7.6). 404.
    case appearanceNotFound(id: String)

    /// El gol que designa la ruta no existe, o está borrado (R7.7). 404.
    case goalNotFound(id: String)

    /// La tarjeta que designa la ruta no existe, o está borrada (R7.8). 404.
    case cardNotFound(id: String)

    /// El cambio del directo que designa la ruta no existe, o está deshecho (AD.4a). 404.
    case substitutionNotFound(id: String)

    /// La ausencia que designa la ruta no existe, o está borrada (R8.6). 404.
    case absenceNotFound(id: String)

    /// Ese jugador ya tiene una ausencia **de ese tipo sin vuelta real** (`D-39`). 409,
    /// solo con su código: darle de alta es corregirla.
    case absenceAlreadyOpen(player: String, type: String)

    /// **El id que pone el móvil ya es de otro evento** (`D-173`, enmienda a `D-165`): mismo id, pero otro partido u
    /// otro equipo —u otro jugador, en tarjetas y convocatorias—. No es un reenvío, es un choque. 409.
    case idAlreadyUsed(id: String)

    /// Ese jugador ya tiene una tarjeta **de ese tipo** en ese partido (§3.5, `D-45`).
    /// 409, solo con su código.
    case cardAlreadyRecorded(player: String, type: String)

    /// Ese jugador ya tiene convocatoria en ese partido (§3.5, R7.6). 409, solo con
    /// su código: corregirla es el `PATCH`.
    case playerAlreadyConvoked(player: String, match: String)

    /// **La fuente no publicó etiqueta de temporada y hay que crear una**
    /// (F10, `C-C.8` → **400**).
    ///
    /// No es validación por validar: **`Season.label` deriva la ventana de
    /// fechas** que la guarda de `D-91` usa como evidencia (§3.2). Una temporada
    /// rotulada a ojo acepta cualquier calendario o rechaza todos, así que
    /// inventarla no degrada el rótulo — desarma la comprobación de al lado.
    ///
    /// El sobre no promete la etiqueta desde F6-bis (H-08): la FCF no la publica
    /// y en la RFFM es el eco de nuestro propio parámetro ([Anexo RFFM §F.16]).
    /// Por eso el cuerpo del enganche la lleva; cuando tampoco viene ahí, la
    /// salida es dar de alta la temporada antes (`POST /v1/seasons`) — que es lo
    /// mismo que dice `seed-competition` desde F6.
    case seasonLabelUnavailable(federationSeasonID: String)

    /// **La pasada encontró una temporada sin código de la federación** (`D-106`).
    ///
    /// Desde `D-106` una temporada puede nacer sin código, y el primer enganche
    /// se lo pone. Una competición solo nace en un enganche, así que esto no
    /// debería pasar: si pasa, es un dato inconsistente —una competición
    /// sembrada a mano sobre una temporada sin código—, y la pasada **falla
    /// diciéndolo** en vez de llamar a la federación sin él. Lleva la etiqueta,
    /// que es lo que el administrador reconoce.
    case seasonWithoutFederationCode(label: String)

    /// **Ya hay una temporada con esa etiqueta o con ese código** (`createSeason`,
    /// R2.7 → **409** `SEASON_ALREADY_EXISTS`). También si está archivada: no se
    /// enseña, pero lo que la identifica sigue ocupado. Lleva el campo que choca y
    /// su valor, que es la forma `campo: motivo` del `detail`.
    case seasonAlreadyExists(field: String, value: String)

    /// **La temporada del club con la etiqueta de la URL ya tiene otro código**
    /// (`D-106`, punto 4 → **409** `SEASON_ALREADY_LINKED`), en el enganche y en su
    /// `/preview`. No se pisa: o la URL es de otra temporada, o la del club se
    /// enganchó con otra cosa. Distinto de `federationSeasonMismatch`, que es la
    /// guarda de fechas de `D-91`.
    case seasonAlreadyLinked(label: String, existing: String, incoming: String)

    /// **El equipo ya está inscrito en esa temporada** (`createTeam`, `D-107` →
    /// **409** `TEAM_ALREADY_REGISTERED`). Que exista en otra temporada no es
    /// conflicto: se inscribe. Lleva los dos `id`, que es lo que hace falta para ir
    /// a mirarlo.
    case teamAlreadyRegistered(team: String, season: String)

    /// **La base no responde** (H-23, `D-86` enmendada).
    ///
    /// No es el fallo de una competición: es el fallo del sitio donde se apuntan
    /// los fallos. `D-86` continúa el recorrido *"solo cuando el fallo deja
    /// constancia"*, y con la base caída no la deja — así que este error es la
    /// señal de que **no se continúa**.
    ///
    /// Se distingue de los demás **preguntándole a la base**, no clasificando el
    /// error que llegó: un `PSQLError` de conexión, un *pool* agotado y un relevo
    /// del *pooler* (§6.4) llegan de formas distintas, y una lista de códigos
    /// sería una premisa sobre un sistema ajeno — que es lo que `D-84` enseñó a
    /// no heredar.
    case databaseUnavailable

    /// **La pasada se escribió y no se pudo apuntar** (H-24).
    ///
    /// El ámbito 2 comprometió —los datos están, `last_synced_at` está puesto— y
    /// el ámbito 3 falló. Lo que **no** se hace entonces es registrar la pasada
    /// como fallida: sería escribir una mentira sobre unos datos que sí están, y
    /// dejar tres testigos contradiciéndose. Se lanza esto, que dice exactamente
    /// lo que pasó.
    case runNotRecorded(competitionID: String, reason: String)
}
