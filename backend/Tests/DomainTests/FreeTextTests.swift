import Testing
@testable import Domain

/// Nivel 1: las tres reglas de texto libre (`D-171`, auditoría 003 · H-123, H-133, H-134).
///
/// Lo que había antes era `trimmed.isEmpty`, que solo sabía de espacio, tabulador y `\n`: un espacio duro, uno de
/// ancho cero o un cambio de dirección contaban como texto, un `\0` llegaba a Postgres (500) y nada tenía tope.
@Suite("FreeText · D-171 · etiquetas, identificadores y letras")
struct FreeTextTests {

    // ── Etiquetas ───────────────────────────────────────────────────────────

    @Test("una etiqueta normal se queda como está")
    func aPlainLabelIsKept() throws {
        #expect(try FreeText.label("PRIMERA DIVISIÓN", field: "divisionLabel", maxLength: 120) == "PRIMERA DIVISIÓN")
    }

    @Test("los espacios de cualquier clase se juntan en uno, y los de los bordes se van")
    func whitespaceIsNormalized() throws {
        #expect(try FreeText.label("  Club\u{00A0}\u{00A0}Deportivo\r\nEjemplo\t", field: "name", maxLength: 120)
            == "Club Deportivo Ejemplo")
    }

    @Test("la É descompuesta se guarda compuesta")
    func labelsAreComposed() throws {
        #expect(try FreeText.label("E\u{0301}", field: "name", maxLength: 120).unicodeScalars.count == 1)
    }

    @Test("lo que solo parece texto es un vacío", arguments: ["", "   ", "\u{00A0}", "\r\n\t"])
    func blankIsEmpty(raw: String) {
        #expect(throws: DomainError.invalidValue(field: "name", reason: FreeText.emptyReason)) {
            try FreeText.label(raw, field: "name", maxLength: 120)
        }
    }

    @Test("un carácter de control o de formato no entra",
          arguments: ["a\u{0000}b", "\u{200B}", "abc\u{200B}", "\u{202E}abc", "a\u{0007}b", "\u{FEFF}abc"])
    func controlAndFormatAreRejected(raw: String) {
        #expect(throws: DomainError.invalidValue(field: "name", reason: FreeText.invisibleReason)) {
            try FreeText.label(raw, field: "name", maxLength: 120)
        }
    }

    @Test("el tope se cuenta en caracteres que se ven, después de limpiar")
    func labelsHaveTheirLimit() throws {
        #expect(try FreeText.label(String(repeating: "x", count: 40), field: "shortName", maxLength: 40).count == 40)
        #expect(throws: DomainError.invalidValue(field: "shortName", reason: FreeText.tooLongReason(40))) {
            try FreeText.label(String(repeating: "x", count: 41), field: "shortName", maxLength: 40)
        }
        #expect(try FreeText.label(String(repeating: "x", count: 40) + "   ", field: "shortName", maxLength: 40)
            .count == 40)
    }

    // ── Identificadores de federación ───────────────────────────────────────

    @Test("un identificador de federación es de letras, números y guion", arguments: ["24037548", "21", "ABC-12"])
    func identifiersAreAccepted(raw: String) throws {
        #expect(try FreeText.identifier(raw, field: "federationGroupId") == raw)
    }

    @Test("cualquier otra cosa en un identificador no entra: no puede cambiar la URL de la federación (H-130)",
          arguments: ["1&temporada=999", "7#jornada-3", "1/../x", "1 2", "1%26", "Ñ1", "", " 21 "])
    func otherIdentifiersAreRejected(raw: String) {
        #expect(throws: DomainError.self) { try FreeText.identifier(raw, field: "federationGroupId") }
    }

    @Test("un identificador tiene tope de 40")
    func identifiersHaveTheirLimit() throws {
        #expect(try FreeText.identifier(String(repeating: "9", count: 40), field: "federationGroupId").count == 40)
        #expect(throws: DomainError.self) {
            try FreeText.identifier(String(repeating: "9", count: 41), field: "federationGroupId")
        }
    }

    // ── La letra del equipo ─────────────────────────────────────────────────

    @Test("una letra es de letras y números, hasta 10", arguments: ["A", "B", "C2", "JUVENIL"])
    func lettersAreAccepted(raw: String) throws {
        #expect(try FreeText.letter(raw, field: "letter") == raw)
    }

    /// H-134: un equipo con letra = espacio duro se pintaba igual que uno sin letra, y no se podía corregir.
    @Test("una letra en blanco, invisible o con otra cosa no entra",
          arguments: ["", "\u{00A0}", "\u{200B}", "A B", "A-", "\u{202E}A", "ABCDEFGHIJK"])
    func otherLettersAreRejected(raw: String) {
        #expect(throws: DomainError.self) { try FreeText.letter(raw, field: "letter") }
    }
}
