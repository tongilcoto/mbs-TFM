public import Domain
import Foundation

// Los avisos de sanción (R10.10; plan R10, decisiones 9 a 14; `D-154`, `D-155`) y cómo
// está cada sanción ligada a su tarjeta.

/// Un aviso de sanción pendiente: la tarjeta, su partido y su rival.
public struct SanctionNotice: Equatable, Sendable {
    public let trigger: SanctionTrigger
    public let match: Match
    public let opponentName: String
}

public struct SanctionNoticeRepositories: Sendable {
    let clubs: any ClubRepository
    let teams: any TeamRepository
    let opponentClubs: any OpponentClubRepository
    let players: any PlayerRepository
    let cards: any CardRepository
    let matches: any MatchRepository
    let absences: any AbsenceRepository
    let brackets: any SanctionBracketRepository

    public init(clubs: any ClubRepository, teams: any TeamRepository, opponentClubs: any OpponentClubRepository,
                players: any PlayerRepository, cards: any CardRepository, matches: any MatchRepository,
                absences: any AbsenceRepository, brackets: any SanctionBracketRepository) {
        self.clubs = clubs
        self.teams = teams
        self.opponentClubs = opponentClubs
        self.players = players
        self.cards = cards
        self.matches = matches
        self.absences = absences
        self.brackets = brackets
    }

    /// Las tarjetas de un jugador por competición, **en el orden en que las vio**: por
    /// el día del partido, el minuto y cuándo se apuntaron. Con el partido de cada una.
    func cardsByCompetition(of player: PlayerID) async throws
        -> (byCompetition: [CompetitionID: [Card]], matchOf: [MatchID: Match])
    {
        let all = try await cards.list(playerID: player)
        var matchOf: [MatchID: Match] = [:]
        for card in all where matchOf[card.matchID] == nil {
            matchOf[card.matchID] = try await matches.find(card.matchID)
        }
        var byCompetition: [CompetitionID: [Card]] = [:]
        for card in all {
            guard let match = matchOf[card.matchID] else { continue }
            byCompetition[match.competitionID, default: []].append(card)
        }
        for (competition, list) in byCompetition {
            byCompetition[competition] = list.sorted {
                let (a, b) = (matchOf[$0.matchID]!.kickoff.date, matchOf[$1.matchID]!.kickoff.date)
                if a != b { return a < b }
                let (ma, mb) = ($0.minute?.value ?? Int.max, $1.minute?.value ?? Int.max)
                return ma != mb ? ma < mb : $0.createdAt < $1.createdAt
            }
        }
        return (byCompetition, matchOf)
    }

    func cycle(of competition: CompetitionID) async throws -> YellowCycle {
        YellowCycle(thresholds: try await brackets.list(competitionID: competition).map(\.bracket.yellowTo))
    }

    /// Los avisos pendientes de un jugador: las tarjetas que provocan sanción **sin una
    /// ausencia ligada** (`D-154`), esté en curso o ya cumplida.
    func pending(of player: PlayerID) async throws -> [(SanctionTrigger, Match)] {
        let (byCompetition, matchOf) = try await cardsByCompetition(of: player)
        let attended = Set(try await absences.list(playerID: player).compactMap(\.card))
        var result: [(SanctionTrigger, Match)] = []
        for (competition, cards) in byCompetition {
            for trigger in SanctionNotices.triggers(cards, cycle: try await cycle(of: competition))
            where !attended.contains(trigger.card.id) {
                if let match = matchOf[trigger.card.matchID] { result.append((trigger, match)) }
            }
        }
        return result
    }
}

/// `GET /v1/sanction-notices?matchId=|playerId=` (R10.10).
public struct ListSanctionNotices: Sendable {
    private let r: SanctionNoticeRepositories
    public init(repositories: SanctionNoticeRepositories) { self.r = repositories }

    public enum Scope: Sendable {
        case match(MatchID)
        case player(PlayerID)
    }

    public func execute(actor: ActorContext, _ scope: Scope) async throws -> [SanctionNotice] {
        guard let club = try await r.clubs.current() else {
            throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
        }
        var found: [(SanctionTrigger, Match)] = []
        switch scope {
        case .match(let id):
            // El 404 **del ámbito**; un partido sin avisos es lista vacía.
            guard try await r.matches.find(id) != nil else { throw ApplicationError.matchNotFound(id: "\(id)") }
            let players = Set(try await r.cards.list(matchID: id, teamID: nil, playerID: nil).map(\.playerID))
            for player in players.sorted(by: { $0.raw.uuidString < $1.raw.uuidString }) {
                found += try await r.pending(of: player).filter { $0.0.card.matchID == id }
            }
        case .player(let id):
            guard try await r.players.find(id) != nil else { throw ApplicationError.playerNotFound(id: "\(id)") }
            found = try await r.pending(of: id)
        }
        let rivals = found.map { trigger, match in
            match.homeTeamID == trigger.card.teamID ? match.awayTeamID : match.homeTeamID
        }
        let labels = try await TeamLabels.resolve(rivals, club: club, teams: r.teams, opponentClubs: r.opponentClubs)
        return zip(found, rivals).map { pair, rival in
            let label = labels[rival]
            return SanctionNotice(
                trigger: pair.0, match: pair.1,
                opponentName: [label?.clubName, label?.team.letter].compactMap { $0 }.joined(separator: " "))
        }.sorted { $0.match.kickoff.date > $1.match.kickoff.date }
    }
}

/// **Cómo está cada sanción ligada a su tarjeta** (`D-154`): para la marca de las
/// ausencias de la ficha. Sin tarjeta, no está.
public struct CheckSanctionCards: Sendable {
    private let r: SanctionNoticeRepositories
    public init(repositories: SanctionNoticeRepositories) { self.r = repositories }

    public func execute(_ absences: [Absence]) async throws -> [AbsenceID: SanctionCardCheck] {
        var result: [AbsenceID: SanctionCardCheck] = [:]
        var byPlayer: [PlayerID: (byCompetition: [CompetitionID: [Card]], matchOf: [MatchID: Match])] = [:]
        for absence in absences {
            guard let card = absence.card else { continue }
            if byPlayer[absence.playerID] == nil {
                byPlayer[absence.playerID] = try await r.cardsByCompetition(of: absence.playerID)
            }
            let (byCompetition, _) = byPlayer[absence.playerID]!
            // Una tarjeta borrada no está en ninguna competición: no hay con qué contarla.
            guard let (competition, cards) = byCompetition.first(where: { $0.value.contains { $0.id == card } })
            else {
                result[absence.id] = .tarjetaBorrada
                continue
            }
            result[absence.id] = SanctionNotices.check(
                card: card, cards: cards, cycle: try await r.cycle(of: competition))
        }
        return result
    }
}

extension SanctionNoticeRepositories {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories) {
        self.init(clubs: r.clubs, teams: r.teams, opponentClubs: r.opponentClubs, players: r.players, cards: r.cards, matches: r.matches, absences: r.absences, brackets: r.sanctionBrackets)
    }
}
