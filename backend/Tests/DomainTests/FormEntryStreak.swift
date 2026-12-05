@testable import Domain

/// Lo que se ve de un cuadro de la racha, sin su partido: las pruebas que cuentan
/// jornadas y resultados comparan esto; las del partido de cada cuadro (`D-162`),
/// el `matchID` aparte.
struct Streak: Equatable {
    let roundNumber: Int
    let outcome: TeamOutcome
}

extension FormEntry {
    var streak: Streak { Streak(roundNumber: roundNumber, outcome: outcome) }
}
