import Foundation

/// **Un cambio del directo** (`AD.4a`, `D-169`): en un minuto, los que salen y los que entran de un equipo del club,
/// **sin emparejar** (la maqueta los apunta de golpe, y la web solo necesita los minutos de cada uno). Tantos entran
/// como salen. Un jugador puede salir y volver a entrar en otro cambio: en fútbol base se puede.
///
/// El minuto es el del reloj al tocar; **el descuento se guarda como el último minuto de la parte** (30+2' → 30'),
/// porque la 2ª parte sigue la cuenta (`D-161`) y no puede repetirse: así no suma minutos, como en la carga del acta.
public struct Substitution: Identifiable, Equatable, Sendable {
    public let id: SubstitutionID
    public let matchID: MatchID
    public let teamID: TeamID
    public let minute: MatchMinute
    public let playersOut: [PlayerID]
    public let playersIn: [PlayerID]
    public let createdAt: Date
    public let updatedAt: Date

    public init(id: SubstitutionID, matchID: MatchID, teamID: TeamID, minute: MatchMinute,
                playersOut: [PlayerID], playersIn: [PlayerID], createdAt: Date, updatedAt: Date) throws {
        guard !playersOut.isEmpty else {
            throw DomainError.invalidValue(field: "playersOut", reason: "tiene que salir alguien")
        }
        guard playersIn.count == playersOut.count else {
            throw DomainError.invalidValue(field: "playersIn", reason: "tienen que entrar tantos como salen")
        }
        guard Set(playersOut).count == playersOut.count, Set(playersIn).count == playersIn.count else {
            throw DomainError.invalidValue(field: "playersOut", reason: "un jugador repetido")
        }
        guard Set(playersOut).isDisjoint(with: playersIn) else {
            throw DomainError.invalidValue(field: "playersIn", reason: "un jugador no sale y entra a la vez")
        }
        self.id = id
        self.matchID = matchID
        self.teamID = teamID
        self.minute = minute
        self.playersOut = playersOut
        self.playersIn = playersIn
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    /// El mismo cambio en otro minuto: lo que se corrige desde la web normal (`AD.4a`).
    public func moved(to minute: MatchMinute, updatedAt: Date) -> Substitution {
        // Inalcanzable el `try`: las listas ya pasaron sus reglas.
        try! Substitution(id: id, matchID: matchID, teamID: teamID, minute: minute, playersOut: playersOut,
                          playersIn: playersIn, createdAt: createdAt, updatedAt: updatedAt)
    }
}

/// **Quién está en el campo** de un equipo, con los «Jugado» de su convocatoria y sus cambios (`AD.4a`, `D-169`).
///
/// **Titular es quien tiene «Jugado» y su primer movimiento no es una entrada**: no hace falta otra marca. Los
/// cambios se aplican por minuto, y a igual minuto en el orden en que se apuntaron. La roja saca del campo.
public struct Lineup: Sendable {
    public let starters: Set<PlayerID>
    private let substitutions: [Substitution]
    private let sentOff: [(player: PlayerID, minute: Int)]

    public init(played: Set<PlayerID>, substitutions: [Substitution], sentOff: [(player: PlayerID, minute: Int)] = []) {
        let ordered = substitutions.sorted {
            ($0.minute.value, $0.createdAt, $0.id.raw.uuidString) < ($1.minute.value, $1.createdAt, $1.id.raw.uuidString)
        }
        var firstEntry: Set<PlayerID> = []
        var seen: Set<PlayerID> = []
        for change in ordered {
            for player in change.playersIn where !seen.contains(player) { firstEntry.insert(player) }
            seen.formUnion(change.playersIn)
            seen.formUnion(change.playersOut)
        }
        self.starters = played.subtracting(firstEntry)
        self.substitutions = ordered
        self.sentOff = sentOff
    }

    /// Los que están en el campo **tras** los cambios de hasta ese minuto (incluido) y las rojas de antes o de ese
    /// minuto.
    public func onField(atMinute minute: Int) -> Set<PlayerID> {
        var field = starters
        for change in substitutions where change.minute.value <= minute {
            field.subtract(change.playersOut)
            field.formUnion(change.playersIn)
        }
        for card in sentOff where card.minute <= minute { field.remove(card.player) }
        return field
    }
}
