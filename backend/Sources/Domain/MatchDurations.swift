/// **La duración del partido de cada competición** (`D-145`), en minutos, por federación, modalidad y categoría: la
/// división no la cambia. El acta no la trae, y sin ella no se calculan los minutos de los jugadores.
///
/// **Tener línea quiere decir que su federación apunta todos los cambios en el acta** (`D-146`): solo esas
/// competiciones calculan minutos. Sin línea, nada.
///
/// **La lista no está aquí**: vive en un fichero de texto, `backend/duraciones-partido.txt`, que se cambia en caliente
/// (`D-145`), como el diccionario de nombres. Esto es lo que se construye al leerlo: una línea por competición, con
/// la federación, la modalidad, la categoría y los minutos, separados por espacios o tabuladores; las líneas vacías y
/// las que empiezan por `#` no cuentan. **Una línea mala no se usa** y se apunta con su motivo; las demás, sí. De una
/// competición dos veces, vale la primera.
///
/// Cero I/O: quien lee el fichero es el adaptador (`Storage`), y le pasa aquí su texto.
public struct MatchDurations: Sendable, Equatable {

    /// Una línea del fichero que no se ha usado, y por qué.
    public struct Problem: Sendable, Equatable {
        public enum Reason: Sendable, Equatable {
            /// No son cuatro datos: federación, modalidad, categoría y minutos.
            case notFourFields
            /// La federación no es una de las nuestras (`rffm`, `fcf`).
            case unknownFederation
            /// La modalidad no es una de las nuestras (`futbol_11`, `futbol_7`…).
            case unknownModality
            /// La categoría no es una de las nuestras (`alevin`, `juvenil`, `senior`…).
            case unknownCategory
            /// Los minutos no son un número de 1 a 120, lo que admite una convocatoria (`D-42`).
            case invalidMinutes
            /// La misma competición que en la línea `line`: vale la primera.
            case repeated(line: Int)
        }

        /// Contando desde 1, como un editor.
        public let line: Int
        /// La línea, sin los espacios de los lados.
        public let text: String
        public let reason: Reason

        public init(line: Int, text: String, reason: Reason) {
            self.line = line
            self.text = text
            self.reason = reason
        }
    }

    private struct Key: Hashable, Sendable {
        let federation: FederationCode
        let modality: Modality
        let category: TeamCategory
    }

    /// Las líneas que no se han usado.
    public let problems: [Problem]
    private let minutesByKey: [Key: Int]

    /// Sin líneas: cuando no hay fichero, no se calcula ningún minuto.
    public static let empty = MatchDurations(text: "")

    /// Las duraciones a partir del texto del fichero. La federación se lee sin mirar mayúsculas («RFFM» o «rffm»).
    public init(text: String) {
        var problems: [Problem] = []
        var minutesByKey: [Key: Int] = [:]
        var lineOf: [Key: Int] = [:]
        // Por saltos de línea, también los de Windows.
        let lines = text.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline)
        for (index, raw) in lines.enumerated() {
            let line = index + 1
            let fields = raw.split(whereSeparator: { $0 == " " || $0 == "\t" }).map(String.init)
            guard let first = fields.first, !first.hasPrefix("#") else { continue }
            let text = fields.joined(separator: " ")
            func skip(_ reason: Problem.Reason) { problems.append(Problem(line: line, text: text, reason: reason)) }

            guard fields.count == 4 else { skip(.notFourFields); continue }
            guard let federation = FederationCode(rawValue: fields[0].lowercased()) else {
                skip(.unknownFederation); continue
            }
            guard let modality = Modality(rawValue: fields[1]) else { skip(.unknownModality); continue }
            guard let category = TeamCategory(rawValue: fields[2]) else { skip(.unknownCategory); continue }
            guard let minutes = Int(fields[3]), (1...120).contains(minutes) else { skip(.invalidMinutes); continue }
            let key = Key(federation: federation, modality: modality, category: category)
            if let earlier = lineOf[key] { skip(.repeated(line: earlier)); continue }
            lineOf[key] = line
            minutesByKey[key] = minutes
        }
        self.problems = problems
        self.minutesByKey = minutesByKey
    }

    /// Los minutos del partido de esa competición, o `nil` si no tiene línea: entonces no se calculan.
    public func minutes(federation: FederationCode, modality: Modality, category: TeamCategory) -> Int? {
        minutesByKey[Key(federation: federation, modality: modality, category: category)]
    }
}
