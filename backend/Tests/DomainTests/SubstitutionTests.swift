import Foundation
import Testing
@testable import Domain

/// Nivel 1 (§8.1): el cambio del directo y quién está en el campo (`AD.4a`, `D-169`), **cero I/O**.
@Suite("Substitution · AD.4a · los cambios del directo")
struct SubstitutionTests {

    static let epoch = Date(timeIntervalSince1970: 0)
    static let (match, team) = (MatchID(raw: UUID()), TeamID(raw: UUID()))
    static let (a, b, c, d, e) = (PlayerID(raw: UUID()), PlayerID(raw: UUID()), PlayerID(raw: UUID()),
                                  PlayerID(raw: UUID()), PlayerID(raw: UUID()))

    static func change(_ minute: Int, out: [PlayerID], in players: [PlayerID], at second: Double = 0) throws -> Substitution {
        try Substitution(id: SubstitutionID(raw: UUID()), matchID: match, teamID: team, minute: try MatchMinute(minute),
                         playersOut: out, playersIn: players, createdAt: epoch.addingTimeInterval(second),
                         updatedAt: epoch)
    }

    @Test("varios a la vez, sin emparejar")
    func severalAtOnce() throws {
        let change = try Self.change(27, out: [Self.a, Self.b], in: [Self.c, Self.d])
        #expect(change.playersOut == [Self.a, Self.b])
        #expect(change.playersIn == [Self.c, Self.d])
    }

    @Test("lo que no vale", arguments: [
        ("nadie sale", "playersOut", "tiene que salir alguien"),
        ("distinto número", "playersIn", "tienen que entrar tantos como salen"),
        ("repetido", "playersOut", "un jugador repetido"),
        ("sale y entra", "playersIn", "un jugador no sale y entra a la vez"),
    ])
    func rejects(_ case: String, _ field: String, _ reason: String) {
        let (out, players): ([PlayerID], [PlayerID]) = switch `case` {
        case "nadie sale": ([], [])
        case "distinto número": ([Self.a], [Self.b, Self.c])
        case "repetido": ([Self.a, Self.a], [Self.b, Self.c])
        default: ([Self.a], [Self.a])
        }
        #expect(throws: DomainError.invalidValue(field: field, reason: reason)) {
            try Self.change(10, out: out, in: players)
        }
    }

    @Test("titular es quien tiene «Jugado» y su primer movimiento no es una entrada")
    func startersAreThePlayedWhoDidNotComeOnFirst() throws {
        // a y b, titulares; c entró en el 27 por a; a vuelve en el 40 por b.
        let lineup = Lineup(played: [Self.a, Self.b, Self.c], substitutions: [
            try Self.change(40, out: [Self.b], in: [Self.a]),
            try Self.change(27, out: [Self.a], in: [Self.c]),
        ])
        #expect(lineup.starters == [Self.a, Self.b])
    }

    @Test("quién está en el campo en cada minuto, con los cambios en orden y la vuelta del que salió")
    func onFieldMinuteByMinute() throws {
        let lineup = Lineup(played: [Self.a, Self.b, Self.c], substitutions: [
            try Self.change(40, out: [Self.b], in: [Self.a]),
            try Self.change(27, out: [Self.a], in: [Self.c]),
        ])
        #expect(lineup.onField(atMinute: 26) == [Self.a, Self.b])
        #expect(lineup.onField(atMinute: 27) == [Self.c, Self.b])
        #expect(lineup.onField(atMinute: 40) == [Self.c, Self.a])
    }

    @Test("la roja saca del campo desde su minuto")
    func aRedCardTakesThePlayerOff() throws {
        let lineup = Lineup(played: [Self.a, Self.b], substitutions: [], sentOff: [(Self.b, 15)])
        #expect(lineup.onField(atMinute: 14) == [Self.a, Self.b])
        #expect(lineup.onField(atMinute: 15) == [Self.a])
    }

    @Test("en el mismo minuto, en el orden en que se apuntaron")
    func sameMinuteInTheOrderTheyWereRecorded() throws {
        let lineup = Lineup(played: [Self.a], substitutions: [
            try Self.change(30, out: [Self.d], in: [Self.e], at: 2),
            try Self.change(30, out: [Self.a], in: [Self.d], at: 1),
        ])
        #expect(lineup.onField(atMinute: 30) == [Self.e])
    }

    @Test("corregir el minuto deja lo demás igual")
    func movedKeepsTheRest() throws {
        let change = try Self.change(27, out: [Self.a], in: [Self.c])
        let moved = change.moved(to: try MatchMinute(29), updatedAt: Self.epoch)
        #expect(moved.minute.value == 29)
        #expect(moved.playersOut == change.playersOut && moved.playersIn == change.playersIn && moved.id == change.id)
    }

    // ── Los minutos, al terminar (AD.4b) ────────────────────────────────────

    @Test("el titular que no sale juega el partido entero")
    func aStarterWhoStaysPlaysItAll() {
        let minutes = Lineup(played: [Self.a], substitutions: []).minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 60])
    }

    @Test("el que sale, hasta su minuto; el que entra, desde el suyo")
    func whoLeavesAndWhoComesOn() throws {
        let minutes = Lineup(played: [Self.a, Self.c], substitutions: [try Self.change(27, out: [Self.a], in: [Self.c])])
            .minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 27, Self.c: 33])
    }

    @Test("el que sale y vuelve a entrar suma sus dos tramos")
    func aComebackAddsBothStretches() throws {
        let minutes = Lineup(played: [Self.a, Self.c], substitutions: [
            try Self.change(20, out: [Self.a], in: [Self.c]),
            try Self.change(40, out: [Self.c], in: [Self.a]),
        ]).minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 40, Self.c: 20])
    }

    @Test("el expulsado, hasta la roja")
    func sentOffUntilTheRedCard() {
        let minutes = Lineup(played: [Self.a, Self.b], substitutions: [], sentOff: [(Self.b, 15)])
            .minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 60, Self.b: 15])
    }

    @Test("si da 0, es 1: el que entra en el descuento, guardado como el último minuto (D-42)")
    func zeroIsOne() throws {
        let minutes = Lineup(played: [Self.a, Self.c], substitutions: [try Self.change(60, out: [Self.a], in: [Self.c])])
            .minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 60, Self.c: 1])
    }

    @Test("un minuto pasado el final cuenta como el final; el que no pisa el campo no sale")
    func pastTheEndCountsAsTheEnd() throws {
        let minutes = Lineup(played: [Self.a, Self.c], substitutions: [try Self.change(70, out: [Self.a], in: [Self.c])])
            .minutesPlayed(duration: 60)
        #expect(minutes == [Self.a: 60, Self.c: 1])
        #expect(minutes[Self.e] == nil)
    }
}
