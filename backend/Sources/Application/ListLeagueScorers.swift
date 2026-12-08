public import Domain

/// `GET /v1/league-scorers?competitionId=` (R10.7): el ranking de goleadores de una
/// competición, **con el puesto siempre** y **el jugador del club** en las filas que
/// lo son.
///
/// - **El puesto** (`D-156`): el de la federación si lo trae (`D-49`); si no, sacado
///   de los goles, contando **todo el ranking**, no solo la página.
/// - **El jugador del club** (`D-157`): lo decide el conector de la federación del
///   club con `matchLeagueScorers`, contra los perfiles del club; luego, su fila de la
///   temporada de la competición. Sin conector para esa federación, ninguno.
public struct ListLeagueScorers: Sendable {
    private let clubs: any ClubRepository
    private let competitions: any CompetitionRepository
    private let scorers: any LeagueScorerRepository
    private let players: any PlayerRepository
    private let profiles: any PlayerProfileRepository
    private let federations: any FederationClientProvider

    public init(clubs: any ClubRepository, competitions: any CompetitionRepository,
                scorers: any LeagueScorerRepository, players: any PlayerRepository,
                profiles: any PlayerProfileRepository, federations: any FederationClientProvider) {
        self.clubs = clubs
        self.competitions = competitions
        self.scorers = scorers
        self.players = players
        self.profiles = profiles
        self.federations = federations
    }

    /// Una fila del ranking, con su puesto y el jugador del club si lo es.
    public struct Row: Equatable, Sendable {
        public let scorer: LeagueScorer
        public let position: Int
        public let player: PlayerID?
    }

    public struct Page: Equatable, Sendable {
        public let rows: [Row]
        public let total: Int
        public let page: Int
        public let perPage: Int
    }

    public func execute(competitionID: CompetitionID, page: Int, perPage: Int) async throws -> Page {
        // El 404 **del ámbito**: una competición sin goleadores es página vacía (`D-48`).
        guard let competition = try await competitions.find(competitionID) else {
            throw ApplicationError.competitionNotFound(id: "\(competitionID)")
        }
        let ranking = try await scorers.list(competitionID: competitionID)
        let positions = LeagueScorer.positions(of: ranking)
        let start = min((page - 1) * perPage, ranking.count)
        let slice = Array(ranking.indices[start..<min(start + perPage, ranking.count)])
        let shown = slice.map { ranking[$0] }
        let ours = try await clubPlayers(of: shown, seasonID: competition.seasonID)
        return Page(
            rows: slice.map { Row(scorer: ranking[$0], position: positions[$0], player: ours[$0 - start]) },
            total: ranking.count, page: page, perPage: perPage)
    }

    /// Quién de la página es del club: el conector casa contra los perfiles, y de cada
    /// perfil casado se toma su fila de la temporada de la competición.
    private func clubPlayers(of shown: [LeagueScorer], seasonID: SeasonID) async throws -> [PlayerID?] {
        guard !shown.isEmpty, let club = try await clubs.current(),
              let client = federations.client(for: club.federation) else {
            return shown.map { _ in nil }
        }
        let candidates = try await profiles.all().map(FederationMatchCandidate.init)
        let matches = client.matchLeagueScorers(
            shown.map {
                FederationMatchQuery(federationPlayerID: $0.federationPlayerID, name: try? PlayerName($0.fullName))
            },
            against: candidates)
        let matched: [PlayerProfileID?] = matches.map {
            if case .byCode(let id) = $0 { return id }
            if case .byName(let id) = $0 { return id }
            return nil
        }
        let rows = try await players.list(profileIDs: matched.compactMap { $0 })
            .filter { $0.seasonID == seasonID }
        let rowOf = Dictionary(rows.map { ($0.profileID, $0.id) }, uniquingKeysWith: { first, _ in first })
        return matched.map { $0.flatMap { rowOf[$0] } }
    }
}

extension ListLeagueScorers {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, federations: any FederationClientProvider) {
        self.init(clubs: r.clubs, competitions: r.competitions, scorers: r.leagueScorers, players: r.players, profiles: r.playerProfiles, federations: federations)
    }
}
