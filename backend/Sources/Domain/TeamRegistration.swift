public import struct Foundation.Date

/// **La inscripción de un equipo propio en una temporada** (`D-68`), y desde la
/// enmienda de esa misma decisión, también en su competición.
///
/// # Por qué es una tabla y no una derivación
///
/// `GET /v1/teams?seasonId=` contestaba derivando de `Match` (`D-27`): equipos
/// con algún partido en alguna competición de esa temporada. **En junio no hay
/// partidos.** El club forma sus equipos antes de que la federación publique
/// calendario, así que entre junio y septiembre el equipo existe y no pertenece
/// a ninguna temporada — invisible justo en la pantalla que se abre para cargar
/// la plantilla del año nuevo.
///
/// Lo que justifica la tabla **no es que tenga atributos: es que no es
/// derivable.** Es información que el club afirma y que no está en ningún otro
/// sitio del esquema. Por eso no es la resurrección del pivote vacío que `D-27`
/// eliminó: aquél era un índice de `Match` mantenido a mano, y éste contiene lo
/// que `Match` todavía no puede implicar.
///
/// # Y por qué la competición es anulable
///
/// Porque la terna se completa en dos momentos distintos:
///
/// | Momento | Fila |
/// |---|---|
/// | Junio, el club inscribe | `(equipo, temporada, nil)` |
/// | El enganche de `D-67` | esa fila **se completa** con la competición |
/// | La copa, enganchada aparte (`D-12`) | **segunda** fila con su competición |
///
/// La invariante *"a lo sumo una fila con competición nula por equipo y
/// temporada, y desaparece en cuanto hay una con competición"* **no vive aquí**:
/// es de la colección, no de la fila, y la sostiene el `UNIQUE` de tres columnas
/// de `C-D.3`. Igual que la coherencia entre competición y temporada, que es una
/// **FK compuesta** y no una guarda que alguien tenga que recordar (`D-61`).
///
/// # Y el código de la federación vive aquí (`D-101`)
///
/// `federationTeamID` es el código que el equipo lleva **en esa competición**.
/// Iba en `Team`, con la premisa de que era estable entre temporadas: el número
/// lo es, pero designa la **plaza** del club en la división, no su «Juvenil A».
/// En Granollers, el A de una temporada es el B de la siguiente ([Anexo FCF
/// §C.13]). Dentro de una competición no cambia en toda la temporada, así que se
/// apunta una vez, en el enganche.
///
/// `Team` sigue sin `season_id` ni `competition_id` (`D-28`): la temporada se
/// afirma **sobre** el equipo, no **dentro** de él.
public struct TeamRegistration: Identifiable, Equatable, Sendable {
    public let id: TeamRegistrationID
    public let teamID: TeamID
    public let seasonID: SeasonID
    public let competitionID: CompetitionID?
    /// El código del equipo en esta competición (`D-101`). Nulo mientras no se
    /// haya enganchado, y **siempre** nulo en la fila de junio, que no tiene
    /// competición en la que significar algo.
    public let federationTeamID: String?
    /// **La última sincronización de la plantilla** (`D-120`), en la fila cuyo
    /// código se usó. Nula hasta la primera. Columna propia y no `updatedAt`, que
    /// cambia con cualquier guardado de la inscripción.
    public let rosterSyncedAt: Date?
    public let createdAt: Date
    public let updatedAt: Date

    public init(
        id: TeamRegistrationID,
        team: Team,
        seasonID: SeasonID,
        competitionID: CompetitionID? = nil,
        federationTeamID: String? = nil,
        rosterSyncedAt: Date? = nil,
        createdAt: Date,
        updatedAt: Date
    ) throws {
        // **El alcance de `D-68`, literal**: solo equipos propios. Un rival no se
        // inscribe en tu sistema — aparece porque juega, derivado de `Match`
        // (`D-27`). Los dos conjuntos de `?seasonId=` son disjuntos **por
        // construcción**, y un rival inscrito los solaparía: el mismo equipo dos
        // veces en la portada, que es el duplicado que la enmienda evita.
        //
        // **Por eso el `init` pide el `Team` y no su `TeamID`.** Ser propio se
        // *deriva* de `opponentClubID` (`D-03`: no hay columna `is_own`), así que
        // con solo el id esta regla no se podría comprobar aquí y acabaría en el
        // caso de uso, donde nada obliga a acordarse. Mismo movimiento que
        // `Team.candidate(opponentClubName:)`.
        guard team.isOwn else {
            throw DomainError.invalidValue(
                field: "teamId",
                reason: "un equipo rival no se inscribe: aparece porque juega"
            )
        }

        // **Sin competición no hay código** (`D-101`): el número solo significa
        // algo dentro de un grupo. El `CHECK` del esquema dice lo mismo.
        if federationTeamID != nil, competitionID == nil {
            throw DomainError.invalidValue(
                field: "federationTeamId",
                reason: "la inscripción sin competición no lleva código de federación")
        }

        self.id = id
        self.teamID = team.id
        self.seasonID = seasonID
        self.competitionID = competitionID
        // `D-171`: va en la URL de la ficha del equipo (H-130).
        self.federationTeamID = try federationTeamID.map { try FreeText.identifier($0, field: "federationTeamId") }
        self.rosterSyncedAt = rosterSyncedAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }
}

extension TeamRegistration {
    /// **El enganche de `D-67`: una transición, no una fusión** (`D-101`).
    ///
    /// Vivía en `Team`. Es la misma regla, pero ahora **por competición**: otro
    /// código en la misma competición se para con **409**, porque el enganche es
    /// un administrador afirmando *"este es mi equipo"* y callar le devolvería un
    /// `202` con la inscripción atada a otro. Repetir el mismo código es
    /// idempotente, que es lo que hace seguro reintentar el `202`. Y en otra
    /// competición —la copa, o la temporada siguiente— hay otra fila y no se
    /// compara nada.
    ///
    /// No lleva `TeamID`: la fila **ya es** de un equipo propio, lo comprobó su
    /// `init`. Por eso se reconstruye sin volver a pedir el `Team`.
    public func linked(toFederationTeamID incoming: String) throws -> TeamRegistration {
        // **Aquí también** (auditoría 003, R-13): `linked` construye con el `init` privado, que no valida, así que el
        // código del enganche (`ownTeamFederationId`) no pasaba por ninguna regla —ni la de *no vacío* de antes—.
        let incoming = try FreeText.identifier(incoming, field: "federationTeamId")
        guard competitionID != nil else {
            throw DomainError.invalidValue(
                field: "federationTeamId",
                reason: "la inscripción sin competición no lleva código de federación")
        }
        if let federationTeamID {
            guard federationTeamID == incoming else {
                throw DomainError.alreadyLinkedToFederation(
                    existing: federationTeamID, incoming: incoming)
            }
            return self
        }
        return TeamRegistration(
            id: id, teamID: teamID, seasonID: seasonID, competitionID: competitionID,
            federationTeamID: incoming, rosterSyncedAt: rosterSyncedAt,
            createdAt: createdAt, updatedAt: updatedAt)
    }

    /// **La plantilla, sincronizada ahora** (`D-120`, R6.14): la misma fila con la
    /// fecha de la última sincronización.
    public func rosterSynced(at instant: Date) -> TeamRegistration {
        TeamRegistration(
            id: id, teamID: teamID, seasonID: seasonID, competitionID: competitionID,
            federationTeamID: federationTeamID, rosterSyncedAt: instant,
            createdAt: createdAt, updatedAt: updatedAt)
    }

    /// Para `linked`, que ya parte de una fila válida y propia.
    private init(
        id: TeamRegistrationID, teamID: TeamID, seasonID: SeasonID,
        competitionID: CompetitionID?, federationTeamID: String?, rosterSyncedAt: Date?,
        createdAt: Date, updatedAt: Date
    ) {
        self.id = id
        self.teamID = teamID
        self.seasonID = seasonID
        self.competitionID = competitionID
        self.federationTeamID = federationTeamID
        self.rosterSyncedAt = rosterSyncedAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }
}
