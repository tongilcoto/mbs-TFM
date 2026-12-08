public import Domain
import Foundation

/// **Los minutos de cada jugador con el directo** (`AD.4b`, `D-169`): al pulsar «Fin partido», y otra vez cada vez que
/// después se apunta, corrige o deshace un cambio. Antes del «Fin partido» no hace nada.
///
/// Por cada equipo del club en el partido, suma los tramos de cada jugador (`Lineup.minutesPlayed`) con la duración de
/// su línea en el fichero de duraciones, y los escribe en su fila de «Jugado». **No hace nada** sin la duración de su
/// categoría, ni **con el acta cargada en una categoría con «sí»**: ahí mandan los minutos del acta (`D-147`).
public struct LiveMinutes: Sendable {
    private let clubs: any ClubRepository
    private let competitions: any CompetitionRepository
    private let matches: any MatchRepository
    private let teams: any TeamRepository
    private let appearances: any AppearanceRepository
    private let cards: any CardRepository
    private let substitutions: any SubstitutionRepository
    private let durations: any MatchDurationSource

    public init(clubs: any ClubRepository, competitions: any CompetitionRepository, matches: any MatchRepository,
                teams: any TeamRepository, appearances: any AppearanceRepository, cards: any CardRepository,
                substitutions: any SubstitutionRepository, durations: any MatchDurationSource) {
        self.clubs = clubs
        self.competitions = competitions
        self.matches = matches
        self.teams = teams
        self.appearances = appearances
        self.cards = cards
        self.substitutions = substitutions
        self.durations = durations
    }

    public func recalculate(matchID: MatchID, at now: Date) async throws {
        guard let match = try await matches.find(matchID),
              try await matches.clock(of: matchID).secondHalfEnd != nil,
              let club = try await clubs.current(),
              let competition = try await competitions.find(match.competitionID),
              let read = durations.read() else { return }
        let (federation, modality, category) = (club.federation, competition.modality, competition.ageCategory)
        guard let duration = read.minutes(federation: federation, modality: modality, category: category) else { return }
        if read.minutesFromReport(federation: federation, modality: modality, category: category),
           try await matches.reportCopies(of: [matchID])[matchID] != nil { return }

        for teamID in [match.homeTeamID, match.awayTeamID] {
            guard let team = try await teams.find(teamID), team.isOwn else { continue }
            let rows = try await appearances.list(matchID: matchID, teamID: teamID)
            let lineup = Lineup(
                starters: Set(rows.filter { $0.status == .jugado && $0.isStarter }.map(\.playerID)),
                substitutions: try await substitutions.list(matchID: matchID, teamID: teamID),
                sentOff: try await cards.list(matchID: matchID, teamID: teamID, playerID: nil)
                    .filter { $0.type == .roja }
                    .compactMap { card in card.minute.map { (player: card.playerID, minute: $0.value) } })
            let minutes = lineup.minutesPlayed(duration: duration)
            for row in rows where row.status == .jugado {
                guard let value = minutes[row.playerID] else { continue }
                let played = try MinutesPlayed(min(value, 120))
                guard row.minutes != played else { continue }
                try await appearances.save(Appearance(
                    id: row.id, playerID: row.playerID, matchID: row.matchID, teamID: row.teamID, status: .jugado,
                    shirtNumber: row.shirtNumber, minutes: played, isStarter: row.isStarter,
                    createdAt: row.createdAt, updatedAt: now))
            }
        }
    }
}

extension LiveMinutes {
    /// Desde los repositorios del ámbito (A-20·H-110): qué necesita cada caso de uso lo sabe `Application`, no
    /// el adaptador que lo llama.
    public init(_ r: any Repositories, durations: any MatchDurationSource) {
        self.init(clubs: r.clubs, competitions: r.competitions, matches: r.matches, teams: r.teams, appearances: r.appearances, cards: r.cards, substitutions: r.substitutions, durations: durations)
    }
}
