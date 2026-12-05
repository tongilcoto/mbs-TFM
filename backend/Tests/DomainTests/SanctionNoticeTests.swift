import Foundation
import Testing
@testable import Domain

/// Qué tarjetas provocan sanción (plan R10, decisiones 9 a 12; `D-45`, `D-51`, `D-154`, `D-155`).
@Suite("SanctionNotices · D-155 · qué tarjetas provocan sanción")
struct SanctionNoticeTests {
    static let epoch = Date(timeIntervalSince1970: 1_760_000_000)

    static func card(_ type: CardType, secondYellow: Bool = false) -> Card {
        Card(id: CardID(raw: UUID()), playerID: PlayerID(raw: UUID()), matchID: MatchID(raw: UUID()),
             teamID: TeamID(raw: UUID()), type: type, isSecondYellow: secondYellow, createdAt: epoch, updatedAt: epoch)
    }

    static func yellows(_ n: Int) -> [Card] { (1...n).map { _ in card(.amarilla) } }

    @Test("la amarilla que llega al final del tramo provoca sanción, con su número")
    func thresholdYellow() {
        let cards = Self.yellows(6)
        let triggers = SanctionNotices.triggers(cards, cycle: YellowCycle(thresholds: [5, 10]))
        #expect(triggers.map(\.card.id) == [cards[4].id])
        #expect(triggers.first?.reason == .acumulacionAmarillas)
        #expect(triggers.first?.yellowNumber == 5)
        #expect(triggers.first?.proposedMatches == 1)
    }

    @Test("pasado el último tramo, se repite su anchura: la 25.ª con 16–20")
    func beyondTheLastBracket() {
        let triggers = SanctionNotices.triggers(Self.yellows(25), cycle: YellowCycle(thresholds: [5, 10, 15, 20]))
        #expect(triggers.compactMap(\.yellowNumber) == [5, 10, 15, 20, 25])
    }

    @Test("cada roja provoca sanción, con o sin tramos; la doble amarilla, con su motivo")
    func reds() {
        let cards = [Self.card(.roja), Self.card(.roja, secondYellow: true)]
        let triggers = SanctionNotices.triggers(cards, cycle: YellowCycle(thresholds: []))
        #expect(triggers.map(\.reason) == [.rojaDirecta, .dobleAmarilla])
        #expect(triggers.allSatisfy { $0.yellowNumber == nil })
    }

    @Test("sin tramos, las amarillas no provocan sanción (D-10)")
    func noBrackets() {
        #expect(SanctionNotices.triggers(Self.yellows(5), cycle: YellowCycle(thresholds: [])).isEmpty)
    }

    @Test("la doble amarilla no suma para el ciclo (D-45)")
    func secondYellowDoesNotCount() {
        let cards = Self.yellows(4) + [Self.card(.roja, secondYellow: true), Self.card(.amarilla)]
        let triggers = SanctionNotices.triggers(cards, cycle: YellowCycle(thresholds: [5]))
        #expect(triggers.map(\.reason) == [.dobleAmarilla, .acumulacionAmarillas])
        #expect(triggers.last?.card.id == cards[5].id)
    }

    @Test("la sanción ligada: vigente, su tarjeta borrada, o que ya no sanciona con los tramos de hoy (D-154)")
    func cardCheck() {
        let cards = Self.yellows(5)
        let fifth = cards[4].id
        #expect(SanctionNotices.check(card: fifth, cards: cards, cycle: YellowCycle(thresholds: [5])) == .vigente)
        #expect(SanctionNotices.check(card: fifth, cards: Array(cards.prefix(4)), cycle: YellowCycle(thresholds: [5]))
            == .tarjetaBorrada)
        #expect(SanctionNotices.check(card: fifth, cards: cards, cycle: YellowCycle(thresholds: [6])) == .yaNoSanciona)
    }
}
