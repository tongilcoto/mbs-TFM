/// **Los minutos de un jugador, con los cambios del acta** (`D-147`): solo en las competiciones cuya federación apunta
/// todos los cambios (`D-146`), con la duración de su línea en el fichero de duraciones (`D-145`).
///
/// - El titular juega desde el principio; el que entra, desde el minuto de su cambio.
/// - Juega hasta el final, o hasta que sale en un cambio o le expulsan, lo que llegue antes.
/// - **El descuento no cuenta**: el acta no lo trae; un minuto pasado el final cuenta como el final.
/// - **Si da 0, es 1**: un «Jugado» no admite 0 minutos (`D-42`).
/// - **Sin el minuto que hace falta, no se sabe**: nulo, no se inventa. El club los apunta a mano.
public enum PlayedMinutes {

    /// Lo que el acta dice de un jugador.
    public struct Facts: Equatable, Sendable {
        public let isStarter: Bool
        public let cameOn: Bool
        public let cameOnMinute: Int?
        public let wentOff: Bool
        public let wentOffMinute: Int?
        /// Le expulsaron: roja directa o doble amarilla (`D-131`, punto 3).
        public let sentOff: Bool
        public let sentOffMinute: Int?

        public init(
            isStarter: Bool, cameOn: Bool, cameOnMinute: Int?, wentOff: Bool, wentOffMinute: Int?,
            sentOff: Bool, sentOffMinute: Int?
        ) {
            self.isStarter = isStarter
            self.cameOn = cameOn
            self.cameOnMinute = cameOnMinute
            self.wentOff = wentOff
            self.wentOffMinute = wentOffMinute
            self.sentOff = sentOff
            self.sentOffMinute = sentOffMinute
        }
    }

    /// Sus minutos en un partido de `duration`, o `nil` si no jugó o no se sabe.
    public static func of(_ facts: Facts, duration: Int) -> Int? {
        let start: Int
        if facts.isStarter {
            start = 0
        } else if facts.cameOn, let minute = facts.cameOnMinute {
            start = minute
        } else {
            return nil
        }
        var end = duration
        if facts.wentOff {
            guard let minute = facts.wentOffMinute else { return nil }
            end = min(end, minute)
        }
        if facts.sentOff {
            guard let minute = facts.sentOffMinute else { return nil }
            end = min(end, minute)
        }
        // `end` no pasa del final: empieza en la duración y solo baja.
        return max(end - start, 1)
    }
}
