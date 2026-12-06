import Foundation

/// **El reloj del directo** (`D-166`): la hora real, la del toque en el móvil, de cada «Comienzo» y «Fin» de las dos
/// partes. El minuto de cada gol, tarjeta o cambio lo calcula el móvil con él **en el momento**, y lo que se guarda en
/// cada evento es ese minuto: las cuentas de después (los minutos de cada jugador, casar los goles con el acta) usan los
/// minutos de los eventos, no estas horas. El reloj sirve al móvil para poner el minuto y para recuperarlo al recargar.
///
/// Las marcas van **en orden** (cada una pide la anterior, y no antes que ella) y **vale la primera** (`D-168`): si
/// una marca ya tiene hora, apuntarla otra vez no cambia nada. Así un reenvío sin cobertura (`D-165`) o un segundo
/// móvil no la mueven. **No se corrige** (`D-166`): un minuto mal puesto se arregla en el evento.
public struct MatchClock: Equatable, Sendable {

    /// Las cuatro marcas, en el orden en que se pulsan.
    public enum Mark: String, CaseIterable, Sendable {
        case firstHalfStart = "first_half_start"
        case firstHalfEnd = "first_half_end"
        case secondHalfStart = "second_half_start"
        case secondHalfEnd = "second_half_end"

        /// La que tiene que estar antes; la primera, ninguna.
        var previous: Mark? {
            switch self {
            case .firstHalfStart: nil
            case .firstHalfEnd: .firstHalfStart
            case .secondHalfStart: .firstHalfEnd
            case .secondHalfEnd: .secondHalfStart
            }
        }
    }

    public let firstHalfStart: Date?
    public let firstHalfEnd: Date?
    public let secondHalfStart: Date?
    public let secondHalfEnd: Date?

    /// Sin ninguna marca: el partido aún no ha empezado en el directo.
    public static let empty = MatchClock()

    public init(firstHalfStart: Date? = nil, firstHalfEnd: Date? = nil,
                secondHalfStart: Date? = nil, secondHalfEnd: Date? = nil) {
        self.firstHalfStart = firstHalfStart
        self.firstHalfEnd = firstHalfEnd
        self.secondHalfStart = secondHalfStart
        self.secondHalfEnd = secondHalfEnd
    }

    public subscript(mark: Mark) -> Date? {
        switch mark {
        case .firstHalfStart: firstHalfStart
        case .firstHalfEnd: firstHalfEnd
        case .secondHalfStart: secondHalfStart
        case .secondHalfEnd: secondHalfEnd
        }
    }

    /// El reloj con esa marca apuntada a esa hora. **Si ya la tenía, igual que estaba** (`D-168`).
    public func recording(_ mark: Mark, at instant: Date) throws -> MatchClock {
        guard self[mark] == nil else { return self }
        if let previous = mark.previous {
            guard let before = self[previous] else {
                throw DomainError.invalidValue(field: "mark", reason: "falta la marca anterior")
            }
            guard instant >= before else {
                throw DomainError.invalidValue(field: "at", reason: "es anterior a la marca anterior")
            }
        }
        return MatchClock(
            firstHalfStart: mark == .firstHalfStart ? instant : firstHalfStart,
            firstHalfEnd: mark == .firstHalfEnd ? instant : firstHalfEnd,
            secondHalfStart: mark == .secondHalfStart ? instant : secondHalfStart,
            secondHalfEnd: mark == .secondHalfEnd ? instant : secondHalfEnd)
    }
}
