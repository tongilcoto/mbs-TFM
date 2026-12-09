public import struct Application.FederationCoordinate
import Foundation
public import enum Domain.Modality

/// Dónde vive cada cosa en la RFFM ([Anexo RFFM §F.1], §F.7).
///
/// **Un sitio y solo uno donde se escriben estas URLs.** El anexo insiste en que
/// los nombres de parámetro no se supongan: el del calendario es `grupo` y no
/// `codgrupo`, y `idGroup` —el de la clasificación— es **el único en *camelCase***
/// de toda la API. Tenerlos dispersos por el adaptador es pedir que alguien
/// "corrija" uno por simetría.
///
/// # La dirección de la RFFM, configurable (`R0.8` del plan del backoffice)
///
/// Lo que va detrás de cada ruta es de aquí; **dónde está la RFFM**, no siempre:
/// los escenarios del backoffice ponen una federación falsa en su sitio, con las
/// respuestas grabadas, para no depender de internet ni de los datos del día.
/// Por eso las rutas cuelgan de `baseURL`, que por defecto es la de verdad.
///
/// **Solo cambia lo que se pide, no lo que se lee.** La URL que pega el
/// administrador sigue siendo de la RFFM real —`coordinate(fromCalendarURL:)`
/// comprueba su *host* contra `rffm.es`—: la federación falsa sustituye a la
/// fuente, no a la barra de direcciones del administrador.
public struct RFFMEndpoints: Sendable, Equatable {
    public static let defaultBaseURL = "https://www.rffm.es"

    /// Dónde está la RFFM: la de verdad, o la que diga quien monta el adaptador.
    public let baseURL: String

    public init(baseURL: String = Self.defaultBaseURL) {
        self.baseURL = baseURL
    }

    /// La dirección, leída de **`RFFM_BASE_URL`**. Lleva el nombre de la RFFM y no
    /// uno genérico porque cada adaptador es dueño de sus direcciones (`D-97`): la
    /// federación que venga traerá la suya.
    ///
    /// Sin la variable, o vacía, la de verdad: **lo de siempre no cambia**.
    public init(environment: [String: String]) {
        guard var value = environment["RFFM_BASE_URL"], !value.isEmpty else {
            self.init()
            return
        }
        if value.hasSuffix("/") { value.removeLast() }
        self.init(baseURL: value)
    }

    /// El calendario completo de un grupo: **una sola petición** (§5.6).
    ///
    /// Los cuatro parámetros de §F.1 son **jerárquicos y descompuestos**, no un
    /// identificador opaco. Tres salen de la coordenada del modelo (`D-74`) y el
    /// `tipojuego` se deriva de la modalidad, que no se almacena (§3.2, `D-07`).
    public func calendar(for coordinate: FederationCoordinate) -> String {
        "\(baseURL)/competicion/calendario?" + Self.query([
            ("temporada", coordinate.federationSeasonID),
            ("tipojuego", RFFMGameType.code(for: coordinate.modality)),
            ("competicion", coordinate.federationCompetitionID),
            ("grupo", coordinate.federationGroupID),
        ])
    }

    /// **La ficha de un equipo** ([D-120], R6.14): su plantilla, entre otras cosas.
    /// El código es el del equipo en la competición, el que guarda la inscripción
    /// (`D-101`); medido en R6.14 que es el mismo que usa esta ruta. Es una página,
    /// como el calendario, con los datos en el `__NEXT_DATA__`.
    public func teamSheet(federationTeamID: String) -> String {
        "\(baseURL)/fichaequipo/\(Self.encoded(federationTeamID))"
    }

    /// **El acta de un partido** (`D-125`, R7.11), con su código en la federación: el `codacta` del calendario, que
    /// el partido guarda como `federation_match_id` (`D-31`). Es una página, con los datos en el `__NEXT_DATA__`.
    ///
    /// Medido en R7.11: responde igual con el código solo que con `temporada`, `competicion` y `grupo` detrás, como
    /// la enlaza la RFFM. La ruta en JSON (`_next/data/<versión>/acta-partido/…`, [Anexo RFFM §F.10]) no se usa: la
    /// versión cambia con cada despliegue de su web.
    public func matchReport(federationMatchID: String) -> String {
        "\(baseURL)/acta-partido/\(Self.encoded(federationMatchID))"
    }

    /// La clasificación **tras una jornada** ([Anexo RFFM §F.8], §F.18).
    ///
    /// # Dos parámetros, y ninguno se parece a los del calendario
    ///
    /// **`idGroup` es el único nombre en *camelCase* de toda la API** —el
    /// calendario usa `grupo`— y esta ruta **no lleva `temporada` ni
    /// `tipojuego`**. No es una simplificación nuestra: es que el grupo ya
    /// determina la competición, y la fuente lo demuestra devolviendo el
    /// `codigo_competicion` que nadie le envió (§F.18).
    ///
    /// Que la coordenada traiga temporada y modalidad y aquí no se usen **no es
    /// un descuido**: el puerto pasa la coordenada entera porque es la unidad que
    /// el modelo tiene, y cada endpoint coge lo suyo. Añadirlos "por simetría"
    /// con el calendario es justo lo que el encabezado de este fichero avisa.
    public func standings(for coordinate: FederationCoordinate, round: Int) -> String {
        "\(baseURL)/api/standings?" + Self.query([("idGroup", coordinate.federationGroupID), ("round", "\(round)")])
    }

    /// El **ranking de goleadores** de la competición ([Anexo RFFM §F.19]).
    ///
    /// # Tercera ruta, tercer juego de nombres — y es el argumento de este fichero
    ///
    /// El calendario usa `grupo` y `competicion` en minúscula; la clasificación,
    /// `idGroup` a secas; ésta, **`idGroup` e `idCompetition`**, los dos en
    /// *camelCase*. Tres rutas de la misma API con tres convenciones: tenerlas
    /// dispersas por el adaptador es pedir que alguien "corrija" una por simetría
    /// con otra.
    ///
    /// # Y aquí `idCompetition` SÍ hace falta, al revés que en la clasificación
    ///
    /// No es una copia de `standings(for:round:)` con un parámetro de más: está
    /// **medido**. Sin `idCompetition`, o con uno que no case con el grupo, la
    /// respuesta es `200` + `null` (§F.19) — los dos son obligatorios y **el par
    /// se valida**. Quien lo quite *"porque en `standings` no está"* convierte
    /// esta ruta en un silencio que se lee como *"esta liga no tiene goleadores"*.
    ///
    /// **Y ese par validado es lo bueno de este endpoint**: es la única ruta
    /// medida de la RFFM donde `D-84` **no** ocurre. El calendario, con una
    /// coordenada equivocada, sirve el de otra competición; `/api/standings`
    /// sirve la del grupo que le pidas. Ésta contesta `null`. El riesgo no
    /// desaparece del todo —copiar **los dos** códigos del año pasado da un par
    /// perfectamente válido—, solo se estrecha; y como la respuesta no trae ni una
    /// fecha, la guarda de temporada de `D-91` **no se puede aplicar aquí**: la
    /// sigue haciendo el calendario.
    ///
    /// Sin `temporada` ni `tipojuego`, igual que la clasificación: el grupo ya los
    /// determina. Que la coordenada los traiga y aquí no se usen no es descuido —
    /// el puerto pasa la coordenada entera porque es la unidad que el modelo
    /// tiene, y cada endpoint coge lo suyo.
    public func scorers(for coordinate: FederationCoordinate) -> String {
        "\(baseURL)/api/scorers?"
            + Self.query([("idGroup", coordinate.federationGroupID), ("idCompetition", coordinate.federationCompetitionID)])
    }

    /// La **inversa**: la coordenada que hay dentro de una URL de calendario.
    ///
    /// # Por qué existe, y por qué no pide los números sueltos
    ///
    /// `D-22` fija la mitigación contra el dígito mal tecleado: **se pega la URL
    /// entera**, porque copiar de la barra de direcciones no admite errata. Una
    /// herramienta que pidiera los cuatro números por separado tiraría esa
    /// mitigación justo donde más cuesta — un dígito cambiado **no da error**,
    /// sincroniza otro calendario en silencio (`D-84`).
    ///
    /// # Y lo que falta se rechaza, no se completa
    ///
    /// Ningún valor por defecto: inventar una `temporada` ausente sería elegir
    /// por el administrador **cuál** de los calendarios reutilizados se ingiere.
    /// ¿Es ésta una URL **de la RFFM**? (`C-B.2`, [D-97].)
    ///
    /// # Se comprueba el *host*, y solo el *host*
    ///
    /// Es lo que el *spec* del enganche pide —*"comprueba que el host
    /// corresponde a la federación del club"*— y lo que de verdad distingue
    /// *"te has equivocado de pestaña"* de *"esta URL está incompleta"*. Que
    /// falte un parámetro ya lo dice `require`, y lo dice mejor.
    ///
    /// **La ruta no entra en la guarda a propósito.** Exigir
    /// `/competicion/calendario` haría que el día que la RFFM mueva su página
    /// —que es lo que la FCF hizo entera en 2026 ([D-74])— el enganche empezara
    /// a decir *"esa URL no es de la RFFM"* sobre una URL que sí lo es. Lo que
    /// pasa con otra ruta del mismo *host* es lo correcto sin guarda ninguna:
    /// no lleva los cuatro parámetros y se rechaza por eso.
    ///
    /// **Ni el esquema ni el `www`**: esta URL se **lee**, nunca se pide —lo que
    /// se pide se construye con `calendar(for:)`—, así que rechazar un `http://`
    /// pegado de una pestaña vieja sería negarse a entender algo que se entiende
    /// perfectamente. El *host* sí, en minúsculas: el DNS no distingue mayúsculas
    /// y quien pega desde el navegador no elige cómo se las devuelve.
    // ── Lo que sale hacia la RFFM (auditoría 003 · H-130) ────────────────────

    /// Los caracteres que van tal cual en un valor: los **no reservados** de RFC 3986. Todo lo demás —`&`, `=`, `#`,
    /// `?`, `/`, `+`, el espacio— se codifica.
    ///
    /// **No se delega en `URLComponents.queryItems`**, que deja pasar `&` y `=` en algunas versiones de Foundation:
    /// el servidor corre en Linux, y lo que importa es que un valor no pueda añadir un parámetro ni cambiar la ruta en
    /// ninguna. Antes, `federationCompetitionId = "1&temporada=999"` pedía **dos** `temporada`.
    static let unreserved = CharacterSet(
        charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")

    static func encoded(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: unreserved) ?? ""
    }

    static func query(_ items: [(name: String, value: String)]) -> String {
        items.map { "\($0.name)=\(encoded($0.value))" }.joined(separator: "&")
    }

    // ── Lo que entra: la URL pegada ─────────────────────────────────────────

    static func isOwnCalendarURL(_ url: String) -> Bool {
        guard let host = URLComponents(string: url)?.host?.lowercased() else { return false }
        return host == "rffm.es" || host == "www.rffm.es"
    }

    public static func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        guard Self.isOwnCalendarURL(url) else {
            throw RFFMURLError.notThisFederation(url: url)
        }
        // **Con `URLComponents`, no a mano** (auditoría 003 · H-131): separa el fragmento —antes, `grupo=7#jornada-3`
        // guardaba `7#jornada-3`, y el `#` se comía la mitad de las URL de clasificación y goleadores— y decodifica
        // cada valor. Un parámetro repetido no se resuelve quedándose con uno: se rechaza.
        var values: [String: String] = [:]
        for item in URLComponents(string: url)?.queryItems ?? [] {
            guard values[item.name] == nil else {
                throw RFFMURLError.repeatedParameter(name: item.name, url: url)
            }
            values[item.name] = item.value ?? ""
        }

        func require(_ name: String) throws -> String {
            guard let value = values[name], !value.isEmpty else {
                throw RFFMURLError.missingParameter(name: name, url: url)
            }
            return value
        }

        let gameType = try require("tipojuego")
        guard let modality = RFFMGameType.modality(for: gameType) else {
            throw RFFMURLError.unknownGameType(gameType)
        }

        return FederationCoordinate(
            federationSeasonID: try require("temporada"),
            federationCompetitionID: try require("competicion"),
            federationGroupID: try require("grupo"),
            modality: modality)
    }
}

/// El `tipojuego` de la RFFM, desde la modalidad de dominio ([Anexo RFFM §F.9]).
///
/// **El `switch` es exhaustivo a propósito**: una modalidad nueva en §3.3 no
/// compila hasta que alguien decida su código, que es el mismo criterio con el que
/// `FederationCode.toContract()` sostiene el catálogo de federaciones.
///
/// > **La correspondencia no sigue el orden del enumerado, y ahí está la trampa:**
/// > `3` es **fútbol sala** y `4` es **fútbol-5**. Escribirlo "por orden" no daría
/// > un 404 — devolvería el calendario de **otra modalidad**, en silencio.
public enum RFFMGameType {
    /// La vuelta del `switch` de abajo, **derivada de él y no tecleada aparte**:
    /// dos tablas a mano se desincronizan, y aquí desincronizarse significa
    /// ingerir la modalidad equivocada sin error.
    public static func modality(for code: String) -> Modality? {
        Modality.allCases.first { Self.code(for: $0) == code }
    }

    public static func code(for modality: Modality) -> String {
        switch modality {
        case .futbol11: "1"
        case .futbol7: "2"
        case .futbolSala: "3"
        case .futbol5: "4"
        case .futbolPlaya: "5"
        }
    }
}


/// Lo que una URL de calendario puede tener mal.
public enum RFFMURLError: Error, CustomStringConvertible, Equatable {
    case missingParameter(name: String, url: String)
    case unknownGameType(String)
    /// La URL no es de la RFFM (`C-B.2`): otra federación, u otra cosa.
    case notThisFederation(url: String)
    /// Un parámetro que aparece dos veces (auditoría 003 · H-131): no se adivina cuál quería quien la pegó.
    case repeatedParameter(name: String, url: String)

    public var description: String {
        switch self {
        case .missingParameter(let name, let url):
            "A la URL le falta el parámetro '\(name)': \(url)"
        case .unknownGameType(let code):
            "`tipojuego=\(code)` no está en el catálogo ([Anexo RFFM §F.9])."
        case .notThisFederation(let url):
            "Esa URL no es de la RFFM: \(url)"
        case .repeatedParameter(let name, let url):
            "El parámetro '\(name)' aparece más de una vez: \(url)"
        }
    }

    /// Lo mismo, **sin la URL dentro**.
    ///
    /// Existe porque al cruzar la frontera la URL viaja aparte, en
    /// `DomainError.unreadableFederationURL`: repetirla aquí daría un `detail`
    /// que la dice dos veces. `description` la conserva porque su lector es la
    /// consola de `seed-competition`, donde no hay nada más que la lleve.
    public var reason: String {
        switch self {
        case .missingParameter(let name, _):
            "a la URL le falta el parámetro '\(name)'"
        case .unknownGameType(let code):
            "`tipojuego=\(code)` no está en el catálogo ([Anexo RFFM §F.9])"
        case .notThisFederation:
            "esa URL no es de la RFFM"
        case .repeatedParameter(let name, _):
            "el parámetro '\(name)' aparece más de una vez"
        }
    }
}
