import Application
import Domain
import Foundation

/// Los dobles del nivel 2 (§8.1, Plan §5): *"orquestación con los puertos
/// falseados: `FederationClient` en memoria, `Clock` y `UUIDProvider` fijos.
/// Sin I/O"*.
///
/// **No son un mini-ORM.** Guardan por `id` y devuelven listas, que es todo lo
/// que los puertos de F5 prometen. Lo que aquí **no** hay —y es deliberado— son
/// las restricciones de §3.5: si el caso de uso escribiera dos filas que el
/// `UNIQUE` rechazaría, estos dobles lo aceptarían tan contentos. Cazar eso es
/// del nivel 3, y por eso F5 tiene los dos.

/// El almacén compartido. Es un `actor` porque los repositorios son `Sendable` y
/// mutan; no porque haya concurrencia que probar.
actor IngestionStore {
    /// El club del tenant. F6 lo necesita porque de `Club.federation` sale **qué
    /// adaptador** se usa (`D-17`), y eso es una decisión del recorrido, no del
    /// cableado.
    var club: Club?
    var seasons: [Season] = []
    var competitions: [Competition] = []
    var rounds: [Round] = []
    var opponentClubs: [OpponentClub] = []
    var teams: [Team] = []
    var matches: [Match] = []
    var ingestionRuns: [IngestionRun] = []
    var standingRows: [StandingRow] = []
    var leagueScorers: [LeagueScorer] = []
    /// `D-68`, F10. La escribe el club y la **completa** el enganche.
    var teamRegistrations: [TeamRegistration] = []
    /// R6.6: la plantilla y los perfiles (`D-119`). `deletedPlayers` guarda las
    /// filas dadas de baja, que el puerto ya no ve (`D-36`).
    var players: [Player] = []
    var deletedPlayers: [Player] = []
    var playerProfiles: [PlayerProfile] = []
    /// R7.6: la convocatoria (las borradas, aparte, como la plantilla) y la copia
    /// del acta de cada partido que la tiene (`D-133`).
    var appearances: [Appearance] = []
    var deletedAppearances: [Appearance] = []
    var reportCopies: [MatchID: MatchReportCopy] = [:]
    /// El reloj del directo de cada partido (`D-166`); sin entrada, vacío.
    var clocks: [MatchID: MatchClock] = [:]
    /// R7.7: los goles, y los borrados aparte.
    var goals: [Goal] = []
    var deletedGoals: [Goal] = []
    /// R7.8: las tarjetas, y las borradas aparte.
    var cards: [Card] = []
    var deletedCards: [Card] = []
    /// AD.4a: los cambios del directo, y los deshechos.
    var substitutions: [Substitution] = []
    var deletedSubstitutions: [Substitution] = []

    /// **Cuántas escrituras ha recibido el almacén**, sea cual sea la tabla.
    ///
    /// Existe por `C-C.1`: *"el `/preview` no persiste nada"* es una afirmación
    /// sobre **todas** las tablas, y comprobarla contando filas obliga a enumerar
    /// las que hoy hay —y a acordarse de la que añada la fase siguiente—. Un
    /// contador en el punto de paso no se puede olvidar.
    var writes = 0

    /// Cuántas veces se abrió un ámbito de tenant. Lo mira el test de
    /// atomicidad: la pasada escribe en **uno**.
    var scopesOpened = 0

    func seed(club: Club) { self.club = club }

    func seed(seasons: [Season] = [], competitions: [Competition] = [],
              rounds: [Round] = [], opponentClubs: [OpponentClub] = [],
              teams: [Team] = [], matches: [Match] = [],
              standingRows: [StandingRow] = [],
              leagueScorers: [LeagueScorer] = []) {
        self.seasons += seasons
        self.standingRows += standingRows
        self.leagueScorers += leagueScorers
        self.competitions += competitions
        self.rounds += rounds
        self.opponentClubs += opponentClubs
        self.teams += teams
        self.matches += matches
    }

    func openScope() { scopesOpened += 1 }

    /// Las competiciones que una pasada bloqueó para escribir (A-11·H-55).
    var competitionLocks: [CompetitionID] = []
    func noteLock(_ id: CompetitionID) { competitionLocks.append(id) }
    var teamLocks: [TeamID] = []
    func noteLock(_ id: TeamID) { teamLocks.append(id) }

    func seed(teamRegistrations rows: [TeamRegistration]) { self.teamRegistrations += rows }

    func save(_ value: Season) { upsert(&seasons, value) { $0.id == value.id } }
    func save(_ value: Competition) { upsert(&competitions, value) { $0.id == value.id } }
    func save(_ value: Round) { upsert(&rounds, value) { $0.id == value.id } }
    func save(_ value: OpponentClub) { upsert(&opponentClubs, value) { $0.id == value.id } }
    func save(_ value: Team) { upsert(&teams, value) { $0.id == value.id } }
    func save(_ value: Match) { upsert(&matches, value) { $0.id == value.id } }
    func save(_ value: Player) { upsert(&players, value) { $0.id == value.id } }
    func save(_ value: PlayerProfile) { upsert(&playerProfiles, value) { $0.id == value.id } }
    func save(_ value: Appearance) { upsert(&appearances, value) { $0.id == value.id } }
    func deleteAppearance(_ id: AppearanceID) {
        guard let index = appearances.firstIndex(where: { $0.id == id }) else { return }
        writes += 1
        deletedAppearances.append(appearances.remove(at: index))
    }
    func seed(reportCopy: MatchReportCopy, for match: MatchID) { reportCopies[match] = reportCopy }
    func saveReportCopy(_ copy: MatchReportCopy, for match: MatchID) {
        writes += 1
        reportCopies[match] = copy
    }
    func saveClock(_ clock: MatchClock, for match: MatchID) {
        writes += 1
        clocks[match] = clock
    }
    func save(_ value: Goal) { upsert(&goals, value) { $0.id == value.id } }
    func save(_ value: Card) { upsert(&cards, value) { $0.id == value.id } }
    func save(_ value: Substitution) { upsert(&substitutions, value) { $0.id == value.id } }
    func deleteSubstitution(_ id: SubstitutionID) {
        guard let index = substitutions.firstIndex(where: { $0.id == id }) else { return }
        writes += 1
        deletedSubstitutions.append(substitutions.remove(at: index))
    }
    func deleteCard(_ id: CardID) {
        guard let index = cards.firstIndex(where: { $0.id == id }) else { return }
        writes += 1
        deletedCards.append(cards.remove(at: index))
    }
    func deleteGoal(_ id: GoalID) {
        guard let index = goals.firstIndex(where: { $0.id == id }) else { return }
        writes += 1
        deletedGoals.append(goals.remove(at: index))
    }
    func deletePlayer(_ id: PlayerID) {
        guard let index = players.firstIndex(where: { $0.id == id }) else { return }
        writes += 1
        deletedPlayers.append(players.remove(at: index))
    }
    func save(_ value: TeamRegistration) {
        upsert(&teamRegistrations, value) { $0.id == value.id }
    }
    /// **Upsert por `id`, como el adaptador de verdad desde F10-bis** ([D-96]):
    /// escribir dos veces la misma pasada la **cierra**, no la duplica. Un doble
    /// que siguiera añadiendo dejaría al nivel 2 incapaz de ver el defecto que
    /// esta mini-fase existe para arreglar.
    func record(_ value: IngestionRun) { upsert(&ingestionRuns, value) { $0.id == value.id } }

    /// Lo que hace el repositorio: escribe salvo que la fila exista **y ya esté
    /// cerrada** (A-11·H-55). `record(_:)` se queda como está para sembrar.
    func record(ifStillOpen value: IngestionRun) -> IngestionRunWrite {
        if let existing = ingestionRuns.first(where: { $0.id == value.id }),
           existing.outcome != .accepted
        {
            return .alreadyClosed
        }
        record(value)
        return .recorded
    }
    func deleteRuns(startedBefore limit: Date) -> Int {
        let before = ingestionRuns.count
        ingestionRuns.removeAll { $0.startedAt < limit }
        return before - ingestionRuns.count
    }
    func save(standingRow value: StandingRow) {
        upsert(&standingRows, value) { $0.id == value.id }
    }
    func save(leagueScorer value: LeagueScorer) {
        upsert(&leagueScorers, value) { $0.id == value.id }
    }

    /// La retirada de `D-94`, con **las dos mitades del filtro**, igual que el
    /// adaptador de verdad.
    ///
    /// Que el doble las copie no es celo: si aquí se filtrara solo por la marca,
    /// el nivel 2 no podría afirmar nunca *"no toca las otras competiciones"*, y
    /// ése es exactamente el fallo que no da error y se lleva los datos.
    func retireLeagueScorers(competitionID: CompetitionID, keepingMark: Date) -> Int {
        let stale = leagueScorers.filter {
            $0.competitionID == competitionID && $0.syncedAt != keepingMark
        }
        leagueScorers.removeAll { scorer in stale.contains { $0.id == scorer.id } }
        return stale.count
    }

    private func upsert<T>(_ list: inout [T], _ value: T, where match: (T) -> Bool) {
        writes += 1
        if let index = list.firstIndex(where: match) { list[index] = value } else {
            list.append(value)
        }
    }
}

struct FakeSeasonRepository: SeasonRepository {
    let store: IngestionStore
    func find(_ id: SeasonID) async throws -> Season? {
        await store.seasons.first { $0.id == id }
    }
    func findByFederationID(_ federationSeasonID: String) async throws -> Season? {
        await store.seasons.first { $0.federationSeasonID == federationSeasonID }
    }
    func list(includingArchived: Bool) async throws -> [Season] { await store.seasons }
    func save(_ season: Season) async throws { await store.save(season) }
}

struct FakeCompetitionRepository: CompetitionRepository {
    let store: IngestionStore
    func find(_ id: CompetitionID) async throws -> Competition? {
        await store.competitions.first { $0.id == id }
    }
    /// Sin transacción no hay nada que bloquear: el doble **apunta** que se pidió,
    /// que es lo que el nivel 2 puede afirmar (A-11·H-55). Que el bloqueo
    /// serialice de verdad lo afirma el nivel 3.
    func lock(_ id: CompetitionID) async throws -> Competition? {
        await store.noteLock(id)
        return try await find(id)
    }
    func findByFederationGroup(
        seasonID: SeasonID, federationGroupID: String
    ) async throws -> Competition? {
        await store.competitions.first {
            $0.seasonID == seasonID && $0.federationGroupID == federationGroupID
        }
    }
    func list(_ filter: CompetitionFilter) async throws -> [Competition] {
        await store.competitions.filter { competition in
            (filter.seasonID.map { competition.seasonID == $0 } ?? true)
                && (filter.modality.map { competition.modality == $0 } ?? true)
                && (filter.ageCategory.map { competition.ageCategory == $0 } ?? true)
                && (filter.gender.map { competition.gender == $0 } ?? true)
        }
    }
    func save(_ competition: Competition) async throws { await store.save(competition) }
}

struct FakeRoundRepository: RoundRepository {
    let store: IngestionStore
    func list(competitionID: CompetitionID) async throws -> [Round] {
        await store.rounds.filter { $0.competitionID == competitionID }
    }
    func find(_ id: RoundID) async throws -> Round? { await store.rounds.first { $0.id == id } }
    func save(_ round: Round) async throws { await store.save(round) }
}

struct FakeOpponentClubRepository: OpponentClubRepository {
    let store: IngestionStore
    func list() async throws -> [OpponentClub] { await store.opponentClubs }
    func save(_ club: OpponentClub) async throws { await store.save(club) }
}

struct FakeTeamRepository: TeamRepository {
    let store: IngestionStore
    func list() async throws -> [Team] { await store.teams }
    func list(ids: [TeamID]) async throws -> [Team] {
        await store.teams.filter { ids.contains($0.id) }
    }
    func find(_ id: TeamID) async throws -> Team? {
        await store.teams.first { $0.id == id }
    }
    /// Sin transacción no hay nada que bloquear: el doble **apunta** que se pidió
    /// y lee lo que hay **ahora**, como el de la competición (A-12·H-73).
    func lock(_ id: TeamID) async throws -> Team? {
        await store.noteLock(id)
        return try await find(id)
    }
    func save(_ team: Team) async throws { await store.save(team) }
}

/// El de F10 (`D-68`). **Filtra por la pareja, como el puerto pide**: quien
/// decide qué hacer con las filas que salen es la cascada del enganche, no el
/// repositorio.
struct FakeTeamRegistrationRepository: TeamRegistrationRepository {
    let store: IngestionStore
    func list(teamID: TeamID, seasonID: SeasonID) async throws -> [TeamRegistration] {
        await store.teamRegistrations.filter {
            $0.teamID == teamID && $0.seasonID == seasonID
        }
    }
    func list(competitionID: CompetitionID) async throws -> [TeamRegistration] {
        await store.teamRegistrations.filter { $0.competitionID == competitionID }
    }
    func list(seasonID: SeasonID) async throws -> [TeamRegistration] {
        await store.teamRegistrations.filter { $0.seasonID == seasonID }
    }
    func save(_ registration: TeamRegistration) async throws {
        await store.save(registration)
    }
}

/// R6.6. Como el adaptador: **solo ve las no borradas**, y la plantilla, en su orden.
struct FakePlayerRepository: PlayerRepository {
    let store: IngestionStore
    func find(_ id: PlayerID) async throws -> Player? { await store.players.first { $0.id == id } }
    /// En el orden de la base (`D-118`, `D-124`): por dorsal, y los que no tienen, por
    /// nombre en español. Lo que de verdad lo prueba es `PlayerRepositoryTests`, contra
    /// Postgres; aquí se imita para que los casos de uso vean lo mismo.
    func list(teamID: TeamID, seasonID: SeasonID) async throws -> [Player] {
        let names = Dictionary(uniqueKeysWithValues: await store.playerProfiles.map { ($0.id, $0.fullName.value) })
        return await store.players.filter { $0.teamID == teamID && $0.seasonID == seasonID }
            .sorted { left, right in
                switch (left.shirtNumber?.value, right.shirtNumber?.value) {
                case let (l?, r?) where l != r: return l < r
                case (.some, nil): return true
                case (nil, .some): return false
                default: return spanishOrder(names[left.profileID] ?? "", names[right.profileID] ?? "")
                }
            }
    }
    func list(profileID: PlayerProfileID, seasonID: SeasonID) async throws -> [Player] {
        await store.players.filter { $0.profileID == profileID && $0.seasonID == seasonID }
    }
    func save(_ player: Player) async throws { await store.save(player) }
    func delete(_ id: PlayerID) async throws { await store.deletePlayer(id) }
    func isPhotoInUse(_ key: String) async throws -> Bool {
        let rows = await store.players + store.deletedPlayers
        let profiles = await store.playerProfiles
        return rows.contains { $0.photoKey == key } || profiles.contains { $0.lastPhotoKey == key }
    }
    func list(profileIDs: [PlayerProfileID]) async throws -> [Player] {
        await store.players.filter { profileIDs.contains($0.profileID) }
    }
    func deletedProfileIDs(teamID: TeamID, seasonID: SeasonID) async throws -> Set<PlayerProfileID> {
        Set(await store.deletedPlayers.filter { $0.teamID == teamID && $0.seasonID == seasonID }.map(\.profileID))
    }
}

struct FakePlayerProfileRepository: PlayerProfileRepository {
    let store: IngestionStore
    func find(_ id: PlayerProfileID) async throws -> PlayerProfile? {
        await store.playerProfiles.first { $0.id == id }
    }
    func list(ids: [PlayerProfileID]) async throws -> [PlayerProfile] {
        await store.playerProfiles.filter { ids.contains($0.id) }
    }
    func save(_ profile: PlayerProfile) async throws { await store.save(profile) }
    func all() async throws -> [PlayerProfile] { await store.playerProfiles }
    /// Con la misma regla que el adaptador (`PlayerSearch.matches`), que la pliega
    /// con la misma tabla que su `translate`.
    func search(_ search: PlayerSearch, excludingRosterOf teamID: TeamID, seasonID: SeasonID,
                limit: Int) async throws -> [PlayerProfile] {
        let inRoster = Set(await store.players
            .filter { $0.teamID == teamID && $0.seasonID == seasonID }.map(\.profileID))
        return Array(await store.playerProfiles
            .filter { !inRoster.contains($0.id) && search.matches($0.fullName) }
            .sorted { spanishOrder($0.fullName.value, $1.fullName.value) }
            .prefix(limit))
    }
}

struct FakeMatchRepository: MatchRepository {
    let store: IngestionStore
    func list(roundID: RoundID) async throws -> [Match] { await store.matches.filter { $0.roundID == roundID } }
    func list(teamID: TeamID) async throws -> [Match] {
        await store.matches.filter { $0.homeTeamID == teamID || $0.awayTeamID == teamID }
    }
    func list(competitionID: CompetitionID) async throws -> [Match] {
        await store.matches.filter { $0.competitionID == competitionID }
    }
    func save(_ match: Match) async throws { await store.save(match) }
    func find(_ id: MatchID) async throws -> Match? { await store.matches.first { $0.id == id } }
    func reportCopies(of ids: [MatchID]) async throws -> [MatchID: MatchReportCopy] {
        await store.reportCopies.filter { ids.contains($0.key) }
    }
    func saveReportCopy(_ copy: MatchReportCopy, for match: MatchID) async throws {
        await store.saveReportCopy(copy, for: match)
    }
    func clock(of match: MatchID) async throws -> MatchClock { await store.clocks[match] ?? .empty }
    func saveClock(_ clock: MatchClock, for match: MatchID) async throws { await store.saveClock(clock, for: match) }
}

/// La convocatoria (R7.6). En el orden del adaptador: por dorsal, los que no tienen
/// al final, y luego en el orden en que se apuntaron. Lo que de verdad lo prueba es
/// `AppearanceRepositoryTests`, contra Postgres.
/// Los goles (R7.7). Filtra como el adaptador y ordena por minuto con el partido en
/// el ámbito; sin él, en el orden en que se guardaron. Lo que prueba el orden de
/// verdad es `GoalRepositoryTests`, contra Postgres.
struct FakeGoalRepository: GoalRepository {
    let store: IngestionStore
    func find(_ id: GoalID) async throws -> Goal? { await store.goals.first { $0.id == id } }
    func findIncludingDeleted(_ id: GoalID) async throws -> Goal? {
        await (store.goals + store.deletedGoals).first { $0.id == id }
    }
    func list(_ filter: GoalFilter, page: Int, perPage: Int) async throws -> (goals: [Goal], total: Int) {
        let rows = await store.goals.filter { goal in
            (filter.matchID == nil || goal.matchID == filter.matchID)
                && (filter.scoringTeamID == nil || goal.scoringTeamID == filter.scoringTeamID)
                && (filter.concedingTeamID == nil || goal.concedingTeamID == filter.concedingTeamID)
                && (filter.scorer == nil || goal.scorer == filter.scorer)
                && (filter.assist == nil || goal.assist == filter.assist)
                && (filter.playType == nil || goal.playType == filter.playType)
                && (filter.goalkeeper == nil || goal.goalkeeper == filter.goalkeeper)
        }
        let ordered = filter.matchID == nil ? rows : rows.sorted {
            ($0.minute?.value ?? Int.max) < ($1.minute?.value ?? Int.max)
        }
        return (Array(ordered.dropFirst((page - 1) * perPage).prefix(perPage)), rows.count)
    }
    func save(_ goal: Goal) async throws { await store.save(goal) }
    func delete(_ id: GoalID) async throws { await store.deleteGoal(id) }
}

/// Las tarjetas (R7.8), por minuto como el adaptador. Lo que lo prueba de verdad es
/// `CardEndpointTests`, contra Postgres.
struct FakeCardRepository: CardRepository {
    let store: IngestionStore
    func find(_ id: CardID) async throws -> Card? { await store.cards.first { $0.id == id } }
    func findIncludingDeleted(_ id: CardID) async throws -> Card? {
        await (store.cards + store.deletedCards).first { $0.id == id }
    }
    func list(matchID: MatchID, teamID: TeamID?, playerID: PlayerID?) async throws -> [Card] {
        await store.cards
            .filter { $0.matchID == matchID && (teamID == nil || $0.teamID == teamID)
                && (playerID == nil || $0.playerID == playerID) }
            .sorted { ($0.minute?.value ?? Int.max) < ($1.minute?.value ?? Int.max) }
    }
    func list(playerID: PlayerID) async throws -> [Card] { await store.cards.filter { $0.playerID == playerID } }
    func save(_ card: Card) async throws { await store.save(card) }
    func delete(_ id: CardID) async throws { await store.deleteCard(id) }
}

/// Los cambios del directo (AD.4a), por minuto y en el orden en que se guardaron, como el adaptador.
struct FakeSubstitutionRepository: SubstitutionRepository {
    let store: IngestionStore
    func find(_ id: SubstitutionID) async throws -> Substitution? { await store.substitutions.first { $0.id == id } }
    func findIncludingDeleted(_ id: SubstitutionID) async throws -> Substitution? {
        await (store.substitutions + store.deletedSubstitutions).first { $0.id == id }
    }
    func list(matchID: MatchID, teamID: TeamID?) async throws -> [Substitution] {
        await store.substitutions
            .filter { $0.matchID == matchID && (teamID == nil || $0.teamID == teamID) }
            .enumerated()
            .sorted { ($0.element.minute.value, $0.offset) < ($1.element.minute.value, $1.offset) }
            .map(\.element)
    }
    func save(_ substitution: Substitution) async throws { await store.save(substitution) }
    func delete(_ id: SubstitutionID) async throws { await store.deleteSubstitution(id) }
}

struct FakeAppearanceRepository: AppearanceRepository {
    let store: IngestionStore
    func find(_ id: AppearanceID) async throws -> Appearance? { await store.appearances.first { $0.id == id } }
    func findIncludingDeleted(_ id: AppearanceID) async throws -> Appearance? {
        await (store.appearances + store.deletedAppearances).first { $0.id == id }
    }
    func list(matchID: MatchID, teamID: TeamID?) async throws -> [Appearance] {
        await store.appearances
            .filter { $0.matchID == matchID && (teamID == nil || $0.teamID == teamID) }
            .enumerated()
            .sorted { left, right in
                switch (left.element.shirtNumber?.value, right.element.shirtNumber?.value) {
                case let (l?, r?) where l != r: return l < r
                case (.some, nil): return true
                case (nil, .some): return false
                default: return left.offset < right.offset
                }
            }
            .map(\.element)
    }
    func list(playerID: PlayerID) async throws -> [Appearance] {
        await store.appearances.filter { $0.playerID == playerID }
    }
    func list(teamID: TeamID, seasonID: SeasonID) async throws -> [Appearance] {
        let competitions = Set(await store.competitions.filter { $0.seasonID == seasonID }.map(\.id))
        let matches = Set(await store.matches.filter { competitions.contains($0.competitionID) }.map(\.id))
        return await store.appearances.filter { $0.teamID == teamID && matches.contains($0.matchID) }
    }
    func find(playerID: PlayerID, matchID: MatchID) async throws -> Appearance? {
        await store.appearances.first { $0.playerID == playerID && $0.matchID == matchID }
    }
    func save(_ appearance: Appearance) async throws { await store.save(appearance) }
    func delete(_ id: AppearanceID) async throws { await store.deleteAppearance(id) }
}

/// `clubs` entró en el protocolo en F0 y hasta F5 no lo usaba nadie: devolvía
/// `nil` a secas. **F6 sí lo usa** —de `Club.federation` sale el adaptador
/// (`D-17`)—, así que ahora devuelve lo que se haya sembrado, y `nil` cuando no
/// hay nada: que es exactamente lo que significa un *schema* sin aprovisionar.
struct FakeClubRepository: ClubRepository {
    let store: IngestionStore
    func current() async throws -> Club? { await store.club }
    func save(_ club: Club) async throws { await store.seed(club: club) }
    func saveCrest(_ key: String?) async throws {
        if let club = await store.club { await store.seed(club: try club.withCrest(key)) }
    }
}

struct FakeIngestionRunRepository: IngestionRunRepository {
    let store: IngestionStore
    /// **Y no pisa lo que otra pasada cerró**, como el de verdad (A-11·H-55): si
    /// el doble siguiera haciendo *upsert* ciego, el nivel 2 no podría ver nunca
    /// que la pasada que llega tarde escribe su propia fila.
    func record(_ run: IngestionRun) async throws -> IngestionRunWrite {
        await store.record(ifStillOpen: run)
    }

    /// **La más antigua de las abiertas**, igual que el adaptador de verdad: si
    /// el doble devolviera otra, el nivel 2 mediría un orden distinto que el 3
    /// —el mismo criterio con el que los repositorios de clasificación y
    /// goleadores copian su `sort`—.
    func findAccepted(
        competitionID: CompetitionID, kind: IngestionKind
    ) async throws -> IngestionRun? {
        await store.ingestionRuns
            .filter {
                $0.competitionID == competitionID && $0.kind == kind
                    && $0.outcome == .accepted
            }
            .min { $0.startedAt < $1.startedAt }
    }
    func page(_ request: IngestionRunPageRequest) async throws -> IngestionRunPageResult {
        IngestionRunPageResult(runs: [], total: 0)
    }
    func delete(startedBefore limit: Date) async throws -> Int {
        await store.deleteRuns(startedBefore: limit)
    }
    func list(competitionID: CompetitionID, limit: Int) async throws -> [IngestionRun] {
        await store.ingestionRuns
            .filter { $0.competitionID == competitionID }
            // **El nulo de `C-A.5` obliga a decir dónde cae, y aquí se imita lo
            // que hoy hace el de verdad**: `ORDER BY finished_at DESC` en
            // Postgres pone los `NULL` **primero**, así que una aceptada
            // encabeza la lista. No es una decisión de este doble — es la que
            // `C-D.6` viene a quitar de en medio pasando el orden a
            // `started_at`, precisamente para que no dependa del motor.
            .sorted { ($0.finishedAt ?? .distantFuture) > ($1.finishedAt ?? .distantFuture) }
            .prefix(limit)
            .map { $0 }
    }
    func recent(competitionIDs: [CompetitionID], perKind: Int) async throws -> [IngestionRun] {
        let runs = await store.ingestionRuns.filter { competitionIDs.contains($0.competitionID) }
        return Dictionary(grouping: runs) { "\($0.competitionID)/\($0.kind)" }.values.flatMap {
            $0.sorted { $0.startedAt > $1.startedAt }.prefix(perKind)
        }
    }
    func lastFinishedAt(competitionIDs: [CompetitionID]) async throws -> [CompetitionID: Date] {
        let runs = await store.ingestionRuns.filter { competitionIDs.contains($0.competitionID) }
        return Dictionary(grouping: runs, by: \.competitionID)
            .compactMapValues { $0.compactMap(\.finishedAt).max() }
    }
    func lastFinishedAt() async throws -> Date? {
        await store.ingestionRuns.compactMap(\.finishedAt).max()
    }
}

/// El de F7. **Guarda por `id` y devuelve ordenado por posición**, como el de
/// verdad: la ingesta lee este puerto para resolver la columna PREV de la
/// jornada siguiente (`D-33`), y un orden distinto aquí haría que el nivel 2
/// midiera otra cosa que el nivel 3.
struct FakeStandingRowRepository: StandingRowRepository {
    let store: IngestionStore
    func list(roundIDs: [RoundID]) async throws -> [StandingRow] {
        await store.standingRows.filter { roundIDs.contains($0.roundID) }
    }
    func list(roundID: RoundID) async throws -> [StandingRow] {
        await store.standingRows
            .filter { $0.roundID == roundID }
            .sorted { $0.position < $1.position }
    }
    func latest(competitionID: CompetitionID) async throws -> [StandingRow] {
        let numbers = Dictionary(uniqueKeysWithValues: await store.rounds.map { ($0.id, $0.number) })
        let rows = await store.standingRows.filter { $0.competitionID == competitionID }
        let top = rows.compactMap { numbers[$0.roundID] }.max()
        return rows.filter { top != nil && numbers[$0.roundID] == top }
    }
    func save(_ row: StandingRow) async throws { await store.save(standingRow: row) }
}

struct FakeRepositories: Repositories {
    let store: IngestionStore
    var clubs: any ClubRepository { FakeClubRepository(store: store) }
    var seasons: any SeasonRepository { FakeSeasonRepository(store: store) }
    var competitions: any CompetitionRepository { FakeCompetitionRepository(store: store) }
    var rounds: any RoundRepository { FakeRoundRepository(store: store) }
    var opponentClubs: any OpponentClubRepository {
        FakeOpponentClubRepository(store: store)
    }
    var teams: any TeamRepository { FakeTeamRepository(store: store) }
    var teamRegistrations: any TeamRegistrationRepository {
        FakeTeamRegistrationRepository(store: store)
    }
    var matches: any MatchRepository { FakeMatchRepository(store: store) }
    var ingestionRuns: any IngestionRunRepository {
        FakeIngestionRunRepository(store: store)
    }
    var standingRows: any StandingRowRepository {
        FakeStandingRowRepository(store: store)
    }
    var leagueScorers: any LeagueScorerRepository {
        FakeLeagueScorerRepository(store: store)
    }
    var players: any PlayerRepository { FakePlayerRepository(store: store) }
    var playerProfiles: any PlayerProfileRepository { FakePlayerProfileRepository(store: store) }
    var appearances: any AppearanceRepository { FakeAppearanceRepository(store: store) }
    var goals: any GoalRepository { FakeGoalRepository(store: store) }
    var cards: any CardRepository { FakeCardRepository(store: store) }
    var absences: any AbsenceRepository { FakeAbsenceRepository() }
    var sanctionBrackets: any SanctionBracketRepository { FakeSanctionBracketRepository() }
    var substitutions: any SubstitutionRepository { FakeSubstitutionRepository(store: store) }
}

/// **Ordena igual que el adaptador Fluent**, y por lo mismo que su hermano de
/// clasificación: el orden es el dato (`D-49`, §5.1), así que un doble que no lo
/// reprodujera haría que el nivel 2 midiera otra cosa que el nivel 3.
///
/// Los tres criterios, en orden: puesto ascendente con los nulos al final —hoy
/// siempre nulo—, goles descendente, y el nombre de desempate, que es la lección
/// de `D-92` sobre órdenes que no son totales.
struct FakeLeagueScorerRepository: LeagueScorerRepository {
    let store: IngestionStore

    func list(competitionID: CompetitionID) async throws -> [LeagueScorer] {
        await store.leagueScorers
            .filter { $0.competitionID == competitionID }
            .sorted { left, right in
                switch (left.rank, right.rank) {
                case let (l?, r?) where l != r: return l < r
                case (nil, _?): return false
                case (_?, nil): return true
                default: break
                }
                if left.goals != right.goals { return left.goals > right.goals }
                return left.fullName < right.fullName
            }
    }

    func save(_ scorer: LeagueScorer) async throws {
        await store.save(leagueScorer: scorer)
    }

    @discardableResult
    func retire(competitionID: CompetitionID, keepingMark: Date) async throws -> Int {
        await store.retireLeagueScorers(
            competitionID: competitionID, keepingMark: keepingMark)
    }
}

/// El ámbito de tenant, sin transacción y sin `search_path`.
///
/// Lo único que reproduce es **contar cuántas veces se abre**, que es lo que el
/// caso de uso decide y el nivel 3 no puede afirmar cómodamente.
struct FakeUnitOfWork: TenantUnitOfWork {
    let store: IngestionStore

    func withRepositories<T: Sendable>(
        actor: ActorContext,
        _ work: @escaping @Sendable (any Repositories) async throws -> T
    ) async throws -> T {
        await store.openScope()
        return try await work(FakeRepositories(store: store))
    }
}

/// El `FederationClient` en memoria: devuelve el calendario que se le dé y
/// **apunta con qué coordenada se le llamó**, que es lo que prueba el primer
/// ciclo.
final class SpyFederationClient: FederationClient, @unchecked Sendable {
    private let calendar: FederationCalendar
    private let error: (any Error)?
    private(set) var received: [FederationCoordinate] = []

    /// **Lo que este doble contesta al leer una URL** (F10, `C-B.1`).
    ///
    /// `nil` —el valor por defecto, y el de todos los tests de F5 a F8— mantiene
    /// el `throw NotStubbed` de abajo: quien no lo prepare sigue sin poder leer
    /// una URL por accidente. Darle valor es lo que permite al nivel 2 del
    /// enganche llegar a la coordenada **por el puerto**, que es lo que [D-97]
    /// exige y lo que un `static` del adaptador no alcanzaría.
    private let stubbedCoordinate: FederationCoordinate?

    /// Las URL que se le han pedido leer. Lo mira el caso de uso del enganche:
    /// la URL tiene que llegar **al adaptador**, no descomponerse por el camino.
    private(set) var urlsRead: [String] = []

    init(returning calendar: FederationCalendar,
         readingURLAs stubbedCoordinate: FederationCoordinate? = nil) {
        self.calendar = calendar
        self.error = nil
        self.stubbedCoordinate = stubbedCoordinate
    }

    init(failingWith error: any Error, calendar: FederationCalendar) {
        self.calendar = calendar
        self.error = error
        self.stubbedCoordinate = nil
    }

    func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        received.append(coordinate)
        if let error { throw error }
        return calendar
    }

    /// Ni F7 ni F8 las usan en este doble: **lanza en vez de devolver vacío**, para que un
    /// test futuro que llegue a cualquiera de las dos por accidente falle en vez de pasar por el
    /// motivo equivocado.
    func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        throw NotStubbed(client: "SpyFederationClient", operation: "fetchStandings")
    }

    /// **Devuelve el ranking vacío en vez de lanzar, al revés que sus dos
    /// vecinas — y la asimetría es del código, no del doble.**
    ///
    /// `fetchStandings` puede lanzar tranquilamente porque `IngestStandings`
    /// **no siempre la llama**: si ninguna jornada se ha jugado, su plan sale
    /// vacío y no toca la red. `IngestScorers` no tiene ese filtro —el ranking
    /// es de la competición entera, sin jornadas que mirar (§3.2)—, así que
    /// **toda** pasada pregunta, y un doble que lanzara aquí tumbaría cualquier
    /// test del recorrido por un motivo que no es el suyo.
    ///
    /// Vacío **no es mentira**: es lo que devuelve una liga recién empezada, y
    /// el *spec* dice que eso es un 200 y no un error (`D-48`).
    func fetchScorers(
        _ coordinate: FederationCoordinate
    ) async throws -> FederationScorerTable {
        FederationScorerTable(competitionName: nil, rows: [])
    }

    /// `C-B.1`: leer la URL es del adaptador de verdad, y este doble no lo es.
    ///
    /// **El puerto lo exige a todos y no trae implementación por defecto**, que es
    /// lo que hace que el adaptador de la FCF no pueda nacer sin ella ([D-97]).
    /// Aquí se lanza, con el mismo criterio que las otras operaciones sin preparar:
    /// un doble que devolviera una coordenada cualquiera dejaría pasar un test
    /// escrito sobre el doble equivocado (`H-07`).
    func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        urlsRead.append(url)
        guard let stubbedCoordinate else {
            throw NotStubbed(
                client: "SpyFederationClient", operation: "coordinate(fromCalendarURL:)")
        }
        return stubbedCoordinate
    }
}

struct FixedClock: Clock {
    let instant: Date
    func now() -> Date { instant }
}

/// Devuelve UUIDs **de una lista, en orden**, para que un test pueda afirmar
/// *qué* fila se creó y no solo cuántas. Si se agota, sigue con UUIDs nuevos:
/// quedarse sin ids no es lo que ningún test de esta fase quiere demostrar.
final class SequentialUUIDProvider: UUIDProvider, @unchecked Sendable {
    private var queue: [UUID]
    init(_ queue: [UUID] = []) { self.queue = queue }
    func next() -> UUID { queue.isEmpty ? UUID() : queue.removeFirst() }
}

/// El catálogo de adaptadores, falseado (`D-17`).
///
/// **Devuelve `nil` para la federación que no se le haya dado**, que es la
/// situación real hasta F9: la FCF tiene entrada en el catálogo del Dominio y no
/// tiene adaptador.
struct FakeFederationClientProvider: FederationClientProvider {
    let clients: [FederationCode: any FederationClient]

    init(_ clients: [FederationCode: any FederationClient]) { self.clients = clients }

    func client(for code: FederationCode) -> (any FederationClient)? { clients[code] }
}

/// Un `FederationClient` que **falla solo para ciertos grupos**.
///
/// F5 no lo necesitó: su pasada era una, así que "falla" y "no falla" bastaban.
/// El recorrido de F6 tiene que poder demostrar que una competición rota **no se
/// lleva por delante a las de al lado** (`D-86`), y eso exige un doble que
/// distinga a quién le toca fallar.
final class FlakyFederationClient: FederationClient, @unchecked Sendable {
    struct Failure: Error, Equatable { let group: String }

    private let calendar: FederationCalendar
    private let failingGroups: Set<String>
    private(set) var received: [FederationCoordinate] = []

    init(returning calendar: FederationCalendar, failingGroups: Set<String>) {
        self.calendar = calendar
        self.failingGroups = failingGroups
    }

    func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        received.append(coordinate)
        if failingGroups.contains(coordinate.federationGroupID) {
            throw Failure(group: coordinate.federationGroupID)
        }
        return calendar
    }

    /// Ni F7 ni F8 las usan en este doble: **lanza en vez de devolver vacío**, para que un
    /// test futuro que llegue a cualquiera de las dos por accidente falle en vez de pasar por el
    /// motivo equivocado.
    func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        throw NotStubbed(client: "FlakyFederationClient", operation: "fetchStandings")
    }

    /// **Devuelve el ranking vacío en vez de lanzar, al revés que sus dos
    /// vecinas — y la asimetría es del código, no del doble.**
    ///
    /// `fetchStandings` puede lanzar tranquilamente porque `IngestStandings`
    /// **no siempre la llama**: si ninguna jornada se ha jugado, su plan sale
    /// vacío y no toca la red. `IngestScorers` no tiene ese filtro —el ranking
    /// es de la competición entera, sin jornadas que mirar (§3.2)—, así que
    /// **toda** pasada pregunta, y un doble que lanzara aquí tumbaría cualquier
    /// test del recorrido por un motivo que no es el suyo.
    ///
    /// Vacío **no es mentira**: es lo que devuelve una liga recién empezada, y
    /// el *spec* dice que eso es un 200 y no un error (`D-48`).
    func fetchScorers(
        _ coordinate: FederationCoordinate
    ) async throws -> FederationScorerTable {
        FederationScorerTable(competitionName: nil, rows: [])
    }

    /// `C-B.1`: leer la URL es del adaptador de verdad, y este doble no lo es.
    ///
    /// **El puerto lo exige a todos y no trae implementación por defecto**, que es
    /// lo que hace que el adaptador de la FCF no pueda nacer sin ella ([D-97]).
    /// Aquí se lanza, con el mismo criterio que las otras operaciones sin preparar:
    /// un doble que devolviera una coordenada cualquiera dejaría pasar un test
    /// escrito sobre el doble equivocado (`H-07`).
    func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        throw NotStubbed(client: "FlakyFederationClient", operation: "coordinate(fromCalendarURL:)")
    }
}

/// Un reloj que **avanza** un segundo en cada consulta.
///
/// `FixedClock` no sirve para afirmar una duración: con él, empezar y terminar
/// son el mismo instante y un cronómetro roto pasa el test. Lo encontraron las
/// pruebas manuales de F6 —toda pasada con éxito registraba 0,00 s— y por eso
/// este doble existe.
final class TickingClock: Clock, @unchecked Sendable {
    private let start: Date
    private var ticks = 0
    init(from start: Date) { self.start = start }
    func now() -> Date {
        defer { ticks += 1 }
        return start.addingTimeInterval(Double(ticks))
    }
}

/// Un error que **esconde su descripción**, como `PSQLError`.
///
/// No es un caso rebuscado: es el error más probable de la ingesta —una
/// violación de restricción— y su `description` dice literalmente *"Generic
/// description to prevent accidental leakage of sensitive data"*. Todo lo útil
/// está en su `debugDescription`, que es lo que `String(reflecting:)` devuelve.
struct OpaqueError: Error, CustomStringConvertible, CustomDebugStringConvertible {
    let detail: String
    var description: String {
        "Generic description to prevent accidental leakage of sensitive data"
    }
    var debugDescription: String { "OpaqueError(detail: \(detail))" }
}

/// Falla **siempre**, con un error opaco.
struct OpaqueFailingClient: FederationClient {
    let detail: String
    func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        throw OpaqueError(detail: detail)
    }

    /// Ni F7 ni F8 las usan en este doble: **lanza en vez de devolver vacío**, para que un
    /// test futuro que llegue a cualquiera de las dos por accidente falle en vez de pasar por el
    /// motivo equivocado.
    func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        throw NotStubbed(client: "OpaqueFailingClient", operation: "fetchStandings")
    }

    /// **Devuelve el ranking vacío en vez de lanzar, al revés que sus dos
    /// vecinas — y la asimetría es del código, no del doble.**
    ///
    /// `fetchStandings` puede lanzar tranquilamente porque `IngestStandings`
    /// **no siempre la llama**: si ninguna jornada se ha jugado, su plan sale
    /// vacío y no toca la red. `IngestScorers` no tiene ese filtro —el ranking
    /// es de la competición entera, sin jornadas que mirar (§3.2)—, así que
    /// **toda** pasada pregunta, y un doble que lanzara aquí tumbaría cualquier
    /// test del recorrido por un motivo que no es el suyo.
    ///
    /// Vacío **no es mentira**: es lo que devuelve una liga recién empezada, y
    /// el *spec* dice que eso es un 200 y no un error (`D-48`).
    func fetchScorers(
        _ coordinate: FederationCoordinate
    ) async throws -> FederationScorerTable {
        FederationScorerTable(competitionName: nil, rows: [])
    }

    /// `C-B.1`: leer la URL es del adaptador de verdad, y este doble no lo es.
    ///
    /// **El puerto lo exige a todos y no trae implementación por defecto**, que es
    /// lo que hace que el adaptador de la FCF no pueda nacer sin ella ([D-97]).
    /// Aquí se lanza, con el mismo criterio que las otras operaciones sin preparar:
    /// un doble que devolviera una coordenada cualquiera dejaría pasar un test
    /// escrito sobre el doble equivocado (`H-07`).
    func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        throw NotStubbed(client: "OpaqueFailingClient", operation: "coordinate(fromCalendarURL:)")
    }
}

// ── H-23: la base que se cae a mitad de recorrido ──────────────────────────

/// El interruptor de la base. Lo baja el doble de la federación **desde fuera de
/// todo ámbito**, que es donde de verdad ocurre: la red es lo único que corre
/// entre transacción y transacción (`D-83`).
actor DatabaseSwitch {
    private(set) var isDown = false
    func bringDown() { isDown = true }
}

/// Un error de infraestructura, indistinguible de los demás por su tipo — que es
/// justo la premisa de H-23: **no se clasifica el error, se le pregunta a la
/// base**.
struct FakeOutage: Error, Equatable {}

/// El ámbito de tenant que deja de funcionar cuando el interruptor está bajado.
///
/// Sigue contando ámbitos como `FakeUnitOfWork`, porque los tests de atomicidad
/// miran esa cuenta.
struct SwitchableUnitOfWork: TenantUnitOfWork {
    let store: IngestionStore
    let power: DatabaseSwitch

    func withRepositories<T: Sendable>(
        actor: ActorContext,
        _ work: @escaping @Sendable (any Repositories) async throws -> T
    ) async throws -> T {
        if await power.isDown { throw FakeOutage() }
        await store.openScope()
        return try await work(FakeRepositories(store: store))
    }
}

/// Devuelve el calendario y **tira la base** en la N-ésima llamada.
final class OutageInducingClient: FederationClient, @unchecked Sendable {
    private let calendar: FederationCalendar
    private let power: DatabaseSwitch
    private let outageOnCall: Int
    private(set) var calls = 0

    init(returning calendar: FederationCalendar, power: DatabaseSwitch, outageOnCall: Int) {
        self.calendar = calendar
        self.power = power
        self.outageOnCall = outageOnCall
    }

    func fetchCalendar(_ coordinate: FederationCoordinate) async throws -> FederationCalendar {
        calls += 1
        if calls == outageOnCall { await power.bringDown() }
        return calendar
    }

    /// Ni F7 ni F8 las usan en este doble: **lanza en vez de devolver vacío**, para que un
    /// test futuro que llegue a cualquiera de las dos por accidente falle en vez de pasar por el
    /// motivo equivocado.
    func fetchStandings(
        _ coordinate: FederationCoordinate, round: Int
    ) async throws -> FederationStanding {
        throw NotStubbed(client: "OutageInducingClient", operation: "fetchStandings")
    }

    /// **Devuelve el ranking vacío en vez de lanzar, al revés que sus dos
    /// vecinas — y la asimetría es del código, no del doble.**
    ///
    /// `fetchStandings` puede lanzar tranquilamente porque `IngestStandings`
    /// **no siempre la llama**: si ninguna jornada se ha jugado, su plan sale
    /// vacío y no toca la red. `IngestScorers` no tiene ese filtro —el ranking
    /// es de la competición entera, sin jornadas que mirar (§3.2)—, así que
    /// **toda** pasada pregunta, y un doble que lanzara aquí tumbaría cualquier
    /// test del recorrido por un motivo que no es el suyo.
    ///
    /// Vacío **no es mentira**: es lo que devuelve una liga recién empezada, y
    /// el *spec* dice que eso es un 200 y no un error (`D-48`).
    func fetchScorers(
        _ coordinate: FederationCoordinate
    ) async throws -> FederationScorerTable {
        FederationScorerTable(competitionName: nil, rows: [])
    }

    /// `C-B.1`: leer la URL es del adaptador de verdad, y este doble no lo es.
    ///
    /// **El puerto lo exige a todos y no trae implementación por defecto**, que es
    /// lo que hace que el adaptador de la FCF no pueda nacer sin ella ([D-97]).
    /// Aquí se lanza, con el mismo criterio que las otras operaciones sin preparar:
    /// un doble que devolviera una coordenada cualquiera dejaría pasar un test
    /// escrito sobre el doble equivocado (`H-07`).
    func coordinate(fromCalendarURL url: String) throws -> FederationCoordinate {
        throw NotStubbed(client: "OutageInducingClient", operation: "coordinate(fromCalendarURL:)")
    }
}

// ── H-24: falla solo el ámbito del registro ────────────────────────────────

/// Deja pasar todos los ámbitos menos el **N-ésimo**, que es el que escribe el
/// registro del camino de éxito (`IngestCalendar`: leer, escribir, **apuntar**).
final class FailOnNthScope: TenantUnitOfWork, @unchecked Sendable {
    private let wrapped: any TenantUnitOfWork
    private let failOn: Int
    private var calls = 0

    init(wrapping wrapped: any TenantUnitOfWork, failOn: Int) {
        self.wrapped = wrapped
        self.failOn = failOn
    }

    func withRepositories<T: Sendable>(
        actor: ActorContext,
        _ work: @escaping @Sendable (any Repositories) async throws -> T
    ) async throws -> T {
        calls += 1
        if calls == failOn { throw FakeOutage() }
        return try await wrapped.withRepositories(actor: actor, work)
    }
}

/// Un doble al que se le ha pedido una operación del puerto que no prepara.
///
/// Existe para que el hueco **se vea**: devolver una tabla vacía haría que un test
/// escrito sobre el doble equivocado pasara sin sincronizar nada, y pasaría por el
/// motivo equivocado — que es el mismo error de método que `H-07`, confundir *"no
/// se ejecutó"* con un resultado.
///
/// **Lleva la operación dentro desde F8**, que es cuando hubo dos: con un tipo por
/// operación, el mensaje de un doble que no prepara `fetchScorers` diría
/// `fetchStandings`. Se generaliza al segundo caso y no por anticipado, que es el
/// criterio de `D-32`.
struct NotStubbed: Error, CustomStringConvertible {
    let client: String
    let operation: String
    var description: String {
        "\(client) no prepara `\(operation)`: usa un doble que sí lo haga."
    }
}

/// El orden español de la base (`D-124`), imitado en los dobles con el de Foundation.
func spanishOrder(_ left: String, _ right: String) -> Bool {
    left.compare(right, locale: Locale(identifier: "es_ES")) == .orderedAscending
}


/// R8.6: las ausencias no las usa ninguna prueba del nivel 2; el doble existe para que
/// `FakeRepositories` cumpla con `Repositories`.
struct FakeAbsenceRepository: AbsenceRepository {
    func find(_ id: AbsenceID) async throws -> Absence? { nil }
    func list(playerID: PlayerID) async throws -> [Absence] { [] }
    func list(playerIDs: [PlayerID]) async throws -> [Absence] { [] }
    func seasonID(of playerID: PlayerID) async throws -> SeasonID? { nil }
    func save(_ absence: Absence) async throws {}
    func delete(_ id: AbsenceID) async throws {}
}

/// La ingesta no toca los tramos de sanción (R9.7): un doble vacío.
struct FakeSanctionBracketRepository: SanctionBracketRepository {
    func list(competitionID: CompetitionID) async throws -> [StoredSanctionBracket] { [] }
    func replace(competitionID: CompetitionID, with brackets: [SanctionBracket]) async throws {}
}
