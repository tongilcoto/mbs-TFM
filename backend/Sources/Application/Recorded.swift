/// **Lo que devuelve un alta que el móvil puede reenviar** (`D-165`): lo apuntado, y si se ha creado ahora o ya
/// estaba. El móvil pone el identificador de cada gol, tarjeta o convocatoria; si llega otra vez el mismo, el servidor
/// no crea otro y devuelve el que tiene (201 la primera vez, 200 las demás).
public struct Recorded<Value: Sendable>: Sendable {
    public let value: Value
    public let created: Bool

    public init(_ value: Value, created: Bool) {
        self.value = value
        self.created = created
    }
}

extension Recorded: Equatable where Value: Equatable {}
