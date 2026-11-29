import Testing

@testable import Domain

/// Nivel 1 (§8.1): **las duraciones del partido** a partir del texto de su fichero (`D-145`, `D-146`): una línea por
/// federación, modalidad y categoría, con los minutos. Sin línea, no hay duración y los minutos no se calculan.
@Suite("MatchDurations · D-145 · D-146 · la duración del partido por competición")
struct MatchDurationsTests {

    @Test("lee federación, modalidad, categoría y minutos, separados por espacios o tabuladores")
    func readsLines() {
        let durations = MatchDurations(text: "RFFM futbol_11 senior 90\nrffm\tfutbol_11\tjuvenil\t90\n")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .juvenil) == 90)
        #expect(durations.problems.isEmpty)
    }

    @Test("sin línea para la competición, no hay duración")
    func withoutLineThereIsNoDuration() {
        let durations = MatchDurations(text: "RFFM futbol_11 senior 90")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .cadete) == nil)
        #expect(durations.minutes(federation: .rffm, modality: .futbol7, category: .senior) == nil)
        #expect(durations.minutes(federation: .fcf, modality: .futbol11, category: .senior) == nil)
        #expect(MatchDurations.empty.minutes(federation: .rffm, modality: .futbol11, category: .senior) == nil)
    }

    @Test("las líneas vacías y las que empiezan por # no cuentan")
    func commentsAndBlankLines() {
        let durations = MatchDurations(text: "# federación modalidad categoría minutos\n\n  \nRFFM futbol_11 senior 90")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        #expect(durations.problems.isEmpty)
    }

    @Test("una línea mala no se usa y se apunta con su motivo; las demás, sí")
    func badLines() {
        let durations = MatchDurations(text: """
            RFFM futbol_11 senior
            XYZ futbol_11 senior 90
            RFFM futbol_8 senior 90
            RFFM futbol_11 veterano 90
            RFFM futbol_11 cadete noventa
            RFFM futbol_11 infantil 0
            RFFM futbol_11 alevin 121
            RFFM futbol_11 juvenil 90
            RFFM futbol_11 juvenil 80
            """)
        #expect(durations.problems.map(\.line) == [1, 2, 3, 4, 5, 6, 7, 9])
        #expect(durations.problems.map(\.reason) == [
            .notFourFields, .unknownFederation, .unknownModality, .unknownCategory,
            .invalidMinutes, .invalidMinutes, .invalidMinutes, .repeated(line: 8),
        ])
        #expect(durations.problems.first?.text == "RFFM futbol_11 senior")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .juvenil) == 90, "vale la primera")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .infantil) == nil)
    }
}
