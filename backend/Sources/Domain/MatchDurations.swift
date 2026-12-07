/// **La duración del partido de cada competición** (`D-145`), en minutos, por federación, modalidad y categoría: la
/// división no la cambia. El acta no la trae. **Todas las categorías llevan la suya** (`D-158`, `D-159`).
///
/// **Y si el acta calcula los minutos de cada jugador** (`D-158`, enmienda a `D-146`): solo en las categorías cuya
/// federación apunta todos los cambios, las que dicen `sí` en la quinta columna. Tener línea ya no basta.
///
/// **La lista no está aquí**: vive en un fichero de texto, `backend/duraciones-partido.txt`, que se cambia en caliente
/// (`D-145`), como el diccionario de nombres. Esto es lo que se construye al leerlo: una línea por competición, con
/// la federación, la modalidad, la categoría, los minutos y `sí` o `no`, separados por espacios o tabuladores; las
/// líneas vacías y las que empiezan por `#` no cuentan. **La línea de cuatro datos, la de antes de `D-158`, está
/// mal**: si valiera «no», un fichero viejo apagaría el cálculo de senior sin que nadie lo viera. **Una línea mala no se usa** y se apunta con su motivo; las demás, sí. De una
/// competición dos veces, vale la primera.
///
/// Cero I/O: quien lee el fichero es el adaptador (`ConfigFiles`), y le pasa aquí su texto.
public struct MatchDurations: Sendable, Equatable {

    /// Una línea del fichero que no se ha usado, y por qué.
    public struct Problem: Sendable, Equatable {
        public enum Reason: Sendable, Equatable {
            /// No son cinco datos: federación, modalidad, categoría, minutos y minutos del acta (`D-158`).
            case notFiveFields
            /// La federación no es una de las nuestras (`rffm`, `fcf`).
            case unknownFederation
            /// La modalidad no es una de las nuestras (`futbol_11`, `futbol_7`…).
            case unknownModality
            /// La categoría no es una de las nuestras (`alevin`, `juvenil`, `senior`…).
            case unknownCategory
            /// Los minutos no son un número de 1 a 120, lo que admite una convocatoria (`D-42`).
            case invalidMinutes
            /// La quinta columna no es `sí` ni `no` (`D-158`).
            case invalidMinutesFromReport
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

    private struct Line: Sendable, Equatable {
        let minutes: Int
        let minutesFromReport: Bool
    }

    /// Las líneas que no se han usado.
    public let problems: [Problem]
    private let lineByKey: [Key: Line]

    /// Sin líneas: cuando no hay fichero, no se calcula ningún minuto.
    public static let empty = MatchDurations(text: "")

    /// Las duraciones a partir del texto del fichero. La federación y la quinta columna se leen sin mirar mayúsculas
    /// («RFFM» o «rffm»), y el `sí`, también sin tilde.
    public init(text: String) {
        var problems: [Problem] = []
        var lineByKey: [Key: Line] = [:]
        var lineOf: [Key: Int] = [:]
        // Por saltos de línea, también los de Windows.
        let lines = text.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline)
        for (index, raw) in lines.enumerated() {
            let line = index + 1
            let fields = raw.split(whereSeparator: { $0 == " " || $0 == "\t" }).map(String.init)
            guard let first = fields.first, !first.hasPrefix("#") else { continue }
            let text = fields.joined(separator: " ")
            func skip(_ reason: Problem.Reason) { problems.append(Problem(line: line, text: text, reason: reason)) }

            guard fields.count == 5 else { skip(.notFiveFields); continue }
            guard let federation = FederationCode(rawValue: fields[0].lowercased()) else {
                skip(.unknownFederation); continue
            }
            guard let modality = Modality(rawValue: fields[1]) else { skip(.unknownModality); continue }
            guard let category = TeamCategory(rawValue: fields[2]) else { skip(.unknownCategory); continue }
            guard let minutes = Int(fields[3]), (1...120).contains(minutes) else { skip(.invalidMinutes); continue }
            let fromReport: Bool
            switch fields[4].lowercased() {
            case "sí", "si": fromReport = true
            case "no": fromReport = false
            default: skip(.invalidMinutesFromReport); continue
            }
            let key = Key(federation: federation, modality: modality, category: category)
            if let earlier = lineOf[key] { skip(.repeated(line: earlier)); continue }
            lineOf[key] = line
            lineByKey[key] = Line(minutes: minutes, minutesFromReport: fromReport)
        }
        self.problems = problems
        self.lineByKey = lineByKey
    }

    /// Los minutos del partido de esa competición, o `nil` si no tiene línea.
    public func minutes(federation: FederationCode, modality: Modality, category: TeamCategory) -> Int? {
        lineByKey[Key(federation: federation, modality: modality, category: category)]?.minutes
    }

    /// Si la carga del acta calcula los minutos de cada jugador en esa competición (`D-158`): su línea dice `sí`. Sin
    /// línea, no.
    public func minutesFromReport(federation: FederationCode, modality: Modality, category: TeamCategory) -> Bool {
        lineByKey[Key(federation: federation, modality: modality, category: category)]?.minutesFromReport ?? false
    }
}
