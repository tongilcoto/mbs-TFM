import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 1 de `Application` (§8.1): **la regla del ámbito de cada lista**, en el único sitio donde vive
/// (A-20·H-109). El adaptador solo traduce el `nil` a 400 `MISSING_SCOPE`; los textos y el código los afirma
/// `APITests`.
@Suite("Ámbito de las listas · H-109 · una regla, un sitio, un tipo")
struct ListScopeTests {
    static let (match, team, player) = (MatchID(raw: UUID()), TeamID(raw: UUID()), PlayerID(raw: UUID()))
    static let (season, round, competition) = (SeasonID(raw: UUID()), RoundID(raw: UUID()), CompetitionID(raw: UUID()))

    // ── Ausencias (`D-40`): el jugador, o el equipo y la temporada juntos ──────────────────────────────────────

    @Test("ausencias: el jugador solo, o el equipo con la temporada")
    func absencesValid() {
        #expect(ListAbsences.Scope(playerID: Self.player, teamID: nil, seasonID: nil) == .player(Self.player))
        #expect(ListAbsences.Scope(playerID: nil, teamID: Self.team, seasonID: Self.season)
            == .roster(Self.team, Self.season))
    }

    @Test("ausencias: nada, a medias, o las dos puertas a la vez, no son ámbito")
    func absencesInvalid() {
        #expect(ListAbsences.Scope(playerID: nil, teamID: nil, seasonID: nil) == nil)
        #expect(ListAbsences.Scope(playerID: nil, teamID: Self.team, seasonID: nil) == nil)
        #expect(ListAbsences.Scope(playerID: nil, teamID: nil, seasonID: Self.season) == nil)
        #expect(ListAbsences.Scope(playerID: Self.player, teamID: Self.team, seasonID: Self.season) == nil)
    }

    // ── Convocatoria (`D-43`): el partido o el jugador, uno solo; el equipo, con el partido ──────────────────

    @Test("convocatoria: el partido, con o sin equipo, o el jugador solo")
    func appearancesValid() {
        #expect(ListAppearances.Scope(matchID: Self.match, teamID: nil, playerID: nil) == .match(Self.match, teamID: nil))
        #expect(ListAppearances.Scope(matchID: Self.match, teamID: Self.team, playerID: nil)
            == .match(Self.match, teamID: Self.team))
        #expect(ListAppearances.Scope(matchID: nil, teamID: nil, playerID: Self.player) == .player(Self.player))
    }

    @Test("convocatoria: nada, los dos a la vez, o el equipo sin partido, no son ámbito")
    func appearancesInvalid() {
        #expect(ListAppearances.Scope(matchID: nil, teamID: nil, playerID: nil) == nil)
        #expect(ListAppearances.Scope(matchID: Self.match, teamID: nil, playerID: Self.player) == nil)
        #expect(ListAppearances.Scope(matchID: nil, teamID: Self.team, playerID: Self.player) == nil)
        #expect(ListAppearances.Scope(matchID: nil, teamID: Self.team, playerID: nil) == nil)
    }

    // ── Tarjetas (`D-47`): el partido, el jugador o los dos; el equipo, con el partido ────────────────────────

    @Test("tarjetas: el partido, el jugador, o los dos; el equipo con el partido")
    func cardsValid() {
        #expect(ListCards.Scope(matchID: Self.match, playerID: nil, teamID: nil)
            == .match(Self.match, teamID: nil, playerID: nil))
        #expect(ListCards.Scope(matchID: nil, playerID: Self.player, teamID: nil) == .player(Self.player))
        #expect(ListCards.Scope(matchID: Self.match, playerID: Self.player, teamID: Self.team)
            == .match(Self.match, teamID: Self.team, playerID: Self.player))
    }

    @Test("tarjetas: nada, o el equipo sin partido, no son ámbito")
    func cardsInvalid() {
        #expect(ListCards.Scope(matchID: nil, playerID: nil, teamID: nil) == nil)
        #expect(ListCards.Scope(matchID: nil, playerID: nil, teamID: Self.team) == nil)
        #expect(ListCards.Scope(matchID: nil, playerID: Self.player, teamID: Self.team) == nil)
    }

    // ── Goles (§5.1): una de las cuatro puertas, o varias; lo demás solo acota ────────────────────────────────

    @Test("goles: cada una de las cuatro puertas basta, y se combinan")
    func goalsValid() {
        for filter in [GoalFilter(matchID: Self.match), GoalFilter(scoringTeamID: Self.team),
                       GoalFilter(concedingTeamID: Self.team), GoalFilter(scorer: Self.player),
                       GoalFilter(matchID: Self.match, scorer: Self.player, seasonID: Self.season)] {
            #expect(ListGoals.Scope(filter)?.filter == filter)
        }
    }

    @Test("goles: lo que solo acota —temporada, asistente, portero, tipo de jugada— no es ámbito")
    func goalsInvalid() {
        #expect(ListGoals.Scope(GoalFilter()) == nil)
        #expect(ListGoals.Scope(GoalFilter(assist: Self.player, seasonID: Self.season, playType: .penalti)) == nil)
        #expect(ListGoals.Scope(GoalFilter(goalkeeper: Self.player)) == nil)
    }

    // ── Partidos (§5.1): la jornada, la competición o el equipo; la temporada sola no basta ──────────────────

    @Test("partidos: la jornada, la competición o el equipo, uno o varios")
    func matchesValid() {
        #expect(ListMatches.Query(roundID: Self.round) != nil)
        #expect(ListMatches.Query(competitionID: Self.competition) != nil)
        #expect(ListMatches.Query(teamID: Self.team, seasonID: Self.season) != nil)
        #expect(ListMatches.Query.round(Self.round).roundID == Self.round)
    }

    @Test("partidos: sin ámbito, o con la temporada sola, no hay consulta")
    func matchesInvalid() {
        #expect(ListMatches.Query() == nil)
        #expect(ListMatches.Query(seasonID: Self.season, status: .programado) == nil)
    }
}
