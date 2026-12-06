public import struct Foundation.Date

/// Errores de invariante del Dominio.
///
/// El Dominio **no conoce HTTP**: no hay códigos de estado aquí. Traducir a
/// RFC 7807 es tarea del adaptador primario (§5.4).
public enum DomainError: Error, Equatable, Sendable {
    /// Un valor no cumple la invariante de su *Value Object* (§4.1).
    ///
    /// El adaptador lo traduce a **422**: el cuerpo llegó bien formado pero dice
    /// algo que el dominio no admite.
    case invalidValue(field: String, reason: String)

    /// El equipo **no es propio**, y un rival no tiene plantilla (§3.7): no hay de
    /// dónde sacarla. **422**: el equipo llega en el cuerpo, no en la ruta.
    case teamNotOwn(team: String)

    /// La temporada está **archivada**, y es de solo lectura entera (R6.3): no se
    /// da de alta, se corrige, se da de baja, se cambia la foto ni se sincroniza.
    /// **422**, como una regla que el valor no cumple en este momento.
    case seasonArchived(label: String)

    /// La temporada **ya terminó**: se ve, pero no se cambia, como la archivada
    /// (decisión 4 de R6.14; `SEASON_ENDED`, decisión 3 de R6.17). **422**.
    case seasonEnded(label: String)

    /// El alta en la plantilla de un equipo que **no está inscrito** en esa
    /// temporada (decisión 3 de R6.11). **422** con `TEAM_NOT_REGISTERED`
    /// (decisión 2 de R6.17): el equipo y la temporada existen, y lo que falla es
    /// la regla. Leer la inscripción que no existe sigue siendo el 404 de
    /// `ApplicationError.teamNotRegistered`.
    case teamNotRegistered(team: String, season: String)

    /// La plantilla solo se sincroniza **en la temporada en curso** (decisión 1 de
    /// R6.14, enmienda a `D-120`): la ficha de equipo de la federación es la de
    /// hoy. **422**, como la archivada.
    case seasonNotCurrent(label: String)

    /// El equipo de un apunte del acta **no es propio o no juega ese partido**
    /// (`D-128`): las cifras de un equipo se cuentan por el equipo del apunte.
    /// **422** con `TEAM_NOT_IN_MATCH`: el equipo llega en el cuerpo.
    case teamNotInMatch(team: String)

    /// El jugador de un apunte del acta **no es del club en la temporada del
    /// partido** (`D-128`). **422** con `PLAYER_NOT_IN_SEASON`.
    case playerNotInSeason(player: String)

    /// Algo que solo se apunta **desde dos horas antes de la hora de comienzo**:
    /// «Jugado», un gol o una tarjeta (`D-133`, punto 4; `D-164`). **422** con
    /// `MATCH_NOT_STARTED`.
    case matchNotStarted

    /// Un gol o una tarjeta nuevos **con el acta ya cargada**: son los que trajo
    /// (`D-137`). **422** con `MATCH_REPORT_LOADED`.
    case matchReportLoaded

    /// Cambiar o borrar **lo que trajo el acta** en un gol o una tarjeta (`D-135`,
    /// punto 6; `D-136`, punto 4; `D-137`). Lleva el campo, o `id` al borrar.
    /// **422** con `LOCKED_BY_MATCH_REPORT`.
    case lockedByMatchReport(field: String)

    /// Un cambio de estado de la convocatoria que no es «Convocado sin minutos» ↔
    /// «Jugado» (`D-134`, punto 3): lo demás es borrar y volver a apuntar. **422**
    /// con `STATUS_CHANGE_NOT_ALLOWED`.
    case statusChangeNotAllowed(from: String, to: String)

    /// Una segunda amarilla con una **amarilla suelta** del jugador en el partido,
    /// que quedaría dentro de la expulsión y no acumula (`D-45`, `D-10`): hay que
    /// borrarla antes. **422** con `LOOSE_YELLOW_EXISTS`.
    case looseYellowExists

    /// El campo dejó de ser editable porque la entidad ya se sincronizó (`D-22`).
    ///
    /// **No es lo mismo que `invalidValue`, y por eso es un caso aparte**: el
    /// valor puede ser perfectamente válido —lo que no es válido es el
    /// *momento*—. El adaptador lo traducirá a **409**, no a 422 (§5.4).
    case notEditableAfterSync(field: String)

    /// La coordenada de la competición sigue siendo válida pero **ya no apunta a
    /// esta competición** (`D-84`): la fuente devuelve un calendario de otra.
    ///
    /// No es un dato mal formado ni una invariante rota por el usuario: es la
    /// constatación de que el proveedor ignora el parámetro `temporada` (`D-84` enmendada).
    case federationSourceMismatch(expected: String, found: String)

    /// El calendario que llega es de **otra temporada** (`D-91`): la mediana de
    /// sus fechas cae fuera de la ventana de la `Season`.
    ///
    /// Hermano del anterior y por el mismo motivo —el proveedor no falla, sirve
    /// otra cosa— pero con la **evidencia distinta**: aquél compara el nombre de
    /// la competición, que es idéntico entre temporadas ([Anexo RFFM §F.17]), y
    /// éste las fechas, que son lo único que no puede ser eco (§F.16).
    ///
    /// Lleva la fecha **sin formatear**: el Dominio no conoce la zona horaria ni
    /// el idioma del que va a leer el problema (§5.4).
    case federationSeasonMismatch(seasonLabel: String, calendarMedian: Date)

    /// El equipo ya está enganchado a **otro** `codigo_equipo` **en esta
    /// competición** (`D-67`, F10; por competición desde `D-101`). En otra
    /// competición o en otra temporada, otro código no es conflicto: el número
    /// es la plaza de la federación, no el equipo del club.
    ///
    /// Hermano de `notEditableAfterSync` —los dos son **409**, los dos dicen que
    /// el momento es el problema y no el valor— pero con una diferencia que el
    /// *spec* subraya: **éste tiene salida**. Se engancha otro equipo, o se
    /// corrige la URL antes de confirmar.
    ///
    /// Lleva los dos códigos porque sin ellos el problema no se puede depurar:
    /// *"ya está enganchado"* no dice a qué, y el administrador tiene doce
    /// equipos.
    case alreadyLinkedToFederation(existing: String, incoming: String)

    /// Ese `codigo_equipo` **ya es de otro equipo** (`D-67`, `C-E.10`).
    ///
    /// Es la **tercera** causa del 409 que el *spec* declara para el enganche
    /// —*"El equipo ya está emparejado con otro grupo, **ese
    /// `federationTeamId` ya pertenece a otro equipo**, o la identidad no
    /// cuadra"*— y la que nadie levantaba: hasta `C-E.10` llegaba a Postgres y
    /// volvía como un `23505` dentro de un **500**, con el SQL en crudo.
    ///
    /// # Por qué ocurre, y por qué no es un caso raro
    ///
    /// Es el desenlace **normal** de enganchar tarde. Por [D-66] la ingesta no
    /// crea equipos propios, así que el equipo del club que nadie enganchó antes
    /// de la primera pasada **ya existe como rival**, con su código. Enganchar
    /// entonces el equipo propio a ese mismo código choca contra
    /// `uq:teams.federation_team_id`. Desde `D-101` hay un segundo caso: otro
    /// equipo **propio** con ese código en la misma competición, que choca
    /// contra `uq_team_registrations_code`. Medido contra la base de trabajo el
    /// 2026-09-24: los **16** equipos del grupo estaban ya escritos como rivales.
    ///
    /// **Lo que este error NO hace es fundir las dos filas**: eso es §9.5 y está
    /// **sin diseñar**. Lo que hace es decirlo con el código que el contrato
    /// declara y con el `id` del que lo tiene, que es lo que permite ir a
    /// `/ownership` (`D-20`) o corregir el código elegido.
    case federationTeamIDTaken(code: String, owner: String)

    /// El `ownTeamFederationId` del enganche **no es de ninguno de los equipos
    /// del calendario** que se acaba de descargar (A-12·H-74).
    ///
    /// # Por qué hace falta, si la web no deja elegir otra cosa
    ///
    /// Porque la web es una puerta y el contrato es el *endpoint*. `D-67` hizo el
    /// código obligatorio para que el equipo propio **no naciera rival**, y con un
    /// código que no está en el grupo nace exactamente así: la primera pasada no
    /// lo encuentra en ningún partido y da de alta a los dieciséis como rivales,
    /// el propio incluido. Deshacerlo es `/ownership` **más una fusión** (§9.5,
    /// sin diseñar). Medido contra la RFFM real: un código inventado daba **202**,
    /// 240 partidos escritos y ninguno del equipo propio.
    ///
    /// Lleva el código y el grupo, que es lo que hay que mirar para corregirlo.
    case ownTeamNotInCalendar(code: String, federationGroupID: String)

    /// La URL de calendario que han pegado **no es de esta federación, o no se
    /// puede leer** (`D-97`, `D-22`, F10).
    ///
    /// # Por qué el Dominio tiene un error sobre una URL que no conoce
    ///
    /// Porque no la conoce, justamente. El *host* de la RFFM, sus nombres de
    /// parámetro y su catálogo de `tipojuego` son del **universo de datos de esa
    /// federación**, y ese universo no sale del adaptador (`D-97`). Lo que sale
    /// es esto: la única forma del problema que un caso de uso puede entender
    /// sin saber con qué federación está hablando.
    ///
    /// Es hermano de `invalidValue` pero **no es él**, y la diferencia es la que
    /// decide el código HTTP: un `invalidValue` es un **campo** del modelo que
    /// dice algo inadmisible; esto es **el sobre** del que tenían que salir los
    /// cuatro parámetros de la coordenada. Cuando el sobre no se puede abrir no
    /// hay ningún valor que juzgar.
    ///
    /// Lleva la URL y el motivo por separado: el motivo lo escribe el adaptador
    /// —es lo único que sabe por qué— y la URL la necesita el administrador, que
    /// tiene doce equipos y acaba de pegar una de doce pestañas.
    case unreadableFederationURL(url: String, reason: String)

    /// **El equipo y la competición no son de la misma identidad** (`D-58`,
    /// `D-66`, §3.2, F10 · `C-C.15`).
    ///
    /// §3.2 declara que `Competition.age_category` usa el mismo enumerado que
    /// `Team.category` *"lo que permite **validar** que un equipo solo participe
    /// en una competición de su edad, de su modalidad y de su género"*, y
    /// `D-58` lo remacha: *"la validación se amplía por tercera vez"*.
    ///
    /// # Qué pasa si no se levanta
    ///
    /// Que el Cadete A queda enganchado a una competición **juvenil** y la
    /// ingesta hereda `juvenil` a cada equipo que cree desde ella (`D-07`). Con
    /// `category` en la clave única de `Team` (§3.5), el choque llega **después
    /// y en otro sitio**: es lo que `D-58` llama *"no degrada, colisiona"*.
    ///
    /// # Las dos ternas enteras, y no cuál falla
    ///
    /// Quien lo lee es un administrador mirando dos rótulos. Con los dos lados
    /// delante, la pantalla puede decir *"tu equipo es cadete y esta competición
    /// es juvenil"* sin preguntar otra vez — que es el mismo criterio con el que
    /// el `/preview` no lleva campo de diagnóstico (`C-C.4`).
    case competitionIdentityMismatch(team: String, competition: String)
}
