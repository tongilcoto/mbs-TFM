import Foundation

/// Un tramo de sanción por amarillas de una competición (`D-10`), **ya derivado**.
///
/// No se construye fila a fila: el conjunto sale entero de los umbrales con
/// `SanctionBracket.derive(thresholds:)` (`D-50`, `D-51`), así que un conjunto con
/// huecos, solapes o el orden cambiado no se puede ni expresar.
public struct SanctionBracket: Equatable, Sendable {
    /// Orden del tramo, desde 1: la posición de su umbral.
    public let seq: Int
    /// Primera amarilla del tramo: 0 en el primero; en el resto, el umbral anterior más uno.
    public let yellowFrom: Int
    /// La amarilla que **dispara la sanción**: el umbral.
    public let yellowTo: Int

    public init(seq: Int, yellowFrom: Int, yellowTo: Int) {
        self.seq = seq
        self.yellowFrom = yellowFrom
        self.yellowTo = yellowTo
    }

    /// Lo que se le dice al usuario, junto al campo de los umbrales.
    /// Cuántos umbrales como mucho (`D-171`, auditoría 003 · H-128). Un club usa unos pocos (4 medidos); sin tope,
    /// cien mil umbrales eran cien mil filas y una transacción de dos minutos en la fila única de `D-100`.
    public static let maximumCount = 20

    public static let tooManyReason = "como mucho \(maximumCount) umbrales"

    public static let ascendingReason =
        "las amarillas van de menor a mayor, sin repetir, y cada una mayor que 0"

    /// Los tramos de unos umbrales: `[5, 10]` → `0-5, 6-10`. Sin umbrales, ninguno.
    /// Lanza `invalidValue` en `thresholds` si no son mayores que 0 y estrictamente
    /// ascendentes, que es la única regla que queda (`D-51`).
    public static func derive(thresholds: [Int]) throws -> [SanctionBracket] {
        guard thresholds.count <= maximumCount else {
            throw DomainError.invalidValue(field: "thresholds", reason: tooManyReason)
        }
        var brackets: [SanctionBracket] = []
        var previous = 0
        for (index, threshold) in thresholds.enumerated() {
            guard threshold > previous else {
                throw DomainError.invalidValue(field: "thresholds", reason: ascendingReason)
            }
            brackets.append(SanctionBracket(
                seq: index + 1, yellowFrom: index == 0 ? 0 : previous + 1, yellowTo: threshold))
            previous = threshold
        }
        return brackets
    }
}
