import Domain
import Foundation
import Testing

@testable import Application

/// Nivel 2 (§8.1): la orquestación de la pasada, con los puertos falseados y
/// **cero I/O**.
///
/// Lo que **no** se prueba aquí: la política de §3.7 y la cadena de §3.7, que
/// son de nivel 1 y ya están cubiertas (F3, F4, y las cuatro entidades de esta
/// misma fase). Lo que sí: qué se carga, en qué orden, qué se hace con cada
/// desenlace de la cadena y qué se deja escrito.
@Suite("IngestCalendar · §2.3-b · la pasada del calendario, con puertos falseados")
struct IngestCalendarTests {

    static let syncInstant = Date(timeIntervalSince1970: 1_790_000_000)

    static func date(_ iso: String) -> Date {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "dd-MM-yyyy"
        return f.date(from: iso)!
    }

    static func season(federationSeasonID: String? = "21") throws -> Season {
        try Season(
            id: SeasonID(raw: UUID()), label: try SeasonLabel("2025/26"),
            federationSeasonID: federationSeasonID, createdAt: Date(), updatedAt: Date())
    }

    static func competition(
        seasonID: SeasonID,
        gender: Gender = .masculino,
        modality: Modality = .futbol11,
        ageCategory: TeamCategory = .cadete,
        federationName: String? = nil,
        lastSyncedAt: Date? = nil
    ) throws -> Competition {
        try Competition(
            id: CompetitionID(raw: UUID()), seasonID: seasonID,
            modality: modality, gender: gender,
            federationCompetitionID: "24037548", federationGroupID: "24037549",
            ageCategory: ageCategory, divisionLabel: "Primera División Autonómica",
            groupLabel: "Grupo 1", federationName: federationName,
            lastSyncedAt: lastSyncedAt, createdAt: Date(), updatedAt: Date())
    }

    /// Un calendario de una jornada y un partido, con los dos equipos del
    /// volcado real de temporada jugada.
    static func calendar(
        competitionName: String? = "PRIMERA DIVISION AUTONOMICA CADETE",
        matches: [FederationMatch]? = nil
    ) throws -> FederationCalendar {
        FederationCalendar(
            seasonLabel: try SeasonLabel("2025/26"),
            competitionName: competitionName,
            groupLabel: "Grupo 1",
            currentRound: 1,
            rounds: [
                FederationRound(
                    number: 1,
                    matches: matches ?? [Self.match()])
            ])
    }

    static func match(
        federationMatchID: String? = "5374968",
        home: FederationTeamRef = teamRef(
            id: "821", name: "CELTIC CASTILLA C.F.", letter: "A", club: "0010940034"),
        away: FederationTeamRef = teamRef(
            id: "304468", name: "C.D. GALAPAGAR", letter: "B", club: "0011078749"),
        homeScore: Int? = nil,
        awayScore: Int? = nil,
        date: Date? = IngestCalendarTests.date("27-09-2025"),
        kickoff: WallClockTime? = nil,
        venue: String? = "CANAL ISABEL II"
    ) -> FederationMatch {
        FederationMatch(
            federationMatchID: federationMatchID, home: home, away: away,
            homeScore: homeScore, awayScore: awayScore, date: date,
            kickoff: kickoff, venue: venue, venueCode: "103", isRestDay: false)
    }

    static func teamRef(
        id: String?, name: String, letter: String?, club: String?
    ) -> FederationTeamRef {
        FederationTeamRef(
            federationTeamID: id, name: name, letter: letter, rawName: name,
            federationClubID: club, crestURL: nil)
    }

    /// Monta la pasada sobre un almacén sembrado con temporada y competición.
    static func pass(
        competition: Competition,
        season: Season,
        calendar: FederationCalendar,
        store: IngestionStore = IngestionStore()
    ) async -> (IngestCalendar, IngestionStore, SpyFederationClient) {
        await store.seed(seasons: [season], competitions: [competition])
        let spy = SpyFederationClient(returning: calendar)
        let useCase = IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: spy,
            clock: FixedClock(instant: syncInstant),
            ids: SequentialUUIDProvider())
        return (useCase, store, spy)
    }

    // ── La coordenada (§3.7) ────────────────────────────────────────────────

    /// §3.7: la coordenada son **tres códigos y una modalidad**, y ninguno lo
    /// inventa el caso de uso — `federation_season_id` es de `Season` y los otros
    /// dos de `Competition`, que es donde el administrador los tecleó.
    ///
    /// La modalidad **no es una columna de la coordenada**: es la contrapartida
    /// de dominio del `tipojuego` (`D-07`), y el adaptador la traduce al llamar.
    /// Que viaje aquí es lo que permite que el catálogo de federaciones no tenga
    /// que consultar la base.
    /// **Las dos guardas del ámbito 1, que hasta A-7 no las recorría nada**
    /// (`A-7`/H-46). No son defensivas de adorno: el `202` de `D-88` planifica y
    /// responde, y la pasada corre **después**, así que entre el plan y el ámbito
    /// 1 hay una ventana real en la que la competición puede dejar de estar.
    ///
    /// Lo que importa es **cuál** de las dos se levanta, porque
    /// `ProblemMiddleware` las traduce al revés una de otra y con razones
    /// escritas: `competitionNotFound` es **404** —*"para esta petición la
    /// competición no está"*— y `seasonNotFound` es **500**, porque
    /// `competitions.season_id` es `NOT NULL` con integridad referencial y una
    /// competición sin temporada **no es un dato que falte: es el schema roto**.
    /// Intercambiarlas convierte un 404 en un 500 y al revés, y hasta este test
    /// la batería no lo notaba.
    @Test("una competición que ya no está da su propio caso, no el de la temporada (A-7/H-46)")
    func aVanishedCompetitionIsNamedAsSuch() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        // El almacén queda **vacío a propósito**: `pass` no siembra nada si no se
        // le pasa el par, así que el id que se pide no existe.
        let store = IngestionStore()
        let useCase = IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: SpyFederationClient(returning: try Self.calendar()),
            clock: FixedClock(instant: Self.syncInstant),
            ids: SequentialUUIDProvider())

        await #expect {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        } throws: { error in
            guard case ApplicationError.competitionNotFound = error else { return false }
            return true
        }
    }

    /// La otra mitad: la competición **sí** está y su temporada no. Es el caso
    /// que el middleware llama *"el schema roto"* y manda a 500 — y sin este test
    /// era indistinguible del de arriba.
    @Test("una competición cuya temporada no está da el caso del schema roto (A-7/H-46)")
    func aCompetitionWithoutItsSeasonIsNamedAsSuch() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        // La competición sí; la temporada a la que apunta, no.
        await store.seed(competitions: [competition])
        let useCase = IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: SpyFederationClient(returning: try Self.calendar()),
            clock: FixedClock(instant: Self.syncInstant),
            ids: SequentialUUIDProvider())

        await #expect {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        } throws: { error in
            guard case ApplicationError.seasonNotFound = error else { return false }
            return true
        }
    }

    /// `D-106`, punto 7: la temporada puede nacer sin código, y solo el enganche
    /// se lo pone. Una pasada que se la encuentre así **no llama a la federación**
    /// con `temporada=` vacío: falla diciendo qué temporada es, y lo deja apuntado.
    @Test("una temporada sin código para la pasada antes de llamar, y lo deja apuntado (D-106)")
    func aSeasonWithoutCodeStopsThePass() async throws {
        let season = try Self.season(federationSeasonID: nil)
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, spy) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        await #expect {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        } throws: { error in
            error as? ApplicationError == .seasonWithoutFederationCode(label: "2025/26")
        }
        #expect(await spy.received.isEmpty, "llamó a la federación sin código de temporada")
        let runs = await store.ingestionRuns
        #expect(runs.count == 1)
        #expect(runs.first?.outcome == .failed)
        #expect(runs.first?.error?.contains("seasonWithoutFederationCode") == true)
    }

    @Test("compone la coordenada con la temporada y la competición (§3.7)")
    func buildsTheCoordinateFromTheStoredEntities() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id, modality: .futbol11)
        let (useCase, _, spy) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(spy.received == [FederationCoordinate(
            federationSeasonID: "21",
            federationCompetitionID: "24037548",
            federationGroupID: "24037549",
            modality: .futbol11)])
    }

    // ── Paso 3 de la cadena: alta nueva, que es rival por construcción ──────

    /// §3.7, paso 3: lo que la cadena no reconoce **se da de alta**, y es rival
    /// por construcción (`D-66`) — la ingesta no crea equipos propios, así que
    /// todo lo que encuentra y no reconoce es de un `OpponentClub`.
    ///
    /// Los dos clubes salen del primer partido del volcado de temporada jugada.
    /// El `slug` lo deriva `D-82` del nombre que publica la fuente.
    @Test("da de alta los clubes que la cadena no reconoce (§3.7, paso 3, D-66)")
    func createsUnknownOpponentClubs() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let clubs = await store.opponentClubs.sorted { $0.name < $1.name }
        #expect(clubs.count == 2)
        #expect(clubs.map(\.name) == ["C.D. GALAPAGAR", "CELTIC CASTILLA C.F."])
        #expect(clubs.map(\.slug.value) == ["c-d-galapagar", "celtic-castilla-c-f"])
        #expect(clubs.map(\.federationClubID) == ["0011078749", "0010940034"])
        // El nombre corto nace igual que el nombre: lo acorta un humano (spec).
        #expect(clubs.map(\.shortName) == ["C.D. GALAPAGAR", "CELTIC CASTILLA C.F."])
        #expect(report.opponentClubsCreated == 2)
    }

    /// `D-07` y `D-58`: la federación **no publica** categoría, género ni
    /// modalidad por equipo —el género lo embebe en el nombre de la competición
    /// ([Anexo RFFM §F.14])—, así que las tres las presta la `Competition` que se
    /// está sincronizando. Y las tres entran en la clave única de §3.5, de modo
    /// que equivocarse no da un dato feo: da un 409.
    ///
    /// La competición de este test es **cadete femenino de fútbol sala**, que no
    /// se parece a nada de lo que trae el calendario: si el caso de uso dedujera
    /// cualquiera de las tres del texto de la fuente, el test lo cazaría.
    @Test("el equipo nuevo hereda categoría, género y modalidad de la competición (D-07, D-58)")
    func newTeamsInheritTheCompetitionIdentity() async throws {
        let season = try Self.season()
        let competition = try Self.competition(
            seasonID: season.id, gender: .femenino,
            modality: .futbolSala, ageCategory: .juvenil)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let teams = await store.teams.sorted { ($0.letter ?? "") < ($1.letter ?? "") }
        #expect(teams.count == 2)
        #expect(teams.allSatisfy { $0.category == .juvenil })
        #expect(teams.allSatisfy { $0.gender == .femenino })
        #expect(teams.allSatisfy { $0.modality == .futbolSala })
        // La letra sí la publica la fuente, embebida en el nombre; la separa el
        // adaptador (F2, `RFFMValue.teamName`).
        #expect(teams.map(\.letter) == ["A", "B"])
        #expect(teams.map(\.federationTeamID) == ["821", "304468"])
        // `D-66`: todo lo que la ingesta crea es rival. No hay equipos propios.
        #expect(teams.allSatisfy { !$0.isOwn })
        #expect(report.teamsCreated == 2)
    }

    // ── El equipo que la fuente publica sin código (F9-bis) ─────────────────

    /// **`D-85` con la pregunta que hasta F9-bis no tenía con qué contestarse.**
    /// La fuente puede publicar un equipo sin su `codequipo`. Entonces el paso 1
    /// de la cadena **se lo salta sin decir nada** —no tiene con qué buscar
    /// (`MatchingChain.swift:364`)— y el paso 3 lo crea con la clave **nula**. La
    /// fila queda escrita y usable, pero su identidad cuelga de un emparejamiento
    /// **inexacto** mientras la fuente no publique el código, y el administrador
    /// no tenía por dónde enterarse.
    ///
    /// **Es el único de los once motivos que apunta una fila que SÍ se escribió**,
    /// y es lo que ensancha el significado de `skipped` de *"lo que no escribí"*
    /// a *"lo que dejé señalado"*. Su hermano es `unidentifiedScorer`: los dos
    /// significan *"la fuente cambió de forma"* y no *"los datos aún no cuadran"*,
    /// y como aquél **no hace fallar la pasada** — un equipo sin código sigue
    /// teniendo sus partidos.
    @Test("el equipo que la fuente publica sin código se escribe, pero se apunta (D-85, F9-bis)")
    func aTeamPublishedWithoutItsCodeIsReported() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(
                home: Self.teamRef(
                    id: nil, name: "CELTIC CASTILLA C.F.", letter: "A",
                    club: "0010940034"))
        ])
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        // La pasada no se rompe por esto: los dos equipos y su partido entran.
        #expect(report.teamsCreated == 2)
        #expect(await store.matches.count == 1)

        // Y el que vino sin código está escrito con la clave nula, que es
        // justamente la fila que hay que poder ir a mirar después.
        let orphan = try #require(await store.teams.first { $0.federationTeamID == nil })
        #expect(orphan.letter == "A")

        // La anomalía, apuntada **una sola vez** y con qué encontrarla en la
        // fuente: el `detail` lo lee una persona días después, no una consulta.
        // **El `detail` se afirma entero y no por `contains`**: la letra es la
        // mitad que identifica —el "Infantil A" y el "Infantil B" del mismo club
        // comparten nombre (`D-77`)— y un `contains` del nombre la deja caer sin
        // que nada se entere. Lo dijo la comprobación de mutación, no un rojo.
        #expect(report.skipped == [
            IngestionSkip(reason: .unidentifiedTeam, detail: "CELTIC CASTILLA C.F. \"A\"")
        ])
    }

    // ── La jornada y su rango (D-81) ────────────────────────────────────────

    /// `D-81` con el reparto real: la jornada 1 del volcado de temporada jugada
    /// tiene seis partidos el sábado 27 y dos el domingo 28. El rango sale del
    /// mínimo y el máximo, y **el número sale del `codjornada`**, no del índice
    /// del array ([Anexo RFFM §F.15]).
    @Test("crea la jornada con el rango de sus partidos (D-81)")
    func createsTheRoundSpanningItsMatches() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(federationMatchID: "5374968"),
            Self.match(
                federationMatchID: "5374969",
                home: Self.teamRef(
                    id: "900", name: "E.F.M.O. BOADILLA", letter: "B", club: "0011111111"),
                away: Self.teamRef(
                    id: "901", name: "LAS ROZAS C.F.", letter: "C", club: "0012222222"),
                date: Self.date("28-09-2025")),
        ])
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let rounds = await store.rounds
        #expect(rounds.count == 1)
        #expect(rounds.first?.number == 1)
        #expect(rounds.first?.competitionID == competition.id)
        #expect(rounds.first?.startDate == Self.date("27-09-2025"))
        #expect(rounds.first?.endDate == Self.date("28-09-2025"))
        #expect(report.roundsCreated == 1)
    }

    // ── El partido ──────────────────────────────────────────────────────────

    /// El primer partido del volcado de temporada jugada, entero: `codacta`
    /// 5374968, Celtic Castilla 'A' 3-3 C.D. Galapagar 'B', 27-09-2025 a las
    /// 10:45 en el Canal Isabel II.
    ///
    /// **El local y el visitante no son intercambiables**, y por eso la aserción
    /// los comprueba por separado contra los equipos que la pasada creó: cruzar
    /// los dos daría un partido que existe y es falso.
    @Test("crea el partido con su marcador, su hora y su estado (§3.7)")
    func createsThePlayedMatch() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(homeScore: 3, awayScore: 3,
                       kickoff: WallClockTime(hour: 10, minute: 45))
        ])
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let matches = await store.matches
        let teams = await store.teams
        let celtic = teams.first { $0.federationTeamID == "821" }
        let galapagar = teams.first { $0.federationTeamID == "304468" }
        let round = await store.rounds.first

        #expect(matches.count == 1)
        #expect(matches.first?.competitionID == competition.id)
        #expect(matches.first?.roundID == round?.id)
        #expect(matches.first?.homeTeamID == celtic?.id)
        #expect(matches.first?.awayTeamID == galapagar?.id)
        #expect(matches.first?.result == (try MatchResult(homeScore: 3, awayScore: 3)))
        #expect(matches.first?.status == .finalizado)
        #expect(matches.first?.kickoff.date == Self.date("27-09-2025"))
        #expect(matches.first?.kickoff.time == WallClockTime(hour: 10, minute: 45))
        #expect(matches.first?.venue == "CANAL ISABEL II")
        #expect(matches.first?.federationMatchID == "5374968")
        #expect(report.matchesCreated == 1)
    }

    /// Construye una pasada más sobre un almacén **ya sembrado**, que es como se
    /// prueba la segunda semana.
    static func again(
        on store: IngestionStore, calendar: FederationCalendar
    ) -> IngestCalendar {
        IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: SpyFederationClient(returning: calendar),
            clock: FixedClock(instant: syncInstant),
            ids: SequentialUUIDProvider())
    }

    // ── H-24: cuando lo único que falla es apuntar ──────────────────────────

    /// **Una pasada que se escribió no puede registrarse como fallida.**
    ///
    /// Los tres ámbitos de `D-83` son leer, escribir y apuntar. Si falla el
    /// tercero, el segundo **ya comprometió**: los partidos están y
    /// `last_synced_at` está puesto. Registrar eso como `failed` deja tres
    /// testigos diciendo cosas distintas de la misma pasada —la columna dice
    /// *"sincronizada"*, la fila dice *"falló"* y el recorrido la cuenta como
    /// fallo— y encima guarda como motivo el fallo **al apuntar**, que no habla
    /// de la pasada y manda a depurar al sitio equivocado.
    ///
    /// Lo correcto es decir lo que pasó: la pasada está, el registro no.
    @Test("una pasada que sí se escribió no se registra como fallida (H-24)")
    func aWrittenPassIsNotRecordedAsFailed() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        await store.seed(seasons: [season], competitions: [competition])
        let actor = ActorContext(clubSlug: try Slug("atleti"), isSystem: true)

        let useCase = IngestCalendar(
            unitOfWork: FailOnNthScope(wrapping: FakeUnitOfWork(store: store), failOn: 3),
            federation: SpyFederationClient(
                returning: try Self.calendar(matches: [Self.match()])),
            clock: FixedClock(instant: Self.syncInstant),
            ids: SequentialUUIDProvider())

        // **El caso y no el tipo** (`A-7`/H-46): `runNotRecorded` es 500 con un
        // `detail` que existe para que quien lo reciba **no repita** una ingesta
        // que sí se escribió. Con `ApplicationError.self`, este test pasaba
        // igual devolviendo `databaseUnavailable` —un 503, o sea *"reintenta"*—,
        // que es justo lo contrario de lo que la pasada necesita decir.
        await #expect {
            try await useCase.execute(competitionID: competition.id, actor: actor)
        } throws: { error in
            guard case ApplicationError.runNotRecorded = error else { return false }
            return true
        }

        // El ámbito 2 comprometió, y eso no se deshace por no poder apuntarlo.
        #expect(await store.matches.count == 1)
        // Y no queda una fila diciendo que falló, porque no falló.
        #expect(await store.ingestionRuns.isEmpty)
    }

    // ── Idempotencia: la propiedad que hace segura la cadencia semanal ──────

    /// §5.6 fija **una pasada por semana como mínimo**, así que la misma
    /// competición se recorre decenas de veces por temporada. Si la segunda
    /// pasada duplicara algo, el modelo se degradaría solo.
    ///
    /// La prueba usa las dos muestras reales seguidas: primero el calendario tal
    /// como nace —sin marcador y sin hora, el volcado de temporada sin arrancar—
    /// y después el mismo partido ya jugado. **Nada se crea dos veces y el
    /// resultado entra**, que es literalmente lo que hace la ingesta cada lunes.
    @Test("la segunda pasada actualiza y no duplica (§5.6)")
    func secondPassUpdatesInsteadOfDuplicating() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (first, store, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(matches: [Self.match()]))
        let actor = ActorContext(clubSlug: try Slug("atleti"), isSystem: true)

        _ = try await first.execute(competitionID: competition.id, actor: actor)

        let second = Self.again(on: store, calendar: try Self.calendar(matches: [
            Self.match(homeScore: 3, awayScore: 3,
                       kickoff: WallClockTime(hour: 10, minute: 45))
        ]))
        let report = try await second.execute(competitionID: competition.id, actor: actor)

        #expect(await store.opponentClubs.count == 2)
        #expect(await store.teams.count == 2)
        #expect(await store.rounds.count == 1)
        #expect(await store.matches.count == 1)

        let match = await store.matches.first
        #expect(match?.result == (try MatchResult(homeScore: 3, awayScore: 3)))
        #expect(match?.status == .finalizado)
        #expect(match?.kickoff.time == WallClockTime(hour: 10, minute: 45))

        #expect(report.matchesCreated == 0)
        #expect(report.matchesUpdated == 1)
        #expect(report.opponentClubsCreated == 0)
        #expect(report.teamsCreated == 0)
        #expect(report.roundsCreated == 0)
    }

    // ── La frontera de D-66 / D-67 dentro de la pasada ─────────────────────

    /// El caso que ocurre **en todas las jornadas de todas las semanas**: el
    /// calendario menciona a nuestro propio equipo, porque la federación no
    /// distingue propio de rival ni puede.
    ///
    /// Ese equipo lo creó el club (`D-66`) y lo enganchó el administrador
    /// (`D-67`), así que su inscripción **en esta competición** tiene
    /// `codigo_equipo` (`D-101`) y el **paso 1** lo reconoce. Dos cosas tienen
    /// que pasar, y las dos son negativas:
    ///
    /// 1. **no se le toca `opponent_club_id`** (§3.7, campo de propiedad,
    ///    `D-20`) — si no, la primera sincronización tras reclamarlo lo
    ///    devolvería a rival;
    /// 2. **no se crea un `OpponentClub` con el nombre de nuestro club**, que es
    ///    lo que pasaría si la pasada resolviera el club antes que el equipo.
    ///
    /// El segundo no lo impide ningún tipo: lo impide el **orden**, y por eso
    /// hace falta este test y no basta con el de `Team.merging`.
    @Test("el equipo propio ya enganchado no vuelve a rival ni crea club (D-20, D-66)")
    func engagedOwnTeamStaysOwnAndCreatesNoClub() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let ownTeam = try Team(
            id: TeamID(raw: UUID()), opponentClubID: nil,
            category: .cadete, letter: "A", gender: .masculino, modality: .futbol11,
            createdAt: Date(), updatedAt: Date())
        let registration = try TeamRegistration(
            id: TeamRegistrationID(raw: UUID()), team: ownTeam, seasonID: season.id,
            competitionID: competition.id, federationTeamID: "821",
            createdAt: Date(), updatedAt: Date())

        let store = IngestionStore()
        await store.seed(teams: [ownTeam])
        await store.seed(teamRegistrations: [registration])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(), store: store)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let teams = await store.teams
        #expect(teams.count == 2)
        #expect(teams.first { $0.id == ownTeam.id }?.isOwn == true)
        #expect(teams.first { $0.id == ownTeam.id }?.opponentClubID == nil)
        // Y su código sigue en la inscripción: la pasada no se lo pega (`D-101`).
        #expect(teams.first { $0.id == ownTeam.id }?.federationTeamID == nil)

        // Solo el club del rival. El nuestro **no** aparece como OpponentClub.
        let clubs = await store.opponentClubs
        #expect(clubs.count == 1)
        #expect(clubs.first?.name == "C.D. GALAPAGAR")
        #expect(report.opponentClubsCreated == 1)
        #expect(report.teamsCreated == 1)
    }

    /// **El código de otra competición no vale en ésta** (`D-101`). El
    /// «Juvenil A» puede llevar un número la temporada pasada y otro en ésta
    /// ([Anexo FCF §C.13]), así que la pasada solo mira la inscripción **de la
    /// competición que recorre**. Con la del año pasado, aquí no se reconoce:
    /// el `821` de este calendario es otro equipo, y nace rival.
    @Test("la inscripción de otra competición no reconoce al equipo en ésta (D-101)")
    func anotherCompetitionsCodeDoesNotMatchHere() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let lastYear = CompetitionID(raw: UUID())
        let ownTeam = try Team(
            id: TeamID(raw: UUID()), opponentClubID: nil,
            category: .cadete, letter: "A", gender: .masculino, modality: .futbol11,
            createdAt: Date(), updatedAt: Date())
        let registration = try TeamRegistration(
            id: TeamRegistrationID(raw: UUID()), team: ownTeam, seasonID: SeasonID(raw: UUID()),
            competitionID: lastYear, federationTeamID: "821",
            createdAt: Date(), updatedAt: Date())

        let store = IngestionStore()
        await store.seed(teams: [ownTeam])
        await store.seed(teamRegistrations: [registration])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(), store: store)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let rival821 = await store.teams.first { $0.federationTeamID == "821" }
        #expect(rival821?.isOwn == false)
        #expect(await store.teams.count == 3)
    }

    // ── Lo que sostiene el emparejamiento de un club ya corregido ──────────

    /// **Lo trajo `A-2` (H-21), y lo que fija es cuál de los dos escalones
    /// aguanta.**
    ///
    /// Las dos mitades de §3.7 se rozan aquí. La política dice que `name` es
    /// **descriptivo**: lo corrige el administrador y la fuente no lo vuelve a
    /// escribir nunca. La cadena dice que el **paso 2** empareja por
    /// `NormalizedName(name)`. En cuanto la corrección cambia la forma
    /// normalizada del nombre —y corregir *"C.D. GALAPAGAR"* a *"Club Deportivo
    /// Galapagar"* la cambia—, **el paso 2 deja de reconocer a ese club para
    /// siempre**: `NormalizedName` borra acentos, puntuación y caja, no palabras.
    ///
    /// Lo que lo sostiene entonces es **el paso 1**, y este test es el que lo fija:
    /// con `federation_club_id` guardado, la clave resuelve y la corrección
    /// sobrevive sin duplicar nada. Es también la razón de ser de `D-76` vista
    /// desde otro lado — rellenar el hueco no es cosmética, es lo que mantiene
    /// vivo el único escalón que una corrección no puede romper.
    ///
    /// **El caso en que el paso 1 tampoco está queda medido en H-21 y no tiene
    /// test**, porque su arreglo es una decisión de diseño y no un parche.
    @Test("un club con el nombre corregido se reconoce por su clave, no por el nombre (H-21)")
    func aRenamedClubIsMatchedByItsFederationKey() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let renamed = try OpponentClub(
            id: OpponentClubID(raw: UUID()),
            name: "Club Deportivo Galapagar",
            shortName: "Galapagar",
            slug: try Slug(derivedFrom: "C.D. GALAPAGAR"),
            federationClubID: "0011078749",
            createdAt: Date(), updatedAt: Date())
        let rival = try Team(
            id: TeamID(raw: UUID()), opponentClubID: renamed.id, seasonID: season.id,
            category: .cadete, letter: "B", gender: .masculino, modality: .futbol11,
            federationTeamID: "304468", createdAt: Date(), updatedAt: Date())

        let store = IngestionStore()
        await store.seed(opponentClubs: [renamed], teams: [rival])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(), store: store)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let clubs = await store.opponentClubs
        // El de Galapagar sigue siendo **uno**, con su nombre corregido intacto.
        #expect(clubs.filter { $0.slug.value.hasPrefix("c-d-galapagar") }.count == 1)
        #expect(clubs.first { $0.id == renamed.id }?.name == "Club Deportivo Galapagar")
        // Y solo se crea el club del otro equipo, que la pasada no había visto.
        #expect(report.opponentClubsCreated == 1)
        #expect(report.skipped.isEmpty)
    }

    // ── D-79: dos candidatos no se resuelven, se reportan ──────────────────

    /// `D-79`. El caso es real y lo produce la propia corrección manual: el
    /// nombre es campo **descriptivo**, así que el administrador lo arregla, y
    /// dos filas distintas —`"C.D. GALAPAGAR"` y `"CD GALAPAGAR"`— **normalizan
    /// igual** (`D-80`). El `UNIQUE(name)` de §3.5 no las impide: son dos
    /// nombres distintos.
    ///
    /// Con la clave de federación ausente ([Anexo RFFM §F.4] — es una inferencia
    /// sobre un nombre de fichero), el paso 1 no resuelve y el paso 2 encuentra
    /// dos. Entonces **ni se elige ni se crea**: elegir congelaría un
    /// emparejamiento posiblemente equivocado y crear haría el duplicado que la
    /// cadena existe para evitar.
    ///
    /// Y hay una segunda mitad, que es de la pasada y no de la cadena: **el
    /// partido se cae con el equipo**, porque un `Match` necesita sus dos FK.
    /// Se reporta como `unresolvedTeam` y no como otra ambigüedad, para que el
    /// informe no cuente dos incidencias donde hay una.
    @Test("dos clubes que normalizan igual no se resuelven: se reportan (D-79)")
    func ambiguousClubIsReportedAndDragsItsMatch() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        await store.seed(opponentClubs: [
            try OpponentClub(
                id: OpponentClubID(raw: UUID()), name: "C.D. GALAPAGAR",
                shortName: "Galapagar", slug: try Slug("c-d-galapagar"),
                createdAt: Date(), updatedAt: Date()),
            try OpponentClub(
                id: OpponentClubID(raw: UUID()), name: "CD GALAPAGAR",
                shortName: "Galapagar", slug: try Slug("cd-galapagar"),
                createdAt: Date(), updatedAt: Date()),
        ])

        // El equipo visitante llega **sin** federationClubID: la inferencia
        // sobre la ruta del escudo falló (§F.4), que es el supuesto de toda la
        // degradación de §3.7.
        let calendar = try Self.calendar(matches: [
            Self.match(away: Self.teamRef(
                id: "304468", name: "C.D. GALAPAGAR", letter: "B", club: nil))
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar, store: store)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        // Ni se eligió uno de los dos Galapagar ni se creó un tercero. El único
        // club que la pasada da de alta es el del **local**, que no es ambiguo.
        let galapagar = await store.opponentClubs.filter {
            $0.matchingName == NormalizedName("C.D. GALAPAGAR")
        }
        #expect(galapagar.count == 2)
        #expect(galapagar.allSatisfy { $0.federationClubID == nil })
        #expect(await store.opponentClubs.count == 3)
        #expect(report.opponentClubsCreated == 1)
        // El equipo del rival no se crea; el del local, sí.
        #expect(await store.teams.count == 1)
        #expect(await store.teams.first?.federationTeamID == "821")
        // Y el partido se cae con él.
        #expect(await store.matches.isEmpty)

        #expect(report.skipped == [
            IngestionSkip(reason: .ambiguousOpponentClub, detail: "C.D. GALAPAGAR"),
            IngestionSkip(
                reason: .unresolvedTeam,
                detail: "[5374968] CELTIC CASTILLA C.F. - C.D. GALAPAGAR"),
        ])
    }

    // ── Lo que la pasada deja escrito en la competición ────────────────────

    /// Dos cosas, y las dos de §3.2.
    ///
    /// `last_synced_at` = *"última sincronización **con éxito**"*, y es la
    /// condición bajo la cual las coordenadas y el género dejan de ser editables
    /// (`D-22`). Sale del puerto `Clock`, no de un `Date()`: con un `Date()` la
    /// única aserción posible sería *"no es nulo"*, que pasaría igual si se
    /// escribiera la fecha equivocada.
    ///
    /// `federation_name` = **evidencia, no rótulo** (`D-72`). Nace nulo —el alta
    /// por ids no pasa por la federación— y lo rellena la primera pasada. Es lo
    /// que hay que poder mirar cuando un alta reviente con 409 porque la
    /// inferencia de `gender` falló.
    @Test("deja fecha de sincronización y el nombre literal de la fuente (§3.2, D-72)")
    func recordsTheSyncInstantAndTheSourceName() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id, federationName: nil)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let stored = await store.competitions.first
        #expect(stored?.lastSyncedAt == Self.syncInstant)
        #expect(stored?.isSynced == true)
        #expect(stored?.federationName == "PRIMERA DIVISION AUTONOMICA CADETE")
        #expect(report.finishedAt == Self.syncInstant)
    }

    // ── La guarda que exigió el hallazgo de los dos volcados ───────────────

    /// **Una coordenada equivocada devuelve un calendario de otra cosa, sin error**
    /// (`D-84`; su causa se enmendó el 2026-09-02: la RFFM **no** reutiliza
    /// los códigos de competición y grupo entre temporadas.** La misma URL con
    /// `temporada=22` da PREFERENTE AFICIONADO y con `temporada=21` da PRIMERA
    /// DIVISION AUTONOMICA CADETE.
    ///
    /// Eso rompe el supuesto de Plan §4.4 —*"un 404 tiene que decir una cosa y un
    /// parseo fallido otra"*—: una coordenada equivocada **no da 404**, devuelve un
    /// calendario perfectamente parseable **de otra competición**. Sin guarda, la
    /// pasada escribiría un calendario cadete dentro de una competición senior y
    /// nada chillaría: los equipos heredarían la categoría equivocada de la
    /// competición (`D-07`) y los partidos colgarían de ella.
    ///
    /// La evidencia con la que detectarlo ya existía: `federation_name`, que
    /// `D-72` guarda como procedencia. Aquí es donde se cobra.
    ///
    /// **Se para y no se escribe nada**, que es lo que pidió el desarrollador: la
    /// transacción se deshace y queda lo que hubiera.
    @Test("una coordenada que apunta a otra competición para la pasada (D-72, D-84)")
    func abortsWhenTheSourceNamesAnotherCompetition() async throws {
        let season = try Self.season()
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PREFERENTE AFICIONADO")
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(
                competitionName: "PRIMERA DIVISION AUTONOMICA CADETE"))

        await #expect(throws: DomainError.self) {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        #expect(await store.opponentClubs.isEmpty)
        #expect(await store.teams.isEmpty)
        #expect(await store.rounds.isEmpty)
        #expect(await store.matches.isEmpty)
        #expect(await store.competitions.first?.lastSyncedAt == nil)
    }

    /// **El error que la guarda del nombre no puede ver** (`D-91`): se da de alta
    /// la temporada nueva y se pegan los códigos de la anterior.
    ///
    /// La fuente responde `200`, **el nombre coincide** —los rótulos de
    /// competición y grupo son idénticos entre temporadas, medido sobre PRIMERA
    /// CADETE Grupo 4 ([Anexo RFFM §F.17])— y el calendario es del año pasado.
    /// `requireSameSource` calla, porque no tiene nada que objetar; lo único que
    /// delata el desfase son **las fechas de los partidos**, que se van doce
    /// meses y no pueden ser eco del parámetro que enviamos (§F.16).
    ///
    /// Se para y **no escribe nada**, igual que `D-84`.
    @Test("un calendario del año pasado para la pasada, aunque el nombre coincida (D-91)")
    func abortsWhenTheCalendarBelongsToAnotherSeason() async throws {
        // La temporada es la 2026/27 y el calendario de `Self.calendar()` trae
        // partidos del 27-09-2025: un año entero de desfase.
        let season = try Season(
            id: SeasonID(raw: UUID()), label: try SeasonLabel("2026/27"),
            federationSeasonID: "22", createdAt: Date(), updatedAt: Date())
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PRIMERA DIVISION AUTONOMICA CADETE")
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(
                competitionName: "PRIMERA DIVISION AUTONOMICA CADETE"))

        await #expect(throws: DomainError.self) {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        #expect(await store.opponentClubs.isEmpty)
        #expect(await store.teams.isEmpty)
        #expect(await store.rounds.isEmpty)
        #expect(await store.matches.isEmpty)
        #expect(await store.competitions.first?.lastSyncedAt == nil)
    }

    /// El reverso, y **llega en verde**: el mismo nombre no es una discrepancia.
    /// Se escribe porque una guarda que parase siempre pasaría el test de
    /// arriba igual de bien.
    @Test("el mismo nombre no para nada (D-84)")
    func doesNotAbortWhenTheNameMatches() async throws {
        let season = try Self.season()
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PRIMERA DIVISION AUTONOMICA CADETE")
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.matches.count == 1)
    }

    /// Y la otra mitad: **la primera pasada no tiene con qué comparar**. El alta
    /// por ids no pasa por la federación, así que `federation_name` nace nulo
    /// (`D-72`) y la guarda no puede exigir nada. Si parase aquí, ninguna
    /// competición se podría sincronizar nunca por primera vez.
    @Test("sin evidencia guardada, la primera pasada no se para (D-72, D-84)")
    func doesNotAbortOnTheFirstPass() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id, federationName: nil)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.matches.count == 1)
        #expect(await store.competitions.first?.federationName
                == "PRIMERA DIVISION AUTONOMICA CADETE")
    }

    // ── Lo que la pasada deja fuera, y sigue ───────────────────────────────

    /// `match_date` es `NOT NULL` (§3.2) y la jornada tiene fecha nominal en su
    /// rótulo, así que la tentación es rellenar con ella. **No se hace**: sería
    /// inventarle a un partido concreto el dato de otro, y `D-75` dice que
    /// ignorar de más se corrige en la pasada siguiente y escribir de más no se
    /// corrige nunca.
    ///
    /// Lo que sí pasa: **el resto de la jornada entra**, y los equipos del
    /// partido descartado también — ya estaban emparejados cuando se llegó al
    /// partido (§3.7), y una fila de equipo buena no se pierde porque su partido
    /// venga incompleto.
    @Test("el partido sin fecha se queda fuera y se reporta, y la jornada sigue (D-75)")
    func matchWithoutDateIsSkipped() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(federationMatchID: "5374968"),
            Self.match(
                federationMatchID: "5374969",
                home: Self.teamRef(
                    id: "900", name: "E.F.M.O. BOADILLA", letter: "B", club: "0011111111"),
                away: Self.teamRef(
                    id: "901", name: "LAS ROZAS C.F.", letter: "C", club: "0012222222"),
                date: nil),
        ])
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.matches.count == 1)
        #expect(await store.matches.first?.federationMatchID == "5374968")
        #expect(await store.teams.count == 4)
        #expect(report.skipped == [IngestionSkip(
            reason: .missingMatchDate,
            detail: "[5374969] E.F.M.O. BOADILLA - LAS ROZAS C.F.")])
    }

    // ── D-82: dos clubes distintos con el mismo nombre ─────────────────────

    /// El caso lo produce la propia cadena: un club ya guardado con
    /// `federation_club_id` **contradice** a uno entrante con otro, así que el
    /// paso 2 lo descarta (§3.7) — la fuente está diciendo que son dos clubes
    /// distintos— y se crea uno nuevo.
    ///
    /// **Los dos nombres son distintos** —`"C D GALAPAGAR"` y
    /// `"C.D. GALAPAGAR"`—, que es lo que hace el caso posible: `UNIQUE(name)`
    /// (§3.5) no deja repetir nombre. Pero el slug se deriva del nombre
    /// (`D-82`) tratando toda la puntuación como una frontera, así que los dos
    /// dan `c-d-galapagar` y el `UNIQUE(slug)` rechazaría la fila.
    ///
    /// Como el slug es **inmutable** y acaba en claves de Storage (`D-19`), no se
    /// puede "arreglar después": se desempata al crear, con sufijo. Y el
    /// desempate vive en la pasada y no en el VO porque exige saber qué hay ya
    /// guardado, que es justo lo que un *Value Object* no puede saber.
    @Test("dos clubes distintos con el mismo nombre no colisionan de slug (D-82)")
    func collidingSlugsAreDisambiguated() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        await store.seed(opponentClubs: [try OpponentClub(
            id: OpponentClubID(raw: UUID()), name: "C D GALAPAGAR",
            shortName: "Galapagar", slug: try Slug("c-d-galapagar"),
            federationClubID: "0011078749", createdAt: Date(), updatedAt: Date())])

        // Otra grafía del mismo nombre —así que normaliza igual y el slug
        // colisiona— con **otro** federation_club_id: la fuente dice que es otro
        // club, y el paso 2 descarta al que contradice.
        let calendar = try Self.calendar(matches: [
            Self.match(away: Self.teamRef(
                id: "304468", name: "C.D. GALAPAGAR", letter: "B", club: "0099999999"))
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar, store: store)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let galapagar = await store.opponentClubs.sorted { $0.slug.value < $1.slug.value }
        #expect(galapagar.count == 3)  // los dos Galapagar y el Celtic del local
        let slugs = galapagar.filter { $0.slug.value.hasPrefix("c-d-galapagar") }
        #expect(slugs.map(\.slug.value) == ["c-d-galapagar", "c-d-galapagar-2"])
        #expect(slugs.map(\.name) == ["C D GALAPAGAR", "C.D. GALAPAGAR"])
        #expect(slugs.map(\.federationClubID) == ["0011078749", "0099999999"])
    }

    // ── D-83: dónde están las fronteras transaccionales ────────────────────

    /// `D-83` y `D-85`: **tres** ámbitos, y cada uno está donde está por una
    /// razón distinta.
    ///
    /// 1. **Leer la coordenada.** Se cierra antes de llamar a la federación: con
    ///    un ámbito solo, una caída del proveedor dejaría una transacción abierta
    ///    esperando, que es como se agota el *pool* de §6.4.
    /// 2. **Escribir**, entero. O la competición queda sincronizada o no queda
    ///    tocada, coherente con que `last_synced_at` signifique *"última
    ///    sincronización con éxito"*.
    /// 3. **Registrar la pasada**, y **fuera** del anterior a propósito
    ///    (`D-85`): dentro, el `rollback` se llevaría por delante el registro de
    ///    la pasada que falla, que es justo la que hay que poder leer.
    ///
    /// La llamada a la federación queda fuera de los tres.
    @Test("la pasada abre tres ámbitos y la red queda fuera de todos (D-83, D-85)")
    func opensExactlyThreeScopes() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.scopesOpened == 3)
    }

    /// Y el caso que el nivel 2 **no puede** cazar solo, porque estos dobles no
    /// tienen restricciones: §3.5 declara `OpponentClub(name)` **único**, así que
    /// dos clubes con el mismo nombre literal no caben en la tabla.
    ///
    /// La cadena sí produce ese intento —descarta al candidato cuya clave
    /// contradice (§3.7) y cae al paso 3—, y sin guarda la fila reventaría el
    /// `UNIQUE` y con él **la transacción entera**: una coincidencia de nombre se
    /// llevaría por delante la pasada de toda la competición.
    ///
    /// Así que se trata como lo que es: dos filas que dicen ser el mismo club y
    /// la fuente dice que no. Ni se elige ni se crea, se reporta — el mismo
    /// desenlace que `D-79`, por un camino distinto.
    @Test("dos clubes con el mismo nombre literal se reportan, no revientan la pasada (§3.5)")
    func duplicateClubNameIsReportedInsteadOfBreakingThePass() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        await store.seed(opponentClubs: [try OpponentClub(
            id: OpponentClubID(raw: UUID()), name: "C.D. GALAPAGAR",
            shortName: "Galapagar", slug: try Slug("c-d-galapagar"),
            federationClubID: "0011078749", createdAt: Date(), updatedAt: Date())])

        let calendar = try Self.calendar(matches: [
            Self.match(away: Self.teamRef(
                id: "304468", name: "C.D. GALAPAGAR", letter: "B", club: "0099999999"))
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar, store: store)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        // Solo el club del local se da de alta. El Galapagar entrante se reporta.
        #expect(await store.opponentClubs.count == 2)
        #expect(report.skipped.map(\.reason) == [.duplicateClubName, .unresolvedTeam])
        #expect(await store.matches.isEmpty)
    }

    // ── D-85: el registro de la pasada ────────────────────────────────────

    /// `D-85`. La ingesta **no tiene usuario delante** (§2.3-b): corre sola, por
    /// tenant, y si lo que dice de sí misma no se guarda no lo lee nadie. La
    /// pregunta que la tabla existe para contestar —*"¿por qué falta este
    /// partido?"*— se hace días después.
    @Test("la pasada deja registro de lo que escribió (D-85)")
    func recordsWhatThePassWrote() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let runs = await store.ingestionRuns
        #expect(runs.count == 1)
        #expect(runs.first?.competitionID == competition.id)
        #expect(runs.first?.succeeded == true)
        #expect(runs.first?.error == nil)
        #expect(runs.first?.finishedAt == Self.syncInstant)
        #expect(runs.first?.opponentClubsCreated == 2)
        #expect(runs.first?.teamsCreated == 2)
        #expect(runs.first?.roundsCreated == 1)
        #expect(runs.first?.matchesCreated == 1)
    }

    /// La otra mitad, y **es la que justifica la tabla**: una pasada que revienta
    /// es la que nadie ve, porque no hay usuario esperando una respuesta. Si el
    /// registro viviera dentro de la transacción de `D-83`, el `rollback` se lo
    /// llevaría por delante **justo en este caso**.
    ///
    /// Los contadores quedan a cero, y es lo honesto: la transacción se deshizo,
    /// así que no se escribió nada aunque la pasada hubiera llegado lejos.
    @Test("la pasada que falla también deja registro, con su motivo (D-85)")
    func recordsFailuresToo() async throws {
        let season = try Self.season()
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PREFERENTE AFICIONADO")
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(
                competitionName: "PRIMERA DIVISION AUTONOMICA CADETE"))

        await #expect(throws: DomainError.self) {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        let runs = await store.ingestionRuns
        #expect(runs.count == 1)
        #expect(runs.first?.succeeded == false)
        #expect(runs.first?.outcome == .failed)
        #expect(runs.first?.error?.isEmpty == false)
        #expect(runs.first?.matchesCreated == 0)
    }

    /// Y los descartes viajan con la pasada, que es lo que la hace útil: sin
    /// ellos la tabla dice *"algo pasó"* y no *"faltó esto y por esto"*.
    ///
    /// **No contradice `D-79`**: la marca sigue sin ser una columna de la fila
    /// emparejada. Vive en el registro de la pasada, que es otra cosa.
    @Test("los descartes viajan en el registro, no en la fila emparejada (D-79, D-85)")
    func recordsTheSkippedRows() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(federationMatchID: "5374968"),
            Self.match(
                federationMatchID: "5374969",
                home: Self.teamRef(
                    id: "900", name: "E.F.M.O. BOADILLA", letter: "B", club: "0011111111"),
                away: Self.teamRef(
                    id: "901", name: "LAS ROZAS C.F.", letter: "C", club: "0012222222"),
                date: nil),
        ])
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.ingestionRuns.first?.skipped == [IngestionSkip(
            reason: .missingMatchDate,
            detail: "[5374969] E.F.M.O. BOADILLA - LAS ROZAS C.F.")])
    }

    // ── F10-bis · B-3 · la pasada ADOPTA la fila aceptada ───────────────────

    /// **[D-96], la otra mitad: quien pidió la pasada tiene que poder verla
    /// acabar.**
    ///
    /// El `202` deja una fila `accepted` y devuelve su `id` (`C-C.11`). Si la
    /// pasada abriera la suya, habría **dos filas de la misma pasada**: una
    /// eternamente abierta —la que el cliente está mirando— y otra con el
    /// resultado, que no sabe que existe. La pantalla diría *"sincronizando…"*
    /// para siempre aunque hubiera terminado bien hace media hora.
    ///
    /// **Adoptar, y no *"escribir la mía y cerrar la otra"*.** La diferencia no
    /// es de estilo: `closed(as:at:)` arrastra los contadores **del informe sobre
    /// el que se llama**, y los de una fila aceptada son ceros. Cerrando la otra,
    /// el resultado quedaría en una fila y los contadores en ninguna. Se adopta
    /// el `id` y el `startedAt`, se trabaja, y se cierra lo que se ha acumulado.
    ///
    /// **`startedAt` es el de la aceptada**, que es cuándo **se pidió** — lo que
    /// el `202` dejó para consultar (`C-A.6`).
    @Test("la pasada cierra la fila que el 202 dejó abierta, no abre otra (D-96)")
    func thePassClosesTheAcceptedRow() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        let accepted = try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competition.id,
            kind: .calendar, startedAt: Self.date("13-09-2025"),
            finishedAt: nil, outcome: .accepted)
        await store.record(accepted)

        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(), store: store)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let runs = await store.ingestionRuns
        #expect(runs.count == 1, "la pasada dejó \(runs.count) filas: la aceptada sigue abierta")
        #expect(runs.first?.id == accepted.id)
        #expect(runs.first?.outcome == .succeeded)
        #expect(runs.first?.finishedAt != nil)
        // Cuándo se PIDIÓ, no cuándo arrancó el job.
        #expect(runs.first?.startedAt == Self.date("13-09-2025"))
        // Y los contadores son los de la pasada, no los ceros de la aceptada.
        #expect(runs.first?.matchesCreated == 1)
    }

    // ── F10-bis · B-4 · el camino de fallo adopta igual ─────────────────────

    /// **[D-96], literal: la pasada la cierra a `succeeded` *o a `failed`*.**
    ///
    /// Es la mitad que se olvida, y la peor de olvidar: si sólo adoptara el
    /// camino de éxito, una pasada que revienta dejaría la fila **abierta para
    /// siempre** —el defecto que esta mini-fase arregla, escondido en la rama
    /// que nadie mira— y además escribiría una segunda fila con el motivo. El
    /// cliente que sigue su `jobId` vería *"sincronizando…"* eternamente
    /// mientras el fallo está anotado al lado, en una fila que no es la suya.
    ///
    /// Y lo que [D-85] decidió **no cambia**: la fila fallida se escribe en su
    /// propio ámbito, fuera de la transacción que se deshizo. Adoptar cambia con
    /// qué `id` se escribe, no dónde.
    @Test("la pasada que falla cierra la aceptada a `failed`, no abre otra (D-96, D-85)")
    func theFailedPassClosesTheAcceptedRowToo() async throws {
        let season = try Self.season()
        // La guarda de `D-84`: el nombre guardado y el que dice la fuente no
        // coinciden, así que la pasada revienta antes de escribir.
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PREFERENTE AFICIONADO")
        let store = IngestionStore()
        let accepted = try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competition.id,
            kind: .calendar, startedAt: Self.date("13-09-2025"),
            finishedAt: nil, outcome: .accepted)
        await store.record(accepted)

        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(
                competitionName: "PRIMERA DIVISION AUTONOMICA CADETE"),
            store: store)

        await #expect(throws: DomainError.self) {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        let runs = await store.ingestionRuns
        #expect(runs.count == 1, "la aceptada sigue abierta y el fallo fue a otra fila")
        #expect(runs.first?.id == accepted.id)
        #expect(runs.first?.outcome == .failed)
        #expect(runs.first?.error?.isEmpty == false)
        #expect(runs.first?.startedAt == Self.date("13-09-2025"))
    }

    /// **La otra mitad, y la encontró la mutación** (F10-bis): quitar el filtro
    /// de `outcome` a `findAccepted` **sobrevivía** a toda la batería, porque en
    /// todos los tests la única fila que había era la aceptada.
    ///
    /// Lo que eso rompe no es un caso raro: es **el caso normal de la segunda
    /// semana**. Sin el filtro, la pasada del cron encontraría la fila de la
    /// semana pasada —ya `succeeded`— e intentaría cerrarla, y el Dominio se
    /// niega con razón: *"solo se cierra una pasada aceptada"* (`C-A.6`). La
    /// ingesta entera se caería en la segunda pasada de cada competición.
    ///
    /// Adoptar es para lo que está **abierto**. Lo cerrado es historia, y la
    /// historia de una sincronización no se reescribe — que es lo que el puerto
    /// dice desde F5 y F10-bis solo matiza para el caso que no existía.
    @Test("la pasada no adopta la fila cerrada de la semana pasada (D-96, F10-bis)")
    func theClosedRunOfLastWeekIsNotAdopted() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        let lastWeek = try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competition.id,
            kind: .calendar, startedAt: Self.date("06-09-2025"),
            finishedAt: Self.date("06-09-2025"), outcome: .succeeded)
        await store.record(lastWeek)

        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season,
            calendar: try Self.calendar(), store: store)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let runs = await store.ingestionRuns
        #expect(runs.count == 2, "la pasada de hoy se comió la fila de la semana pasada")
        #expect(runs.contains { $0.id == lastWeek.id && $0.startedAt == Self.date("06-09-2025") })
        #expect(runs.contains { $0.id != lastWeek.id && $0.outcome == .succeeded })
    }

    // ── A-11 · H-55 · dos pasadas adoptan la misma fila ─────────────────────

    /// **La que llega tarde no pisa a la primera: escribe la suya** (A-11·H-55).
    ///
    /// Dos pasadas adoptan la misma aceptada —el doble clic, el cron encima del
    /// botón— porque las dos la leen abierta en su ámbito 1. Medido antes del
    /// arreglo: la segunda escribía **encima**, y una fila `succeeded` con su
    /// partido escrito acababa `failed` con los contadores a cero. Ahora la
    /// primera en cerrar se queda la fila, y la otra deja constancia **propia**,
    /// con su `startedAt` —que es cuándo arrancó ella, no cuándo se pidió lo que
    /// no le tocó cerrar—.
    @Test("la pasada que llega tarde a una fila ya cerrada escribe la suya (A-11·H-55)")
    func aPassOvertakenByAnotherWritesItsOwnRow() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        let accepted = try Self.accepted(competition.id)
        await store.record(accepted)
        await store.seed(seasons: [season], competitions: [competition])

        let useCase = Self.overtaken(
            store: store, calendar: try Self.calendar(), closing: accepted, matchesCreated: 7)
        let run = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let runs = await store.ingestionRuns
        #expect(runs.count == 2, "la que llegó tarde no dejó fila propia")
        let first = try #require(runs.first { $0.id == accepted.id })
        #expect(first.outcome == .succeeded)
        #expect(first.matchesCreated == 7, "la que llegó tarde pisó a la primera")
        let own = try #require(runs.first { $0.id != accepted.id })
        #expect(own.id == run.id)
        #expect(own.outcome == .succeeded)
        #expect(own.startedAt == Self.syncInstant)
        #expect(own.matchesCreated == 1)
    }

    /// **Y si la que llega tarde es la que falla, tampoco pisa** — que es el caso
    /// medido de H-55, el que dejaba una fila `failed` sobre datos escritos.
    @Test("la pasada que falla tarde no convierte en fallida la que ya cerró bien (A-11·H-55)")
    func aLateFailureDoesNotOverwriteASuccess() async throws {
        let season = try Self.season()
        let competition = try Self.competition(
            seasonID: season.id, federationName: "PREFERENTE AFICIONADO")
        let store = IngestionStore()
        let accepted = try Self.accepted(competition.id)
        await store.record(accepted)
        await store.seed(seasons: [season], competitions: [competition])

        let useCase = Self.overtaken(
            store: store,
            calendar: try Self.calendar(competitionName: "PRIMERA DIVISION AUTONOMICA CADETE"),
            closing: accepted, matchesCreated: 7)
        await #expect(throws: DomainError.self) {
            try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        let runs = await store.ingestionRuns
        #expect(runs.count == 2)
        #expect(runs.first { $0.id == accepted.id }?.outcome == .succeeded,
                "una pasada fallida pisó a la que ya había cerrado bien")
        let own = try #require(runs.first { $0.id != accepted.id })
        #expect(own.outcome == .failed)
        #expect(own.error?.isEmpty == false)
        #expect(own.startedAt == Self.syncInstant)
    }

    /// **El ámbito que escribe empieza bloqueando la competición** (A-11·H-55).
    ///
    /// Es lo que pone en fila a dos pasadas de la misma competición: medido sin
    /// él, dos primeras sincronizaciones a la vez insertaban las mismas jornadas
    /// y una caía en `23505`, que no era un fallo de los datos. Que el bloqueo
    /// serialice lo afirma el nivel 3; aquí, que se pide.
    @Test("el ámbito que escribe bloquea la competición (A-11·H-55)")
    func theWriteScopeLocksTheCompetition() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.calendar())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(await store.competitionLocks == [competition.id])
    }

    static func accepted(_ competitionID: CompetitionID) throws -> IngestionRun {
        try IngestionRun(
            id: IngestionRunID(raw: UUID()), competitionID: competitionID,
            kind: .calendar, startedAt: Self.date("13-09-2025"),
            finishedAt: nil, outcome: .accepted)
    }

    /// Una pasada a la que **otra se le adelanta**: mientras ésta espera a la red,
    /// la otra cierra la aceptada que las dos adoptaron.
    static func overtaken(
        store: IngestionStore, calendar: FederationCalendar,
        closing accepted: IngestionRun, matchesCreated: Int
    ) -> IngestCalendar {
        IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: OvertakenFederationClient(
                inner: SpyFederationClient(returning: calendar),
                overtake: {
                    var other = try accepted.closed(as: .succeeded, at: Self.date("14-09-2025"))
                    other.matchesCreated = matchesCreated
                    await store.record(other)
                }),
            clock: FixedClock(instant: syncInstant),
            ids: SequentialUUIDProvider())
    }

    // ── D-104 · el rival es de una temporada ─────────────────────────────────

    /// Los dos rivales de Granollers **de la temporada anterior**: el `33710`
    /// era el A y el `33712` el B.
    static func granollersLastSeason(
        club: OpponentClubID, codes: Bool = true
    ) throws -> (season: Season, a: Team, b: Team) {
        let last = try Season(
            id: SeasonID(raw: UUID()), label: try SeasonLabel("2024/25"),
            federationSeasonID: "20", createdAt: Date(), updatedAt: Date())
        func rival(_ letter: String, _ code: String) throws -> Team {
            try Team(
                id: TeamID(raw: UUID()), opponentClubID: club, seasonID: last.id,
                category: .cadete, letter: letter, gender: .masculino, modality: .futbol11,
                federationTeamID: codes ? code : nil, createdAt: Date(), updatedAt: Date())
        }
        return (last, try rival("A", "33710"), try rival("B", "33712"))
    }

    static func granollers() throws -> OpponentClub {
        try OpponentClub(
            id: OpponentClubID(raw: UUID()), name: "E.C. GRANOLLERS",
            shortName: "Granollers", slug: try Slug("e-c-granollers"),
            federationClubID: "0013000001", createdAt: Date(), updatedAt: Date())
    }

    /// **El caso 2 de `D-104`**: de una temporada a otra, la federación
    /// intercambia los códigos del A y el B. La pasada de la temporada nueva
    /// crea **dos filas nuevas**, con la letra de este año, y no toca las del
    /// año pasado. Antes de `D-104` casaba por código con las viejas, y los
    /// partidos del A salían con la letra B.
    @Test("con los códigos del A y el B intercambiados, la temporada nueva tiene sus propias filas (D-104)")
    func swappedCodesGetNewRowsInTheNewSeason() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let club = try Self.granollers()
        let last = try Self.granollersLastSeason(club: club.id)

        let store = IngestionStore()
        await store.seed(seasons: [last.season], teams: [last.a, last.b])
        await store.seed(opponentClubs: [club])
        let calendar = try Self.calendar(matches: [
            Self.match(
                federationMatchID: "1",
                away: Self.teamRef(
                    id: "33712", name: "E.C. GRANOLLERS", letter: "A", club: "0013000001")),
            Self.match(
                federationMatchID: "2",
                home: Self.teamRef(
                    id: "33710", name: "E.C. GRANOLLERS", letter: "B", club: "0013000001")),
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar, store: store)

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let teams = await store.teams.filter { $0.opponentClubID == club.id }
        let thisSeason = teams.filter { $0.seasonID == season.id }
        #expect(Set(thisSeason.map { "\($0.federationTeamID ?? "-")=\($0.letter ?? "-")" })
                == ["33712=A", "33710=B"])
        // Las del año pasado, intactas.
        #expect(teams.first { $0.id == last.a.id } == last.a)
        #expect(teams.first { $0.id == last.b.id } == last.b)
        // Y los partidos de esta temporada apuntan a las filas de esta temporada.
        let newIDs = Set(thisSeason.map(\.id))
        let matches = await store.matches
        #expect(matches.count == 2)
        #expect(matches.allSatisfy { newIDs.contains($0.homeTeamID) || newIDs.contains($0.awayTeamID) })
    }

    /// **El rival sin código** (`F9-bis`) solo se reconoce por club, categoría y
    /// letra, que es justo lo que cambia de un año a otro. Por eso busca solo
    /// en su temporada: el Granollers A del año pasado no es el de éste.
    @Test("un rival sin código no casa por nombre con el de otra temporada (D-104)")
    func aCodelessOpponentIsNotReusedAcrossSeasons() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let club = try Self.granollers()
        let last = try Self.granollersLastSeason(club: club.id, codes: false)

        let store = IngestionStore()
        await store.seed(seasons: [last.season], teams: [last.a, last.b])
        await store.seed(opponentClubs: [club])
        let calendar = try Self.calendar(matches: [
            Self.match(
                away: Self.teamRef(
                    id: nil, name: "E.C. GRANOLLERS", letter: "A", club: "0013000001"))
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar, store: store)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let granollersA = await store.teams.filter {
            $0.opponentClubID == club.id && $0.letter == "A"
        }
        #expect(granollersA.count == 2)
        #expect(granollersA.contains { $0.seasonID == season.id })
        #expect(report.matchesCreated == 1)
    }

    // ── D-105 · la jornada de descanso es un partido contra el ficticio ──────

    /// La jornada 1 de un grupo impar: un partido normal y el de descanso, tal
    /// como los deja el adaptador (el ficticio sin código, sin fecha).
    static func roundWithRestDay() throws -> FederationCalendar {
        try Self.calendar(matches: [
            Self.match(federationMatchID: "5670185", date: Self.date("20-09-2025")),
            FederationMatch(
                federationMatchID: "5670186",
                home: Self.teamRef(
                    id: "8956086", name: "C.D. CHAMBERI DE MADRID", letter: "A", club: "0014267176"),
                away: Self.teamRef(
                    id: nil, name: "Equipo Fuera (No asignado)", letter: nil, club: nil),
                homeScore: nil, awayScore: nil, date: nil, kickoff: nil,
                venue: nil, venueCode: "103", isRestDay: true),
        ])
    }

    /// **El descanso se guarda**, con la fecha del primer día de su jornada y
    /// sin hora, y el ficticio queda como un rival más de esta temporada. Así
    /// la web ve en cada jornada quién descansa.
    @Test("el partido de descanso se guarda con la fecha de su jornada, contra el ficticio (D-105)")
    func theRestDayIsStoredWithItsRoundDate() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.roundWithRestDay())

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(report.matchesCreated == 2)
        #expect(!report.skipped.contains { $0.reason == .missingMatchDate })
        let teams = await store.teams
        let clubs = await store.opponentClubs
        let placeholderClub = try #require(clubs.first { $0.name == "Equipo Fuera (No asignado)" })
        let placeholder = try #require(teams.first { $0.opponentClubID == placeholderClub.id })
        #expect(placeholder.federationTeamID == nil)
        #expect(placeholder.seasonID == season.id)
        let rest = try #require(await store.matches.first { $0.awayTeamID == placeholder.id })
        #expect(rest.kickoff.date == Self.date("20-09-2025"))
        #expect(rest.kickoff.time == nil)
    }

    /// **El descanso se guarda marcado** (`D-114`): la racha y el resumen lo
    /// leen de la marca, sin reconocer al ficticio por su nombre. El partido
    /// normal de la misma jornada, sin marca.
    @Test("el partido de descanso se guarda marcado como descanso, y el normal no (D-114)")
    func theRestDayIsStoredMarked() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let (useCase, store, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.roundWithRestDay())

        _ = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        let matches = await store.matches
        let rest = try #require(matches.first { $0.federationMatchID == "5670186" })
        let normal = try #require(matches.first { $0.federationMatchID == "5670185" })
        #expect(rest.isRestDay)
        #expect(!normal.isRestDay)
    }

    /// **Un descanso guardado antes de `D-114` se marca en la pasada
    /// siguiente**: la marca es volátil, y la fuente la dice en cada pasada.
    /// Es lo que pone al día los descansos que ya había en la base.
    @Test("un descanso guardado sin marca se marca en la pasada siguiente (D-114)")
    func anUnmarkedRestDayGetsMarkedOnTheNextPass() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let store = IngestionStore()
        let (first, _, _) = await Self.pass(
            competition: competition, season: season, calendar: try Self.roundWithRestDay(), store: store)
        _ = try await first.execute(
            competitionID: competition.id, actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        // Como lo dejó una ingesta anterior a `D-114`: el mismo partido, sin marca.
        let stored = try #require(await store.matches.first { $0.federationMatchID == "5670186" })
        let unmarked = try Match(
            id: stored.id, competitionID: stored.competitionID, roundID: stored.roundID,
            kickoff: stored.kickoff, homeTeamID: stored.homeTeamID, awayTeamID: stored.awayTeamID,
            status: stored.status, federationMatchID: stored.federationMatchID,
            createdAt: stored.createdAt, updatedAt: stored.updatedAt)
        await store.save(unmarked)

        let second = IngestCalendar(
            unitOfWork: FakeUnitOfWork(store: store),
            federation: SpyFederationClient(returning: try Self.roundWithRestDay()),
            clock: FixedClock(instant: Self.syncInstant), ids: SequentialUUIDProvider())
        let report = try await second.execute(
            competitionID: competition.id, actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(report.matchesUpdated == 1)
        #expect(try #require(await store.matches.first { $0.federationMatchID == "5670186" }).isRestDay)
    }

    /// **Un partido sin fecha que no es descanso sigue sin guardarse**: la
    /// fecha de la jornada solo se presta al descanso. Inventarla para un
    /// partido de verdad es lo que `D-75` prohíbe.
    @Test("un partido normal sin fecha no toma la de su jornada (D-105, D-75)")
    func aNormalMatchWithoutDateIsStillSkipped() async throws {
        let season = try Self.season()
        let competition = try Self.competition(seasonID: season.id)
        let calendar = try Self.calendar(matches: [
            Self.match(federationMatchID: "1", date: Self.date("20-09-2025")),
            Self.match(
                federationMatchID: "2",
                home: Self.teamRef(id: "8956086", name: "C.D. CHAMBERI DE MADRID", letter: "A", club: nil),
                date: nil),
        ])
        let (useCase, _, _) = await Self.pass(
            competition: competition, season: season, calendar: calendar)

        let report = try await useCase.execute(
            competitionID: competition.id,
            actor: .init(clubSlug: try Slug("atleti"), isSystem: true))

        #expect(report.matchesCreated == 1)
        #expect(report.skipped.contains { $0.reason == .missingMatchDate })
    }

    /// **El ficticio es uno por categoría**: sin el `-1`, el del alevín y el
    /// del cadete de la misma temporada son dos filas, y la pasada del cadete
    /// no le apunta su descanso al ficticio del alevín.
    @Test("el ficticio de una categoría no es el de otra en la misma temporada (D-105)")
    func eachCategoryHasItsOwnPlaceholder() async throws {
        let season = try Self.season()
        let cadete = try Self.competition(seasonID: season.id)
        let alevin = try Self.competition(seasonID: season.id, ageCategory: .alevin)
        let store = IngestionStore()
        await store.seed(competitions: [alevin])

        for competition in [cadete, alevin] {
            let (useCase, _, _) = await Self.pass(
                competition: competition, season: season,
                calendar: try Self.roundWithRestDay(), store: store)
            _ = try await useCase.execute(
                competitionID: competition.id,
                actor: .init(clubSlug: try Slug("atleti"), isSystem: true))
        }

        let clubs = await store.opponentClubs
        let placeholderClub = try #require(clubs.first { $0.name == "Equipo Fuera (No asignado)" })
        let placeholders = await store.teams.filter { $0.opponentClubID == placeholderClub.id }
        #expect(Set(placeholders.map(\.category)) == [.cadete, .alevin])
    }
}

/// El cliente de una pasada **adelantada**: antes de devolver el calendario deja
/// que otra haga lo suyo, que es cerrar la fila que las dos adoptaron (H-55).
struct OvertakenFederationClient: FederationClient {
    let inner: SpyFederationClient
    let overtake: @Sendable () async throws -> Void

    func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        try await overtake()
        return try await inner.fetchCalendar(coordinate)
    }
    func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        try await inner.fetchStandings(coordinate, round: round)
    }
    func fetchScorers(_ coordinate: FederationCoordinate) async throws -> FederationScorerTable {
        try await inner.fetchScorers(coordinate)
    }
    func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        try inner.coordinate(fromCalendarURL: url)
    }
}
