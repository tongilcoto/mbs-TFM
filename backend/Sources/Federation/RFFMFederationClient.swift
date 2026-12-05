public import protocol Application.FederationClient
public import struct Application.FederationCalendar
public import struct Application.FederationCoordinate
public import struct Application.FederationStanding
public import struct Application.FederationScorerTable
public import struct Application.FederationTeamRoster
public import struct Application.FederationMatchReport
public import struct Application.FederationMatchQuery
public import struct Application.FederationMatchCandidate
public import enum Application.FederationPlayerMatch
import enum Application.FederationPlayerMatching
import enum Domain.DomainError

/// El adaptador de la RFFM: implementa el puerto `FederationClient` (§4.3).
///
/// Son cuatro líneas, y esa es la señal de que las fronteras están bien puestas:
/// **traer** es del transporte, **interpretar** es del parser, y esto solo dice
/// *qué* se pide y *en qué orden* — que es lo único específico de la federación
/// que queda una vez separadas las otras dos.
///
/// # Sin estado, por diseño
///
/// Un `struct` con una sola dependencia inmutable. La implementación previa de la
/// app iOS guardaba entre llamadas la temporada y la categoría de la anterior
/// (Plan §7.2): en un backend multi-tenant, donde el mismo cliente sirve a clubes
/// distintos a la vez, eso es una fuga esperando a ocurrir. Aquí no hay nada que
/// filtrar porque no hay nada que recordar.
public struct RFFMFederationClient: FederationClient {
    private let transport: any FederationTransport
    /// Interna y no privada: la raíz de composición tiene un test que mira que
    /// el adaptador de producción se monta con la dirección del entorno (`R0.8`).
    let endpoints: RFFMEndpoints

    /// - Parameter endpoints: dónde está la RFFM. La de verdad salvo que la raíz
    ///   de composición diga otra cosa (`RFFM_BASE_URL`, `R0.8`).
    public init(transport: any FederationTransport, endpoints: RFFMEndpoints = RFFMEndpoints()) {
        self.transport = transport
        self.endpoints = endpoints
    }

    /// Una petición, el calendario entero (§5.6, [Anexo RFFM §F.1]).
    ///
    /// **No persiste ni empareja nada**: eso es F3 y F4. Lo que sale de aquí es lo
    /// que la fuente dijo, con sus huecos intactos — que es la materia prima sobre
    /// la que `D-56` decide qué se escribe y qué no.
    public func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        let page = try await transport.get(endpoints.calendar(for: coordinate))
        return try RFFMCalendarParser.parse(page)
    }

    /// La clasificación tras una jornada (F7, [Anexo RFFM §F.8]).
    ///
    /// Las mismas cuatro líneas y por el mismo motivo que arriba: traer es del
    /// transporte, interpretar es del parser. Lo único propio de la federación
    /// que queda aquí es **que la jornada viaja en la URL** y no en la coordenada.
    ///
    /// **Y no decide si la respuesta sirve.** La RFFM la sirve histórica, así que
    /// pedir la jornada 9 dos años después funciona; la FCF ignorará el parámetro
    /// y devolverá la vigente. Esa diferencia es `providesRoundStandings`
    /// (`D-55`), la mira el caso de uso, y un adaptador que intentara arreglarla
    /// aquí estaría mintiendo sobre lo que su fuente dio.
    public func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        let body = try await transport.get(
            endpoints.standings(for: coordinate, round: round))
        return try RFFMStandingsParser.parse(body)
    }

    /// El ranking de goleadores (F8, [Anexo RFFM §F.19]).
    ///
    /// Las mismas cuatro líneas que sus dos hermanas, y lo único propio de la
    /// federación que queda aquí es **que no hay jornada que pasar**: los
    /// goleadores son estado vigente único (§3.2), así que la coordenada basta.
    ///
    /// **Y no decide si la respuesta sirve.** Si el `null` llega —par de códigos
    /// que no casa— sube como `coordinateNotFound` y no como ranking vacío, que
    /// es el error más caro que este método podría cometer: `D-48` dice que hay
    /// federaciones que **no publican** goleadores, así que una lista vacía es un
    /// dato perfectamente creíble y aquí sería perfectamente falso.
    public func fetchScorers(
        _ coordinate: FederationCoordinate
    ) async throws -> FederationScorerTable {
        let body = try await transport.get(endpoints.scorers(for: coordinate))
        return try RFFMScorersParser.parse(body)
    }

    /// La plantilla del equipo, de su ficha ([D-120], R6.14). Las mismas líneas que
    /// sus hermanas: traer es del transporte, leer es del parser.
    public func fetchTeamRoster(federationTeamID: String) async throws -> FederationTeamRoster {
        let page = try await transport.get(endpoints.teamSheet(federationTeamID: federationTeamID))
        return try RFFMTeamSheetParser.parse(page)
    }

    /// El acta de un partido (`D-125`, R7.11). Las mismas líneas que sus hermanas: traer es del transporte, leer y
    /// traducir los códigos es del parser (`D-131`).
    public func fetchMatchReport(federationMatchID: String) async throws -> FederationMatchReport {
        let page = try await transport.get(endpoints.matchReport(federationMatchID: federationMatchID))
        return try RFFMMatchReportParser.parse(page)
    }

    /// **La RFFM casa primero por su código** (`D-126`): es el mismo en la ficha y en el acta, y dura entre
    /// temporadas (medido en R7.1: en las 631 coincidencias de código, coincide también el nombre). Si no casa,
    /// por el nombre.
    public func matchPlayers(
        _ published: [FederationMatchQuery], against ours: [FederationMatchCandidate]
    ) -> [FederationPlayerMatch] {
        FederationPlayerMatching.byCodeThenName(published, against: ours)
    }

    /// **El ranking de la RFFM se casa solo por el código** (`D-157`, `codigo_jugador`):
    /// lleva el mismo que la ficha y el acta, y está lleno de rivales, así que por el
    /// nombre no.
    public func matchLeagueScorers(
        _ published: [FederationMatchQuery], against ours: [FederationMatchCandidate]
    ) -> [FederationPlayerMatch] {
        FederationPlayerMatching.byCodeOnly(published, against: ours)
    }

    /// La **inversa**: la coordenada que hay dentro de la URL pegada (F10, [D-97]).
    ///
    /// Las mismas cuatro líneas que sus tres hermanas —aquí, una— y por el mismo
    /// motivo: **dónde vive cada cosa en la RFFM es de `RFFMEndpoints`**, que es
    /// el único sitio donde se escriben sus URLs. Lo propio de este método es que
    /// es **la única operación del puerto que no habla con la fuente**: entender
    /// la propia URL es parseo, no una pregunta.
    ///
    /// **Y es lo que permite que el caso de uso del enganche no sepa de qué
    /// federación es la URL que le han pegado**: llega hasta aquí por
    /// club → `Club.federation` → `FederationClientProvider`, con `any
    /// FederationClient` delante y nada más.
    public func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        do {
            return try RFFMEndpoints.coordinate(fromCalendarURL: url)
        } catch let error as RFFMURLError {
            // **Lo que no es de este universo, no sale de este adaptador**
            // (`C-B.2`, [D-97]). El *host* de la RFFM y sus nombres de parámetro
            // son conocimiento suyo; lo que el llamante puede entender —sin saber
            // con qué federación habla— es que lo que pegaron no se puede leer.
            //
            // Sin esto, un `RFFMURLError` cruza la frontera HTTP sin que nadie
            // lo conozca y `ProblemMiddleware` lo sirve por su rama final:
            // **500**, *"un fallo nuestro"*, cuando lo que hay es un
            // administrador que se equivocó de pestaña.
            throw DomainError.unreadableFederationURL(url: url, reason: error.reason)
        }
    }
}
