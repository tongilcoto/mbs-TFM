import Testing

@testable import Domain

/// Nivel 1 (§8.1): **las duraciones del partido** a partir del texto de su fichero (`D-145`, `D-158`): una línea por
/// federación, modalidad y categoría, con los minutos y si el acta los calcula (`sí` o `no`). Sin línea, no hay
/// duración ni se calculan minutos.
@Suite("MatchDurations · D-145 · D-158 · la duración del partido y si el acta calcula los minutos")
struct MatchDurationsTests {

    @Test("lee federación, modalidad, categoría, minutos y minutos del acta, separados por espacios o tabuladores")
    func readsLines() {
        let durations = MatchDurations(text: "RFFM futbol_11 senior 90 sí\nrffm\tfutbol_11\tcadete\t80\tno\n")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .cadete) == 80)
        #expect(durations.problems.isEmpty)
    }

    @Test("el acta calcula los minutos solo con «sí»: con «no», la duración está y el cálculo no (D-158)")
    func minutesFromReport() {
        let durations = MatchDurations(text: "RFFM futbol_11 senior 90 sí\nRFFM futbol_11 juvenil 90 SI\nRFFM futbol_11 cadete 80 no")
        #expect(durations.minutesFromReport(federation: .rffm, modality: .futbol11, category: .senior))
        #expect(durations.minutesFromReport(federation: .rffm, modality: .futbol11, category: .juvenil),
                "sin tilde y en mayúsculas, también")
        #expect(!durations.minutesFromReport(federation: .rffm, modality: .futbol11, category: .cadete))
        #expect(durations.problems.isEmpty)
    }

    @Test("sin línea para la competición, no hay duración ni cálculo")
    func withoutLineThereIsNoDuration() {
        let durations = MatchDurations(text: "RFFM futbol_11 senior 90 sí")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .cadete) == nil)
        #expect(durations.minutes(federation: .rffm, modality: .futbol7, category: .senior) == nil)
        #expect(durations.minutes(federation: .fcf, modality: .futbol11, category: .senior) == nil)
        #expect(!durations.minutesFromReport(federation: .rffm, modality: .futbol7, category: .senior))
        #expect(!durations.minutesFromReport(federation: .fcf, modality: .futbol11, category: .senior))
        #expect(MatchDurations.empty.minutes(federation: .rffm, modality: .futbol11, category: .senior) == nil)
        #expect(!MatchDurations.empty.minutesFromReport(federation: .rffm, modality: .futbol11, category: .senior))
    }

    @Test("las líneas vacías y las que empiezan por # no cuentan")
    func commentsAndBlankLines() {
        let durations = MatchDurations(
            text: "# federación modalidad categoría minutos minutos-del-acta\n\n  \nRFFM futbol_11 senior 90 sí")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == 90)
        #expect(durations.problems.isEmpty)
    }

    @Test("una línea mala no se usa y se apunta con su motivo; las demás, sí")
    func badLines() {
        let durations = MatchDurations(text: """
            RFFM futbol_11 senior 90
            XYZ futbol_11 senior 90 sí
            RFFM futbol_8 senior 90 sí
            RFFM futbol_11 veterano 90 sí
            RFFM futbol_11 cadete noventa no
            RFFM futbol_11 infantil 0 no
            RFFM futbol_11 alevin 121 no
            RFFM futbol_11 juvenil 90 sí
            RFFM futbol_11 juvenil 80 no
            RFFM futbol_7 alevin 60 quizá
            RFFM futbol_7 benjamin 50 no sí
            """)
        #expect(durations.problems.map(\.line) == [1, 2, 3, 4, 5, 6, 7, 9, 10, 11])
        #expect(durations.problems.map(\.reason) == [
            .notFiveFields, .unknownFederation, .unknownModality, .unknownCategory,
            .invalidMinutes, .invalidMinutes, .invalidMinutes, .repeated(line: 8), .invalidMinutesFromReport,
            .notFiveFields,
        ])
        #expect(durations.problems.first?.text == "RFFM futbol_11 senior 90")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .juvenil) == 90, "vale la primera")
        #expect(durations.minutesFromReport(federation: .rffm, modality: .futbol11, category: .juvenil),
                "vale la primera, también su «sí»")
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .infantil) == nil)
        #expect(durations.minutes(federation: .rffm, modality: .futbol7, category: .alevin) == nil)
        #expect(durations.minutes(federation: .rffm, modality: .futbol11, category: .senior) == nil,
                "la línea de cuatro datos, la de antes, no se usa: ni duración ni cálculo")
        #expect(!durations.minutesFromReport(federation: .rffm, modality: .futbol11, category: .senior))
    }
}
