import Testing
@testable import Domain

/// Nivel 1 (§8.1): los tramos que salen de los umbrales (`D-51`), **cero I/O**.
@Suite("SanctionBracket · D-51 · los tramos salen de los umbrales")
struct SanctionBracketTests {

    /// El ejemplo del catálogo: `[5, 10, 13, 16]` → `0-5, 6-10, 11-13, 14-16`.
    @Test("cada tramo empieza en el umbral anterior más uno, y el primero en 0")
    func derivesEachBracketFromThePreviousThreshold() throws {
        let brackets = try SanctionBracket.derive(thresholds: [5, 10, 13, 16])

        #expect(brackets == [
            SanctionBracket(seq: 1, yellowFrom: 0, yellowTo: 5),
            SanctionBracket(seq: 2, yellowFrom: 6, yellowTo: 10),
            SanctionBracket(seq: 3, yellowFrom: 11, yellowTo: 13),
            SanctionBracket(seq: 4, yellowFrom: 14, yellowTo: 16),
        ])
    }

    /// `D-10`: una competición sin tramos no sanciona por acumulación, y es la vía
    /// para borrarlos (`{"thresholds": []}`).
    @Test("sin umbrales no hay tramos, y no es un error")
    func noThresholdsMeansNoBrackets() throws {
        #expect(try SanctionBracket.derive(thresholds: []) == [])
    }

    /// Un umbral de 1 es el mínimo: «a la primera amarilla, sanción».
    @Test("un solo umbral de 1 es un tramo de 0 a 1")
    func smallestThresholdIsOne() throws {
        #expect(try SanctionBracket.derive(thresholds: [1])
            == [SanctionBracket(seq: 1, yellowFrom: 0, yellowTo: 1)])
    }

    /// Dos seguidos (`5, 6`) son válidos: el segundo tramo es de una sola amarilla.
    @Test("dos umbrales seguidos dan un tramo de una sola amarilla")
    func consecutiveThresholdsGiveOneYellowBracket() throws {
        #expect(try SanctionBracket.derive(thresholds: [5, 6]).last
            == SanctionBracket(seq: 2, yellowFrom: 6, yellowTo: 6))
    }

    /// El tope (`D-171`, H-128): sin él, una lista de cien mil umbrales congelaba la API de todos los clubes.
    @Test("veinte umbrales dan veinte tramos; veintiuno, no")
    func atMostTwentyThresholds() throws {
        #expect(try SanctionBracket.derive(thresholds: Array(1...20)).count == 20)
        #expect(throws: DomainError.invalidValue(field: "thresholds", reason: SanctionBracket.tooManyReason)) {
            try SanctionBracket.derive(thresholds: Array(1...21))
        }
    }

    /// La única regla que queda una vez el cuerpo son umbrales (`D-51`), con su
    /// campo para que la web enseñe el motivo junto al suyo (enmienda de `R9.4`).
    @Test("unos umbrales que no van de menor a mayor, o con un 0, no dan tramos",
          arguments: [[5, 3], [5, 5], [0], [0, 5], [-1, 5], [5, 10, 8]])
    func rejectsThresholdsThatAreNotAscendingAndPositive(thresholds: [Int]) {
        #expect(throws: DomainError.invalidValue(
            field: "thresholds", reason: SanctionBracket.ascendingReason)) {
            try SanctionBracket.derive(thresholds: thresholds)
        }
    }
}
