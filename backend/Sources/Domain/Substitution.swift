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

    /// **Los minutos de cada jugador que pisó el campo** en un partido de `duration` (`AD.4b`, `D-169`): la suma de
    /// sus tramos. Cada entrada abre un tramo; cada salida, o la roja, lo cierra; al final se cierra lo que quede. Como
    /// en la carga del acta (`D-147`): **el descuento no cuenta** (un minuto pasado el final es el final) y **si da 0,
    /// es 1** (`D-42`). El que no pisó el campo no sale.
    public func minutesPlayed(duration: Int) -> [PlayerID: Int] {
        enum Move { case off(PlayerID), on(PlayerID) }
        var moves: [(minute: Int, move: Move)] = []
        for change in substitutions {
            moves += change.playersOut.map { (change.minute.value, .off($0)) }
            moves += change.playersIn.map { (change.minute.value, .on($0)) }
        }
        // Las rojas, detrás de los cambios de su minuto: el orden estable lo mantiene.
        moves += sentOff.map { ($0.minute, .off($0.player)) }
        moves = moves.enumerated().sorted { ($0.element.minute, $0.offset) < ($1.element.minute, $1.offset) }
            .map(\.element)

        var since: [PlayerID: Int] = Dictionary(uniqueKeysWithValues: starters.map { ($0, 0) })
        var total: [PlayerID: Int] = Dictionary(uniqueKeysWithValues: starters.map { ($0, 0) })
        func close(_ player: PlayerID, at minute: Int) {
            guard let start = since.removeValue(forKey: player) else { return }
            total[player, default: 0] += max(min(minute, duration) - min(start, duration), 0)
        }
        for (minute, move) in moves {
            switch move {
            case .off(let player): close(player, at: minute)
            case .on(let player):
                guard since[player] == nil else { continue }
                since[player] = minute
                total[player, default: 0] += 0
            }
        }
        for player in Array(since.keys) { close(player, at: duration) }
        return total.mapValues { max($0, 1) }
    }
}
