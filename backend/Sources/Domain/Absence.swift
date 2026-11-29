public import struct Foundation.Date
public import struct Foundation.UUID

// Una ausencia de un jugador (R8): un periodo en que no puede jugar. Las reglas que
// miran varias filas (una sin vuelta real de cada tipo, `D-39`) las sostiene la base
// con su índice. **El instante lo pone quien llama**: el dominio no mira el reloj.

/// La causa (`AbsenceType` del catálogo). **`otro` es el cajón declarado**: si un caso
/// se repite, es un valor nuevo, no un texto (`D-141`, punto 2).
public enum AbsenceType: String, CaseIterable, Sendable {
    case lesion
    case enfermedad
    case sancion
    case otro
}

/// Una ausencia (§3.2, R8): el `absenceId` del catálogo.
public struct AbsenceID: TypedIdentifier {
    public let raw: UUID
    public init(raw: UUID) { self.raw = raw }
}

/// Cómo está una ausencia **un día dado** (`D-38`, enmendada por `D-142`). Se deriva
/// de las fechas, no se guarda.
public enum AbsenceState: Equatable, Sendable {
    /// Su inicio aún no ha llegado.
    case notStarted
    /// El inicio ya llegó, y no tiene vuelta real o aún no ha llegado.
    case active
    /// La vuelta real es ese día o antes: ese día ya está disponible.
    case closed

    /// El `isActive` del catálogo: solo «en curso».
    public var isActive: Bool { self == .active }
}

/// Las tres fechas de una ausencia, días sin hora como los guarda el dominio (a las
/// 00:00 UTC, `MadridDay`). **Solo el inicio es obligatorio**; las dos vueltas, si
/// están, no pueden ser anteriores a él (`R8.4`, decisión 1).
public struct AbsenceDates: Equatable, Sendable {
    public let start: Date
    /// La vuelta **prevista**: una previsión, que no cierra nada.
    public let expectedReturn: Date?
    /// La vuelta **real**: la que cierra la ausencia. Puede ser futura (`D-142`).
    public let actualReturn: Date?

    public init(start: Date, expectedReturn: Date?, actualReturn: Date?) throws {
        if let expectedReturn, expectedReturn < start {
            throw DomainError.invalidValue(
                field: "expectedReturnDate", reason: "no puede ser anterior al inicio")
        }
        if let actualReturn, actualReturn < start {
            throw DomainError.invalidValue(
                field: "actualReturnDate", reason: "no puede ser anterior al inicio")
        }
        self.start = start
        self.expectedReturn = expectedReturn
        self.actualReturn = actualReturn
    }

    /// Cómo está el día de Madrid de `instant` (`D-38`, `D-142`). La vuelta prevista
    /// no cuenta. Una con la vuelta real el mismo día del inicio nunca está en curso.
    public func state(on instant: Date) -> AbsenceState {
        let today = MadridDay.of(instant)
        if let actualReturn, actualReturn <= today {
            return .closed
        }
        return start <= today ? .active : .notStarted
    }

    /// **El inicio, dentro de la temporada del jugador**; las vueltas, libres
    /// (`D-140`, punto 4): la ausencia es de la temporada en que empieza, y la vuelta
    /// de una lesión larga puede caer en la siguiente.
    public func requireStart(in season: Season) throws {
        guard season.startDate <= start, start <= season.endDate else {
            throw DomainError.invalidValue(
                field: "startDate", reason: "tiene que caer en la temporada \(season.label.value)")
        }
    }
}
