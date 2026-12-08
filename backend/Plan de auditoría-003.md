# Plan de auditoría-003 · La arquitectura, con el BFF ya de verdad

> **Perspectiva 1 cerrada el 2026-12-07** con A-23: ocho bloques, 22 hallazgos (H-101 … H-122), **cero S1** y
> cuatro S2. Ver la nota de cierre de A-23 en §6: el veredicto y la puerta de la perspectiva 2.
>
> Abierto el **2026-12-07**, con el backoffice entregado hasta la **R10** (estadísticas) y el directo en el
> móvil (#73): **64 de las 99 operaciones** del *spec* generadas e implementadas.
>
> **Es la continuación de las auditorías [001](./Plan%20de%20auditor%C3%ADa-001.md) y
> [002](./Plan%20de%20auditor%C3%ADa-002.md)**, y hereda su convención: `§x` remite al
> [LLD-001](../docs/API_y_BBDD%20LLD-001.md), `D-nn` a la
> [bitácora de decisiones](../docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md). **La numeración no se
> reinicia**: los bloques van de **A-16** en adelante y los hallazgos de **H-101** en adelante.
>
> **Plan y libro a la vez**, como sus predecesores: cada bloque de §5 escribe su resultado en §6, aunque sea
> *"nada"*. Un bloque sin renglón en §6 **no está hecho**.

---

## 0. Qué es esto, y qué no

La auditoría 003 tiene **tres perspectivas**, y este fichero solo planifica la primera:

| # | Perspectiva | Estado |
|---|---|---|
| **1** | **Arquitectura limpia**, con dos particularidades: el **agnosticismo de federación** de cada operación y la **división BFF / ingesta** | **Este plan** |
| 2 | Seguridad de los **datos que entran** por los endpoints ya definidos (validación, límites, inyección, tamaño) | **Cerrada el 2026-12-08 en su propio fichero: [Plan de auditoría-003-P2](./Plan%20de%20auditor%C3%ADa-003-P2.md)** — 17 hallazgos (H-123…H-139), dos S1; ronda de arreglos propuesta en su §8 |
| 3 | Seguridad de **accesos** (autenticación, autorización, `ActorResolver`) | **No se puede auditar**: la auth no está hecha (`/me`, `staff-*` y `permissions` siguen fuera del `filter`) |

**Sigue sin ser una caza de bugs.** Lo que se audita es si el código **cumple la arquitectura que dice
tener**, y el criterio de orden es el de siempre: **coste de descubrirlo tarde**.

**Qué viene detrás, y por qué eso fija qué es "tarde":**

1. **La perspectiva 2**, que va a recorrer las 64 operaciones preguntando *"¿dónde se valida esto?"*. Si la
   respuesta hoy es *"depende del handler"*, primero hay que decidir **dónde debe** validarse (capa) y luego
   auditar **si se valida**. Esa decisión es de esta perspectiva.
2. **La auth**, que entrará por la costura de `ActorResolver` y por la cadena de middleware de `Configure`.
   Que esa costura siga siendo la única es una pregunta de arquitectura, no de seguridad.
3. **Una segunda federación.** La FCF está fuera de alcance (`D-95`), pero el proyecto vende conectores. Lo
   que hoy esté acoplado a la RFFM fuera del adaptador **se va a copiar** en cada rebanada nueva.

### El tamaño de lo que se audita

| | 002 (2026-09-25) | Hoy (2026-12-07, medido por A-16) |
|---|---|---|
| Líneas en `Sources/` (sin generados) | ~15.870 | **~31.700** (535 `TestSupport`) |
| Líneas en `Tests/` | ~18.150 | **~41.200** |
| Tests (`REQUIRE_DB=1`, leídos del XML) | ~541 | **1.554** — 1.551 corren, 0 fallos, 3 canarios omitidos. *Corregido en R-2: A-16 sumó el atributo `tests` de las suites, que **no cuenta los omitidos**, en vez de contar `<testcase>` (el método de H-07)* |
| Migraciones | 17 | **35** (34 por tenant + `CreateTenants`) |
| Operaciones implementadas | 6 de 83 | **64 de 99** |
| Decisiones en la bitácora | hasta `D-97` | hasta **`D-170`** |
| Ficheros en `Application` | — | **68** (~10.260 líneas) |
| Ficheros en `HTTPAdapter` | — | **28** (~4.500 líneas) |
| Cambio desde el cierre de 002 (`06076c2..HEAD -- Sources Tests`) | — | **292 ficheros, +41.849 / −943** |

**El BFF casi no existía en la auditoría 002**: A-14 auditó la frontera HTTP con 6 operaciones para que fuese
copiable. Se ha copiado **58 veces**. Esta es la primera vez que se mira la copia.

---

## 1. La premisa está escrita para poder ser falsa

> Si **A-17** (la regla de dependencia) y **A-20** (la frontera del BFF) juntos producen **más de dos S1**, esta
> perspectiva deja de ser auditoría y pasa a ser una **fase de reparación** con su entrada en el plan de
> desarrollo, **antes** de abrir la perspectiva 2.

Son esos dos porque son los que la perspectiva 2 y la auth van a pisar directamente.

---

## 2. Cómo se mide un hallazgo

**La escala de 001 §2 y 002 §2, sin cambios** (S1 cimiento · S2 coste creciente · S3 local · S4 nota). Dos
precisiones para esta perspectiva:

- **Una violación de capa que compila no es S4 por compilar.** Se clasifica por lo que cuesta moverla
  *después de* que la perspectiva 2 o la auth se apoyen en ella.
- **Un acoplamiento a la RFFM fuera del adaptador** se clasifica preguntando *"¿cuántos ficheros toca dar de
  alta una tercera federación por culpa de esto?"*. Uno que se replica por rebanada es S2 como mínimo.

---

## 3. Las reglas del juego

Las **diez** de 001 §3 y 002 §3 siguen en vigor (reproducción o *sospecha*; auditar, cerrar, *entonces*
arreglar; `REQUIRE_DB=1 swift test` con `--xunit-output`; si código y diseño discrepan, se dice cuál está
mal; romper y mirar en vez de `grep`…). Una más, propia de esta perspectiva:

11. **"Arquitectura limpia" se mide contra lo que el proyecto declara, no contra un libro.** La vara es
    `Package.swift`, LLD §2.2 y §4.3 y las decisiones `D-nn`. Si el proyecto decidió algo distinto de la
    ortodoxia y lo dejó escrito, **no es hallazgo**; si la ortodoxia tenía razón y la decisión ha salido cara,
    **es hallazgo contra la decisión**, y se dice.

---

## 4. Las tres partes, y el orden

El backend es **un binario, un núcleo y dos conductores**:

```
             ┌── HTTPAdapter (BFF: 64 operaciones) ──┐
  Run ─► App ┤                                       ├─► Application ─► Domain
             └── IngestCommand / triggerIngestion ───┘        ▲
                 (ingesta)                                    │ puertos
                       Persistence · Federation · Storage · Imaging · Tenancy
```

Por eso el plan se parte en **tres tramos**, no en dos: lo **común** (el núcleo y el grafo, que ambos
comparten), la **ingesta** y el **BFF**.

| Orden | Bloque | Tramo | Sesión | Por qué ahí |
|---|---|---|---|---|
| 1 | **A-16** · El mapa medido | Común | ½ | Sin la tabla de operaciones, A-19 y A-21 no tienen sobre qué escribir |
| 2 | **A-17** · La regla de dependencia, más allá del compilador | Común | 1 | Premisa. Es lo que todo lo demás da por bueno |
| 3 | **A-20** · La frontera del BFF, 58 copias después | BFF | 1 | Premisa. Es lo que la perspectiva 2 va a recorrer |
| 4 | **A-18** · La ingesta como caso de uso | Ingesta | 1 | |
| 5 | **A-19** · Agnosticismo de la ingesta, puerto a puerto | Ingesta | 1 | El más caro de descubrir tarde **para el TFM**, pero no bloquea la perspectiva 2 |
| 6 | **A-21** · Los casos de uso del BFF, y su agnosticismo | BFF | 1 | |
| 7 | **A-22** · Persistencia: ¿adaptador o segundo dominio? | Común | ½–1 | Va al final porque A-18 y A-21 le pasarán sospechas |
| 8 | **A-23** · Cierre: la matriz de agnosticismo y el alta en papel de una tercera federación | Común | ½ | Consolida A-19 y A-21 |

**~7 sesiones.** Un bloque, una sesión, el contexto se tira al terminar (002 §4-bis).

---

## 4-bis. Cómo se arranca una sesión

**Base común:** este fichero §0–§4 y §6; de 002, solo la tabla de §6 (columnas *#*, *Severidad*, *Estado*);
de `AGENTS.md`, la sección **«El backend: cómo está montado y cómo se trabaja»** hasta el bloque de comandos
y la lista de avisos; y la cabecera de `Package.swift`. Lo demás, el «Leer antes» del bloque.

```
Ejecuta el bloque A-n del plan de auditoría en `backend/Plan de auditoría-003.md`.

Lee primero la base común de §4-bis y el «Leer antes» de tu bloque.

Cuatro límites:
  1. Audita SOLO tu bloque. Lo que sea de otro, a §6 con su bloque, y sigues.
  2. NO arregles nada (regla 2).
  3. Todo hallazgo con reproducción; si no, *sospecha* (regla 1). Un «no lo
     prueba nada» se confirma mutando (regla 7).
  4. Rellena la matriz de §6-bis en las filas que tu bloque cubra.
```

---

## 5. Los bloques

### A-16 · El mapa medido · ½ sesión · **común**

**La pregunta:** ¿qué hay, exactamente, y quién lo conduce?

**Leer antes:** `openapi-generator-config.yaml` (el `filter`), `Configure.swift`, `IngestCommand.swift`.

1. **Medir** la tabla de §0 (líneas, tests con `REQUIRE_DB=1` leídos del XML, operaciones, migraciones).
2. **La receta de `Package.swift`**: comparar los `import` de cada target con sus `target_dependencies` de
   `swift package describe --type json`. Resultado esperado: cero diferencias. Cualquier diferencia, a §6.
3. **El inventario de operaciones**: una fila por cada una de las 64 del `filter` en §6-bis, con *handler*,
   **caso de uso que invoca** y **puertos que toca**. Las que no invocan caso de uso —que el *handler* hable
   con un repositorio, o lo componga él— se marcan ya.
4. **El inventario de conductores de la ingesta**: `ingest`, `triggerIngestion`, el encolado de
   `linkTeamToFederation`, `roster-sync`, `seed-competition`, `seed-team`, `provision-tenant`. Para cada uno:
   qué caso de uso llama y desde qué target.
5. **El mapa de caducidad de 002**: qué hallazgos cerrados de 002 descansan en ficheros que han cambiado
   desde su cierre (`git diff --stat 06076c2..HEAD`). Solo listarlos; los reabre el bloque que los toque.

**Entrega:** §6-bis con las columnas *Operación · Tramo · Handler · Caso de uso · Puertos* rellenas.

---

### A-17 · La regla de dependencia, más allá del compilador · 1 sesión · **común · premisa**

**La pregunta:** el grafo de `Package.swift` impide que `Domain` importe Vapor. ¿Qué **no** impide?

**Leer antes:** LLD §2.2 y §4.3; cabecera de `Package.swift`.

**Lo que el compilador ya garantiza** (y por tanto no se audita): `Domain` solo importa `Foundation`;
`Application` solo `Domain` y `Foundation`; ningún adaptador primario importa uno secundario.

**Lo que hay que mirar:**

1. **Pureza del Dominio.** `Date()`, `UUID()`, `TimeZone(identifier:)`, `Locale`, `!` sobre lo que viene de
   fuera. En particular **`MadridDay` y los tres `Europe/Madrid` de `MatchReport.swift`, más el de
   `Application/Players.swift`**: ¿es la hora oficial del producto (decisión) o la de una federación
   (acoplamiento)? Se resuelve en A-19, aquí solo se inventaría.
2. **Los puertos, ¿con forma de quién?** Un puerto de `Application` debe estar cortado a la medida del caso
   de uso, no del ORM. Candidatos a revisar: `TeamRepository.lock`, `MatchRepository.reportCopies` /
   `saveReportCopy` / `clock`, `IngestionRunRepository.record → IngestionRunWrite`. ¿Hablan de negocio o de
   SQL?
3. **`Tenancy`, el target que no está en el anillo.** Lo importan `HTTPAdapter` (`ClubHandler`,
   `ProblemMiddleware`) y `Persistence` (`FluentTenantUnitOfWork`): **dos adaptadores dependiendo de una
   tercera pieza de infraestructura que trae Vapor**. ¿Es aceptable (infra compartida) o debería
   `Persistence` no saber nada de Vapor? Medir qué símbolos usa cada uno.
4. **`Storage`, cohesión.** Además del almacén de fotos tiene `MatchDurationsFile` y `NameDictionaryFile`.
   ¿Es *"todo lo que lee disco"* (criterio técnico) o *"el almacén de fotos"* (lo que dice `Package.swift`)?
5. **`TestSupport → App`.** El andamiaje de test depende de la raíz de composición. ¿Obliga a algún test de
   nivel bajo a arrastrar todo el grafo?
6. **Lo que se cuela por `public`.** Tipos de `Application` o `Domain` marcados `public` solo para que un
   adaptador los construya, cuando deberían salir de un caso de uso.

**Entrega:** una tabla *regla · cómo se hace cumplir hoy (compilador / test / disciplina) · violaciones*.

---

### A-18 · La ingesta como caso de uso · 1 sesión · **ingesta**

**La pregunta:** ¿la ingesta es un caso de uso con dos conductores, o dos programas que comparten trozos?

**Leer antes:** LLD §2.3-b, §3.7; `D-18`, `D-21`, `D-55`, `D-83`, `D-85`, `D-87`, `D-94`; `UpsertPolicy.swift`.

1. **Dos conductores, una lógica.** `IngestCommand` (360 líneas) e `IngestionHandler` (387) construyen
   `IngestClubCalendars` cada uno. ¿Qué hacen además de construirlo y llamarlo? Todo lo que esté en los dos,
   o en uno y no en el otro, es candidato a vivir en `Application`.
2. **Dónde vive la orquestación.** Calendario → clasificación → goleadores → actas → plantillas: ¿la
   secuencia y sus guardas (`D-84`, `D-94`, `requireGoalsDoNotDecrease`) están en `Application`, o alguna
   en `App` / `Persistence`?
3. **`UpsertPolicy` en el Dominio.** Las cuatro clases de campo son regla de negocio (`D-18`). ¿Se aplican en
   `Application` sobre entidades, o las reimplementa el SQL de `FluentIngestionRepositories`? Si están en
   los dos sitios, ¿cuál manda?
4. **La frontera BFF ↔ ingesta en los datos.** `D-21`: el BFF solo **corrige** lo que la ingesta trae.
   Elegir tres entidades (partido, equipo, goleador) y seguir un campo de cada clase por los dos caminos de
   escritura. ¿Lo hace cumplir el Dominio, el caso de uso o solo el SQL?
5. **`BackgroundWork` e `IngestionsInFlight`.** Trabajo de ingesta que vive en `HTTPAdapter`. ¿Es estado del
   conductor (bien) o lógica de la ingesta (mal)?
6. **Los repositorios compartidos.** `IngestionRepositories.swift` declara `Round`, `Team`, `Match`… que el
   BFF también usa. ¿Hay métodos que solo tienen sentido para uno de los dos? ¿Haría falta separar puertos?

---

### A-19 · Agnosticismo de la ingesta, puerto a puerto · 1 sesión · **ingesta**

**La pregunta:** si mañana entra el adaptador de la FCF (o de una tercera), ¿qué hay que tocar fuera de
`Sources/Federation/` y `App/FederationCatalog.swift`?

**Leer antes:** cabecera de `FederationClient.swift`; `docs/API_y_BBDD Guia-Alta-Federacion-001.md`;
`FederationCode.swift`; Anexo FCF §C (solo lo que cite el bloque); `D-17`, `D-95`, `D-97`, `D-101`, `D-114`.

1. **El puerto, método a método.** Para cada uno de los ocho (`fetchCalendar`, `fetchStandings`,
   `fetchScorers`, `coordinate(fromCalendarURL:)`, `fetchTeamRoster`, `fetchMatchReport`, `matchPlayers`,
   `matchLeagueScorers`), una fila en §6-bis-B con: **qué asume de la fuente**, **qué capacidad lo
   condiciona** (`FederationCapabilities`) y **si el caso de uso que lo llama comprueba la capacidad**.
   - `fetchTeamRoster` y `fetchMatchReport` son posteriores a A-9: **nadie ha medido** si su firma aguanta la
     FCF. Aplicar la técnica de A-1/A-9: el volcado de la FCF contra la firma, campo a campo.
   - `matchPlayers` / `matchLeagueScorers` en el puerto: el emparejamiento de nombres, ¿es de la federación o
     del dominio (`MatchingChain`, `NormalizedName`)? Si es dominio, no debería ir por el puerto.
2. **La cabecera del puerto está desfasada** (sospecha comprobada al preparar este plan): *"Lo que este puerto
   todavía no tiene: el acta"*, y `fetchMatchReport` existe. La lista de **ocho promesas** se escribió con
   cinco métodos: ¿hay promesas nuevas de los tres añadidos que no estén escritas? Esa lista es lo que la
   guía de alta da al siguiente conector.
3. **Vocabulario de la RFFM fuera del adaptador.** Literales `"Grupo Único"` y `"Sin división"` en
   `PreviewFederationLink` y `LinkTeamToFederation`; `ProblemMiddleware` hablando de *"grupo"*. ¿Son
   vocabulario del dominio (el fútbol federado español tiene grupos) o de una fuente?
4. **La hora.** Con el inventario de A-17: ¿`Europe/Madrid` es la zona del producto o de la federación?
   Canarias es la contraprueba (otra zona, mismo país). Si es de la federación, ¿dónde debería declararse?
5. **`seed-competition`** llama a `RFFMEndpoints` directamente (H-94, aceptado como herramienta). Revisar si
   sigue siendo solo herramienta o algún flujo de producción depende ya de él.
6. **`SeasonLabel`, `Modality`, `CardType`, `GoalPlayType`** cruzan el puerto como tipos de dominio. ¿Los
   valores son universales o un catálogo RFFM con otro nombre?

---

### A-20 · La frontera del BFF, 58 copias después · 1 sesión · **BFF · premisa**

**La pregunta:** A-14 fijó un patrón para 6 operaciones. ¿Se ha copiado ese patrón, o 58 variantes?

**Leer antes:** nota de cierre de A-14 en 002; `ClubHandler.swift` (`APIHandler`); `ProblemMiddleware.swift`.

**Muestra estratificada**, no las 64: una lectura simple (`getRound`), una lista con filtros (`listGoals`), una
escritura (`createGoal`), un `PATCH` sobre dato de ingesta (`updateCompetition`), el reloj del directo
(`/matches/{id}/clock/{mark}`), la foto (subida y enlace firmado), el enganche, `roster-sync`, y una de
estadísticas. Sobre cada una:

1. **¿Qué hace el handler además de traducir?** Lo legítimo: DTO ↔ dominio, formato (UUID, página), invocar el
   caso de uso. Todo lo demás —reglas, valores por omisión con significado, decisiones de negocio— es
   hallazgo. Ejemplo a juzgar: en `listGoals`, *"el ámbito es obligatorio"* ¿es formato o negocio?
2. **¿Dónde vive cada validación?** Es **la pregunta que la perspectiva 2 necesita contestada**. Para cada
   operación de la muestra, clasificar cada comprobación en *formato* (adaptador), *invariante* (dominio) o
   *regla de caso de uso* (aplicación), y marcar las que están en la capa equivocada **o en dos**. No se
   juzga si basta: eso es la perspectiva 2.
3. **¿Quién compone el caso de uso?** Hoy el handler construye `ListGoals(matches:teams:players:seasons:goals:)`
   dentro de `withRepositories`. Eso hace al adaptador conocer el cableado de cada caso de uso. ¿Es aceptable
   (decisión) o debería salir de una factoría de `Application`?
4. **`APIHandler`, el objeto que lo sabe todo.** Un único `struct` con ~11 dependencias que implementa las 64
   operaciones. ¿Necesita la operación de goles el almacén de fotos? Medir, no opinar: cuántas operaciones
   usan cada dependencia.
5. **`ProblemMiddleware`, 809 líneas.** Es *el* sitio que traduce errores (`A-14`·H-63). ¿Traduce, o sabe
   negocio (mensajes que explican reglas, `switch` sobre errores de dominio con lógica)?
6. **Mapeos `toResponse()` / `toDomain()`.** ¿Todos en el adaptador? ¿Alguno en `Application` o `Domain`?
7. **La costura de la auth.** `actors.currentActor()` en todas: ¿alguna operación lo omite o lo deriva de otro
   sitio? (No es auditar la auth: es verificar que la costura de `C-E.2` sigue siendo única.)

---

### A-21 · Los casos de uso del BFF, y su agnosticismo · 1 sesión · **BFF**

**La pregunta:** ¿el núcleo del BFF tiene forma de casos de uso con dominio rico, o de servicios CRUD con
dominio anémico?

**Leer antes:** LLD §4.3; la tabla de §6-bis rellena por A-16.

1. **Forma de `Application`.** Conviven `ListGoals`/`GetGoal` (un caso de uso por tipo) con ficheros-plural
   (`Goals.swift`, `Absences.swift`, `Cards.swift`, `Players.swift`…). ¿Hay un criterio? ¿Se ha escrito?
2. **¿Dónde están los invariantes?** Para tres entidades del directo (`Goal`, `Card`, `Substitution`): ¿la
   regla *"un gol en propia no lleva asistencia"*, *"el minuto cabe en la duración"* y similares viven en el
   tipo del dominio o en el caso de uso? 10.260 líneas en `Application` contra 6.740 en `Domain` es una
   pista, no un veredicto.
3. **Agnosticismo, operación a operación.** Columna *¿agnóstica?* de §6-bis para las operaciones del BFF. Las
   sospechosas: `roster-sync`, `federation-link` y su *preview*, `league-scorers`, `standings`,
   `sanction-brackets`, `sanction-notices`, `competitions/preview`. Para cada una: ¿se condiciona por
   `FederationCapabilities` o asume que la fuente lo da? ¿Qué devuelve con una federación que no lo da?
4. **Estadísticas** (`PlayerStatistics`, `TeamStatistics`, `goal-breakdown`, `performance`): ¿se calculan en
   el dominio, en el caso de uso o en SQL? Se lo pasa a A-22 si es lo último.
5. **Reglas del directo y reloj.** `MatchClocks`, `LiveMinutes`, `MatchDurationSource`: ¿las duraciones son
   del dominio, configuración del club o dato de la federación? (`D-1xx` de *Duraciones del partido*.)

---

### A-22 · Persistencia: ¿adaptador o segundo dominio? · ½–1 sesión · **común**

**La pregunta:** con 5.170 líneas y SQL a mano, ¿hay reglas de negocio que solo existen en el SQL?

**Leer antes:** las sospechas que A-18 y A-21 le hayan pasado; `SQLHelpers.swift`.

1. **Cálculos en SQL**: clasificaciones calculadas (`D-15`), estadísticas, agregados de goleadores. Si el
   resultado depende de una regla de negocio y esa regla solo está en una consulta, el Dominio no la tiene y
   ningún test de nivel 1–2 la cubre.
2. **Borrados.** Diez `Record` con `delete`. ¿Cada borrado lo decide un caso de uso, o alguno es cascada
   implícita en el esquema que nadie ha decidido en `Application`?
3. **Los `CHECK` y las `UNIQUE`** como segunda línea de invariantes: ¿son copia de una regla del dominio (bien,
   defensa en profundidad) o la **única** expresión de la regla (hallazgo)?
4. **Records ↔ dominio.** ¿Hay `Record`s que se devuelven hacia arriba sin pasar a tipo de dominio?

---

### A-23 · Cierre: la matriz y el alta en papel · ½ sesión · **común**

1. **Consolidar §6-bis**: las 64 operaciones y los 8 métodos del puerto con su veredicto de agnosticismo.
2. **El alta en papel de una tercera federación.** Seguir `Guia-Alta-Federacion-001.md` paso a paso con una
   federación inventada (zona horaria distinta, sin goleadores, sin plantillas, clasificación solo vigente) y
   **listar cada fichero que habría que tocar**. El objetivo declarado (cabecera de `FederationCode.swift`)
   es: `FederationCode.swift`, el `enum` del *spec*, `Sources/Federation/<X>*` y `FederationCatalog.swift`.
   **Cada fichero de más es un hallazgo**, con el bloque que lo encontró.
3. **Veredicto de la premisa** (§1) y **puerta de la perspectiva 2**: qué S1/S2 tienen que estar cerrados
   antes de auditar la seguridad de los datos.

---

## 6. Libro de hallazgos

| # | Bloque | Severidad | Hallazgo | Reproducción | Estado | Se arregla en |
|---|---|---|---|---|---|---|
| **H-101** | A-16 | **S3** — **cerrado en R-2** | **La regla de la cabecera de `Package.swift` —*"cada target declara lo que importa"*— se incumple en ocho targets, y la receta para reauditarla es manual.** Producción: `Storage` importa `Domain` sin declararlo (desde `MatchDurationsFile` y `NameDictionaryFile`, justo los dos ficheros que no son de fotos, ver A-17·4); `App` importa `OpenAPIVapor`, que declara `HTTPAdapter` y **no** importa; `Run` importa `Vapor`; `Persistence` declara `FluentPostgresDriver` y no lo importa. Test: `TestSupport` (Fluent, FluentPostgresDriver, SQLKit, Vapor), `TenancyTests` (Vapor), `PersistenceTests` (Fluent, SQLKit, Vapor), `APITests` (Fluent, Logging, SQLKit, Storage, Vapor). Compila porque `MemberImportVisibility` restringe **miembros**, no el `import` de un módulo transitivo: es exactamente el fallo que la cabecera anuncia. | Script de A-16 sobre `swift package describe --type json` contra los `import` de cada target; cada caso confirmado con `grep`. | **Cerrado en R-2** (2026-12-07). Las ocho declaraciones, y **la receta hecha build**: `DeclaredImportsPlugin` en todos los targets (sonda: rojo en `swift build`, en `xcodebuild` y al cambiar solo un fuente). **El plugin encontró uno que la auditoría no vio**: `Persistence` importaba `FluentSQL` y le llegaba por `FluentPostgresDriver`, que parecía sobrar; ahora declara `fluent-kit` | Mutación: quitar `Domain` de `ConfigFiles` → `error: ConfigFiles importa Domain sin declararlo` |
| **H-102** | A-16 → A-20 | **S3** — **cerrado en R-3** | **`listIngestionRuns` es la única de las 64 operaciones que no pasa por un caso de uso.** El handler llama a `competitions.find` e `ingestionRuns.list` y decide él la regla del ámbito (*"sin pasadas es 200 vacío; competición inexistente es 404"*). Es la operación más antigua (F6), anterior al patrón de A-14. | §6-bis-A; `grep -nE "\b(r\|repositories)\.\w+\.\w+\(" Sources/HTTPAdapter` da solo `IngestionHandler.swift:74,79`. | **Cerrado en R-3** (2026-12-07): `ListIngestionRuns`, con tres tests de nivel 2 (rojo con el esqueleto sin la guarda). **A-20: sí es de `Application`.** Las demás listas con 404 del ámbito lo deciden en su caso de uso (`ListRounds`, `ListMatches`, `ListGoals`…). Un `ListIngestionRuns` en `Application` |
| **H-103** | A-16 → A-17 | **S3** — **cerrado en R-5** | **`provision-tenant` escribe la raíz del tenant con un `ClubRecord` de `Persistence` desde `App`**, saltándose el tipo `Club` del Dominio y sus invariantes (`TenantCommands.swift:317-326`). `seed-competition` y `seed-team` construyen entidades de dominio y las guardan con repositorios, sin caso de uso. Los dos *seed* son herramienta (H-94); `provision-tenant` es **camino de producción**: así nace cada club. | Lectura (A-16). **A-17 completa la cadena**: `provision-tenant` guarda `slug`, `name` y `shortName` como `String` sin pasar por `Slug(_:)` ni por `Club.init` (`TenantCommands.swift:271-276, 320-325`), y `FluentClubRepository.swift:68` **sí** los valida al leer. Un `provision-tenant 'Mal Slug'` o un `--name ' '` crea un club **que existe y no se puede leer**: cada `GET /club` lanzaría `DomainError.invalidValue`. La base no lo para: `clubs.slug` solo lleva `required` y `unique`. *Reproducción en vivo no ejecutada para no crear un schema en la base de trabajo; la cadena es de lectura.* | **Cerrado en R-5** (2026-12-08). **Reproducido en vivo** con el rojo del arreglo: con el código anterior, `provision` dejaba schema y fila en `public.tenants` para `'Mal Slug'` y para un nombre en blanco. Ahora el `Club` del Dominio se construye **antes de crear nada**, y la fila la escribe `FluentClubRepository.insert(_:)` —en el adaptador, no en el puerto: dar de alta un club es plano de control—. Dos tests de nivel 3 que limpian antes y después. **Y destapó 29 slugs inválidos** en los tests de esquema (`chk_dates`, `uq_cards`…), que el código anterior aceptaba: ahora llevan guiones | — |
| **H-104** | A-16 → A-19 | **S3** *documental* — *ampliado por A-19* | **La cabecera de `FederationClient` está desfasada en dos sitios, no en uno.** Además de *"todavía no tiene el acta"* con `fetchMatchReport` ya dentro, dice que el puerto lo usan **tres** casos de uso (ingesta, *preview* y enganche). Hoy son **cinco puertas** (`IngestClubCalendars` —que reparte a `IngestCalendar`, `IngestStandings`, `IngestScorers`, `IngestMatchReports`—, `PreviewFederationLink`, `LinkTeamToFederation`, `SyncTeamRoster` y `ListLeagueScorers`), y una de ellas es **una lectura del BFF** (`GET /league-scorers`, que usa `matchLeagueScorers`, puro por `D-157`). | `grep -lE "FederationClientProvider" Sources/Application/*.swift`. | **Cerrado en R-1** (2026-12-07). **A-19 lo amplió a la guía**: `Guia-Alta-Federacion-001.md` se tocó por última vez en la R6.14 (`7b912ec`, 2026-11-17) y su §3 se titula *«Los cinco métodos»*: **documenta 5 de los 8**. Faltan `fetchMatchReport`, `matchPlayers` y `matchLeagueScorers`, y la lista de promesas de su §5 es la vieja | Al cerrar la auditoría: cabecera del puerto y guía, con las promesas de los tres métodos (las que hoy están dispersas en su comentario: códigos traducidos por `D-131`, propia puerta volteada, doble amarilla en una roja, lo no entendido a `skipped`, acta sin cerrar no es error, casar sin leer la base) |
| **H-105** | A-17 → A-19 | **S2** — *subido por A-19* · dueño: antes de cualquier federación fuera de la hora peninsular | **"La hora de Madrid" está implementada cuatro veces.** Es regla escrita (LLD §3, `Season.is_current`: *"en hora de Madrid"*), así que por la regla 11 la regla no es hallazgo; **su implementación sí**: `MadridDay.of` (Dominio), dos copias propias dentro de `MatchReport` (`reportOpensAt` y `startInstant`, que no usan `MadridDay`) y `currentYear` en `Application/Players.swift`. Y una pista para A-19: `SeasonLabel.swift:104` justifica la zona con *"el `Europe/Madrid` que pide el [Anexo RFFM §F.11]"* — o sea, **la fuente de la regla es el anexo de una federación**, no el producto. | `grep -rn 'TimeZone(identifier: "Europe/Madrid")' Sources` → 4 ficheros, 5 sitios fuera del adaptador. | Abierto. **A-19: la zona es de la federación, no del producto.** La cita del Anexo RFFM §F.11 lo dice, y hay contraejemplo real en el mismo país: los partidos de las dos federaciones canarias se juegan y se anuncian en hora canaria (`Atlantic/Canary`) — dato del mundo, no medido: no hay volcado suyo en el repositorio. Con ellas, el instante de comienzo se desplazaría una hora y con él todo lo que cuelga: `reportOpensAt` (`D-164`), `hasStarted`, el reloj del directo y el cambio de temporada a medianoche. Ya son cuatro copias y cada regla de fecha nueva añade otra: por eso S2 | **Un solo sitio, y que sea el catálogo**: `FederationCode.timeZone` junto a `capabilities` (`D-17`), y `MadridDay` pasa a recibirla |
| **H-106** | A-17 | **S2** · dueño: **antes de escribir la auth** (perspectiva 3) — la decisión es del desarrollador | **`Tenancy` es a la vez adaptador primario y secundario, y `Persistence` depende de él.** Dentro conviven `TenantResolutionMiddleware` (Vapor, conductor HTTP) y `TenantRouting`/`TenantResolver`/`TenantRecord` (Fluent, conducido). `Persistence` lo importa y **lee el `@TaskLocal` que pone el middleware** (`FluentTenantUnitOfWork.swift:50`, `TenantContext.current`), así que el comportamiento del adaptador de base de datos depende de si lo llama una petición HTTP o un comando. Hoy es pequeño y está documentado (A-6·H-42). **Por qué S2:** la auth se va a colgar **al lado** de ese middleware (`Configure.swift`, el comentario del oráculo de tenants), y todo lo que entre en `Tenancy` lo arrastra `Persistence`. Partirlo después de la auth cuesta en proporción a la auth. | `grep` de los símbolos de `Tenancy` en `Sources/Persistence` (7 tipos, incluido el middleware en comentarios y `TenantContext` en código) y en `Sources/HTTPAdapter` (`TenancyError`, `TenantContext`). | Abierto | Antes de la auth: separar el plano de control conducido (resolver, *routing*) del middleware |
| **H-107** | A-17 | **S3** — **cerrado en R-2** | **`Storage` no es "el almacén de fotos", que es lo que dice `Package.swift`.** Contiene también `MatchDurationsFile` y `NameDictionaryFile`, los lectores de los dos ficheros de configuración en caliente (`D-145`, `D-109`). El propio manifiesto anuncia que en la R16 el almacén pasa a Supabase *"en esta misma pieza"*: ese día los dos lectores de disco quedan en un target cuyo nombre y cuya razón de cambio son otros. Son además **el origen** del `import Domain` sin declarar de H-101. | `grep -m1 "public struct" Sources/Storage/*.swift`. | **Cerrado en R-2** (2026-12-07): target `ConfigFiles` (+ `ConfigFilesTests`), con `git mv` | — |
| **H-108** | A-17 | **S4** — lo que se sostiene, para no volver a medirlo | **La regla de dependencia aguanta donde importa.** El compilador hace cumplir Dominio → nada, `Application` → Dominio, y que ningún adaptador primario vea uno secundario. Por disciplina, y medido: **cero `Date()`/`UUID()`** en el núcleo fuera de `SystemClock`/`SystemUUIDProvider`, que son las implementaciones de sistema de sus puertos; **cero conceptos HTTP** (códigos, `Problem`, cabeceras) en Dominio o `Application`; **`HTTPAdapter` no construye ninguna entidad** (todo por casos de uso); `Persistence` reconstruye por el `init` que valida (comprobado en `Club`); los métodos de puerto con semántica de concurrencia (`lock`, `record → IngestionRunWrite`, `saveClock`) llevan cada uno su decisión (H-73, H-55, `D-168`); el parseo de los dos ficheros de texto en el Dominio está decidido (*"cero I/O: quien lee el fichero es el adaptador"*); `TestSupport → App` solo lo consumen `PersistenceTests` y `APITests`, los niveles 3–4; y la superficie `public` no se escapa: de 125 tipos públicos del Dominio y 196 de `Application`, 12 y 26 no se usan fuera del módulo, y son tipos anidados o de retorno. | Los `grep` y el script de la nota de cierre de A-17. | — | — |
| **H-109** | A-20 | **S3** — **cerrado en R-4** | **"El ámbito obligatorio" de las listas no tiene fila en la tabla normativa de LLD §5.5, y sus cinco implementaciones tienen tres formas.** El generador no expresa *"uno de estos parámetros de consulta, o esta pareja"*, así que lo comprueba el handler —bien por §5.5, que da al adaptador lo que el generador ignora—, pero: `listAbsences` construye un **ámbito tipado** (`ListAbsences.Scope`, un `enum` donde un ámbito a medias no se puede escribir); `listGoals` consulta `GoalFilter.hasScope`, que vive en `Application`; y `listCards`, `listAppearances` y `listMatches` lo escriben **en línea** con combinaciones booleanas distintas. La perspectiva 2 tendría que auditar tres patrones; las 35 operaciones que faltan copiarán uno al azar. | `grep -rn "MISSING_SCOPE\|hasScope" Sources` → 5 handlers y `Application/GoalRepository.swift:50`. | **Cerrado en R-4** (2026-12-08). Una forma: **un tipo de `Application` que no se construye sin ámbito**, con un `init?` que es la regla. `enum` para los excluyentes (`ListAbsences.Scope`, `ListAppearances.Scope` y `ListCards.Scope`, que resultó caber en dos casos), `struct` para los combinables (`ListGoals.Scope` sobre `GoalFilter`, que sigue sin ámbito porque el núcleo lo usa así; `ListMatches.Query`). `GoalFilter.hasScope` desaparece. Fila nueva en LLD §5.5. Diez tests de nivel 1, en rojo contra esqueletos que aceptaban todo; los de API de `MISSING_SCOPE`, intactos. **Un cambio de orden, menor**: con dos errores 400 a la vez (sin ámbito y un UUID mal formado), ahora gana `INVALID_UUID`, porque el ámbito se decide sobre los ids ya leídos | — |
| **H-110** | A-20 | **S3** — **cerrado en R-8** | **Los handlers saben de qué repositorios depende cada caso de uso.** Los 63 que pasan por un caso de uso lo construyen dentro de `withRepositories` eligiendo repositorios de `Repositories` (hasta **11**, en `listTeamPlayerStats` y `getPlayerStats`), y los **ocho agrupadores** de `Application` (`GoalRepositories`…) se rellenan **a mano en el adaptador** (`GoalHandler.swift:129-132` y sus siete hermanos). Que un caso de uso necesite un repositorio más obliga a tocar su handler, aunque el contrato HTTP no cambie. El diseño fino de dependencias es bueno —cada caso de uso declara solo lo que usa, y eso es lo que hace barato el nivel 2—; lo que sobra es que la proyección `Repositories → lo que necesito` viva fuera de `Application`. | §6-bis-A, columna *Puertos*; `grep -n "Repositories(" Sources/HTTPAdapter/*.swift`. | **Cerrado en R-8** (2026-12-08): `init(_ r: any Repositories, …)` en los 46 tipos que construían los handlers (38 casos de uso y los 8 agrupadores), generados desde **la llamada real** de cada handler —no desde los nombres: `scorers: r.leagueScorers`—; los handlers pasan a `ListGoals(r)`, y los ocho ayudantes `Self.xRepositories(r)` desaparecen. Ningún handler escribe ya `etiqueta: r.repositorio`. Refactor sin cambio de comportamiento: la batería, sin tocar, en verde | — |
| **H-111** | A-20 | **S4** — lo que se sostiene, para no volver a medirlo | **El patrón de A-14 se ha copiado, y la frontera es delgada.** De 24 ficheros de handler, ninguno ordena, filtra, agrega ni calcula fechas; los `guard` son UUID, página, `minProperties`, el ámbito (H-109) y `created → 201`. **La tabla normativa de §5.5 se cumple en la muestra**: los rangos del *spec* —minuto 0–120, dorsal 1–99, minutos 1–120, año de nacimiento, umbrales de sanción, `minItems` del cambio— viven en el Dominio (`MatchReport.swift:71,84`, `Player.swift:12,43`, `SanctionBracket.derive`, `Substitution.swift:21`), y los **tres** `PATCH` implementados con `minProperties: 1` (club, competición, convocatoria) lo comprueban en el handler. **Los 66 mapeos** (`toResponse`, `toDomain`, `toContract`) están todos en `HTTPAdapter`, cero en el núcleo. **`ProblemMiddleware`** (809 líneas) es una tabla de traducción: 66 `case`, un único desvío por operación (`uploadPlayerPhoto`, el 415) y ninguna regla. **La costura del actor es única**: 64/64. **`APIHandler`** tiene 12 dependencias porque `APIProtocol` impone un tipo; el reloj lo usan 33 operaciones, los ids 12, las duraciones 7, la federación 5, y fotos, nombres, `background`, `logger`, `inFlight` y `sanitizer`, de 1 a 3. La paginación (`page`/`perPage`) está copiada en los 3 handlers paginados: tolerable con tres. | Script de perfil de handlers de la nota de cierre de A-20; los `grep` citados. | — | — |
| **H-112** | A-18 | **S3** — **cerrado en R-7** | **El caso de uso de la ingesta se construye a mano en tres conductores, y el del cron depende del adaptador HTTP para hacerlo.** `IngestCommand.swift:125`, `IngestionHandler.swift:123` y `FederationLinkHandler.swift:149` repiten los seis argumentos de `IngestClubCalendars` y los tres envuelven las duraciones en `LoggedMatchDurations` —la decisión 8 de *Mejora del acta*: *"solo en el camino de la ingesta"*—. Esa política de la ingesta la aplica **cada conductor por su cuenta**: uno que se olvide pierde el aviso de las líneas malas sin que nada falle. Y como el decorador vive en `HTTPAdapter` (porque `Application` no ve `Logging`), **el comando que corre `launchd` importa `HTTPAdapter`** solo por él (`IngestCommand.swift:4`), aunque no tenga nada de HTTP. | `grep -rn "LoggedMatchDurations\|^import HTTPAdapter" Sources`. | **Cerrado en R-7** (2026-12-08): `App/IngestionWiring` monta la ingesta una vez; `LoggedMatchDurations` pasa a `App` (con `git mv`); `APIHandler` la recibe ya montada en un parámetro **sin valor por omisión**, y `IngestCommand` deja de importar `HTTPAdapter`. **Y ahora hay test de la política**: el de `IngestionWiring` se pone rojo si el montaje pasa las duraciones sin envolver (mutación hecha); antes no lo vigilaba nada | — |
| **H-113** | A-18 | **S4** — lo que se sostiene, para no volver a medirlo | **La ingesta es un caso de uso con tres conductores, no tres programas.** `ingest`, `triggerIngestion` y `linkTeamToFederation` llaman al **mismo** `IngestClubCalendars`, y lo que añade cada conductor es de conductor: argumentos, recorrido de tenants, código de salida y `--fail-if-empty` (el comando); síncrono con una competición y `202` con varias (el handler). **La orquestación vive en `Application`**: calendario → clasificación → goleadores → actas, en ese orden, dentro de `IngestClubCalendars.execute`, y la parada por infraestructura también. **Las guardas, también**: `requireGoalsDoNotDecrease` y la retirada de `D-94` están en `IngestScorers`; el puerto solo ejecuta `retire`. **La política de *upsert* (`D-18`) se aplica en el Dominio** —16 llamadas a `UpsertPolicy` en las `merging`/`synced` de `Match`, `Round`, `Kickoff`, `OpponentClub`, `Team` y `Competition`— y **`Persistence` no la reimplementa en SQL**: el único `COALESCE` es el reloj del directo (`D-168`). **La frontera de `D-21` en los datos es estructural donde más importa**: las columnas que escribe el BFF en `matches` (el reloj, la copia del acta) **no existen en `MatchRecord`**, así que `save` no puede pisarlas aunque quiera; no es disciplina y no hay nada que mutar. Y la corrección del BFF sobre `Competition` la limita el Dominio (`Competition.applying`, `D-151`). **La exclusión entre conductores la da la base**, no la memoria: `competitions.lock` en las pasadas de calendario, clasificación y goleadores; `IngestionsInFlight` solo ahorra trabajo repetido y lo dice. Dos detalles sin coste: `Competition.synced` deja los rótulos fuera **por omisión** y no con `UpsertPolicy.descriptive`, contra lo que promete la cabecera de `UpsertPolicy` (*"un campo que no está clasificado se ve"*); y `IngestionRepositories.swift` declara puertos que ya usa sobre todo el BFF. | Los `grep` y las lecturas de la nota de cierre de A-18. | — | — |
| **H-114** | A-18 → A-22 | **S3** — *confirmada por construcción en A-22, no reproducida* · dueño: **deber de despliegue** (con H-77 de 002) | **La pasada de actas es la única que escribe en tablas que el BFF edita, y es la única que no bloquea nada.** Calendario, clasificación y goleadores toman `competitions.lock`; `IngestMatchReports` no toma ningún candado. Lee los goles del club (`loadGoals`, `IngestMatchReports.swift:434`), los casa con los del acta por minuto (`D-167`) y escribe; lo mismo con la convocatoria (borra y rehace si cambia el equipo, `:362`). Si el BFF crea un gol del partido **entre esa lectura y la escritura** —el club apuntando el acta a mano mientras corre el cron—, el gol nuevo no entra en el casado y puede acabar **duplicado** por el del acta. En `READ COMMITTED` nada lo impide. *No reproducido*: hacerlo exige dos transacciones intercaladas. El coste no es de los irrecuperables —un gol de más se ve y se borra—, pero es exactamente la clase de carrera que A-11 cerró en las otras tres pasadas. | Lectura: `grep -rn "\.lock(" Sources/Application` no tiene ninguna línea en `IngestMatchReports.swift`. | Abierto. **A-22 la acota y le encuentra el camino.** *Dónde deja datos dobles*: solo en `goals`. `appearances` y `cards` llevan índice único parcial (`uq_appearances` sobre jugador+partido, `uq_cards` sobre jugador+partido+tipo), así que ahí la carrera acaba en un `23505`: la pasada de esa acta falla y se reintenta en la siguiente, y en el lado del BFF sale un **500** (la rama `default` de `ProblemMiddleware`, como describió H-77). `goals` **no puede** tener índice único (un jugador marca varios). *Por qué puede pasar aunque H-77 diga que las transacciones van en fila*: el *pool* de una conexión (`Configure.swift:113`) pone en fila las transacciones **del proceso**, y la pasada de `launchd` es **otro proceso** con su propio *pool*. Dentro del servidor (el botón, el enganche) la carrera no existe; entre el cron y el servidor, sí. Reproducirla exige dos procesos o dos `Application` contra la misma base con una compuerta en medio; no se ha hecho | `matches.lock` en la pasada de actas **y** en las escrituras del BFF sobre el acta de ese partido. Y en H-77, la nota de que su garantía es **por proceso** |
| **H-115** | A-19 | **S2** · dueño: **antes del segundo conector** | **El modelo de capacidades (`D-17`) se quedó en los tres métodos de A-9, y los que llegaron después dependen de la federación sin declararlo.** `fetchMatchReport` **no tiene capacidad**: una federación que no publique actas no puede decirlo, y la pasada de actas pediría **cada partido debido, en cada pasada, para siempre**, apuntándolo como `unreadableMatchReport` (`IngestMatchReports.swift:223`). `fetchTeamRoster` **sí** tiene capacidad (`providesTeamRoster`) y `SyncTeamRoster` la comprueba (`:114`), pero **`IngestMatchReports` la llama sin mirarla** y con `try?` (`:74`), lo que además se traga los errores de verdad de la RFFM —una ficha que no llega por red pasa igual que una que no existe—. El puerto dice *"sin implementación por defecto: el adaptador que venga tiene que decir cómo lee el acta"*, así que hoy **no se puede integrar una federación sin actas** sin tocar el núcleo. Cuesta en proporción: cada método nuevo (el directo, las alineaciones…) repetirá el patrón si el primero no lo fija. | `grep -rn "providesTeamRoster\|providesScorers\|providesRoundStandings" Sources/Application` → ninguna línea en `IngestMatchReports.swift`; `grep -n "providesMatchReport" -r Sources` → nada. | Abierto | Una cuarta capacidad (`providesMatchReports`) y que las dos llamadas de `IngestMatchReports` miren la suya, como hacen sus tres hermanas |
| **H-116** | A-19 | **S3** — **cerrado en R-6** | **La promesa 8 —*"es condición para integrar un conector nuevo"*— la sostiene un valor por omisión que dice lo contrario.** `FederationMatch.init(…, isRestDay: Bool = false)`: un adaptador que no sepa del descanso compila y entrega `false`, que es exactamente el fallo que la cabecera describe (*"sin la marca, la racha y el resumen no ven el descanso, y nada lo avisa"*). Es el criterio de `D-61` —*la integridad en el sistema de tipos, no en la disciplina*— al revés. | `git diff 06076c2..HEAD -- Sources/Application/FederationClient.swift` muestra `isRestDay: Bool = false`. | **Cerrado en R-6** (2026-12-08): sin valor por omisión. El único adaptador ya lo indicaba; los 12 dobles de los tests lo dicen ahora explícito. La prueba es el compilador | — |
| **H-117** | A-19 | **S4** — lo que se sostiene, para no volver a medirlo | **Lo agnóstico, que es casi todo.** Los catálogos que cruzan el puerto (`Modality`, `TeamCategory`, `Gender`, `CardType`, `GoalPlayType`, `GoalZone`) son vocabulario del fútbol federado español, **no** de la RFFM, y los códigos propios de ésta (`"101"` → penalti, `"100"` + segunda amarilla → roja…) se traducen **dentro del adaptador** (`RFFMMatchReportParser`, `D-131`). **La coordenada no ha cambiado desde A-9**, así que su veredicto sigue en pie. **Casar jugadores es del conector** (`D-126`, `D-157`) y es puro: `ListLeagueScorers` usa el puerto sin red. **`seed-competition`** sigue siendo herramienta (README, semillas, e2e; ningún camino de producción): H-94 aguanta. **`"Grupo Único"` y `"Sin división"`** son el rótulo por omisión **del producto**, que está en español, no vocabulario de la RFFM (la FCF publica `"GRUP 1"`); lo único reprochable es que estén copiados en dos casos de uso. **Sobre la FCF, lo que se puede decir sin volcado**: su web nueva publica `CODACTA`, `CODEQUIPO` y `codjugador` como identificadores opacos ([Anexo FCF], el volcado de `/api/competition/partidos` y el de goleadores), así que las firmas de un solo id de `fetchMatchReport` y `fetchTeamRoster` **son plausibles**; **no hay volcado** de acta ni de plantilla de la FCF, y por AGENTS.md eso no se rellena de memoria. | Lecturas y `grep` de la nota de cierre de A-19. | — | — |
| **H-118** | A-21 | **S3** *documental* — **cerrado en R-9** | **`Application` tiene dos convenciones de fichero y ninguna está escrita.** Hasta la R5, un fichero por caso de uso (`GetRound.swift`, `ListSeasons.swift`…); desde la R6, uno por recurso con su CRUD dentro (`Goals.swift`, `Cards.swift`, `Absences.swift`, `Players.swift`…): **67 casos de uso en 35 ficheros**, 12 de ellos plurales. Lo segundo es razonable, pero sin escribirlo cada rebanada elige, y ya hay un caso perdido: **`GetMatch` —la cabecera del acta— vive en `Appearances.swift`**, donde nadie lo buscaría. | Inventario de A-21 (*script* sobre `public func execute` por fichero); `grep -rn "struct GetMatch" Sources/Application`. | **Cerrado en R-9** (2026-12-08): `GetMatch.swift`, y la convención en la fila de `Application` de la tabla de targets de AGENTS.md | — |
| **H-119** | A-21 | **S4** — lo que se sostiene, para no volver a medirlo | **El núcleo del BFF es de casos de uso con Dominio rico, y es agnóstico.** Los invariantes de cada entidad del directo están en el Dominio (29 `throw` en `MatchReport.swift` —`Goal`, `Card`, `Appearance`—, 4 en `Substitution`); los casos de uso lanzan **existencia** (`*NotFound`) y las reglas **entre agregados** que necesitan datos cargados —quién está en el campo en el minuto X (`Substitutions.swift:130-136`), si el equipo juega ese partido (`Goals.swift:196`)—, tipadas como `DomainError` para que salgan como 422 igual que las otras. **Las estadísticas se calculan en el Dominio**, puras (`Domain/PlayerStatistics.swift`, `Domain/TeamStatistics.swift`), con lo que cargan los casos de uso; `Persistence` no tiene un `SUM` ni un `GROUP BY` de estadística. **Lo que depende de la federación, en datos y no en código**: las duraciones por `(federación, modalidad, categoría)` en `duraciones-partido.txt` (`D-145`, `D-158`) y los tramos de sanción por competición, que pone el club (`D-50`, `D-51`). **Las operaciones que dependen del adaptador se condicionan o degradan**: `syncTeamRoster` mira `providesTeamRoster`, `listLeagueScorers` devuelve filas sin casar si no hay adaptador, la clasificación se calcula si no se puede pedir (`D-15`). El único literal de federación fuera del catálogo es el `switch` exhaustivo de `toContract()` (`ClubHandler.swift:168`), que es el que la cabecera de `FederationCode` prevé. | Los `grep` y el inventario de la nota de cierre de A-21. | — | — |
| **H-120** | A-22 | **S4** — lo que se sostiene, para no volver a medirlo | **`Persistence` es un adaptador, no un segundo dominio.** **Sin reglas en SQL**: los `raw` de ejecución son filtros, uniones, paginación y orden (`MatchReportRecords.swift:625-652`, `:398-410`), y los que hacen `UPDATE`/`DELETE` son **migraciones de datos** (`MoveOwnTeamCodeToRegistration`, `SpellPublishedNamesInCastilian`, `DropOrphanRestPlaceholders`, el `revert` de `ingestion_runs`). Los dos `GROUP BY` son una guarda de migración y un `max(finished_at)`. **La clasificación calculada (`D-15`) sale del Dominio** (`StandingTable.upTo`, `IngestStandings.swift:100`). **Los borrados los decide un caso de uso**: en ejecución todo es lógico (`deleted_at` en las seis tablas con `delete`), y el único borrado físico es la retirada de goleadores de `D-94`, que decide `IngestScorers`. **Las 22 cascadas** (`onDelete: .cascade`) solo saltan con un borrado físico, que hoy no hace nadie; son la opción **B** elegida en `D-24` para la purga de temporada (*"el borrado normal lo protege el caso de uso"*). **Las 62 restricciones son defensa en profundidad**: los `CHECK` de rango repiten los *Value Objects* (dorsal 1–99, minuto 0–120, minutos 1–120, año de nacimiento, comentario hasta `EntryComment.maximumLength`), los de `enum` **se generan** de Swift (`sqlValueList`), y cada `UNIQUE` con significado para el usuario tiene su comprobación previa en `Application` (`shirtNumberTaken`, `playerAlreadyInRoster`, `absenceAlreadyOpen`, `cardAlreadyRecorded`, `playerAlreadyConvoked`, `seasonAlreadyExists`, `teamAlreadyRegistered`, `federationTeamIDTaken`). **El orden en español** (`D-124`, `COLLATE` en `PlayerRecord.swift:344,469`) es una promesa **del puerto** (`PlayerRepository.swift:9`) que el adaptador cumple donde puede paginar. **Y ningún `Record` sube**: `Application` no importa `Persistence`, así que es el compilador quien lo impide. | Las lecturas y los `grep` de la nota de cierre de A-22; el inventario de restricciones con un *script* sobre `Sources/Persistence`. | — | — |
| **H-121** | A-23 | **S2** · dueño: **antes del segundo conector** | **El diccionario de nombres castellanos se aplica a los jugadores de cualquier federación, y en catalán (o gallego, o euskera) estropea nombres bien escritos.** `CastilianNames` busca cada palabra *"sin mirar tildes ni eñes"* y, si está, **la guarda como en el diccionario** (`D-123`). El fichero (`diccionario-nombres.txt`, 297 palabras) **no lleva federación**, y `SyncTeamRoster.swift:137` e `IngestMatchReports.swift:300` lo aplican siempre. Con la FCF, que también publica en mayúsculas y sin tildes (`"POZUELO RIERA, ELOI"`, volcado de goleadores), un `RAMON` catalán pasaría a «RAMÓN», `MARIA` a «MARÍA», `TOMAS` (Tomàs) a «TOMÁS» y `ALEX` (Àlex) a «ÁLEX»: las cuatro están en el diccionario (líneas 69, 107, 78 y 84). Se escribe en `player_profiles.full_name`, que es lo que enseñan la plantilla, el acta y las estadísticas, y **son nombres de menores**. La causa es la misma que la de H-105: un dato de la RFFM —*publica sin tildes, y sus jugadores son de nombre castellano*— convertido en regla del núcleo. | Lectura del contrato del tipo (`CastilianNames.swift:1-5`) y `grep -nx "RAMÓN\|MARÍA\|TOMÁS\|ÁLEX" diccionario-nombres.txt`. *No ejecutado contra un nombre catalán*: el comportamiento es el documentado del tipo. | Abierto | El diccionario **por federación**, como las duraciones (`D-145`): una columna en el fichero, o un fichero por federación; sin entrada, no se corrige nada |
| **H-122** | A-23 | **S3** *documental* — cierra con H-104 | **La guía de alta no solo está incompleta (H-104): afirma cuatro cosas que el código ya no cumple, y le falta un paso.** §2, paso 2: *"declarar sus **dos** capacidades"* —son tres desde `D-120`—. §6: con `providesTeamRoster` falso *"no llama a `fetchTeamRoster`"* —la pasada de actas sí la llama (H-115)—. §2, al final: *"los casos de uso, el Dominio y la persistencia, si el adaptador cumple el puerto, **no cambian**"* —la zona (H-105) y el diccionario (H-121) cambian—. §1: la tabla de quién llama al puerto no tiene `IngestMatchReports` ni `ListLeagueScorers`. Y **no hay paso para `duraciones-partido.txt`**: sin líneas de la federación nueva, el directo no calcula minutos y nada lo avisa (hoy, 8 líneas RFFM y 0 FCF). | `grep -n "dos capacidades\|no cambian\|no llama" docs/API_y_BBDD\ Guia-Alta-Federacion-001.md`; `grep -c "^FCF" duraciones-partido.txt` → 0. | **Cerrado en R-1** (2026-12-07) | Con H-104 |

*Sospechas registradas al preparar el plan (2026-12-07), sin severidad hasta que su bloque las confirme:*

- **A-19:** la cabecera de `FederationClient` dice que el puerto no tiene el acta; `fetchMatchReport` existe.
  → **Confirmada y ampliada por A-16: H-104.**
- **A-17 / A-19:** `Europe/Madrid` cableado en `Domain/MadridDay.swift`, `Domain/MatchReport.swift` (×3) y
  `Application/Players.swift`.
- **A-19:** literales `"Grupo Único"` / `"Sin división"` en dos casos de uso de `Application`.
- **A-17:** `Persistence` importa `Tenancy`, que trae Vapor.

### Nota de cierre de A-16 · el mapa medido (2026-12-07)

**Cuatro hallazgos: un S3 de manifiesto (H-101), un S3 de frontera a juzgar en A-20 (H-102), una sospecha
para A-17 (H-103) y la sospecha del plan confirmada y ampliada (H-104).** Ningún S1. La premisa de §1 no se
toca: A-16 no es uno de sus dos bloques.

**Lo que el mapa dice del BFF.** 64 de 64 operaciones resuelven el actor por la misma costura; 63 de 64 pasan
por un caso de uso y **ninguna llama a un repositorio salvo `listIngestionRuns`**. El patrón de A-14 se ha
copiado de verdad, al menos en su forma. Lo que el mapa **no** dice —si el handler hace algo más que
traducir— es A-20. Dos datos para ese bloque: los handlers **componen** cada caso de uso dentro de
`withRepositories` pasándole hasta **11 repositorios** (`listTeamPlayerStats`, `getPlayerStats`), y hay ya
**ocho agrupadores** de repositorios en `Application` (`GoalRepositories`, `CardRepositories`,
`AppearanceRepositories`, `AbsenceRepositories`, `SubstitutionRepositories`, `PlayerStatisticsRepositories`,
`TeamStatisticsRepositories`, `SanctionNoticeRepositories`)
que son la respuesta que el propio código se ha dado a ese tamaño.

**Lo que el mapa dice de la ingesta.** Los conductores son siete:

| Conductor | Target | Qué llama | Nota |
|---|---|---|---|
| `ingest` | `App` | `IngestClubCalendars` | Recorre `public.tenants` con `TenantRecord.query` — plano de control, esperado |
| `triggerIngestion` | `HTTPAdapter` | `IngestClubCalendars` (en segundo plano) | Con `BackgroundWork` e `IngestionsInFlight` (A-18·5) |
| `linkTeamToFederation` | `HTTPAdapter` | `LinkTeamToFederation` + encola `IngestClubCalendars` | Escritura del BFF que termina en ingesta |
| `syncTeamRoster` | `HTTPAdapter` | `SyncTeamRoster` | El BFF hablando con la federación en la petición |
| `seed-competition` | `App` | repositorios directos + `RFFMEndpoints` | Herramienta (H-94) |
| `seed-team` | `App` | repositorios directos | Herramienta |
| `provision-tenant` | `App` | SQL + `ClubRecord` directo | **Producción** (H-103) |

`ingest` y `triggerIngestion` llaman al **mismo** caso de uso: la pregunta de A-18·1 se reduce a qué hacen
**además**, no a si comparten la lógica.

**Mapa de caducidad de 002.** Cuánto han cambiado desde `06076c2` los ficheros que tocó el arreglo de cada
hallazgo, agrupado por el bloque de 003 que lo debe releer:

| Hallazgos de 002 | Fichero que más cambió | Líneas | Los relee |
|---|---|---|---|
| H-63…H-70, H-72 (la frontera de A-14) | `ProblemMiddleware.swift` | +/−269 | **A-20** |
| H-55, H-57, H-58, H-73, H-77 (la fila que transita, el enganche) | `FluentIngestionRepositories.swift`, `LinkTeamToFederation.swift`, `IngestionRepositories.swift` | 170 / 128 / 75 | **A-18** |
| H-53, H-61, H-91…H-100 (el puerto) | `FederationClient.swift` | 128 | **A-19** |
| H-81…H-84 (los `CHECK`) | `SQLHelpers.swift` | 28 | **A-22** |
| H-59 (`launchd`) | `IngestClubCalendars.swift`, `IngestCommand.swift` | 68 / 50 | A-18 |

Ninguno se reabre aquí: los reabre su bloque si lo que cambió invalida el arreglo.

### Nota de cierre de A-17 · ¿qué no impide el compilador? (2026-12-07)

**Cinco hallazgos: un S2 (H-106), tres S3 (H-103 confirmado, H-105, H-107) y un S4 (H-108).** **Cero S1**: la
mitad de la premisa de §1 que le toca a este bloque no salta.

| Regla | Cómo se hace cumplir hoy | Violaciones |
|---|---|---|
| El Dominio no ve infraestructura | **Compilador** (sin dependencias) | 0 |
| `Application` solo ve el Dominio | **Compilador** | 0 |
| Un adaptador primario no ve uno secundario | **Compilador** (grafo) | 0 — salvo que **los dos** ven `Tenancy` (H-106) |
| Cada target declara lo que importa | Disciplina + receta manual | **8 targets** (H-101) |
| Sin `Date()`/`UUID()` en el núcleo | Disciplina (puertos `Clock`, `UUIDProvider`) | 0 |
| Una regla del dominio vive en un sitio | Disciplina | **La hora de Madrid, ×4** (H-105) |
| Ningún conductor escribe sin pasar por el Dominio | Disciplina | **`provision-tenant`** (H-103); los dos *seed* sí pasan por los `init` |
| Lo que sale de la base se revalida | Disciplina (`init` que lanza) | 0 en la muestra |
| Los puertos hablan de negocio, no de SQL | Disciplina | 0 sin decisión: `lock`, `record`, `saveClock` llevan la suya (H-108) |
| Cada target hace una cosa | Disciplina | **`Storage`** (H-107), **`Tenancy`** (H-106) |

**La lectura.** Lo que el compilador vigila está limpio, y lo que se ha roto es todo de **disciplina**, como
era de esperar: ninguna de las cinco violaciones la habría parado `swift build`. Dos de ellas (H-101, H-107)
tienen el mismo arreglo de una tarde. La que importa es **H-106**, por lo que viene detrás y no por lo que hay:
es el único hallazgo de esta perspectiva, de momento, cuyo coste crece con la auth.

**Para otros bloques.** A-18: `MatchRepository` mezcla en un puerto lo que escribe la ingesta (`save`) y lo que
escribe el BFF (`saveReportCopy`, `saveClock`), y la frontera es *"`save` no toca esas columnas"*, que solo
cumple el adaptador. A-19: H-105 y la cita al Anexo RFFM §F.11. A-22: `record` y `saveClock` hacen cumplir en
SQL reglas que el Dominio no puede (las dos documentadas); comprobar que no hay más de esa clase sin
documentar.

### Nota de cierre de A-20 · ¿un patrón o 58 variantes? (2026-12-07)

**Un patrón.** Dos S3 nuevos (H-109, H-110), H-102 confirmado como S3 y un S4 que deja escrito lo que aguanta
(H-111). **Cero S1.**

**La premisa de §1 no salta**: A-17 y A-20 juntos suman **cero S1**, frente al umbral de *"más de dos"*. Esta
perspectiva **sigue siendo auditoría** y no se convierte en fase de reparación.

**Lo que la perspectiva 2 recibe de aquí.** La pregunta *"¿dónde se valida cada cosa?"* ya tiene respuesta, y
es la de LLD §5.5, que se cumple: **formato en el handler, rangos y longitudes en los *Value Objects* del
Dominio, tipos y `enum` en el código generado**. La perspectiva 2 puede auditar *si basta* sabiendo *dónde
mirar*, con una excepción: el ámbito de las listas (H-109), que conviene unificar **antes**.

Y una observación para ella, sin juicio: la tabla extraída del *spec* muestra que **ningún esquema de escritura
implementado lleva `maxLength`** (solo `minLength: 1`); los únicos `maxLength` son de `staff-*`, fuera del
`filter`. Si un texto libre tiene tope, lo pone el Dominio (`MatchReport.maximumLength = 500` para el
comentario); dónde no lo hay es pregunta de la perspectiva 2.

**Para A-18.** `triggerIngestion` es el handler que más decide: **síncrono con una competición, `202` con
varias**, y el deduplicado en proceso (`IngestionsInFlight`, A-11·H-55). Lo primero es semántica HTTP y está
bien donde está; lo segundo es coordinación entre conductores, y el otro conductor (`ingest`, el de `launchd`)
no lo ve.

### Nota de cierre de A-18 · ¿un caso de uso con dos conductores, o dos programas? (2026-12-07)

**Un caso de uso.** Un S3 (H-112), un S4 que deja escrito todo lo que aguanta (H-113) y una sospecha para A-22
(H-114). **Cero S1.**

Las seis preguntas del bloque, en una línea cada una:

| # | Pregunta | Respuesta |
|---|---|---|
| 1 | ¿Qué hacen los conductores además de llamar? | Cosas de conductor. Lo que sobra es **construir** el caso de uso tres veces (H-112) |
| 2 | ¿Dónde vive la orquestación y sus guardas? | En `Application`, entera (H-113) |
| 3 | ¿`UpsertPolicy` en el Dominio o en el SQL? | En el Dominio; el SQL no la repite (H-113) |
| 4 | ¿Quién hace cumplir `D-21`? | El Dominio por campo, y **la estructura** del `Record` para las columnas del BFF en `matches` (H-113) |
| 5 | `BackgroundWork` e `IngestionsInFlight`, ¿estado de conductor o lógica? | De conductor: la corrección la da el candado de la base, en `Application` (H-113) |
| 6 | ¿Hay que separar puertos entre BFF e ingesta? | No: cada caso de uso declara los repositorios que usa, así que el tamaño de `Repositories` no se filtra. Lo único mezclado es `MatchRepository`, y su frontera es estructural |

**Lo que se lleva A-22**: H-114, la única pasada sin candado, que es además la que comparte tablas con el BFF.

### Nota de cierre de A-19 · ¿qué hay que tocar fuera del adaptador para dar de alta otra federación? (2026-12-07)

**Dos S2 (H-115 nuevo, H-105 subido), un S3 nuevo (H-116), H-104 ampliado y un S4 (H-117). Cero S1.**

**La respuesta a la pregunta del bloque, hoy**, para una federación peninsular que publique lo mismo que la RFFM:
lo que promete la cabecera de `FederationCode.swift` —el caso, el `enum` del *spec*, el adaptador y el
catálogo—, **y nada más**. Los catálogos son del fútbol español, los códigos ajenos se traducen dentro, y la
coordenada aguanta desde A-9.

**Las tres cosas que lo rompen, y las tres son de lo construido después de A-9:**

1. **Una federación que no publique actas o plantillas** (H-115): el modelo de capacidades no sabe decirlo, y
   la pasada de actas no lo pregunta.
2. **Una federación en otra zona horaria** (H-105): la hora de Madrid está en el Dominio, citando un anexo de
   la RFFM.
3. **Un adaptador que no sepa del descanso** (H-116): compila y miente.

Y la que hace que el siguiente conector **no se entere de las tres**: la guía cubre 5 de 8 métodos (H-104).

**Por qué el patrón es el mismo en las cuatro.** A-9 cerró el puerto con cinco métodos y sus promesas
reunidas en un sitio. Los tres métodos que llegaron después (R6.14, R7.11, `D-157`) **escribieron sus promesas
en su propio comentario** y no subieron a la cabecera, ni a la guía, ni al catálogo de capacidades. No es
descuido de un método: es que **ningún cierre de fase tiene un paso que diga "si tocaste el puerto, revisa
estas tres cosas"**. AGENTS.md tiene la lista *«Al cerrar una fase: los sitios que el cierre no toca solo»*;
ahí es donde falta la línea.

### Nota de cierre de A-21 · ¿casos de uso con Dominio rico, o servicios CRUD? (2026-12-07)

**Casos de uso con Dominio rico.** Un S3 documental (H-118) y un S4 (H-119). **Cero S1.**

**La pista de §5 —10.260 líneas en `Application` contra 6.740 en el Dominio— no era anemia.** Lo que
engorda `Application` es **cargar**: cada caso de uso del directo junta partido, competición, temporada,
equipos y jugadores antes de dejar decidir al Dominio, y lo hace con las comprobaciones de existencia que
dan los 404. Las decisiones están abajo.

**Agnosticismo del BFF.** La columna *¿Agnóstica?* de §6-bis-A queda rellena: **todas sí**, con dos
salvedades que no son del BFF sino heredadas — la hora (H-105) en las operaciones que comparan días, y lo
que la ingesta no sabe declarar (H-115) en las que la disparan.

### Nota de cierre de A-22 · ¿hay reglas que solo existen en el SQL? (2026-12-07)

**No.** H-114 pasa de sospecha a **S3 confirmado por construcción** y un S4 deja escrito lo que aguanta
(H-120). **Cero S1.**

| # | Pregunta | Respuesta |
|---|---|---|
| 1 | ¿Cálculos de negocio en SQL? | Ninguno. Clasificación y estadísticas, en el Dominio (H-120, H-119) |
| 2 | ¿Borrados que no decide un caso de uso? | Ninguno en ejecución. Las cascadas son la purga de `D-24`, que no existe todavía |
| 3 | ¿Restricciones que son la **única** expresión de una regla? | Ninguna: todas repiten un VO o tienen su comprobación previa |
| 4 | ¿`Record`s que suben sin pasar a dominio? | Imposible: lo impide el grafo |

**Lo que A-22 añade a 002, y es lo único nuevo de verdad del bloque.** H-77 escribió que las carreras entre
ámbitos **no ocurren porque el *pool* es de una conexión**, y es cierto **dentro de un proceso**. Desde que
`launchd` corre `ingest` aparte, hay **dos procesos** escribiendo en la misma base, y la garantía no los
cubre. Hoy solo se nota en un sitio —la pasada de actas contra el directo, H-114—, porque las otras tres
pasadas toman `competitions.lock`, que sí es de base y no de proceso.

### Nota de cierre de A-23 · el alta en papel, el veredicto y la puerta (2026-12-07)

#### El alta en papel de una tercera federación

Federación inventada **X**: en Canarias (`Atlantic/Canary`), **sin** goleadores, **sin** plantillas, **sin**
actas, clasificación **solo vigente**, nombres en mayúsculas sin tildes. Siguiendo la guía paso a paso:

| Fichero | ¿Lo prevé la guía? | Por qué hay que tocarlo | Hallazgo |
|---|---|---|---|
| `Domain/FederationCode.swift` | **Sí** (pasos 1-2) | El caso y sus capacidades | — |
| `APIContract/openapi.yaml` | **Sí** (paso 3) | El valor del `enum` | — |
| `Federation/X*.swift` | **Sí** (paso 4) | El adaptador | — |
| `App/FederationCatalog.swift` | **Sí** (paso 5) | Devolver el adaptador | — |
| `Tests/FederationTests/`, `docs/`, `AGENTS.md` | **Sí** (pasos 6-7) | Tests, anexo | — |
| `duraciones-partido.txt` | **No** | Sin líneas de X, el directo no calcula minutos, en silencio | H-122 |
| `diccionario-nombres.txt` (y cómo se lee) | **No** | El diccionario castellano corregiría sus nombres | H-121 |
| `Domain/MadridDay.swift`, `Domain/MatchReport.swift` (×2), `Application/Players.swift` | **No** | La hora de sus partidos se interpretaría en Madrid | H-105 |
| `Domain/FederationCode.swift` (`FederationCapabilities`), el *spec* (`ClubResponse`), `HTTPAdapter/ClubHandler.swift` | **No** | No hay forma de decir *"no publica actas"* | H-115 |
| `Application/IngestMatchReports.swift` | **No** | Pide actas y plantillas sin mirar las capacidades | H-115 |
| `Application/FederationClient.swift` | **No** (pero el adaptador compila sin él) | `isRestDay` con valor por omisión: X mentiría sin saberlo | H-116 |

**Cinco ficheros previstos y, por ahora, nueve que no.** De los nueve, **dos son datos** (las duraciones y el
diccionario) y **siete son código del núcleo**. Para una federación **como la RFFM** —peninsular, que publique
todo— la lista se queda en los cinco previstos más el fichero de duraciones: la abstracción del puerto
**aguanta lo que se diseñó en A-1 y A-9**, y lo que no aguanta es lo que se construyó después sin pasar por
esa revisión (ver la nota de A-19).

#### El veredicto

**Perspectiva 1 cerrada: ocho bloques, 22 hallazgos (H-101 … H-122), cero S1.**

| Severidad | Hallazgos |
|---|---|
| **S1** | — |
| **S2** | **H-105** (la hora), **H-106** (`Tenancy`), **H-115** (capacidades de acta y plantilla), **H-121** (el diccionario) |
| **S3** | H-101, H-102, H-103, H-107, H-109, H-110, H-112, H-114, H-116; *documentales*: H-104, H-118, H-122 |
| **S4** | H-108, H-111, H-113, H-117, H-119, H-120 |

**La premisa de §1 no salta** (A-17 + A-20: cero S1). El proyecto **es** arquitectura limpia en lo que el
compilador vigila y, con dos excepciones (H-106, H-112), también en lo que vigila la disciplina: la frontera
HTTP es delgada y uniforme, el Dominio es rico, `Persistence` es un adaptador y la ingesta es un caso de uso.
**Lo débil es el agnosticismo de lo construido después de A-9**: tres de los cuatro S2 son la misma cosa —un
dato de la RFFM convertido en regla del núcleo (la hora, el diccionario) o una capacidad que nadie declaró
(actas)—, y la cuarta es la que deja a la auth sin sitio limpio.

**Y una lección para AGENTS.md**, que es la causa común de H-104, H-115, H-116, H-121 y H-122: la lista
*«Al cerrar una fase: los sitios que el cierre no toca solo»* necesita una línea más —*si la fase tocó el
puerto de federación o lee algo que publica la federación: la cabecera del puerto, la guía de alta, el
catálogo de capacidades, y si lo nuevo vale para cualquier federación o solo para la RFFM*—.

#### La puerta de la perspectiva 2

| Antes de abrir la perspectiva 2 (seguridad de los datos de entrada) | Por qué |
|---|---|
| **H-109** — el ámbito de las listas, en una forma y con su fila en §5.5 | La perspectiva 2 audita *dónde* y *si* se valida; con tres patrones, auditaría tres veces lo mismo |
| **H-102** — `listIngestionRuns` por un caso de uso | La única operación que decide fuera del patrón |
| **H-101** y **H-107** — el manifiesto | Una tarde; la receta a script, para que no vuelva |
| **H-122** y **H-104** — la guía y la cabecera | Documentales: se arreglan en el acto |

**No bloquean la perspectiva 2**, y tienen su dueño en la tabla de §6: H-106 (antes de la auth), H-105,
H-115, H-116 y H-121 (antes del segundo conector), H-114 (deber de despliegue, con H-77), H-110, H-112 y
H-118 (en la rebanada que los toque), H-103 (con H-101).

---

## 6-bis. La matriz de operaciones

**A. Las operaciones del BFF** (A-16 rellena las cinco primeras columnas; A-20/A-21, el resto).

Rellenada por A-16 con un script sobre `Sources/HTTPAdapter` (sigue un nivel de funciones auxiliares). *Puertos* son los repositorios que el handler pasa al caso de uso más las dependencias de `APIHandler` que toca (reloj, ids, fotos, federación…). Las 64 resuelven el actor con `actors.currentActor()`.

| Operación | Tramo | Handler | Caso de uso | Puertos | Handler solo traduce | Validación en su capa | ¿Agnóstica? | Hallazgos |
|---|---|---|---|---|---|---|---|---|
| `getClub` | BFF | `ClubHandler` | `GetClub` | clubs | sí | sí | Sí | H-103 (el club que no se lee) |
| `updateClub` | BFF | `ClubHandler` | `UpdateClub` | clubs | sí | sí | Sí | — |
| `listIngestionRuns` | BFF (lee la ingesta) | `IngestionHandler` | `ListIngestionRuns` (R-3) | competitions, ingestionRuns | Sí (desde R-3) | sí | Sí | H-102 |
| `triggerIngestion` | Ingesta (disparador) | `IngestionHandler` | `IngestClubCalendars` | background, clock, durations, federationClients, ids, inFlight, logger, names | Traduce + política síncrono/`202` y deduplicado (→ A-18) | sí | Hereda H-115 y H-105 | H-112, H-115, H-105 |
| `previewFederationLink` | BFF → federación | `FederationLinkHandler` | `PreviewFederationLink` | federationClients | sí | sí | Sí (coordenada, A-9) | — |
| `linkTeamToFederation` | BFF → encola ingesta | `FederationLinkHandler` | `IngestClubCalendars`, `LinkTeamToFederation` | background, clock, durations, federationClients, ids, logger, names | sí | sí | Sí; encola ingesta (H-115) | H-112 |
| `listSeasons` | BFF | `SeasonHandler` | `ListSeasons` | seasons, clock | sí | sí | Sí, salvo la hora (H-105) | H-105 |
| `listCompetitions` | BFF | `CompetitionHandler` | `ListCompetitions` | competitions, ingestionRuns, clock | sí | sí | Sí | — |
| `getCompetition` | BFF | `CompetitionHandler` | `GetCompetition` | competitions, ingestionRuns, clock | sí | sí | Sí | — |
| `updateCompetition` | BFF | `CompetitionHandler` | `UpdateCompetition` | competitions, ingestionRuns, clock | sí | sí | Sí | — |
| `getSanctionBrackets` | BFF | `SanctionBracketHandler` | `GetSanctionBrackets` | competitions, sanctionBrackets | sí | sí | Sí | — |
| `replaceSanctionBrackets` | BFF | `SanctionBracketHandler` | `ReplaceSanctionBrackets` | competitions, sanctionBrackets | sí | sí | Sí | — |
| `listLeagueScorers` | BFF → conector (puro) | `LeagueScorerHandler` | `ListLeagueScorers` | clubs, competitions, leagueScorers, playerProfiles, players, federationClients | sí | sí | Sí (degrada sin adaptador; sin filas si no hay `providesScorers`) | — |
| `getTeamPerformance` | BFF | `TeamStatisticsHandler` | `GetTeamPerformance`, `TeamStatisticsRepositories` | goals, matches, rounds, seasons, teamRegistrations, teams, clock | sí | sí | Sí | — |
| `getTeamGoalBreakdown` | BFF | `TeamStatisticsHandler` | `GetTeamGoalBreakdown`, `TeamStatisticsRepositories` | goals, matches, rounds, seasons, teamRegistrations, teams | sí | sí | Sí | — |
| `listTeamPlayerStats` | BFF | `PlayerStatisticsHandler` | `ListTeamPlayerStats`, `PlayerStatisticsRepositories` | appearances, cards, clubs, goals, matches, opponentClubs, players, sanctionBrackets, seasons, teamRegistrations, teams | sí | sí | Sí | H-110 |
| `getPlayerStats` | BFF | `PlayerStatisticsHandler` | `GetPlayerStats`, `PlayerStatisticsRepositories` | appearances, cards, clubs, goals, matches, opponentClubs, players, sanctionBrackets, seasons, teamRegistrations, teams | sí | sí | Sí | H-110 |
| `listSanctionNotices` | BFF | `SanctionNoticeHandler` | `ListSanctionNotices`, `SanctionNoticeRepositories` | absences, cards, clubs, matches, opponentClubs, players, sanctionBrackets, teams | sí | sí | Sí | — |
| `listSeasonRegistrations` | BFF | `TeamRegistrationHandler` | `CompetitionSummaries`, `ListSeasonRegistrations` | clubs, matches, opponentClubs, rounds, seasons, standingRows, teamRegistrations, teams | sí | sí | Sí | — |
| `createSeason` | BFF | `SeasonHandler` | `CreateSeason` | seasons, clock, ids | sí | sí | Sí | — |
| `createTeam` | BFF | `TeamHandler` | `CreateTeam` | clubs, seasons, teamRegistrations, teams, clock, ids | sí | sí | Sí | — |
| `getTeam` | BFF | `TeamHandler` | `GetTeam` | clubs, opponentClubs, teams | sí | sí | Sí | — |
| `getTeamRegistration` | BFF | `TeamRegistrationHandler` | `CompetitionSummaries`, `GetTeamRegistration` | clubs, matches, opponentClubs, rounds, seasons, standingRows, teamRegistrations, teams | sí | sí | Sí | — |
| `listRounds` | BFF | `RoundHandler` | `ListRounds` | competitions, rounds, clock | sí | sí | Sí, salvo la hora (H-105) | H-105 |
| `getRound` | BFF | `RoundHandler` | `GetRound` | rounds, clock | sí | sí | Sí, salvo la hora (H-105) | H-105 |
| `getStanding` | BFF | `StandingHandler` | `GetStanding` | clubs, matches, opponentClubs, rounds, standingRows, teams | sí | sí | Sí (calculada si no hay `providesRoundStandings`, `D-15`) | — |
| `listMatches` | BFF | `MatchHandler` | `ListMatches` | clubs, competitions, matches, opponentClubs, rounds, seasons, standingRows, teams | sí | Sí (desde R-4) | Sí | H-109 |
| `listPlayers` | BFF | `PlayerHandler` | `ListPlayers` | playerProfiles, players, seasons, teams | sí | sí | Sí | — |
| `getPlayer` | BFF | `PlayerHandler` | `GetPlayer` | playerProfiles, players | sí | sí | Sí | — |
| `createPlayer` | BFF | `PlayerHandler` | `CreatePlayer` | playerProfiles, players, seasons, teamRegistrations, teams, clock, ids | sí | sí | Sí | — |
| `updatePlayer` | BFF | `PlayerHandler` | `UpdatePlayer` | playerProfiles, players, seasons, clock | sí | sí | Sí | — |
| `deletePlayer` | BFF | `PlayerHandler` | `DeletePlayer` | players, seasons, clock | sí | sí | Sí | — |
| `searchPlayerProfiles` | BFF | `PlayerHandler` | `SearchPlayerProfiles` | clubs, opponentClubs, playerProfiles, players, seasons, teams | sí | sí | Sí | — |
| `uploadPlayerPhoto` | BFF | `PhotoHandler` | `UploadPlayerPhoto` | clock, ids, photos, sanitizer | sí | sí | Sí | — |
| `deletePlayerPhoto` | BFF | `PhotoHandler` | `DeletePlayerPhoto` | clock, photos | sí | sí | Sí | — |
| `getPlayerPhotoFile` | BFF | `PhotoHandler` | `GetPlayerPhotoFile` | clock, photos | sí | sí | Sí | — |
| `syncTeamRoster` | BFF → federación | `TeamRegistrationHandler` | `SyncTeamRoster` | clock, federationClients, ids, names | sí | sí | Sí (`providesTeamRoster`) | H-121 |
| `recordClockMark` | BFF | `AppearanceHandler` | `LiveMinutes`, `RecordClockMark` | appearances, cards, clubs, competitions, matches, seasons, substitutions, teams, clock, durations | sí | sí | Sí, salvo la hora (H-105); duraciones en datos | H-105 |
| `getMatch` | BFF | `AppearanceHandler` | `GetMatch` | appearances, clubs, competitions, matches, opponentClubs, rounds, seasons, standingRows, teams, clock, durations | sí | sí | Sí, salvo la hora (H-105); duraciones en datos | H-105, H-118 |
| `listAppearances` | BFF | `AppearanceHandler` | `ListAppearances` | appearances, matches, players, teams | sí | Sí (desde R-4) | Sí | H-109 |
| `getAppearance` | BFF | `AppearanceHandler` | `GetAppearance` | appearances, matches | sí | sí | Sí | — |
| `createAppearance` | BFF | `AppearanceHandler` | `AppearanceRepositories`, `CreateAppearance` | appearances, competitions, matches, players, seasons, teams, clock, ids | sí | sí | Sí | H-114 |
| `updateAppearance` | BFF | `AppearanceHandler` | `AppearanceRepositories`, `UpdateAppearance` | appearances, competitions, matches, players, seasons, teams, clock | sí | sí | Sí | — |
| `deleteAppearance` | BFF | `AppearanceHandler` | `AppearanceRepositories`, `DeleteAppearance` | appearances, competitions, matches, players, seasons, teams | sí | sí | Sí | — |
| `listGoals` | BFF | `GoalHandler` | `ListGoals` | goals, matches, players, seasons, teams | sí | Sí (desde R-4) | Sí | H-109 |
| `getGoal` | BFF | `GoalHandler` | `GetGoal` | goals | sí | sí | Sí | — |
| `createGoal` | BFF | `GoalHandler` | `CreateGoal`, `GoalRepositories` | competitions, goals, matches, players, seasons, teams, clock, ids | sí | sí | Sí | H-114 |
| `updateGoal` | BFF | `GoalHandler` | `GoalRepositories`, `UpdateGoal` | competitions, goals, matches, players, seasons, teams, clock | sí | sí | Sí | H-114 |
| `deleteGoal` | BFF | `GoalHandler` | `DeleteGoal`, `GoalRepositories` | competitions, goals, matches, players, seasons, teams | sí | sí | Sí | H-114 |
| `listCards` | BFF | `CardHandler` | `ListCards` | cards, matches, players, teams | sí | Sí (desde R-4) | Sí | H-109 |
| `getCard` | BFF | `CardHandler` | `GetCard` | cards | sí | sí | Sí | — |
| `createCard` | BFF | `CardHandler` | `CardRepositories`, `CreateCard` | cards, competitions, matches, players, seasons, teams, clock, ids | sí | sí | Sí | H-114 |
| `updateCard` | BFF | `CardHandler` | `CardRepositories`, `UpdateCard` | cards, competitions, matches, players, seasons, teams, clock | sí | sí | Sí | — |
| `listSubstitutions` | BFF | `SubstitutionHandler` | `ListSubstitutions`, `SubstitutionRepositories` | appearances, cards, competitions, matches, seasons, substitutions, teams | sí | sí | Sí | — |
| `createSubstitution` | BFF | `SubstitutionHandler` | `CreateSubstitution`, `LiveMinutes`, `SubstitutionRepositories` | appearances, cards, clubs, competitions, matches, seasons, substitutions, teams, clock, durations, ids | sí | sí | Sí; duraciones en datos | — |
| `updateSubstitution` | BFF | `SubstitutionHandler` | `LiveMinutes`, `SubstitutionRepositories`, `UpdateSubstitution` | appearances, cards, clubs, competitions, matches, seasons, substitutions, teams, clock, durations | sí | sí | Sí; duraciones en datos | — |
| `deleteSubstitution` | BFF | `SubstitutionHandler` | `DeleteSubstitution`, `LiveMinutes`, `SubstitutionRepositories` | appearances, cards, clubs, competitions, matches, seasons, substitutions, teams, clock, durations | sí | sí | Sí; duraciones en datos | — |
| `deleteCard` | BFF | `CardHandler` | `CardRepositories`, `DeleteCard` | cards, competitions, matches, players, seasons, teams | sí | sí | Sí | — |
| `listTeamReinforcements` | BFF | `ReinforcementHandler` | `ListTeamReinforcements` | appearances, clubs, matches, opponentClubs, playerProfiles, players, rounds, seasons, teamRegistrations, teams | sí | sí | Sí | — |
| `listAbsences` | BFF | `AbsenceHandler` | `CheckSanctionCards`, `ListAbsences` | absences, players, seasons, teams, clock | sí | Sí (desde R-4) | Sí, salvo la hora (H-105) | H-109, H-105 |
| `getAbsence` | BFF | `AbsenceHandler` | `CheckSanctionCards`, `GetAbsence` | absences, clock | sí | sí | Sí, salvo la hora (H-105) | H-105 |
| `updateAbsence` | BFF | `AbsenceHandler` | `AbsenceRepositories`, `CheckSanctionCards`, `UpdateAbsence` | absences, cards, players, seasons, clock | sí | sí | Sí, salvo la hora (H-105) | H-105 |
| `deleteAbsence` | BFF | `AbsenceHandler` | `AbsenceRepositories`, `DeleteAbsence` | absences, cards, players, seasons | sí | sí | Sí | — |
| `createAbsence` | BFF | `AbsenceHandler` | `AbsenceRepositories`, `CheckSanctionCards`, `CreateAbsence` | absences, cards, players, seasons, clock, ids | sí | sí | Sí, salvo la hora (H-105) | H-105 |

**B. El puerto de federación** (A-19).

| Método | Lo llama | Qué asume de la fuente | Capacidad que lo condiciona | El llamante la comprueba | Aguanta la FCF (volcado) | Hallazgos |
|---|---|---|---|---|---|---|
| `fetchCalendar` | `IngestCalendar`, `PreviewFederationLink`, `LinkTeamToFederation`; `seed-competition` | La coordenada de cuatro piezas (A-9) | — (todas lo publican) | — | Sí, campo a campo (A-1, A-9; sin cambios desde entonces) | H-116 (`isRestDay`) |
| `fetchStandings` | `IngestStandings` | Clasificación por jornada | `providesRoundStandings` | **Sí** (`StandingsSyncPlan`: `.fetch` o `.compute`) | Solo la vigente, y con columnas pegadas ([Anexo FCF §C.12.1]); lo dice el catálogo | — |
| `fetchScorers` | `IngestScorers` | Ranking completo (promesa 6) | `providesScorers` | **Sí** (`IngestScorers.swift:91`) | **No** cumple la promesa 6: es un *top*-50 (escrito en la cabecera) | — |
| `coordinate(fromCalendarURL:)` | `PreviewFederationLink`, `LinkTeamToFederation`; `seed-competition` (directo a `RFFMEndpoints`) | Que la coordenada se lee de una URL | — | — | Sí (`D-97`, A-9) | H-94 sigue siendo solo herramienta |
| `fetchTeamRoster` | `SyncTeamRoster`, `IngestMatchReports` | Plantilla por un id de equipo, sin coordenada | `providesTeamRoster` | **`SyncTeamRoster` sí; `IngestMatchReports` no** | **Sin volcado**: plausible (`CODEQUIPO` opaco) | H-115 |
| `fetchMatchReport` | `IngestMatchReports` | Acta por un id de partido; `isClosed` | **Ninguna** | — | **Sin volcado**: plausible (`CODACTA`, `CERRADA`) | H-115, H-104 |
| `matchPlayers` | `SyncTeamRoster`, `IngestMatchReports` | Ninguna sobre la red: puro (`D-126`) | — | — | No aplica | H-104 (sin guía) |
| `matchLeagueScorers` | `ListLeagueScorers` (una **lectura del BFF**) | Ninguna sobre la red: puro (`D-157`) | `providesScorers`, indirectamente: sin ranking no hay filas | — | `codjugador` en el volcado de goleadores | H-104 (sin guía) |

---

## 7. Estado

| Bloque | Estado |
|---|---|
| A-16 | **Cerrado** 2026-12-07 — H-101…H-104, cero S1 |
| A-17 | **Cerrado** 2026-12-07 — H-105…H-108 (y H-103 confirmado), cero S1 |
| A-20 | **Cerrado** 2026-12-07 — H-109…H-111 (y H-102 confirmado), cero S1. **La premisa de §1 no salta** |
| A-18 | **Cerrado** 2026-12-07 — H-112…H-114, cero S1 |
| A-19 | **Cerrado** 2026-12-07 — H-115…H-117 (H-104 ampliado, H-105 a S2), cero S1 |
| A-21 | **Cerrado** 2026-12-07 — H-118, H-119, cero S1 |
| A-22 | **Cerrado** 2026-12-07 — H-114 confirmado (S3), H-120, cero S1 |
| A-23 | **Cerrado** 2026-12-07 — H-121, H-122. **Perspectiva 1 cerrada**: 22 hallazgos, cero S1, cuatro S2 |

---

## 8. Lo que esta perspectiva deja fuera

- **La seguridad de los datos de entrada** (perspectiva 2): A-20 dice *dónde* vive cada validación, no si
  basta.
- **La auth** (perspectiva 3): A-20 solo comprueba que la costura de `ActorResolver` sigue siendo única.
- **Las 35 operaciones fuera del `filter`**: no tienen código.
- **El frontal del backoffice y las apps móviles**: esta perspectiva es del backend.
- **Rendimiento**: salvo que una decisión de capa lo explique (p. ej., un cálculo movido a SQL por
  velocidad), no se mide.

---

## 9. Ronda de arreglos de la perspectiva 1

> Rama `feature/auditoria-3-fixes`, abierta el 2026-12-07 tras el merge de #74. **Un arreglo, un commit**, por
> el bucle de Plan §5.1 (esqueleto y rojo de aserción) cuando toca código; la batería se cierra con
> `REQUIRE_DB=1 swift test --xunit-output` antes de cada commit. Cada arreglo cierra su fila de §6.

### Ronda 1 · lo que bloquea la perspectiva 2

> Son hallazgos **de la perspectiva 1**: se arreglan antes de abrir la 2 para que ésta no audite código que va
> a cambiar de sitio o de forma.

| Orden | Arreglo | Hallazgos | Qué | Prueba que lo cierra |
|---|---|---|---|---|
| **R-1** ✅ | La documentación del puerto | H-104, H-122 | Cabecera de `FederationClient` (el acta, las cinco puertas, las promesas de los tres métodos nuevos); guía de alta (los 8 métodos, tres capacidades, las cuatro afirmaciones falsas, el paso de `duraciones-partido.txt`); y **la línea nueva en AGENTS.md** *«Al cerrar una fase»* (la lección de A-23) | Lectura cruzada guía ↔ puerto: cada método y cada capacidad aparece en los dos |
| **R-2** ✅ | El manifiesto | H-101, H-107 | Declarar lo que se importa en los 8 targets; `Storage` deja de mentir (ver decisión 1); y **la receta a script versionado** con su trinquete | El script en verde, y en rojo al quitar una dependencia declarada |
| **R-3** ✅ | `ListIngestionRuns` | H-102 | Caso de uso nuevo en `Application` con la regla del ámbito; el handler solo traduce | Nivel 2: competición inexistente → `competitionNotFound`; sin pasadas → lista vacía. Los tests de API existentes, sin cambios |
| **R-4** ✅ | El ámbito de las listas | H-109 | Una fila nueva en LLD §5.5 y **el ámbito tipado** de `ListAbsences.Scope` como patrón en `listGoals`, `listCards`, `listAppearances` y `listMatches` | Los tests de API de `MISSING_SCOPE` existentes, intactos (mismo contrato); nivel 2 sobre cada `Scope` |
| **R-5** ✅ | El club que se crea y no se lee | H-103 | `provision-tenant` construye el `Club` del Dominio (con `Slug`) y lo guarda por el repositorio | Nivel 3: `provision-tenant 'Mal Slug'` falla **sin crear schema ni fila** |

**R-1 primero** porque no toca código y deja la guía al día antes de que nadie la lea; **R-2 después** porque
su script vigila a los tres siguientes.

**Ronda 1 completa el 2026-12-08: la perspectiva 2 tiene la puerta abierta.**

### Ronda 2 · baratos, sin puerta (si caben en esta rama)

| Arreglo | Hallazgos | Qué |
|---|---|---|
| **R-6** ✅ | H-116 | Quitar `isRestDay: Bool = false`: el compilador obliga a cada adaptador a decidir |
| **R-7** ✅ | H-112 | `LoggedMatchDurations` a `App` y una fábrica de `IngestClubCalendars` para los tres conductores; `IngestCommand` deja de importar `HTTPAdapter` |
| **R-8** ✅ | H-110 | `init(_ r: any Repositories)` de conveniencia en los casos de uso y los ocho agrupadores |
| **R-9** ✅ | H-118 | `GetMatch` a su fichero y la convención escrita en AGENTS.md |

**Ronda 2 completa el 2026-12-08.**

### Nota de cierre de la ronda de arreglos (2026-12-08)

**Nueve arreglos, once hallazgos cerrados**: H-101, H-102, H-103, H-104, H-107, H-109, H-110, H-112, H-116,
H-118 y H-122. **1.570 tests** (1.567 corren), cero fallos; cada arreglo, en su commit y con la batería pasada.

**Lo que los arreglos encontraron y la auditoría no**, que es la mejor prueba de que valían:

- **R-2**: el plugin de los `import` destapó que `Persistence` importaba `FluentSQL` **a través del driver de
  Postgres**, la dependencia que parecía sobrar.
- **R-5**: el rojo del test **reprodujo en vivo** H-103 —que la auditoría solo pudo leer— y la validación nueva
  destapó **29 slugs inválidos** en los tests de esquema que la provisión venía aceptando.
- **R-4**: las tarjetas, que parecían un ámbito combinable, caben en un `enum` de dos casos.
- **R-7**: la política del aviso de las duraciones **no la vigilaba ningún test**; ahora sí, con su mutación.

**Y uno que hice yo mal**: el recuento de A-16 (1.551) sumaba el atributo `tests` de las suites, que no cuenta
los omitidos. Corregido en R-2: el método es contar `<testcase>` (H-07).

### Fuera de esta rama, con su dueño

| Hallazgos | Dueño | Por qué no ahora |
|---|---|---|
| H-106 | **Antes de la auth** | Partir `Tenancy` es diseño, y su forma depende de dónde se cuelgue la auth |
| H-105, H-115, H-121 | **Antes del segundo conector** | Los tres piden una decisión `D-nn` (la zona en el catálogo, una cuarta capacidad, el diccionario por federación) y no hay segundo conector a la vista (`D-95`) |
| H-114 | **Deber de despliegue**, con H-77 | El candado del partido toca BFF e ingesta a la vez; se decide con el *pool* |

### Decisiones del desarrollador antes de empezar

1. **H-107**: ¿los dos lectores de ficheros de configuración salen de `Storage` a un target propio, o se
   reescribe la cabecera de `Storage` como *"lo que lee y escribe disco"*?
   → **Decidido (2026-12-07): target propio.** La R16 (Supabase Storage) puede adelantarse según el cliente, y
   ese día `Storage` tiene que ser solo fotos.
2. **H-101**: ¿el trinquete del script como test de `swift test`, o como paso de `Tools/` que se corre a mano
   al cerrar fase, como el censo del contrato?
   → **Decidido (2026-12-07): fuera de la batería del servidor, y si se puede, en el build.** R-2 empieza con
   una sonda: un *build-tool plugin* (el precedente es `EnumNamesPlugin`) que lee las dependencias declaradas
   de cada target y los `import` de sus fuentes, y emite `Diagnostics.error`. Si la sonda demuestra que el
   build se pone rojo —en `swift build` y en Xcode— con un `import` sin declarar, va como plugin colgado de
   todos los targets. Si no, `Tools/Manifest`, con el patrón de `Tools/Census`. Regla: **estricta** con los
   targets propios; **dentro de un paquete de terceros declarado**, sus módulos internos valen (los saca el
   plugin del grafo, sin tabla a mano).
3. **Ronda 2**: ¿entra en esta rama o en otra?
   → **Decidido (2026-12-07): en esta rama**, detrás de la ronda 1.
