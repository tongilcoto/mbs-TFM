// Qué tarjetas provocan sanción (R10.10; plan R10, decisiones 9 a 14; `D-10`, `D-45`,
// `D-51`, `D-154`, `D-155`). **El servidor no apunta sanciones** (`D-154`): calcula
// avisos, y el club las apunta desde la web.

/// Por qué toca la sanción.
public enum SanctionReason: String, CaseIterable, Sendable {
    case acumulacionAmarillas = "acumulacion_amarillas"
    case rojaDirecta = "roja_directa"
    case dobleAmarilla = "doble_amarilla"
}

/// Una tarjeta que provoca sanción.
public struct SanctionTrigger: Equatable, Sendable {
    public let card: Card
    public let reason: SanctionReason
    /// Con qué amarilla llega al umbral (la 5.ª, la 25.ª); nulo con una roja.
    public let yellowNumber: Int?
    /// Los partidos que propone el aviso: **siempre 1** (`D-155`); el club los cambia.
    public var proposedMatches: Int { 1 }
}

/// Cómo está una sanción ligada a su tarjeta (`D-154`).
public enum SanctionCardCheck: Equatable, Sendable {
    /// La tarjeta sigue y sigue provocando sanción.
    case vigente
    /// La tarjeta se borró del acta.
    case tarjetaBorrada
    /// Con los tramos de hoy, esa amarilla ya no llega a un umbral (`D-51`).
    case yaNoSanciona
}

public enum SanctionNotices {
    /// **Las tarjetas que provocan sanción**, de las de un jugador en una competición
    /// **en el orden en que las vio** (`D-155`): cada roja directa, cada doble amarilla
    /// y la amarilla que llega al final de un tramo, contando todas las de la
    /// competición con los tramos de hoy (`D-51`). Las amarillas de una doble no se
    /// guardan, así que no cuentan (`D-45`). Sin tramos, solo las rojas.
    public static func triggers(_ cards: [Card], cycle: YellowCycle) -> [SanctionTrigger] {
        var yellows = 0
        var result: [SanctionTrigger] = []
        for card in cards {
            switch card.type {
            case .roja:
                result.append(SanctionTrigger(
                    card: card, reason: card.isSecondYellow ? .dobleAmarilla : .rojaDirecta, yellowNumber: nil))
            case .amarilla:
                yellows += 1
                if cycle.isThreshold(yellows) {
                    result.append(SanctionTrigger(card: card, reason: .acumulacionAmarillas, yellowNumber: yellows))
                }
            }
        }
        return result
    }

    /// Cómo está la sanción ligada a `card`: borrada si ya no está entre las tarjetas
    /// del jugador; que ya no sanciona si está pero no es un aviso con los tramos de hoy.
    public static func check(card: CardID, cards: [Card], cycle: YellowCycle) -> SanctionCardCheck {
        guard cards.contains(where: { $0.id == card }) else { return .tarjetaBorrada }
        return triggers(cards, cycle: cycle).contains { $0.card.id == card } ? .vigente : .yaNoSanciona
    }
}
