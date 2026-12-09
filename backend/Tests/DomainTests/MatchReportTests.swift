import Foundation
import Testing
@testable import Domain

/// Nivel 1 (§8.1): las reglas del acta de un partido (R7.5), **cero I/O**: la hora
/// de comienzo, los minutos, el minuto, el comentario, los estados de la
/// convocatoria, la forma del gol y de la tarjeta, y lo que el acta deja fijo
/// (`D-128` a `D-137`).
@Suite("MatchReport · D-128 a D-137 · las reglas del acta")
struct MatchReportTests {

    // ── La hora de comienzo (D-133, punto 1) ────────────────────────────────

    /// El 18 de mayo, como guarda el dominio las fechas sin hora: a las 00:00 UTC.
    static let may18 = Date(timeIntervalSince1970: 1_779_062_400)  // 2026-05-18T00:00:00Z

    static func instant(_ iso: String) -> Date {
        try! Date(iso, strategy: .iso8601)
    }

    @Test("con hora, empieza a esa hora de Madrid", arguments: [
        ("2026-05-18T09:59:59Z", false),  // 11:59:59 en Madrid (CEST)
        ("2026-05-18T10:00:00Z", true),   // 12:00
    ])
    func startsAtItsTime(_ iso: String, _ started: Bool) {
        let kickoff = Kickoff(date: Self.may18, time: WallClockTime(hour: 12, minute: 0))
        #expect(kickoff.hasStarted(on: Self.instant(iso)) == started)
    }

    @Test("sin hora, cuenta el final del día de Madrid", arguments: [
        ("2026-05-18T21:59:59Z", false),  // 23:59:59 en Madrid
        ("2026-05-18T22:00:00Z", true),   // las 00:00 del día siguiente
    ])
    func withoutTimeStartsAtTheEndOfTheDay(_ iso: String, _ started: Bool) {
        let kickoff = Kickoff(date: Self.may18)
        #expect(kickoff.hasStarted(on: Self.instant(iso)) == started)
    }

    // ── Desde cuándo se apunta el acta (D-164) ──────────────────────────────

    @Test("el acta se abre dos horas antes de la hora de comienzo")
    func reportOpensTwoHoursEarly() {
        #expect(Kickoff.reportOpensMinutesEarly == 120)
    }

    @Test("con hora, se apunta desde dos horas antes, en Madrid", arguments: [
        ("2026-05-18T07:59:59Z", false),  // 09:59:59 en Madrid (CEST), con el partido a las 12:00
        ("2026-05-18T08:00:00Z", true),   // 10:00
    ])
    func withTimeOpensTwoHoursEarly(_ iso: String, _ open: Bool) {
        let kickoff = Kickoff(date: Self.may18, time: WallClockTime(hour: 12, minute: 0))
        #expect(kickoff.reportIsOpen(on: Self.instant(iso)) == open)
    }

    @Test("sin hora, sin margen: desde el final del día de Madrid", arguments: [
        ("2026-05-18T21:59:59Z", false),  // 23:59:59 en Madrid
        ("2026-05-18T22:00:00Z", true),   // las 00:00 del día siguiente
    ])
    func withoutTimeOpensAtTheEndOfTheDay(_ iso: String, _ open: Bool) {
        let kickoff = Kickoff(date: Self.may18)
        #expect(kickoff.reportIsOpen(on: Self.instant(iso)) == open)
    }

    @Test("el instante en que se abre: con hora, dos horas antes; sin hora, el final del día de Madrid")
    func reportOpensAt() {
        let withTime = Kickoff(date: Self.may18, time: WallClockTime(hour: 12, minute: 0))
        #expect(withTime.reportOpensAt == Self.instant("2026-05-18T08:00:00Z"))
        #expect(Kickoff(date: Self.may18).reportOpensAt == Self.instant("2026-05-18T22:00:00Z"))
    }

    // ── Casar un gol del club con el del acta (D-167) ───────────────────────

    @Test("el margen es de 3 minutos; sin minuto los dos, son iguales; con uno solo, no", arguments: [
        (40, 37, 3), (40, 40, 0), (37, 40, 3),
    ])
    func goalMinuteDistanceWithinTheMargin(_ club: Int, _ report: Int, _ distance: Int) throws {
        #expect(MatchReportRules.goalMinutesMargin == 3)
        #expect(MatchReportRules.goalMinuteDistance(try MatchMinute(club), try MatchMinute(report)) == distance)
        #expect(MatchReportRules.goalMinuteDistance(nil, nil) == 0)
    }

    @Test("a más de 3, o con un solo minuto, no caben")
    func goalMinuteDistanceOutsideTheMargin() throws {
        #expect(MatchReportRules.goalMinuteDistance(try MatchMinute(36), try MatchMinute(40)) == nil)
        #expect(MatchReportRules.goalMinuteDistance(nil, try MatchMinute(40)) == nil)
        #expect(MatchReportRules.goalMinuteDistance(try MatchMinute(40), nil) == nil)
    }

    // ── Los minutos jugados, el minuto y el comentario ──────────────────────

    @Test("los minutos jugados van de 1 a 120 (D-134)", arguments: [1, 70, 120])
    func acceptsMinutesPlayed(_ value: Int) throws {
        #expect(try MinutesPlayed(value).value == value)
    }

    @Test("con 0 no ha jugado, y más de 120 no cabe", arguments: [0, 121, -5])
    func rejectsMinutesPlayed(_ value: Int) {
        #expect(throws: DomainError.invalidValue(field: "minutes", reason: "tienen que ir del 1 al 120")) {
            try MinutesPlayed(value)
        }
    }

    @Test("el minuto de un gol o una tarjeta va de 0 a 120", arguments: [0, 45, 120])
    func acceptsMatchMinute(_ value: Int) throws {
        #expect(try MatchMinute(value).value == value)
    }

    @Test("un minuto negativo o de más de 120 no vale", arguments: [-1, 121])
    func rejectsMatchMinute(_ value: Int) {
        #expect(throws: DomainError.invalidValue(field: "minute", reason: "tiene que ir del 0 al 120")) {
            try MatchMinute(value)
        }
    }

    @Test("el comentario se recorta, y vacío no se guarda")
    func trimsTheComment() throws {
        #expect(try EntryComment.make("  tras robo  ")?.value == "tras robo")
        #expect(try EntryComment.make("   ") == nil)
        #expect(try EntryComment.make(nil) == nil)
    }

    @Test("el comentario cabe en 500 caracteres, y no en 501")
    func limitsTheComment() throws {
        #expect(try EntryComment.make(String(repeating: "a", count: 500))?.value.count == 500)
        #expect(throws: DomainError.invalidValue(field: "comment", reason: "no puede pasar de 500 caracteres")) {
            try EntryComment.make(String(repeating: "a", count: 501))
        }
    }

    /// `D-172` (auditoría 003, H-136): se cuenta lo que se ve. Un balón son dos puntos de código y cuenta uno.
    @Test("el tope se cuenta en caracteres que se ven: 500 banderas caben, 501 no (D-172)")
    func countsWhatTheWriterSees() throws {
        #expect(try EntryComment.make(String(repeating: "🇪🇸", count: 500))?.value.count == 500)
        #expect(try EntryComment.make(String(repeating: "⚽️", count: 500)) != nil)
        #expect(throws: DomainError.self) { try EntryComment.make(String(repeating: "🇪🇸", count: 501)) }
    }

    /// H-133: el `\0` llegaba a Postgres y salía en un 500. Los saltos de línea, en cambio, son de un comentario.
    @Test("un carácter de control no entra en el comentario; un salto de línea, sí")
    func controlCharactersAreRejected() throws {
        #expect(throws: DomainError.self) { try EntryComment.make("a\u{0000}b") }
        #expect(throws: DomainError.self) { try EntryComment.make("a\u{0007}b") }
        #expect(try EntryComment.make("primera línea\nsegunda\r\ntercera\tfin")?.value
            == "primera línea\nsegunda\r\ntercera\tfin")
        #expect(try EntryComment.make("👨‍👩‍👧 en la grada")?.value == "👨‍👩‍👧 en la grada")
    }

    // ── El equipo y el jugador del apunte (D-128) ───────────────────────────

    static let home = TeamID(raw: UUID())
    static let away = TeamID(raw: UUID())

    @Test("el equipo del apunte es uno de los dos del partido, y propio")
    func acceptsATeamOfTheMatch() throws {
        try MatchReportRules.requireTeam(Self.home, isOwn: true, playsIn: (Self.home, Self.away))
        try MatchReportRules.requireTeam(Self.away, isOwn: true, playsIn: (Self.home, Self.away))
    }

    @Test("un equipo que no juega el partido, o un rival, no valen")
    func rejectsAnotherTeam() {
        let other = TeamID(raw: UUID())
        #expect(throws: DomainError.teamNotInMatch(team: other.description)) {
            try MatchReportRules.requireTeam(other, isOwn: true, playsIn: (Self.home, Self.away))
        }
        #expect(throws: DomainError.teamNotInMatch(team: Self.away.description)) {
            try MatchReportRules.requireTeam(Self.away, isOwn: false, playsIn: (Self.home, Self.away))
        }
    }

    @Test("el jugador es del club en la temporada del partido, en cualquier equipo")
    func requiresThePlayerInTheSeason() throws {
        let season = SeasonID(raw: UUID())
        let player = PlayerID(raw: UUID())
        try MatchReportRules.requirePlayer(player, inSeason: season, matchSeason: season)
        #expect(throws: DomainError.playerNotInSeason(player: player.description)) {
            try MatchReportRules.requirePlayer(player, inSeason: SeasonID(raw: UUID()), matchSeason: season)
        }
    }

    // ── La convocatoria (D-134) ─────────────────────────────────────────────

    @Test("antes de la hora se apunta convocado, baja médica o sanción",
          arguments: [AppearanceStatus.convocadoSinMinutos, .bajaMedica, .sancionado])
    func acceptsStatusBeforeKickoff(_ status: AppearanceStatus) throws {
        try MatchReportRules.requireCanRecord(status, started: false)
    }

    @Test("«Jugado», solo desde la hora de comienzo")
    func playedOnlyAfterKickoff() throws {
        try MatchReportRules.requireCanRecord(.jugado, started: true)
        #expect(throws: DomainError.matchNotStarted) {
            try MatchReportRules.requireCanRecord(.jugado, started: false)
        }
    }

    @Test("desde la hora, «Convocado sin minutos» y «Jugado» pasan del uno al otro")
    func switchesBetweenConvokedAndPlayed() throws {
        try MatchReportRules.requireChange(from: .convocadoSinMinutos, to: .jugado, started: true)
        try MatchReportRules.requireChange(from: .jugado, to: .convocadoSinMinutos, started: true)
    }

    @Test("quedarse en el mismo estado siempre vale",
          arguments: [AppearanceStatus.convocadoSinMinutos, .bajaMedica, .sancionado])
    func keepingTheSameStatusIsFine(_ status: AppearanceStatus) throws {
        try MatchReportRules.requireChange(from: status, to: status, started: false)
    }

    @Test("los demás cambios son borrar y volver a apuntar", arguments: [
        (AppearanceStatus.bajaMedica, AppearanceStatus.sancionado),
        (.convocadoSinMinutos, .bajaMedica),
        (.sancionado, .jugado),
        (.jugado, .bajaMedica),
    ])
    func rejectsOtherChanges(_ from: AppearanceStatus, _ to: AppearanceStatus) {
        #expect(throws: DomainError.statusChangeNotAllowed(from: from.rawValue, to: to.rawValue)) {
            try MatchReportRules.requireChange(from: from, to: to, started: true)
        }
    }

    @Test("antes de la hora, pasar a «Jugado» es que el partido no ha empezado")
    func playedBeforeKickoffIsNotStarted() {
        #expect(throws: DomainError.matchNotStarted) {
            try MatchReportRules.requireChange(from: .convocadoSinMinutos, to: .jugado, started: false)
        }
    }

    @Test("el titular, solo con «Jugado» (D-170)")
    func starterOnlyWhenPlayed() throws {
        try MatchReportRules.requireStarter(true, for: .jugado)
        try MatchReportRules.requireStarter(false, for: .convocadoSinMinutos)
        #expect(throws: DomainError.invalidValue(field: "starter", reason: "solo con «Jugado»")) {
            try MatchReportRules.requireStarter(true, for: .convocadoSinMinutos)
        }
    }

    @Test("dejar «Jugado» quita el titular, como los minutos (D-170)")
    func leavingPlayedClearsTheStarter() {
        #expect(MatchReportRules.isStarter(true, after: .jugado))
        #expect(!MatchReportRules.isStarter(true, after: .convocadoSinMinutos))
    }

    @Test("el titular que trajo el acta no se quita (D-170, DW-56)")
    func theReportStarterStays() throws {
        try MatchReportRules.requireKeepsReportStarter(true, reportStarter: true)
        try MatchReportRules.requireKeepsReportStarter(false, reportStarter: false)
        #expect(throws: DomainError.lockedByMatchReport(field: "starter")) {
            try MatchReportRules.requireKeepsReportStarter(false, reportStarter: true)
        }
        let player = PlayerID(raw: UUID())
        let copy = MatchReportCopy(loadedAt: Self.may18, lineup: [
            ReportLineupEntry(playerID: player, teamID: TeamID(raw: UUID()), status: .jugado, isStarter: true)])
        #expect(copy.isStarter(player))
        #expect(!copy.isStarter(PlayerID(raw: UUID())))
    }

    @Test("los minutos, solo con «Jugado» (D-42)")
    func minutesOnlyWhenPlayed() throws {
        let minutes = try MinutesPlayed(60)
        try MatchReportRules.requireMinutes(minutes, for: .jugado)
        try MatchReportRules.requireMinutes(nil, for: .bajaMedica)
        #expect(throws: DomainError.invalidValue(field: "minutes", reason: "solo con «Jugado»")) {
            try MatchReportRules.requireMinutes(minutes, for: .convocadoSinMinutos)
        }
    }

    @Test("pasar de «Jugado» a «Convocado sin minutos» borra los minutos (R7.3, P4)")
    func leavingPlayedClearsTheMinutes() throws {
        let minutes = try MinutesPlayed(60)
        #expect(MatchReportRules.minutes(minutes, after: .convocadoSinMinutos) == nil)
        #expect(MatchReportRules.minutes(minutes, after: .jugado) == minutes)
    }

    // ── Goles y tarjetas: cuándo se añaden (D-133, D-137) ───────────────────

    @Test("un gol o una tarjeta se añaden desde la hora y sin el acta cargada")
    func addsEntriesAfterKickoffWithoutReport() throws {
        try MatchReportRules.requireCanAddEntry(started: true, reportLoaded: false)
    }

    @Test("antes de la hora, no")
    func noEntriesBeforeKickoff() {
        #expect(throws: DomainError.matchNotStarted) {
            try MatchReportRules.requireCanAddEntry(started: false, reportLoaded: false)
        }
    }

    @Test("con el acta cargada, tampoco")
    func noEntriesWithTheReportLoaded() {
        #expect(throws: DomainError.matchReportLoaded) {
            try MatchReportRules.requireCanAddEntry(started: true, reportLoaded: true)
        }
    }

    @Test("lo que trajo el acta no se borra; lo del club, sí (D-137)")
    func reportEntriesAreNotDeleted() throws {
        try MatchReportRules.requireCanDelete(fromReport: false)
        #expect(throws: DomainError.lockedByMatchReport(field: "id")) {
            try MatchReportRules.requireCanDelete(fromReport: true)
        }
    }

    // ── La forma del gol (D-52, D-135) ──────────────────────────────────────

    static let scorer = PlayerID(raw: UUID())
    static let assistant = PlayerID(raw: UUID())

    static func goal(
        scorer: PlayerID? = scorer, assist: PlayerID? = nil, assisted: Bool = false,
        minute: Int? = nil, zone: GoalZone? = nil, shotSide: GoalSide? = nil,
        playType: GoalPlayType? = nil, ownGoal: Bool = false
    ) throws -> GoalShape {
        GoalShape(scorer: scorer, assist: assist, assisted: assisted,
                  minute: try minute.map(MatchMinute.init), zone: zone, shotSide: shotSide,
                  playType: playType, ownGoal: ownGoal)
    }

    @Test("un gol con solo el equipo que marca vale (D-135, punto 7)")
    func acceptsABareGoal() throws {
        try MatchReportRules.requireShape(try Self.goal(scorer: nil))
    }

    @Test("un penalti desde el área de penalti y sin lado del remate vale")
    func acceptsAPenalty() throws {
        try MatchReportRules.requireShape(try Self.goal(zone: .areaPenalti, playType: .penalti))
    }

    @Test("un penalti fuera del área, o con lado del remate, no vale (D-135, punto 5)")
    func rejectsAWrongPenalty() {
        #expect(throws: DomainError.invalidValue(field: "zone", reason: "un penalti no se tira fuera del área")) {
            try MatchReportRules.requireShape(try Self.goal(zone: .fueraArea, playType: .penalti))
        }
        #expect(throws: DomainError.invalidValue(field: "shotSide", reason: "un penalti no tiene lado del remate")) {
            try MatchReportRules.requireShape(try Self.goal(shotSide: .izquierda, playType: .penalti))
        }
    }

    @Test("un gol de jugada fuera del área y con lado del remate vale")
    func acceptsAnOpenPlayGoalFromOutside() throws {
        try MatchReportRules.requireShape(try Self.goal(zone: .fueraArea, shotSide: .derecha, playType: .juegoAbierto))
    }

    @Test("con asistente, hubo asistencia; y nadie se asiste a sí mismo")
    func assistRules() throws {
        try MatchReportRules.requireShape(try Self.goal(assist: Self.assistant, assisted: true))
        try MatchReportRules.requireShape(try Self.goal(scorer: nil, assisted: true))
        #expect(throws: DomainError.invalidValue(field: "assisted", reason: "con asistente, hubo asistencia")) {
            try MatchReportRules.requireShape(try Self.goal(assist: Self.assistant, assisted: false))
        }
        #expect(throws: DomainError.invalidValue(field: "assistPlayerId", reason: "nadie se asiste a sí mismo")) {
            try MatchReportRules.requireShape(try Self.goal(assist: Self.scorer, assisted: true))
        }
    }

    @Test("un gol en propia puerta no tiene asistencia (D-52)")
    func ownGoalHasNoAssist() {
        #expect(throws: DomainError.invalidValue(field: "assisted", reason: "un gol en propia puerta no tiene asistencia")) {
            try MatchReportRules.requireShape(try Self.goal(assisted: true, ownGoal: true))
        }
    }

    @Test("un gol en propia puerta lleva la jugada del rival que lo provocó (D-152)")
    func ownGoalKeepsTheRivalPlay() throws {
        try MatchReportRules.requireShape(try Self.goal(playType: .trasCorner, ownGoal: true))
    }

    // ── Lo que el acta deja fijo en un gol (D-135, punto 6; D-137) ──────────

    @Test("en un gol del acta se elige el tipo de jugada del gol normal y se completa el desglose")
    func completesAReportGoal() throws {
        let before = try Self.goal(minute: 30)
        let after = try Self.goal(minute: 30, zone: .areaChica, shotSide: .centro, playType: .trasCorner)
        try MatchReportRules.requireReportGoalChange(from: before, to: after)
    }

    @Test("en un gol del acta no cambian el goleador ni el minuto")
    func keepsScorerAndMinuteOfAReportGoal() throws {
        let before = try Self.goal(minute: 30)
        #expect(throws: DomainError.lockedByMatchReport(field: "scorerPlayerId")) {
            try MatchReportRules.requireReportGoalChange(from: before, to: try Self.goal(scorer: Self.assistant, minute: 30))
        }
        #expect(throws: DomainError.lockedByMatchReport(field: "minute")) {
            try MatchReportRules.requireReportGoalChange(from: before, to: try Self.goal(minute: 31))
        }
    }

    @Test("en un gol del acta, ni se vuelve penalti, ni deja de serlo", arguments: [
        (GoalPlayType?.none, GoalPlayType?.some(.penalti)),
        (.penalti, .juegoAbierto),
    ])
    func keepsPenaltyOfAReportGoal(_ from: GoalPlayType?, _ to: GoalPlayType?) throws {
        #expect(throws: DomainError.lockedByMatchReport(field: "playType")) {
            try MatchReportRules.requireReportGoalChange(from: try Self.goal(playType: from), to: try Self.goal(playType: to))
        }
    }

    @Test("en un gol del acta, ni se vuelve en propia puerta, ni deja de serlo (D-152)", arguments: [false, true])
    func keepsOwnGoalOfAReportGoal(_ ownGoal: Bool) throws {
        #expect(throws: DomainError.lockedByMatchReport(field: "ownGoal")) {
            try MatchReportRules.requireReportGoalChange(
                from: try Self.goal(ownGoal: ownGoal), to: try Self.goal(ownGoal: !ownGoal))
        }
    }

    @Test("en un gol del acta en propia puerta se elige la jugada del rival (D-152)")
    func choosesTheRivalPlayOfAReportOwnGoal() throws {
        try MatchReportRules.requireReportGoalChange(
            from: try Self.goal(ownGoal: true), to: try Self.goal(playType: .trasCorner, ownGoal: true))
    }

    // ── La tarjeta (D-45, D-136, D-137) ─────────────────────────────────────

    @Test("la segunda amarilla es una roja, y sin una amarilla suelta en el partido")
    func secondYellowRules() throws {
        try MatchReportRules.requireCard(.roja, isSecondYellow: true, looseYellow: false)
        try MatchReportRules.requireCard(.amarilla, isSecondYellow: false, looseYellow: true)
        #expect(throws: DomainError.invalidValue(field: "isSecondYellow", reason: "solo con una roja")) {
            try MatchReportRules.requireCard(.amarilla, isSecondYellow: true, looseYellow: false)
        }
        #expect(throws: DomainError.looseYellowExists) {
            try MatchReportRules.requireCard(.roja, isSecondYellow: true, looseYellow: true)
        }
    }

    @Test("en una tarjeta del acta, solo el comentario cambia")
    func reportCardsOnlyChangeTheComment() throws {
        let card = CardShape(type: .amarilla, isSecondYellow: false, minute: try MatchMinute(20))
        try MatchReportRules.requireReportCardChange(from: card, to: card)
        #expect(throws: DomainError.lockedByMatchReport(field: "type")) {
            try MatchReportRules.requireReportCardChange(
                from: card, to: CardShape(type: .roja, isSecondYellow: false, minute: card.minute))
        }
        #expect(throws: DomainError.lockedByMatchReport(field: "isSecondYellow")) {
            try MatchReportRules.requireReportCardChange(
                from: CardShape(type: .roja, isSecondYellow: true, minute: card.minute),
                to: CardShape(type: .roja, isSecondYellow: false, minute: card.minute))
        }
        #expect(throws: DomainError.lockedByMatchReport(field: "minute")) {
            try MatchReportRules.requireReportCardChange(
                from: card, to: CardShape(type: .amarilla, isSecondYellow: false, minute: nil))
        }
    }
}

/// La convocatoria y la copia del acta (R7.6, `D-134`, punto 4): qué fila ha
/// cambiado el club y a quién ha quitado. Compara el servidor; la web solo pinta.
@Suite("MatchReport · D-134 · lo que el club ha cambiado del acta")
struct MatchReportCopyTests {
    static let now = Date(timeIntervalSince1970: 1_779_062_400)
    static let match = MatchID(raw: UUID())
    static let team = TeamID(raw: UUID())

    static func row(_ player: PlayerID, _ status: AppearanceStatus) -> Appearance {
        Appearance(id: AppearanceID(raw: UUID()), playerID: player, matchID: match, teamID: team,
                   status: status, createdAt: now, updatedAt: now)
    }

    static func copy(_ entries: [(PlayerID, AppearanceStatus)]) -> MatchReportCopy {
        MatchReportCopy(loadedAt: now, lineup: entries.map {
            ReportLineupEntry(playerID: $0.0, teamID: team, status: $0.1)
        })
    }

    @Test("una fila con el estado que trajo el acta no ha cambiado")
    func sameStatusIsUnchanged() {
        let juan = PlayerID(raw: UUID())
        #expect(!Self.copy([(juan, .jugado)]).changed(Self.row(juan, .jugado)))
    }

    @Test("con otro estado, o un jugador que el acta no traía, ha cambiado")
    func otherStatusOrNewPlayerIsChanged() {
        let (juan, pedro) = (PlayerID(raw: UUID()), PlayerID(raw: UUID()))
        let copy = Self.copy([(juan, .convocadoSinMinutos)])
        #expect(copy.changed(Self.row(juan, .jugado)))
        #expect(copy.changed(Self.row(pedro, .bajaMedica)))
    }

    @Test("cómo trajo el acta a un jugador, o nada si no lo traía (enmienda a D-134)")
    func reportStatusOfPlayer() {
        let (juan, pedro) = (PlayerID(raw: UUID()), PlayerID(raw: UUID()))
        let copy = Self.copy([(juan, .convocadoSinMinutos)])
        #expect(copy.status(of: juan) == .convocadoSinMinutos)
        #expect(copy.status(of: pedro) == nil)
    }

    @Test("lo que trajo el acta no se borra (enmienda a D-134)")
    func reportRowsAreNotRemoved() throws {
        #expect(throws: DomainError.lockedByMatchReport(field: "id")) {
            try MatchReportRules.requireCanRemove(reportStatus: .convocadoSinMinutos)
        }
        #expect(throws: DomainError.lockedByMatchReport(field: "id")) {
            try MatchReportRules.requireCanRemove(reportStatus: .jugado)
        }
        try MatchReportRules.requireCanRemove(reportStatus: nil)
    }

    @Test("el «Jugado» del acta no baja; el suplente del acta sube y vuelve (enmienda a D-134)")
    func reportPlayedDoesNotGoDown() throws {
        #expect(throws: DomainError.lockedByMatchReport(field: "status")) {
            try MatchReportRules.requireKeepsReport(.convocadoSinMinutos, reportStatus: .jugado)
        }
        try MatchReportRules.requireKeepsReport(.jugado, reportStatus: .jugado)
        try MatchReportRules.requireKeepsReport(.jugado, reportStatus: .convocadoSinMinutos)
        try MatchReportRules.requireKeepsReport(.convocadoSinMinutos, reportStatus: .convocadoSinMinutos)
        try MatchReportRules.requireKeepsReport(.convocadoSinMinutos, reportStatus: nil)
    }

    @Test("los que el acta traía y ya no tienen fila son los que ha quitado el club")
    func removedAreTheOnesWithoutRow() {
        let (juan, pedro, luis) = (PlayerID(raw: UUID()), PlayerID(raw: UUID()), PlayerID(raw: UUID()))
        let copy = Self.copy([(juan, .jugado), (pedro, .convocadoSinMinutos), (luis, .jugado)])
        let removed = copy.removed(keeping: [Self.row(juan, .jugado), Self.row(luis, .convocadoSinMinutos)])
        #expect(removed.map(\.playerID) == [pedro])
    }
}
