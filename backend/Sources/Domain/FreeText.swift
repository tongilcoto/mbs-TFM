import Foundation

/// **Las reglas del texto libre** que escribe el club (`D-171`, auditoría 003 · H-123, H-133, H-134): una vez, aquí.
///
/// # Lo que había
///
/// Seis tipos comprobaban su texto con `trimmed.isEmpty`, que solo sabía de espacio, tabulador y `\n`. Así que un
/// espacio duro, uno de ancho cero o un cambio de dirección contaban como texto —un equipo con letra = espacio duro se
/// pintaba igual que uno sin letra—, un `\0` llegaba hasta Postgres y salía en un 500, y ningún texto tenía tope: un
/// nombre de club de 1 MB viajaba en la etiqueta de cada equipo de cada pantalla.
///
/// # Las tres reglas
///
/// - **`label`**, para lo que se lee: nombres y rótulos. Es la limpieza de `PlayerName` sin la regla de las dos
///   palabras —forma compuesta, cualquier espacio Unicode es un espacio, los de los bordes fuera—, más dos cosas que
///   aquel ya tiene por su alfabeto cerrado: **fuera los caracteres de control y de formato**, y **un tope**, que
///   cuenta caracteres que se ven.
/// - **`identifier`**, para los códigos de la federación: **letras y números ASCII y guion**, hasta 40. Van dentro de
///   las URL de la federación, y con este alfabeto ninguno puede cambiarlas aunque alguien olvide codificarlas (H-130).
/// - **`letter`**, para la letra del equipo: **letras y números**, hasta 10.
///
/// Devuelven el texto **ya limpio**, que es lo que se guarda. Como los `init` del Dominio también reconstruyen lo que
/// se lee de la base (H-108), la limpieza tiene que ser idempotente: limpiar lo limpio no cambia nada.
public enum FreeText {
    /// Nombres del club y rótulos de la competición (`D-171`).
    public static let labelMaxLength = 120
    /// El nombre corto del club (`D-171`).
    public static let shortNameMaxLength = 40
    public static let identifierMaxLength = 40
    public static let letterMaxLength = 10

    public static let emptyReason = "no puede estar vacío"
    public static let invisibleReason = "lleva un carácter de control o invisible"
    public static func tooLongReason(_ max: Int) -> String { "como mucho \(max) caracteres" }
    public static let identifierReason = "solo letras sin tilde, números y guion, hasta \(identifierMaxLength)"
    public static let letterReason = "solo letras y números, hasta \(letterMaxLength)"

    public static func label(_ raw: String, field: String, maxLength: Int) throws -> String {
        let words = raw.precomposedStringWithCanonicalMapping
            .split(whereSeparator: \.isWhitespace)
        let cleaned = words.joined(separator: " ")
        guard !cleaned.isEmpty else {
            throw DomainError.invalidValue(field: field, reason: emptyReason)
        }
        guard !cleaned.unicodeScalars.contains(where: isInvisible) else {
            throw DomainError.invalidValue(field: field, reason: invisibleReason)
        }
        guard cleaned.count <= maxLength else {
            throw DomainError.invalidValue(field: field, reason: tooLongReason(maxLength))
        }
        return cleaned
    }

    public static func identifier(_ raw: String, field: String) throws -> String {
        guard !raw.isEmpty, raw.count <= identifierMaxLength,
              raw.unicodeScalars.allSatisfy({ $0.isASCII && (isAlphanumeric($0) || $0 == "-") })
        else {
            throw DomainError.invalidValue(field: field, reason: raw.isEmpty ? emptyReason : identifierReason)
        }
        return raw
    }

    public static func letter(_ raw: String, field: String) throws -> String {
        guard !raw.isEmpty, raw.count <= letterMaxLength, raw.allSatisfy({ $0.isLetter || $0.isNumber }) else {
            throw DomainError.invalidValue(field: field, reason: raw.isEmpty ? emptyReason : letterReason)
        }
        return raw
    }

    /// Control (`Cc`: `\0`, timbre…) y formato (`Cf`: ancho cero, cambio de dirección, BOM). Los espacios que son
    /// control (`\t`, `\r`, `\n`) ya se han ido al partir por espacios.
    private static func isInvisible(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .control, .format: true
        default: false
        }
    }

    private static func isAlphanumeric(_ scalar: Unicode.Scalar) -> Bool {
        ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar) || ("0"..."9").contains(scalar)
    }
}
