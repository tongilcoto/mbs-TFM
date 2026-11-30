import Testing

@testable import Domain

/// Nivel 1 (§8.1): **los minutos de un jugador, con los cambios del acta** (`D-147`), en un partido de 90.
@Suite("PlayedMinutes · D-147 · los minutos con los cambios del acta")
struct PlayedMinutesTests {

    static func minutes(
        starter: Bool = true, cameOn: Bool = false, cameOnAt: Int? = nil, wentOff: Bool = false, wentOffAt: Int? = nil,
        sentOff: Bool = false, sentOffAt: Int? = nil, duration: Int = 90
    ) -> Int? {
        PlayedMinutes.of(PlayedMinutes.Facts(
            isStarter: starter, cameOn: cameOn, cameOnMinute: cameOnAt, wentOff: wentOff, wentOffMinute: wentOffAt,
            sentOff: sentOff, sentOffMinute: sentOffAt), duration: duration)
    }

    @Test("el titular que no sale, el partido entero")
    func starterPlaysItAll() {
        #expect(Self.minutes() == 90)
        #expect(Self.minutes(duration: 80) == 80)
    }

    @Test("el titular que sale, hasta el minuto del cambio")
    func starterGoesOff() {
        #expect(Self.minutes(wentOff: true, wentOffAt: 54) == 54)
    }

    @Test("el que entra, desde el minuto del cambio hasta el final")
    func substituteComesOn() {
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 54) == 36)
    }

    @Test("el que entra y luego sale, entre los dos cambios")
    func comesOnAndGoesOff() {
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 54, wentOff: true, wentOffAt: 81) == 27)
    }

    @Test("el expulsado, hasta el minuto de la tarjeta; si había entrado, desde que entró")
    func sentOff() {
        #expect(Self.minutes(sentOff: true, sentOffAt: 70) == 70)
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 60, sentOff: true, sentOffAt: 70) == 10)
    }

    @Test("si da 0, se apunta 1: un «Jugado» no admite 0")
    func zeroIsOne() {
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 70, sentOff: true, sentOffAt: 70) == 1)
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 90) == 1)
    }

    @Test("un minuto del acta pasado el final, en el descuento, cuenta como el final")
    func addedTime() {
        #expect(Self.minutes(wentOff: true, wentOffAt: 93) == 90)
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: 92) == 1)
    }

    @Test("el suplente que no entra no tiene minutos")
    func unusedSubstitute() {
        #expect(Self.minutes(starter: false) == nil)
    }

    @Test("sin el minuto de un cambio o de la expulsión, no se sabe: nulo, no se inventa")
    func missingMinute() {
        #expect(Self.minutes(starter: false, cameOn: true, cameOnAt: nil) == nil)
        #expect(Self.minutes(wentOff: true, wentOffAt: nil) == nil)
        #expect(Self.minutes(sentOff: true, sentOffAt: nil) == nil)
    }
}
