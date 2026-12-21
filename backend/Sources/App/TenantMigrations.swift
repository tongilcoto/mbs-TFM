public import Application
public import Fluent
import Persistence

/// El juego de migraciones que recibe **cada *schema* de club**.
///
/// **El orden es el de dependencia de FK** (§4.6), y es el orden de registro,
/// no el nombre del fichero:
///
/// `Club → Season → OpponentClub → Team → TeamRegistration → Competition →
///  Round → Match → StandingRow → Player → Absence → Appearance → Card → Goal →
///  LeagueScorer → CompetitionSanctionBracket → StaffMember → StaffPosition →
///  PositionPermission → StaffAssignment`
///
/// Cada fase añade las suyas **al final de la lista que le corresponda por FK**,
/// nunca al final a secas.
///
/// # Y antes de tocar una que ya existe: no se toca (`D-90`)
///
/// `_fluent_migrations` guarda **el nombre** de cada migración aplicada, no su
/// contenido, así que un *schema* que ya aplicó `CreateClub` **no recibe jamás**
/// una edición posterior de su `prepare` — sin error, sin aviso y sin nada que
/// lo diga. Lo que haya que corregir va en una **migración nueva**.
///
/// No es teórico: `CreateClub.prepare` se editó un día después de nacer
/// (`8550bcb`, para derivar su `CHECK` de `FederationCode` como manda `D-02`), y
/// que hoy no se note es cuestión de dos casualidades —los valores eran los
/// mismos y el único club vivo nació después—. Lo midió el bloque `A-5` del plan
/// de auditoría (H-31), que además comprobó que **los dos caminos de §4.7
/// convergen byte a byte**: un alta limpia y un club migrado en tres lotes de
/// tres días dan el mismo esquema. Editar una migración aplicada es la **única**
/// vía real por la que eso dejaría de ser cierto.
///
/// La posición en esta lista, en cambio, **no** afecta al esquema resultante —
/// también medido—: lo que ordena es la dependencia de FK para que un alta
/// limpia pueda aplicarlas de una pasada.
///
/// F0 trajo `Club`; F1, `Season` y `Competition` — la **entrada** de la ingesta
/// (`D-16`); F5, su **salida**: `OpponentClub`, `Team`, `Round` y `Match`. F7
/// añade `StandingRow`, **intercalada detrás de `Match`**, que es el sitio que el
/// orden canónico de arriba le reserva: sus tres FK —`Competition`, `Round` y
/// `Team`— están ya aplicadas ahí. Sobre una base ya migrada eso no rompe nada,
/// por lo mismo que se explica abajo de `Team` y `OpponentClub`.
///
/// **Las dos primeras se intercalan *antes* de `CreateCompetition`**, que es su
/// sitio en el orden canónico, y sobre una base ya migrada eso no rompe nada:
/// Fluent aplica solo las que faltan, y ni `Team` ni `OpponentClub` tienen FK
/// hacia `Competition` ni al revés. `TeamRegistration` llegó en F10 y **no** va
/// en ese hueco: la enmienda de `D-68` la hizo depender de `Competition`, así
/// que su sitio es detrás (ver su comentario en la lista).
public enum TenantMigrations {
    /// `names`: el diccionario que usa la migración 24ª (`D-123`), el mismo fichero que la
    /// sincronización (decisión 3 de R6.19).
    public static func all(names: any NameDictionarySource = NamesDictionaryConfig.fromEnvironment()) -> [any Migration] {
        [
            CreateClub(),
            CreateSeason(),
            CreateOpponentClub(),
            CreateTeam(),
            CreateCompetition(),
            CreateRound(),
            CreateMatch(),
            CreateStandingRow(),
            // F8: `LeagueScorer`. El orden canónico de arriba la pone detrás de
            // `Goal`, pero `Player`…`Goal` no existen todavía, así que su sitio
            // efectivo es éste. No es una excepción a `D-90`: su única FK es
            // `Competition`, aplicada desde F1.
            CreateLeagueScorer(),
            CreateIngestionRun(),
            // F7: tres columnas al registro de pasadas. **Va al final y no junto
            // a `CreateIngestionRun`** porque no crea una tabla nueva: altera una
            // que ya existe, así que su sitio en el orden de FK es "después de lo
            // que altera" y nada más (`D-90`).
            AddStandingsToIngestionRun(),
            // Y ésta **aparte de la anterior aunque sean de la misma fase**:
            // `AddStandingsToIngestionRun` ya se había aplicado cuando se vio que
            // faltaba `round_id`, y `D-90` no admite editar una aplicada. La
            // lección cayendo dentro de la propia fase que la heredaba.
            AddIngestionRunRound(),
            // F8: los tres contadores de goleadores **y el `CHECK` de `kind`
            // rehecho**, que es el hallazgo de la fase. Se creía que el caso nuevo
            // del enumerado lo heredaba solo (`D-02`); se midió y no: la
            // derivación ocurre cuando la migración corre, y su texto se queda
            // congelado en el *schema*. `D-90` un piso más abajo.
            AddScorersToIngestionRun(),
            // F10-bis: la migración de `D-96` — `finished_at` anulable, el
            // `CHECK` de `outcome` **rehecho** (la lección de F8 cobrándose en la
            // fase siguiente) y el índice por `started_at`. **Otra vez aparte**,
            // por `D-90`: las tres de arriba ya estaban aplicadas cuando llegó
            // ésta. Y otra vez al final de lo que altera, que es su único
            // requisito de orden: no crea tabla, así que no tiene FK que respetar.
            AllowAcceptedIngestionRun(),
            // F10 · `C-D.2`/`C-D.3`: `TeamRegistration` ([D-68]). **Detrás de
            // `CreateCompetition`, no entre `Team` y `Competition`** como
            // pintaba el orden canónico de arriba: aquel sitio era el de la
            // fila `(equipo, temporada)`, y la enmienda de [D-68] le añadió
            // `competition_id` **a la clave**, con FK compuesta a la temporada
            // de la competición. Cambió de quién depende, luego cambia su
            // sitio — que es [D-90] aplicado, no una excepción.
            CreateTeamRegistration(),
            // F10 · `C-D.6`: se retira `idx_ingestion_runs_competition`, que
            // desde que `list` ordena por `started_at` no tiene un solo lector.
            // **Aparte de la de arriba aunque sean de la misma fase**: no son la
            // misma razón, y una migración que hace dos cosas no se revierte a
            // medias. Al final de lo que altera, que es su único requisito de
            // orden ([D-90]).
            DropFinishedAtIngestionRunIndex(),
            // `D-101`: el código del equipo propio pasa de `teams` a
            // `team_registrations`, con sus `CHECK`, su `UNIQUE` y los datos. Al
            // final de lo que altera, que es su único requisito de orden ([D-90]).
            MoveOwnTeamCodeToRegistration(),
            // `D-104`: el rival pasa a ser de una temporada — la columna, los
            // datos, el `CHECK` y las dos claves únicas rehechas. Al final de lo
            // que altera, que es su único requisito de orden ([D-90]).
            AddSeasonToOpponentTeams(),
            // `D-106`: la temporada puede nacer sin código de la federación. Al
            // final de lo que altera, que es su único requisito de orden ([D-90]).
            AllowSeasonWithoutFederationCode(),
            // `D-114`: el partido sabe si es un descanso. Al final de lo que
            // altera, que es su único requisito de orden ([D-90]).
            AddRestDayToMatches(),
            // Enmienda a `D-105` (plan R5, `R5.12`): se borra el ficticio del
            // descanso que se creó con su código negativo y se quedó sin partidos.
            // Solo borra filas: al final, que es su único requisito de orden ([D-90]).
            DropOrphanRestPlaceholders(),
            CreatePlayers(),
            // `D-120` (R6.14): lo que escribe la sincronización de la plantilla,
            // en la inscripción y en la fila. Detrás de las dos tablas que altera.
            AddRosterSyncColumns(),
            // `D-123` (R6.17): las tildes y eñes del castellano en los nombres que
            // publicó la federación. Solo cambia datos: al final, que es su único
            // requisito de orden ([D-90]).
            SpellPublishedNamesInCastilian(names: names),
            // R7.5: las tres tablas del acta ([D-128] a [D-137]). El orden canónico
            // de arriba las pone detrás de `Player`, y sus FK —`Player`, `Match`
            // y `Team`— están ya aplicadas: su sitio es el final ([D-90]).
            CreateMatchReportTables(),
            // R7.5: lo que el acta escribe en el partido y en el perfil ([D-126],
            // [D-133], [D-134]). Aparte de la anterior: altera dos tablas que ya
            // existen, y una migración que hace dos cosas no se revierte a medias.
            AddMatchReportColumns(),
            // R7.12: los cuatro contadores de la pasada de actas y el `CHECK` de
            // `kind` rehecho con `match_reports` ([D-138]). Al final: altera una
            // tabla ya aplicada ([D-90]).
            AddMatchReportsToIngestionRun(),
            // R8.5: las ausencias ([D-38] a [D-41], [D-139] a [D-142]). El orden
            // canónico de arriba las pone entre `Player` y `Appearance`, pero su
            // única FK, `Player`, está ya aplicada: su sitio es el final ([D-90]).
            CreateAbsences(),
            // R9.7: los tramos de sanción ([D-10], [D-50], [D-51]). El LLD la
            // describía desde F1, pero ninguna migración la creaba. Su única FK,
            // `Competition`, está ya aplicada: su sitio es el final ([D-90]).
            CreateSanctionBrackets(),
            // R10.5: «en propia puerta», una marca aparte del tipo de jugada
            // ([D-152]), y «nuestro portero» ([D-153]). Altera `goals` y mueve los
            // goles en propia puerta que hay: al final ([D-90]).
            MarkOwnGoalsAndGoalkeeper(),
            // R10.6: la ausencia guarda la tarjeta que provocó la sanción
            // ([D-154]). Altera `absences` con una FK a `cards`, las dos ya
            // aplicadas: al final ([D-90]).
            AddCardToAbsences(),
            // AD.2: el reloj del directo ([D-166]), cuatro columnas en `matches`,
            // ya aplicada: al final ([D-90]).
            AddMatchClockColumns(),
            // AD.4a: los cambios del directo ([D-169]). Sus FK, `Match` y `Team`,
            // están ya aplicadas: al final ([D-90]).
            CreateSubstitutions(),
            // AD.8b: el titular de la convocatoria ([D-170]). Altera `appearances`,
            // ya aplicada: al final ([D-90]).
            AddStarterToAppearances(),
            // Auditoría 003, R-16: el `CHECK` del comentario, de copia del VO a tope de
            // seguridad ([D-172]). Altera tres tablas ya aplicadas: al final ([D-90]).
            WidenEntryCommentChecks(),
            // R14.6: el índice de las pasadas por temporada ([D-174]). Altera `ingestion_runs`, ya aplicada: al
            // final ([D-90]).
            AddIngestionRunStartedIndex(),
        ]
    }
}
