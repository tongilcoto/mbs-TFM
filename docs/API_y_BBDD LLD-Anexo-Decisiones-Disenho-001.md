# Anexo de Decisiones · Bitácora de decisiones de diseño

- **Estado:** vivo — se añade una entrada cada vez que se descarta una alternativa
- **Fecha:** 2026-08-14
- **Documento principal:** [API_y_BBDD LLD-001](./API_y_BBDD%20LLD-001.md) · **Evidencia:** [Anexo de la Federación](./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md)

> **Qué es este anexo.** El **por qué** del diseño: qué alternativa era tentadora, por qué se descartó, qué
> se eligió y **qué se asume a cambio**. El LLD enuncia el *qué* en una línea y enlaza aquí.
>
> **Por qué existe.** Sin él, el LLD mezclaba tres géneros —especificación, deliberación y observación— y se
> volvía ilegible como referencia de implementación. Ver [D-26].
>
> **Cómo se lee.** No linealmente: se entra por el índice o por el enlace `[D-nn]` desde el LLD o el *spec*.
> Cada entrada es autocontenida.
>
> **Ámbito.** Decisiones de **diseño** de API y base de datos. Las decisiones **tecnológicas** (qué BD, qué
> lenguaje, qué PaaS) viven en el [ADR-API_y_BBDD-001](./ADR-API_y_BBDD-001.md) y no se repiten aquí.

---

## Índice

| Id                     | Decisión                                                                                                                      | Impacta                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Arquitectura**       |                                                                                                                               |                                    |
| **D-01**               | Dominio independiente de frameworks, no *Active Record*                                                                       | §2.2, §4, §8.1                     |
| **D-02**               | Enumerados como `text` + `CHECK`, no `ENUM` nativo de Postgres                                                                | §4.6                               |
| **D-83**               | La pasada de ingesta abre tres ámbitos, y la red no está dentro de ninguno                                                    | §2.3, §6.2, §6.4                   |
| **D-86**               | El recorrido de la ingesta no se detiene en el primer fallo: la unidad de aislamiento es la competición                       | §2.3, §5.6, §9.3                   |
| **D-87**               | La cadencia de la ingesta vive fuera del proceso; lo que el código trae es un antirrebote                                     | §2.3, §5.6                         |
| **D-90**               | Una migración aplicada es inmutable: lo que se corrige va en una migración nueva                                              | §4.6, §4.7, §9.3                   |
| **D-91**               | La temporada de un calendario la prueban las fechas de sus partidos, no su etiqueta ni su nombre                              | §3.7, §5.6                         |
| **D-92**               | El orden del *fallback* calculado: puntos, diferencia, goles a favor — y el enfrentamiento directo fuera                      | §3.2, §4.5, F7                     |
| **D-93**               | La clave de *upsert* de `LeagueScorer` es el identificador del jugador en la federación                                        | §3.2, §3.5, §4.6, F8               |
| **D-94**               | `LeagueScorer` es la única salida de la ingesta que borra filas, y `synced_at` es cómo                                         | §3.2, §3.7, §4.3, F8               |
| **D-100**              | El acceso a los datos de tenant tiene una sola conexión, a propósito                                                          | §6.4                               |
| **Modelo de datos**    |                                                                                                                               |                                    |
| **D-03**               | `Team` no lleva identidad de club: se extrae `OpponentClub`                                                                   | §3.2, §3.6                         |
| **D-04**               | `Goal` denormaliza equipo que marca y equipo que encaja                                                                       | §3.2, §3.4                         |
| **D-05**               | `Player` lleva `season_id`: una fila por jugador, equipo y temporada                                                          | §3.2                               |
| **D-06**               | Doble identificador: UUID interno **y** id externo de federación                                                              | §3.2, §3.7                         |
| **D-07**               | La modalidad es dominio, no integración — y entra en la clave de `Team`                                                       | §3.2, §3.3, §3.5                   |
| **D-08**               | División: tres campos explícitos en vez de `category_label`                                                                   | §3.2                               |
| **D-71**               | `SeasonLabel` valida la coherencia de los dos años, que el `pattern` no puede                                                 | §3.2, §4.1                         |
| **D-72**               | `federation_name`: el prefijo `federation_` pasa a cubrir procedencia, no solo ids                                            | §3.2, §3.7                         |
| **D-73**               | El subárbol de `Season` cuelga con `ON DELETE CASCADE`; la guarda del 409 es del caso de uso                                  | §3.5, §4.6, §5.4                   |
| **D-09**               | Goleadores de la liga: se ingieren, no se calculan                                                                            | §3.2, §3.4                         |
| **D-10**               | Sanción por amarillas: tramos configurables por competición                                                                   | §3.2, §3.4                         |
| **D-11**               | Zona de gol: partición exclusiva de tres valores                                                                              | §3.3                               |
| **D-12**               | Copas y otras competiciones: sin entidades nuevas                                                                             | §3.6                               |
| **D-13**               | "Primer Equipo" y filiales: `category=senior` + `letter`                                                                      | §3.2                               |
| **D-14**               | Minutos jugados: se registran, pero opcionales                                                                                | §3.2                               |
| **D-15**               | `StandingRow` agnóstica a la fuente; el *fallback* es cálculo, no formulario                                                  | §3.2, §5.1                         |
| **D-27**               | `Participation` se elimina: la composición de la liga es derivada, no un hecho                                                | §3.4, §3.5, §4.2, §4.6, §5.1       |
| **D-28**               | La temporada no se propaga: `season_id` solo donde es identidad, no atajo                                                     | §3.2, §3.5                         |
| **D-30**               | El calendario nace provisional: fecha y hora separadas, confirmación derivada                                                 | §3.2, §3.7, §4.1, §5.1             |
| **D-31**               | `federation_match_id` se modela, pero la ingesta no puede depender de él                                                      | §3.2, §3.5, §3.7                   |
| **D-33**               | `previous_position` se almacena: la fila entera ya es un *snapshot*                                                           | §3.2, §5.1                         |
| **D-35**               | La foto del jugador es una clave de Storage, no una URL — y entra saneada por la API                                          | §3.2, §5.1, §5.2                   |
| **D-38**               | `Absence.active` no es columna: la disponibilidad es una pregunta con fecha                                                   | §3.2, §4.1, §5.1, §5.2             |
| **D-39**               | Dos ausencias activas sí, dos del mismo tipo no                                                                               | §3.2, §3.5, §4.6                   |
| **D-41**               | La convocatoria que no está no es "no convocado": ausencia de fila ≠ estado                                                   | §3.2, §3.3, §5.1, §5.2             |
| **D-42**               | `minutes` solo tiene sentido jugando, y nulo no es cero                                                                       | §3.2, §4.6, §5.1, §5.2             |
| **D-45**               | Una fila es una sanción, no una cartulina: la doble amarilla es *una* roja                                                    | §3.2, §3.3, §3.5, §4.6, §5.1, §5.2 |
| **D-46**               | La tarjeta no exige convocatoria: dos registros manuales independientes                                                       | §3.2, §5.1                         |
| **D-48**               | El ranking de goleadores no tiene *fallback*, y su capacidad sí condiciona el dato                                            | §3.2, §5.1, §5.2                   |
| **D-52**               | El gol en propia puerta: se guarda su autor, pero no le suma                                                                  | §3.2, §3.3, §3.6, §4.6, §5.1, §5.2 |
| **D-58**               | El género es de la competición, y el equipo lo hereda                                                                         | §3.2, §3.3, §3.5, §5.1, §5.2       |
| **D-81**               | Las fechas de la jornada no se leen: se derivan de las de sus partidos                                                        | §3.2, §3.7                         |
| **D-82**               | El slug del club rival se deriva del nombre, mecánicamente y sin diccionario                                                  | §3.2, §3.5                         |
| **D-85**               | El registro de las pasadas de ingesta es una tabla, y se escribe fuera de su transacción                                      | §3.2, §3.3, §3.5, §5.6             |
| **D-101**              | El código de la federación es de la inscripción del equipo en la competición, no del equipo                                   | §3.2, §3.5, §3.7, §5.1             |
| **D-104**              | El equipo rival es de una temporada; el propio no                                                                             | §3.2, §3.5, §3.7, §5.1             |
| **D-105**              | La jornada de descanso es un partido contra un rival ficticio, con la fecha de su jornada                                     | §3.7                               |
| **D-106**              | La temporada puede nacer en la web sin código de la federación; el primer enganche se lo pone                                 | §3.2, §3.5, §3.7, §5.1             |
| **D-107**              | Dar de alta un equipo que ya existe lo inscribe en la temporada, en vez de dar 409                                            | §3.5, §5.1                         |
| **D-108**              | Cada lista cerrada lleva en el catálogo el nombre en español de cada valor; la web lo lee de ahí                              | §5.1                               |
| **D-109**              | El servidor también lee los nombres del catálogo: se generan al compilar, junto al contrato, y los `displayName` los monta el adaptador HTTP | §2.2, §5.1, §5.2                   |
| **D-110**              | El `/preview` del enganche dice qué equipos del grupo ya tiene el club, y cuál                                                | §5.1                               |
| **D-111**              | El equipo de una fila también se nombra con el nombre del club, no solo con el corto                                          | §5.2                               |
| **D-112**              | Cada lado de un partido lleva su fila de la clasificación de esa jornada                                                      | §5.1, §5.2                         |
| **Integración**        |                                                                                                                               |                                    |
| **D-16**               | Las coordenadas de la federación son configuración tecleada, no descubrimiento                                                | §3.7, §5.1, §5.6                   |
| **D-17**               | La federación es un catálogo en código, y hay una por tenant                                                                  | §3.2, §3.6                         |
| **D-18**               | *Upsert* por tipo de campo: semilla, volátil, propiedad y emparejamiento                                                      | §3.7                               |
| **D-19**               | Los escudos se descargan; la clave del objeto se deriva del `slug`                                                            | §3.7                               |
| **D-20**               | Arranque en frío: reclamación de equipo propio como sub-recurso de estado                                                     | §3.6, §5.1                         |
| **D-55**               | La capacidad de clasificación es «¿por jornada?», no «¿publica?»                                                              | §3.6, §3.7, §5.1, §5.2             |
| **D-56**               | «Volátil» no es «pisar siempre»: la fuente solo gana cuando dice algo                                                         | §3.7, §5.6                         |
| **D-57**               | El acta entra como fuente de estado, y solo para los partidos del club                                                        | §3.3, §3.7, §5.6                   |
| **D-74**               | La coordenada de la FCF deja de ser un problema: su web nueva tiene la forma de la RFFM                                       | §3.7, §5.6                         |
| **D-75**               | «Vacío no sobrescribe» sobrevive a su ejemplo falso: lo que la sostiene es el coste asimétrico                                | §3.7, §5.6                         |
| **D-76**               | El emparejamiento no sobrescribe, pero sí rellena el hueco                                                                    | §3.7                               |
| **D-77**               | El paso 2 de la cadena de equipos lleva la letra: §3.7 fusionaría el A y el B del mismo club                                  | §3.5, §3.7                         |
| **D-78**               | El «si no» de la cadena es «si el paso anterior no resolvió», no «si el dato no viene»                                        | §3.7                               |
| **D-79**               | La ambigüedad del paso inexacto no se resuelve: se reporta, y sin columna nueva                                               | §3.7, §5.1, §9                     |
| **D-80**               | La normalización de nombres se equivoca a propósito hacia el mismo club                                                       | §3.7                               |
| **D-84**               | **El calendario de la RFFM no da 404**: si la coordenada no existe devuelve `calendar: null`; si existe pero no es la que crees, el calendario **de otra competición**. Los códigos **no** se reutilizan entre temporadas; `temporada` se ignora | §3.7, §5.6 |
| **D-88**               | La ingesta asoma dos endpoints: el registro se lee y la pasada se dispara — y el disparador responde 200 o 202 según el coste | §5.1, §5.6, §2.3                   |
| **D-89**               | El estado de la sincronización viaja con la competición; el registro de pasadas es el detalle, no la lista                    | §3.4, §5.1, §5.2, §5.6             |
| **D-95**               | La FCF queda fuera del alcance: su fuente no está en condiciones de ingeniería inversa                                        | §3.6, §5.6, F9, F10                |
| **D-96**               | La pasada aceptada deja fila desde el instante del `202`, con un desenlace `accepted`                                         | §3.2, §5.1, §5.6                   |
| **D-97**               | El adaptador es dueño del universo de datos de su federación, y leer su URL es parte de ese universo                          | §2.2, §3.6                         |
| **Contrato de la API** |                                                                                                                               |                                    |
| **D-21**               | El BFF corrige lo que la ingesta trae; nunca lo crea ni lo borra                                                              | §5.1                               |
| **D-22**               | `Competition` es entrada de la ingesta: tiene `POST`, y el alta es en dos pasos                                               | §5.1                               |
| **D-66**               | El club crea sus equipos; la ingesta solo crea rivales                                                                        | §3.2, §3.5, §5.1, §5.5             |
| **D-67**               | El enganche con la federación es una acción del equipo, no del alta de competición                                            | §5.1, §5.6, §2.3                   |
| **D-68**               | El equipo se inscribe en la temporada: `TeamRegistration` desacopla el alta del calendario                                    | §3.2, §3.4, §3.5, §5.1             |
| **D-23**               | `Club` es un *singleton* sin `POST` ni `DELETE`                                                                               | §5.1                               |
| **D-24**               | Borrado físico de temporada: operación protegida en dos pasos                                                                 | §5.4                               |
| **D-29**               | La clasificación no es un campo de `Round`: es una capacidad de la federación                                                 | §3.7, §5.1, §5.2                   |
| **D-32**               | `MatchResponse` embebe los equipos: proyección, no referencia ni expansión                                                    | §5.2, §5.3                         |
| **D-34**               | La clasificación es un modelo de lectura: sin acceso por id, con la racha dentro                                              | §3.4, §4.5, §5.1                   |
| **D-36**               | Borrar un jugador no pregunta por su historial: *soft delete* sin guarda de dependientes                                      | §3.5, §4.6, §5.1                   |
| **D-37**               | La plantilla es un hecho de (equipo, temporada): ámbito obligatorio e identidad inmutable                                     | §3.2, §5.1, §5.2, §5.3             |
| **D-40**               | Dar de alta a un lesionado es un `PATCH`: cuándo un sub-recurso de estado está justificado                                    | §5.1, §5.2, §5.3                   |
| **D-43**               | Las dos puertas de `Appearance` son excluyentes, no acumulables                                                               | §5.1, §5.3                         |
| **D-44**               | La convocatoria se registra fila a fila: sin alta masiva, por ahora                                                           | §5.1                               |
| **D-47**               | Cuándo dos puertas de ámbito se combinan: la regla que faltaba                                                                | §5.1, §5.3                         |
| **D-49**               | Lo que decide la paginación es el techo, no el ámbito                                                                         | §5.1, §5.3                         |
| **D-50**               | Los tramos de sanción se escriben como conjunto: cuándo el lote sí es la respuesta                                            | §3.2, §5.1                         |
| **D-51**               | El cuerpo son umbrales, no tramos: lo derivable es la relación entre filas                                                    | §3.2, §5.1, §5.2, §5.3             |
| **D-53**               | El marcador manda y los goles no lo contradicen: sin validación de cuadre                                                     | §3.6, §5.1                         |
| **D-54**               | La denormalización de `Goal` no llega al DTO: se escribe quién marca                                                          | §3.2, §5.1, §5.2                   |
| **D-99**               | Los errores que no son de la ruta van en un `default` común, y se distinguen por `code`                                       | §5.4                               |
| **D-102**              | El equipo en una temporada tiene su propia lectura, y sus competiciones salen solo de la inscripción                          | §3.4, §5.1, §9.12                  |
| **D-103**              | La temporada en curso es la que contiene el día de hoy, no la de fin más próximo                                              | §3.2, §5.1                         |
| **D-113**              | Cada competición del equipo en una temporada trae su resumen: posición, racha, último y próximo partido                        | §5.1, §5.2                         |
| **D-114**              | La racha cuenta jornadas, no partidos: el descanso entra en ella                                                               | §4.5, §5.1                         |
| **D-115**              | Las fotos se guardan, mientras no haya Supabase, en una carpeta del disco detrás de un puerto                                  | §3.7, §9                           |
| **D-116**              | La foto se sanea con dos librerías escritas en Swift: se abre, se gira, se reduce y se vuelve a guardar                         | §5.1, §9                           |
| **D-117**              | La foto llega a la web por un enlace firmado de una hora; con la carpeta del disco, lo firma y lo sirve nuestro servidor        | §5.1, §5.2, §9                     |
| **D-118**              | El dorsal de la plantilla es opcional, y no se repite entre los que lo tienen                                                    | §3.2, §3.5, §5.1, §5.2             |
| **D-119**              | El jugador tiene un perfil que dura entre temporadas: nombre y año de nacimiento                                                 | §3.1, §3.2, §3.5, §4.6, §5.1, §5.2 |
| **D-120**              | La plantilla se sincroniza con la federación, si la publica: solo añade, y cada fila dice si está federado                      | §3.2, §3.7, §5.1, §5.2, §5.6       |
| **D-121**              | Un jugador, una plantilla por temporada: para cambiarlo de equipo, baja en uno y alta en el otro                                | §3.2, §5.2                         |
| **D-122**              | El perfil guarda el último dorsal, la última demarcación y la última foto, como ayuda: se copian al guardar una fila           | §3.2, §5.2, §5.6                   |
| **D-123**              | La sincronización pone las tildes y las eñes que quita la RFFM, con un diccionario de nombres y apellidos en castellano | §5.2                               |
| **D-124**              | Los nombres se ordenan en español, y lo hace la base                                                                             | §5.2                               |
| **D-125**              | El acta de la federación la carga la ingesta, sola, para los partidos del club: solo añade lo que la web no ha tocado (enmienda a [D-57]) | §3.7, §5.6                         |
| **D-126**              | El perfil guarda el código del jugador en la federación, opcional, y casar es del conector: con las dos listas, sin leer la base (enmienda a [D-119] y [D-120]) | §3.2, §3.7, §5.6                   |
| **D-127**              | La carga del acta completa la plantilla: la sincroniza si nadie lo hizo, y da de alta a quien juega sin estar (enmienda a [D-120]) | §3.7, §5.6                         |
| **D-128**              | Cada apunte del acta guarda el equipo con el que jugó; el jugador, una plantilla por temporada (enmienda a [D-05] y [D-52]) | §3.2, §5.3                         |
| **D-129**              | El dorsal del acta se guarda en la convocatoria, no en la plantilla                                                              | §3.2, §5.3                         |
| **D-130**              | El acta: sin página para rivales y descansos; la federación se lee hasta que el acta está cerrada y cargada; el club completa siempre | §3.3, §3.7, §5.3                   |
| **D-131**              | Los códigos del acta de la RFFM, a nuestros tipos: el gol normal, sin tipo; la doble amarilla, una roja                          | §3.3, §3.7                         |
| **D-132**              | Los minutos del acta no se calculan; un quinto estado de la convocatoria, «Convocado sin minutos» (enmienda a [D-41])            | §3.2, §3.3, §5.3                   |
| **D-133**              | El acta se carga una vez, cuando la federación la cierra; antes del partido, solo la convocatoria (enmienda a [D-125] y [D-130]) | §3.7, §5.3, §5.6                   |
| **D-134**              | La convocatoria: sin fila es «no convocado»; «Convocado» y «Convocado sin minutos», un solo estado; el club corrige el acta (enmienda a [D-41] y [D-133]) | §3.2, §3.3, §5.3                   |
| **D-135**              | El gol: dos lados, pie izquierdo y derecho, cinco tipos de jugada y un comentario; en un penalti, ni fuera del área ni lado del remate | §3.2, §3.3                         |
| **D-136**              | La tarjeta lleva un comentario; las del rival no se apuntan                                                                    | §3.2                               |
| **D-137**              | Cada gol y cada tarjeta recuerdan si vinieron del acta (enmienda a [D-133])                                                    | §3.2, §3.3, §5.3                   |
| **D-138**              | La carga del acta, una cuarta pasada por competición, con su fila; un acta que falla no hunde la competición; la temporada pasada, solo si se pide; con sus contadores y omitidos | §3.7, §5.6                         |
| **Autorización**       |                                                                                                                               |                                    |
| **D-59**               | La autorización vive en el tenant, y el rol no viaja en el JWT                                                                | §3.2, §6.1, §7.1, §7.2             |
| **D-60**               | Los puestos no se enumeran, se parametrizan: el ámbito filtra la identidad de `Team`                                          | §3.2, §3.3, §7.3                   |
| **D-61**               | El verbo es el caso de uso, y su catálogo vive en código: sin tabla ni `CHECK`                                                | §3.2, §5.1, §7.3                   |
| **D-62**               | El permiso se evalúa por asignación, nunca por persona colapsada                                                              | §3.2, §3.5, §7.3                   |
| **D-63**               | La autorización se comprueba en el caso de uso, no en RLS                                                                     | §2.2, §4, §7.4, §7.6, §8.1         |
| **D-64**               | Escribir fuera de ámbito es 403, no 404: el 404 solo miente si la lectura es abierta                                          | §5.1, §7.5                         |
| **D-98**               | El actor lleva lo que dice el token; la plantilla y sus asignaciones se cargan dentro del caso de uso                         | §6.1, §6.2, §7.4                   |
| **Documentación**      |                                                                                                                               |                                    |
| **D-25**               | El *spec* OpenAPI es la fuente de verdad campo a campo; el LLD no lo duplica                                                  | §5.2, §5.5                         |
| **D-26**               | El LLD se queda con lo normativo; deliberación y evidencia van a anexos                                                       | —                                  |
| **D-65**               | Design-first: el *spec* genera los tipos, pero no valida                                                                      | §5.5, §8.2, §9.1                   |
| **D-69**               | El *spec* se genera **filtrado**: la lista de operaciones **es** el alcance entregado                                         | §5.5, §9.1                         |
| **D-70**               | Los tests se escriben con `swift-testing`, no con XCTest                                                                      | §8.1                               |

---

## Arquitectura

### D-01 · Dominio independiente de frameworks, no *Active Record*

**Contexto.** El borrador inicial modelaba en estilo *Active Record*: `final class Match: Model, Content` —
el modelo Fluent **era** la entidad y además se serializaba directo como DTO.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Dominio independiente** | **Tres** representaciones: entidad de dominio (`struct` puro), modelo de persistencia Fluent y DTO. El repositorio mapea entidad ↔ `Record`; el controller, entidad ↔ DTO | **Elegida** |
| **B — *Active Record* pragmático** | El modelo Fluent hace de entidad; se le quita `Content` y se mantienen DTOs, pero el Dominio sigue importando Fluent | Descartada |

**Decisión: A.** La opción B **acopla el Dominio a Fluent/Vapor** y cruza la frontera con un objeto de
framework, justo lo que la Regla de dependencia y la independencia de frameworks prohíben — y es visible
para un tribunal.

**Contrapartida asumida:** más *boilerplate* de mapeo.

**Consecuencia que lo justifica más allá de lo académico (era §8.1):** con B, la lógica de negocio solo se
puede probar **a través de la BD**. Y el atajo habitual —SQLite en memoria— **no sirve en este proyecto**,
porque *schema*-por-tenant y RLS son exclusivos de Postgres: probarías con baja fidelidad justo lo que más
importa. Con A, la capa rápida de la pirámide sale de *unit tests* **sin I/O** y la integración se reserva a
Postgres real. Además la frontera la vigila **el compilador** (un `struct` sin `import Fluent` no puede tocar
persistencia), no la disciplina de quien escribe.

---

### D-02 · Enumerados como `text` + `CHECK`, no `ENUM` nativo

| Opción | Pros | Contras |
|--------|------|---------|
| **`text` + `CHECK`** *(elegida)* | Añadir un valor = migración simple y transaccional (`DROP` + `ADD CONSTRAINT`); el `enum` Swift sigue siendo la fuente de verdad | No hay catálogo de tipo en Postgres |
| **`ENUM` nativo** | Validación a nivel de tipo; algo más compacto | Un tipo `ENUM` **vive en un *schema***: en el tier gestionado (*schema* por club) habría que crear/alterar el tipo **en cada *schema* de tenant**, duplicando ese paso en cada migración por tenant |

**Decisión:** `text` + `CHECK`. Se prioriza que **añadir un valor a un enumerado sea una migración uniforme**
en los dos tiers, sin tratamiento especial por tipo Postgres.

---

### D-90 · Una migración aplicada es inmutable: lo que se corrige va en una migración nueva

*Añadida el 2026-09-13, del bloque `A-5` del [plan de auditoría](../backend/Plan%20de%20auditor%C3%ADa-001.md)
(H-31). Es la continuación natural de [D-02] y la única forma real que tiene el esquema de este proyecto de
divergir entre clubes.*

**Qué hay que decidir.** §4.7 monta las migraciones por tenant sobre `_fluent_migrations`, una tabla de
control **por *schema***. Esa tabla guarda **el nombre** de cada migración aplicada, no su contenido. La
pregunta que nadie había hecho: ¿qué le pasa a un club que ya aplicó `CreateClub` si mañana se edita el
`prepare` de `CreateClub`?

**Respuesta medida: nada, y eso es el problema.** No recibe el cambio **nunca**, y no hay error, ni aviso, ni
columna que lo diga. El comando dice *"nada que aplicar"* con toda la razón. Y ya ocurrió una vez en este
repositorio: `CreateClub.prepare` se editó el 2026-08-25 (`8550bcb`) —un día después de nacer— para derivar
su `CHECK` de `FederationCode.sqlValueList` en vez de tenerlo teclado, que es exactamente lo que [D-02]
prescribe. **Hoy no se nota por dos casualidades:** los valores eran los mismos y el único tenant vivo nació
un día después de la edición.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **Migración aplicada inmutable** | Un `CHECK` mal puesto se arregla con una migración nueva que lo reemplace (`DROP CONSTRAINT` + `ADD CONSTRAINT`), que es exactamente lo que [D-02] eligió poder hacer | **Elegida** |
| Editar el `prepare` y confiar | Funciona para el desarrollador, que borra su base cuando quiere. **No** para un club en producción: su *schema* se queda en la versión vieja para siempre | Descartada |
| Huella del contenido en la tabla de control | Detectaría la deriva, pero hay que implementarla en Fluent —no es nuestra tabla— y obliga a decidir qué se hace al detectarla | Descartada: el coste es alto y la regla, gratis |

**Decisión.** Una vez que una migración se ha aplicado **en cualquier entorno que no sea desechable**, su
`prepare` no se toca. Lo que haya que corregir entra por una migración nueva, al final de la lista que le
corresponda por FK (§4.6).

**Y la contrapartida, que es la razón de que esto sea una decisión y no una buena práctica:** la única
excepción legítima es *"todavía no se ha aplicado en ningún sitio que importe"*, y eso **no se puede
comprobar desde el código**. Depende de qué bases existen, que es información de operación. Así que la regla
se escribe donde la va a leer quien añada la migración siguiente: §4.6, la cabecera de `TenantMigrations` y
aquí.

**Lo que esta decisión no arregla, y queda apuntado en §9.3:** saber *después* en qué versión quedó cada
club. El recorrido **se para** cuando uno falla —correcto por [D-86], porque una migración a medias es estado
a medias— y desde `A-5` dice también **de quién** era el fallo (H-33), pero no deja constancia durable: la
única fuente sigue siendo el `_fluent_migrations` de cada *schema*, consultado a mano.

---

### D-83 · La pasada de ingesta abre tres ámbitos, y la red no está dentro de ninguno

**Qué hay que decidir.** §6.2 dice que **todo** acceso a datos de tenant entra por `TenantUnitOfWork`, y que
ese ámbito **es una transacción**. Los casos de uso de F0 reciben repositorios y es el **adaptador primario**
quien abre el ámbito: una petición, un ámbito. La pasada de ingesta no encaja ahí, porque en mitad del
trabajo hay una **llamada de red a un tercero**.

**Las tres opciones, y por qué dos son malas.**

| Opción | Qué pasa |
|---|---|
| Un solo ámbito, la red dentro | Una caída del proveedor deja una transacción abierta esperando. Con un club es una conexión; con el recorrido por tenant de F6 es el ***pool* de §6.4 agotado** por una federación lenta |
| Un ámbito por jornada | Un fallo en la 12 conserva las 11 anteriores, pero deja la competición **a medias sin que nada lo indique**, y obliga a decidir qué significa `last_synced_at` en ese estado |
| **Tres ámbitos, la red fuera** | La elegida |

**Decisión.** La pasada abre tres, y cada uno está donde está por una razón distinta:

1. **Leer la coordenada** (`Season` + `Competition`). Se cierra **antes** de llamar a la federación.
2. **Escribir**, entero y en uno solo. O la competición queda sincronizada o no queda tocada, que es lo que
   hace que `last_synced_at` signifique *"última sincronización **con éxito**"* (§3.2).
3. **Registrar la pasada**, y **fuera** del anterior a propósito — ver [D-85].

**Y esto vive en el caso de uso, no en el adaptador.** Podría parecer un detalle de infraestructura que le
toca al llamante, y no lo es: es la misma trampa que `D-56` señala con el orden de los dos marcadores. Si la
frontera transaccional la pusiera el `AsyncCommand` de F6, sería *"un detalle que se puede hacer mal desde
fuera"*, y equivocarlo aquí no da un dato feo — da media competición sincronizada.

**Lo que un fallo hace, y lo que no hace.** Deshace lo de **esta** pasada. **No borra nada** de lo que había:
el `rollback` devuelve el *schema* al estado anterior, competición incluida, y `last_synced_at` se queda como
estaba. Comprobado contra Postgres real, no deducido.

**Consecuencia asumida.** La competición se lee **dos veces**, una por ámbito. Es un `SELECT` por PK y evita
mantener viva una transacción durante la latencia de un tercero; el intercambio es evidente.

### D-86 · El recorrido de la ingesta no se detiene en el primer fallo

> ### ⚠️ Enmienda del 2026-09-12 · «se continúa **y** se apunta» no se cumplía cuando la que falla es la base
>
> **La decisión se sostiene; lo que era falso es que sus dos mitades fueran inseparables por construcción.** Lo
> midió el bloque `A-3` del plan de auditoría (H-23), parando el contenedor de Postgres a mitad de recorrido
> con tres competiciones:
>
> | | Lo que esta entrada prometía | Lo medido con la base caída |
> |---|---|---|
> | Se continúa | sí | **sí** — las tres se intentaron |
> | Se apunta | una fila por competición | **una fila en total**, la de la que fue bien |
>
> La razón es de forma y no de descuido: el **tercer ámbito de [D-83]** —el que escribe la constancia— usa
> **el mismo recurso que acaba de fallar**. Cuando lo que se rompe es la base, la red de seguridad está hecha
> del material que se rompió, y `IngestCalendar` se traga ese segundo fallo a propósito (*"manda el error
> original"*). Así que el recorrido seguía adelante haciendo justo lo que esta entrada declara inseguro:
> continuar **sin** dejar constancia.
>
> **Lo que cambia, y es la condición que ya estaba escrita aquí, ahora hecha cumplir.** El recorrido continúa
> ante un fallo **de datos** —una coordenada equivocada, una restricción violada, una invariante— y **se detiene**
> ante un fallo de la base. La distinción no se hace clasificando el error, sino **preguntándole a la base si
> sigue ahí** después de cada fallo: un `PSQLError` de conexión, un *pool* agotado y un relevo del *pooler*
> (§6.4) llegan de formas distintas, y una lista de códigos sería una premisa sobre un sistema ajeno — lo que
> [D-84] enseñó a no heredar. La sonda cuesta una consulta y **solo en el camino de error**.
>
> **Y se detiene también el recorrido de los clubes que faltan**, porque el aislamiento por competición lo
> hereda el club a través de su *schema*, pero el *pool*, la conexión y el Postgres son **uno solo** (§6.4):
> una caída no está aislada por club, y probar con el siguiente no es resiliencia, son N recorridos que tampoco
> van a poder apuntar nada.
>
> **Lo que no se pierde al parar:** las competiciones que no se llegaron a intentar **no han movido su
> `last_synced_at`**, así que entran enteras en el disparo siguiente. Parar no aplaza trabajo, solo deja de
> hacerlo a ciegas.
>
> **Lo que queda como riesgo aceptado, y conviene que esté escrito:** la constancia de [D-85] vale *"mientras la
> base responda"*. Con la base caída, la única señal que sobrevive es el **código de salida** del comando y su
> informe por consola. Convertir eso en un aviso que alguien lea es la misma decisión de despliegue que el cron
> de §5.6, que sigue pendiente.
>
> **Apostilla del 2026-09-14 · los dos frenos, y quién los vigila.** Esta enmienda dejó **dos**: el de dentro de
> un club —entre competiciones, `report.abortedByInfrastructure`— y el de **entre clubes**. El bloque `A-7` del
> plan de auditoría (H-45) midió que solo el primero tenía testigo: el segundo emparejaba un caso de error
> **entre dos *targets*** y ningún test ejecutaba ni uno de sus dos extremos. La ronda de A-7 cerró el lado que
> lanza; **F6-ter** cerró el que decide, extrayendo la pregunta *"¿este resultado detiene el recorrido?"* como
> regla con nombre (`IngestCommand.stopsTraversal(_:)`). Los dos frenos entran hoy por la misma puerta, que es
> lo que esta entrada venía diciendo de ellos: **son la misma razón contada desde dos sitios**. Lo que sigue sin
> testigo es la línea que llama a la regla, y eso está escrito en Plan §4.1 como borde de la fase.

**Qué hay que decidir.** [D-83] deja la pasada de **una** competición atómica, y F6 la pone dentro de dos
bucles: por competición del club, y por club del plano de control (§4.7). La pregunta que §9.3 dejó abierta
para las migraciones —*«¿qué pasa con los ya migrados cuando el número 30 revienta?»*— se repite aquí, y aquí
sí hay que contestarla, porque este bucle corre solo y cada semana.

**Decisión.** El recorrido **continúa**, y la **unidad de aislamiento es la competición**. Un fallo no aborta
ni el club ni el recorrido: se apunta y se sigue con el siguiente.

**Por qué aquí sí y en las migraciones no está claro.** No es la misma pregunta, aunque lo parezca:

| | Migración a medias (§9.3) | Pasada a medias |
|---|---|---|
| Qué deja | *schemas* a distinta versión de esquema, y **nada que lo diga** | la base **exactamente como estaba** ([D-83]) |
| Qué constancia queda | ninguna, salvo mirar `_fluent_migrations` club a club | una fila en `ingestion_runs` con el motivo ([D-85]) |
| Se arregla | volviendo a lanzar, y hay que saber por dónde iba | **solo** con la pasada siguiente, que es automática |

Es decir: las dos piezas que hacen segura esta decisión **ya estaban puestas** antes de tomarla. Sin la
atomicidad de `D-83` continuar dejaría media competición escrita; sin el registro de `D-85` continuar sería
callarse.

**Lo que decide el coste de equivocarse.** Abortar al primer fallo hace que **una** coordenada equivocada
—de las que [D-84] demuestra que existen y que no dan error— deje sin sincronizar a todo lo que vaya detrás por
orden alfabético. Con un club es molesto; con el recorrido por tenant, un club de una federación aún no
soportada bloquearía a los demás.

**Las dos mitades son inseparables: se continúa *y* se apunta.** Continuar sin apuntar convierte un recorrido
con fallos en uno que parece haber ido bien, y la ingesta **no tiene a nadie delante** (§2.3-b). Por eso el
recorrido devuelve el desenlace de cada competición **y** el comando sale con **código distinto de cero** si
algo falló: es la única señal que ve el cron.

**Lo que esto no es.** No es un reintento. Una competición que falla se vuelve a intentar en la pasada
siguiente, y no antes; construir aquí una cola de reintentos sería adivinar un problema que el registro de
`D-85` todavía no ha demostrado que exista.

---

### D-87 · La cadencia vive fuera del proceso; el código trae un antirrebote

**Qué hay que decidir.** §5.6 fija un **tope semanal** como requisito —por [D-55], que es lo irrecuperable— y
deja el intervalo exacto *"para cuando se escriba el job"*. Que es ahora.

**Decisión.** La cadencia la pone **quien dispara** el comando —un cron, una *scheduled machine*—, y **no hay
temporizador dentro del proceso**. El calendario propuesto: **lunes** (horarios confirmados de la semana
entrante más el resultado de la jornada recién jugada) y **sábado y domingo** (marcadores). De martes a
viernes no hay nada nuevo que traer.

**Por qué no un planificador en el `serve`.** Tres razones, y la tercera es la que decide:

1. Muere con el proceso, y un despliegue en PaaS reinicia sin avisar.
2. No reintenta ni deja constancia de no haber corrido: el fallo es **silencio**, que es el modo de fallo que
   `D-85` existe para combatir.
3. **Ata la ingesta al ciclo de vida del servidor web**, que es justo lo que §2.3-b separa: el adaptador
   primario de la ingesta es un `AsyncCommand` *porque* es un actor de sistema sin petición HTTP detrás.

**Lo que el código sí trae, y no es lo mismo.** Un ***antirrebote*** (`--min-interval-hours`, por defecto 6):
una competición sincronizada con éxito hace menos de eso no se vuelve a pedir. **No es el tope semanal.**
Aquél es un **máximo** entre pasadas y lo hace cumplir el calendario de disparos; esto es un **mínimo** que
hace inofensivo un disparo de más —un reintento del cron, dos disparadores solapados—. Seis horas está muy por
debajo del intervalo más corto de la cadencia propuesta, de modo que **nunca suprime una pasada legítima**.

**Y la competición que nunca se sincronizó entra siempre**, tenga el antirrebote el valor que tenga. Sin esa
excepción, una competición recién dada de alta —el enganche de [D-67], que es F10— se quedaría esperando para
siempre: nunca se sincronizó, así que nunca sería *"vieja"*, así que el cron nunca la tocaría. **Lo encontró
la comprobación de mutación, no un rojo.**

**Consecuencia sobre el tope semanal: sigue sin estar hecho cumplir por el código, y hay que decirlo.** El
requisito de §5.6 es del calendario de disparos. Lo que este diseño sí garantiza es que **el registro permite
comprobarlo a posteriori** — `ingestion_runs` dice cuándo se pasó por última vez.
---

## Modelo de datos

### D-03 · `Team` no lleva identidad de club: se extrae `OpponentClub`

**Contexto.** El diseño previo daba a `Team` los campos `short_name`, `crest_url` e `is_own`. **Ninguno de
los tres es un atributo del equipo**: son del **club**. `Team` mezclaba dos conceptos —*de qué club es* y
*qué equipo de ese club es*— cuando lo suyo es solo lo segundo (`category`, `letter`, `gender`).

**Consecuencias del diseño previo:**

- En equipos **propios**, `short_name`/`crest_url` **duplicaban** los de `Club` en N filas: cambias el escudo
  del club y tus equipos siguen mostrando el viejo.
- En **rivales** era peor: el mismo club rival aparece **una vez por categoría** (tu Infantil juega la liga
  infantil, tu Cadete la cadete, y el club del barrio tiene equipo en casi todas). Corregir una errata del
  proveedor obligaba a repetir el `PATCH` en una fila por categoría.

**Decisión.** Entidad `OpponentClub` (`name`, `short_name`, `crest_key?`) y `Team.opponent_club_id`
**anulable**. `Team` pierde nombre y escudo. **`is_own` desaparece como columna**: es
`opponent_club_id IS NULL`, con lo que se elimina de raíz que bandera y datos se contradigan. El nombre
mostrado se compone en lectura.

**Contrapartida asumida:** una entidad más, un *join* para componer el nombre, y la ingesta debe separar el
texto libre del proveedor ("C.D. RIVAL 'B'") en club + letra. A cambio, la corrección manual se hace **en un
solo sitio**, que es donde hacía falta.

**Confirmación independiente:** la propia API pone el escudo bajo `/pnfg/pimg/Clubes/…` y usa un id de club
distinto del de equipo ([Anexo RFFM §F.3] y [Anexo RFFM §F.4]).

---

### D-04 · `Goal` denormaliza equipo que marca y equipo que encaja

**Contexto.** Con solo `team_id` (quién marca), saber si un gol es **recibido** por un equipo dado exige un
*join* a `Match` para averiguar quién era el rival.

**Alternativa descartada:** un booleano `a_favor`/`en_contra`. Solo funciona con una perspectiva fija (p. ej.
"el equipo propio") y **se rompe si dos equipos propios del mismo club se enfrentan**.

**Decisión.** `Goal` guarda **dos** FKs a `Team` —`scoring_team_id` y `conceding_team_id`— copiadas del
`Match` al crear el gol. Goles a favor = `WHERE scoring_team_id = :id`; en contra =
`WHERE conceding_team_id = :id`. Ambas **directas e indexadas, sin join**.

**Contrapartida asumida:** hay que mantener ambos campos consistentes con el `Match` al escribir — lo hace la
capa de aplicación, nunca el usuario.

**Además:** todos los campos de clasificación del gol (`zone`, `side`, `body_part`, `play_type`, `assisted`)
son **opcionales**: reflejan entrada manual parcial, no todos los goles llevan desglose completo.

---

### D-05 · `Player` lleva `season_id`: una fila por jugador, equipo y temporada

**La pregunta era** si `Player` debía ser una **identidad estable** que persiste entre temporadas (un mismo
registro que se traslada de equipo cada año, con una tabla de "registro por temporada" aparte) o si cada
temporada genera directamente una fila nueva.

**Decisión: lo segundo.** `Player` lleva `season_id` además de `team_id` → **una fila = un jugador en un
equipo en una temporada**. Quien sube de categoría, cambia de equipo o continúa al año siguiente es,
simplemente, **otra fila**, sin vínculo formal entre ellas.

**Por qué:** encaja con la introducción manual (la plantilla se da de alta cada temporada) y con las
pantallas, que todas navegan con selector de temporada.

**Contrapartida asumida:** no hay identidad "persona" estable entre filas. Si algún día hiciera falta un
total de carrera multi-temporada, sería una extensión posterior.

---

### D-06 · Doble identificador: UUID interno **y** id externo de federación

**Decisión.** Las entidades con contrapartida federativa tienen **dos** identificadores, y no son
intercambiables:

| Entidad | PK interna | Identificador externo |
|---------|-----------|------------------------|
| `Season` | `id` (UUID) | `federation_season_id` |
| `Competition` | `id` (UUID) | `federation_competition_id` + `federation_group_id` |
| `Team` | `id` (UUID) | `federation_team_id` (`codigo_equipo`) |
| `OpponentClub` | `id` (UUID) | `federation_club_id` (del nombre del fichero del escudo) |

**Regla dura:** el identificador externo **nunca** es PK, **nunca** FK y **nunca** participa en un `JOIN`
interno. Dentro del *schema* se une siempre por UUID. Sirve exclusivamente para que la ingesta **reconozca**
a qué fila corresponde lo que llega de fuera.

**Y el prefijo `federation_` es la marca de esa regla, no un adorno: se lee al revés.** Una columna que lo
lleva es texto de la federación; una FK interna **no lo lleva nunca**, *aunque apunte a una entidad que sí
tenga el suyo*. El caso que lo enseña está en la misma tabla:

| Columna | Qué es | ¿Prefijo? |
|---|---|---|
| `teams.federation_team_id` | el `codigo_equipo` — **texto de ellos**, nunca se une | **sí** |
| `teams.opponent_club_id` | **UUID nuestro**, FK a `opponent_clubs`, se une siempre | **no** |
| `opponent_clubs.federation_club_id` | cómo llama la federación a **ese** club | **sí** |

Renombrar la de en medio a `federation_opponent_club_id` es la tentación natural —las tres hablan del mismo
club rival— y sería **exactamente al revés**: diría *"texto de la federación"* de un UUID que es FK, y encima
chocaría de nombre con la de abajo, que sí lo es. Dos columnas con el mismo prefijo significando cosas
opuestas es lo que este prefijo existe para impedir.

**Corolario para el sufijo `_id`, que sí es ambiguo y se asume:** en `federation_*_id` el `_id` es *"así lo
llaman ellos"*; en el resto es *"apunta a esa fila"*. Se deja así porque **es el prefijo el que desambigua**,
y renombrarlos a `_code` costaría seis columnas, los dos anexos, el *spec* y la cadena de emparejamiento a
cambio de lo que esta regla ya dice.

**Por qué importa:** si la Federación cambiara su numeración, o si un endpoint dejara de traer un código, el
modelo **sigue en pie** — se degradaría la calidad del emparejamiento, no la integridad de los datos.

**Evidencia de granularidad** (qué identifica cada código): [Anexo de la Federación §F.3](./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md).

---

### D-07 · La modalidad es dominio, no integración — y entra en la clave de `Team`

**Contexto.** La URL del calendario lleva `tipojuego`, con cinco valores cerrados (fútbol-11, -7, -5, sala,
playa). La tentación era tratarlo como un dato más de integración, junto a los ids opacos.

**Por qué no, argumento débil (estilo):** la modalidad **significa lo mismo en cualquier federación**; el
código `1` no. Es el mismo criterio de "portar" que separa `age_category` de `federation_competition_id`.

**Por qué no, argumento decisivo (corrección):** sin ella, la unicidad
`Team(opponent_club_id, category, letter, gender)` hace **colisionar** al "Infantil A masculino" de
fútbol-11 con el de fútbol-sala del mismo club, que son **equipos distintos** —distinta competición,
distinto `codigo_equipo`—. Un club con equipos en dos modalidades **no se podía representar**.

**Decisión.** Enumerado de dominio `modality` en `Competition` y `Team`; `modality` **entra en la clave
única** de `Team`. El código `tipojuego` **no se almacena en ninguna tabla**: se codifica al llamar, con el
mapa del catálogo de federaciones ([D-17]). La validación se amplía: un equipo solo participa en
competiciones de **su edad y su modalidad**.

---

### D-08 · División: tres campos explícitos en vez de `category_label`

**Contexto.** Al ver que un mismo equipo juega en divisiones distintas en temporadas distintas, surgió la
duda de si faltaba modelar la **división**.

**Respuesta:** `Team` **no la necesita** —y no debe tenerla—. La división es atributo de **dónde compite**,
no de **quién es**: un equipo que asciende sigue siendo el mismo, y el cambio ya queda registrado en que sus
**partidos** son de otra `Competition`. Lo confirma la evidencia: el mismo `codigo_equipo` en dos
divisiones ([Anexo RFFM §F.3]).

**El problema real era otro y más peligroso:** `Competition` tenía un campo **`category_label`** que en el
ejemplo valía "Honor" —una **división**— mientras `Team.category` significa **categoría de edad**. Dos cosas
distintas con el mismo nombre en el mismo modelo: una trampa garantizada.

**Decisión.** Separar en tres campos explícitos: **`age_category`** (enumerado, el mismo que
`Team.category`), **`division_label`** y **`group_label`**.

**Beneficio adicional:** al ser `age_category` un enumerado y no texto libre, se puede **validar** que un
equipo solo participe en competiciones de su edad — imposible con una etiqueta libre.

**`division_label` se deja como texto libre a propósito:** los nombres varían por federación y por categoría
("Primera", "Preferente", "Honor", "Autonómica"…) y no forman un enumerado cerrado que podamos fijar hoy.
Lo mismo vale para `group_label` ("Grupo 1", "Grupo Único").

---

### D-09 · Goleadores de la liga: se ingieren, no se calculan

**Contexto.** La pantalla "LIGA" muestra el ranking de goleadores de toda la competición, incluidos jugadores
rivales — de los que **no tenemos plantilla**.

**Alternativa descartada:** modelar rosters y goles de rivales para poder calcularlo. Coste desproporcionado
y datos que nadie va a introducir a mano.

**Decisión.** Los provee el propietario de la liga vía API y se almacenan en `LeagueScorer`, **solo lectura**
y **no ligada a `Player`**. La vista derivada correspondiente lee de esta tabla, **no** de `Goal`.

**Enmendada por [D-157]** (2026-12-04, rebanada 10): las filas del ranking se reconocen como jugadores del club
por un puerto del conector de cada federación; la RFFM, por su código.

---

### D-10 · Sanción por amarillas: tramos configurables por competición

**Decisión.** `CompetitionSanctionBracket` (`seq`, `yellow_from`, `yellow_to`) por competición — p. ej.
`0-5, 6-10, 11-13, 14-16…`. Sanción al alcanzar el `yellow_to` del tramo; "amarillas pendientes" = distancia
al siguiente umbral; reinicio de ciclo tras cumplir. Las **rojas** provocan sanción directa.

**Por qué configurable:** la regla varía por competición y por federación; codificarla sería garantizar que
está mal en algún caso.

**Nota:** al ser una tabla normal ligada a `competition_id`, una competición sin tramos simplemente no tiene
filas — nada que forzar en el esquema.

**Concretada por [D-154] y [D-155]** (2026-12-04, rebanada 10): la sanción la apunta el club desde un aviso, ligada a
su tarjeta; cada aviso propone 1 partido, el reinicio del ciclo es pasar al tramo siguiente, y pasado el último se
repite su anchura.

---

### D-11 · Zona de gol: partición exclusiva de tres valores

**Decisión.** `area_chica`, `area_penalti`, `fuera_area`, como **partición exclusiva**: cada gol tiene
exactamente una zona (o ninguna, porque el campo es opcional, [D-04]).

**Nota sobre los mockups:** los números de las pantallas de Stitch son **ilustrativos** y no siempre cuadran
entre sí (desgloses que no suman el total). El modelo trata cada dimensión de gol como atributo
independiente; no se intenta reproducir esa aritmética.

---

### D-12 · Copas y otras competiciones: sin entidades nuevas

**Decisión.** Una copa es, sencillamente, otra `Competition` dentro de la misma `Season`, con sus propias
`Round`/`Match`. **No hace falta ninguna entidad nueva.**

`StandingRow`, `LeagueScorer` y `CompetitionSanctionBracket` son tablas ligadas a `competition_id`: si una
copa de eliminatorias no tiene clasificación, no tendrá filas ahí. Los formatos de ronda (ida/vuelta,
eliminación directa) son variaciones de **cómo se generan y leen** `Round`/`Match`, no del modelo.

---

### D-13 · "Primer Equipo" y filiales: `category=senior` + `letter`

**Contexto.** Duda sobre los nombres de equipo que no siguen literalmente "categoría + letra".

**Decisión.** Se cubren con `category=senior`: **"Primer Equipo"** = `senior` + `letter` "A" (o sin letra);
**filial** = `senior` + `letter` "B". **No hace falta un campo de nombre especial.**

---

### D-14 · Minutos jugados: se registran, pero opcionales

**Decisión.** `Appearance.minutes?`, entrada manual y **no obligatoria** para contar una convocatoria o
participación. Registrarlo siempre exigiría una disciplina de datos que un club pequeño no va a sostener.

---

### D-15 · `StandingRow` agnóstica a la fuente; el *fallback* es cálculo, no formulario

**Contexto.** No todos los propietarios de liga publican clasificación por jornada.

**Decisión (modelo).** `StandingRow` es **agnóstica a la fuente**: vale igual ingerida que calculada. **No
cambia el modelo**; es tarea de la capa de ingesta.

**Decisión (contrato), posterior.** El *fallback* se resuelve como **cálculo propio desde `Match`**, no como
formulario en el backoffice. Así la tabla conserva **un único escritor** y no aparece la única casilla con
dos dueños en la matriz de propiedad ([D-21]).

---

### D-27 · `Participation` se elimina: la composición de la liga es derivada, no un hecho

**Problema.** El modelo llevaba una tabla pivote `Participation` (`competition_id`, `team_id`) para la N:N
`Competition`↔`Team`. Al revisar el modelo ya cerrado se constató que **ningún `participation_id` aparece en
ninguna parte**: no hay endpoint, ni DTO, ni campo en el spec OpenAPI que la referencie. Su único consumidor
era el filtro `?seasonId=` de `GET /v1/teams`.

**Por qué no era solo "código muerto".** La tabla no aportaba **ninguna información**:

1. **No tenía atributos propios.** Solo las dos FK. La única columna que la habría justificado —el
   `codigo_equipo`— se le negó explícitamente al comprobar que es **estable entre temporadas** y por tanto
   pertenece a `Team` ([Anexo RFFM §F.3]).

   > **Enmendado por [D-101].** El código es estable para la **federación** (es su plaza en una división), no
   > para el equipo del club: el «Juvenil A» puede llevar un código distinto cada temporada. Ha vuelto a una
   > tabla de inscripción, pero no a este pivote: a `team_registrations` ([D-68]), que sí tiene datos propios.
2. **La ingesta descubre los equipos *desde* el calendario** (§3.7). Un equipo entra en el sistema porque
   aparece en un `Match`; no hay ninguna otra puerta. Así que `Participation` no podía contener una sola fila
   que `Match` no implicara ya: era un **índice de `Match`** mantenido a mano, con el coste de consistencia
   que eso conlleva y sin la garantía que da un índice de verdad.
3. **Había una segunda derivación equivalente** en `StandingRow` (`competition_id`, `team_id`), lo que
   confirma que el dato ya estaba dos veces antes de contar la tabla pivote.

**Alternativa descartada:** conservarla como **caché materializada** de la consulta. Se rechaza porque el
volumen no lo pide —una competición son ~20 equipos, y `GET /v1/teams` no está paginado por ser una colección
pequeña por club (§5.3)— y porque introduciría un segundo escritor que mantener sincronizado con `Match` en
cada sincronización, justo el tipo de deriva que [D-18] intenta evitar.

**Decisión.** Se elimina la entidad, su tabla, su `ParticipationRecord`, su migración y el `@Siblings` de
Fluent. La composición de la competición pasa a **vista derivada** (§3.4), como el rendimiento de equipo o los
goleadores: `DISTINCT` de `home_team_id` ∪ `away_team_id` sobre los `Match` de la competición, servida por
puerto de lectura (§4.5). Se añaden los índices compuestos `Match`(`competition_id`, `home_team_id`) y
(`competition_id`, `away_team_id`) que la sostienen (§4.6).

**Consecuencias que se reubican:**

- **La validación de [D-07]** —"un equipo solo compite en competiciones de su edad y su modalidad"— se
  aplicaba al insertar la `Participation`. Pasa a aplicarse **al insertar el `Match`**, que es donde equipo y
  competición se encuentran de verdad. No se pierde: cambia de sitio a uno mejor.
- **La redacción de [D-08]** ("su `Participation` apunta a otra `Competition`") se reformula sobre `Match`.
  El argumento —la división es atributo de *dónde compite*, no de *quién es*— queda intacto.
- **La decisión abierta de §4.2** sobre qué contiene `Competition` pierde una de sus tres patas.

**Lo que se asume a cambio.** Un equipo **inscrito pero sin calendario publicado** no aparecería como
participante. Pero hoy tampoco existiría como fila: la ingesta no tendría de dónde crearlo. No es una
regresión, es la misma limitación sin una tabla que aparentara cubrirla. Si alguna federación llegara a
exponer un endpoint de **inscripciones** independiente del calendario, eso sería una entidad **nueva y con
datos propios** (fecha de inscripción, estado, plaza), no la resurrección de este pivote vacío.

> **Ampliado por [D-68].** La cláusula de salida de arriba se ha aplicado, aunque no por donde se esperaba.
> Con [D-66] el club crea sus equipos **antes** de que exista calendario, así que «hoy tampoco existiría
> como fila» deja de ser cierto. La tabla que entra **no es** `Participation`: no deriva de `Match` y solo
> cubre **equipos propios**. La composición de la competición **sigue siendo derivada**, que era el fondo
> de esta decisión.

---

### D-28 · La temporada no se propaga: `season_id` solo donde es identidad, no atajo

**La pregunta era** si `season_id` debía bajar al resto de entidades del árbol —`Round`, `Match`,
`StandingRow`, `Goal`, `Card`, `Appearance`, incluso `Team`—, dado que `Player` ya lo lleva ([D-05]) y que
**todas** las pantallas navegan con selector de temporada (§3.6).

**Por qué la premisa engaña.** En `Player`, la temporada **no es denormalización: es identidad**. Una fila
*es* "un jugador en un equipo en una temporada", y como `Team` deliberadamente **no** tiene temporada (§3.2),
no existe ningún otro camino desde `Player` hasta `Season`: la columna es la **única** fuente. En `Round` o
`Match` sería lo contrario —un atajo derivable a **un salto** desde `Competition.season_id`—, así que [D-05]
no sirve de precedente. Tratar los dos casos como uno es justo lo que lleva a esparcir la columna por todo el
esquema.

**Decisión: no se propaga.** El árbol se recorre por sus FK. Entidad a entidad:

| Entidad | Veredicto | Razón |
|---------|-----------|-------|
| `Player` | **la lleva** (ya) | Identidad, no atajo — no hay otro camino ([D-05]) |
| `Team`, `OpponentClub` | **sería un error** | Son **estables entre temporadas** a propósito (§3.2): "Infantil A" es la misma entidad año tras año. Una columna ahí obligaría a duplicar filas por temporada y rompería el filtro `?seasonId=`, que es una **derivación por participación** ([D-27]) |
| `Goal`, `Card`, `Appearance` | **innecesaria** | Se consultan siempre vía `Player` o vía `Match`; y como `Player` ya es por temporada, **un `player_id` ya fija la temporada**. La estadística de jugador (§3.4) sale sin tocar `Season` |
| `Round`, `Match`, `StandingRow` | **defendible, pero no** | Ahorraría **un** *join* indexado contra `Competition`, tabla diminuta (una decena de filas por temporada) |

> **Enmendado por [D-101].** La razón de la fila `Team` se queda —el equipo no lleva `season_id`—, pero el
> código de la federación ya no vive en él: es de la inscripción del equipo en cada competición.
>
> **Enmendado por [D-104].** Solo para el **rival**: su letra y su código son los de una temporada, así que
> lleva `season_id` como identidad, no como atajo. El equipo propio sigue sin temporada.

**Por qué el último caso no es [D-04].** Allí se denormalizaron los `team_id` de `Goal` porque el *join* era
contra la tabla **grande** y estaba en el camino caliente de **todas** las consultas de desglose. Aquí el
*join* es contra la tabla más pequeña del modelo. El criterio de [D-04] no se extiende por analogía de forma:
se extiende por volumen y frecuencia, y aquí no se cumplen.

**Alternativa descartada: columna plana en cada tabla para simplificar el purgado de temporada** ([D-24]).
No hace falta: con las FK en cascada el subárbol se recorre solo. El `?cascade=true` no era un argumento a
favor, sino una intuición sin coste real detrás.

**Regla que queda, para cuando vuelva a plantearse.** Toda columna denormalizada tiene un **problema de
escritor**: `Match` lo escribe la ingesta, que tendría que fijar `season_id` sin que nada garantice que jamás
contradiga a `Competition.season_id` — la deriva que [D-18] evita en integración, reintroducida en el esquema.
De ahí el criterio: **denormaliza solo si puedes hacer la deriva estructuralmente imposible.** En Postgres eso
se consigue con FK compuesta, no con disciplina en el código:

```sql
ALTER TABLE competitions ADD UNIQUE (id, season_id);
ALTER TABLE matches ADD FOREIGN KEY (competition_id, season_id)
  REFERENCES competitions (id, season_id);
```

Si la respuesta a "¿cómo evitas la deriva?" es "lo copiamos con cuidado en la capa de aplicación", la
denormalización no está justificada.

**Y si el *join* llegara a molestar,** la salida no es la columna sino un **modelo de lectura** (§4.5,
CQRS-lite), que el LLD ya prevé y que tiene una ventaja decisiva: **una vista no puede desviarse; una columna
copiada sí**.

**Lo que se asume a cambio.** Las consultas por temporada sobre `Round`, `Match` y `StandingRow` llevan un
*join* a `Competition`. Se acepta a cambio de que la temporada tenga **un solo lugar donde vive** por cada
camino del árbol.

---

### D-30 · El calendario nace provisional: fecha y hora separadas, confirmación derivada

**El hecho de dominio que lo motiva.** Un calendario federado **no se publica cerrado**. Al arrancar la
temporada, la federación reparte los partidos por jornadas con una **fecha por defecto —el sábado— y sin
hora**; el horario real de cada jornada se fija el **domingo anterior, al cierre**, y ahí la fecha puede
además desplazarse a domingo. Es decir: durante la mayor parte de su vida, un partido tiene una fecha que es
una **conjetura del propio proveedor** y ninguna hora.

**Lo que había.** `Match.kickoff_at`, un `timestamptz` único, heredado de modelar el partido como si su
fecha-hora fuese un dato cerrado desde el principio. Con la observación de arriba, ese campo solo puede
guardar una de dos mentiras: un `00:00` de relleno indistinguible de la medianoche real, o un `NULL` que se
lleva por delante también la fecha —que sí se conoce y sí hay que pintar—.

**Alternativas consideradas:**

| Opción | Por qué se descarta |
|--------|---------------------|
| `kickoff_at` + `kickoff_time_known` (bool almacenado) | Resuelve la ambigüedad, pero el `00:00` sigue ahí y la bandera **puede contradecirlo**: nada impide `known = true` sobre un timestamp de relleno. Una columna más, un `CHECK` más y dos campos que hay que leer juntos para entender uno |
| `kickoff_at` anulable, a secas | Pierde la fecha, que es justamente lo que la app necesita para ordenar el calendario y pintar "18 MAY · VS" |
| `schedule_status` como enumerado (`provisional`/`confirmado`) | El estado **no aporta información nueva**: es exactamente "¿hay hora?". Almacenarlo crea un segundo escritor que puede desviarse del dato que describe — la deriva que [D-18] evita en integración |

**Decisión.** Dos columnas: **`match_date`** (obligatoria) y **`kickoff_time`** (anulable). La confirmación
se **deriva en lectura** (`is_kickoff_confirmed` = hay hora), como `Season.isCurrent`, `Team.isOwn` o
`Round.isCurrent`. En el dominio se encapsulan en el VO `Kickoff` (§4.1) para que la regla viva en un sitio y
no la reimplemente cada consumidor.

**El matiz que da nombre al campo: confirmado no es inmutable.** Que la federación haya publicado franja no
significa que el partido no se mueva — una inundación, un campo inutilizable o cualquier causa mayor lo
aplaza o lo reprograma, y el horario puede **volver a provisional**. Por eso:

- `match_date` y `kickoff_time` son **campos volátiles** en la política de *upsert* (§3.7): la sincronización
  los pisa **siempre**, también los ya confirmados. Tratarlos como "semilla" —escribir solo en el INSERT—
  habría congelado el calendario en su versión provisional, que es el peor resultado posible.
- El derivado se llama `isKickoffConfirmed` y **no** `isKickoffFinal`. La diferencia no es cosmética: un
  cliente que leyera "final" cachearía el horario, y un cliente que lee "confirmado" sabe que su copia
  caduca en la siguiente sincronización.
- Como `Match` no tiene `PATCH` ([D-21]), **nadie puede corregirlo a mano**: el único camino de vuelta es la
  ingesta. Es coherente con la regla del BFF, pero conviene tenerlo presente — si la federación se equivoca
  en un horario, la app se equivoca con ella hasta la siguiente pasada.

**Consecuencia fuera del modelo.** El hito semanal (domingo al cierre) **ancla la cadencia de
sincronización** (§5.6): el mínimo es una pasada el lunes, y el intervalo no puede superar la semana o la app
mostraría horarios provisionales de partidos ya jugados. Es la primera pieza concreta del contrato de ingesta
que no dependía de observar una muestra nueva.

**Lo que se asume a cambio.** Ordenar el calendario es ordenar por **dos columnas** con `NULLS LAST`, no por
una (§5.1), y el cliente lee dos campos donde antes leía uno. A cambio, el modelo no guarda ni un solo valor
inventado.

---

### D-31 · `federation_match_id` se modela, pero la ingesta no puede depender de él

> ### ⚠️ Enmienda del 2026-09-04 · la premisa sobre la FCF era falsa, y la decisión se sostiene igual
>
> Lo encontró el bloque `A-1` del [plan de auditoría](../backend/Plan%20de%20auditor%C3%ADa-001.md), como
> hallazgo **H-12**. Esta entrada dice que **la FCF no tiene identificador de partido en absoluto**, citando
> [Anexo FCF §C.3]. **Esa sección describe el sitio antiguo y está obsoleta desde [D-74].** La web nueva
> publica `CODACTA` en **240 de 240** partidos del volcado, no vacío y **único** —y, como señala
> [Anexo FCF §C.10.4], *"se llama igual que en la RFFM"*—.
>
> **La decisión de abajo se mantiene entera, y su razón mejora.** `federation_match_id` sigue siendo anulable,
> pero ya no porque *"una de las dos federaciones no lo tenga"* —las dos lo tienen— sino por lo que esta misma
> entrada ya decía en la frase siguiente y que se quedó en segundo plano: **es un campo de un proveedor y no
> del contrato genérico de federación**, y *"la clave puede faltar **dentro** de la propia RFFM en respuestas
> parciales"*. Ese argumento no dependía de Cataluña y sigue en pie. Es el mismo trato que [D-56] recibió en
> [D-75]: la regla aguanta, lo que hay que citar para defenderla cambia.
>
> **Lo que sí se mueve, y es la parte útil.** El **paso 2 de la cadena de partidos** —las coordenadas
> `(round_id, home_team_id, away_team_id)`— se justificaba como *"el camino normal en la FCF"*. No lo es: es
> **red de seguridad para las dos**, y el caso que de verdad lo cobra es el que esta entrada ya nombraba —*"la
> federación reubica un partido en otra jornada"*— más la respuesta parcial. Que el paso 1 resuelva en las dos
> federaciones **no lo vuelve código muerto**: lo vuelve lo que [D-78] describe, un escalón que espera a que
> el anterior no resuelva.
>
> El texto de abajo se conserva sin tocar: esto es una bitácora, se anota encima y no se reescribe ([D-26]).

**El punto de partida.** Las cuatro muestras del objeto de partido traen `codacta`, el identificador del acta
([Anexo RFFM §F.2]), y el anexo lo tenía anotado como "candidato natural a clave externa de
`Match`, no modelado aún". Al escribir el contrato de `Match` toca resolverlo.

**Por qué modelarlo.** El *upsert* de la ingesta necesita reconocer un partido ya visto. Sin identificador
externo, la única clave son las **coordenadas** (jornada, local, visitante) — y [D-30] acaba de establecer
que **la fecha se mueve cada semana**, así que cualquier emparejamiento que la incluyera duplicaría partidos
sistemáticamente. Un identificador estable del proveedor es exactamente lo que [D-06] previó para este caso.

**Por qué no puede ser obligatorio, y ahora está confirmado.** `codacta` es un campo **de la RFFM**, no del
contrato genérico de "federación". El catálogo en código ([D-17]) ya soporta dos proveedores que **difieren
en capacidades** ([D-55]), y la observación posterior lo zanjó: **la FCF no tiene identificador de partido
en absoluto** ([Anexo FCF §C.3]) — hay que emparejar por *(temporada, competición, grupo, jornada, local,
visitante)*. Dar por hecho que todos publican un identificador de acta sería repetir el error que [D-29]
corrigió: elevar una particularidad de un proveedor a
invariante del modelo. Además, la clave puede faltar **dentro** de la propia RFFM en respuestas parciales.

**Decisión.** `Match.federation_match_id`, **anulable**, único (con `NULL` que no comparan iguales, §3.5),
propiedad de la ingesta, `readOnly` en el DTO — mismo trato que `federation_team_id` y `federation_club_id`.
Y una **cadena de emparejamiento de dos pasos** (§3.7): el identificador si viene; si no, las coordenadas
(`round_id`, `home_team_id`, `away_team_id`), que pasan a ser **índice único** para poder serlo de verdad.

**En qué se diferencia de la cadena de equipos, y por qué importa.** La de equipos tiene un tercer escalón
—"alta nueva marcada para revisión manual"— porque su segundo paso, el nombre normalizado, es **inexacto**.
Aquí no hace falta: el segundo paso son FK internas ya resueltas —cuando se llega al partido, sus equipos ya
están emparejados—, así que **siempre existe y siempre es exacto**. La degradación no pierde fiabilidad,
solo robustez ante un cambio de jornada por parte de la federación.

**Alternativa descartada: no modelarlo y emparejar solo por coordenadas.** Es más simple y funcionaría el
99 % de las veces, pero deja el sistema sin defensa ante el caso que sí ocurre —la federación reubica un
partido en otra jornada—, que crearía un duplicado sin forma de detectarlo. Modelar el campo cuesta una
columna anulable; no modelarlo cuesta una operación de fusión que aún no existe (§9).

**Alternativa descartada: exponerlo como capacidad del catálogo**, al estilo de
`federationProvidesRoundStandings` ([D-29]). Se rechaza porque **no tiene consecuencia visible para el cliente**:
que el emparejamiento use una clave u otra no cambia nada de lo que la app pinta. La capacidad de
clasificación sí se expone porque el usuario ve la diferencia (oficial vs calculada). Este queda como
detalle del adaptador.

**Lo que se asume a cambio.** Dos caminos de emparejamiento que mantener y probar en vez de uno, y un campo
que en algunas federaciones estará siempre vacío.

---

### D-33 · `previous_position` se almacena: la fila entera ya es un *snapshot*

**La objeción de partida es legítima.** `StandingRow.previous_position` —la columna PREV del mockup— es la
posición de ese mismo equipo en la jornada anterior, y esa fila está en la misma tabla. Según la regla que
fijó [D-28], **denormaliza solo si puedes hacer la deriva estructuralmente imposible**, y aquí no se puede:
nada en el esquema impide que el PREV de la jornada 22 contradiga al `position` de la jornada 21.

**Por qué la regla no aplica, aunque lo parezca.** [D-28] protege **tablas de hechos** de una copia que puede
desviarse de su origen. `StandingRow` no es una tabla de hechos: es un ***snapshot* derivado de principio a
fin**. `played`, `won`, `drawn`, `lost`, `goals_for`, `goals_against` y `points` **también** salen de `Match`
—de hecho, cuando la federación no publica clasificación, la calculamos entera desde ahí ([D-15])—. Si se
aceptan esas siete columnas derivadas, singularizar la octava por ser derivable **de la propia tabla** en vez
de otra es una distinción sin diferencia. La pregunta correcta no es "¿es derivable?" —lo es todo—, sino
"¿qué escritor la produce?", y la respuesta es **uno solo**: la ingesta.

**El argumento que cierra la discusión: el alta a mitad de temporada.** Un club puede dar de alta una
competición en **marzo**. La ingesta trae entonces el calendario y la clasificación desde ese punto, y la
jornada 22 es **la primera fila que existe**. Derivar el PREV exigiría una fila de la jornada 21 que
**nunca se va a ingerir**. Y el modo de fallo es el peor posible: si además faltara una jornada intermedia,
la derivación cogería la 20 creyéndola la 21 y **mentiría sin avisar** — un dato incorrecto es peor que un
dato ausente.

**Alternativas descartadas:**

| Opción | Por qué se descarta |
|--------|---------------------|
| Derivar de la jornada N−1 | El caso del alta a mitad de temporada la deja sin datos, y un hueco en la cadena la hace mentir en silencio |
| Derivarla y *cachearla* | Dos escritores para la misma columna, que es exactamente lo que se quería evitar |
| No exponer PREV | El mockup la pinta: es información real de la pantalla de clasificación, no un adorno |

**Decisión.** Columna `previous_position`, **anulable**. Nula en la primera jornada de una competición y en
la primera jornada ingerida de un alta tardía; el cliente pinta "–", que es lo que ya hace el mockup. Cuando
la federación la publica, se ingiere; cuando la clasificación se calcula ([D-15]), sale gratis de calcular
las jornadas en orden.

**Lo que se asume a cambio.** Una columna que en teoría podría contradecir a la fila de al lado. Se acepta
porque el único escritor es la ingesta y porque la alternativa —una derivación que falla justo en el caso de
negocio real (alta a mitad de temporada)— es peor.

---

### D-35 · La foto del jugador es una clave de Storage, no una URL — y entra saneada por la API

**El modelo la traía mal desde el primer borrador.** §3.2 declaraba `Player.photo_url`, mientras que el
escudo del club era `crest_key` — la clave del objeto en Storage, no una dirección ([D-19]). Dos campos con
la misma función y forma opuesta en la misma tabla de entidades.

**La incoherencia no es de estilo.** Un `photo_url` de texto libre significa que la foto **vive donde la haya
puesto quien la pegó**: Google Fotos, WhatsApp, el servidor del club anterior. Y lo que se está alojando ahí
es la **cara de un menor**, en un producto cuya región de despliegue se eligió por el RGPD (ADR). Con la
clave, el fichero está en el Storage del tenant, se borra con él y no lo sirve nadie más.

| Opción | Por qué se descarta |
|--------|---------------------|
| `photo_url` de texto libre | Aloja datos personales de menores fuera del control del producto; el purgado ([D-24]) borra la fila y deja la foto donde estaba |
| Clave + URL pública permanente | Un identificador adivinable expone las fotos de la plantilla a quien no tiene token |
| **Clave + URL firmada de vida corta** | **Elegida** |

**Decisión.** En BD, `photo_key` (anulable). En el contrato, `photoUrl` **derivada y `readOnly`**: el
servidor firma una URL de vida corta al responder. El cliente la usa, no la cachea. Es exactamente el
reparto de [D-19] para el escudo, con un requisito extra —la firma— que allí no hacía falta: un escudo es
público, una foto de un chaval de doce años no.

**Por dónde entra el fichero: `PUT /v1/players/{id}/photo`, y no el `POST`.** La foto la sube un humano
desde su portátil, así que el contrato tiene que recibir un binario en algún sitio. Tres formas posibles:

| Opción | Por qué se descarta |
|--------|---------------------|
| El fichero **dentro del `POST`** (`multipart` con los campos) | La clave del objeto se deriva del `playerId`, que **no existe hasta que el alta responde**; y un fallo a mitad de subida tumbaría el alta entera, obligando a reteclear el formulario. Además **no ahorra el segundo endpoint**: reemplazar la foto de un jugador ya creado lo necesita igual |
| **Subida directa a Storage** con URL prefirmada | Es lo que más ahorra al servidor, y es exactamente lo que **no se puede hacer aquí** — ver abajo |
| **`PUT` a un sub-recurso**, cuerpo en crudo | **Elegida** |

**El argumento que decide no es de arquitectura, es el mismo de la decisión: el EXIF.** Una foto hecha con
un móvil lleva metadatos con la **geolocalización** de dónde se tomó — la de un menor, típicamente su casa
o su campo de entrenamiento. Si el navegador escribe directamente en Storage con una URL prefirmada, ahí
queda el fichero **tal cual**, y la URL firmada lo sirve con sus coordenadas dentro. Habría cerrado la
puerta del alojamiento (que era el problema de partida) dejando abierta la ventana de los metadatos.

Al pasar por la API, el servidor **valida los bytes contra el `Content-Type` declarado** (no la extensión:
un `.pdf` renombrado se rechaza), **recodifica a JPEG**, **redimensiona** al lado que pide la ficha y
**descarta el EXIF**. Escribir en Storage deja de ser transportar un fichero ajeno para ser producir uno
propio.

**Detalles que quedan fijados con ella:** cuerpo `image/jpeg` o `image/png` (los dos formatos que produce
cualquier portátil), tope de **5 MB** (**413** si se supera, **415** si el tipo no está admitido), clave
derivada `players/{playerId}.jpg`, y `DELETE` del mismo sub-recurso para quitarla — porque un `null`
explícito en un campo **derivado** del `PATCH` no significaría nada (mismo criterio que `/ownership`).

**Lo que se asume a cambio.** El binario **pasa por Vapor**, con su coste de memoria y ancho de banda en un
contenedor pequeño (ADR: tope de 20 $/mes). Se acepta porque el volumen es ridículo —~25 fotos por equipo,
subidas una vez por temporada— y porque es el **único punto** donde se puede sanear el fichero. Si algún día
el volumen cambiara, la salida no es la URL prefirmada sino un *worker* de post-proceso; el saneado no es
negociable. Y que el borrado lógico de un jugador ([D-36]) **no borra el objeto**: sigue en Storage hasta el
purgado de temporada ([D-24]), que es coherente con que el borrado sea recuperable.

---

### D-38 · `Absence.active` no es columna: la disponibilidad es una pregunta con fecha

**El modelo lo traía como bandera.** §3.2 declaraba `Absence.active` junto a las tres fechas. Es la cuarta
vez que aparece el mismo patrón —`is_own` ([D-03]), `is_current`, `is_kickoff_confirmed` ([D-30])— y se
resuelve igual: **una columna que puede contradecir a los datos de los que se deduce no debe existir**.

**Decisión.** `active` desaparece de la tabla. `isActive` se **deriva en lectura**: la ausencia está en curso
si **no tiene `actual_return_date`** y **su `start_date` ya llegó**.

**La segunda condición no es un adorno.** Con solo la primera, una baja apuntada por adelantado —"el
sábado empieza a cumplir sanción"— contaría como activa desde el momento de teclearla. Con las dos, **pasa
sola** a activa el día que toca y **sin que nadie la toque**, que es lo mismo que ya hace `Season.isCurrent`.
El precio es que `isActive` **depende del día en que se pregunta**: el Dominio la resuelve con el `Clock`
inyectado (§4.3), no con `Date()`, y por eso es testeable sin I/O (§8.1).

| Opción | Por qué se descarta |
|--------|---------------------|
| Columna `active` mantenida por la aplicación | Se desincroniza en cuanto alguien escribe la fecha de alta por otra vía (una migración, una corrección manual, el purgado) |
| Columna `active` con *trigger* | Segundo escritor para el mismo hecho, y lógica de dominio dentro de la BD |
| **Derivarla de las fechas** | **Elegida** |

**Consecuencia en el contrato:** el filtro `?active=true` de `GET /v1/absences` se resuelve sobre ese mismo
criterio, no sobre una columna indexable. Es una comparación de fechas sobre un conjunto ya acotado por el
ámbito (§5.1), así que no necesita índice propio.

**Y una que se decide aquí para no repetirla:** `PlayerResponse` **no lleva `isAvailable`**. Sería el mismo
dato derivado por segunda vez y con otra consulta; la plantilla pide
`GET /v1/absences?teamId=&seasonId=&active=true` y cruza por `playerId`. Una llamada más para toda la
plantilla, no una por jugador.

**Enmendada por [D-142]** (2026-11-28, rebanada 8): la vuelta real puede ser futura, y la ausencia sigue en curso
hasta ese día. En curso = el inicio ya llegó y no tiene vuelta real o aún no ha llegado.

---

### D-39 · Dos ausencias activas sí, dos del mismo tipo no

**La pregunta.** ¿Puede un jugador tener varias ausencias abiertas a la vez?

**Sí, y el modelo tiene que admitirlo:** lesionado **y** sancionado simultáneamente es un estado real —la
sanción corre mientras se recupera— y son dos periodos con causas, fechas y altas distintas. Colapsarlos en
uno perdería información que la ficha muestra.

**Pero dos del mismo tipo, no.** Dos lesiones abiertas a la vez no son dos lesiones: son una que **nadie
cerró**. El modelo no las distingue —`Absence` no tiene descripción, solo tipo y fechas—, así que la segunda
fila no aporta un hecho nuevo, solo ruido que deja al jugador no disponible para siempre.

**Decisión.** Índice único **parcial**: `UNIQUE (player_id, type) WHERE actual_return_date IS NULL` (§3.5).
→ **409** en el `POST`, y también en el `PATCH` que reabre una baja antigua teniendo otra abierta. Es la
segunda unicidad parcial del modelo, después de la del dorsal ([D-36]), y por el motivo opuesto: allí para
**no contar** filas borradas, aquí para **contar solo** las abiertas.

**Por qué como índice y no como validación en la aplicación:** [D-28] fijó el criterio —una invariante se
lleva al esquema **cuando se puede hacer estructuralmente imposible**—. Esta se puede, así que se hace.

**Lo que se asume a cambio.** El caso raro de dos ausencias solapadas de tipo `otro` (un viaje de estudios
que se cruza con un asunto familiar) queda bloqueado. Si apareciera de verdad, la salida es **un valor nuevo
en el enumerado**, no relajar el índice: un tipo que necesita solaparse consigo mismo es un tipo que en
realidad son dos.

---

### D-41 · La convocatoria que no está no es "no convocado": ausencia de fila ≠ estado

**La pregunta, que parece de detalle y no lo es.** `Appearance.status` tiene un valor `no_convocado`. Si un
jugador de la plantilla **no tiene fila** para un partido, ¿es lo mismo?

**No, y confundirlos rompería la estadística.** `status = no_convocado` es un **hecho** —estaba disponible
y el entrenador no lo llamó— y **cuenta**; que no haya fila significa que **nadie lo apuntó** y **no
cuenta**.

Si la ausencia de fila significara `no_convocado`, un club que se salta tres jornadas —lo normal en fútbol
base— vería a toda su plantilla acumulando "no convocado" sin que nadie lo decidiera: el dato que falta se
convertiría en un juicio sobre el entrenador. Y obligar a crear las ~18 filas de cada partido exigiría una
disciplina que [D-14] ya dio por perdida.

**Decisión.** La lista **devuelve solo las filas registradas**. El cliente que pinte la convocatoria entera
cruza con `GET /v1/players?teamId=&seasonId=` por `playerId`, el mismo cruce que ya hace con las ausencias
([D-38]). La razón es la misma: **el servidor no inventa filas que nadie escribió**.

**Corolario en el borrado.** `DELETE` (lógico) y marcar `no_convocado` **no son intercambiables**, y el
backoffice tendrá los dos gestos cerca — mismo aviso que [D-40] dio para `Absence`. Marcar registra un
hecho; borrar deshace un apunte erróneo y devuelve la fila al estado *sin registrar*.

**Y la relación con `Absence`**, que es la otra confusión posible. Los enumerados se solapan a propósito
(`baja_medica` ~ `lesion`/`enfermedad`) y **ninguno se deriva del otro**: `Absence` es un **periodo** —de
ahí el distintivo NO DISPONIBLE— y `Appearance` un **hecho por partido** —de ahí los recuentos—.

Un lesionado de baja larga genera **una** `Absence` y **tantas** `Appearance` como partidos se pierda.
Derivar lo segundo cruzando fechas se descarta por lo mismo que [D-15] y [D-10]: metería un **segundo
escritor** en una tabla de dominio manual, y encima uno que se equivocaría —una baja puede empezar el sábado
por la tarde y un partido aplazado no se juega el día que dice el calendario—.

**Enmendada por [D-132]** (2026-11-22, un quinto estado) **y por [D-134]** (2026-11-23): sin fila es «no convocado»,
porque el acta se carga sola y deja de haber jornadas sin apuntar; el valor `no_convocado` desaparece.

---

### D-42 · `minutes` solo tiene sentido jugando, y nulo no es cero

**Dos preguntas que van juntas.** ¿Qué son los minutos de quien no fue convocado? ¿Y los de quien jugó pero
nadie cronometró?

**La primera no tiene respuesta buena si el campo es libre.** Un `no_convocado` con `minutes = 0` se lee de
dos maneras —"no jugó" y "jugó cero minutos"— y las dos se cuelan en el promedio con resultados distintos.
La segunda ya la contestó [D-14].

**Decisión.** `minutes` es **válido solo con `status = jugado`**, y **opcional incluso entonces**. Los tres
estados posibles del campo, y lo que significan:

| `status` | `minutes` | Lectura |
|----------|-----------|---------|
| `jugado` | `67` | Jugó 67 minutos |
| `jugado` | `null` | **Jugó, no se apuntó cuánto** |
| cualquier otro | `null` | No jugó |
| cualquier otro | un número | **422** |

En el `PATCH`, bajar de `jugado` a otro estado **exige mandar `minutes: null` en la misma llamada** — el
`null` explícito que ya es la convención del contrato (§5.2). No se limpia solo: un borrado implícito en
cascada dentro de un `PATCH` parcial es justo el tipo de efecto lateral que el cliente no ve venir.

**La consecuencia para quien calcule:** `null` **no es cero**. El promedio de minutos se calcula sobre las
filas con valor, no sobre todas las de `jugado`. Está anotado en el spec, en el campo, porque es el error
que se va a cometer.

**Dónde se valida.** Es la **primera invariante entre campos** del contrato y **no va al spec**: JSON
Schema la expresaría con un `if/then` en el `POST`, pero en el `PATCH` parcial —donde `status` puede no venir
y hay que mirar el valor **almacenado**— no hay forma de escribirla, y un esquema que cubre la mitad de los
casos invita a confiar en él. Va al **dominio**, como **422**. La frontera que queda fijada: **400 es lo que
se juzga mirando solo el cuerpo; 422 es lo que necesita mirar el estado**.

El `CHECK` en BD se pone igualmente —protege de la ingesta y de los *scripts*, [D-28]— pero no sustituye a
la validación de dominio, que es la que sabe decir *cuál* de los dos campos está mal.

---

### D-45 · Una fila es una sanción, no una cartulina: la doble amarilla es *una* roja

**La pregunta.** Un jugador ve amarilla en el minuto 20, segunda amarilla en el 70 y se va expulsado.
¿Cuántas filas de `Card` son?

**La respuesta intuitiva —tres— es la que rompe la cuenta**, y el argumento es de modelo, no de reglamento:
**una fila no sabe apuntar a otra.** Con `amarilla`, `amarilla`, `roja` nada ata esas dos amarillas a esa
roja, así que la cuenta de acumulación ([D-10]) las suma y no deben sumar. Excluirlas exigiría o una FK
entre tarjetas —una entidad que se referencia a sí misma para decir "esta canceló a aquella"— o una consulta
que reste por partido, que es una regla implícita que alguien olvidará. La otra alternativa, un tercer valor
`doble_amarilla`, obliga a toda consulta de "¿expulsado?" a recordar dos valores para siempre.

**Decisión.** `type` tiene **dos valores** y la doble amarilla es una `roja` con **`is_second_yellow =
true`**; las amarillas que la causaron **no se registran ni acumulan**. Consecuencias:

- Acumulación = `COUNT(*) WHERE type = 'amarilla'`; "¿expulsado?" = `type = 'roja'`. Sin excepciones.
- `is_second_yellow` conserva lo único que la distinción aporta: **roja directa y doble amarilla no cuestan
  lo mismo**.
- **Invariante entre columnas:** `is_second_yellow = true` exige `type = roja`. Segunda del contrato, misma
  técnica que la primera ([D-42]): dominio → 422, `CHECK` de refuerzo.
- **Unicidad *(jugador, partido, tipo)*** (§3.5): ni dos expulsiones ni dos amarillas sueltas. Amarilla y
  roja directa en el mismo partido sí conviven — dos hechos independientes.
- **Una amarilla suelta ya apuntada bloquea el alta de la doble amarilla** (422): queda absorbida por la
  expulsión, así que hay que borrarla.

**Lo que se asume a cambio, y no es menor.** El recuento de amarillas de la ficha **no coincide con las
cartulinas que el jugador vio**: al expulsado por doble amarilla le faltan dos. Se acepta porque el recuento
que importa es el que decide la sanción, y una cifra que mezclara ambas no serviría para ninguna. El número
literal sale de `COUNT(amarilla) + 2 × COUNT(roja con is_second_yellow)` sin tocar el modelo.

**Fuera a propósito:** cuántos partidos cuesta cada sanción. Es reglamento por competición y hoy nadie lo
pide; la ausencia se registra a mano con sus fechas ([D-10]).

---

### D-46 · La tarjeta no exige convocatoria: dos registros manuales independientes

**La tentación.** Si `Appearance` dice quién jugó y `Card` dice quién fue sancionado, parece que lo segundo
debería validarse contra lo primero: no se puede ver una tarjeta en un partido al que no fuiste convocado.

**Por qué no.** La premisa es cierta en el campo y falsa en los datos. `Appearance` es **entrada manual y
opcional** —[D-41]: la ausencia de fila significa *no registrado*, no *no convocado*—, así que validar
contra ella haría que apuntar una tarjeta **fallase según si el entrenador rellenó antes la convocatoria**,
con un 422 sobre un dato que no es el que se está metiendo. Impondría además un **orden de entrada** que
ninguna pantalla pide.

**Decisión.** `Card` valida que el **equipo del jugador dispute el partido** —contra `Match`, no contra otro
registro manual— y **nada más**. La coherencia entre convocatoria y eventos es de quien introduce los datos,
no del esquema. Vale igual para `Goal`.

**Lo que se asume a cambio.** Que puede existir una tarjeta de un jugador marcado como `no_convocado`. Es
una incoherencia detectable —y una buena candidata a **aviso** en el backoffice, que es donde corresponde:
señalar, no bloquear—. Bloquearla costaría más de lo que evita.

---

### D-48 · El ranking de goleadores no tiene *fallback*, y por eso su capacidad sí condiciona el dato

**El paralelismo aparente.** `StandingRow` y `LeagueScorer` se parecen: los dos son modelos de lectura, los
escribe solo la ingesta y vienen de la misma API. Tratarlos igual sería un error.

**Dónde se rompe.** La clasificación **siempre se puede calcular** desde los `Match` con marcador — por eso
[D-15] la declaró agnóstica a la fuente y [D-29] dejó `federationProvidesRoundStandings` como dato de
**procedencia** que las apps pueden ignorar.

El ranking de goleadores **no se puede calcular**: incluye jugadores rivales y [D-09] descartó modelar sus
*rosters*. Calcularlo desde `Goal` daría un ranking de nuestra plantilla presentado como ranking de la liga,
que es peor que no tener ranking.

**Decisión.** `ClubResponse.federationProvidesScorers`, hermano de `federationProvidesRoundStandings` —mismo
origen ([D-17]: catálogo en código), misma granularidad (una federación por tenant)— pero con un **peso
distinto que conviene no aplanar**:

| | `federationProvidesRoundStandings` | `federationProvidesScorers` |
|---|---|---|
| Qué dice | De dónde **viene** el dato | **Si hay** dato |
| Si es `false` | La clasificación existe igual, calculada ([D-15]) | `GET /v1/league-scorers` devuelve **siempre** vacío |
| ¿Pueden ignorarlo las apps? | Sí | **No** |

**Consecuencia para el cliente, que es el motivo del campo.** Con `false` la app **oculta la pantalla** en
vez de pintar una lista vacía. Sin el campo, un vacío es ambiguo —¿no publica?, ¿no se ha sincronizado?— y
la lectura razonable del usuario es "está roto".

**Lo que se asume a cambio.** Un segundo *booleano* de capacidad en `ClubResponse`. Si llegan tres o cuatro,
la salida es agruparlos en un `federationCapabilities` — pero **cuando pase**, con el criterio de [D-32]: se
generaliza al segundo o tercer caso, no por anticipado.

---

### D-52 · El gol en propia puerta: se guarda su autor, pero no le suma

**La pregunta.** Un defensa nuestro marca en propia. `scoring_team_id` es el **rival** —es quien se lleva el
gol— y `conceding_team_id` somos nosotros. ¿Y `scorer_player_id`?

**El coste está repartido.** Dejarlo nulo conserva limpia la invariante "el goleador es del equipo que
marca", pero **pierde el dato** de quién lo hizo. Guardarlo lo conserva a costa de romper esa invariante.

**Decisión.** Se **guarda el autor**, y el gol **no le suma**. Perder información para preservar la
elegancia de una invariante sería cambiar dato por comodidad de esquema.

**Lo que obliga a aceptar: la pertenencia del goleador pasa a depender de un enumerado.**

- `play_type != en_propia_puerta` → `scorer_player_id` es del equipo de `scoring_team_id`
- `play_type == en_propia_puerta` → `scorer_player_id` es del equipo de `conceding_team_id`

Es la única invariante del contrato en la que **un enumerado decide contra qué se valida una FK**, y tiene
el corolario habitual en el `PATCH` (§5.2): `playType` y `scorerPlayerId` **viajan juntos** cuando el cambio
cruza `en_propia_puerta`, o la operación devuelve 422. Igual que `status`/`minutes` en [D-42] y
`type`/`isSecondYellow` en [D-45].

**El "no le suma" es de la consulta, no de una columna.** El conteo de goleador excluye
`play_type = 'en_propia_puerta'` en el modelo de lectura (§3.4, §4.5). **No** hay una bandera
`counts_for_scorer` almacenada, por lo mismo que no hay `is_own` ni `active`: una bandera puede contradecir
al campo del que depende, y la consulta no ([D-03], [D-38]).

**Enmendada por [D-152]** (2026-12-04, rebanada 10): «en propia puerta» deja de ser un valor de `play_type` y pasa
a ser la marca `own_goal`, para que el gol lleve la jugada del rival. La regla de esta decisión sigue, con la marca
en el sitio del enumerado.

**Y el gol en propia no admite asistencia** → 422. Atribuirla es ambiguo en cualquier sistema —¿al que
centró, al que desvió?— y toda respuesta sería una convención inventada. Se prefiere el hueco al dato dudoso.

**Lo que se asume a cambio.** Que `GET /v1/goals?scorerPlayerId=` devuelve también sus goles en propia, y
quien cuente sin filtrar `playType` contará de más. Anotado en el spec, en el propio parámetro.

---

### D-58 · El género es de la competición, y el equipo lo hereda

**Contexto — un agujero, no una preferencia.** `Team.gender` es **obligatorio** y **entra en la clave única**
de `Team` (§3.5). Su único escritor es la ingesta ([D-21]). Y la RFFM **no publica género en ninguna
entidad**: ni el objeto de partido (§F.2), ni el equipo (§F.3), ni la clasificación (§F.8). Durante varias
revisiones el modelo exigió un valor que la fuente no daba. No era una decisión pendiente: era una columna
sin origen.

**Lo que resuelve el hueco** ([Anexo RFFM §F.14]): el género **sí está**, pero embebido en el **nombre de la
competición** que devuelve `GET /api/competitions` — `"TERCERA FEDERACION DE FÚTBOL FEMENINO"`. Es un rótulo,
no un campo. Y es un atributo **de la competición**, no del equipo.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — `Competition.gender`, y `Team` lo hereda** | La ingesta escribe `Team.gender` desde la competición en la que descubre al equipo, igual que ya hace con `modality`. El administrador **confirma** el valor en el alta | **Elegida** |
| B — La ingesta infiere el género del nombre de la competición, equipo a equipo | Misma inferencia repetida N veces, sin sitio donde corregirla una sola vez. Es el error que [D-03] ya cometió con la identidad del club | Descartada |
| C — `gender` editable a mano en `Team` (`PATCH`) | Deja la ingesta escribiendo un valor arbitrario en una **columna de la clave única**: el primer equipo que colisione da un 409 sin salida, que es justo lo que [D-21] evitó en el alta de equipos | Descartada |
| D — Sacar `gender` de la clave única de `Team` | Hace representable el "Infantil A" masculino y el femenino como **un solo equipo**. Rompe el modelo por comodidad de integración | Descartada |

**Decisión: A.** `Competition` gana un campo `gender` (el mismo enumerado `Gender` de §3.3, compartido con
`Team`, igual que `Modality` ya se comparte). La ingesta escribe `Team.gender` **tomándolo de la
competición**, con lo que `gender` queda `readOnly` en el contrato — **desaparece de
`UpdateTeamRequest`**, exactamente como `modality` ([D-07]). La validación de §3.2 se amplía por tercera
vez: un equipo solo participa en competiciones de su **edad**, su **modalidad** y **su género**.

**Es literalmente [D-07] otra vez, y eso es lo que lo respalda.** Mismo hueco (la fuente no lo estructura),
mismo destino (`Competition` + `Team`), mismo efecto en la clave única, misma consecuencia en el contrato.
Que la segunda ocurrencia se resuelva con la forma de la primera es señal de que la forma era correcta.

**Dónde se pone el valor: lo propone la máquina, lo confirma el humano.** El `POST /v1/competitions/preview`
devuelve el género **inferido** del nombre; el `POST /v1/competitions` lo recibe como campo. No se da la
inferencia por buena por tres razones, las tres del anexo ([Anexo RFFM §F.14]): `mixto` **no es expresable**
en la fuente, el rótulo puede llegar **truncado** y perder el marcador, y un error aquí **no degrada, colisiona**.
Es el mismo trato que ya reciben `divisionLabel` y `groupLabel` desde [Anexo RFFM §F.12] —el administrador
confirma, no teclea— y encaja con [D-16]: la coordenada de la competición es configuración humana.

**Mutabilidad: la guarda de [D-22], sin inventar una nueva.** `gender` es editable por `PATCH` **solo
mientras `last_synced_at` sea nulo**; después, **409**. Cambiarlo tras la primera sincronización no corrige
una errata: desalinea el género de la competición del de los equipos que ya se crearon a partir de ella.
Es la misma forma de daño que repuntar a otro calendario, así que se reutiliza la misma guarda en vez de
añadir un mecanismo.

**Lo que se asume a cambio.** (1) Un equipo cuyo género real sea `mixto` se registrará como lo inscribe la
federación salvo que el administrador lo corrija **en el alta de la competición**; después ya no. (2) Un club
con el mismo equipo en competiciones de distinto género tendría **dos filas `Team`**, que es lo correcto pero
conviene decirlo. (3) La FCF también embebe el género en el nombre (`COPA CATALUNYA MASCULINA`,
[Anexo FCF §C.8]); que la regla de parseo sea distinta allí **no afecta al modelo**, porque el punto de
entrada es el mismo campo confirmado por un humano.

**Enmendada por [D-151]** (2026-12-01, rebanada 9): `ageCategory` sigue la misma guarda que `gender`, por la misma
razón; ya no es el único campo no-coordenada que lo hace.

---

### D-71 · `SeasonLabel` valida la coherencia de los dos años, que el `pattern` no puede

**Contexto.** El *spec* declara `SeasonLabel` como `^\d{4}/\d{2}$` y anota que el *Value Object* del
dominio "garantiza la misma invariante en la ruta de ingesta". Al implementar F1 se vio que **no es la misma
invariante**: el `pattern` no relaciona las dos mitades, así que `"2025/20"` lo cumple.

**Por qué importa, y por qué no es pedantería.** `Season` entra por dos puertas y **solo una pasa por el
contrato**:

| Vía | Quién produce la etiqueta | Qué la valida antes del dominio |
|---|---|---|
| `POST /v1/seasons` | un administrador que la teclea | el `pattern` → 400 |
| cascada de `/federation-link` ([D-67]) | **nuestro adaptador RFFM**, reformateando | **nada** |

La RFFM publica la etiqueta como `"2025-2026"` ([Anexo RFFM §F.11]), de modo que en la ruta de ingesta hay un
**reformateo** que escribimos nosotros. Su forma de fallar es tomar los dos caracteres equivocados:
`"2025/20"` encaja con el `pattern`, deriva unas fechas **correctas** (2025-07-01 → 2026-06-30) y se guarda
como una temporada bien fechada con la etiqueta mal — y es el `label` el que lleva el `UNIQUE` (§3.5) y el que
ve el usuario. Un fallo así no da error: da un dato feo y permanente.

**Decisión.** El VO exige que la segunda mitad sea `(año + 1) % 100`. Rechaza `2025/20`, `2024/99`, `2024/24`
y `2024/26`; acepta el cambio de siglo (`2099/00`). Es **más estricto que el contrato**, y deliberadamente:
la validación en dos capas que el *spec* anuncia solo tiene sentido si la segunda comprueba algo que la
primera no.

**Dónde queda la frontera.** El VO es dueño del formato **del modelo** (`"2025/26"`). Traducir `"2025-2026"`
es trabajo del **adaptador** RFFM (F2), no del Dominio: cada federación rotula a su manera y el Dominio no
debe conocer ninguna.

**Qué se asume a cambio.** Que un cliente que envíe `"2024/99"` recibirá **422 del dominio** y no 400 del
borde. Es correcto —el cuerpo estaba bien formado, la regla es la que falla (§5.4)— pero significa que el
*spec* y el dominio no rechazan exactamente el mismo conjunto, y eso tiene que estar dicho.

---

### D-72 · `federation_name`: el prefijo `federation_` pasa a cubrir procedencia, no solo identificadores

**Contexto.** §3.2 listaba un campo `name` en `Competition` que **no existe en ninguna otra parte**: ni en el
*spec*, ni en los anexos, ni en la lista de unicidades. La columna de Notas de esa misma fila explica todos
los demás campos uno a uno y de `name` no dice nada. Es un resto anterior a que `displayName` fuese derivado
([D-08]).

**Lo que sí publica la federación.** `GET /api/competitions` devuelve
`{"nombre": "TERCERA FEDERACION DE FÚTBOL FEMENINO"}` ([Anexo RFFM §F.14]), y de ese texto sale la inferencia
de `gender` — que el `/preview` propone y un humano confirma ([D-58]).

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Conservar `name` como rótulo** | Dos nombres para lo mismo, junto a `displayName` | **Descartada** |
| **B — Borrarlo** | El texto que sostiene la inferencia no se guarda en ningún sitio | Descartada |
| **C — `federation_name`, anulable, como procedencia** | Se guarda literal; se muestra `displayName` | **Elegida** |

**Decisión: C.** Dos cosas lo pagan:

- **Diagnóstico del 409.** `gender` entra en la clave única de `Team` (§3.5), y [Anexo RFFM §F.14] avisa de
  que el truncado a 40 caracteres puede comerse el marcador `FEMENINO` **sin dar error**. Cuando el alta
  reviente, el texto original es lo que hay que poder mirar.
- **Cierra el `[I]` de §F.14**, que descansa sobre **una** muestra observada, con datos reales en lugar de
  con un volcado manual.

**Lo que la decisión cambia de verdad**, y es el motivo de que tenga entrada propia: hasta aquí,
`federation_*` significaba **una** cosa —identificador con el que se llama o se empareja, nunca clave de
unión ([D-06])—. `federation_name` es el primero que no se llama ni se empareja. El prefijo pasa a cubrir
también **procedencia**.

**La frontera que hay que enunciar, o el campo se convierte en un rótulo en seis meses:**

> `federation_name` es **evidencia, no rótulo**: se guarda literal, no se corrige y **no se muestra**. Lo que
> se muestra es `displayName`, compuesto de `age_category` + `division_label` + `group_label`, que sí son
> nuestros y sí son corregibles.

Es la diferencia con `OpponentClub.name`, que también nace de texto de la federación pero **es** el nombre de
la entidad y **se corrige a mano** ([D-03]).

**Qué se asume a cambio.**

- **No entra en el contrato.** `CompetitionResponse` no lo expone y no se propone añadirlo: lo escribe la
  ingesta y lo lee un humano contra la BD. Queda dicho aquí para que no parezca un olvido del *spec*.
- **Anulable, y a menudo nulo**: el alta por ids (`CreateCompetitionFromIdsRequest` — semillas, *scripts*,
  tests) no pasa por la federación y no tiene nombre que guardar.
- **En sincronizaciones posteriores se refresca, sujeto a [D-56]**: un valor ausente o vacío nunca
  sobrescribe.

---

### D-73 · El subárbol de `Season` cuelga con `ON DELETE CASCADE`; la guarda del 409 vive en el caso de uso

**Contexto.** Al crear la FK `competitions.season_id` (F1) había que elegir su `ON DELETE`, y el *spec* pide
**dos** comportamientos distintos sobre la misma tabla: `DELETE /v1/seasons/{id}` solo tiene éxito **sin
dependientes** (409 si los hay), mientras que `?cascade=true` es **borrado físico del subárbol entero**,
reservado a *erasure* RGPD (§5.4, [D-24]).

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — `RESTRICT`** | La BD blinda el borrado normal, pero la purga tiene que borrar hijos explícitamente, tabla a tabla y en orden | Descartada |
| **B — `CASCADE`** | La purga es un `DELETE` y ya; el borrado normal lo protege el caso de uso | **Elegida** |

**Decisión: B**, que además es lo que §3.5 ya elige explícitamente para `TeamRegistration` — con la misma
advertencia de que la cascada hay que declararla a conciencia.

**Qué se asume a cambio, y es lo importante.** Con `CASCADE`, **lo único que impide que un borrado ordinario
se lleve el subárbol es la guarda de "cero dependientes → 409" del caso de uso**. El esquema ya no es la
segunda línea de defensa. Consecuencia práctica, aplicada en F1:

> **El repositorio no expone `delete`.** El borrado y su guarda **nacen juntos**, en la fase que traiga
> `DELETE /v1/seasons/{id}`. Un `delete` suelto en el puerto, sin caso de uso que lo envuelva, sería un arma
> cargada sin seguro — y el test de integración que fija la cascada (`deletingSeasonCascades`) existe justo
> para que quien escriba esa fase se encuentre la advertencia por delante.

---

### D-81 · Las fechas de la jornada no se leen: se derivan de las de sus partidos

**Qué hay que decidir.** §3.2 exige `Round.start_date` y `end_date`, los dos obligatorios. **La federación no
publica ninguno de los dos.** Lo que publica es un rótulo por jornada —`"1 (27-09-2025)"`— y la fecha de cada
partido.

**Lo que se midió antes de decidir** (dos volcados reales, F5):

| | temporada sin arrancar (2026-27) | temporada jugada (2025-26) |
|---|---|---|
| Fechas por jornada | **una sola**, igual al rótulo | **dos** en 26 de las 30 |
| Día de la semana | los 306 en **domingo** | 171 sábado, 65 domingo, **4 entre semana** |
| Rótulo de la jornada | esa única fecha | el **primer** día (el sábado) |

**Decisión.** `start_date` = **mínimo** y `end_date` = **máximo** de las fechas de los partidos de la jornada.
En la temporada jugada eso da sábado→domingo en 26 de 30 y recoge los 4 partidos entre semana; en la que no ha
arrancado **colapsa en un solo día**, y se guarda así.

**Por qué no el rótulo.** Es **un** día: sirve para el sábado y pierde el domingo, donde cae un tercio de los
partidos de una jornada real. Además obliga a parsear un texto libre para obtener algo que ya está estructurado
en otro sitio.

**Por qué no se expande al fin de semana cuando colapsa.** Era la otra opción y se descartó: escribir el
sábado de una jornada que la federación ha puesto en domingo es **inventar un dato**, que es lo que [D-75]
prohíbe. Y el atajo que lo justificaría —*"el calendario nace en sábado"*, [Anexo RFFM §F.5]— **el volcado lo
desmiente**: los 306 partidos de la competición senior nacen en **domingo**. El día por defecto es de la
competición, no de la federación.

**Es campo volátil** (§3.7): un partido aplazado estira la jornada y la pasada siguiente lo refleja.

**Lo que se asume.** Una jornada cuyos partidos **ninguno** trae fecha no se puede crear, y sus partidos se
quedan fuera y se reportan. Es coherente con que `match_date` sea `NOT NULL` y con [D-75]: la jornada siguiente
los recogerá cuando la fuente los publique.

---

### D-82 · El slug del club rival se deriva del nombre, mecánicamente y sin diccionario

**Qué hay que decidir.** El *spec* dice que el `slug` de `OpponentClub` lo **genera el servidor a partir del
nombre al crear la fila** y es **inmutable** después. Quien crea esas filas es la ingesta (§3.7), y el nombre
llega como lo publica la federación: `"CELTIC CASTILLA C.F."`.

**Decisión.** Derivación **mecánica**: plegar acentos, minúsculas, y cada corrida de lo que no sea letra o
dígito se convierte en **un** guion. `"CELTIC CASTILLA C.F."` → `celtic-castilla-c-f`.

**Por qué no se limpia la forma jurídica.** La versión bonita —que diera `celtic-castilla`— exige una lista de
`"C.F."`, `"C.D."`, `"S.A.D."`, `"U.D."`, `"E.F.M.O."`… que es una segunda fuente de verdad que nadie
mantiene, se queda corta con la primera federación nueva, y **no compra nada**: el slug **no se muestra**
(§3.2), solo enruta y nombra ficheros.

**Es la regla opuesta a la de [D-80], en el mismo texto y a propósito.** `NormalizedName` **borra** las
fronteras —para que `"C.D."` y `"CD"` emparejen—; el slug **las conserva** como guiones. Una compara, el otro
nombra.

**Dos casos que la derivación sola no resuelve, y que la pasada sí:**

| Choque | Qué se hace |
|---|---|
| Del **slug** (`UNIQUE(slug)`, §3.5): dos grafías distintas del mismo nombre, con claves de federación que se contradicen | **Sufijo**, empezando en `-2`. El desempate vive en el caso de uso, no en el VO: exige saber qué hay guardado |
| Del **nombre** (`UNIQUE(name)`, §3.5): el mismo nombre literal | **No se crea: se reporta.** Es el desenlace de [D-79] por otro camino. Sin esta guarda, una coincidencia de nombre reventaría el `UNIQUE` y con él la transacción de **toda la competición** ([D-83]) |

El segundo lo encontró la integración, no el diseño: con los dobles del nivel 2 —que no tienen
restricciones— la fila entraba tan contenta.

**Y un nombre del que no queda ni una letra ni un dígito no da slug: se reporta.** Un `club-1` de relleno
sería inventar identidad, y esa identidad acaba en una clave de Storage ([D-19]) y en un `UNIQUE`.

---

### D-85 · El registro de las pasadas de ingesta es una tabla, y se escribe fuera de su transacción

> ### ⚠️ Enmienda del 2026-09-12 · el alcance real de la garantía, y el caso en que el registro mentía
>
> **La decisión no cambia. Lo que se acota es lo que promete, y se corrige un caso en que decía lo contrario de
> la verdad.** Las dos cosas las midió el bloque `A-3` del plan de auditoría.
>
> **1 · La garantía es más pequeña de lo que esta entrada daba a entender (H-23).** El ámbito que escribe la
> constancia usa **el mismo recurso que acaba de fallar**, así que lo que se garantiza no es *"la pasada fallida
> deja constancia"* sino *"...**mientras la base responda**"*. Ante un fallo **de datos** se cumple entera, y
> está medido: con una violación real de `uq:matches.federation_match_id`, el tercer ámbito se ejecuta, escribe,
> y guarda **el motivo verdadero** —el `23505` con su clave duplicada dentro, no un `25P02` sobre otra cosa—.
> El `rollback` que emite la transacción al propagarse la excepción deja la conexión limpia antes de soltarla al
> *pool*, así que la conexión envenenada que se temía no existe. Ante un fallo **de la base**, no se cumple, y
> la respuesta está en la enmienda de [D-86]: se deja de continuar.
>
> **2 · El registro podía decir `failed` de una pasada que había ido bien (H-24).** Si el ámbito 2 comprometía
> —datos escritos, `last_synced_at` puesto— y fallaba **solo** el ámbito 3, el fallo caía en el mismo `catch`
> que la pasada fallida y se escribía una fila `failed`, con el motivo del **apunte** y no de la pasada. Tres
> testigos de la misma pasada dando tres respuestas distintas, y el que depura mandado al sitio equivocado —
> justo lo contrario de para lo que existe esta tabla.
>
> **Lo que se hace ahora:** no se registra nada, y se lanza un error que dice exactamente eso — *la pasada se
> escribió y no se pudo apuntar*. Quien lo reciba tiene que saber que **la ingesta sí se hizo**, o la repetirá.
> La asimetría es deliberada y se apoya en `last_synced_at`: una fila de registro que falta es un hueco
> visible; una fila que miente es un dato falso, y de los dos errores el segundo es el caro — el mismo criterio
> con el que [D-75] eligió entre ignorar un vacío y escribir un silencio.

**Qué hay que decidir.** La cadena de §3.7 devuelve por qué escalón se supo cada emparejamiento, y [D-79]
cerró que la *"marca para revisión"* **no es una columna**. Pero eso deja abierta otra pregunta: ese resultado
lo devuelve el caso de uso, **y la ingesta no tiene a nadie delante** (§2.3-b). Es un job que corre solo, por
tenant. Si lo que la pasada dice de sí misma no se guarda, no lo lee nadie — y la pregunta real, *"¿por qué
falta este partido?"*, se hace días después.

**Decisión.** Una tabla, `ingestion_runs`. **Es la entidad 21 de §3.2**, y la única que F5 añade al modelo.
Guarda cuándo, sobre qué competición, cómo acabó, ocho contadores, el motivo del fallo si lo hubo, y **los
descartes con su motivo** en un documento.

**No contradice [D-79].** Aquella decisión habla de la fila **emparejada**: `OpponentClub` y `Team` siguen sin
saber que esto existe, y resolver un descarte no consiste en tocar una bandera —se vuelve a pasar, y la pasada
siguiente ya no lo reporta.

**Se escribe en su propio ámbito de tenant, fuera de la transacción de la pasada.** Es la parte que no es
evidente y la que justifica la entrada: con [D-83] la pasada es atómica, así que un registro escrito **dentro**
desaparecería con el `rollback` **justo en el caso que más importa** — la pasada que falla, que es
precisamente la que nadie ve. Si además el registro tampoco se puede escribir, **manda el error original**:
taparlo con *"no pude apuntarlo"* dejaría al que depura mirando al sitio equivocado.

**Dos valores de `outcome`, no tres.** No hay `partial`, porque [D-83] no lo permite: o se escribió entera o
no se escribió nada. **Que haya descartes no la hace parcial** — un partido sin fecha es un dato que la fuente
no ha publicado todavía, no un fallo de la pasada.

**Los descartes van como documento y no como tabla hija.** No se consultan por sus campos: se leen enteros,
junto a su pasada. Una tabla más significaría una FK, una cascada y un `JOIN` para contestar la única pregunta
que se le hace.

**Es la primera tabla del modelo sin clave natural**, y es correcto: dos pasadas de la misma competición en el
mismo minuto son un reintento, no un duplicado.

**Dos precisiones que costaron una sesión de pruebas manuales**, porque la batería no podía verlas:

1. **El motivo se guarda con `String(reflecting:)`, no con `"\(error)"`.** *"Texto y no un código"* solo
   sirve si el texto dice algo, y el error **más probable** de la ingesta —una violación de restricción—
   esconde el suyo: `PSQLError` describe *"Generic description to prevent accidental leakage of sensitive
   data"*. Contra la base de trabajo, una pasada abortada por el `UNIQUE` de `federation_match_id` dejaba esa
   frase y nada más; con la corrección deja `sqlState: 23505 · Key (federation_match_id)=(5374968) already
   exists`, que **es** la respuesta a *"¿por qué falta este partido?"*. La cautela de PostgresNIO es correcta
   para un log compartido; esto es una fila **dentro del *schema* del club**, que solo alcanza quien ya tiene
   sus datos (§6.2).
2. **Las marcas de tiempo las pone quien conoce los dos extremos.** El informe se construye al **empezar** la
   pasada, así que con las suyas `started_at == finished_at` y **toda pasada con éxito registraba duración
   cero** — mientras la fallida sí se medía, porque su registro se arma al final. La invariante del `init` no
   lo delataba: `finishedAt >= startedAt` se cumple trivialmente. Con la cadencia fuera del proceso
   ([D-87]), cuánto tarda una pasada es justo lo que dice si la federación se ha puesto lenta.

> **Las dos son la misma lección, y es de método**: los niveles 2 y 3 usan un reloj fijo y dobles sin
> restricciones, así que **ninguno de los dos fallos era observable en la batería**. Uno necesitaba un reloj
> que avanzara; el otro, un `UNIQUE` reventando de verdad. Se cubren ya con `TickingClock` y con un doble que
> imita a `PSQLError` —descripción opaca, `debugDescription` útil—, pero quien los encontró fue **ejecutar el
> sistema y mirar la tabla**.

**Lo que no trae, y es deliberado.** El `GET` para leerla desde el backoffice. Su llamante real es el job de
F6 —hoy la única forma de generar una fila es un test—, y el recurso en el *spec* se diseña con el job
delante.

---

## Integración

### D-16 · Las coordenadas de la federación son configuración tecleada, no descubrimiento

**Supuesto anterior, erróneo.** El diseño describía una "cadena de selección" recorrible programáticamente
—temporada → categoría+división → grupo → calendario— y dejaba pendiente "el ejemplo de esas llamadas".

**Esas llamadas no existen como API.** La cadena es la **navegación web** de la federación, para navegador y
ratón. Nadie —ni nosotros ni el club— sabe de antemano que su grupo es el `24037549`.

**Decisión.** La coordenada (cuatro parámetros, [Anexo RFFM §F.1]) es **configuración que teclea un
administrador**, copiando la URL del navegador. `Season` y `Competition` dejan de ser "salida de la ingesta"
y pasan a ser su **entrada** ([D-22]).

**Consecuencia sobre otra decisión previa:** también cae la tesis de que `federation_group_id` era un
**identificador opaco** que envolvía categoría + división + grupo. La jerarquía viene **descompuesta en dos
ids** (`competicion` y `grupo`), confirmado por el usuario. La descomposición de dominio de [D-08] sigue
siendo necesaria, pero por *mostrar / validar / portar*, no por "hay que desempaquetar un valor opaco".

**Riesgo asumido y cómo se mitiga.** De cuatro números copiados a mano cuelga **todo** el árbol de datos, y
un dígito mal **no da error**: sincroniza otro calendario, en silencio. Mitigación en dos medidas ([D-22]):
pegar **la URL entera** (copiar de la barra de direcciones no admite errata) y un ***preview* que no
persiste** y enseña la lista de equipos para que un humano reconozca su club antes de guardar.

---

### D-17 · La federación es un catálogo en código, y hay una por tenant

**Contexto.** Al aparecer parámetros propios de cada federación (secuencial de temporada, código de
modalidad, URL base), la tentación es modelar una entidad `Federation` administrable desde el backoffice.

**Por qué no.** Dar de alta una federación **no la hace funcionar**: soportar una nueva exige **escribir un
adaptador** (ingeniería inversa de su API). Una fila sin código detrás produce una configuración que falla en
ejecución.

**Decisión.** La federación es un **catálogo en código** —enum + cliente HTTP + URL base + mapa de códigos de
modalidad—: sin tabla, sin endpoints, sin `POST`. Lo único que **sí** es dato es **cuál es la del club**:
`Club.federation`, fijado al aprovisionar.

**Corrección de un supuesto previo.** El LLD decía que había **un único proveedor** y que otras federaciones
serían una extensión futura. La versión correcta es más fuerte: **hay varias desde el día uno** (RFFM y
Cataluña ya están previstas), pero **una por club** — un club de Madrid compite en la RFFM y uno catalán en
la FCF; no son el mismo tenant. El aislamiento por *schema* hace el resto gratis.

**Escotilla prevista, no implementada.** Si algún día aparece un club con su equipo de sala en otra
federación, la salida es un `Competition.federation` opcional que sobrescriba al del club.

---

### D-18 · *Upsert* por tipo de campo: semilla, volátil, propiedad y emparejamiento

**El problema.** Si el BFF solo puede **corregir** datos ingeridos ([D-21]), esa corrección debe
**sobrevivir a la siguiente pasada**; si no, el `PATCH` es tan poco duradero como un `DELETE`. El caso
crítico es la reclamación de equipo propio: la ingesta ve `codigo_equipo = 821` y no debe volver a colgarle
un `OpponentClub`.

**Alternativa descartada:** marcar cada campo corregido (columna `..._overridden_at`, o un `jsonb` de
*overrides*). Coste alto en esquema y en código, para un problema que se resuelve por clases de campo.

**Decisión.** Regla por **tipo de campo**, sin banderas nuevas: descriptivo (solo INSERT), volátil (siempre),
de propiedad (nunca la ingesta) y de emparejamiento (solo la ingesta, solo al insertar). La tabla operativa
está en §3.7 del LLD.

**Dos matices posteriores, los dos de implementarla en F3.** «Volátil» no es «pisar siempre» ([D-56], con su
argumento rehecho en [D-75]) y «solo al insertar» no alcanza para el emparejamiento, que **sí rellena el
hueco** ([D-76]). La clasificación en cuatro clases no se toca: era correcta, y es lo que ha permitido
implementarla en cuatro funciones puras sin una sola bandera nueva.

---

### D-19 · Los escudos se descargan; la clave del objeto se deriva del `slug`

**Decisión 1 — descargar, no enlazar.** Las rutas de `escudo_*` son relativas al *host* de la federación. La
ingesta **descarga el fichero y lo guarda en Supabase Storage**; el modelo almacena la **clave del objeto**
(`crest_key`), no una URL. Dos razones: no depender de que un tercero siga sirviendo ese fichero, y **no
atarse a un dominio/bucket/CDN** — si cambia, se cambia la composición de la URL en la respuesta y no hay
migración de datos. La API compone la URL pública en el DTO.

**Decisión 2 — el nombre del fichero sale del `slug`, no del `federation_club_id`.** La tentación era
`crests/opponents/{federation_club_id}.png`, pero eso ataría un identificador **interno y permanente** al
valor de un sistema de terceros que puede no estar disponible (es una inferencia sobre un nombre de fichero,
[Anexo RFFM §F.4]) ni ser estable. La clave se deriva del **`slug`**, generado al crear la fila a partir del
nombre y **inmutable** después. Así es legible (`crests/opponents/celtic-castilla.png`), no depende de la
Federación, y **sobrevive a las correcciones de nombre** — no porque se recalcule, sino porque **no se
recalcula nunca**: el fichero conserva su nombre original, algo desfasado pero estable y sin huérfanos. Un
slug interno no se muestra, así que que envejezca no molesta.

**Pendiente:** política de **refresco** del escudo.

---

### D-20 · Arranque en frío: reclamación de equipo propio como sub-recurso de estado

**Contexto.** En t=0 el club no tiene **nada**: ni equipos, ni escudos, ni rivales. Todo lo trae la ingesta —
y eso incluye **el equipo propio**, que aparece en la competición como los demás. Pero la ingesta **no puede
saber cuál eres**: los crea todos como rivales.

**Tensión.** Hace falta un acto explícito de reclamación, y choca con la regla de que el `PATCH` de `Team`
**no** puede cambiar `opponent_club_id` — regla que se mantiene, porque evita que un equipo cambie de bando
por un `PATCH` descuidado.

**Decisión.** Un **sub-recurso de estado dedicado**, `PUT`/`DELETE /v1/teams/{id}/ownership`, en la línea de
`/archive`. No es un cambio de campo sino una **orquestación**: al reclamar, el `OpponentClub` que la ingesta
había asignado resulta ser el club propio, así que de ahí salen el nombre y el escudo con los que rellenar
`Club`.

**Matiz posterior ([D-22]).** Al pasar el alta de competición a dos pasos, el administrador ve la lista de
equipos del grupo **antes** de sincronizar y puede marcar el suyo (`ownTeamFederationId`). Entonces la
ingesta lo crea **directamente como propio** y `/ownership` deja de ser el camino feliz: queda como
**mecanismo de corrección**, que es su sitio natural.

> **Revocado en parte por [D-66].** La premisa de arriba —«en t=0 el club no tiene nada»— es falsa: el club
> forma sus equipos **antes** de que exista calendario. La ingesta ya no crea equipos propios, así que
> `/ownership` deja de ser también el mecanismo de arranque y queda como **corrección pura**. El enganche
> con la federación se hace ahora sobre el equipo ([D-67]).

---

### D-55 · La capacidad no es «¿publica clasificación?» sino «¿puede recuperar una jornada pasada?»

**La observación en la que se apoyaba [D-29] era falsa.** Decía que la RFFM publica clasificación y la FCF
no. Los volcados demuestran que **las dos la publican** — la FCF incluso con más detalle (desglose
casa/fuera, coeficiente, racha). Lo que las separa es otra cosa:

| | RFFM | FCF |
|---|---|---|
| Endpoint | `/api/standings?idGroup=…&round=9` | `/classificacio/…` |
| **Granularidad** | **histórica, por jornada** | **solo la actual** |

**Por qué importa tanto.** El modelo es un ***snapshot* por jornada** ([D-33], [D-34]). Con la RFFM se puede
pedir la jornada 9 dos años después; con la FCF, lo que no se capturó esa semana **no se recupera nunca**.

**Decisión.** La capacidad del catálogo ([D-17]) pasa a ser
**`federationProvidesRoundStandings`**: *«¿puede la ingesta recuperar la clasificación de una jornada
pasada?»*. RFFM `true`, FCF `false`.

**Lo que esto cambia en la operación, que es menos de lo que parece.** Con la FCF, cada pasada semanal
ingiere la clasificación vigente y **la guarda como el *snapshot* de la jornada en curso**. En régimen
estacionario, por tanto, **todas las jornadas acaban teniendo clasificación oficial**: lo que no se puede es
**rellenar hacia atrás**. El *fallback* calculado de [D-15] sigue existiendo, pero su disparador ya no es «la
federación no publica» sino **«esta jornada es anterior a nuestra primera sincronización»**.

**Y eso salva la premisa de [D-29].** El riesgo era que la procedencia pasara a variar **por jornada** dentro
del mismo tenant, que es justo lo que [D-29] descartó al rechazar `Round.hasStandings`. No ocurre: la
varianza queda confinada a la **ventana de arranque**, que es el mismo hueco que [D-33] ya contemplaba para
`previous_position` cuando un club da de alta la competición a mitad de temporada. No es una capacidad, es un
*backfill*.

**Lo que se asume a cambio.** Que en la FCF una jornada pasada que nadie capturó tiene clasificación
**calculada**, con las limitaciones conocidas: sin desempate por enfrentamiento directo y **sin sanciones
administrativas**. Es peor dato que el oficial, pero es el único posible, y afecta solo al histórico previo
al alta.

---

### D-56 · «Volátil» no es «pisar siempre»: la fuente solo gana cuando dice algo

> ⚠️ **Su ejemplo estrella es falso desde el rediseño de la web de la FCF, y la razón está rehecha en
> [D-75]** (2026-08-29, al implementar F3). *«La FCF borra la fecha y la hora al jugarse el partido»* era
> cierto de la web vieja; una temporada entera ya jugada las conserva en **240 de 240**
> ([Anexo FCF §C.10.4]). **La regla y su tabla siguen vigentes tal como están escritas aquí** —lo que cambia
> es lo que hay que citar para defenderlas—. El texto de abajo se conserva sin tocar porque esto es una
> bitácora: se anota encima, no se reescribe ([D-26]).

**El caso que rompe [D-18].** `match_date` y `kickoff_time` están clasificados como **volátiles**: la ingesta
los pisa en cada pasada, incluso ya confirmados, porque una suspensión los mueve ([D-30]). La FCF obliga a
matizarlo: **cuando un partido se juega, su página deja de publicar la fecha y la hora** y las sustituye por
el marcador ([Anexo FCF §C.6]). Pisar «siempre» significaría **borrar el dato el lunes siguiente al
partido**, para siempre.

No es una rareza catalana: la app de Madrid tiene una función dedicada a defenderse del mismo caso, aunque no
se haya reproducido en los volcados de la RFFM.

**Decisión.** «Volátil» se redefine como **la fuente gana cuando la fuente dice algo**. Un campo **ausente o
vacío no es un valor**: es ausencia de información, y **nunca sobrescribe** lo que ya hay. Vale para toda la
ingesta, no solo para la FCF.

**El matiz que hace falta para no romper [D-30].** Un `kickoff_time` vacío **sí es significativo** mientras el
partido no se ha jugado —es «horario aún sin confirmar», y una suspensión debe poder devolverlo a nulo—. Lo
que lo desambigua es el marcador:

| Estado del partido | `kickoff_time` vacío significa | La ingesta |
|--------------------|--------------------------------|------------|
| **Sin marcador** | horario **no confirmado** todavía | **lo escribe**: es el dato real ([D-30]) |
| **Con marcador** | la fuente **dejó de publicarlo** | **lo ignora**: conservar lo que hay |

`match_date` no necesita ese matiz: es `NOT NULL` en el modelo (§3.2) y un partido siempre tiene fecha
nominal, así que **vacío nunca es un valor válido** para ella.

**Consecuencia operativa: la ingesta tiene que ser incremental de verdad.** Un partido que no se sincroniza
**antes** de jugarse pierde su fecha real de forma irrecuperable en la FCF. Refuerza el anclaje semanal de
§5.6 y convierte el *«no puede ser mayor que una semana»* de una recomendación en un requisito.

**Lo que se asume a cambio.** Que la ingesta ya no puede escribirse como un `UPDATE` ciego de los campos
volátiles: hay que distinguir **ausente**, **vacío** y **con valor**, que es justo lo que los dos anexos
documentan campo a campo. Es más código, y es inevitable.

---

### D-57 · El acta entra como fuente de **estado**, y solo para los partidos del club

**Qué desbloquea.** El calendario **no trae estado de partido** (§F.2): la ingesta deriva
`programado`/`finalizado` de que haya marcador, y por eso `aplazado` y `suspendido` (§3.3) llevan desde el
principio siendo **valores inalcanzables**. El acta sí lo trae: `suspendido`, `acta_cerrada` y
`partido_en_juego` ([Anexo RFFM §F.10]). Y se actualiza **antes** que el calendario.

**Qué cuesta.** Una petición **por partido**. Pedir el acta de todos los partidos de un grupo son ~240 por
temporada; multiplicado por los grupos de un club, se dispara.

**Decisión.** El acta se consulta **solo para los partidos en los que juega un equipo propio**, y **solo**
para escribir `Match.status`. Dos consecuencias:

- El coste cae a la escala del club —sus equipos, sus partidos— en vez de la de la competición. Es
  exactamente el mismo recorte de alcance que §3.7 aplica al detalle manual: **lo que no es del club, no se
  detalla**.
- `Match.status` deja de derivarse del marcador **para los partidos propios** y pasa a ser dato ingerido de
  verdad. Para los ajenos sigue derivándose, y por tanto sigue sin poder valer `aplazado`. Se acepta: la
  clasificación no necesita ese matiz y ninguna pantalla lo pide para partidos de terceros.

**Sigue habiendo un solo escritor.** El acta es ingesta, y `Match` ya era salida de la ingesta ([D-21]). No
se abre ninguna frontera nueva.

**Lo que el acta trae y de momento NO se ingiere, con sus dos bloqueos.** El acta contiene goles con autor y
minuto, tarjetas con `segunda_amarilla`, y alineaciones. Es tentador, porque llenaría solo `Goal`, `Card` y
`Appearance` — pero **no es decidible todavía**:

1. **No sabemos los códigos.** `tipo_gol` y `codigo_tipo_amonestacion` valen `"100"` en todo lo observado. La
   leyenda de la web demuestra que hay al menos tres tipos de gol y dos de tarjeta (§F.10), pero **falta
   capturar un acta con penalti, gol en propia puerta y roja**. Sin eso no se puede mapear nada.
2. **No hay forma de atar `codjugador` a nuestro `Player`.** El acta identifica al jugador con el código
   federativo; nuestro `Player` es **dominio manual y no tiene identificador de federación** ([D-05]).
   Ingerir un gol dejaría `scorer_player_id` sin resolver. Habilitarlo exigiría **añadir
   `Player.federation_player_id`**, que es un cambio de modelo con consecuencias propias —y que de paso
   permitiría lo que [D-09] dio por imposible: unir `LeagueScorer` con la plantilla—.

Y aunque se desbloqueen los dos, quedaría lo de fondo: **sería un segundo escritor** en tablas donde el
contrato garantiza uno solo (§2.1), la misma línea que sostienen [D-10], [D-41], [D-46] y [D-53]. La salida
previsible es **propiedad por campo**, como ya hace [D-18] dentro de una fila: el acta pondría el esqueleto
—quién, cuándo, de qué tipo— y el club el desglose que la federación no publica —zona, lado, parte del
cuerpo, asistencia—. Es la división de §3.7 aplicada un nivel más abajo. **Pero no se decide aquí:** se
decide cuando existan los dos datos que faltan.

**Lo que se asume a cambio.** Que durante un tiempo se llama a un endpoint rico y se aprovecha un 5 % de lo
que devuelve. Es deliberado: el alcance ampliado depende de una observación pendiente, y ampliarlo a ciegas
—mapeando `"100"` a «gol normal» por conjetura— metería datos mal clasificados en las tablas que sostienen
toda la estadística.

### D-74 · La coordenada de la FCF deja de ser un problema: su web nueva tiene la forma de la RFFM

**Contexto.** El [Plan de desarrollo](./Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md) §7.2 y §10 dejaron abierta una
cuestión que había que resolver en **F2**, antes de escribir el segundo adaptador: **cómo encaja la
coordenada de la FCF en `federation_competition_id` y `federation_group_id`**, dos columnas cuya forma se
diseñó mirando a Madrid, donde la URL del calendario son cuatro parámetros sueltos ([Anexo RFFM §F.1]).

El problema era real y estaba bien planteado. Según el [Anexo FCF §C.2–§C.3], allí la coordenada era una
**ruta de *slugs*** —`/resultats/2526/futbol-11/tercera-catalana/grup-8`— en la que **el grupo no tenía
identificador propio**: solo el *slug* `grup-8`, que se repite en todas las competiciones. Guardarlo suelto
habría roto la unicidad `(season_id, federation_group_id)` que §3.5 da por supuesta, y las opciones sobre la
mesa eran las tres feas de siempre: meter la URL entera en una columna, guardar una ruta relativa que el
adaptador recompusiera, o cambiar el modelo.

**Lo que pasó: la pregunta se evaporó.** Al buscar una URL actual con la que fijar la decisión, resultó que
**la FCF ha rehecho su web y ahora publica una API JSON**. La reobservación está en [Anexo FCF §C.10], con
los volcados guardados. Su coordenada es hoy:

```
https://www.fcf.cat/es/competicio?temporadaId=22&disciplinaId=19308233&competicioId=58161860&grupId=58161861
```

| Columna del modelo (§3.7) | RFFM | FCF |
|---|---|---|
| `Season.federation_season_id` | `22` | `22` — **el mismo código y la misma etiqueta** |
| `Competition.federation_competition_id` | `26737701` | `58161860` |
| `Competition.federation_group_id` | `26737702` | `58161861` |

**Decisión: no se hace nada.** Tres códigos numéricos, tres columnas, uno a uno. No hay *slugs* que guardar,
no hay URL que componer, no hay columna que añadir y no hay nada que tocar en el *spec* —los tres campos son
`type: string, minLength: 1`, sin `pattern` ni `maxLength`—. **La unicidad `(season_id, federation_group_id)`
se sostiene en las dos federaciones por el mismo motivo**, que es el que §3.5 escribió pensando solo en una.

Esta entrada existe porque **una cuestión abierta que se cierra sin cambiar nada tiene que quedar cerrada por
escrito**, o el siguiente que lea el §7.2 del plan volverá a diseñar la solución de un problema que ya no
está.

**Lo que sí se lleva por delante, y no es poco.** El motivo por el que la coordenada era rara —*"esto no es
una API, es una web"*, [Anexo FCF §C.1]— ha dejado de ser cierto, y con él media docena de premisas que
sostenían otras decisiones. El inventario, decisión a decisión, está en [Anexo FCF §C.10.8]. Dos merecen
citarse aquí porque **su razón declarada ha caducado**:

- **[D-67]** justifica el `202` del alta en cascada con que *"la FCF cuesta ~34 peticiones y en línea daría
  timeout"*. Ahora cuesta **una**: `partidos?grupId=…` trae el calendario entero.
- **[D-56]** y §5.6 apoyan la regla de escritura y la cadencia semanal en que *"la FCF borra la fecha y la
  hora al jugarse el partido"*. Un volcado de una temporada **entera ya jugada** las conserva en **240 de
  240**.

**Ninguna de las dos se cambia aquí**, y es deliberado: las dos pueden seguir siendo correctas por otros
motivos —el `202` desacopla igual, y "vacío no sobrescribe" sigue siendo buena higiene con lo que la RFFM
hace con `hora`—. Lo que no pueden es seguir apoyándose en una evidencia falsa. **Se revisan al entrar en
F3**, que es la fase que implementa [D-56], y no antes: adelantarlo sería rediseñar la ingesta de Cataluña
—que es **F9**— con el trabajo de Madrid a medias.

**La lección, que es más general que este caso.** El proyecto documenta su ingeniería inversa en anexos
fechados y marca cada afirmación con **[C]**, **[I]** o **[N]** ([Anexo RFFM], convención de fiabilidad).
Esto demuestra para qué sirve: la marca **[C]** dice *"comprobado"*, no *"permanente"*. Un anexo de un
sistema de terceros tiene fecha de caducidad que nadie anuncia, y lo que la delata es ir a mirar. **Antes de
escribir un adaptador, revalidar su anexo** — cuesta media hora y aquí ha evitado escribir un
`FederationCoordinate` con dos representaciones para un problema inexistente.


### D-75 · «Vacío no sobrescribe» sobrevive a su ejemplo falso: lo que la sostiene es el coste asimétrico

**Esta entrada es la revisión que [D-74] dejó apuntada, y toca hacerla ahora**: F3 es la fase que implementa
[D-56], y el plan es explícito en que una regla no se da por buena con una razón caducada
([Plan §10](./Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md), cuestión 1).

**Lo que se cayó.** [D-56] construyó la regla sobre un caso concreto: *«cuando un partido se juega, la página
de la FCF deja de publicar la fecha y la hora»* ([Anexo FCF §C.6]), de donde salía que pisar «siempre»
**borraría el dato el lunes siguiente al partido, para siempre**. La reobservación del 2026-08-28 lo
desmiente: en un volcado de una temporada **entera ya jugada**, los 240 partidos conservan su `COMIENZO1`
([Anexo FCF §C.10.4]). El ejemplo estrella era de la web vieja, y esa web ya no existe.

**Lo que no se cayó, y sigue estando medido.** La fuente **calla de tres maneras distintas**, y las tres
llegan al mismo `nil`:

| Forma de callar | Observado en |
|---|---|
| Campo **vacío** — `goles_casa: ""`, `hora: ""` | [Anexo RFFM §F.5], muestras 1 y 2 |
| Campo **ausente** — la muestra 2 no trae `hora` en absoluto | [Anexo RFFM §F.5] |
| Campo **inservible** — `&nbsp;` y espacios duros dentro de campos numéricos | [Anexo RFFM §F.11] |

Y hay una cuarta que no es de la fuente sino **nuestra**: `federation_club_id` se **infiere** del nombre del
fichero del escudo y devuelve `nil` cuando no puede ([Anexo RFFM §F.4]); §3.7 exige que la ingesta **degrade**
en vez de fallar. Un `UPDATE` ciego convertiría cada degradación nuestra en un borrado suyo. [D-31] añade la
quinta: la clave puede faltar *«dentro de la propia RFFM en respuestas parciales»*.

**La razón nueva, que es la que hay que citar de ahora en adelante: los dos errores posibles no cuestan lo
mismo.**

| Si la regla se equivoca… | Qué cuesta |
|---|---|
| **Ignorar** un vacío que era información real | El valor viejo sobrevive **una pasada de más**. Se corrige **solo**: en cuanto la fuente vuelva a decir algo, gana ella |
| **Escribir** un vacío que era silencio | El valor **se pierde**. `Match` no tiene `PATCH` ([D-21]), así que **nadie** lo repone a mano; el único camino de vuelta es que la fuente lo republique — y si dejó de publicarlo, no lo hará |

**Decisión: la regla se mantiene literal, con el argumento cambiado.** No hace falta que ninguna federación
*borre* nada para que valga; basta con que a veces **callen**, que es lo observado en las dos. Donde antes se
citaba a la FCF, se cita esta asimetría.

**Lo que esto sí degrada, y conviene no disimularlo.** La segunda fila de la tabla de [D-56] —*con marcador,
la hora vacía se ignora*— ya no defiende un comportamiento **observado** sino uno **posible**. Se conserva
por tres motivos, en este orden: su coste de equivocarse es el de la fila 1 de la tabla de arriba (enseñar la
hora vieja de un partido ya jugado, que no la mira nadie); su beneficio es el de la fila 2; y la app heredada
de Madrid tiene una función dedicada a defenderse **exactamente de ese caso**, que es evidencia **[I]** de
que alguna vez ocurrió.

**Lo que se asume a cambio.** Que si una federación llegase a borrar a propósito la hora de un partido ya
jugado, no lo recogeríamos. No hay forma de distinguir eso de un silencio, y equivocarse por el otro lado es
peor.

**Y una consecuencia sobre §5.6 que es al revés de lo que parecía.** [D-74] anotó que el tope semanal *«como
requisito se quedó sin base»*. **Sigue siendo un requisito**, pero por otra decisión: [D-55]. En la FCF la
clasificación **solo se publica la vigente**, así que cada pasada semanal es la **única oportunidad** de
capturar el *snapshot* de esa jornada, y lo que no se capture se calcula ([D-15]) o no existe. Lo que cae es
el argumento de la fecha, no el tope.

---

### D-76 · El emparejamiento no sobrescribe, pero sí rellena el hueco

**El problema, que aparece al escribir la regla y no al leerla.** §3.7 clasifica `federation_team_id`,
`federation_club_id` y `federation_match_id` como campos *«solo la ingesta, y solo al insertar»*. Literal,
eso deja tiradas justo a las filas que la propia §3.7 anticipa: dice de esas claves que *«la ingesta puede no
lograr extraerlas»* y por eso son anulables. Una fila que **nació sin clave** no la recibiría nunca, y se
quedaría emparejándose por el **paso 2** de la cadena —nombre normalizado + categoría—, que es el escalón
declarado **inexacto**.

**Alternativas consideradas:**

| Opción | Por qué se descarta |
|--------|---------------------|
| Estricta: solo en el INSERT | Es la de arriba. Condena a la fila degradada a no recuperarse nunca, y el arreglo sería la operación de **fusión**, que no existe (§9) |
| Tratarlas como volátiles (gana la fuente) | Un renumerado de la federación **repuntaría filas en silencio**. §3.7 declara estas claves **inmutables** por eso mismo |

**Decisión.** `existing ?? incoming`: **nunca sobrescribe una clave que ya hay; sí escribe donde no había
nada.** Es el espejo exacto de la regla volátil —allí gana la fuente y el dato viejo es el respaldo; aquí
gana el dato y la fuente solo llega al hueco—, y esa simetría es lo que hace que las dos se puedan leer
juntas sin confundirlas.

**Por qué es seguro.** Rellenar un hueco no destruye nada; no hay dato que perder, que es la única cosa que
[D-75] protege. Y si la clave ya fuese de otra fila, el `UNIQUE` de §3.5 lo para: sale un duplicado que
fusionar, que es el caso que §9 ya contempla.

**En qué se diferencia de un campo de propiedad, que es la confusión fácil.** En `Team.opponent_club_id` un
`nil` **sí es un valor** —significa «este equipo es mío» ([D-20])— y rellenarlo desharía la reclamación del
administrador. En una clave de emparejamiento un `nil` significa «no se pudo extraer». Mismo `nil`, dos
lecturas opuestas: por eso son dos clases de campo y no una.

**Lo que se asume a cambio.** Si el emparejamiento que llevó hasta esa fila fue el inexacto y se equivocó, se
le estampa una clave ajena. No es una regresión —esa fila ya se venía casando mal por nombre, y seguiría
haciéndolo—, pero sí **congela** el error. A cambio lo hace legible: un identificador mal puesto se ve en la
fila; un emparejamiento por nombre mal hecho, no.

**Y un límite que hay que respetar en F4, donde se escribe la cadena.** Esto **no** puede convertirse en un
enganche automático por la puerta de atrás: [D-66] es explícito en que la ingesta no reconoce equipos propios
—*«lo que encuentra y no reconoce es, por construcción, de un `OpponentClub`»*— y [D-67] hace del enganche un
acto deliberado del administrador. Que el paso 2 de la cadena no vaya a buscar entre los equipos propios sin
emparejar es responsabilidad **de la cadena**, no de esta regla.


---

### D-77 · El paso 2 de la cadena de equipos lleva la letra: §3.7 fusionaría el A y el B del mismo club

**El problema, que aparece al escribir el segundo escalón y no al leerlo.** §3.7 define el paso 2 de la
cadena de equipos como *"**nombre normalizado** (sin la letra, sin puntuación, sin acentos) **más
categoría**"*, y razona por qué el nombre a secas no vale citando [Anexo RFFM §F.3]: *"casar por nombre
habría **fusionado dos equipos distintos en uno**"*, porque el Celtic Castilla 'A' se llama igual en
infantil que en cadete.

**Pero la categoría solo cierra esa mitad.** La clave única de `Team` es (`opponent_club_id`, `category`,
`letter`, `gender`, `modality`) (§3.5), y un club con dos equipos **en la misma categoría** —el "Infantil A"
y el "Infantil B"— comparte nombre **y** categoría. Con el paso 2 tal como está escrito, los dos son
candidatos indistinguibles: no es que empareje mal, es que **no puede emparejar**, y esa mitad de la liga se
queda sin ingerir cada semana.

**Y las otras dos columnas de la clave faltaban por el mismo motivo.** `gender` ([D-58]) y `modality`
([D-07]) tampoco los publica la fuente por equipo, y también distinguen equipos: el "Infantil A" masculino y
el femenino son equipos distintos, y el de fútbol-11 y el de fútbol-sala también.

**Decisión.** El paso 2 compara **la clave única entera**, con el club alcanzado por su nombre normalizado en
vez de por su id: `(nombre del club, category, letter, gender, modality)`. Las tres piezas que la fuente no
publica —categoría, género y modalidad— **se heredan de la `Competition`** que se está sincronizando, que es
exactamente lo que [D-58] y [D-07] ya establecían para el alta; en el código viajan juntas como
`CompetitionScope`, para que la firma diga de dónde vienen.

**Por qué es barato.** La letra **la publica la fuente** —embebida entre comillas simples al final del
nombre, [Anexo RFFM §F.5]— y **el adaptador de F2 ya la separa** (`RFFMValue.teamName`). No hace falta un
dato nuevo, ni una llamada más, ni una confirmación del administrador.

**Un matiz sobre el `nil` de la letra, que es la confusión fácil con [D-76].** Aquí `nil == nil` **sí** es lo
correcto: un club sin filial no tiene letra, y eso es un **valor** —«el único equipo»—, no un hueco. Es lo
contrario que en la clave de federación, donde `nil` significa «no se pudo extraer» y comparar dos ausencias
empareja filas al azar. §3.5 ya lo tenía previsto al pedir `NULLS NOT DISTINCT` para esa clave única.

**Lo que se asume a cambio.** Que la letra que publica la fuente y la que tiene la fila almacenada coincidan.
Si la federación cambiara a un equipo de letra, el paso 2 dejaría de reconocerlo y se daría de alta uno
nuevo — el mismo desenlace que cualquier otro cambio en el escalón inexacto, y el mismo arreglo: la fusión
(§9).

---

### D-78 · El «si no» de la cadena es «si el paso anterior no resolvió», no «si el dato no viene»

**Dos lecturas de una conjunción, y una de ellas deja a [D-76] sin ocurrir jamás.** §3.7 encadena los
escalones así: *"1. `federation_team_id` / `federation_club_id`, **si vienen**; 2. **si no**, nombre
normalizado (…)"*. La lectura literal —*"si no vienen"*— convierte el paso 2 en la rama del dato ausente.

Con esa lectura, sigue el caso que [D-76] existe para atender: una fila que **nació sin clave** porque el
club no tenía escudo ([Anexo RFFM §F.4]). El día que la federación publica el escudo, la fila entrante **sí**
trae clave; el paso 1 no encuentra a nadie —la fila almacenada la tiene nula— y el paso 2 está cerrado
porque el dato *sí* venía. Resultado: alta nueva, duplicado, y el *"sí rellena el hueco"* de [D-76] sin un
solo caso en el que aplicarse.

**Decisión.** El *"si no"* es **«si el escalón anterior no resolvió»**. Un escalón que no encuentra
candidato cede el turno al siguiente, traiga o no traiga el dato.

**Y su reverso, sin el cual abrir el paso 2 sería un agujero.** Si el candidato **ya tiene** clave y es
**otra**, la fuente está afirmando que son dos entidades distintas —dos clubes homónimos, o un renumerado—.
Emparejarlos los fusionaría en silencio, que es justo lo que §3.7 evita al declarar estas claves inmutables.
Así que **el paso 2 de equipos y clubes solo mira a los candidatos sin clave**, que es exactamente el
conjunto al que [D-76] quiere llegar.

**La cadena de partidos hace lo contrario, y la asimetría es la de [D-31].** Allí el paso 2 son las
coordenadas: FK internas ya resueltas más el `UNIQUE(round_id, home_team_id, away_team_id)` de §3.5, o sea
un escalón **exacto**. Un `federation_match_id` distinto no es prueba de que sean dos partidos —solo puede
significar que la federación reemplazó el acta—, y descartar al candidato daría de alta un partido que ese
mismo `UNIQUE` rechazaría: un fallo de ingesta en vez de un emparejamiento. **Donde el paso 2 es inexacto, la
clave que contradice descarta; donde es exacto, no.** Que la clave vieja no se pierda lo garantiza
`UpsertPolicy.matching`, que solo rellena huecos.

**Alternativa descartada: dejar la lectura literal y arreglar los huecos con la fusión.** Es la que [D-76] ya
descartó por su cuenta —*"condena a la fila degradada a no recuperarse nunca, y el arreglo sería la operación
de **fusión**, que no existe (§9)"*—. Esta entrada solo añade dónde se implementa esa decisión: en la
conjunción de la cadena, no en la política de *upsert*.

---

### D-79 · La ambigüedad del paso inexacto no se resuelve: se reporta, y sin columna nueva

**El caso que §3.7 no contempla.** El paso 2 de equipos y clubes es **inexacto por declaración propia**, así
que puede devolver **más de un** candidato igual de bueno. Y el `UNIQUE(name)` de `OpponentClub` (§3.5) no lo
impide: es único sobre la **grafía almacenada**, no sobre la normalizada, y `"C.D. Fútbol Tres Cantos"` y
`"CD Futbol Tres Cantos"` son dos filas legales que normalizan igual.

**Alternativas consideradas:**

| Opción | Por qué se descarta |
|--------|---------------------|
| Dar de alta (caer al paso 3) | Produce **el duplicado que la cadena existe para evitar**, y sin dejar rastro de por qué |
| Quedarse con el primero | Congela un emparejamiento posiblemente equivocado — el riesgo del que avisa [D-76] al estampar la clave, pero sin la excusa de que el candidato fuese único. Y es **no determinista** en la práctica: depende del orden de la consulta |

**Decisión.** Un tercer desenlace, `ambiguous`, con los candidatos dentro. La ingesta **ni empareja ni
crea**: deja la fila fuera de esa pasada y la reporta. Es material directo para la operación de fusión que §9
ya tiene prevista.

**Y de aquí sale la otra mitad: «marcada para revisión manual» no es una columna.** §3.7 remata el paso 3 con
*"alta nueva **marcada para revisión manual** (§5.1)"*, y esa marca **no existe** — §3.2 no la lleva y §5.1
no la menciona. Podría añadirse un `needs_review`, pero sería exactamente la clase de bandera que [D-18]
rechazó al resolver el *upsert* *"por clases de campo, sin banderas nuevas"*.

Lo que hace revisable un emparejamiento es **saber por qué escalón se supo**, y eso es un dato del
resultado, no de la fila: la cadena devuelve el escalón junto al identificador (`federationKey`,
`normalizedName`, `coordinates`) y quien lo reporta es el *job* de F6. **Cero columnas nuevas**, igual que
F3.

**Lo que se asume a cambio.** Una fila ambigua **no se ingiere** hasta que alguien deshaga el empate, así que
un duplicado en `OpponentClub` puede congelar los partidos de ese club. Es preferible al reverso —ingerirlos
mal atribuidos— porque `Match` no tiene `PATCH` ([D-21]) y el dato mal atribuido no se corrige, mientras que
el que falta llega en la pasada siguiente. Es el argumento de coste asimétrico de [D-75] aplicado al
emparejamiento.

---

### D-80 · La normalización de nombres se equivoca a propósito hacia el mismo club

**Qué hay que decidir.** El paso 2 compara *"nombre normalizado"* (§3.7), y normalizar es elegir qué
diferencias **no** cuentan. Cada elección tiene una forma de fallar, y las dos no cuestan lo mismo: **no
reconocer al mismo club** duplica una fila cada semana; **confundir dos clubes** produce un empate que
[D-79] deja fuera y reporta.

**Decisión.** Ante la duda, plegar. En concreto, dos elecciones que la versión evidente hace al revés:

| Elección | La evidente | La tomada, y por qué |
|---|---|---|
| La `ñ` | No plegarla: en español es letra propia, no una `n` con adorno, y el *locale* `es_ES` lo respeta | **Plegarla**, con *locale* fijo `en_US_POSIX`. La fuente escribe en mayúsculas y sin acentos ([Anexo RFFM §F.5]); que `"PENA"` y `"Peña"` sean dos clubes es el error caro. Fijar el *locale* además hace la comparación **determinista**, condición para que un test signifique algo |
| La puntuación | Tratar cada signo como **separador**, para que `"C.D."` no se pegue a la palabra siguiente | **Que desaparezca**, espacios incluidos. Como separador, `"C.D."` da `"c d"` y `"CD"` da `"cd"`: **el administrador escribiendo las siglas sin puntos rompe el emparejamiento**, que es literalmente lo que la normalización existe para impedir. Y el miedo que justificaba la otra opción se disuelve al quitar también los espacios: sin fronteras, no hay nada a lo que pegarse |

**Lo que la normalización deliberadamente no hace: quitar la letra.** §3.7 pide el nombre *"sin la letra"* y
**ya llega así**: la separa el adaptador (`RFFMValue.teamName`, F2), y del lado del modelo `OpponentClub.name`
tampoco la lleva —la letra es de `Team` (§3.2)—. Repetir el recorte sería una segunda versión de la misma
regla en otra capa, y además frágil: quitar *"la última letra suelta"* se come la `F` de `"C.F."`.

**Lo que se asume a cambio.** Dos clubes que de verdad se llamen `"Peña X"` y `"Pena X"` en la misma
competición saldrían ambiguos, y alguien tendría que mirarlos. Es el desenlace de [D-79], que existe
precisamente para que el sesgo de esta entrada sea seguro.

---

### D-84 · El calendario de la RFFM no da 404: o `calendar: null`, o el calendario de otra competición

> ### ⚠️ Enmienda del 2026-09-02 · la causa que esta entrada daba era falsa
>
> **Decía que la RFFM reutiliza los códigos de competición y grupo entre temporadas. No los reutiliza.** Lo
> corrigió el desarrollador con tres URLs reales de la propia web:
>
> | Competición | Temporada | `competicion` / `grupo` |
> |---|---|---|
> | PREFERENTE AFICIONADO · G1 | 2026-27 | `26737701` / `26737702` |
> | PREFERENTE AFICIONADO · G1 | **2025-26** | **`24037456` / `24037457`** |
> | PRIMERA DIVISIÓN AUTONÓMICA CADETE · G1 | 2026-27 | `26737737` / `26737738` |
>
> La misma competición tiene **códigos distintos en cada temporada**, y cada temporada recibe un bloque nuevo
> (`240374xx` → `267377xx`).
>
> **Lo que pasa de verdad, medido contra el servidor vivo el 2026-09-02:** `competicion` + `grupo`
> determinan la competición **por completo**, y **`temporada` se ignora**.
>
> | Coordenada | Devuelve |
> |---|---|
> | `temporada=22` + `26737701/26737702` | PREFERENTE AFICIONADO |
> | `temporada=21` + `24037456/24037457` | PREFERENTE AFICIONADO |
> | **`temporada=22`** + `24037456/24037457` | PREFERENTE AFICIONADO |
> | **`temporada=21`** + `26737701/26737702` | PREFERENTE AFICIONADO |
>
> **Cómo se llegó a la conclusión equivocada, y esto es lo que de verdad hay que llevarse:** *la fuente
> respondió lo que se le preguntó*. El campo `calendar.temporada` del `__NEXT_DATA__` **es el eco del
> parámetro**, no una propiedad del calendario devuelto. Medido el 2026-09-02 sobre los **mismos** códigos
> `24037456/24037457`:
>
> | Se pide | `calendar.temporada` responde | Fechas reales de los partidos |
> |---|---|---|
> | `temporada=21` | `2025-2026` | 01-02-2026 → 31-05-2026 |
> | `temporada=22` | **`2026-2027`** | **01-02-2026 → 31-05-2026** — *las mismas* |
> | `temporada=23` | `''` (no existe) | — |
>
> Así que quien capturó los volcados **vio la respuesta decir «2026-2027»** y concluyó, razonablemente, que
> era otra temporada. No lo era. **Una fuente que devuelve tu propio parámetro como si fuera un dato es una
> trampa que ninguna cantidad de rigor al medir evita** — solo evitarla saber que está ahí. Ahora lo está.
>
> **Y la decisión de abajo se mantiene entera**, porque la conclusión no dependía de la causa: sigue siendo
> cierto que **una coordenada equivocada no da 404 y devuelve un calendario perfectamente parseable de otra
> cosa**. Solo cambia *por qué*: no porque los códigos se repitan, sino porque **`temporada` es decorativa** y
> un dígito mal en `competicion`/`grupo` cae en otra competición real —los códigos son densos: `24037456` y
> `24037548` existen los dos—.
>
> **Corrección de rótulo del 2026-09-15, y va aquí porque es la misma lección otra vez.** Esta entrada se
> tituló *"Una coordenada **caducada** no da 404"* y **el título sobrevivió trece días a su propia
> enmienda**: la corrección de arriba reescribió el cuerpo y nadie tocó el rótulo ni la fila del índice, que
> es **lo único que se lee al escanear la bitácora**. Y el rótulo decía justo lo falsado —que un código se
> estropea solo con el tiempo—, cuando lo medido es lo contrario: **los códigos no caducan**, siguen sirviendo
> para siempre y sin error el calendario de su temporada, que es la respuesta correcta. Quien se equivoca es
> un humano copiando la URL del año pasado. Lo encontró el desarrollador leyendo el índice, después de que la
> sesión de F7 repitiera el error del rótulo al clasificar un volcado. **Enmendar una entrada incluye enmendar
> su título**; si no, la versión falsada es la que sigue circulando.
>
> **Lo que la corrección sí cambia, y es nuevo:** el riesgo principal ya no es *"la misma coordenada en otra
> temporada"*, es **la coordenada que se queda vieja**. Como los códigos cambian cada año, una URL del año
> pasado sigue devolviendo el calendario del año pasado **para siempre y sin error**. Y contra eso
> `federation_name` es una guarda **débil**, porque el nombre de una competición suele ser el mismo todos los
> años. Ver la nota al final de esta entrada.

**Cómo se descubrió.** Capturando los volcados de F5, al comparar dos coordenadas de competiciones distintas
(ver la enmienda de arriba para la causa correcta).

**Lo que confirma.** La regla de §3.5 de que `Competition` se identifica por (`season_id`,
`federation_group_id`) y **nunca por el grupo a secas**. Con la enmienda queda **reforzada por otro camino**:
los códigos no se repiten, así que cada temporada trae una `Competition` nueva con coordenada nueva — y
`season_id` en la clave es lo que hace que eso sea expresable.

**Lo que rompe.** La premisa del canario de Plan §4.4: *"un 404 tiene que decir una cosa y un parseo fallido
otra"*. **La RFFM no da 404 nunca** en esta ruta. Dice que no de dos maneras, y las dos son `200`:

| Coordenada mala | Respuesta |
|---|---|
| `competicion`/`grupo` inexistentes | `200` con **`calendar: null`** |
| `temporada` inexistente **o simplemente otra** | `200` con el calendario que digan `competicion`/`grupo`. **El parámetro se ignora siempre** (medido 2026-09-02) |
| Coordenada **de otra competición**, válida | `200` con un calendario perfectamente parseable **de otra cosa** |

> **Dos acotaciones sobre esta tabla, añadidas el 2026-09-15 al revisarla con el desarrollador.**
>
> **(1) El `200` de la primera fila está medido** (2026-09-15, el desarrollador desde su terminal):
>
> ```
> curl -sS -o /dev/null -w '%{http_code}\n' \
>   '…/competicion/calendario?temporada=21&tipojuego=1&competicion=99999999&grupo=99999999'
> → 200
> ```
>
> Hacía falta porque el volcado `RFFM-calendario-coordenada-inexistente.html` es **solo el cuerpo**: el código
> HTTP no se guardó, y hasta hoy la fila se apoyaba en una deducción —Next.js sirvió
> `page: "/competicion/calendario"` y no `"/404"`, con `gssp: true` y sus props completas—. La deducción era
> correcta, y aun así valía la pena gastar una petición: **una deducción buena y una medición no son la misma
> clase de cosa**, y esta entrada existe precisamente porque una premisa heredada resultó falsa. Al recapturar
> un volcado, **anotar el código HTTP**: cuesta un `-w '%{http_code}'` y evita la duda tres años después.
>
> **(2) Esta tabla es del CALENDARIO, que es una página HTML** — pero la conclusión se extiende, y **medida**.
> El 2026-09-15 se comprobó `/api/standings?idGroup=99999999&round=1`: **`200` y `null` a secas**, cuatro
> bytes ([Anexo RFFM §F.18]). Así que **en la RFFM el código HTTP no distingue una coordenada mala en ninguna
> de las dos rutas medidas**.
>
> **Lo que sí cambia entre ellas es la forma del "no", y por eso la medición hacía falta igual:** el
> calendario sirve la página entera con **un campo** a nulo (`pageProps.calendar`); la API devuelve **el
> documento entero** nulo. La detección no se copia: allí se mira un campo, aquí hay que decodificar a
> opcional y tratar el `nil` como `coordinateNotFound` — decodificar al sobre daría un `DecodingError`, que es
> `malformedResponse`, que es la falsa alarma que el punto 2 de la decisión existe para evitar.

La tercera es la peligrosa: no hay ningún síntoma técnico. Sin guarda, la pasada escribiría un calendario
cadete dentro de una competición senior, y los equipos que creara heredarían de ella la categoría equivocada
([D-07]). Nada lo arreglaría después: `Team` no tiene `PATCH` de categoría ([D-66]) y `Match` no tiene `PATCH`
en absoluto.

**Decisión, en tres sitios distintos:**

1. **La ingesta se para antes de escribir nada** si el nombre que publica la fuente no es el que se guardó en
   `Competition.federation_name`. La evidencia con la que detectarlo **ya existía**: [D-72] la guarda como
   procedencia y no como rótulo, y ésta es la primera vez que se cobra. Los dos silencios no paran nada —sin
   nombre guardado es la **primera** pasada, y una fuente que calla no contradice ([D-56]).
2. **El parser distingue coordenada mala de formato cambiado**: `calendar: null` y `temporada` vacía se llaman
   `coordinateNotFound`, no `malformedResponse`. Si no, el canario gritaría *"¡han cambiado la forma!"* cada
   vez que alguien se equivoque de número — la bandera que grita siempre de la que avisa el propio Plan §4.4.
3. **El canario compara el nombre**, además de pasar el parser.

**Y con eso el canario tiene cuatro señales, no dos:** sin red · coordenada mala · código HTTP raro · formato
cambiado. Solo la última es para lo que existe.

**La lección, otra vez la de [D-74].** Una premisa del diseño sobre un sistema de terceros **no se hereda: se
mide**. Ésta llevaba escrita desde F2 y era falsa; se cayó a la primera petición que se le hizo.


**Nota abierta de la enmienda: falta una guarda, y no es la que parece.** El caso que queda sin cubrir es la
**coordenada que se queda vieja**: mismo nombre de competición, así que `federation_name` no la caza.

**La tentación es comparar la etiqueta de temporada, y sería una guarda que no puede fallar.**
`FederationCalendar.seasonLabel` sale de `calendar.temporada`, que es **el eco del parámetro que enviamos** —y
lo enviamos desde `Season.federation_season_id`—. Comparar eso con `Season.label` es comparar un dato consigo
mismo: parecería protección y no lo sería. **Que quede escrito, porque es el error natural.**

**La señal que sí es dato son las fechas de los partidos.** No son eco: con `temporada=22` sobre los códigos
de 2025-26, el calendario sigue trayendo partidos del **01-02-2026 al 31-05-2026**. Y `Season` ya deriva su
ventana de la etiqueta (§3.2, del 1 de julio al 30 de junio), así que la guarda es *"¿caen los partidos dentro
de la temporada a la que digo que pertenece esta competición?"*.

**No se implementa en esta enmienda a propósito**: corregir una afirmación falsa y añadir una regla nueva son
dos cosas, y la segunda merece su propia entrada — con su decisión sobre qué hacer con el partido aplazado que
se sale del rango por un día. **Esa entrada ya existe: es [D-91]**, escrita el 2026-09-13 cuando F6-bis fue a
decidir dónde vive la evidencia de la coordenada.

---

### D-91 · La temporada de un calendario la prueban sus fechas, no su etiqueta ni su nombre

*Escrita el 2026-09-13, al preparar la primera mitad de F6-bis. Cierra la nota abierta que dejó la enmienda
de [D-84] y su evidencia es [Anexo RFFM §F.17].*

**Qué hay que decidir.** [D-84] paró la pasada cuando el **nombre** de la competición no coincide con
`Competition.federation_name`. Eso caza *"me he equivocado de competición"*. Lo que no caza —y es el error
que ocurre **cada verano**— es *"me he traído los códigos de la temporada pasada"*, porque la coordenada de
la RFFM **lleva la temporada dentro** (cada año es un bloque nuevo, §F.16) y **nada en la respuesta lo dice**.

**El dato que lo cierra, medido el 2026-09-13 sobre PRIMERA CADETE Grupo 4** (§F.17): los rótulos
`competicion` y `grupo` son **idénticos** en 25-26 y 26-27, así que la guarda del nombre **no puede** detectar
el desfase de un año. Las fechas, en cambio, se van **un año entero**: 27-09-2025 → 24-05-2026 contra
26-09-2026 → 22-05-2027.

| Candidato a evidencia | Sirve | Por qué |
|---|---|---|
| `calendar.temporada` / `seasonLabel` | **No** | Es el **eco** de nuestro propio parámetro (§F.16). Comparar eso con `Season.label` es comparar un dato consigo mismo: una guarda que no puede fallar |
| Nombre de competición o de grupo | **No para esto** | Idénticos entre temporadas (§F.17). Sí sirven para *otra competición*, que es lo que ya hace [D-84] |
| Una columna de evidencia nueva | **No haría falta** | Guardaría un nombre, y el nombre es justo lo que no distingue. Migración a cambio de nada |
| **Las fechas de los partidos** | **Sí** | No son eco, las publican **las dos** federaciones (`fecha` en la RFFM, `COMIENZO1` en la FCF) y `Season` ya tiene su ventana derivada de la etiqueta (§3.2) |

**Decisión.** Antes de escribir, la pasada comprueba que **la fecha mediana del calendario cae dentro del
rango de la `Season`** a la que pertenece esa `Competition`. Si no cae, se para sin escribir, igual que con
[D-84], y el motivo va a `IngestionRun.error` ([D-85]).

**Por qué la mediana, que es la parte que la nota abierta dejó sin decidir.** El problema era *"¿qué hago con
el partido aplazado que se sale del rango por un día?"*, y las alternativas obvias fallan por los dos lados:

- **Todas las fechas dentro** → un solo partido aplazado a julio tumba la sincronización de la competición
  entera, **y para siempre**, porque el aplazamiento no se va a deshacer.
- **Que los rangos se solapen** (mínimo y máximo contra la ventana) → tolera el aplazado, pero es
  **sensible a un solo valor**: un calendario de 25-26 con un partido reprogramado en julio de 2026 solapa
  con la temporada 26-27 y pasaría la guarda.
- **Un umbral** (*"el 80% dentro"*) → hay que justificar el número, y no hay dato que lo justifique.

La mediana no tiene umbral que discutir y es **inmune a los extremos**: un desfase de temporada mueve la
mitad del calendario doce meses, y un puñado de aplazados no la mueve. La regla se lee en una frase: **la
temporada de un calendario es la de la mitad de sus partidos.**

**Dónde vive.** En el **Dominio**, junto a `requireSameSource` de [D-84] —son la misma clase de guarda, con
la evidencia distinta— y la llama la pasada antes de escribir. **No añade columnas, no añade llamadas de red
y no toca el puerto**: `FederationMatch.date` ya está ahí desde F2.

**Las dos guardas son complementarias, no alternativas**, y conviene tenerlo escrito porque cubren errores
distintos:

| Error del administrador | Quién lo caza | En la FCF |
|---|---|---|
| Códigos de **otra competición**, misma temporada | El nombre ([D-84]) | **Ciega**: su calendario no publica nombre (`A-1`/H-09) |
| Códigos de **la temporada pasada**, misma competición | **Las fechas (esta decisión)** | **Funciona igual**: publica fecha en todos sus partidos |

**Consecuencia asumida.** Un calendario **vacío** —competición recién publicada, sin jornadas— no tiene
mediana, y ahí la guarda **no opina**: no es evidencia de nada, y parar la primera pasada de una competición
nueva sería el mismo error que [D-56] evita al no tratar un silencio como un dato.

---

### D-95 · La FCF queda fuera del alcance: su fuente no está en condiciones de ingeniería inversa

**Contexto.** **F9** era el adaptador de la FCF, y llegaba con los deberes hechos: [D-74] había medido que su
web nueva publica API JSON con la forma de la RFFM, [Anexo FCF §C.10] tenía los volcados, §C.11 había
corregido la única inferencia que quedaba dentro, y F6-bis se había adelantado a arreglar el sobre del puerto
*"antes de que F7 y F8 lo copien"* precisamente para que el segundo adaptador cupiera sin rediseñar nada. El
plan lo estimaba como la fase barata: *"el calendario entero en **una** petición"*.

La fase abrió, y lo primero que hizo fue lo que [D-74] dejó escrito como regla —**revalidar el anexo antes de
escribir el adaptador**—. Lo medido está en [Anexo FCF §C.12] y son tres cosas:

1. **La clasificación publica cuatro de sus ocho contadores inservibles.** `played`, `won`, `drawn` y `lost`
   son **la cifra de casa y la de fuera concatenadas sin separador**: `played: "1515"`, `won: "107"`,
   `lost: "311"`. Medido 16/16 filas contra los 240 partidos del mismo grupo. `goalsFor` y `goalsAgainst`, en
   la misma fila, **sí son totales**.
2. **Dice que no con el contenedor vacío.** Una coordenada inexistente devuelve `200` y `{}` el calendario,
   `[]` los goleadores, `{"data":[]}` la clasificación — donde la RFFM devuelve `null` y se distingue.
3. **Cambió de forma en 23 días y hacia atrás.** La misma URL pasó de 21 a 23 claves por partido y empezó a
   pegar la letra al nombre del equipo, **también en una liga terminada en mayo**.

---

**La alternativa tentadora era escribirlo igual**, porque el calendario —que es el 80 % de la ingesta— está
impecable: `CODACTA` único en 240/240, la jornada en su clave, `COMIENZO1` con formato constante, el club
como campo propio. Se descarta, y no por volumen de trabajo:

- **Lo de la clasificación no es un parseo incómodo: es un dato que no está.** La partición no se puede
  deshacer con una regla —`"115"` admite `1‖15` y `11‖5`, las dos válidas— y la única comprobación cruzada
  disponible, `3·G + E = puntos`, **ya falla en una fila medida**: MANLLEU calcula 39 y la fuente publica 38,
  con `sanction: 0` (§C.12.2). Cualquier adaptador que devolviera esos cuatro números los estaría
  **inventando**, que es exactamente lo que el puerto dice de sí mismo que no se hace: *"un `nil` aquí
  significa «la fuente no lo dijo»"*.
- **Y está roto en el lado de ellos, no en el nuestro.** Su propio frontal pinta `children: e.played`, sin
  partir: la web de la FCF muestra **`1515`** en la columna de partidos jugados. O sea que **es un defecto que
  van a arreglar**, y el día que lo arreglen la forma buena del adaptador cambia. Construir ahora es
  comprometerse con una forma que caduca cuando desplieguen.
- **La tercera medición es la que decide.** Una fuente que reescribe campos de datos cerrados y añade claves
  sin avisar, en 23 días, no es una fuente estable contra la que fijar un contrato. [D-74] ya se llevó por
  delante medio anexo una vez; esto es el mismo fenómeno con el cronómetro más corto.

---

**Decisión: la FCF sale del alcance, y sale sin tocar una sola línea de código.** Lo importante es que
**aplazarla no cuesta nada porque el sistema ya lo hacía bien**:

| Pieza | Qué hace hoy con `fcf` | Por qué está bien |
|---|---|---|
| `FederationCode.fcf` | **se queda en el enumerado**, con sus capacidades declaradas | Quitarla no destensaría el `CHECK` de un *schema* que ya existe ([D-90]) y tiraría lo medido |
| `CatalogFederationClientProvider` | devuelve `nil` | El `switch` exhaustivo obliga a decir *"todavía con nada"*, que es información |
| `POST /v1/ingestion-runs` | **501** por sus dos puertas, con cuerpo RFC 7807 | Es el arreglo de `H-28`: la guarda se comprobó en `plannedCompetitions` justo para esto |
| El recorrido del job | salta el club y **no le deja pasadas fallidas** | [D-85]: no hay fallo que registrar, hay federación sin adaptador |

**Lo que sí cambia es el alcance de negocio, y conviene decirlo sin adornos: un club catalán no se puede dar
de alta con ingesta.** Y eso aterriza en **F10**, que es la fase del enganche ([D-67]): allí el *"no hay
adaptador"* deja de ser un borde raro y pasa a ser el camino normal para media España. `H-28` ya lo avisaba
—*"`/federation-link` va precisamente sobre enganchar una federación"*—; lo que F10 tiene que decidir es
**cómo se lo cuenta el `/preview` a un administrador catalán**, que es una frase en una pantalla y no
arquitectura.

---

**La condición de reapertura, que es lo que hace que esto no sea un abandono.** F9 se retoma cuando se
cumplan las dos:

1. **`classificacio` deja de concatenar.** Se comprueba en una llamada:
   ```sh
   curl -s "https://www.fcf.cat/api/competition/classificacio?grupId=54322937" \
     | jq -r '[.data[].played] | unique'     # hoy → ["1515"] · arreglado → ["30"]
   ```
2. **Dos capturas separadas de la misma URL devuelven la misma forma**, o sea que se ha acabado la obra.

Y al retomarla quedan **dos decisiones ya identificadas y sin tomar**, las dos con su coste medido en
§C.12.4 y §C.12.5: qué hacer con el `[]` —tratarlo como coordenada mala protege la retirada de [D-94] al
precio de una pasada fallida por semana mientras la liga no arranca— y si la guarda de [D-84] se tapa con la
segunda llamada a `grupos?competicioId=…`, que es la mitad *"otra competición"* de `H-09` y tiene candidato
medido.

---

**La lección, que es de método y ya va por la tercera vez.** [D-74] la enunció —*"antes de escribir un
adaptador, revalidar su anexo"*—, F8 la cobró en pequeño con la errata de la numeración de entidades, y aquí
la regla **ha evitado escribir una fase entera**. Media jornada de `curl` y `jq` contra dos días de adaptador,
tests y mutación sobre una fuente que iba a cambiar debajo.

Y trae una consecuencia sobre el propio método que conviene guardar: **el sitio donde se mide no es solo el
JSON**. Lo que convirtió *"esto parece raro"* en *"esto está roto y no es nuestro"* fue bajarse el `chunk` de
JavaScript de la web del proveedor y ver que él tampoco lo parte. **Cuando un campo no cuadre, mirar qué hace
la fuente con su propio dato** — es la diferencia entre aplazar una fase con argumento y aplazarla por
sospecha.

## Contrato de la API

### D-21 · El BFF corrige lo que la ingesta trae; nunca lo crea ni lo borra

**Contexto.** El modelo de datos es **común** al BFF y a la ingesta, pero actúan sobre él de forma distinta.
La versión anterior del contrato aplicaba la idea a medias: enunciaba "lo que crea la ingesta no se crea por
el BFF" y acto seguido abría dos excepciones, `POST /opponent-clubs` y `POST /teams`.

**Por qué la asimetría es real.** **Corregir es inocuo** frente al emparejamiento (la ingesta sigue
encontrando la fila por su `federation_*_id`). **Crear y borrar bifurcan la identidad**: una fila creada a
mano nace **sin código de federación**, así que la siguiente sincronización no la reconoce y **la duplica**;
una fila borrada que la federación sigue publicando **reaparece**.

**Por qué caen las dos excepciones:**

- **`POST /opponent-clubs`** se justificaba "para un amistoso". **Ese caso no existía:** un amistoso necesita
  un `Match`, que necesita `Competition` y `Round` que ninguna federación publica. El club rival dado de alta
  a mano no podía usarse para nada.
- **`POST /teams`** se justificaba para equipos fuera de competición federada. Además de (a) no poder tener
  partidos y (b) duplicarse al sincronizar, tenía un fallo terminal: al reclamar después la fila ingerida
  habría **dos equipos propios** con la misma categoría, letra, género y modalidad → **409 de la unicidad sin
  salida**. El alta manual no duplicaba: **bloqueaba el *onboarding***.

**Decisión.** Regla general, con matriz de propiedad operación a operación en §5.1 y **tres papeles** por
entidad: entrada de la ingesta, salida de la ingesta y dominio manual.

**Consecuencias asumidas:**
- `Team` y `OpponentClub` pierden `POST` y `DELETE`; para duplicados hace falta una **fusión** (pendiente).
- `Match` queda de **solo lectura** en el BFF: el detalle manual son sus **hijos** (`Goal`, `Card`,
  `Appearance`), no sus campos.
- **No hay amistosos.** Fuera de alcance, y es lo que retira el último argumento del `POST` de
  `OpponentClub`.

> **Afinado por [D-66].** La regla era demasiado gruesa. Lo que tiene dientes es **«no crea ni borra filas
> *emparejadas* con la federación»**: una fila sin `federation_team_id` no tiene segundo escritor, así que no
> puede duplicarse al sincronizar ni reaparecer tras borrarla. **`Team` recupera `POST` y `DELETE`** mientras
> esté sin emparejar; el 409 que este análisis temía lo causaba que la ingesta **también** creara propios, no
> el `POST`. Todo lo demás de esta entrada sigue vigente, `OpponentClub` incluido.

---

### D-22 · `Competition` es entrada de la ingesta: tiene `POST`, y el alta es en dos pasos

**Corrección de una decisión previa.** El contrato dejaba `Competition` **sin `POST`** "porque la crea la
ingesta al sincronizar — recorrer la cadena de selección es trabajo de la ingesta". **La premisa era falsa**
([D-16]): nadie descubre su grupo. Sin `POST` no hay forma de empezar.

**Decisión 1.** `Competition` recupera `POST`, `PATCH` y `DELETE`: es **configuración**, igual que `Season`.

**Decisión 2 — el alta es en dos pasos.** `POST /v1/competitions/preview` recibe la URL pegada, llama a la
federación **sin persistir nada** y devuelve modalidad, categoría, división, grupo, jornadas y **la lista de
equipos**; `POST /v1/competitions` confirma. Es **verificación**, no descubrimiento: no expone la navegación
de la federación, solo comprueba la coordenada ya elegida. Justificación del riesgo: [D-16].

**Decisión 3 — la coordenada admite dos formas.** URL pegada (vía del humano) **o** los tres campos
descompuestos (vía estable para semillas, *scripts* y tests, que no deben depender del formato de URL de un
tercero). Se almacenan siempre los campos; la URL no se guarda, se reconstruye.

> **Reencuadrado por [D-67].** Las tres decisiones siguen en pie, pero **el sujeto del copia-pega deja de ser
> la competición y pasa a ser el equipo**: la URL se pega en `POST /v1/teams/{teamId}/federation-link`, no en
> el alta de competición. La razón es que `ownTeamFederationId` decía *qué código es del club* pero no *a
> cuál de sus equipos corresponde*, y con [D-66] eso ya no es derivable sin riesgo — pegando desde la página
> del equipo, **el emparejamiento lo lleva la ruta**. `POST /v1/competitions` se conserva como la vía de la
> Decisión 3 (semillas, *scripts*, tests) y pierde `ownTeamFederationId`.

**Decisión 4 — `PATCH` con guarda.** Los rótulos son siempre editables; las **coordenadas** solo mientras
`last_synced_at` sea nulo. Cambiarlas después es **repuntar a otro calendario** dejando los datos del
anterior colgando → 409, y la vía es borrar y recrear.

> **Matiz sobre la mutabilidad de identificadores externos.** La regla "las claves de emparejamiento son
> inmutables" vale para las de **salida** (`federation_team_id`, `federation_club_id`), que pone la ingesta.
> Las de **entrada** las teclea un humano, luego las erratas hay que poder corregirlas — con la guarda de
> arriba.

---

### D-66 · El club crea sus equipos; la ingesta solo crea rivales

**La premisa de [D-20] era falsa.** Decía: *«En t=0 el club no tiene **nada**: ni equipos, ni escudos, ni
rivales. Todo lo trae la ingesta — y eso incluye **el equipo propio**»*. La secuencia real es la contraria:
**el club forma el equipo, lo inscribe en la federación, y solo entonces la federación publica el
calendario**. La federación es fuente de verdad del **calendario**, no del **equipo**. En t=0 el club sí
tiene equipos; lo que no tiene es competición.

**El agujero que eso abría, y que no es pequeño.** Entre que el club forma el equipo (junio) y que la
federación publica el calendario (septiembre) el sistema **no podía representar nada**:

- sin `Team` no hay `Player` — la plantilla es un hecho de (equipo, temporada) ([D-05], [D-37]);
- sin `Team` no hay `StaffAssignment` — el ámbito filtra por identidad de `Team` ([D-60]);
- y §9.8/§9.9, el arrastre de plantilla y de cargos de cada verano, **ocurren exactamente en ese tramo**.

Es decir: **el momento de más carga de datos del año era el único inexpresable.**

**Y el modelo nunca dejó de asumir lo contrario que el contrato.** §3.2, en la fila de `Team`, dice de
`federation_team_id`: *«**Anulable**: los equipos creados a mano que no están en competición federada no lo
tienen»*. Y §3.5, al justificar por qué ahí **no** se usa `NULLS NOT DISTINCT`: *«un `UNIQUE` normal permite
**muchas filas sin código** mientras garantiza que **no se repita un código concreto**»*. El esquema estaba
diseñado para esto desde el principio; lo que cerró la puerta fue [D-21], y nadie volvió al §3.
**Consecuencia práctica: este cambio no toca la base de datos.**

**Decisión, en dos mitades que se sostienen la una a la otra:**

1. **`Team` recupera `POST` y `DELETE`.** Se crea con datos del **club** —categoría, letra, género,
   modalidad—, sin un solo dato de federación.
2. **La ingesta no crea equipos propios. Nunca.** El equipo propio se engancha en un acto explícito
   ([D-67]); todo lo que la ingesta encuentra y no reconoce es, **por construcción**, de un `OpponentClub`.

**Por qué no vuelve el 409 de [D-21].** Aquel 409 —dos equipos propios con la misma `(category, letter,
gender, modality)`— necesitaba **dos creadores del lado propio**. D-21 concluyó que sobraba el `POST`; la
conclusión correcta es que sobraba **que la ingesta también crease propios**. Con un solo creador, el
duplicado no tiene de dónde salir.

**La regla de propiedad se afina.** «El BFF nunca crea ni borra» era demasiado grueso. Lo que de verdad tiene
dientes es:

> **El BFF no crea ni borra filas *emparejadas* con la federación.**

Una fila con `federation_team_id` nulo **no tiene segundo escritor**, así que ninguno de los dos peligros de
[D-21] —la duplicación al sincronizar, la reaparición de lo borrado— puede darse:

| Estado de la fila | `POST` | `PATCH` | `DELETE` | Cómo se «quita» |
|---|:--:|:--:|:--:|---|
| **Sin emparejar** (`federation_team_id` nulo) | ✓ | ✓ | ✓ | Borrado real: la federación no sabe que existe |
| **Emparejada** | — | ✓ *(corrección)* | ✗ → **409** | `DELETE /ownership`: liberar, no borrar ([D-20]) |

Lo que [D-21] decía sigue siendo cierto **para las filas emparejadas**, que era su caso real. Lo que cae es
el daño colateral sobre las que no lo están.

**`gender` y `modality` pasan a ser identidad de nacimiento.** Los dos están en la clave única (§3.5) pero
[D-58] los hace heredar de la `Competition` — y un equipo sin emparejar **no tiene competición**. Así que son
campos del `POST`, fijados al crear y **congelados después**: el mismo patrón de identidad inmutable de
[D-37]. **No contradice a [D-58]**, que los quitó del **`PATCH`**, y de ahí siguen fuera: crear no es
corregir. El conflicto al enganchar —la competición dice `femenino`, el equipo dice `masculino`— es un **409
con salida**: se engancha otro equipo, o se arregla antes de confirmar. Es justo lo que [D-21] no podía
ofrecer.

**Lo que esto le cuesta a [D-65].** §5.5 sostenía que la frontera de propiedad se hace cumplir de forma
**estructural** —«no hay `CreateTeamRequest` que rellenar»—. Para `Team` deja de ser cierto: ahora existe. La
garantía estructural **se conserva intacta para el resto de la salida de la ingesta** (`OpponentClub`,
`Round`, `Match`, `StandingRow`, `LeagueScorer`), que es donde nunca hubo un acto de club anterior a la
federación. `Team` era la excepción real y ahora está declarada como tal.

**Qué se asume a cambio.**

- **Un club que entra a mitad de temporada teclea sus equipos antes de sincronizar.** No es gratis, pero es
  el mismo trabajo que ya iba a hacer para dar de alta la plantilla, y ocurre una vez.
- **La ingesta necesita que el enganche esté hecho.** Si nadie enganchó el equipo propio, la primera pasada
  lo creará como rival —no tiene forma de saber que es tuyo— y hará falta `/ownership` **más una fusión**
  contra el equipo que ya existía. Es §9.5, y por eso [D-67] hace el enganche **obligatorio** en el único
  camino que lleva a sincronizar.
- **`isOwn` sigue siendo derivado** (`opponent_club_id == null`, §3.6) y no cambia: un equipo creado a mano
  nace con `opponent_club_id` nulo, o sea propio, que es exactamente lo que es.

---

### D-67 · El enganche con la federación es una acción del equipo, no del alta de competición

**Contexto.** [D-22] puso el copia-pega de la URL en el **alta de competición**, con `ownTeamFederationId`
como campo **opcional** para marcar cuál de los ~14 equipos del grupo era el propio. Con [D-66] eso deja de
encajar: si el club ya tiene sus equipos, el alta no es *«doy de alta una competición y de paso digo cuál es
mío»*, es *«este equipo mío ya tiene liga, aquí está su calendario»*.

**El problema concreto que resuelve el cambio de sujeto.** `ownTeamFederationId` dice **qué código de
federación es del club**, no **a cuál de sus equipos corresponde**. Con doce equipos creados a mano, algo
tiene que decidir que el `codigo_equipo` 8203 es el «Infantil A» y no el «Infantil B». Se podría **derivar**
—la competición da modalidad, categoría y género, y la letra viene embebida en el nombre
([Anexo RFFM §F.5])—, que es exactamente la clave única de `Team`. Pero derivarlo **en silencio** reconstruye
el fallo de [D-21] por otra puerta: `"C.D. EL ESCORIAL"` no trae letra, el rótulo puede llegar truncado, y un
emparejamiento fallido crea el equipo duplicado que [D-66] evita.

**Decisión.** El enganche es un **sub-recurso de estado de `Team`**, en la línea de `/archive` y
`/ownership`. Y entonces el emparejamiento **no se deriva ni se confirma: lo lleva la ruta.**

| | |
|---|---|
| `POST /v1/teams/{teamId}/federation-link/preview` | **200**, no persiste nada — es el `/competitions/preview` de [D-22], reencuadrado |
| `POST /v1/teams/{teamId}/federation-link` | **202** — engancha, crea la cascada, encola la primera ingesta |

**`ownTeamFederationId` pasa a ser obligatorio.** En [D-22] era opcional porque había un camino alternativo:
omitirlo, dejar que todo naciera rival y reclamar después con `/ownership`. Con [D-66] ese camino ya no
repara, **fusiona** —el equipo propio ya existía—, y la fusión es §9.5, que sigue sin diseñar. Haciéndolo
obligatorio en la única llamada que lleva a sincronizar, el caso no llega a existir. Es la diferencia entre
dejar abierta una cuestión pendiente y **dejarla en el camino feliz**.

**Qué crea el pegado, en cascada:**

1. **`Season`** — si el `temporada=…` de la URL no corresponde a ninguna del club, se crea. La etiqueta
   («2024/25») **no es deducible del código** (`21`), pero el `preview` la lee de `seasons[]`, que va
   incrustado en la propia página del calendario ([Anexo RFFM §F.7]). El administrador no teclea nada.
   `POST /v1/seasons` se mantiene para el resto de casos.

   > **Enmendado por [D-106].** La temporada también puede nacer antes, en la web, solo con su etiqueta. Por
   > eso el enganche la busca primero por el código de la URL y, si no la encuentra, por la etiqueta: si la
   > encuentra sin código, le pone el de la URL en vez de crear otra.
2. **`Competition`** — creada, o **reutilizada** si ya existe: dos equipos del mismo club pueden caer en el
   mismo grupo (el A y el B del mismo Infantil), y el segundo pegado no puede volver a crearla. El `preview`
   ya lo anticipa con `alreadyRegistered`.
2.b **`TeamRegistration`** — la inscripción del equipo en esa temporada **y en esa competición** ([D-68] y su
   enmienda). Si ya había una fila con `competition_id` nulo —el equipo creado en junio—, **se completa** en
   vez de añadirse. Es el paso que hace que el equipo y su competición se puedan leer juntos **antes** de que
   exista un solo `Match`.
3. **`Team.federation_team_id`** — el enganche propiamente dicho, escrito **donde tiene sitio**. Y aquí está
   la razón de fondo para no dejarlo en la competición: `ownTeamFederationId` **no se persistía** (no hay
   columna en §3.2, no vuelve en `CompetitionResponse`). Era una instrucción de un solo uso. Mientras la
   ingesta creaba los propios daba igual —el primer barrido dejaba la marca—, pero con [D-66] ese instante
   es el **único** en que el enganche puede establecerse, así que tiene que quedar escrito.

   > **Enmendado por [D-101].** Sigue escrito, pero en la inscripción del paso 2.b, no en `Team`: el código
   > es el del equipo **en esa competición**, y el mismo equipo puede llevar otro la temporada siguiente.
4. **`Round`, `Match`, `OpponentClub` y sus `Team`** — los trae la primera ingesta.

**Por qué 202 y no 201.** Porque la primera ingesta **no puede ser síncrona**. En la RFFM el calendario es
**1 petición por grupo**; en la **FCF es 1 por jornada, ~34** (§5.6), contra HTML raspado, y con el cuidado
campo a campo que impone [D-56]. Treinta y cuatro raspados secuenciales dentro de una petición HTTP no es una
llamada de API, es un *timeout*: el flujo funcionaría en Madrid y se caería en Cataluña. El pegado
**engancha y encola**; el motor de ingesta recurrente no es un caso aparte, es el mismo código.

> ⚠️ **Ese párrafo se apoya en una cifra que ya no es cierta, y la revisión toca aquí** (2026-08-29, al
> entrar en F3, que es cuando [D-74] la dejó apuntada). La FCF rehizo su web: su calendario cuesta hoy **una
> petición**, no ~34, y es **JSON**, no HTML raspado ([Anexo FCF §C.10.4]). El argumento del *timeout* por
> número de peticiones **se cae entero**.
>
> **El `202` se mantiene, con dos argumentos que sí sobreviven y que hay que citar en su lugar:**
>
> 1. **Lo caro no era pedir el calendario, era lo que viene detrás.** La primera ingesta escribe la
>    competición entera —~240 `Match`, sus `Round`, los `OpponentClub` y sus `Team`— y además **descarga un
>    escudo por club y lo sube a Storage** ([D-19]). Eso son decenas de peticiones salientes más las
>    escrituras, y no cabe en una respuesta HTTP ni en la RFFM.
> 2. **Encolar es lo que hace que el fallo parcial no rompa el enganche.** Si la ingesta revienta a mitad, el
>    equipo tiene que quedar enganchado igual y la pasada reintentarse — que es posible **porque el *upsert*
>    es idempotente** ([D-18], [D-75]). Con un `201` síncrono, un fallo de la federación dejaría al usuario
>    sin saber si el enganche cuajó.
>
> **Lo que queda pendiente de F10, y no se decide aquí:** medir esa primera pasada de verdad. Si resultara
> caber en línea, la decisión volvería a estar abierta — pero se reabriría con un número, que es lo que le
> faltó a la primera versión.

**Es aditivo, no una configuración de una vez.** Un equipo juega liga **y** copa, y [D-12] resolvió que las
copas son `Competition` sin entidades nuevas. Así que la acción se repite sobre el mismo equipo, una vez por
competición.

**Lo que se conserva.** `POST /v1/competitions` **no desaparece**: se queda como la vía estable para
semillas, *scripts* y tests — que es literalmente para lo que §5.1 dice que existe la forma descompuesta.
Lo que pierde es `ownTeamFederationId`, que se muda al enganche.

**Qué se asume a cambio.**

- **Una llamada síncrona a la federación más de las que §2.3-c declaraba como única.** El `preview` sigue
  siendo la única que llama **sin persistir**; el enganche llama y persiste, pero **fuera de la petición**.
  La frontera que §2.3-c protegía —no meter latencia de terceros en una ruta HTTP— se mantiene.

  > ⚠️ **Enmienda (2026-10-03, auditoría 002 · A-12/H-78): el enganche sí llama dentro de la petición.**
  > Desde que las guardas de [D-84] y [D-91] están también en la puerta del enganche (F10, `C-C.13` y
  > `C-C.14`), el caso de uso **descarga el calendario antes de responder**: las dos guardas necesitan lo que
  > dice la fuente y tienen que saltar antes de escribir la cascada. Lo que queda fuera de la petición es **la
  > primera ingesta**, no la llamada. Así que **las dos puertas** tienen latencia de terceros en línea, y el
  > `202` puede tardar hasta el *timeout* del transporte (20 s) y acabar en `504`. Medido: entre 0,4 y 0,7 s
  > contra la RFFM.
- **`/ownership` queda como corrección pura**, ya sin camino feliz que lo justifique. [D-20] lo dejó de
  «mecanismo de corrección»; ahora lo es del todo.
- **La cascada crea `Season` desde una URL pegada.** Un pegado con la temporada equivocada da de alta una
  temporada de más. Es reversible (`DELETE /v1/seasons/{id}` con 409 si tiene dependientes) y el `preview`
  la muestra antes de confirmar, así que el humano la ve — pero es una escritura que antes exigía un acto
  deliberado y ahora es un efecto secundario.

> **Ampliado por [D-68].** La cascada gana un paso entre el 2 y el 3: la **inscripción** del equipo en la
> temporada (`TeamRegistration`). Es lo que hace que todo equipo propio con calendario esté inscrito **por
> construcción**.

---

### D-68 · El equipo se inscribe en la temporada: lo que el club afirma antes de que haya calendario

**El hueco que [D-66] abrió y no cerró.** Si el club forma sus equipos en junio y la federación no publica
calendario hasta septiembre, entre esas dos fechas el equipo **existe pero no pertenece a ninguna
temporada**. Y `GET /v1/teams?seasonId=` contesta **derivando de `Match`** ([D-27]): equipos con algún
partido en alguna `Competition` de esa temporada. Un equipo de junio no tiene partidos, así que **no aparece
bajo ninguna temporada**. La pantalla que carga la plantilla de la temporada nueva —§9.8 y §9.9, el momento
de más carga de datos del año— tendría que listar **sin** el filtro, que en un club de veinte equipos es
inservible.

**Por qué esto no reabre [D-27].** Aquella decisión dio **dos** argumentos y solo uno seguía en pie:

| Argumento de [D-27] | ¿Sigue siendo cierto? |
|---|---|
| «No tenía atributos propios: solo las dos FK» | **Sí**, pero nunca fue el argumento de carga |
| «No podía contener una fila que `Match` no implicara ya: era un índice de `Match` mantenido a mano» | **No.** En junio no hay `Match`, ni `Competition`, ni nada de lo que derivar |

Lo que justifica la tabla **no es que tenga atributos: es que no es derivable**. La inscripción del club es
información que no está en ningún otro sitio del esquema, y por eso no es el pivote vacío que [D-27]
eliminó. La propia entrada dejó la puerta con el marco puesto —*«si alguna federación llegara a exponer un
endpoint de inscripciones independiente del calendario, eso sería una entidad nueva y con datos propios, no
la resurrección de este pivote vacío»*—. Lo que ha pasado no es una federación exponiendo inscripciones: es
**el club afirmándolas antes de que la federación publique**. Misma forma, otra fuente.

**Por qué tampoco es [D-28].** Lo que allí se rechazó fue **`Team.season_id`**, la columna, y por una razón
que no ha cambiado: `federation_team_id` es **estable entre temporadas** —el mismo `3349086` en 25/26 y
26/27 ([Anexo RFFM §F.3])—, así que duplicar la fila del equipo por temporada rompería la clave de
emparejamiento de la ingesta. "Infantil A" tiene que seguir siendo la misma entidad año tras año. **Una
tabla aparte deja `Team` intacto**: la temporada se afirma *sobre* el equipo, no *dentro* de él.

> **Enmendado por [D-101].** El razonamiento sobre `Team.season_id` sigue en pie; la premisa del código no.
> El número es estable, pero es la plaza de la federación, no el equipo del club. El código pasa a esta
> tabla, a la fila de cada competición.

**Decisión.** Entra la entidad **`TeamRegistration`** (tabla `team_registrations`), con `team_id` y
`season_id` y **nada más**. Alcance: **solo equipos propios** (`Team.opponent_club_id IS NULL`) — un rival
no se inscribe en tu sistema.

**El filtro no cambia de forma; cambia de dónde sale su respuesta.** `?seasonId=` pasa a ser una **unión
asimétrica**, y los dos conjuntos son disjuntos por construcción:

| Equipo | De dónde sale | Por qué |
|---|---|---|
| **Propio** | `team_registrations` | En junio no hay `Match` del que derivar |
| **Rival** | derivación por `Match` ([D-27]) | No se inscribe: aparece porque juega |

Desde fuera, `GET /v1/teams?seasonId=` **sigue significando lo mismo** y ningún endpoint existente cambia
de firma. §3.4 conserva la composición de la competición como vista derivada, que era el fondo de [D-27].

**Tres consecuencias que se fijan aquí, o la entidad nace coja.**

1. **El enganche de [D-67] crea la inscripción.** Su cascada gana un paso entre la `Competition` y el
   `federation_team_id`. Con eso, *«todo equipo propio que juega está inscrito»* es cierto **por
   construcción**, y las dos fuentes del filtro no pueden contradecirse. **Y con la enmienda de abajo, la
   inscripción que crea lleva la competición dentro** — que es lo que hace legible la portada del backoffice
   desde el mismo `202`, sin esperar a la primera pasada.
2. **`seasonId` pasa a ser obligatorio en `POST /v1/teams`: un equipo nace inscrito.** Sin esto existe el
   estado «equipo creado, inscrito en ninguna parte» — invisible en todas las pantallas, que es justo el
   fallo que esta decisión repara. Es el mismo movimiento que [D-67] hizo con `ownTeamFederationId`:
   obligatorio en el único camino que lleva ahí, para que el caso malo **no llegue a existir**.

   > **Enmendado por [D-106].** La temporada que pide ya no la crea solo el enganche: el club la puede crear
   > desde el formulario de alta, solo con su etiqueta, antes de que la federación publique el calendario.

   > **Enmendado por [D-107].** Si ya existe un equipo propio con esa identidad, el alta no crea otro: lo
   > inscribe en la temporada (200). Solo da 409 si ya estaba inscrito en ella.
3. **La purga de [D-24] arrastra las inscripciones, no los equipos.** Una cascada más, declarada
   **explícitamente** en la migración. Es el fallo silencioso evidente: borrar la temporada y llevarse por
   delante los equipos del club.

**Los verbos son un sub-recurso de estado**, en la línea ya establecida por `/archive`, `/ownership` y el
`/federation-link` de [D-67]:

| | |
|---|---|
| `PUT /v1/teams/{teamId}/registrations/{seasonId}` | **204**, idempotente — inscribir |
| `DELETE /v1/teams/{teamId}/registrations/{seasonId}` | **204** — retirar |

No hay `GET` propio: la lectura es `GET /v1/teams?seasonId=`, que ya existe.

> **Enmendado por [D-102].** Ahora sí lo hay: la pareja se lee como recurso propio
> (`GET /v1/seasons/{seasonId}/registrations` y `GET /v1/teams/{teamId}/registrations/{seasonId}`), porque
> `?seasonId=` dice qué equipos hay, pero no con qué competición. El filtro de `listTeams` sigue igual.

**Alternativa descartada: ampliar la derivación a `Player` y `StaffAssignment`.** No tocaba el esquema —los
dos llevan ya `season_id` como identidad ([D-05], [D-62])—, así que un equipo con plantilla cargada
aparecería solo. Se rechaza por **circularidad**: el equipo sería invisible hasta tener fichas, y se entra
a la pantalla de la temporada precisamente **para cargarlas**. Y aunque se resolviera por otro camino, no
sabe expresar *«inscrito, plantilla todavía vacía»*, que es **literalmente el estado de junio**; además
haría que un equipo apareciera y desapareciera de la lista según tuviera jugadores, que es semántica
accidental.

**Sin columna de estado, y es deliberado.** [D-27] imaginó «fecha de inscripción, estado, plaza» para una
federación que publicase inscripciones. Aquí la fuente es **el club**, que no tiene ninguno de los tres: una
retirada es **borrar la fila**. Inventar un `status` sería añadir un campo sin fuente que lo alimente — el
error que [D-38] ya evitó con `Absence.active`. Si algún día una federación publica inscripciones, eso será
**otra entidad con otra fuente**, no una columna aquí.

**Lo que gana §9.8/§9.9.** El arrastre de plantilla y de cargos de una temporada a la siguiente llevaba
abierto **sin sitio natural donde colgar el «clonar de la temporada anterior»**. Inscribir un equipo en la
temporada nueva es exactamente ese gancho.

**Qué se asume a cambio.**

- **§3.2 pasa de 19 a 20 entidades**, con su ronda de números por los cuatro ficheros y el **remedido del
  *build*** del generador, que [D-65] dejó apuntado sobre 19.
- **`?seasonId=` deja de ser una sola consulta.** Pasa a ser la unión de la tabla y la derivación. El
  volumen no lo nota —una colección pequeña por club, sin paginación (§5.3)—, pero la consulta crece.
- **Un club puede inscribir un equipo que luego no llegue a tener calendario.** El filtro lo devolverá bajo
  esa temporada sin que exista un solo partido. **No es deriva: es el dato correcto** —el club lo inscribió—
  y es justo lo que [D-27] no podía representar.

#### Enmienda · la inscripción lleva también la competición

*Añadida al diseñar la pantalla principal del backoffice ([D-88], §9.12). La tabla **todavía no existe** —no
está en el juego de migraciones—, así que esto se corrige antes de que haya una sola fila que migrar.*

**El agujero es el mismo de esta decisión, en el otro eje.** Arriba se tapó *"el equipo existe pero no
pertenece a ninguna temporada"*. Queda abierto **"el equipo pertenece a una competición y el sistema no lo
puede decir"**, y ocurre en el camino normal del administrador:

1. Pega la URL del calendario en la ficha del Cadete A → la cascada de [D-67] crea `Season`, crea
   `Competition`, escribe `Team.federation_team_id` y devuelve **202**.
2. En ese instante **el sistema acaba de escribir que ese equipo va con esa competición**.
3. Y no lo puede leer: la única arista equipo↔competición del modelo pasa por `Match`, y no hay ninguno
   todavía. Si además la primera pasada falla ([D-86]), el equipo se queda sin competición hasta la semana
   siguiente.

La pantalla principal del backoffice es exactamente esa lista —equipo y su competición—, así que el agujero
no es teórico: es la portada.

**Se aplica el propio criterio de esta decisión**, que no era *"¿tiene atributos?"* sino ***"¿es
derivable?"***. Antes del primer calendario, **no lo es**. Después sí, y coincide — igual que la inscripción
de temporada coincide con la derivación de `Match` en cuanto empieza la liga.

**Decisión.** `team_registrations` gana **`competition_id`, anulable**, y su clave única pasa a las **tres**
columnas.

| Momento | Fila |
|---|---|
| Junio: `POST /teams` con `seasonId` | `(equipo, temporada, **NULL**)` — inscrito, sin competición conocida |
| El enganche de [D-67] | esa fila **se completa** con la competición |
| Copa, enganchada aparte ([D-12]) | **segunda fila** `(equipo, temporada, copa)` |

**Invariante:** a lo sumo **una** fila con `competition_id` nulo por equipo y temporada, y **desaparece en
cuanto hay una con competición**. Sin esa regla, la portada mostraría el mismo equipo dos veces: una con liga
y otra sin nada.

**El recurso no cambia de forma, y eso importa.** Esta decisión presume de que *"el par (equipo, temporada)
**es** el recurso"* y de que no hay `{registrationId}` que exponer —*"el síntoma que delató a `Participation`
en su día"*—. Con tres columnas eso peligraría… si la competición entrase en la ruta. **No entra**: el
`PUT /v1/teams/{teamId}/registrations/{seasonId}` sigue siendo el recurso y gana un **cuerpo opcional con el
conjunto** de competiciones, que es el patrón de [D-50] —`PUT` del conjunto— ya usado dos veces en este
contrato. Sigue sin haber id sintético y sigue siendo idempotente.

**Y la incoherencia se hace irrepresentable, no se vigila.** `competition_id` y `season_id` podrían
contradecirse —una competición de otra temporada—. En vez de una guarda que alguien tiene que recordar, la FK
es **compuesta**: `(competition_id, season_id) → competitions(id, season_id)`, lo que exige un
`UNIQUE(id, season_id)` en `competitions` que no cuesta nada. Es el criterio de [D-61]: la integridad en el
sistema de tipos, no en la disciplina.

**Lo que NO cambia:**

- **Los rivales siguen derivándose de `Match`** ([D-27]). La unión asimétrica de arriba se mantiene; lo único
  que gana el sumando propio es que ahora trae la competición consigo.
- **Sigue sin ser `Participation`.** Aquélla la escribía la ingesta y era un índice de `Match`; ésta la
  escribe **el club** y contiene lo que `Match` todavía no puede implicar. El argumento no se ha estirado: es
  literalmente el de esta misma decisión.
- **`Team` no se toca.** Ni `season_id` ni `competition_id` dentro ([D-28]): la competición se afirma
  *sobre* el equipo, no *dentro* de él, y "Infantil A" sigue siendo la misma entidad año tras año.

> **Enmendado por [D-102].** Lo que sigue dejó de poder pasar con [D-101]: la pasada reconoce al equipo propio
> solo por el código de su inscripción **en la competición que recorre**, así que en una competición sin
> inscripción el equipo sale como rival y sus partidos quedan a nombre de ese rival. La lectura de la pareja
> sale **solo de la inscripción**, sin unión.

**Lo que se asume.** Un equipo puede jugar una competición que nadie enganchó —la ingesta trae partidos de
una competición sin inscripción—. La portada seguiría sin verla. Es el caso simétrico del último punto de
arriba y se resuelve igual: **la lectura es la unión** de la inscripción y la derivación, ya que las dos
significan cosas distintas y ninguna miente.

---

### D-23 · `Club` es un *singleton* sin `POST` ni `DELETE`

**Decisión.** `/v1/club` en **singular y sin `{id}`** — única excepción a la convención de plural. Hay
exactamente un registro por *schema* y el tenant lo determina el JWT, así que un `id` en la ruta sería
redundante y una colección `/v1/clubs` engañosa.

**Sin `POST` ni `DELETE`:** el alta de un club es **provisión** (crear el *schema* + migrar) y la baja es
*deprovisioning*; ambas viven en el **plano de control**, no en el BFF.

**Pero su contenido sí es dato de negocio editable**, no configuración de despliegue: `name`, `short_name`,
escudo y `settings` los consumen las apps y deben cambiarse desde el backoffice **sin redespliegue ni tocar
la BD a mano**. De ahí el `PATCH`. La distinción a retener: **el alta del club es configuración de
despliegue; su contenido no.**

---

### D-24 · Borrado físico de temporada: operación protegida en dos pasos

**Contexto.** Hay dos necesidades distintas y conviene no confundirlas: **archivar** (ocultar una temporada
vieja, reversible) y **purgar** (borrado físico, para *erasure* RGPD — datos de menores).

**Decisión.** Dos mecanismos separados: `PUT`/`DELETE /archive` (reversible, conserva datos) y
`DELETE ?cascade=true` (físico e irreversible), este último **en dos llamadas**:

1. `GET …/purge-preview` → impacto por entidad + `confirmationToken` opaco, de un solo uso y corta vida.
   Sirve además de **ancla de auditoría**: deja constancia de qué se mostró antes de confirmar.
2. `DELETE …?cascade=true` con el token en `If-Match` como **precondición** → **428** si falta, **412** si
   está caducado o no corresponde.

**Consecuencia detectada después.** La purga debe además **archivar la temporada**, o parte de lo borrado
**vuelve**: los datos personales son manuales y no reaparecen, pero `Match` y `StandingRow` los sigue
publicando la federación y la siguiente pasada los repuebla.

**Pendiente (§9):** la **política** de retención (plazos, qué se archiva y cuándo se purga). El *mecanismo*
ya está.

---

### D-29 · La clasificación no es un campo de `Round`: es una capacidad de la federación

**Contexto.** Al redactar `RoundResponse` se le puso un `hasStandings` —"¿hay clasificación para esta
jornada?"— pensando en que la app decidiera si pintaba la pestaña.

**Por qué se descarta.** Por [D-15] la clasificación **existe siempre**: si la federación no la publica, se
calcula desde `Match`, y ese *fallback* no es un modo degradado sino la vía normal. Un campo cuya respuesta
es constantemente `true` **no informa**: induce al cliente a escribir una rama que no se ejecuta nunca — o,
peor, que se dispara a principio de temporada, cuando aún no hay partidos jugados, y esconde una pestaña que
debería estar ahí. La web **siempre** muestra clasificación.

**La pregunta que sí era real** no era "¿hay?" sino "¿es **oficial** o la hemos calculado nosotros?". Es un
dato de **procedencia** (§3.7), y la varianza es **entre federaciones**, no entre competiciones ni entre
jornadas.

> **Corrección.** Esta decisión se apoyaba en que «la RFFM publica clasificación y la FCF no». **Era falso**:
> las dos la publican, y lo que las separa es poder pedirla **por jornada pasada** ([D-55]). La conclusión
> aguanta —la varianza sigue siendo entre federaciones y el campo sigue siendo uno por tenant— pero el campo
> se llamó de otro modo: **`federationProvidesRoundStandings`**.

**Alternativa intermedia, también descartada: `Competition.standingsSource`.** Parecía el nivel natural
—hermano de `last_synced_at`—, pero como hay **una federación por tenant** ([D-17]), dentro de un *schema*
todas las competiciones tendrían **el mismo valor**: una columna constante repetida en cada fila. Es
exactamente la redundancia que [D-28] acaba de rechazar, y por el mismo motivo.

**Decisión.** La capacidad vive en el **catálogo de federaciones en código** ([D-17]), que pasa así a
describir **qué sabe hacer** cada proveedor y no solo sus coordenadas. Al contrato sale **una sola vez por
tenant**, derivada y `readOnly`: `ClubResponse.federationProvidesRoundStandings` ([D-55]). Su consumidor es el
**backoffice**, para rotular "clasificación calculada" y que el administrador no la confunda con la oficial;
las apps de consulta pueden ignorarla.

**Lo que se asume a cambio.** Si alguna federación llegara a publicar clasificación en unas competiciones sí
y en otras no, el booleano por club se quedaría corto y habría que bajarlo a `Competition`. Se acepta: hoy no
hay ni un solo caso observado, y bajarlo entonces es añadir una columna, no rehacer el contrato.

---

### D-32 · `MatchResponse` embebe los equipos: proyección, no referencia ni expansión

**El problema es de aritmética de llamadas.** La pantalla de jornada (mockup 3) pinta **cinco partidos**, y
cada fila necesita escudo y nombre corto de **dos** equipos. Con un DTO fiel a la tabla —`homeTeamId` y
`awayTeamId` como UUID—, pintarla cuesta **1 + 10 llamadas**, o bien obliga a cada cliente (iOS, Android,
backoffice) a mantener su propia caché de equipos y a invalidarla cuando la ingesta corrige un nombre. Es el
*N+1* clásico, trasladado del ORM al cliente móvil.

**Alternativas consideradas:**

| Opción | Por qué se descarta |
|--------|---------------------|
| UUID planos | La aritmética de arriba. Traslada a **tres** clientes un trabajo que el servidor hace una vez, con un *eager loading* que §4.5 ya prevé para este caso exacto |
| UUID + `?expand=teams` | Introduce en el contrato una **convención de expansión** que ningún otro recurso usa, y con ella dos formas de la misma respuesta que documentar, generar y testear. El coste no se paga: no hay ni un consumidor que quiera la forma plana |
| Devolver `TeamResponse` completo anidado | Arrastra `category`, `gender`, `modality`, `federationTeamId`, `opponentClubId`, `createdAt`… que dentro de una competición son **constantes** (§3.2). Veinte repeticiones por página de datos que no distinguen una fila de otra |

**Decisión.** `home` y `away` son objetos **`MatchTeam`**: `teamId`, `displayName`, `shortDisplayName`,
`crestUrl`, `isOwn` y `score`. Es `Team` **recortado a lo que cabe en una fila de resultado**.

**Por qué esto no rompe la disciplina de agregados** (§4.2). `MatchTeam` **no es un recurso**: no tiene
endpoint, ni identidad propia, ni escritura. Es una **proyección de lectura**, exactamente la salida que
§4.2 dejó prevista para la tensión entre agregados limpios y una app intensiva en lectura, y el mismo
compromiso que ya se aceptó al denormalizar `Goal` ([D-04]) y al engordar `TeamResponse` de derivados. La
diferencia con una FK expuesta es que `teamId` **sigue ahí**: quien necesite el equipo completo tiene la
puerta abierta.

**Dos detalles que se deciden con ello:**

- **`shortDisplayName` no lleva categoría** ("CD Ejemplo A"), `displayName` sí ("CD Ejemplo Juvenil A"). En
  una jornada todos los equipos son de la misma categoría —rotularla en cada fila es ruido—, pero el
  calendario de un equipo puede mezclar liga y copa ([D-12]), donde el nombre largo sí distingue. Los dos
  son derivados en lectura, como el `displayName` de `TeamResponse`.
- **El marcador vive dentro de `home`/`away`**, no como `homeScore`/`awayScore` paralelos. Ata cada número a
  su equipo en la estructura misma, en vez de en una convención de nombres que el cliente puede cruzar mal.

**Lo que se asume a cambio.** Un nombre de equipo corregido por `PATCH` (§5.1) queda **duplicado en cada
partido que lo menciona** dentro de las respuestas ya servidas — el precio habitual de una proyección. Como
no se almacena, la siguiente lectura ya sale corregida: es caché de cliente, no deriva de datos.

> **Adenda (al redactar `StandingRow`).** La proyección se extrajo a un esquema propio, **`TeamRef`**, con
> los cinco campos comunes; `MatchTeam` pasa a ser `TeamRef` **+ `score`**, y `StandingResponse.team` lo usa
> tal cual. Se hizo al aparecer el **segundo** consumidor, no antes: es el criterio general para las
> proyecciones de este contrato, porque compartir por anticipado habría terminado con `TeamResponse` y
> `TeamRef` fundidos en un esquema con la mitad de los campos opcionales — que es justo lo que ninguno de
> los dos quiere ser.

---

### D-34 · La clasificación es un modelo de lectura: sin acceso por id, con la racha dentro

**Tres preguntas que se responden juntas** porque tienen la misma raíz: `StandingRow` **no es un agregado**
(§4.2), es un **modelo de lectura** cuya unidad de consumo es *la tabla de una jornada*, no la fila.

**1 · No hay `GET /v1/standings/{id}`.** Es el único recurso del contrato sin acceso por identificador.
"La fila 4 de la jornada 22" no la pide ninguna pantalla, no se puede enlazar desde ningún sitio y no se
puede editar. Publicar la ruta sería **superficie sin consumidor**, exactamente lo que [D-27] eliminó al
retirar `Participation`. La fila tiene `id` en la tabla porque toda tabla lo tiene (§3.5); eso no obliga a
darle URL.

**2 · El ámbito es `?roundId=` y solo `?roundId=`.** Una clasificación existe **respecto de una jornada** —es
un *snapshot*—, así que el filtro no es opcional. Lo interesante es lo que **se descarta**: admitir
`?competitionId=` a secas para devolver "la clasificación actual de la liga".

| Opción | Por qué se descarta |
|--------|---------------------|
| `?competitionId=` ⇒ última jornada **con datos** | Inventa un **tercer concepto** que no existe en el dominio: no es la jornada actual (que puede no tener aún clasificación, con los partidos sin jugar) ni la última (que puede estar vacía). Un concepto que el servidor define y el cliente no puede predecir |
| `?competitionId=` ⇒ jornada **actual** | Devolvería vacío justo en el caso más pedido —lunes por la mañana, jornada en curso sin ingerir— sin que el nombre del parámetro lo insinúe |
| Sub-recurso `/rounds/{id}/standings` | Expresa mejor la contención, pero rompe la convención de rutas planas con filtros que sigue **todo** el contrato, y que ya se justificó al diseñar `Round` (§5.1) |

**Decisión:** `?roundId=` obligatorio, **400** si falta. La "clasificación actual" la resuelve el cliente,
que ya tiene `Round.isCurrent` en el payload del selector de jornada: **no le cuesta una llamada extra**. Y
si esa jornada devuelve lista vacía, retrocede una — comportamiento que **ya tiene que implementar** para el
caso de competición terminada, donde ninguna jornada es `isCurrent` (§5.1). El contrato no gana un concepto;
el cliente no gana una rama.

**3 · La racha viaja dentro de la clasificación.** La columna RACHA del mockup vive en la tabla de
clasificación, y `form` viaja en cada `StandingResponse`: los últimos **5** resultados con su número de
jornada. Es la misma aritmética de llamadas de [D-32] pero peor —sin ella, pintar la racha exige traerse
**varias jornadas completas de partidos** para cruzarlas contra veinte equipos en el cliente—.

- **Se calcula desde `Match`, no diferenciando *snapshots* consecutivos.** La segunda vía es tentadora
  (`won[N] − won[N−1]` da el resultado de la jornada N sin tocar `Match`), pero **depende de que la cadena de
  clasificaciones esté completa**, y [D-33] acaba de establecer que no lo está: en un alta a mitad de
  temporada faltan las jornadas anteriores. Desde `Match` la consulta está acotada por los índices de §4.6 y
  no depende de ningún *snapshot*.
- **N fijo (5), sin `?form=N`.** Se consideró parametrizarlo —incluso `form=0` para no pagar el cálculo—,
  pero el contrato no tiene ni un solo parámetro de forma de respuesta hoy, y estrenarlo para ahorrar una
  consulta acotada no compensa. El cliente que pinte tres distintivos recorta la lista.
- **`MatchOutcome` (`victoria`/`empate`/`derrota`) es relativo al equipo de la fila**, y por eso es un
  enumerado distinto de `MatchStatus`, que es absoluto: un partido es `finalizado` para los dos equipos,
  pero `victoria` para uno y `derrota` para el otro.

**Consecuencia de conjunto: sin paginación y sin `?sort=`.** El ámbito trae techo (~20 equipos), igual que
en `Round`, así que se aplica el criterio de §5.3. Y el orden es **fijo por `position`**: una clasificación
desordenada no es una clasificación.

**Lo que se asume a cambio.** Un cliente que quisiera solo la fila de su equipo se trae las veinte. Es una
respuesta pequeña, y tenerlas todas es precisamente lo que permite pintar la tabla — que es la única
pantalla que consume esto.

---

### D-36 · Borrar un jugador no pregunta por su historial: *soft delete* sin guarda de dependientes

**La pregunta.** `Season` y `Competition` devuelven **409** si tienen datos colgando (§5.1). ¿Debería
`DELETE /v1/players/{id}` hacer lo mismo cuando el jugador ya tiene goles, tarjetas o convocatorias?

**Por qué no, y no es una excepción caprichosa.** El 409 de `Season` protege una **integridad real**: su
borrado es **físico** y en cascada ([D-24]), así que negarse es la única forma de que un `DELETE` distraído
no se lleve media temporada por delante. El de `Player` es **lógico** (`deleted_at`, §3.5): las filas de
`Goal`, `Card` y `Appearance` **siguen ahí y siguen apuntando a la misma PK**. No hay nada que romper, así
que no hay nada que guardar. Poner un 409 aquí sería copiar la forma de la otra decisión sin su motivo.

**El caso de negocio decide.** El borrado que de verdad ocurre en un club es *"me equivoqué al dar de alta a
este chaval"* o *"este ya no viene"*, y a menudo se descubre **después** del primer partido. Con guarda de
dependientes, ese jugador **no se puede quitar nunca** de la plantilla: la pantalla arrastra una ficha
muerta el resto de la temporada.

| Opción | Por qué se descarta |
|--------|---------------------|
| **409** si tiene eventos | Deja sin salida el caso real (alta errónea descubierta tarde) y protege una integridad que el *soft delete* no pone en riesgo |
| Borrado **físico** en cascada de sus eventos | Falsea la estadística del **equipo**: los goles se marcaron y el partido se ganó con ellos. El historial no es del jugador, es del equipo |
| **Soft delete sin guarda** | **Elegida** |

**Decisión.** `DELETE` → **204** siempre; marca `deleted_at` y el jugador desaparece de todas las lecturas.
Sus eventos sobreviven y **siguen contando para el equipo**. Sin `?force=`, sin 409, sin parámetro para
listar borrados: el borrado lógico sirve a la **auditoría y la recuperación** (§3.5), no al cliente.

**Consecuencia dura, y es la parte que hay que implementar bien:** el índice único del dorsal tiene que ser
**parcial** — `UNIQUE (team_id, season_id, shirt_number) WHERE deleted_at IS NULL` (§3.5, §4.6). Sin el
filtro, el jugador borrado seguiría ocupando el `9` y nadie podría reasignarlo, que es justo lo que se
espera al borrar una ficha equivocada.

**Lo que se asume a cambio.** Que las estadísticas de un equipo pueden incluir goles de alguien que ya no
aparece en su plantilla. Es correcto —el gol se marcó—, pero conviene saberlo antes de que alguien lo
reporte como descuadre. Y que **esto no es el "derecho al olvido"**: borrar lógicamente no elimina el dato
personal de un menor; para eso está el purgado de temporada ([D-24]).

---

### D-37 · La plantilla es un hecho de (equipo, temporada): ámbito obligatorio e identidad inmutable

**Una sola decisión con dos caras**, y verlas juntas es lo que la hace obvia. [D-05] estableció que una fila
de `Player` es *un jugador en un equipo en una temporada*. De ahí salen las dos:

**1 · En la lectura, `?teamId=` y `?seasonId=` son obligatorios los dos.** No son filtros: son la
coordenada. Pedir `/v1/players` a secas devolvería todas las plantillas de todos los equipos de todos los
años mezcladas, que no es una colección que pida ninguna pantalla —igual que el `GET /v1/rounds` sin
competición o la clasificación sin jornada ([D-34])—. Con las dos, el techo es de ~25 filas → sin
paginación, orden fijo por dorsal (§5.3). **Y sin `?q=`**: la colección entera cabe en una pantalla, así que
buscar por nombre es superficie sin consumidor.

**2 · En la escritura, esos mismos dos campos no se pueden cambiar.** Van en `CreatePlayerRequest` y **no**
en `UpdatePlayerRequest`. El motivo no es de propiedad —los escribe el mismo administrador que hace el
`PATCH`— sino de **historial**: los goles y tarjetas del jugador cuelgan de esta fila, y mover su `team_id`
haría que eventos ya emitidos pasaran a contar para otro equipo. Un `PATCH` que reescribe el pasado no es
una corrección.

| Opción | Por qué se descarta |
|--------|---------------------|
| `?teamId=` opcional, `?seasonId=` opcional | La lista sin acotar no la pide ninguna pantalla y pierde el techo que permite no paginar |
| Ruta anidada `/teams/{id}/players` | Expresa mejor la contención, pero rompe la convención de rutas planas de **todo** el contrato y sigue necesitando la temporada por *query* |
| `PATCH` con `teamId` (traslado entre equipos) | Reasigna el historial ya emitido. El traslado correcto es **fila nueva** en el equipo nuevo, como el cambio de temporada ([D-05]) |

**Decisión.** Ámbito obligatorio en `GET /v1/players` (**400** si falta), `teamId`/`seasonId` solo en el
alta, y **422** si el equipo no es propio, no existe o la temporada está archivada. El 422 —y no 404— porque
el equipo llega en el **cuerpo**: `/players` sí existe, y un 404 respondería sobre el recurso equivocado.
En el `GET` de lista el 404 **sí** es del ámbito, como en `Round` y `Match`.

**Lo que se asume a cambio.** Un jugador que sube de equipo a mitad de temporada queda partido en dos filas
sin vínculo, y sus totales no se suman solos. Es la **misma contrapartida que [D-05] ya aceptó** para el
cambio de temporada, extendida al cambio de equipo — no una nueva. Y que cada verano hay que volver a
teclear la plantilla: el alta en bloque queda anotada como cuestión abierta (§9), no resuelta aquí.

---

### D-40 · Dar de alta a un lesionado es un `PATCH`: cuándo un sub-recurso de estado está justificado

**La tentación era clara.** El contrato ya tiene tres sub-recursos de estado —`PUT /seasons/{id}/archive`,
`PUT /teams/{id}/ownership` ([D-20]), `PUT /players/{id}/photo` ([D-35])—, y "dar de alta al jugador" **suena**
igual: un verbo del negocio, algo que el entrenador *hace*. `PUT /v1/absences/{id}/return` encajaba a la
vista.

**Por qué no.** Los tres que existen comparten una propiedad que este no tiene: **hacen algo que escribir un
campo no hace**.

| Sub-recurso | Qué hace que un campo no haría |
|-------------|--------------------------------|
| `/archive` | Oculta **el subárbol entero** de la temporada, y su reverso (`DELETE`) lo restaura |
| `/ownership` | **Orquesta entre entidades**: pone `opponent_club_id` a nulo *y* copia nombre y escudo del `OpponentClub` al `Club` |
| `/photo` | Recibe un **binario**, lo valida, lo recodifica y lo escribe en Storage |
| ~~`/return`~~ | **Escribe una fecha.** Nada más |

**Decisión.** Cerrar una ausencia es `PATCH {"actualReturnDate": "2025-01-06"}`. Y **reabrirla** —el caso de
haberla cerrado por error— es `PATCH {"actualReturnDate": null}`, que ya significa "borra el valor" en la
convención de `PATCH` del contrato (§5.2): no hace falta inventarle semántica.

**El criterio que queda fijado para lo que venga:** un sub-recurso de estado se justifica cuando la
operación **orquesta, oculta o transporta**; no cuando pone un valor. Envolver una asignación en un `PUT`
con nombre bonito no la hace más auditable —el `updated_at` y la auditoría son los mismos—, solo añade una
ruta que mantener y una decisión que el cliente tiene que aprender.

**Corolario del mismo razonamiento, en la dirección contraria: `DELETE` no es "cerrar".** Los dos botones
caerán cerca en el backoffice y no son intercambiables. Una baja **que ocurrió** se cierra y queda en el
historial; una **registrada por error** se borra ([D-36]). Cerrar la falsa dejaría en la ficha un periodo de
indisponibilidad que nunca existió, y las dos fechas lo harían pasar por real.

**Alcance de la lista, que es la otra mitad de la forma del recurso.** `GET /v1/absences` exige ámbito y
admite **dos**: `?playerId=` (la ficha del jugador) o `?teamId=` **+** `?seasonId=` (la plantilla entera).
La segunda no es comodidad: sin ella, pintar el distintivo de disponibilidad de 25 fichas cuesta **25
llamadas** — el N+1 que [D-32] y [D-34] ya combatieron. Un ámbito **a medias** (`teamId` sin `seasonId`) es
**400**, no un filtro parcial: no acota nada, y devolvería las bajas de todos los años del equipo.

**Lo que se asume a cambio.** Que el `PATCH` de `Absence` mezcla dos intenciones muy distintas —corregir una
errata y dar el alta— bajo el mismo verbo. Es exactamente lo que el contrato ya acepta en `Season` o
`Player`, y el precio de no tener un endpoint por transición.

**Enmendada por [D-139]** (2026-11-28, rebanada 8): corregir es un `PUT` con la ausencia entera, porque el código
generado no distingue el `null` explícito de un campo que no llega ([D-65]). Lo demás sigue: dar de alta es escribir
una fecha, y reabrir, mandarla con el alta real vacía.

---

### D-43 · Las dos puertas de `Appearance` son excluyentes, no acumulables

**El contrato ya tenía dos formas de ámbito y esta es la tercera.** Conviene distinguirlas, porque se
parecen y no son lo mismo:

| Recurso | Ámbito | Combinar dos puertas |
|---------|--------|----------------------|
| `Round`, `StandingRow`, `Player` | **fijo** (obligatorio y único) | no aplica |
| `Match`, `Absence` | **alternativo y acumulable** — acotan progresivamente | legítimo: `?teamId=` + `?seasonId=` acota más |
| **`Appearance`** | **alternativo y excluyente** | **400** |

**Por qué.** `?matchId=` **+** `?playerId=` devuelve **como mucho una fila**, porque el par es único
(§3.5): un `GET` por identificador escrito de la forma más cara posible. Admitirlo sería publicar dos
caminos al mismo recurso.

**Decisión.** Exactamente una de las dos → **400** si no viene ninguna **y** si vienen las dos. `?teamId=`
sigue siendo un **filtro**, no una puerta: acompaña a `?matchId=` y solo hace falta en el derbi entre dos
equipos propios, donde la convocatoria trae las dos plantillas.

**El orden también depende de la puerta**: por dorsal con `?matchId=` —se lee como una plantilla— y por
fecha de partido descendente con `?playerId=` —se lee como un historial—. No es inconsistencia: son **dos
pantallas distintas** que comparten tabla, y un orden común dejaría a una de las dos ordenada por un criterio
que no significa nada en ella.

**Lo que se asume a cambio.** Que la regla de ámbito pasa a tener dos variantes. Documentado en §5.3.

---

### D-44 · La convocatoria se registra fila a fila: sin alta masiva, por ahora

**El caso incómodo, dicho sin adornos.** Registrar la convocatoria de un partido son ~18 `POST`. Es la
operación más repetitiva del backoffice y la única del contrato donde una pantalla se traduce en decenas de
llamadas de escritura.

**Lo que se consideró.** Un `PUT /v1/appearances?matchId=` que recibiera la lista entera y la sustituyera
—*replace set*—, que es la forma habitual de resolverlo.

**Por qué no, hoy.**

| | Fila a fila | `PUT` masivo |
|---|---|---|
| Superficie del contrato | La que ya tienen `Player` y `Absence` | Un verbo y una semántica **nuevos**, sin precedente aquí |
| Errores parciales | Cada fila responde lo suyo (409, 422) | Hay que inventar un cuerpo de error por índice, o abortar las 18 por una |
| Borrado | Explícito | **Implícito**: lo que no viene en la lista desaparece — justo el efecto lateral que [D-42] rechazó |
| Concurrencia | Última escritura por fila | Dos entrenadores guardando pisan la lista entera |

El coste real es además menor de lo que parece: la convocatoria se rellena **una vez** por partido y luego
se corrige de una en una, que es lo que el `PATCH` ya sirve bien. Optimizar el alta inicial a costa de la
superficie del contrato es optimizar el gesto menos frecuente.

**Decisión.** CRUD fila a fila. El backoffice encadena las llamadas tras un único botón de *Guardar*, igual
que ya encadena alta de jugador y subida de foto ([D-35]).

**Qué la haría cambiar.** Una latencia inaceptable medida en el backoffice, o un **segundo** consumidor con
la misma necesidad. En ese caso la salida es un mecanismo **genérico** de lotes para los tres hijos de
`Match`, no un `PUT` a medida: **se generaliza cuando coinciden dos, no por anticipado** (§5.2).

---

### D-47 · Cuándo dos puertas de ámbito se combinan: la regla que faltaba

**El problema.** [D-43] declaró excluyentes las puertas de `Appearance` y en `Card` la misma pregunta se
responde al revés. Sin un criterio explícito eso es una incoherencia, y cada recurso nuevo volvería a
deliberarse desde cero.

**El criterio.** No es el recurso, es la **clave única**:

> Dos puertas de ámbito se **combinan** salvo que su intersección sea la **clave única** de la tabla.

Cuando la intersección colapsa a una fila, combinar las puertas es un `GET` por identificador escrito de la
forma más cara posible: **dos caminos al mismo recurso**, uno sin `id` en la URL y por tanto no enlazable.
Cuando no colapsa, es un subconjunto legítimo que alguna pantalla pedirá.

**Aplicado a lo que hay:**

| Recurso | Puertas | ¿Clave única? | Combinables |
|---------|---------|---------------|-------------|
| `Match` | `roundId`, `competitionId`, `teamId` | no | **sí** |
| `Absence` | `playerId` \| `teamId`+`seasonId` | no (un jugador tiene varias) | **sí** |
| `Appearance` | `matchId`, `playerId` | **sí** — único(jugador, partido) | **no** → 400 ([D-43]) |
| `Card` | `matchId`, `playerId` | no — único es *(jugador, partido, **tipo**)* | **sí** |

La diferencia entre las dos últimas filas es **una columna en el índice**, y sale del modelo, no del gusto:
un jugador ve una amarilla y una roja directa en el mismo partido y son dos hechos distintos ([D-45]),
mientras que hace exactamente una cosa por partido en cuanto a convocatoria ([D-41]).

**Decisión.** El criterio queda enunciado en §5.3 y se aplica sin volver a deliberar. `Goal` lo heredó: su
clave no incluye jugador —hay goles sin `scorer_player_id` ([D-04])— así que sus cuatro puertas se combinan.

**Lo que se asume a cambio.** Que la regla de ámbito tiene dos variantes y hay que mirar la tabla. La
alternativa —permitir siempre la combinación y devolver la única fila— se descartó por lo mismo que
`GET /standings/{id}` ([D-34]): **superficie sin consumidor**.

---

### D-49 · Lo que decide la paginación es el techo, no el ámbito — y en un ranking la paginación es el top-N

**La confusión que este recurso destapa.** El contrato venía aplicando una regla implícita —"si exige
ámbito, no se pagina"— que funcionó hasta ahora porque dos cosas distintas coincidían. `LeagueScorer` las
separa: exige `?competitionId=` igual que `StandingRow` exige `?roundId=`, y **sí** se pagina.

**El criterio real** ya estaba escrito en §5.3 al comparar `Round` y `Match`: *el ámbito acota **qué** se
pide; la paginación, **cuánto** llega*. Lo que decide es si el ámbito trae **techo**:

| Recurso | Ámbito | Techo que trae | Pagina |
|---------|--------|----------------|:------:|
| `Round` | competición | ~34 jornadas, **por definición** | no |
| `StandingRow` | jornada | ~20 equipos | no |
| `Player` | equipo + temporada | ~25 jugadores | no |
| `Appearance` / `Card` | partido o jugador | ~18 filas / una temporada | no |
| `Match` | competición o equipo | **ninguno** (~380, o sin límite) | **sí** |
| **`LeagueScorer`** | competición | **ninguno** — cuántos marcaron no lo acota nada | **sí** |

Una competición acota los **equipos** a veinte; no acota los **jugadores que han marcado en ella**, que
pueden ser doscientos.

**Y el hallazgo que abarata la decisión:** como el orden **es** el ranking y es fijo, la paginación ya
resuelve el top-N. `?perPage=20` **es** "los veinte máximos goleadores", sin `?limit=`, `?top=` ni endpoint
aparte para la portada.

**Decisión.** Se pagina por techo, no por ámbito. Fue la vara con la que se midió `Goal`: `?matchId=` trae
techo pero `?scoringTeamId=` o `?scorerPlayerId=` no, así que pagina.

**Lo que se asume a cambio.** Que dos recursos con ámbito obligatorio se comporten distinto. Se mitiga con
el sobre `{ data, page, perPage, total }`, que hace la diferencia **visible en la respuesta**: no hay forma
de paginar por accidente creyendo que llegó la lista entera.

---

### D-50 · Los tramos de sanción se escriben como conjunto: cuándo el lote sí es la respuesta

**El problema con el CRUD por fila, en concreto.** §5.1 daba a `CompetitionSanctionBracket` las cuatro
operaciones como al resto del dominio manual. Al escribir el contrato se ve que no funciona, porque los
tramos (`0-5, 6-10, 11-13, 14-16`) **son una secuencia contigua**, no cuatro filas independientes:

| Operación por fila | Qué habría que inventar |
|--------------------|-------------------------|
| `DELETE` del tramo intermedio (`6-10`) | Queda `0-5, 11-13`: un **hueco**. ¿Se rechaza? ¿Se reflota el siguiente? ¿Se renumera `seq`? |
| `PATCH` de `yellow_to` en `6-10` | El `yellow_from` del **siguiente** deja de cuadrar → o se cascadea, o se devuelve 422 |
| `POST` de un tramo | Solo es válido al final, y solo si `yellow_from` es el `yellow_to` anterior más uno |

Son tres reglas, ninguna evidente, para editar **cuatro filas que se tocan una vez por temporada**. Y cada
estado intermedio inválido es alcanzable: quien borra el tramo 2 para recrearlo deja la competición sin
sentido entre las dos llamadas.

**Decisión.** `PUT /v1/sanction-brackets?competitionId=` **sustituye el conjunto entero**. Sin `POST`, sin
`PATCH`, sin `DELETE`, sin ruta por `{id}`. `{"thresholds": []}` borra los tramos, que es un estado
legítimo ([D-10]). Idempotente, atómico, sin estados intermedios.

**Por qué esto no contradice [D-44]**, que rechazó la escritura por lotes en `Appearance`. Es el mismo eje,
leído en los dos extremos:

| | `Appearance` ([D-44]) | `SanctionBracket` |
|---|---|---|
| ¿La fila significa algo sola? | **Sí** — "Juan no fue convocado el domingo" | **No** — "el tramo 6-10" no dice nada sin los demás |
| Borrado implícito del lote | **Efecto lateral no deseado**: lo que no viene desaparece | **La semántica que se busca** |
| Errores parciales | Cada fila responde lo suyo | No existen: o el conjunto vale o no vale |
| Concurrencia | Dos entrenadores pisándose la lista entera | Configuración que toca una persona |

La regla que queda: **el lote es la respuesta correcta cuando la unidad de consistencia es el conjunto, no
cuando solo es más cómodo.** [D-44] sigue en pie para los hijos de `Match`.

**Corolario sobre los identificadores.** El `id` de cada tramo **no direcciona nada y no es estable entre
escrituras** —un `PUT` puede devolver ids nuevos con los mismos umbrales—. Vale como clave de lista, igual
que en `StandingRow` ([D-34]), y para nada más.

---

### D-51 · El cuerpo son umbrales, no tramos: cuando lo derivable es la relación entre filas

**Lo que queda por decidir una vez el `PUT` es del conjunto** ([D-50]): qué lleva. Lo natural era la lista
de tramos tal cual se almacenan —`[{seq: 1, yellowFrom: 0, yellowTo: 5}, …]`—, y sigue estando mal: se
pueden expresar huecos, solapes, `seq` repetidos y `seq` que no case con el orden. Cuatro validaciones para
un dato que **no tiene esos grados de libertad**.

**La observación.** Un conjunto de tramos contiguos que empieza en 0 queda **completamente determinado por
la lista ascendente de sus `yellow_to`**. `[5, 10, 13, 16]` solo puede significar `0-5, 6-10, 11-13, 14-16`.
Todo lo demás es derivable: `seq` es la posición en el array, `yellow_from` es el anterior más uno (o 0).

**Decisión.** El cuerpo es `{"thresholds": [5, 10, 13, 16]}`. El servidor deriva `seq` y `yellow_from`; la
**respuesta devuelve los tramos completos**, para que el cliente pinte `0-5, 6-10` sin rehacer la cuenta.
De las cuatro validaciones queda **una**: umbrales estrictamente ascendentes — y es **400**, no 422, porque
se juzga mirando solo el cuerpo (§5.4).

Es [D-28] —*una invariante se lleva a la estructura cuando se puede hacer imposible*— aplicado por primera
vez **al DTO** en vez de al esquema. Y es "derivar en lectura" un paso más allá: hasta ahora lo derivado era
un **campo**; aquí es la **relación entre filas**, así que lo que se recorta del DTO de escritura es la fila
entera. **El criterio general: el DTO de escritura lleva lo mínimo que determina el estado**, no un reflejo
del de lectura.

**Lo que se asume a cambio.** El cuerpo no se parece a la respuesta, asimetría que ningún otro recurso tiene.
Se acepta porque la alternativa admite cuatro formas de estar mal, y porque el backoffice ya piensa en
umbrales: el formulario pregunta "¿a las cuántas amarillas hay sanción?", no "¿dónde empieza el tramo 3?".

**Y una consecuencia del modelo que conviene tener escrita, porque no se ve venir: cambiar los tramos es
retroactivo.** Las amarillas pendientes se calculan **en vivo** sobre `Card` ([D-10]); no hay contador
almacenado que congele el pasado. Corregir a mitad de temporada una configuración mal metida reinterpreta
las tarjetas ya registradas, y **alguien puede pasar a estar sancionado sin que haya ocurrido nada en el
campo**. Es el comportamiento correcto —el contador vive en las tarjetas, que son el hecho— y no se
versionan los tramos: para un club pequeño, un histórico de configuraciones de sanción es maquinaria muy por
encima del problema.

**Enmendada** (2026-12-01, rebanada 9, `R9.4` del plan R9, elegido por el desarrollador): los umbrales que no son
enteros mayores que 0 de menor a mayor dan **422 `INVALID_VALUE`** con `thresholds: …` en el `detail`, no 400. Es
como el servidor trata ya toda regla de un valor (§5.4), y así el cliente enseña el motivo junto a su campo; el 400
queda para lo que no se puede leer (falta `competitionId`).

---

### D-53 · El marcador manda y los goles no lo contradicen: sin validación de cuadre

**La pregunta que hará cualquiera que lea el contrato.** Si un `Match` dice 3-1 y solo hay dos `Goal`
registrados, ¿es un error?

**No, y no puede serlo**: el marcador es de la federación y es **completo y autoritativo** ([D-21]); los
goles son **entrada manual y parcial por diseño** ([D-04]). Un club que apunta el resultado el domingo y el
desglose el miércoles pasa días con la tabla incompleta; uno que nunca apunta los goles del rival tiene ese
bloque vacío para siempre, y su clasificación sigue bien.

Validar el cuadre convertiría el estado **normal** del sistema en un error, y obligaría además a apuntar los
goles en un orden concreto o a admitir estados inválidos temporalmente — que es no validar, pero con más
código.

**Decisión.** **No se valida**, ni en `POST` ni en `PATCH` ni en `DELETE`.

**Dónde sí vive la comprobación: en el backoffice, como aviso.** Es el criterio de [D-46] —**señalar, no
bloquear**— y su segunda aplicación, así que ya es convención: **las incoherencias entre registros manuales,
o entre uno manual y uno ingerido, se avisan en la interfaz; no se imponen en el contrato.**

**Corolario en el borrado.** Borrar un gol **no descuadra el marcador**, porque nunca estuvo cuadrado por
contrato. Es lo que permite que el `DELETE` sea el borrado lógico simple del resto del dominio manual
([D-36]) en vez de una operación con guarda.

---

### D-54 · La denormalización de [D-04] no llega al DTO: se escribe quién marca, se deriva quién encaja

**El problema que [D-04] dejó abierto.** `Goal` guarda **dos** FKs a `Team` —el que marca y el que encaja—
copiadas del `Match`, para que "goles a favor" y "goles en contra" sean filtros directos sin *join*. [D-04]
dijo que mantenerlas consistentes es tarea de la capa de aplicación, "nunca del usuario". Faltaba
materializarlo en el contrato.

**Si las dos estuvieran en el DTO de alta**, el cliente podría enviar un par que no son los del partido, o
invertidos, o uno bien y otro mal: tres validaciones para reconstruir algo que **el servidor ya sabe**. Los
dos equipos están en el `Match`, y con saber cuál marcó, el otro queda determinado.

**Decisión.** El cuerpo lleva **`scoringTeamId`** y no `concedingTeamId`. El servidor lo deriva del `Match`.
Queda **una** validación —que `scoringTeamId` sea uno de los dos equipos del partido— en vez de tres, y la
incoherencia entre las dos columnas **deja de ser expresable**. Es el criterio de [D-28] aplicado al DTO,
como en [D-51].

**Una categoría nueva que conviene nombrar.** El contrato distinguía *derivado en lectura* (`isOwn`,
`displayName`: se calcula al responder, no se almacena) y *propiedad de la ingesta* (`federationTeamId`: se
almacena, lo escribe otro módulo). `concedingTeamId` no es ninguna: **se almacena** —esa es la gracia de
[D-04]— y **lo escribe el servidor** en la misma operación que el resto. Llamémoslo **denormalización de
servidor**: se guarda, se lee, y el cliente no la toca.

**Lo que se asume a cambio.** Que los DTOs de escritura y lectura difieren en un campo, cosa que solo pasa
además en `SanctionBracket` ([D-51]). La alternativa —aceptar el campo y rechazarlo si no cuadra— sería
pedirle al cliente un dato que no le corresponde para luego decirle que se equivocó.

---

### D-88 · La ingesta asoma dos endpoints: el registro se lee y la pasada se dispara

**Qué hay que decidir.** §5.6 dice que el módulo de ingesta **no expone superficie HTTP propia**, y sigue
siendo verdad de lo que importa: no hay descubrimiento, no hay proxy a la federación, y las entidades que la
ingesta escribe se leen por sus recursos de siempre. Pero [D-85] dejó una tabla que **no la lee nadie** y F6
un job que **solo se puede lanzar entrando en la máquina**. Las dos cosas hay que resolverlas juntas, porque
la respuesta de una es la forma de mirar la otra.

**Decisión.** Un recurso, `/v1/ingestion-runs`, con dos operaciones y ninguna más:

| Operación | Qué hace |
|---|---|
| `GET ?competitionId=…&limit=…` | La cola reciente de pasadas de esa competición, de la más nueva a la más vieja |
| `POST` | Pide que la ingesta pase. **No crea la fila** — *enmendado por [D-96]:* crea una fila `accepted`, sin un solo campo de la pasada, que el job cierra |

**El `POST` no rompe la frontera de propiedad de §5.1**, aunque lo parezca. La regla —*"el BFF corrige lo que
la ingesta trae; no crea ni borra filas emparejadas"*— habla de **escribir el dato**. Aquí el cuerpo de la
petición no lleva ni un solo campo de la pasada: lleva **qué sincronizar**, que es exactamente lo mismo que ya
lleva `Competition` como *entrada* de la ingesta ([D-16]). Quien escribe la fila sigue siendo el job, con la
política de §3.7 intacta.

**El cuerpo lleva una *lista* de competiciones, no un id suelto, y lo decidió la pantalla.** El backoffice
enseña **los equipos del club con una casilla al lado** y un botón de resincronizar: marcar tres es **una**
acción del usuario. Partirla en tres peticiones le traslada al navegador el manejo de tres respuestas, tres
errores parciales y tres estados de carga — para un trabajo que el servidor ya sabía hacer de una vez.

> **Y trae un hallazgo que no es del modelo sino del contrato, y conviene no confundirlos.** La pantalla
> trabaja con la terna **(equipo, temporada, competición)** —lo que en el backoffice se llama *"un equipo"*—,
> y el id que viaja en esta petición es el de la `Competition`. El **modelo** está bien: `Team` no lleva
> temporada ([D-28]) ni competición porque la participación se **deriva** de los partidos ([D-27]), y eso es
> lo que permite que "Infantil A" sea la misma entidad año tras año.
>
> Lo que falta es la **lectura**: `GET /teams?seasonId=` da los equipos sin su competición,
> `GET /competitions?seasonId=` da las competiciones sin sus equipos, y el `competitionId` de cada equipo solo
> aparece en sus partidos. Pintar esa lista hoy cuesta **N+1 peticiones**. **No se resuelve aquí** —este
> endpoint recibe ids, no los descubre— pero queda anotado como cuestión abierta del contrato (§9.12), a
> decidir cuando el backoffice tenga forma: es una **vista derivada** (§3.4), no una columna nueva.
>
> **Y el "N+1" ahí es de peticiones HTTP, no de coste de base de datos**: §9.12 lo mide —doce consultas
> sueltas salen *más baratas* que el *join* único, y el `home = X OR away = X` usa los dos índices—. Quien
> resuelva aquello no puede justificarse con el rendimiento.

**Dos respuestas, y la diferencia es el coste** —el mismo argumento de [D-67], aplicado un nivel más abajo—:

- **Exactamente una en `competitionIds` → 200**, con la pasada ya hecha. Es **una** petición a la federación y
  el calendario de un grupo: cabe en una respuesta HTTP, y devolverla resuelta es lo que hace útil el botón de
  la ficha.
- **Dos o más, una temporada, o nada → 202**, con la lista de competiciones aceptadas. Cada una son ~240
  partidos; meter varias en una petición síncrona es lo que [D-67] existe para evitar. El resultado se consulta
  con el `GET`, **que es para lo que [D-85] creó la tabla**.

**El código lo decide la petición, no los datos.** Con `{}` sobre un club que solo tenga una competición la
respuesta sigue siendo **202**: que un cliente reciba 200 o 202 según cuántos equipos tenga el club sería una
forma de respuesta imposible de programar.

**Una lista vacía es 400, no "todas".** No significa *"sincronízalo todo"* — significa que el cliente no ha
decidido, y adivinar por él aquí es lanzar el recorrido entero de un club por una casilla sin marcar. Para la
temporada vigente entera, el campo se omite.

**Y un id desconocido en la lista falla antes de empezar, no a mitad.** El plan se resuelve entero en el
ámbito 1 de [D-83], así que quien marcó tres casillas se entera de que una estaba mal — en vez de recibir dos
pasadas y un silencio.

**El `202` planifica antes de responder, y eso no es un detalle de implementación.** Calcular qué entra es lo
que permite decir *qué* se ha aceptado, sí — pero sobre todo es lo que hace que una `seasonId` inexistente dé
**404 antes del 202**, en vez de un `202` seguido de un fallo en segundo plano que nadie ve. Es la lección de
[D-84] aplicada a nuestro propio código: **sincronizar otra cosa —o nada— no es un fallo visible**.

**Lo que el recurso no tiene, y por qué.** Ni `PATCH`, ni `DELETE`, ni `GET` por id. Una pasada ocurrió o no
ocurrió: no hay nada deducido que corregir, que es [D-21] en su forma más pura. Y no se navega a una pasada
—se mira la cola reciente de su competición—, así que un `GET /ingestion-runs/{id}` sería una ruta sin
pregunta detrás.

**Un hallazgo del contrato que conviene no repetir.** El `requestBody` se declaró `required: false`,
describiendo que el cuerpo se podía omitir. **Era falso**: el servidor generado lo parsea igual y un `POST`
sin nada devuelve 400. Se corrigió el *spec* —`required: true`, con **todos** los campos opcionales y `{}`
para *"la temporada vigente"*— en vez de corregir la realidad. Es [D-65] otra vez y por tercera fase: **el
generador emite tipos, no comportamiento**, y lo que el YAML promete hay que ir a comprobarlo con un test.

**Y una consecuencia que salió del mismo test.** Un parámetro obligatorio que falta lo rechaza el código
generado **antes** de llegar al *handler*, así que `GET /ingestion-runs` sin `competitionId` daba **500**
aunque el *spec* declare 400. `ProblemMiddleware` traduce ahora el `ServerError` del transporte, reutilizando
la tabla que el propio runtime ya tiene (`RuntimeError: HTTPResponseConvertible`). Lo que **no** se usa es su
`ErrorHandlingMiddleware`: devuelve el código **sin cuerpo**, y §5.4 exige `application/problem+json` en
*todo* error del contrato.

---

### D-89 · El estado de la sincronización viaja con la competición, no se pide al registro

**Qué hay que decidir.** La pantalla principal del backoffice es una tabla de *(equipo, competición)* —§9.12—
y sus dos columnas siguientes son **estado y fecha de la ingesta**. La fecha ya está servida
(`CompetitionResponse.lastSyncedAt`, desde F1). El estado no, y hay tres sitios donde podría salir.

**Lo primero, que no es evidente: el estado NO se deriva de la fecha.** `last_synced_at` es *"última
sincronización **con éxito**"* (§3.2), y una pasada que falla hace `rollback` sin tocarlo ([D-83]). Así que:

| | `lastSyncedAt` | Última pasada | Lo que la pantalla debe decir |
|---|---|---|---|
| A | ayer | `succeeded` | al día |
| B | ayer | **`failed`** | **algo va mal** |

Las dos filas son **idénticas** mirando solo la fecha. Y B es exactamente el caso que [D-85] y [D-86] existen
para hacer visible: el recorrido continúa, apunta el fallo, y **no hay nadie delante**.

**Las dos opciones descartadas.**

| Opción | Por qué no |
|---|---|
| La web llama a `GET /ingestion-runs` **por competición** | Es el N+1 de §9.12 otra vez y **peor**: aquél se paga al montar la pantalla, éste **en cada recarga** |
| Relajar `/ingestion-runs` para que `competitionId` sea opcional | Ese endpoint es el **detalle forense**, y su ámbito obligatorio es lo que le permite ir sin paginación y con orden fijo ([D-88]). *"La última de cada competición"* es otra consulta (`DISTINCT ON`), otra semántica y otro orden: sería **un segundo endpoint disfrazado del primero** |

**Decisión.** `CompetitionResponse` gana **dos campos derivados**, y `/ingestion-runs` **no se toca**:

- **`lastIngestionAt`** — cuándo terminó la última pasada, **con éxito o sin él**. Con `lastSyncedAt` forma
  el par que la pantalla necesita: *"lo último que tenemos"* y *"la última vez que se intentó"*. Iguales ⇒ la
  última fue bien.
- **`ingestionHealth`** — `ok` · `failing` · `stale` · `never`, evaluados **en ese orden** porque se solapan.

**El precedente exacto es `ClubResponse`**: lleva `federationProvidesRoundStandings` y
`federationProvidesScorers` **derivadas del catálogo en código** ([D-17]) en vez de obligar al cliente a
llamar a un endpoint de capacidades. Aquí es lo mismo un piso más abajo — y §3.4 ya reserva el sitio: **vistas
derivadas, agregaciones, no tablas base**.

**Por qué el `stale` lo calcula el servidor, que es la mitad que importa.** Depende del **tope semanal de
§5.6**, que no es una constante de presentación: es la regla que [D-55] hace irrecuperable —la clasificación
de la FCF no se puede pedir hacia atrás—. Calculado en el cliente, lo reimplementarían por separado la web,
iOS y Android, y se desincronizarían el día que el tope cambie. **Una regla de negocio no se reparte entre
clientes.**

> **Enmendado por [D-102].** La salida §9.12(a) se descartó: el equipo no cambia de forma según cómo se le
> pregunte. La portada son **tres** peticiones —temporadas, parejas de la temporada y competiciones de la
> temporada—, tenga el club los equipos que tenga. El argumento de este párrafo sigue: nunca una por equipo
> ni por competición.

**Consecuencia buena: la portada es UNA petición.** Con §9.12(a) —`GET /teams?seasonId=` devolviendo cada
equipo con sus competiciones— y estos dos campos dentro de cada competición, las cuatro columnas de la tabla
salen de un viaje. Por dentro cuesta **una consulta más** —`DISTINCT ON (competition_id) … ORDER BY
finished_at DESC`—, no N.

**Lo que hay que vigilar, y es la trampa de siempre.** Esto es un **derivado de lectura**, no una columna. En
cuanto alguien lo materialice en `competitions` para ahorrarse el `DISTINCT ON`, habrá **un segundo escritor**
que mantener sincronizado con `ingestion_runs` en cada pasada — exactamente la deriva que [D-18] evita y por
la que [D-27] eliminó `Participation`. Si algún día el volumen lo pidiera, se mide primero: §9.12 dejó
demostrado que en este modelo la intuición de coste falla por dos órdenes de magnitud.

**Lo que no trae.** Ningún cambio en `ingestion_runs` ni en el modelo. Y ningún código: `/competitions` y
`/teams` no están generados todavía ([D-69]), así que esto es diseño — que es justo por lo que sale gratis
hacerlo ahora.

#### Enmienda · las tres clases, la pasada en marcha y el reloj que vuelve a cero

*Añadida el 2026-10-18, con la portada del backoffice delante ([Plan R1, decisión 2](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md)).
Contesta las cinco preguntas de la auditoría 002 (A-11·H-58), que esta entrada no sabía contestar: se escribió
cuando una pasada dejaba una fila, y desde F7, F8 y [D-96] deja varias, de tres clases, y una de ellas puede estar
sin cerrar.*

**«La última pasada» es la última de cada clase, y la competición toma la peor.** Un disparo deja una fila de
calendario, una por jornada de clasificación y una de goleadores. Si solo contara el calendario, una competición
con los goleadores rotos saldría al día: es el Alevín de Celtic Castilla el 17/10, con el `null` pasajero de la
RFFM (H-61). La clase que la federación no publica no tiene filas y no cuenta. Y la clasificación no engaña con
sus varias filas: su pasada **se para en la primera jornada que falla** (`IngestStandings`), así que su última
fila es la del fallo.

**Se ordena por `startedAt`, no por `finished_at`.** Es el eje del registro desde `C-D.6`. Con `finished_at DESC`,
Postgres pone primero los nulos, y los dos ejes dan respuestas distintas justo para la fila `accepted`. La
consulta de arriba (`DISTINCT ON … ORDER BY finished_at DESC`) queda así: por competición **y clase**, por
`started_at`. Y la pregunta de la fila adoptada, que conserva la hora a la que se pidió, deja de importar: solo se
compara con otras de calendario.

**Un valor nuevo, `pending`, para la pasada pedida que no ha acabado.** Hoy una `accepted` no es `failed`, y se lee
`ok` si el último éxito es de esta semana; una huérfana (H-27, H-57) quedaba escondida. Se vuelve sospechosa
—y cuenta como `failing`— cuando pasan **15 minutos sin que acabe ninguna pasada del club**, contando desde la
hora a la que se pidió o desde la última que acabó, la más reciente de las dos.

| Opción | Por qué no |
|---|---|
| 15 minutos desde que se pidió | El `202` de una temporada escribe una `accepted` **por competición, todas con la misma hora**, y las pasa **una detrás de otra**. Con veinte competiciones y la federación lenta, la última sigue esperando su turno a los 15 minutos sin que nada haya fallado: una falsa alarma |
| Un umbral que cubra la temporada entera | Casi cuatro horas con veinte competiciones; una huérfana de verdad saldría «en marcha» toda la tarde |
| Preguntar a `IngestionsInFlight` qué tiene en cola | Es memoria del proceso del servidor, vive en el adaptador HTTP y no ve el `ingest` del cron |

**Lo que hace sospechosa a una fila no es que espere, sino que la cola esté parada.** Por eso el reloj vuelve a
cero con **cualquier** pasada del club que acabe, bien o mal: si una competición falla, el recorrido sigue con la
siguiente ([D-86]) y la cola avanza. Cuesta una consulta, `max(finished_at)` sobre la tabla del club, que es de
un solo club por construcción (§6). Y cubre el cron, cuyas pasadas escriben su fin en la misma tabla. Los 15
minutos tienen holgura: el hueco entre dos filas que acaban es, como mucho, el de una o dos peticiones a la
federación (20 s cada una).

**`pending` va por delante del fallo anterior, y el fallo viaja aparte.** Una pasada pedida rehace las tres
clases: el calendario y los goleadores enteros, y la clasificación de las jornadas que no tienen su foto, que
incluyen la que falló. Mientras dura, lo que pasa de verdad es que se está reintentando. Para no perder lo
anterior, la competición gana **`previousIngestionHealth`**: el estado que tendría sin la pasada en marcha. Solo
viene con `pending`.

**El orden queda así:**

| Orden | Valor | Cuándo |
|---|---|---|
| 1 | `failing` | hay una `accepted`, y lleva 15 minutos sin acabar ninguna pasada del club |
| 2 | `pending` | hay una `accepted`, y la cola avanza |
| 3 | `failing` | la última fila de alguna clase falló |
| 4 | `never` | nunca hubo una pasada con éxito |
| 5 | `stale` | el último éxito es de hace más de una semana (§5.6) |
| 6 | `ok` | el resto |

**Lo que se asume.** Mientras otras pasadas del club vayan acabando, una huérfana sigue `pending`: se ve 15
minutos después de que pare la cola. Es un retraso con límite, no un escondite. Y lo que sigue sin traer: ningún
cambio en `ingestion_runs` ni columnas nuevas; es otra vez un derivado de lectura.

**Enmendada por [D-174]** (2026-12-19, plan R14, decisión 1): el registro de pasadas **sí** se lee como lista, por
temporada, para la pantalla de Ingesta. Lo de arriba no cambia: el **resumen** de cada competición sigue viajando con
ella, y la portada no pide pasadas.

---

## Autorización

### D-59 · La autorización vive en el tenant, y el rol no viaja en el JWT

**Contexto.** Supabase Auth (GoTrue) emite un JWT y admite *claims* personalizados vía **Auth Hook**. La
tentación es evidente: meter ahí `club_id` **y** `role`, y que la API no tenga que consultar nada para
autorizar. El borrador de §7.2 decía exactamente eso.

**Por qué el club sí y el rol no.** No son la misma clase de dato:

| | `club_id` | `role` |
|---|---|---|
| ¿Cambia? | prácticamente nunca | cada temporada, y a media temporada |
| ¿Es escalar? | sí | **no** — depende del equipo (§7.3) |
| ¿Quién es la fuente? | la provisión del tenant | las tablas de *staff* del club |

Tres consecuencias de meterlo en el *claim*, cada una suficiente por sí sola:

1. **Un JWT vale hasta que expira.** Degradar a alguien —o retirarle un equipo— no surtiría efecto hasta
   la siguiente renovación. Un permiso revocado que sigue funcionando media hora no es un permiso.
2. **El permiso es por objetivo, no por persona** ([D-62]). Un mismo usuario es Entrenador de un equipo y
   Ayudante de otro; eso no cabe en un *claim* escalar sin inventar una codificación que habría que
   versionar.
3. **Duplicaría la fuente de verdad.** El dato ya está en `staff_assignments`, que es donde el admin lo
   edita. Dos copias con latencia distinta es la definición del problema.

**Y por qué la autorización va dentro del *schema* del tenant.** `auth.users` es de **proyecto**, no de
tenant (ADR, Anexo C.4): en el tier gestionado lo comparten todos los clubes. Guardar ahí los permisos —en
`raw_user_meta_data` o en una tabla del *schema* `auth`— pondría los datos de acceso de todos los clubes en
una tabla común, que es exactamente la fuga que §6 entera existe para evitar. Además obligaría a escribir
por la Management API de Supabase, un camino distinto y con credenciales distintas al del resto del
backoffice.

**Decisión.** **El JWT contesta *quién* (`sub`) y *de qué club* (`club_id`). El *schema* del tenant
contesta *qué puede hacer*.** El rol sale del *claim*; `StaffMember`, `StaffPosition`, `StaffAssignment` y
`PositionPermission` viven dentro del *schema*, con el resto del dominio.

**Qué se asume a cambio.** Cada petición autorizada necesita **leer las asignaciones vigentes** del actor,
que el *claim* daba gratis. Es una consulta por petición sobre tablas pequeñas y cacheables por la
duración de la petición; se acepta a cambio de que revocar tenga efecto inmediato. El coste no está medido
(§7.7).

---

### D-60 · Los puestos no se enumeran, se parametrizan: el ámbito filtra la identidad de `Team`

**La propuesta de partida.** Un catálogo de puestos por club con la jerarquía real de un club de base:
Director Técnico, Director Fútbol 11, Director F7, Coordinador Senior, Coordinador Juvenil, Coordinador
Cadete, Coordinador Alevín, Coordinador Benjamín, Coordinador Pre-Benjamín, Entrenador, Entrenador
Ayudante. Once puestos con un `nivel` numérico.

**Lo que delata el problema.** Los seis coordinadores son, exactamente, el enumerado `Team.category` de
§3.3 (`prebenjamin, benjamin, alevin, infantil, cadete, juvenil, senior`) **menos uno**: al escribir la
lista a mano se quedó fuera Infantil. No es un descuido anecdótico, es la propiedad del diseño — enumerar a
mano un producto cartesiano garantiza que alguien se deje una celda, y la garantiza **otra vez** cada vez
que la federación toque las categorías.

Lo mismo con Director Fútbol 11 / Director F7, que son `Team.modality` enumerada a mano.

**La observación.** Lo que distingue a esos puestos **no es un número de jerarquía: es sobre qué equipos
alcanzan**. Y ese eje ya estaba escrito en el modelo — es la **clave de identidad de `Team`** de §3.5:
(`opponent_club_id`, `category`, `letter`, `gender`, `modality`).

**Decisión.** Un puesto lleva un `scope_kind` (§3.3) que nombra **sobre qué eje de la identidad de `Team`**
alcanza, y la asignación aporta el valor concreto:

| Puesto | `scope_kind` | Alcanza |
|---|---|---|
| Administrador, Director Técnico | `club` | todos los equipos propios |
| Director de Modalidad | `modality` | los de esa `Team.modality` |
| Coordinador | `category` | los de esa `Team.category` |
| Coordinador de Fútbol Femenino | `gender` | los de ese `Team.gender` |
| Entrenador, Entrenador Ayudante | `team` | **ese** equipo |

Once puestos se convierten en cinco, y el rótulo que ve el usuario —"Coordinador Cadete"— es **derivado**:
nombre del puesto + valor de ámbito, igual que `is_own` ([D-03]) o `is_kickoff_confirmed` ([D-30]).

**Corolario: el `level` no autoriza escrituras.** Con ámbitos, un Coordinador Cadete escribe sobre los
equipos Cadete porque su ámbito los contiene, no porque su número sea menor. Guardar las dos cosas sería
denormalizar contra [D-28]. El número se reserva para **delegar la asignación** ([D-62]).

**Qué se asume a cambio.** Un club con una estructura que **no** se corte por categoría, modalidad, género
ni equipo —por ejemplo "coordinador de porteros de todo el club"— no encaja. Se resuelve dándole ámbito
`club` con un puesto de pocos verbos, que es una aproximación, no el modelo exacto. Se acepta porque los
cuatro ejes cubren la estructura que un club de base usa de verdad, y ampliar el enumerado más adelante es
una migración de `CHECK`, no un rediseño.

**Frontera estructura/dato.** El catálogo de puestos es **dato**: se precarga con una propuesta razonable y
el admin lo edita, así que un cargo que falte cuesta una fila, no una migración. Lo estructural —y por eso
va en el modelo— es que la jerarquía técnica sea **piramidal y con ámbitos anidados**, que sí es universal.
Los requisitos se validaron con un ayudante de director técnico de un club real, y ese puesto se dejó
**fuera** del catálogo de precarga a propósito, como prueba de que el catálogo es editable.

---

### D-61 · El verbo es el caso de uso, y su catálogo vive en código: sin tabla ni `CHECK`

**Qué falta por nombrar.** Con puesto ([D-60]) y ámbito ya se sabe *quién* y *sobre qué*. Falta *qué*: lo
que separa a un Entrenador de un Entrenador Ayudante, que comparten ámbito (`team`) y difieren en
operaciones.

**Por qué no el método HTTP.** Era lo inmediato —`POST`/`PATCH`/`DELETE`— y se rompe en el propio contrato:

- §5.1 usa **sub-recursos de estado** (`/archive`, `/photo`), así que "PATCH" no es una cosa sola.
- El mismo método sobre el mismo recurso significa cosas distintas: `UpdatePlayer` cambia un dorsal,
  `UploadPlayerPhoto` sube **la foto de un menor** ([D-35]). Conceder lo primero no implica lo segundo.
- Ataría el permiso al **transporte**. El mismo caso de uso puede invocarse desde un `AsyncCommand` de
  ingesta, donde no hay método HTTP que comprobar.

**Decisión.** **El verbo es el caso de uso de §5.1** — `CreatePlayer`, `DeletePlayer`, `UpdateAbsence`,
`CreateGoal`… Y su catálogo **lo fija el código**: un `enum Verb: String, CaseIterable`, del que el
compilador genera `allCases`, publicado por `GET /v1/permissions/verbs`.

Para que la correspondencia sea estructural y no una convención que se erosiona, cada caso de uso protegido
declara el suyo (`protocol AuthorizedUseCase { static var verb: Verb { get } }`): no se puede registrar uno
sin decir bajo qué verbo se protege.

**Por qué no hay tabla de verbos ni `CHECK`**, que es la parte contraintuitiva. [D-02] ya descartó los
`ENUM` nativos porque obligan a alterar **cada** *schema* de tenant; con los verbos el problema es de otra
magnitud, porque no son un enumerado de dominio:

| | `Team.category` | `verb` |
|---|---|---|
| Cuántos valores | 7 | decenas, y creciendo |
| Cada cuánto cambia | casi nunca | **cada endpoint nuevo** |
| Qué es | un hecho sobre el fútbol | un reflejo del **código desplegado** |
| Un valor inválido… | **corrompe** datos y rompe la validación equipo↔competición | **es inerte** |

Ese último renglón es el que permite prescindir de la restricción: la comprobación pregunta *"¿alguna
asignación concede **este** verbo?"*, y una fila con un verbo que ya no existe **no casa con nada nunca**.
No abre permisos, no corrompe datos, no rompe consultas. Es basura inofensiva, y basta una limpieza
ocasional contra el catálogo.

Hay además un argumento que descarta la tabla aunque el coste de migrar fuese cero: **la restricción en la
BD estaría mintiendo**. Durante un despliegue progresivo, o mientras el *schema* de un club no se ha
migrado, lo que la BD cree que son verbos válidos y lo que el código sabe **no coinciden**. Solo el código
puede ser autoritativo, porque el código es quien aplica el permiso.

**Dónde queda la integridad, y por qué es más fuerte.** Una FK garantiza que la cadena **existe en una
tabla**; el `enum` garantiza que **corresponde a código que se ejecuta**. Si el mismo tipo se usa en el
endpoint, en la validación de `SetPositionPermissions` y en la comprobación de permisos, un `switch` sin
actualizar **no compila**. Es el criterio de [D-28] —*"solo si la deriva se puede hacer estructuralmente
imposible"*— con el sistema de tipos en el papel que allí hace la FK compuesta.

La validación de escritura ocurre en el caso de uso (**422** si el verbo no existe, no 400: la petición está
bien formada, el valor no está en el catálogo), que es donde vive el resto de la autorización ([D-63]).

**Corolario: el puesto de administración no enumera verbos.** Lleva `grants_all_verbs`. Con lista explícita,
cada endpoint nuevo nacería inaccesible para todos hasta que alguien fuese a marcarlo — un estropicio en
cada *release*. Con el comodín, un caso de uso nuevo funciona desde el primer minuto para quien manda y se
delega hacia abajo deliberadamente.

**Qué se asume a cambio.** El catálogo es cacheable a lo bestia (`ETag` con la versión del *build*), pero
un cliente que lo cachee **entre despliegues** verá una lista incompleta. Se acepta: la consecuencia es una
casilla que no aparece en una pantalla de administración, no un fallo de seguridad.

---

### D-62 · El permiso se evalúa por asignación, nunca por persona colapsada

**El hecho que lo fuerza.** Una persona tiene **varias asignaciones a la vez**, y no como excepción: un
coordinador casi siempre entrena además a un equipo, y un ayudante en un equipo puede ser entrenador en
otro, de la misma categoría o de otra.

**El error que hay que evitar, en concreto.** Lo intuitivo es calcular "el rol del usuario" y después
comprobar. Con asignaciones múltiples eso **filtra permisos**:

> Ayudante en el Cadete A, Entrenador en el Infantil B. Colapsando a "es Entrenador", puede borrar
> jugadores **del Cadete A**.

**Decisión.** La pregunta es siempre:

> **¿Existe *alguna* asignación de esta persona que conceda *este verbo* sobre un ámbito que contenga
> *este objetivo*?**

El mismo ejemplo, resuelto bien:

| Operación | Objetivo | Resultado |
|---|---|---|
| `CreateGoal` | partido del Cadete A | ✓ se lo concede su asignación de **Ayudante** |
| `DeletePlayer` | jugador del Cadete A | ✗ es Entrenador, **pero del Infantil B** |
| `DeletePlayer` | jugador del Infantil B | ✓ |

**La regla del nivel es también por asignación**, y por el mismo motivo: para nombrar a alguien en un puesto
de nivel *N* sobre un ámbito *S* hace falta **alguna** asignación propia con nivel < *N* **y** ámbito que
contenga *S*. Un Coordinador Cadete que además entrena al Infantil B puede nombrar entrenadores **de
Cadete**, no del Infantil por el hecho de ser coordinador. Así el admin deja de ser cuello de botella sin
que nadie pueda ascender a un igual.

**Consecuencias en el modelo** (§3.2, §3.5):

- **`StaffAssignment` no tiene `PATCH`** (§5.1): puesto, ámbito y temporada son identidad, y cambiarlos es
  otra asignación — el criterio de `Player` con `team_id`/`season_id` ([D-37]).
- **Su unicidad cae en la trampa de los `NULL`** que §3.5 ya documenta para `Team`: un puesto de ámbito
  `club` lleva las cuatro columnas de ámbito nulas, así que dos filas idénticas no comparan iguales. Se
  resuelve con `UNIQUE NULLS NOT DISTINCT`, no con índice parcial —no hay una condición que separe los
  casos, hay cinco combinaciones—.
- **`scope_kind` se duplica** desde el puesto a la asignación con **FK compuesta**. Es el único caso del
  modelo donde [D-28] autoriza copiar un campo, y por el motivo que esa decisión exige: hace la deriva
  imposible en vez de confiarla a la capa de aplicación.

**Qué se asume a cambio.** Resolver "¿este objetivo cae en algún ámbito mío?" obliga a llegar hasta el
`Team` del objetivo: un `Goal` cuelga de `Match`, un `Absence` de `Player`. Son *joins* que una comprobación
por rol escalar no necesitaría. Sin medir (§7.7).

---

### D-63 · La autorización se comprueba en el caso de uso, no en RLS

**La alternativa tentadora.** Postgres tiene **Row Level Security**: políticas por *schema* que filtran
filas según una variable de sesión. Con §6.2 ya fijando `SET LOCAL search_path` dentro de la transacción de
la petición, añadir un `SET LOCAL app.actor_id` al lado es literalmente una línea, y el aislamiento pasaría
a ser **imposible de saltar** desde el código.

**Por qué aun así no es el mecanismo primario.** Tres razones independientes:

1. **Rompe la pirámide de §8.1.** La arquitectura de §2.2 se eligió para que Dominio y Aplicación sean
   testeables **sin base de datos**. Poner la autorización en SQL la saca de los tests rápidos y la deja
   solo en los de integración, que son los pocos y lentos.
2. **La semántica de errores deja de ser tuya.** RLS produce filas **invisibles**: un `UPDATE` que no casa
   devuelve cero filas, y distinguir "no existe" de "no es tuyo" exige trabajo extra. §7.5 ([D-64]) necesita
   poder decir cuál de las dos cosas pasó.
3. **Lógica escondida en migraciones** es lógica invisible para los tests de Swift y para quien lee el caso
   de uso.

Hay además un encaje que no es casualidad: si **el verbo es el caso de uso** ([D-61]), la comprobación no
puede vivir en otro sitio. Es la misma decisión vista desde el otro lado.

**Decisión.** La autorización se comprueba en la **frontera del caso de uso** (capa de Aplicación). El caso
de uso recibe un **contexto de actor** —tenant, `StaffMember` y sus asignaciones vigentes— y consulta una
política; el repositorio se queda tonto.

> **Enmienda (2026-10-02, [D-98]).** El actor lleva **lo que dice el token** (tenant y usuario), y el
> `StaffMember` con sus asignaciones lo **carga el caso de uso dentro de su ámbito**. La decisión de esta
> entrada no cambia, porque la comprobación sigue en la frontera del caso de uso. Lo que cambia es quién lee
> las asignaciones.

**RLS queda como refuerzo posterior, no descartado.** Ganaría peso si algún día un cliente hablase
directamente con **PostgREST** usando su JWT, sin pasar por esta API: ahí sería la única defensa. La costura
está construida y es la de §6.2, lo que hace la decisión reversible sin rediseño.

**Consecuencia para el arranque del backend, y es la cara de esta decisión.** El contexto de actor debe
**atravesar la frontera de los casos de uso desde el primer día**, aunque en las primeras fases solo lleve
el club. Añadir después un parámetro a todas las firmas —y a todos sus tests— es exactamente el refactor
caro que esta decisión existe para evitar.

**Qué se asume a cambio.** Un error de programación en un caso de uso **sí** puede saltarse la
comprobación, cosa que con RLS no pasaría. Se acepta porque el aislamiento **entre clubes** —que es el
riesgo grave— no depende de esto: lo da el *schema* (§6.2), medido y con control negativo.

---

### D-64 · Escribir fuera de ámbito es 403, no 404

**La regla habitual y por qué aquí no aplica.** El criterio general en APIs con autorización por fila es
devolver **404** cuando el actor no debería ni saber que el recurso existe: un 403 confirma la existencia y
filtra información.

Aquí esa preocupación **no tiene objeto**, porque §7.3 decide que **las lecturas son abiertas a todo el
club**: el mismo usuario puede hacer `GET` de ese jugador y verlo entero. Un 404 sería una mentira que se
desmonta con una petición más, y además impediría a la UI decir nada útil.

**Decisión.** **403**, con **verbo** y **motivo de ámbito** en el cuerpo, para que el backoffice pueda decir
*"no gestionas el Cadete A"* en vez de un error genérico.

**Lo que no cambia.** El aislamiento **entre clubes** no usa este mecanismo: un recurso de otro tenant
sencillamente **no existe** para la consulta, porque el `search_path` de §6.2 no lo alcanza. Ahí el 404 es
literal, no una política — y por eso no filtra nada.

**Qué se asume a cambio.** Si algún día las lecturas dejasen de ser abiertas —§9.11, cuentas de jugadores o
tutores—, esta decisión hay que revisarla **entera**: con lectura restringida, el 403 sí filtraría existencia
y volvería a tener sentido el 404.

---

## Documentación

### D-25 · El *spec* OpenAPI es la fuente de verdad campo a campo

**Problema.** §5.2 listaba los DTOs como `struct` Swift completos, campo a campo, **duplicando** el spec
OpenAPI. Al aplicar un cambio de diseño había que editar los mismos campos en dos sitios; la divergencia era
cuestión de tiempo.

**Decisión.** §5.2 conserva las **convenciones y decisiones** de DTOs (que cruzan la frontera, `PATCH`
parcial, qué es derivado, por qué no existe `CreateTeamRequest`) y **un ejemplo ilustrativo**; el detalle
campo a campo vive en `backend/Sources/APIContract/openapi.yaml`.

**Refuerzo:** la frontera de propiedad ([D-21]) se expresa en el spec de forma **comprobable por máquina** —
`readOnly: true` en los campos de la ingesta y **ausencia del esquema de alta** en las entidades de salida—,
no solo en prosa.

---

### D-26 · El LLD se queda con lo normativo; deliberación y evidencia van a anexos

**Problema.** El LLD llegó a **17.447 palabras** mezclando tres géneros: especificación, deliberación
("opción A vs B, se elige A porque…") y observación de un sistema de terceros (muestras JSON). Tres
secciones —§3.6, §3.7 y §5.1— acumulaban el **43 %** del documento, y en ellas la parte normativa era
minoritaria.

**Alternativa descartada:** el corte **vertical** que el propio documento preveía (§3–§4 → `LLD-BBDD`, §5 →
`LLD-API`). No arreglaba el problema —cada mitad seguía siendo un cajón de sastre—, rompía **451 referencias
`§x.y`** repartidas por el LLD, el spec y el ADR, y separaba lo que el documento argumenta que va junto.

**Decisión.** Corte **horizontal**, por naturaleza del contenido: el LLD conserva lo **normativo** (no
renumera nada, ninguna referencia se rompe), este anexo recoge el **porqué** y el [Anexo de la Federación] la **evidencia**.

**Criterio para lo que venga:**

- ¿Lo necesita alguien **para escribir el código**? → **LLD**.
- ¿Es la razón por la que se **descartó otra opción**? → **Anexo de Decisiones**.
- ¿Es una **observación sobre un sistema de terceros**? → **Anexo de la Federación**.

Tres señales de que algo **no** es LLD aunque lo parezca: una **tabla de opciones con veredicto**, una
narrativa **"resuelta: antes pensábamos X"**, o un **volcado JSON**.

**Pendiente:** el corte vertical sigue disponible para cuando §5 crezca con el resto de entidades
(`Match`, `Player`, `Goal`, `Card`, `Appearance`, `Absence`, `StandingRow`…). Se hará sobre un documento ya
limpio.

---

### D-65 · Design-first: el *spec* genera los tipos, pero no valida

**Contexto.** §9.1 llevaba abierta desde el ADR (Anexo D.3) con dos enfoques sobre la mesa. Entretanto, el
*spec* dejó de ser una promesa: son **5734 líneas escritas a mano** en paralelo al §5 del LLD, con
descripciones que citan `§x` y `D-nn`, 78 bloques de `examples` y 20 `tag` que declaran **quién escribe**
cada recurso ([D-25]).

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Design-first** · `swift-openapi-generator` + `vapor/swift-openapi-vapor` | El *spec* es la fuente de verdad. Un plugin de build genera los tipos y un `APIProtocol` con **un método por `operationId`**; el servidor lo conforma | **Elegida** |
| **B — Code-first** · `VaporToOpenAPI` | Rutas Vapor libres con anotaciones; el documento OpenAPI se **genera** de ellas, más Swagger UI | Descartada |

**Decisión: A.** El motivo de fondo es el mismo que en [D-61]: poner la integridad en el **sistema de tipos**
y no en la disciplina. Con `APIProtocol`, si el contrato cambia y la implementación no, **no compila**; con
code-first, el contrato es un reflejo de lo que el código haga, y una ruta olvidada no da error, da un
documento silenciosamente equivocado. El motivo circunstancial es que B **regeneraría el documento desde
anotaciones** y se llevaría por delante toda la prosa de arriba.

**Lo que el generador *no* hace.** Es lo que de verdad hay que saber antes de escribir la primera línea. La
[tabla de features soportadas][soar-features] es explícita: **todas las palabras clave de validación de JSON
Schema están sin soportar**, y `readOnly` también. Medido sobre el *spec* de hoy:

| Lo que el *spec* declara | Ocurrencias | ¿Lo aplica el código generado? | Dónde se aplica entonces |
|---|---:|---|---|
| `readOnly` | 143 | **No** | Ausencia del esquema de alta (abajo) |
| `pattern`, `minLength`, `maxLength`, `minimum`, `maximum`, `maxItems` | 84 | **No** | **Value Objects del Dominio** (§4.1) |
| `minProperties: 1` de los `PATCH` (§5.5) | 12 | **No** | Comprobación explícita en el adaptador primario |
| `default` de parámetro (`page`, `pageSize`, `sort`, `includeArchived`, `cascade`) | 9 | **No** | El *handler* aplica el valor por defecto |
| `security` / `securitySchemes` | 2 | **No** | Middleware de Vapor (§7.1) |
| `tags` | 20 | **No** | Documentación publicada (Redocly), no el generador |
| `additionalProperties: false` | 22 | **Sí** | `ensureNoAdditionalProperties` al decodificar |
| `required`, `enum`, `oneOf`/`allOf`/`anyOf`, `format: date-time`, `$ref` | — | **Sí** | Tipos generados |

**Corrección que esto obliga en §5.5.** El LLD afirmaba que un campo `readOnly` "no aparece en los *stubs* de
escritura: la regla deja de depender de que alguien recuerde aplicarla". **Con este generador es falso**: los
143 `readOnly` se ignoran y el campo *sí* aparece en el tipo de escritura. De los **dos** mecanismos con que
[D-21] expresaba la frontera de propiedad, sobrevive el **estructural** —no existe `CreateTeamRequest`, así
que no hay tipo generado que rellenar— y no el declarativo. `readOnly` sigue valiendo para el *linter* y para
la documentación publicada; no para el compilador.

**Por qué eso no revierte la decisión.** Por tres razones, y conviene el orden:

1. **La validación en el Dominio no es un premio de consolación: es [D-01].** Un `SeasonLabel` que se valida
   a sí mismo es donde el `pattern` tenía que estar de todas formas; un adaptador que validara por su cuenta
   duplicaría la regla y abriría la puerta a que el job de ingesta (§2.3-b), que no pasa por HTTP, se saltara
   la única copia. Lo que el generador no hace, lo hace un tipo que ya estaba en el diseño.
2. **La frontera que importa se sostiene sola.** La que evita el daño real ([D-21]: una fila creada a mano
   que la ingesta duplicaría) es la ausencia del esquema de alta, y esa es estructural. *(Posterior:
   [D-66] abre `CreateTeamRequest` — `Team` pasa a ser la excepción declarada. La garantía estructural sigue
   intacta para el resto de la salida de la ingesta.)*
3. **La alternativa tampoco valida.** Code-first no aporta validación de contrato: la pierde antes, porque
   ni siquiera hay un contrato previo del que derivarla.

**Qué se asume a cambio.**

- **Los *handlers* dejan de ser rutas libres.** Pasan a ser la implementación de un protocolo generado, con
  firma fija. Lo que **no** se pierde es el middleware: el transporte se registra sobre un `RoutesBuilder`,
  así que la cadena de auth y tenancy (§6.2, §7.1) se cuelga de un grupo ya decorado, como en Vapor normal.
- **Hay que remedir el *build*.** El plugin corre en tiempo de compilación y genera Swift para 20 entidades ([D-68]).
  El **1,54 GiB** de pico y los ~175 s de §8.2 son de un spike **sin generador y con una entidad**: son un
  suelo, y este es exactamente el tipo de cambio que lo levanta.
- **El *spec* se muda.** El plugin lo espera dentro del *target* que lo consume, junto a un
  `openapi-generator-config.yaml`. *(Posterior, al montar F0: **se movió**, no se enlazó — SwiftPM no
  referencia bien ficheros fuera del *target* y un enlace simbólico es frágil. La ruta canónica pasa a ser
  `backend/Sources/APIContract/openapi.yaml` en toda la documentación. Y apareció una consecuencia que esta
  decisión no había mirado: `APIProtocol` obliga a implementar **todas** las operaciones generadas → [D-69].)*
- **La documentación publicada se genera aparte.** Sin soporte de `tags`, el agrupado de Swagger UI/Redoc no
  sale del generador: sale del *spec* directamente, que es de donde tiene que salir.
- **Los errores se devuelven, no se lanzan.** *(Descubierto al implementar `updateClub`.)* El transporte
  generado **atrapa** cualquier error que salga de un *handler* y lo convierte en **500** antes de que ningún
  middleware de Vapor lo vea. Dentro de un *handler* hay que devolver el caso del `Output` que toque. La
  consecuencia es **buena**: un código de error que el *spec* no declara **no se puede devolver**, porque no
  existe como caso del enum generado — el contrato deja de ser una promesa y pasa a ser el juego completo de
  respuestas posibles. El middleware de RFC 7807 sigue haciendo falta, pero solo para lo de **fuera** del
  transporte (resolución de tenant, 404 de ruta).
- **Implementar una operación audita su contrato.** `updateClub` declaraba 400/401/403 pero **no 422**, pese a
  que `UpdateClubRequest.name` lleva `minLength: 1` y §5.5 asigna esa regla al Dominio. El hueco no se vio al
  escribir el *spec*; se vio al no haber caso del `Output` que devolver. Es el efecto que esta decisión
  buscaba, en la dirección contraria a la prevista: no solo el código se ata al contrato, también el contrato
  se completa al escribir el código.
- **En un `PATCH`, `null` es «no lo cambio»** *(nota de R7.17)*: el código generado no distingue un campo que no
  llega de uno que llega `null`. Donde hace falta vaciar un campo, la corrección **manda la ficha entera**
  (`PUT`) y lo que no llega queda vacío: el jugador desde R6.6, y el gol y la tarjeta desde R7.17 (la zona o un
  comentario elegidos por error no tenían manera de quitarse).

[soar-features]: https://swiftpackageindex.com/apple/swift-openapi-generator/documentation/swift-openapi-generator/supported-openapi-features

---

*Referencias `§x.y` → [API_y_BBDD LLD-001](./API_y_BBDD%20LLD-001.md) · Evidencia → [Anexo de la Federación](./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md)*

<!-- Definiciones de enlace -->
### D-69 · El *spec* se genera filtrado: la lista de operaciones **es** el alcance entregado

**Contexto.** [D-65] eligió *design-first* con `swift-openapi-generator`, y su garantía es que
**`APIProtocol` obliga al compilador a detectar la divergencia** entre contrato e implementación. Al montar
F0 apareció la contrapartida que esa decisión no había mirado: `APIProtocol` declara **un método por
operación generada**, y conformarlo obliga a implementarlas **todas**. El *spec* tiene ~100 operaciones y F0
implementa **una**.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Generar todo y rellenar con *stubs*** | 99 métodos que lanzan "no implementado" | **Descartada** |
| **B — `filter` en `openapi-generator-config.yaml`** | Se genera solo lo implementado; cada fase amplía la lista | **Elegida** |
| C — Trocear el *spec* en varios ficheros | Rompe D-25 (fuente de verdad única) y las referencias `§x` | Descartada |

**Decisión: B.** La razón de fondo es que **A apaga precisamente la garantía por la que se eligió
*design-first***: un *stub* compila exactamente igual de bien que un *handler*, así que con 99 de ellos el
compilador deja de distinguir "implementado" de "pendiente" — que era la única pregunta que sabía contestar.
Con el filtro, la lista de `operations` del config **es**, literalmente, el alcance entregado, y ampliarla
vuelve a poner al compilador a exigir que estén todas.

**Efecto medido en F0:** 543 líneas generadas frente a las ~20.000 del *spec* completo. El coste de
compilación del plugin deja de ser una función del tamaño del contrato y pasa a serlo del **alcance**.

**Qué se asume a cambio.**

- **El compilador ya no avisa de una operación del *spec* que nadie ha implementado**, porque no existe como
  tipo. Es una pérdida real, pero de una alarma que en la práctica sonaría 99 veces desde el primer día. Lo
  que la sustituye es explícito: para que una operación entre en el código hay que **escribirla en el
  filtro**, que es un acto deliberado y revisable en el diff.
- **El *spec* no se toca y sigue completo** — el filtro elige qué parte se traduce a Swift hoy, no qué parte
  existe. [D-25] intacta.
- Al cerrar el contrato de un módulo, el filtro debe quedar **igual a la lista de operaciones de ese
  módulo**; si sobra alguna, es que se generó código que nadie conforma.

---

### D-70 · Los tests se escriben con `swift-testing`, no con XCTest

**Contexto.** §8.1 fijó la pirámide citando **XCTest y XCTVapor**, que era lo disponible cuando se escribió.
Swift 6 trae `swift-testing` en la *toolchain* y Vapor publica `VaporTesting` como su equivalente de
`XCTVapor`.

**Decisión: `swift-testing` + `VaporTesting`.** Tres razones, en orden de peso para **este** proyecto:

1. **Tests parametrizados de primera clase.** El nivel 1 de §8.1 es un muro de invariantes de *Value
   Objects*: los nueve casos que debe rechazar `Slug` son **un** test con nueve argumentos, y cada uno
   reporta por separado al fallar. En XCTest serían nueve métodos o un bucle que oculta cuál falló.
2. **El nombre del test es una cadena libre**, no un identificador Swift. El Plan de desarrollo §5 exige que
   cada test cite su `§x` o su `D-nn` para que el desarrollador —que no lee Swift— pueda revisar por los
   tests. `@Test("las capacidades salen del catálogo, no de la fila (D-17)")` hace eso;
   `func testCapabilitiesComeFromCatalogueD17()` no.
3. **`.serialized` como anotación**, que es lo que necesitan los niveles 3 y 4: comparten un Postgres real y
   no pueden pisarse.

**Qué se asume a cambio.** Que §8.1 del LLD queda desactualizado en la columna "Herramienta" y hay que
corregirlo — hecho. Y que si algún día hiciera falta XCTest para algo concreto, los dos conviven en el mismo
paquete sin problema.

---

### D-92 · El orden del *fallback* calculado, y el criterio que se queda fuera a sabiendas

**Qué hay que decidir.** [D-15] dice que la clasificación que no se puede ingerir **se calcula desde
`Match`**, y [D-55] añade que ese cálculo va *"sin desempate por enfrentamiento directo y sin sanciones
administrativas"*. Lo que ninguna de las dos dice es **con qué criterio se ordena entonces**, y una tabla sin
orden no es una tabla: `position` es obligatoria en el *spec* y la lista se sirve en ese orden.

**Decisión.** Puntos ↓, **diferencia de goles** ↓, **goles a favor** ↓. Y un cuarto criterio que no es
deportivo sino técnico: **el `id` del equipo**, para que el orden sea **total**.

**Por qué hace falta el cuarto, que es lo que no se ve venir.** Dos equipos iguales en los tres primeros están
de verdad empatados, y cualquier orden es igual de malo *deportivamente*. Pero la tabla se guarda como
***snapshot*** y `previousPosition` se calcula **comparándola con la de la jornada anterior** ([D-33]): un
orden que cambie entre dos pasadas **inventa subidas y bajadas que no ocurrieron**. La primera implementación
ordenaba el diccionario de acumuladores directamente, y el recorrido de un `Dictionary` de Swift depende del
proceso — el mismo programa con los mismos datos podía dar dos tablas distintas. **Lo encontró la comprobación
de mutación y no un rojo**: quitar el desempate final *sobrevivía*, porque el orden que quedaba no era el de
nadie.

**Lo que cuesta dejar fuera el enfrentamiento directo, ahora medido** ([Anexo RFFM §F.18]). Sobre PRIMERA
DIVISION AUTONOMICA CADETE G1 de 2025-26, comparando la tabla calculada desde sus 240 partidos contra la
oficial:

| | Filas que cuadran | Orden |
|---|---|---|
| Jornada 29 | **16/16** | **idéntico** |
| Jornada 30 | 14/16 | **un intercambio, puestos 12 y 13** |

El intercambio es un empate a 29 puntos con idéntico 7-8-15 en el que la federación pone arriba al de **peor**
diferencia de goles (−23 sobre −13), porque entre ellos ganó él (j14 `1-1`, j29 `4-2`). **Y en la jornada 29
había otro empate a puntos que la diferencia de goles sí resolvió igual que el oficial.** Dos empates, uno
acertado y uno no.

**Por qué no se implementa ya, habiendo dato y siendo barato.** Porque [D-55] es una decisión escrita y lo que
esta medición aporta es su **precio**, no un motivo nuevo: el *fallback* solo se usa donde **no hay tabla
oficial** —las jornadas anteriores a la primera sincronización—, que es dato de segunda por definición y que
en la RFFM casi no ocurre, porque publica el histórico. Cambiar el alcance de F7 con el argumento *"ya que
estamos"* es justo lo que la regla 2 del plan de auditoría existe para no hacer.

> **Enmienda anotada, no aplicada.** Si algún día se quiere, la vía está identificada y **no es una regla
> nueva**: el reglamento resuelve el empate de N equipos con una **mini-liga entre ellos**, que es
> *recalcular la tabla usando solo los partidos que se jugaron entre sí* — es decir, **llamar otra vez a
> `StandingTable.upTo` sobre el subconjunto**. Recursión sobre lo que ya existe. Dos condiciones antes de
> hacerlo: que sea **su propia mini-fase** (cambia una regla de orden de la que cuelga `previousPosition`), y
> que se haga **entero** — solo el caso de dos equipos, sin la mini-liga de N, daría una tabla que acierta
> más a menudo y falla **peor**, porque nadie sabría cuándo se aplicó. Hay un test que lo deja ejecutable:
> `el enfrentamiento directo explica el orden oficial, y está en los datos`.

**Lo que esta decisión no toca.** Las **sanciones administrativas** siguen fuera y ahí no hay enmienda posible:
`puntos_sancion` es un dato que la federación publica **en su tabla**, así que un club con puntos descontados
solo tiene la cuenta buena si la tabla se ingiere. Calculándola no hay de dónde sacarlo. Es la mitad de
[D-55] que es limitación de verdad y no decisión.

---

### D-93 · La clave de *upsert* de `LeagueScorer` es el identificador del jugador en la federación

**Qué hay que decidir, y por qué no estaba decidido.** §3.5 enumera las unicidades del modelo y
`LeagueScorer` **no aparece en la lista**. Es la única entidad de la *salida de la ingesta* sin clave de
negocio declarada, y mientras el ranking no se ingería no se notaba. F8 lo ingiere, así que hay que decir por
qué columna se pisa una fila existente en vez de crear otra.

**La tentación, y por qué no vale.** Los seis campos que §3.2 le da —`competition_id`, `full_name`,
`team_label`, `goals`, `rank?`, `synced_at?`— sugieren la clave `(competition_id, full_name, team_label)`,
que es la única que se puede formar con lo que hay. **El propio *spec* la desmiente**, y por escrito: la
descripción de `LeagueScorerResponse.id` dice que ese identificador es útil como clave de lista *"porque
`fullName` **no es identificador**: dos jugadores pueden llamarse igual"*. Construir el *upsert* sobre él es
contradecir el contrato en la misma frase en que lo implementas.

Sus dos fallos son de signos opuestos y los dos son silenciosos:

- **dos homónimos del mismo equipo colapsan en una fila**, y el segundo pisa al primero cada semana;
- **un jugador que cambia de equipo a mitad de temporada** deja de casar con su fila y produce una segunda,
  así que aparece dos veces en el ranking hasta que la retirada de [D-94] se lleve la vieja.

**Decisión.** Se añade **`federation_player_id`** a `LeagueScorer` y la unicidad de §3.5 pasa a ser
**`LeagueScorer(competition_id, federation_player_id)`**.

**Por qué esto no es inventarse una columna.** Es un campo que **las dos federaciones ya publican**, medido en
los dos volcados y no deducido:

| | Campo | Medido |
|---|---|---|
| RFFM | `codigo_jugador` | **208/208** ([Anexo RFFM §F.13]) y **218/218** ([Anexo RFFM §F.19]) únicos y no vacíos |
| FCF | `codjugador` | **50/50** únicos y no vacíos ([Anexo FCF §C.10.7]) |

Con lo cual esto es [D-06] —*"doble identificador: UUID interno **y** id externo de federación"*— aplicado a
la séptima entidad, exactamente como `federation_team_id`, `federation_club_id` y `federation_match_id`. La
diferencia con [D-31] conviene tenerla clara: allí el identificador **podía no venir** y por eso la ingesta no
puede depender de él; aquí viene en las dos fuentes y en el 100% de las 426 filas observadas.

**No es anulable, y ésa es la asimetría con sus tres hermanas.** `federation_team_id` es anulable porque un
equipo vive sin él desde que lo crea el club hasta que se engancha ([D-66], [D-67]); `federation_match_id`,
porque el proveedor puede no publicarlo ([D-31]). Una fila de `LeagueScorer` **no tiene ese estado
intermedio**: la escribe la ingesta o no existe —no hay `POST`, [D-21]—, así que una sin identificador de
federación sería una fila que nadie puede volver a encontrar. Se rechaza en el Dominio y el esquema lo repite.

**Y no entra en el DTO.** `LeagueScorerResponse` no lo lleva, por el mismo motivo exacto que no lleva
`synced_at`: es **maquinaria del *upsert***, no dato del cliente. El *spec* no se toca.

**Lo que se asume a cambio.** Una columna más y una entrada más que mantener en §3.2 y §3.5. Y el caso raro
que la decisión deja pasar a propósito: si la federación **reasignara** un `codigo_jugador`, la fila vieja
recibiría los goles del nuevo. No es un riesgo que se pueda mitigar desde aquí —ni se ha observado— y su
alternativa, no tener clave, es peor.

> **Ojo con el argumento que esta decisión NO usa, aunque sea el que más se oye.** La medición de
> [Anexo RFFM §F.19] confirmó que el `codigo_equipo` del ranking **casa 16/16** con el del calendario, de modo
> que se podría unir cada goleador con su `Team`. Eso no se hace, y [D-09] sigue en pie: `team_label` es
> **texto del proveedor** y el equipo puede ser de otra categoría o venir escrito de otra forma ([D-32]).
> Esta decisión toma el identificador del **jugador**, que no liga con nada del modelo —no hay `Player` de los
> rivales, y no lo va a haber—, no el del equipo.

---

### D-94 · `LeagueScorer` es la única salida de la ingesta que **borra** filas, y `synced_at` es cómo

**Qué lo hace distinto.** La regla del resto de la salida de la ingesta es que **lo que la fuente deja de
publicar no se destruye** ([D-75]): `StandingRowRepository` no tiene `delete`, ni `MatchRepository`, ni
`RoundRepository`. Y se sostiene porque esas tablas son **histórico**: una fila de clasificación es el
*snapshot* de una jornada que ya pasó, y una jornada pasada no deja de haber ocurrido porque la fuente deje de
contarla.

**`LeagueScorer` no es histórico: es *estado vigente único*** (§3.2). No hay *snapshot* por jornada, no hay
columna PREV, y el *upsert* lo pisa entero en cada sincronización. Con la regla de no borrar, un goleador que
desaparece del ranking —se lesiona y lo adelantan fuera del *top* que publique la fuente, causa baja, o el
proveedor recorta la lista, que en la FCF son **exactamente 50 filas**— **se quedaría ahí para siempre**, con
sus goles congelados y mezclado con los vivos. No sería un dato viejo identificable: sería una fila
indistinguible de las buenas dentro de una tabla que dice ser la de ahora.

**Decisión.** La pasada de goleadores **retira** las filas de la competición que no venían en la respuesta, y
el mecanismo es `synced_at`: se marca con el instante de la pasada cada fila escrita, y se borran las de esa
competición cuyo `synced_at` sea anterior. Es lo que §3.2 ya decía de esa columna —*"marca del upsert (retirar
filas que el proveedor dejó de publicar)"*— convertido en operación.

**Por qué por marca y no por diferencia de conjuntos.** Comparar *"lo que había"* contra *"lo que vino"* en
memoria da el mismo resultado y necesita releer la tabla entera para calcular la resta. La marca la resuelve
el propio `WHERE`, y sobre todo **es correcta si la pasada se interrumpe**: como todo ocurre en la
transacción de [D-83], o se escriben las nuevas y se retiran las viejas, o no pasa ninguna de las dos cosas.
Con un borrado previo —*"borro todo y vuelvo a insertar"*— una caída a mitad dejaría la tabla vacía; aquí no
es representable.

**Por qué no se reinserta todo con `id` nuevo, que es la variante más simple.** Porque el `id` de la fila lo
publica el *spec* como clave de lista del cliente, y regenerarlo cada semana lo convierte en ruido: la
pantalla no podría distinguir *"esta fila cambió"* de *"esta fila es otra"*. Y `created_at` dejaría de
significar nada. El *upsert* por [D-93] conserva las dos cosas.

**Lo que esto NO autoriza.** No es una grieta en [D-75] ni un precedente para las demás. La condición que lo
justifica es *"la tabla es estado vigente y no histórico"*, y en toda la salida de la ingesta **solo la cumple
ésta**. Al añadir la séptima entidad: si tiene jornada, es histórico y no se borra.

**Y no borra nunca fuera de su competición.** El `WHERE` lleva `competition_id` además de la marca. Sin él,
una pasada de una competición retiraría los goleadores de todas las demás — que es la clase de fallo que no
da error, se lleva los datos y solo se nota al mirar la pantalla equivocada.

---

### D-96 · La pasada aceptada deja fila desde el instante del `202`, con un desenlace `accepted`

**El problema, y está medido.** `IngestionOutcome` tiene dos valores —`succeeded` y `failed`—, así que entre
el `202` y el final del trabajo **no existe fila ninguna**. Si el trabajo muere ahí en medio no queda un
hueco: queda el estado anterior, intacto y con cara de sano. Medido en el bloque `A-4` del plan de auditoría
(`H-27`): con la base parada a los 5 s de un `202` que aceptó dos competiciones, la segunda se pierde sin
dejar nada, y `GET /v1/ingestion-runs` sigue devolviendo como más reciente una pasada `succeeded` de las
**12:22:00**, *anterior* al `202` de las **12:24** — con lo que `ingestionHealth` ([D-89]) evalúa **`ok`**.

El arreglo de A-4 (`77b2056`) tapó la ceguera del **operador**: el fallo se registra en el log. No tapó la del
**backoffice**, y no puede — no hay *push*, así que la pantalla solo sabe lo que pueda **leer**.

**Decisión.** El camino que acepta trabajo **escribe la fila antes de responder**, con un tercer desenlace
`accepted` que la pasada cierra a `succeeded` o a `failed`. Vale para las dos puertas del `202`: la de
[D-88] y la del enganche de [D-67].

**Por qué no la alternativa —que el cliente compare marcas de tiempo.** Es el N+1 por recarga que [D-89]
descartó **a propósito**, y además **no cubre el caso medido**: comparar exige que exista algo más nuevo que
la petición, y el fallo es justamente que no existe nada. El cliente compararía contra las 12:22 y concluiría
`ok`, igual que hoy.

**Por qué `accepted` y no `running`.** `running` afirma algo que puede ser falso: si el proceso muere al
arrancar, nunca llegó a correr. `accepted` es lo único que el `202` sabe con certeza en el instante en que
responde — alguien lo pidió y se admitió. La misma disciplina de [D-84]: no escribir como hecho lo que es eco
de la propia petición.

**Y `finishedAt` pasa a anulable, con el orden mudado a `startedAt`.** Es el coste real de la decisión, y no
el enumerado. Hoy `finished_at` es `NOT NULL`, la invariante del Dominio exige `finishedAt >= startedAt`, y
—lo que lo hace caro— **la única consulta de la tabla ordena por ella**: `idx_ingestion_runs_competition
(competition_id, finished_at)` y el `.sort(\.$finishedAt, .descending)` del repositorio. Una fila aceptada no
tiene fecha de fin. Las tres salidas, y por qué ésta:

| Salida | Por qué no / por qué sí |
|---|---|
| `finishedAt = startedAt` provisional | **No.** Es una fila que *miente*: dice duración cero, que es exactamente el defecto que F6 encontró mirando la tabla de verdad y que `timed(from:to:)` existe para corregir. Repetirlo a propósito es peor que el problema |
| Anulable, conservando el orden por `finished_at` | **No.** Deja el `NULL` decidiendo dónde cae en el `ORDER BY`, que es una pregunta sin respuesta natural |
| **Anulable, ordenando por `started_at`** | **Sí.** La pregunta que la tabla contesta es *"¿qué pasó con mi disparo?"*, y un disparo se ordena por cuándo **empezó**. El índice nuevo va en la migración que de todas formas hay que escribir, así que el coste marginal es **cero** |

**Lo que hay que tocar, inventariado antes de decidir:**

- **Migración nueva que rehaga el `CHECK`** ([D-90]). `chk_ingestion_runs_outcome` se deriva de
  `IngestionOutcome.sqlValueList` ([D-02]) **una sola vez, cuando la migración corre**, así que el caso nuevo
  **no llega** a un *schema* que ya existe. Es literalmente lo que pagó F8 con `kind`. Va con el índice por
  `started_at` y con la columna anulable, en una sola migración.
- **El otro `CHECK` aguanta sin tocarlo**, comprobado: `(outcome = 'failed') = (error IS NOT NULL)` sigue
  siendo cierto para `accepted` sin error — `false = false`.
- **Pero el `switch` del Dominio, no.** La pareja `outcome`/`error` del `init` acaba en `default: break`, así
  que una fila `accepted` **con** error entraría por ahí y se aceptaría en silencio. Hay que nombrar los tres
  casos. Y la ironía conviene guardarla: catorce líneas más arriba, el `switch` de `kind`/`roundID` documenta
  exactamente este riesgo —*"con un `default`, el caso que añada la fase siguiente entraría por él"*— y el de
  al lado no lo aplicó. **La fase siguiente llegó.**
- **La docstring de `IngestionOutcome` hay que enmendarla, porque parece prohibir esto y no lo hace.** Dice
  *"dos valores y no cuatro"*, pero el argumento que desarrolla es contra **`.partial`** y se apoya en la
  atomicidad de [D-83]: *"o se escribió entera o no se escribió nada"*. `accepted` no es una pasada parcial;
  es una pasada **que aún no ha pasado**. No la contradice, pero hoy se lee como si la cerrara.
- **Lo que no cuesta nada, comprobado:** `IngestionRun.succeeded` es `outcome == .succeeded`, así que una fila
  `accepted` **no mueve `Competition.lastSyncedAt`** sin tocar una línea.
- **El contrato**: el `enum [succeeded, failed]` del *spec* gana su tercer valor, y [D-89] tiene que decidir
  **a partir de cuándo una aceptada es sospechosa**, que es un umbral y se elige a mano.

**Lo que esta decisión NO arregla, y hay que aceptarlo con los ojos abiertos.** La fila `accepted` **no se
cierra sola**: en el caso exacto de `H-27` —la base caída detrás del `202`— se queda así para siempre. Es una
mejora y no un defecto: hoy no queda nada y la pantalla dice `ok`; con esto queda una fila vieja en `accepted`
que la pantalla puede leer como *"lleva veinte minutos aceptada"*. Pero convierte *"está en curso"* en una
afirmación con **fecha de caducidad**, y quien la lea tiene que saberlo.

**Enmienda a [D-88].** Aquella decisión dice *"el `POST` no crea la fila"*. Deja de ser cierto en la letra y
sigue siéndolo en el espíritu: **el cuerpo de la petición sigue sin llevar ni un solo campo de la pasada**
—lleva qué sincronizar—, y quien escribe **el dato** sigue siendo el job. Lo que el `POST` crea no es el
resultado: es la constancia de que se lo pidieron.

---

### D-97 · El adaptador es dueño del universo de datos de su federación, y leer su URL es parte de ese universo

**Lo que lo obligó a decidirse.** Convertir la URL del calendario en la coordenada de cuatro números vive hoy
en `RFFMEndpoints.coordinate(fromCalendarURL:)`, dentro del *target* `Federation`. Su único llamante ha sido
`seed-competition`, que es un `AsyncCommand` y por tanto vive en `App`, **la raíz de composición, desde donde
se ve todo**. F10 mueve esa misma operación a un **caso de uso** (`PreviewFederationLink`), y ahí deja de
alcanzar: `Application` no puede importar `Federation` — lo impide el grafo de `Package.swift`, que **es** la
Regla de dependencia de §2.2 y no una convención de carpetas.

No falta código y no está mal puesto: **cambió el llamante de capa**.

**Decisión.** `FederationClient` —el puerto que ya significa *"esto es lo que sé hacer con una federación"*—
gana `coordinate(fromCalendarURL:)`. El caso de uso llega a él por el camino que el recorrido de la ingesta ya
recorre: **club → `Club.federation` → `FederationClientProvider` → adaptador**.

**El principio, que es más ancho que el método y es la razón de verdad.** El adaptador es dueño del universo
de datos de su federación **de punta a punta**: cómo escribe sus URLs, cómo escribe su JSON, dónde pega la
letra del equipo, cómo codifica la modalidad. Nada de eso es conocimiento del *core* — está **fuera** del
universo de datos del proyecto, que es lo que el Dominio modela. La consecuencia es la que hay que proteger:
**cada federación nueva se escribe sin tocar la anterior.** El día que se reabra F9, el adaptador de la FCF no
debería obligar a mover una línea del de la RFFM.

**Por qué no un puerto nuevo** (`FederationURLParser`). Es más limpio en el papel y es ceremonia para un
método: un `protocol`, su implementación, su cableado en la raíz de composición y su doble en cada test, para
expresar una capacidad que el puerto de al lado ya reúne por definición.

**Por qué no colgarlo del `FederationClientProvider`, que fue la primera propuesta y se cayó al medirla.** El
argumento era que hay un huevo y una gallina —*"para saber quién sabe leer la URL hay que saber de qué
federación es"*— y **es falso**: la federación se sabe **antes** de mirar la URL, porque es un dato del club
([D-17], §3.6) y hay una por tenant. El camino es recto y no circular. Queda como recordatorio de [D-84]
aplicada al propio diseño: *una premisa sobre la forma de tu propio código también se comprueba.*

**Lo que esto NO autoriza.** No es permiso para que el puerto crezca con cualquier cosa. El criterio que
admite un método nuevo es el de esta entrada —*¿es conocimiento del universo de datos de esa federación?*— y
no *"lo necesita un caso de uso"*. Comprobar el *host* contra `Club.federation` cae dentro; decidir qué hacer
cuando no cuadra, no: eso es del caso de uso.

---

### D-98 · El actor lleva lo que dice el token; la plantilla y sus asignaciones se cargan dentro del caso de uso

**Lo que lo obligó a decidirse** (`A-14`·H-65, 2026-10-02). `ActorResolver.currentActor()` es **síncrono y sin
argumentos**, y su documentación prometía que, al llegar §7, *"es el adaptador de este puerto quien carga
además el `StaffMember` y sus asignaciones vigentes"*. Cargar eso es leer tablas del *schema* del club, y una
función síncrona no puede esperar a la base. Lo prometido no cabía en la firma. Había que cambiar la firma o
cambiar la promesa, y hacerlo antes de que la rebanada 1 copie la llamada en cada *handler*.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — `currentActor()` pasa a `async`** y el adaptador carga plantilla y asignaciones | Hoy, 6 llamadas en 3 ficheros de *handler*, mecánicas y enumeradas por el compilador. Pero el adaptador tendría que abrir **su propio** acceso al *schema* del club **antes** del ámbito del caso de uso: otra conexión y otra transacción por petición, solo para eso | Descartada |
| **B — el actor lleva solo lo que dice el token** (club; y, con la auth, el usuario) **y la carga va dentro del ámbito del caso de uso** | El puerto no cambia y ningún *handler* se toca. La consulta usa la transacción que el caso de uso ya abre con `withRepositories(actor:)`, contra el *schema* que el `search_path` ya fijó (§6.2) | **Elegida** |

**Decisión: B.** El motivo de fondo es §7.4: **la autorización se decide en el caso de uso** ([D-63]), y es
ahí donde ya están abiertos la transacción y el *schema* del club. Cargar las asignaciones en el adaptador
sería hacer la mitad del trabajo de la política fuera de la política, y con un acceso a la base que nadie más
necesita. Y el actor queda **inmutable y barato**: lo que sale del token se lee sin E/S, igual que hoy el club
sale del `Host`.

**Lo que se asume a cambio.** Cada caso de uso protegido carga las asignaciones vigentes del usuario **antes**
de consultar la política. Para que no se escriba treinta veces, irá en una sola función de Aplicación,
llamada desde el mismo sitio donde hoy están los `TODO(§7)`. Esa función y la política son §7, no esta
entrada.

**Lo que no cambia.** El *claim* sigue llegando al adaptador **por el ambiente**, no por parámetro.
`swift-openapi-vapor` pide que el middleware que fija un `@TaskLocal` vaya el último, y ese sitio es de
`TenantResolutionMiddleware`. Así que el middleware de auth deja el *claim* en la petición y lo levanta el de
tenancy, que es también donde va la comparación *claim* contra subdominio (§6.1, `A-6`·H-42). Esto vale con
A y con B: no las distingue.

---

### D-99 · Los errores que no son de la ruta van en un `default` común, y se distinguen por `code`

**Lo que lo obligó a decidirse** (`A-14`·H-67, 2026-10-02). `ProblemMiddleware` decide el código HTTP por el
**tipo** del error, no por la ruta, y nada compara lo que emite con lo que la ruta declara. Así que hay códigos
que pueden salir por **cualquier** operación aunque ninguna los declare: 400 `TENANT_NOT_RESOLVED`, 404
`UNKNOWN_TENANT`, 403 `TENANT_MISMATCH`, 500 `TENANT_NOT_PROVISIONED`/`INTERNAL` y 503 `DATABASE_UNAVAILABLE`.
Medido: `getClub` declara 200 y 401 y emite los tres primeros, y **0 de 83** operaciones declaraban 500 o 503.
Un cliente generado del *spec* recibe esos casos como *"no documentado"*, sin el `Problem` tipado. La regla
del proyecto —*"un código que el contrato no declara no lo sabe leer un cliente generado"*— la cumplían los
*handlers*, no el middleware.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Declarar los transversales en cada operación** | Unas 300 líneas repetidas, y la operación nueva tiene que acordarse de cinco | Descartada |
| **B — `default: DefaultProblem` en cada operación** | Una línea por operación; cubre también el código transversal que llegue mañana | **Elegida** |
| **C — Dejarlo y escribirlo** | No cuesta nada; cada cliente lo resuelve a su manera | Descartada |

**Decisión: B.** Encaja con lo que §5.4 ya decía: **todo** error es un `Problem`, y **el `code` es para
ramificar**. Para un error que no es de la ruta, el tipo de la respuesta no tiene nada que distinguir, y el
`code` lo distingue todo. Un código que **sí** es de la ruta —el 409 del enganche, el 422 de una invariante—
se sigue declarando en ella, para que el cliente lo tenga con nombre.

**Lo que se hace cumplir y cómo.** El generador solo traduce las operaciones del `filter` ([D-69]), así que el
*build* no vigila las otras 77. Lo vigila `SpecConventionTests`, que lee el YAML y exige el `default` en
**cada** bloque de respuestas.

### D-100 · El acceso a los datos de tenant tiene una sola conexión, a propósito

**Lo que lo obligó a decidirse** (`A-12`·H-77, 2026-10-03). La auditoría buscaba carreras en el enganche y no
conseguía provocarlas: con dos ámbitos de tenant forzados a estar abiertos a la vez, **el segundo no llegaba a
abrirse nunca**. La causa eran dos valores por defecto sumados, que nadie había decidido: la raíz de
composición construía el acceso de tenant sobre **un** `app.db(.control)` —que Fluent ata a **un** *event
loop*— y `fluent-postgres-driver` abre **una** conexión por *loop*. Todas las transacciones de tenant del
proceso, de todos los clubes y también la ingesta encolada por un `202`, iban en fila por una conexión.

**Esa fila sostiene hoy tres garantías que no estaban escritas.** El enganche hace *"¿existe? si no, créalo"*
con la temporada, la competición y la inscripción. Con dos conexiones, dos enganches del mismo grupo a la vez
chocarían en el `INSERT` y uno recibiría un `23505` dentro de un **500**. Con una, el segundo espera, ve lo
que el primero confirmó y lo reutiliza. Y dos mutaciones de la ronda de arreglos de `A-12` (leer antes del
`lock` en H-76, quitar el `FOR UPDATE` en H-73) **no las puede cazar ningún test** mientras sea así.

**Y lo que cuesta, medido** (2026-10-03, servidor local, `club_atleti`). Tres `/preview` a la vez tardan lo
mismo que uno (0,4–1,1 s, que es la RFFM): la llamada a la federación va **fuera** de todo ámbito ([D-83]) y
no retiene la conexión. Con una ingesta escribiendo en segundo plano, un `GET /v1/club` tarda 12 ms de mediana
y **529 ms en el peor caso**: lo que dura la escritura de un calendario de 240 partidos. El `ingest` del cron
es **otro proceso**, con su propia conexión, y no hace esperar al servidor.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — Escribirlo como regla** | Una conexión **a propósito**, declarada en el código y vigilada por un test | **Elegida** |
| B — Hacer seguras las tres carreras y subir el *pool* | Bloqueo o `ON CONFLICT` en cada una, sus tests, y después la cifra | Aplazada: cuando el rendimiento lo pida |
| C — Dejarlo apuntado | Depende de que quien despliegue lea el libro de la auditoría | Descartada |

**Decisión: A.** Con un club y pocos usuarios, una conexión no se nota y protege contra los choques. Lo que se
compra es que **deje de ser casual**:

- `maxConnectionsPerEventLoop: 1` **escrito** en `configure`, con el porqué al lado.
- El acceso de tenant se construye **una sola vez** (`app.tenantUnitOfWork`) y lo comparten el servidor y los
  tres comandos. Volver a pedir `db(.control)` en cada sitio rompería la garantía sin avisar: cada objeto
  cae en otro *loop* y trae su propia conexión. Medido con la mutación.
- `TenantUnitOfWorkTests` (nivel 3) se pone en **rojo** si un segundo ámbito se abre mientras el primero vive:
  caza subir la cifra y caza el acceso por llamada.

**Cuándo se reabre.** Cuando haya muchos clubes pulsando "actualizar" a la vez, que es lo que encadena
escrituras dentro del servidor: con diez, una petición podría esperar varios segundos. Se reabre **con un
número**, como [D-67] pidió para su `202`, y por la opción B: primero las tres carreras seguras, después la
cifra, y este test cambiado con ello.

### D-101 · El código de la federación es de la inscripción del equipo en la competición, no del equipo

**Lo que lo obligó a decidirse** (2026-10-18, al escribir la ficha de la rebanada 1 del backoffice). Tres
decisiones daban por hecho que el `codigo_equipo` **no cambia de una temporada a otra**, y por eso lo ponían
en `Team`: [D-27] le negó la columna al pivote, [D-28] se la negó a la temporada y [D-68] dejó `Team`
«intacto» por la misma razón. Medido con la federación en directo, **la premisa es cierta para la federación
y falsa para el club**:

- **El número no cambia.** RFFM: tres equipos de Celtic en 25/26 y 26/27, con el mismo código aunque
  subieron o bajaron ([Anexo RFFM §F.3.1]). FCF: 247 códigos juveniles que salen en las dos temporadas, y
  los 247 son del mismo club ([Anexo FCF §C.13]).
- **Pero el número no es «el Juvenil A».** Es **la plaza del club en una división**: la que se gana o se
  pierde jugando. Los chicos cambian dentro del mismo código, y la letra la reparte el club cada año. Ejemplo
  de Granollers: en 25/26, el A (`33710`) baja y el B (`33712`) se mantiene en Preferent. En 26/27, el
  `33712` pasa a ser **el A** y el `33710` es **el B** de Primera.

Con el código dentro de `Team`, el «Juvenil A» de ese club queda atado al `33710` para siempre. Cuando la
temporada siguiente se engancha a la URL donde su A es el `33712`, el servidor contesta **409
`ALREADY_LINKED_TO_FEDERATION`**. El club no podría pasar de temporada.

**Qué es el equipo para nosotros.** El equipo es **del club**, y el club lo entiende como lo enseña la
pantalla. El código de la federación es un **dato de fuera**, útil pero no necesario. La web no depende de
él: nombre y letra son los del club, y la federación aporta partidos, clasificación y estado de ingesta.

**La ventaja que lo hace sencillo.** **Dentro de una competición, el código no cambia en toda la temporada.**
Se apunta una vez, en el enganche (que es lo que lanza la primera ingesta), y ya vale para toda la pasada.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **A — El código va en la inscripción** (`team_registrations`) | Una por (equipo, temporada, competición), la fila que el enganche ya crea ([D-68]) | **Elegida** |
| B — El equipo **es** la plaza de la federación | Sin cambio de modelo, pero la letra se haría editable y el historial del «Juvenil A» mezclaría plazas distintas | Descartada: el equipo pasaría a ser de la federación, contra [D-66] |
| C — Una tabla aparte (equipo, temporada, código) | Una fila por temporada, con su `UNIQUE` | Descartada: asume que liga y copa llevan el mismo código, que no está medido; y duplica la pareja que la inscripción ya tiene |

**Decisión: A.**

1. **`team_registrations.federation_team_id`**, texto y anulable. Es el código que el equipo lleva **en esa
   competición**. La fila de junio, sin competición, no lo puede tener: `CHECK (competition_id IS NOT NULL OR
   federation_team_id IS NULL)`.
2. **`UNIQUE (competition_id, federation_team_id)`**: dentro de una competición, un código es de un solo
   equipo propio. Entre competiciones o temporadas no se compara nada.
3. **Un equipo propio no lleva código en `Team`**: `CHECK (opponent_club_id IS NOT NULL OR federation_team_id
   IS NULL)`, y la misma regla en el `init` del Dominio. **Los rivales sí lo siguen llevando en `Team`**: no
   se inscriben ([D-68]), y para nosotros un rival es exactamente la plaza que publica la federación. Su
   `UNIQUE` se queda.

   > **Enmendado por [D-104].** El rival lo sigue llevando en `Team`, pero cada fila de rival es **de una
   > temporada** (`teams.season_id`), y el `UNIQUE` pasa a ser por temporada: la plaza cambia de letra, y a
   > veces de código, de un año a otro.
4. **El enganche** escribe el código en la inscripción de esa competición, no en el equipo. La regla de
   [D-67] se mantiene, pero **por competición**: otro código en la **misma** competición sigue siendo **409
   `ALREADY_LINKED_TO_FEDERATION`**; en otra competición o en otra temporada, no. `FEDERATION_TEAM_ID_TAKEN`
   salta si el código lo tiene un rival, como hasta ahora, o si lo tiene otro equipo propio **en esa
   competición**.
5. **La ingesta** reconoce al equipo propio por el código de su inscripción **en la competición que está
   pasando**, y nunca le escribe código al equipo. Lo mismo para la clasificación.
6. **La migración** pasa el código de cada equipo propio a sus inscripciones con competición, y lo borra del
   equipo. Si un equipo propio tiene código y ninguna inscripción con competición, la migración **se para**
   en vez de perderlo ([D-90]: va en una migración nueva).

**Por qué por competición y no por temporada.** Es lo que la pasada necesita (recorre **una** competición) y
lo que el esquema ya tiene como fila. Además, no hace falta suponer que liga y copa usan el mismo código.
La FCF no lo ha confirmado, y en la RFFM no está medido.

**Lo que se asume a cambio.**

- **Un equipo rival al que la federación cambia la letra se queda con la vieja**, porque la letra es
  identidad ([D-77]) y la ingesta no la toca. No rompe el emparejamiento, que va por código. **Queda
  abierto**, y no es de esta decisión.
  > **Resuelto por [D-104].** Cada temporada el rival tiene su propia fila, con la letra de ese año.
- **Reclamar un rival como propio** (`PUT /teams/{teamId}/ownership`, sin fase) tendrá que mover su código
  a la inscripción. Lo hará quien programe esa operación; el `CHECK` le obliga a no olvidarlo.
- **`Team.federationTeamId` del contrato** vale siempre `null` en un equipo propio. El código del equipo
  propio, cuando se lea, viene con la inscripción ([D-68]).

**Hecho el mismo día** (2026-10-18), antes de la rebanada 1: migración `MoveOwnTeamCodeToRegistration`,
enganche, pasada del calendario y de la clasificación. 612 → **632 tests**; **23/23 mutaciones**
(`Tools/Mutate/Catalogs/D-101.json`). La mutación tumbó una comprobación del enganche que repetía la del paso
de la inscripción, y se quitó.

**Enmienda** a [D-27] (punto 1), [D-28] (fila `Team`), [D-67] (paso 3 de la cascada) y [D-68] («Por qué
tampoco es [D-28]»). Las tres primeras dijeron «estable entre temporadas»; lo que es estable es la plaza de
la federación, no el equipo del club.

---

### D-102 · El equipo en una temporada tiene su propia lectura, y sus competiciones salen solo de la inscripción

**Lo que lo obligó a decidirse** (2026-10-18, al revisar la ficha de la rebanada 1 del backoffice con el
desarrollador). El **equipo** dura para siempre —el «Cadete B» es el mismo año tras año ([D-28])—, y **el equipo
en una temporada** es otra cosa: dura esa temporada y apunta a las competiciones en las que juega, con el código
de la federación de cada una ([D-101]). La segunda ya es un recurso para escribir
(`PUT`/`DELETE /v1/teams/{teamId}/registrations/{seasonId}`, [D-68]), y **no se puede leer**: `?seasonId=` dice
qué equipos hay, no con qué competición. Es la cuestión §9.12 del LLD, que dejó tres salidas sin decidir.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) `TeamResponse` gana sus competiciones cuando se pide con `?seasonId=` | Una petición, filas = equipos | Descartada: el mismo recurso cambiaría de forma según cómo se le pregunte, y lo de la temporada se mezclaría con lo permanente |
| (b) `CompetitionResponse` gana sus equipos propios | El mismo dato visto del otro lado | Descartada: la portada piensa por equipo, no por competición, y un equipo sin competición (junio) no saldría |
| **(c) La pareja tiene su propia lectura** | Dos operaciones `GET` sobre el recurso que ya existe | **Elegida** |

**Decisión: (c).**

1. **Dos operaciones nuevas**: `GET /v1/seasons/{seasonId}/registrations` (`listSeasonRegistrations`, los
   equipos del club en esa temporada) y `GET /v1/teams/{teamId}/registrations/{seasonId}`
   (`getTeamRegistration`, una pareja). El catálogo pasa de 83 a **85** operaciones.
2. **La forma**: `{ team, seasonId, competitions: [ { competitionId, federationTeamId } ] }`. `team` es la
   respuesta de un equipo, que **no cambia nunca de forma**. `competitions` es una lista: hoy cada equipo juega
   una por temporada, pero la lista deja sitio a la copa ([D-12]) y va vacía en la fila de junio.
   `federationTeamId` es el código de la inscripción en esa competición, que es como [D-101] dijo que se leería.
3. **Sigue sin identificador propio**: la pareja se nombra por (equipo, temporada), como en [D-68].
4. **Solo equipos propios**. Los rivales no se inscriben, y su temporada se sigue leyendo con
   `GET /v1/teams?seasonId=`, que no cambia.
5. **Las competiciones salen solo de la inscripción.** [D-68] pedía la **unión** con las que derivan de `Match`,
   para la competición que la ingesta trajera sin que nadie la inscribiera. **Con [D-101] ese caso no existe**:
   la pasada reconoce al equipo propio solo por el código de su inscripción en la competición que recorre
   (`CalendarPass`, `ownCodes`), así que sin inscripción el equipo sale como rival —la ingesta no crea equipos
   propios, [D-66]— y los partidos quedan a nombre de ese rival. La unión no encontraría nunca nada.

**Por qué la portada no es una «adivinanza».** Son tres peticiones —temporadas, parejas y competiciones de la
temporada— y el nombre y el estado de cada competición se cruzan **por identificador**. Lo que §9.12 rechazaba era
cruzar por categoría y género, que falla con el A y el B en el mismo grupo ([D-77]).

**Lo que se asume a cambio.**

- **Una competición jugada sin enganchar deja un «rival» con el código del equipo propio.** Engancharla después
  da `FEDERATION_TEAM_ID_TAKEN`: es el enganche tarde de `C-E.10`, y lo resuelve quien programe
  `PUT /v1/teams/{teamId}/ownership` ([D-101], «Lo que se asume»).
- **Una lectura más que mantener por cada dato de la pareja.** Es el precio de que el equipo no cambie de forma, y
  es pequeño: la pareja es una fila de una tabla pequeña.

**Enmienda** a [D-68] («No hay `GET` propio» y «Lo que se asume» de su enmienda) y a [D-89] («la portada es UNA
petición»). Y resuelve §9.12 del LLD con la salida (c).


---

### D-103 · La temporada en curso es la que contiene el día de hoy, no la de fin más próximo

**Lo que lo obligó a decidirse** (2026-10-18, al programar `listSeasons` en el paso R1.6 del backoffice). Dos
documentos decían cosas distintas. El LLD (§3.2) y el catálogo definían `isCurrent` como *«la temporada con el
`endDate` más próximo que aún es ≥ hoy»*. La portada del backoffice ([Plan R1, decisión 5](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md))
contaba con que, sin temporada en curso, enseñaría la más reciente con el rótulo «todavía no ha empezado» si se
creó por adelantado. Con la regla vieja ese rótulo no podía salir nunca.

Las dos reglas coinciden casi siempre: en junio con la siguiente ya creada, la en curso es la que acaba; en
julio, antes de crear la del año, no hay ninguna. **Solo se separan en un caso**: sin la temporada del año y con
la siguiente creada por adelantado. El 18/10/2026, con la 2027/28 creada y sin la 2026/27, la regla vieja daba
en curso la 2027/28, que no empieza hasta julio de 2027.

| Opción | Veredicto |
|--------|-----------|
| (a) La de `endDate` más próximo que aún es ≥ hoy | Descartada: da en curso una temporada que no ha empezado |
| **(b) La que contiene el día de hoy**, del 1 de julio al 30 de junio | **Elegida** por el desarrollador |

**Decisión: (b).**

1. **En curso es la que contiene el día de hoy.** Las temporadas van del 1 de julio al 30 de junio sin huecos
   (`SeasonLabel`), así que hay **como mucho una**. Puede no haber ninguna, y es un resultado, no un fallo.
2. **El día se cuenta en hora de Madrid, y por días, no por instantes.** La regla vieja comparaba la hora de
   ahora con el 30 de junio a las 00:00, y desde el mediodía del 30 ya daba la siguiente temporada. Era un
   fallo pequeño que nadie había visto: su test solo miraba las 00:00 en punto.
3. **Las archivadas no cuentan**, como antes (§3.5).
4. **La regla vive en un solo sitio**, `current(on:)` del Dominio, y la usan **la respuesta** (`isCurrent`) y
   **la ingesta**, que recorre la temporada en curso cuando no se le pide otra. La ingesta cambia en el caso
   de arriba: una temporada creada por adelantado no se recorre sola hasta su 1 de julio. Antes de esa fecha la
   federación no tiene nada que darle, así que no se pierde nada.
5. **`Round.isCurrent` no cambia**: sigue siendo la jornada de fin más próximo que aún es ≥ hoy. Entre dos
   jornadas hay días que no son de ninguna, y la que cuenta es la próxima. El catálogo y el LLD decían que era
   «el mismo criterio» que el de la temporada; ya no lo es, y lo dicen.

**Enmienda** al LLD §3.2 (fila `Season`) y a las descripciones de `SeasonResponse.isCurrent` y
`RoundResponse.isCurrent` del catálogo.

**Enmendada por [D-150]** (2026-12-01, mini-fase «Mejora del acta»), en el punto 5: la jornada en curso solo se busca
detrás de la última jornada ya acabada.

---

### D-104 · El equipo rival es de una temporada; el propio no

**Lo que lo obligó a decidirse** (2026-10-20 y 21, al revisar la tabla `teams` antes de la rebanada 2 del
backoffice). [D-101] sacó el código de la federación del equipo propio y lo llevó a la inscripción, que tiene
temporada y competición. Pero dejó **el del rival en `teams`**, que no tiene temporada, con este argumento:
*«para nosotros un rival es exactamente la plaza que publica la federación»*. El problema es que la plaza
cambia de letra, y a veces de código, de una temporada a otra. Con el ejemplo de Granollers de [D-101]:

- **Caso 1 · Código nuevo, misma letra.** La ingesta no reconoce el código y busca por club, categoría y
  letra. Casaba con la fila vieja aunque esa fila tuviera **otro** código y, como [D-76] no pisa un código
  guardado, el nuevo no entraba nunca: el rival se quedaba emparejado por nombre para siempre. **Era un fallo
  de la cadena, no del modelo**, y se arregló aparte (commit `cd8c256`): el paso 2 de equipos ya no acepta un
  candidato con otro código, igual que el de clubes. Se comprobó con un test que salía en rojo.
- **Caso 2 · La federación intercambia los códigos del A y el B.** En 26/27 el `33712` pasa a ser el A y el
  `33710` el B. La ingesta reconoce por código, así que los partidos del `33712` van a la fila del `33712`:
  **es la misma plaza y son sus partidos**. Lo que queda mal es la letra: la fila sigue diciendo «B» cuando
  la federación ya la llama «A». Es el hueco que [D-101] dejó abierto en «Lo que se asume a cambio».
- **Caso 3 · Código y nombre nuevos.** La ingesta no encuentra la fila y crea otra con el mismo club,
  categoría y letra, que choca con la clave única `uq_teams_identity`. **Deducido, no medido.**

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| A — El rival es su código, y la letra va por competición | Una tabla nueva «rival en la competición», simétrica con la inscripción | Descartada: un rival **sin código** (la ingesta los admite) solo se reconoce por club y letra, justo lo que pasaría a variar; y `GET /v1/teams/{id}` de un rival no sabría qué letra devolver sin temporada. Además, en `teams` no hay nombre que mover: se forma con el club, la categoría y la letra |
| **B — Un rival por temporada** | `teams.season_id` en los rivales; cada temporada, filas nuevas | **Elegida** |
| C — La ingesta reescribe letra y código del rival | El cambio más pequeño | Descartada: el historial de temporadas pasadas mostraría la letra de hoy, y en el intercambio del caso 2 la clave única rechaza la primera fila a mitad de la pasada, porque la otra aún tiene ese código |

El desarrollador lo precisó así: **si el propio no lleva código en `teams`, tampoco lleva temporada.** Su
temporada y su código ya van, siempre, en la inscripción ([D-68], [D-101]).

**Decisión: B.**

1. **`teams.season_id`**, con clave ajena a `seasons`. **Obligatoria en el rival y vacía en el propio**:
   `CHECK ((opponent_club_id IS NULL) = (season_id IS NULL))`, y la misma regla en el `init` del Dominio.
   La clave ajena es **en cascada**: borrar una temporada ([D-24]) ya se lleva sus competiciones y sus
   partidos, y con ellos sobran sus rivales. *(Añadido al programarla: el esquema de esta entrada no lo
   decía.)*
2. **Las dos claves únicas ganan la temporada.** La del código pasa de `UNIQUE (federation_team_id)` a
   `UNIQUE (season_id, federation_team_id)`. La de identidad, `uq_teams_identity`, pasa a ser (temporada,
   club, categoría, letra, género, modalidad), sin cambiar su `NULLS NOT DISTINCT`. En los propios la
   temporada es nula en todas las filas, así que entre ellos la clave sigue funcionando igual que hoy.
3. **La ingesta** busca rivales solo entre los de la temporada de la competición que recorre, más los
   propios, y los crea con esa temporada. **Nunca reescribe la fila de otra temporada.** Vale para el
   calendario y para la clasificación.
4. **El enganche.** `FEDERATION_TEAM_ID_TAKEN` salta si el código lo tiene un rival **de esa temporada**. Un
   rival del año pasado con el mismo código ya no bloquea.
5. **La API.** La respuesta del equipo gana **`seasonId`**, de solo lectura: vacío en el propio y relleno en
   el rival. Sin él, la web no sabe de qué temporada es cada uno de los dos «Granollers A». Cambian también
   los textos de `federationTeamId` y de `FEDERATION_TEAM_ID_TAKEN`. `GET /v1/teams?seasonId=` devuelve lo
   mismo; por dentro, los rivales salen de la columna en vez de buscarlos por sus partidos.
6. **La migración** es nueva ([D-90]). Pone a cada rival la temporada de las competiciones donde aparece,
   por sus partidos o por su clasificación. Al rival que **nada referencia** lo borra: no hay de dónde sacar
   su temporada, y si vuelve a aparecer la ingesta lo crea con la suya. Si encuentra un rival con partidos
   de **varias** temporadas, **se para** en vez de repartirlos: hoy no existe ninguno, porque solo hay una
   temporada cargada, y a partir de esta migración no puede nacer otro.

**Por qué la temporada y no la competición**, al revés que [D-101]. El propio lleva el código por
competición porque ya tenía una fila por competición, la inscripción. El rival no se inscribe, y lo que
cambia la federación cambia **de una temporada a otra**, no entre la liga y la copa. Una fila por
competición repetiría el rival en cada torneo del año sin que nada lo pida.

**Por qué no contradice a [D-28].** D-28 negó la columna a `Team` porque la temporada era un **atajo** y el
equipo era la misma entidad año tras año. Para el propio eso sigue siendo cierto. Para el rival ha dejado de
serlo: su letra y su código son los de una temporada, así que la temporada es **identidad**, que es
exactamente el criterio con el que D-28 se la dio a `Player`.

**Lo que se asume a cambio.**

- **Filas nuevas cada temporada**: unas 20 por competición. Es la tabla más pequeña del modelo.
- **El hilo de un rival entre temporadas no tiene fila propia.** Se reconstruye por el código, que no cambia
  para la misma plaza ([D-101], [D-84]), o por el club rival, que no tiene temporada.
- **Reclamar un rival como propio** (`PUT /teams/{teamId}/ownership`, sin programar) tendrá que vaciar su
  temporada además de mover su código a la inscripción. El `CHECK` le obliga a no olvidarlo.

**Hecho** el 2026-10-21, en tres commits detrás del arreglo del caso 1: esta entrada; el modelo y la migración
`AddSeasonToOpponentTeams` (la columna, los datos, el `CHECK` y las dos claves únicas), y la ingesta, la
clasificación, el enganche y `TeamResponse.seasonId`. Probada contra la base de trabajo: los 29 rivales con su
temporada y el ficticio, borrado. 682 → **697 tests**, junto con [D-105]; **16/16 mutaciones**
(`Tools/Mutate/Catalogs/D-104.json`, con la del caso 1). Y una comprobación que no estaba prevista: §3.7 ya pedía
que el paso 2 descartara al candidato cuya clave contradice, para equipos y para clubes. El caso 1 era código
que no cumplía el diseño, no un hueco del diseño.

**Enmienda** a [D-101] (punto 3 y «Lo que se asume a cambio», primer punto, que queda resuelto) y a [D-28]
(fila `Team`, `OpponentClub`): el propio sigue sin temporada; el rival, ya no.

---

### D-105 · La jornada de descanso es un partido contra un rival ficticio, con la fecha de su jornada

**Lo que lo obligó a decidirse** (2026-10-21, al revisar la tabla `teams` para [D-104]). En un grupo impar
la federación empareja cada jornada al equipo que descansa con uno **ficticio**: «Equipo Casa (No asignado)»
o «Equipo Fuera (No asignado)», con código `-1`, sin escudo y sin fecha. Medido en el alevín de 2026/27
(`temporada=22&competicion=26737859&grupo=27325582`): 26 jornadas, un descanso en cada una. El [Anexo RFFM
§F.11] ya lo había visto y decía solo «tolerarlo». Lo que hacía la ingesta:

- **Creaba un rival con el ficticio**, código `-1`. La migración de [D-104] lo borró, porque no tenía partidos.
- **Descartaba el partido como «sin fecha»** (`missingMatchDate`): 26 descartes por pasada, todos falsas
  alarmas, en el registro que existe para contestar «¿por qué falta esto?» ([D-85]).
- **Con [D-104], el `-1` habría chocado**: el código del rival es único en su temporada, y el ficticio del
  alevín y el del cadete llevan el mismo. Peor aún: el paso 1 de la cadena casaría el descanso de una
  categoría con el ficticio de la otra.

Y el dato importa: **quién descansa en cada jornada** es algo que la web tiene que poder enseñar.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) El adaptador quita esos partidos del calendario | Ni rival fantasma ni falsas alarmas | Descartada por el desarrollador: se pierde quién descansa |
| (b) Una tabla de descansos (jornada, equipo) | `teams` y `matches` limpios | Descartada por el desarrollador: otra tabla para un dato que cabe en `matches` |
| (c) `matches` admite un lado vacío y fecha vacía | Sin ficticio | Descartada: cambia el esquema y la API, y cada lectura de partidos tiene que conocer el partido cojo |
| **(d) El descanso es un partido contra el ficticio, que es un rival más** | Sin cambio de esquema | **Elegida** |

**Decisión: (d).**

1. **El adaptador de la RFFM lo reconoce** (por el código `-1`) y marca el partido como descanso
   (`FederationMatch.isRestDay`). Es suyo porque es una costumbre de la RFFM, no de nuestro modelo ([D-97]).
2. **El `-1` no llega como código**: el adaptador lo quita. El ficticio se reconoce entonces por su nombre,
   su categoría y su temporada, como cualquier rival sin código. Sale uno por categoría y temporada, por cada
   nombre («Casa» y «Fuera»), cada uno con su club ficticio.
3. **El partido toma la fecha del primer día de su jornada**, y sin hora: la hora queda sin confirmar, como en
   cualquier partido al que la federación aún no se la ha puesto. Las fechas de la jornada salen de sus
   otros partidos ([D-81]). **Un partido normal sin fecha sigue sin guardarse**: la fecha de la jornada solo
   se presta al descanso, y para un partido de verdad sería inventarla ([D-75]).

**Lo que se asume a cambio.**

- **El ficticio aparece donde se listan los equipos de un grupo**: la composición de la competición sale de
  sus partidos ([D-27]), y el `/preview` del enganche lo ofrece entre los equipos del calendario. La web solo
  pinta partidos, y ahí es justo lo que se quiere ver.
- **Una lectura que busque «el próximo partido»** de un equipo puede dar su descanso. Lo decidirá la pantalla
  que lo necesite.
- **La fecha del descanso no la publica la federación.** Es la de su jornada, y se mueve con ella.
- **Al crear el ficticio, el registro apunta una vez que es «un equipo sin código»** (`unidentifiedTeam`).
  Es cierto, y sale una vez por ficticio y temporada, no en cada pasada.

**Hecho el mismo día** (2026-10-21): adaptador, pasada del calendario y tests del adaptador (con los dos
partidos de la jornada 1 del alevín, copiados de la RFFM) y de la pasada (el descanso con su fecha, el
partido normal sin fecha que sigue fuera, y un ficticio por categoría). Los tests del descanso salen en rojo
sin el arreglo. **4/4 mutaciones** (`Tools/Mutate/Catalogs/D-105.json`).

> ### ⚠️ Enmienda del 2026-11-14 · el ficticio no siempre es `-1`: es cualquier código negativo
>
> **Lo que se vio** (plan R5, al revisar `R5.8` con los datos del desarrollador). La racha del Infantil B saltaba
> de la jornada 5 a la 3: **ninguno de sus descansos estaba guardado**. En su grupo (Segunda Infantil, Grupo 26,
> `temporada=22&competicion=26738324&grupo=26738350`) la RFFM da al ficticio el código **`-27824126`**, en los 26
> descansos, en casa y fuera; en el del alevín sigue siendo `-1`. El adaptador solo reconocía el `-1`, así que el
> partido no se marcaba como descanso, no tomaba la fecha de su jornada y la ingesta lo descartaba como «sin
> fecha» (`missingMatchDate`) en cada pasada, desde el primer día. Antes de descartarlo, la cadena ya había creado
> el ficticio como un rival **con ese código**: una fila sin partidos.
>
> **Lo que cambia.**
>
> 1. **El adaptador toma por ficticio cualquier código negativo** (punto 1 de arriba), y lo quita igual que el
>    `-1` (punto 2). En los dos grupos medidos, el del ficticio es el único código negativo: los equipos de verdad
>    lo tienen positivo. Un `0` no cuenta, porque no se ha visto nunca.
> 2. **Una migración borra el ficticio que se quedó con su código** (`DropOrphanRestPlaceholders`, la 21ª): el
>    rival con código negativo al que no usa ningún partido ni ninguna clasificación. Desde el arreglo el ficticio
>    llega sin código, y la cadena no casa con una fila que tiene otro ([D-101]): sin la migración, esa fila se
>    quedaría para siempre. Lo decidió el desarrollador, entre borrarla así, dejarla o borrarla a mano.
>
> **Lo que se asume.** Si la RFFM usara algún día un código negativo para un equipo de verdad, se tomaría por
> descanso. No se ha visto, y lo vigila el mismo síntoma que encontró este caso: una racha con huecos.
>
> **Hecho el mismo día**: el adaptador y su prueba, con tres partidos del grupo de infantil copiados de la RFFM
> (los dos descansos, en casa y fuera, y uno normal) y otra para el `0`; la migración y su prueba (se va el
> ficticio con su código, y se quedan el que juega con código negativo, el que solo sale en una clasificación, el
> rival sin partidos con código positivo y el ficticio sin código). Las dos salen en rojo sin el arreglo.
> **8 mutaciones cazadas y 1 equivalente** (`Tools/Mutate/Catalogs/R5-12.json`). 850 → **853 tests**.

**Enmienda** a la fila `"(No asignado)"` del [Anexo RFFM §F.11].

---

### D-106 · La temporada puede nacer en la web sin código de la federación; el primer enganche se lo pone

**Lo que lo obligó a decidirse** (2026-10-23, al colocar el flujo de la rebanada 2 del backoffice con el
desarrollador). El alta de equipo pide una temporada que ya exista: `POST /teams` deja el equipo inscrito en ella
al nacer ([D-68]). Pero hoy una temporada **solo nace en el enganche**, con el código que trae la URL de la
federación ([D-67], `C-C.6`), y el enganche es una acción de un equipo que ya existe. Además:

- **En julio no hay URL.** El club forma los equipos de la temporada siguiente antes de que la federación
  publique nada, así que ni la temporada ni su código existen todavía.
- **Un club nuevo no tiene ninguna temporada**, y la portada lo dice sin ofrecer salida ([Plan R1, decisión 6](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md)).
- **`createSeason` exige el código de la federación** (`federationSeasonId`), que el club no conoce: es el `22`
  de la URL de la RFFM.

El flujo que se colocó: el alta tiene **dos pasos**. Primero, el formulario da de alta el equipo en una temporada
que se elige en un selector; el selector trae las temporadas del servidor y un «Crear nueva temporada», que es el
mismo camino para la primera temporada del club y para las siguientes. Después, cuando hay calendario, una acción
sobre el equipo pide la URL: es el enganche.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) La temporada nace solo con su etiqueta, y el primer enganche le pone el código** | El código deja de ser obligatorio; el enganche reconoce la temporada por su etiqueta | **Elegida** |
| (b) La web pide también el código de la federación | Sin cambios en el servidor | Descartada: en julio no hay URL de la que sacarlo, y el club no lo sabe |
| (c) El servidor crea la primera temporada al dar de alta el club | La web solo vería temporadas que ya existen | Descartada por el desarrollador: la primera temporada y las siguientes nacen igual, con «Crear nueva temporada» |

**Decisión: (a).**

1. **`seasons.federation_season_id` pasa a admitir vacío**, en la base, en el Dominio y en el catálogo. Su
   `UNIQUE` se queda: muchas temporadas sin código, ningún código repetido. En la API,
   `CreateSeasonRequest.federationSeasonId` deja de ser obligatorio y `SeasonResponse.federationSeasonId` puede
   valer `null`.
2. **`createSeason` se programa** (está en el catálogo, sin programar): recibe la etiqueta y, si la hay, el
   código. Una etiqueta o un código que ya existen siguen dando **409**, como dice el catálogo.
3. **El enganche y su `/preview` buscan la temporada en dos pasos.** Primero por el código de la URL, como
   hoy. Si no la encuentran, por la **etiqueta**: si esa temporada no tiene código, el enganche le pone el de la
   URL (el `/preview` solo lo anuncia, no escribe nada). Solo si no existe ninguna de las dos, la crean como
   hoy.
4. **Si la temporada de esa etiqueta ya tiene otro código, 409 `SEASON_ALREADY_LINKED`**, en el `/preview` y en
   el enganche. Es el paralelo de `ALREADY_LINKED_TO_FEDERATION` del equipo: la temporada ya está enganchada a
   otra cosa, y no se pisa. Es un código nuevo en la lista cerrada de `ProblemCode`, distinto de
   `FEDERATION_SEASON_MISMATCH`, que es la guarda de fechas de [D-91].
5. **Quién traduce la etiqueta de la federación: su conector**, al formato del Dominio (`SeasonLabel`). Nunca el
   catálogo. El enganche compara **dos valores del Dominio**: la etiqueta que creó el club, que pasó por el
   `pattern` del catálogo y por `SeasonLabel`, y la que el conector tradujo del calendario. La RFFM ya lo hace
   (`RFFMSeasonLabel`: `"2026-2027"` → `2026/27`, [D-71]); cualquier federación nueva tendrá que hacerlo en su
   conector ([D-97]). Si el conector no sabe traducirla (H-10), no se inventa: manda la etiqueta que el
   administrador confirmó en el `/preview`, como hoy.
6. **La red que no depende de la etiqueta**: la guarda de [D-91] sigue comprobando que las fechas del
   calendario caen dentro de la temporada. Si la etiqueta casara con la temporada equivocada, el enganche se
   pararía ahí.
7. **La ingesta sigue necesitando el código**: es con lo que llama a la federación. Una competición solo nace en
   un enganche, que ya se lo ha puesto a su temporada; si aun así faltara, la pasada falla con un error claro en
   vez de llamar sin código.

**La validación de la etiqueta en la web** usa el `pattern` del catálogo (`^\d{4}/\d{2}$`), que es la regla con la
que el servidor rechaza en la puerta de la API. La de «el segundo año es el siguiente» solo la dice el servidor,
en el Dominio, y la web enseña su 400 al guardar: siempre manda el servidor, y la validación de la web es una
comodidad, no una garantía.

**Lo que se asume a cambio.**

- **Una temporada creada por error se queda**, sin código, hasta que la rebanada 11 traiga su borrado
  ([D-24]). No estorba a la ingesta: sin competiciones, no hay nada que recorrer.
- **La etiqueta pasa a ser la llave del primer enganche.** Por eso su traducción es responsabilidad explícita
  del conector, y por eso la guarda de [D-91] importa más que antes.

**Enmienda** a [D-68] (la temporada ya no la crea solo el enganche), a [D-67] (paso 1 de la cascada: la
temporada se busca también por etiqueta), a `C-C.6` y a la descripción de `createSeason` en el catálogo.

---

### D-107 · Dar de alta un equipo que ya existe lo inscribe en la temporada, en vez de dar 409

**Lo que lo obligó a decidirse** (2026-10-23, al revisar con el desarrollador los errores de la rebanada 2 del
backoffice). El catálogo decía que `POST /teams` da **409** si ya hay un equipo del club con esa categoría, letra,
género y modalidad. Esa regla **no mira la temporada**, y el equipo propio no la lleva: «Alevín A» es la misma
entidad año tras año ([D-28], [D-68]), y desde [D-104] solo el rival es de una temporada. Lo que cambia cada año
es su **inscripción** (`team_registrations`).

Así que el caso más normal de julio —el club da de alta en 2027/28 el «Alevín A» que ya jugó en 2026/27— daba
«ya existe», justo cuando el usuario está haciendo lo que el alta existe para hacer: poner el equipo en la
temporada nueva.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) El alta reutiliza el equipo** | Si ya hay uno igual, no crea otro: le añade la inscripción en esa temporada | **Elegida** |
| (b) 409 con un código propio, y la web ofrece «Inscribirlo en 2027/28» | La web llama después a `PUT /teams/{teamId}/registrations/{seasonId}` | Descartada: un paso de más, un aviso que confunde («¿ya existe? ¡si lo estoy creando!») y adelantar `registerTeamInSeason` desde la rebanada 11 |
| (c) La clave única del equipo propio incluye la temporada | Un «Alevín A» por temporada | Descartada: deshace [D-28] y [D-68] para el propio, y su plantilla, su historia y su enganche dejarían de ser del mismo equipo |

**Decisión: (a).** `POST /teams` busca primero un equipo **propio** con la misma identidad (categoría, letra,
género y modalidad, la clave de §3.5):

| Lo que encuentra | Qué hace | Responde |
|---|---|---|
| Ninguno | Crea el equipo, sin código, y su inscripción en la temporada, como hasta ahora | **201** con el equipo |
| Uno, **sin inscripción** en esa temporada | No crea otro: añade la inscripción, con la competición vacía (la fila de junio de [D-68]) | **200** con el equipo que ya existía |
| Uno, **ya inscrito** en esa temporada, con competición o sin ella | Nada | **409 `TEAM_ALREADY_REGISTERED`** |

1. **El 200 y el 201 se distinguen** para quien lo necesite (un *script*, una prueba): el 201 dice «he creado», el
   200 «ya estaba y lo he inscrito». A la web le da igual: en los dos vuelve a la portada con «Guardado».
2. **`TEAM_ALREADY_REGISTERED` es un código nuevo** en la lista cerrada de `ProblemCode`. El 409 que el catálogo
   describía («ya existe un equipo igual») **desaparece**: un equipo igual ya no es un conflicto.
3. **Se comprueba antes de escribir**, no esperando al `23505` de Postgres, como se hizo en F10 con
   `FEDERATION_TEAM_ID_TAKEN`. Si dos personas guardan lo mismo a la vez y las dos pasan la comprobación, la base
   rechaza la segunda con su restricción de únicos y vuelve como 500: el límite de dos personas editando a la vez
   que ya acepta el LLD del backoffice (§5.6).
4. **Solo equipos propios.** La búsqueda no mira a los rivales: tienen club rival y temporada, y nunca son la
   misma identidad que un propio.
5. **La operación y su forma no cambian**: mismo cuerpo, misma respuesta. Cambian la descripción, el 200 y el 409
   del catálogo.

**Lo que se asume a cambio.**

- **`POST` ya no siempre crea.** Es un alta que puede acabar en inscripción. Se acepta porque, para el club, lo
  que pide es lo mismo: «este equipo, en esta temporada». Lo que cuenta es que el resultado sea el pedido, y el
  código de estado dice cuál de los dos caminos se tomó.
- **Un equipo dado de alta con la identidad equivocada no se puede «volver a crear bien»**: si «Alevín A» se dio
  de alta como femenino por error, darlo de alta como masculino crea otro, y el primero se queda hasta la
  rebanada 13 (`deleteTeam`). Es lo que ya pasaba antes.

**Enmienda** a [D-68], consecuencia 2 (`seasonId` obligatorio: el equipo nace inscrito, y ahora también se
inscribe si ya existía), a la descripción de `createTeam` y de `CreateTeamRequest` en el catálogo, y a §5.1 del LLD.

### D-108 · Cada lista cerrada lleva en el catálogo el nombre en español de cada valor; la web lo lee de ahí

**Lo que lo obligó a decidirse** (2026-10-24, con el formulario de alta de equipo de la rebanada 2 del
backoffice). Los selectores de categoría, género y modalidad enseñan «Alevín», «Femenino», «Fútbol 7». Los
**valores** salen del catálogo: son las listas cerradas `TeamCategory`, `Gender` y `Modality`, que las operaciones
usan para sus campos (`CreateTeamRequest.category`, `TeamResponse.category`, el filtro `?category=` de
`listTeams`…). Pero **los nombres** están escritos a mano en la web, en `backoffice/src/theme/names.ts`, y el
**orden** en que salen en el selector es el orden en que están escritos ahí. Nada comprueba que ese orden sea el
del catálogo, y las apps del móvil tendrían que escribir otra vez los mismos nombres.

El desarrollador lo dijo así: **una única fuente de la verdad**.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) Los nombres, en el catálogo** | Junto a cada lista, una tabla con el nombre de cada valor, y los clientes la leen de ahí | **Elegida** |
| (b) Los nombres, en cada cliente; valores y orden, del catálogo | La web sigue escribiendo «Alevín»; cada app, el suyo | Descartada: el mismo nombre escrito en cada cliente, con el riesgo de que digan cosas distintas |

**Decisión: (a).** Cada lista cerrada del catálogo (`components/schemas` con `enum`) lleva, al lado, una palabra
propia **`x-enum-names`**: a cada valor, su nombre en español, tal como lo ve el usuario.

```yaml
TeamCategory:
  type: string
  enum: [prebenjamin, benjamin, alevin, infantil, cadete, juvenil, senior]
  x-enum-names:
    prebenjamin: Prebenjamín
    benjamin: Benjamín
    alevin: Alevín
    # …
```

1. **Una tabla, no una lista en paralelo.** Cada nombre va con su valor (`alevin: Alevín`), en vez de una segunda
   lista que dependa de la posición: así reordenar o añadir un valor no puede descolocar los nombres.
2. **El orden es el del `enum`.** El catálogo ya escribe las categorías de menor a mayor edad; los clientes enseñan
   las opciones en ese orden, y no en el de la tabla de nombres.
3. **Todas las listas, menos `ProblemCode`.** Las 19 listas de datos llevan sus nombres, las enseñe ya una
   pantalla o no: así la regla es «toda lista, con sus nombres», sin excepciones que recordar. **`ProblemCode` se
   queda fuera**: lo que la web dice ante un error no es el nombre de un dato, sino un mensaje sobre lo que ha pasado
   en su pantalla («Si no la ves en el selector, está archivada…»), y sigue escribiéndolo cada cliente (LLD del
   backoffice, §4.2).
4. **Lo comprueba quien genera.** En la web, `npm run gen:api` falla si una lista no tiene su tabla, si a un valor
   le falta el nombre o si sobra uno que la lista no tiene. Y los nombres llegan a la web con el tipo de su lista,
   así que una pantalla que pida el nombre de un valor que no existe no compila.
5. **Es solo descripción.** `x-` es la forma que tiene OpenAPI de añadir palabras propias, y los que no la conocen
   la ignoran: el servidor no la lee *(enmendado por [D-109]: la lee al compilar)*, no cambia ninguna operación ni lo que valida, y el `lint` de Redocly la
   acepta. En la web, Ajv, que va en modo estricto, la recibe declarada, igual que `components`.
6. **Las apps del móvil**, cuando existan, leen los mismos nombres del mismo catálogo.

**Lo que se asume a cambio.**

- **El catálogo deja de ser solo de datos**: lleva también textos que ve el usuario. Se acepta porque son el nombre
  del dato, no un texto de pantalla: «Alevín» es lo mismo en la portada, en el formulario y en el móvil.
- **Cambiar un nombre es cambiar el catálogo**, y por tanto recompilar la web (Plan R2 del backoffice, decisión 3).
- **Un solo idioma.** Si algún día la web se traduce, la tabla pasaría a tener un nombre por idioma. Hoy todo el
  producto es en español.
- **Hay que escribir ahora unos 70 nombres** (las 19 listas), aunque muchas no tengan pantalla hasta rebanadas
  posteriores. Los revisa el desarrollador al hacerlo.

**Enmienda** a `backoffice/src/theme/names.ts`, cuyas tablas pasan a leerse del catálogo; al LLD del backoffice
(§9.6, los nombres de los valores salen de un solo sitio, y ese sitio es el catálogo); y a la descripción de las
listas en el catálogo.

**Hecho** (2026-10-24). Las 19 tablas en `openapi.yaml`, y la regla en su cabecera. El `lint` de Redocly y `swift
build` las aceptan sin tocar nada; `REQUIRE_DB=1 swift test`, **736** (733 + 3 omitidos), sin cambios; el censo, en
`0`. En la web: `gen-schemas.mjs` comprueba las tablas (probado con un catálogo roto a propósito: una lista sin
tabla, un valor sin nombre y un nombre de más, salida `1`); Ajv recibe `x-enum-names` declarada; y `names.ts` lee
los nombres con `namesOf` y las opciones de un selector, en el orden del `enum`, con `optionsOf`. Pedir los nombres
de `ProblemCode` o de una lista que no lo es, o el de un valor que no existe, no compila.

### D-109 · El servidor también lee los nombres del catálogo: se generan al compilar, junto al contrato, y los `displayName` los monta el adaptador HTTP

**Lo que lo obligó a decidirse** (2026-10-24, con la tabla de la portada, bloque T del plan de la rebanada 2 del
backoffice). [D-108] dejó los nombres en español de cada lista en el catálogo, y la web los lee de ahí. Pero el
servidor tenía **su propia copia** de los de las categorías (`Domain/Enumerations.swift`, `displayLabel`), y con
ella monta tres nombres que viajan en el contrato:

| Campo | Cómo se monta | Ejemplo |
|---|---|---|
| `CompetitionResponse.displayName` | categoría · división · grupo (`Competition.displayName`, en el Dominio) | «Cadete · PRIMERA CADETE · Grupo 4» |
| `TeamResponse.displayName` | club, categoría y letra (en el adaptador HTTP) | «Celtic Alevín A» |
| `TeamRef.displayName` | igual que el de `TeamResponse` | (sin programar todavía) |

Si un nombre cambia en el catálogo y no en Swift, la portada diría «Alevín» y el `displayName`, otra cosa. El
desarrollador lo pidió así: **una única fuente de la verdad, también en el servidor**.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) Se generan al compilar** | Una herramienta lee `x-enum-names` de `openapi.yaml` al compilar y escribe los nombres en Swift, como el generador escribe los tipos | **Elegida** |
| (b) Se quedan en Swift, vigilados por un test | Dos copias, atadas: un test compara la de Swift con el catálogo | Descartada: sigue habiendo dos sitios donde escribir cada nombre |
| (c) Se leen al arrancar | El servidor lleva el catálogo dentro y lee los nombres al ponerse en marcha | Descartada: un fallo se vería al arrancar, no al compilar |

**Decisión: (a), y los nombres viven junto al contrato, no en el Dominio.**

1. **Una herramienta y su *plugin* de compilación**, aplicados al target `APIContract`, al lado del de
   `swift-openapi-generator`. La herramienta lee `openapi.yaml` y escribe, para cada lista, una extensión del tipo
   que ya genera el contrato: `Components.Schemas.TeamCategory.alevin.displayName` es «Alevín». Lee el YAML con
   **Yams**, que ya está en el grafo porque lo usa el generador; se declara, como todo lo que se importa.
2. **La misma comprobación que la web** (`gen-schemas.mjs`): si a una lista le falta su tabla, o a un valor su
   nombre, o sobra uno, **la compilación falla** diciendo cuál. Cada cliente comprueba lo que consume.
3. **El Dominio pierde `displayLabel` y `Competition.displayName`.** Un nombre en español es cosa de cómo se
   enseña un dato, no de las reglas del negocio, y el Dominio no depende de nada (§2.2): no puede leer el
   catálogo. Los `displayName` los monta **el adaptador HTTP**, al pasar de la entidad a la respuesta, que es
   donde ya se monta el del equipo y donde se conoce el contrato.
4. **Las respuestas no cambian**: los mismos campos, con los mismos textos. Lo que cambia es de dónde salen.

> **Enmienda al punto 1** (2026-10-24, al construirla, revisada por el desarrollador). El generador solo fabrica
> los tipos de las operaciones servidas: 9 de las 19 listas. Así que las 19 se le piden en
> `openapi-generator-config.yaml`, en una lista `filter: schemas` aparte de las operaciones, y la herramienta
> comprueba que estén todas: si falta una, para la compilación diciendo «añádela a `filter: schemas`». Lo que se
> escribe a mano son los nombres de las listas, no los de sus valores. Se descartaron calcular qué listas genera
> el contrato (copiar la lógica interna del generador) y una tabla por texto sin los tipos (sin comprobación al
> compilar).

**Lo que se asume a cambio.**

- **Una pieza más al compilar**: la herramienta, su *plugin* y la dependencia declarada de Yams.
- **La comprobación de los nombres está dos veces**, en la web y en el servidor, escrita en dos lenguajes. Es lo
  mismo que pasa con los tipos: cada lado genera los suyos del mismo catálogo.
- **Los tests que miraban `Competition.displayName` en el Dominio y en la persistencia pasan al adaptador HTTP**,
  que es donde vive ahora.

**Enmienda** a [D-108], punto 5 («el servidor no lo lee»): ahora lo lee, al compilar. Y al LLD, §5.2: los
`displayName` se componen en el adaptador HTTP con los nombres del catálogo.

**Hecho** (2026-10-24, T.2 del plan de la rebanada 2). `EnumNamesCore` (la lógica, sin ficheros), `EnumNamesTool` y
`EnumNamesPlugin`, aplicado a `APIContract`; Yams, declarado. El Dominio, sin `displayLabel` ni
`Competition.displayName`; los dos `displayName` se montan en el adaptador HTTP. Tests: 8 de la herramienta (rojo de
aserción visto con un esqueleto vacío) y el rojo de los dos nombres en los tests HTTP, que ya los vigilaban; el test
del Dominio sobre `displayName` y la línea de persistencia, retirados. **736 → 743**, leído del XML. Mutación
(`Catalogs/T-2.json`): **7/7**; una octava, tratar `ProblemCode` como lista con nombres, la para la propia
compilación y se retiró por inválida. Censo en `0`. Un catálogo con un nombre quitado a propósito para la
compilación: «CardType: sin nombre para roja».

**Lo que queda pendiente**, sin tocar aquí: `TeamResponse.displayName` («Celtic Alevín A») no distingue el
masculino del femenino ni el fútbol 7 del fútbol 11, como le pasaba a la portada (bloque T, paso T.4). Lo
enseñarán las apps del móvil, y se decide con ellas.

### D-110 · El `/preview` del enganche dice qué equipos del grupo ya tiene el club, y cuál

**Lo que lo obligó a decidirse** (2026-10-25, al revisar con el desarrollador la pantalla del enganche de la
rebanada 3 del backoffice, decisión 4). El `/preview` enseña los equipos del grupo (`competition.teams[]`) para que
una persona elija cuál es el suyo ([D-16], [D-67]). Pero no dice si alguno **ya lo tiene el club**, y el enganche
rechaza ese código con **409 `FEDERATION_TEAM_ID_TAKEN`** después de que la persona lo haya elegido. Pasa en dos
casos, los dos con dos equipos del club en el mismo grupo:

1. **El código ya es de otro equipo propio, sincronizado en esa competición** ([D-101]): «CELTIC CASTILLA C.F. 'A'»
   ya es el Alevín A, y se elige para el Alevín B.
2. **El código ya es de un rival de esta temporada** ([D-104]): al sincronizar el Alevín A, su primera ingesta
   escribió los equipos del grupo, y como la ingesta no crea equipos propios ([D-66]), el «CELTIC CASTILLA C.F.
   'B'» del club quedó **como rival**. Sincronizar después el Alevín B con ese código da 409, y la salida que
   prevé el servidor, reclamarlo (`claimTeam`, [D-20]), crearía un segundo equipo propio en vez de unirlo al
   Alevín B: es la fusión que el LLD deja sin diseñar (§9.5).

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Nada en el `/preview`: el 409 al confirmar | La pantalla explica el error, pero no lo evita | Descartada |
| (b) La web lo deduce, con las temporadas y las inscripciones, comparando códigos | La web deduce lo que sabe el servidor, y el `/preview` no da los identificadores de la temporada ni de la competición con los que comparar | Descartada |
| **(c) El `/preview` lo dice, equipo a equipo** | Un campo más en `PreviewTeam` | **Elegida** |

**Decisión: (c).** Cada equipo de `competition.teams[]` lleva **`takenBy`**: el equipo del club que ya tiene ese
código, o `null`.

1. **Es un `TeamRef`** ([D-32]), la proyección de un equipo en una fila: `teamId`, `displayName`,
   `shortDisplayName` e `isOwn`. **`isOwn` distingue los dos casos**: `true`, un equipo propio sincronizado en esa
   competición; `false`, un rival de esta temporada. Dentro de una competición la edad, el género y la modalidad
   son los mismos, así que `displayName` basta para decir cuál es.
2. **Se calcula con las mismas dos comprobaciones que el enganche** (paso 3 de `LinkTeamToFederation`, `C-E.10`),
   en el mismo orden y **con el mismo código**, no con una copia: si un día cambia la regla del 409, cambia lo que
   avisa el `/preview`. Si la temporada no existe todavía, nadie tiene el código: todos `null`. Si existe pero la
   competición no, solo puede tenerlo un rival de esa temporada, porque el código de un rival no es de una
   competición (corregido en R3.6: decía «la temporada o la competición»).
3. **El mismo equipo que se sincroniza** puede salir como `takenBy` (ya está sincronizado en esa competición con
   ese código). El enganche no lo rechaza con este 409; la web lo enseña como «Ya está sincronizado con este
   equipo», comparando `teamId`.
4. **No escribe nada**, como el resto del `/preview`.

**Lo que se asume a cambio.**

- **El caso 2 sigue sin salida.** El `/preview` lo dice («Ya está en el club como rival»), pero el segundo equipo
  del club en un grupo ya sincronizado **no se puede sincronizar** hasta que se diseñe la salida: unir el rival al
  equipo propio (la fusión de §9.5) o que la ingesta no escriba como rivales los equipos del propio club. Se
  diseña en la **rebanada 13** del backoffice, junto a «dejar de sincronizar», que toca los mismos datos.
  Decidido con el desarrollador; dos equipos del mismo club en un grupo no debería ser lo frecuente.
- **El `/preview` lee más**: la lista de equipos de la temporada y las inscripciones de la competición, que el
  enganche ya leía.

**Enmienda** a la descripción de `PreviewTeam` y de `teams[]` en el catálogo (R3.5 del plan de la rebanada 3), y a
§5.1 del LLD.

### D-111 · El equipo de una fila también se nombra con el nombre del club, no solo con el corto

**Lo que lo obligó a decidirse** (2026-10-28, al revisar con el desarrollador la pestaña Resultados de la rebanada 4
del backoffice, decisión 1). La tabla de partidos de un equipo y la clasificación nombran a cada equipo sin la
categoría, que dentro de una competición es la misma para todos ([D-32]). Para eso está `shortDisplayName`: el
**nombre corto** del club + la letra («Celtic A»). El desarrollador quiere ver **el nombre del club + la letra**
(«Celtic Castilla A»), y el servidor no lo da en ningún sitio.

**Lo que hay hoy, mirado en el código y en la base.** El servidor monta todos sus rótulos de equipo con el nombre
corto (`short_name`), del club propio y del rival: `displayName` y `shortDisplayName` de `TeamRef`, y `clubName` y
`displayName` de `TeamResponse`. **`clubName` lo describe el catálogo como «Nombre del club», y da el corto.** En la
base del desarrollador, el club propio es «Celtic Castilla» / «Celtic»; en los rivales, los dos son el mismo, el
que publica la federación («A.D. ALHONDIGA»). **La letra del rival sí está**, en `teams.letter`, como la del propio:
falta en 5 de sus 61 rivales, los que la federación publica sin letra porque el club tiene un solo equipo en esa
categoría.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Usar `shortDisplayName` | Nada en el servidor; el club propio sale con su nombre corto | Descartada: no es lo que se quiere ver |
| (b) `clubName` y `letter` sueltos en `TeamRef`, y que el cliente los junte | Dos campos más, y la regla de juntarlos repetida en la web, iOS y Android; y `clubName` sigue siendo el corto | Descartada |
| (c) Pedir cada rival con `GET /teams/{id}` | Unas quince llamadas por competición, el *N+1* que [D-32] evita | Descartada |
| **(d) Un rótulo más en `TeamRef`: nombre del club + letra** | Un campo derivado, montado en el adaptador HTTP como los otros dos ([D-109]) | **Elegida** |

**Decisión: (d).** `TeamRef` lleva un tercer rótulo, **el nombre del club + `letter`**, sin categoría; solo el
nombre si el equipo no tiene letra. **`shortDisplayName` se queda**: el backoffice usa el nuevo, y el corto queda
para la web del móvil y las apps, que tienen menos sitio; se verá cuando existan. Como `TeamRef` es la proyección
de las filas, el rótulo llega a todas: los partidos, la clasificación y el `takenBy` del `/preview` ([D-110]). Se
llama **`nameWithLetter`** (fijado en R4.4 del plan de la rebanada 4).

**Y la descripción de `TeamResponse.clubName`**, que dice lo contrario de lo que hace, se corrige en el mismo paso:
o la descripción dice «nombre corto», o el campo pasa a dar el nombre. Se decide con lo que lo use. *(R4.4: se corrige
la descripción. Ninguna pantalla lo usa, y cambiar lo que devuelve cambiaría también su `displayName`.)*

**Lo que se asume a cambio.**

- **Tres rótulos para un mismo equipo** en cada fila. Se acepta porque son de pantallas distintas: con categoría,
  para un calendario que mezcla liga y copa ([D-12]); sin ella, largo para el escritorio y corto para el móvil.
- **El nombre de un rival es el de la federación, en mayúsculas y con puntos.** Se corrige a mano (rebanada 12 del
  backoffice), y la ingesta no pisa la corrección (§3.7).

**Enmienda** a [D-32] (los rótulos de `TeamRef`) y a §5.2 del LLD.

### D-112 · Cada lado de un partido lleva su fila de la clasificación de esa jornada

**Lo que lo obligó a decidirse** (2026-10-28, al revisar con el desarrollador la pestaña Resultados de la rebanada 4
del backoffice, decisión 2). La pestaña enseña **todos los partidos de un equipo en la temporada** y, en cada uno,
el puesto de los dos equipos tras esa jornada y la línea del propio (puntos, ganados, empatados, perdidos y la
diferencia de goles). Con el contrato de hoy, eso es **una `GET /standings?roundId=` por jornada**: en la base del
desarrollador las competiciones tienen entre 26 y 34 jornadas, así que hasta 35 peticiones para pintar una
pantalla. La tabla de cada jornada **ya está guardada** (`standing_rows`, la escribe la ingesta, [D-15]); los
partidos salen de una consulta, y su clasificación puede salir de la misma.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Una `GET /standings` por jornada | Ningún cambio; el *N+1* de [D-32] y [D-34], por jornadas | Descartada |
| (b) `GET /standings` con `?competitionId=`, todas las jornadas de una vez | Unas 30 tablas de 20 filas para usar dos filas de cada una; y [D-34] ya rechazó la clasificación sin jornada | Descartada |
| **(c) Cada lado del partido trae su fila de esa jornada** | Un campo más en `MatchTeam`, resuelto en la misma consulta de `listMatches` | **Elegida** |

**Decisión: (c).** `MatchTeam` lleva **la fila de ese equipo en la clasificación de la jornada del partido**:
posición, jugados, ganados, empatados, perdidos, goles a favor y en contra, y puntos (`MatchTeam.standing`, un
`MatchStanding`, fijado en R4.4). **Nula** si esa jornada no
tiene tabla todavía (partidos sin jugar o sin ingerir). Los dos lados la llevan, aunque el backoffice solo pinte la
línea completa del propio: así la respuesta no depende de quién es el propio, y el puesto del rival sale de la
misma fila.

1. **Es la fila guardada, no un cálculo**: la misma que sirve `GET /standings`, ingerida o calculada ([D-15],
   [D-55]). Sin la racha ni el puesto anterior, que son de la tabla de una jornada y no de un partido ([D-34]).
   > **Enmendado el 2026-10-30** (abajo): el puesto anterior sí viaja.
2. **No cambia [D-34]**: la clasificación sigue sin acceso por identificador y con `?roundId=` obligatorio. Esto
   no es otra forma de pedir la tabla, sino **lo que varía en cada fila** del calendario de un equipo, que es el
   criterio de las proyecciones ([D-32]).
3. **Los partidos por jugar** llevan la fila nula: su jornada no tiene tabla. El puesto de hoy lo pinta el cliente
   con la clasificación de la jornada en curso, que ya pide para su cabecera.

**Lo que se asume a cambio.**

- **`listMatches` lee una tabla más** en todos sus ámbitos, también en el de una jornada, donde el cliente puede
  pedir la clasificación entera aparte. Se acepta para no tener dos formas de `MatchResponse`.
- **Una fila de clasificación repetida**: la del propio en una jornada sale en su partido y en `GET /standings`. Es
  una proyección, como el nombre en [D-32]: no se guarda dos veces.

**Enmienda** a la descripción de `MatchTeam` en el catálogo (R4.4 del plan de la rebanada 4), y a §5.1 y §5.2 del
LLD.

**Enmienda (2026-10-30): con el puesto anterior.** Al revisar la pestaña Resultados (R4.12), el desarrollador
pidió que el número junto a cada equipo de un partido jugado sea **el puesto con el que llegó al partido**, no el
de después: en la jornada 1, ninguno. Ese puesto es el de la jornada anterior, y para el rival la web no lo tiene
(solo ve su fila en los partidos del propio). La fila guardada ya lo lleva (`standing_rows.previous_position`,
[D-33]), y en la base del desarrollador coincide en las 325 filas con el puesto de la jornada anterior, y es nulo
en las de la jornada 1. **Decisión**: `MatchStanding` suma **`previousPosition`**, anulable, con el mismo sentido
que en `StandingResponse`. Lo que se dijo en el punto 1 deja de valer para él: el puesto con el que se llega a un
partido **sí varía en cada fila** del calendario de un equipo, que es el criterio de [D-32]. La racha sigue
fuera. Una prueba por HTTP con rojo visto y **2/2 mutaciones** (`Tools/Mutate/Catalogs/R4-12.json`).

**Enmendada por [D-149]** (2026-11-30, mini-fase «Mejora del acta»): en el resumen de la portada, si la jornada del
último partido aún no tiene tabla, cada lado lleva su fila de la última clasificación.

### D-113 · Cada competición del equipo en una temporada trae su resumen: posición, racha, último y próximo partido

**Lo que lo obligó a decidirse** (2026-11-13, al revisar con el desarrollador la portada de la rebanada 5 del
backoffice, decisión 1). La portada enseña, en cada equipo, lo que el boceto 1 llama su rendimiento: el puesto, la
racha, el último resultado y el próximo partido. Con el contrato de hoy, eso son **tres peticiones por equipo**:
las jornadas de su competición (`GET /rounds`), la clasificación de la última jugada (`GET /standings?roundId=`,
cuyo identificador sale de la anterior) y sus partidos (`GET /matches?teamId=&seasonId=`). La portada ya pide la
lista de equipos de la temporada (`GET /seasons/{seasonId}/registrations`, [D-102]), y es una por pantalla.

**Medido** en la base del desarrollador, con el servidor de depuración y por Vite (media de 5): la lista de equipos,
28 ms y 3,4 KB; las jornadas, 21 ms y 9 KB; la clasificación, 64 ms y 18 KB; los partidos, 51 ms y 29 KB. Con sus
5 equipos con competición, la opción (a) suma **15 peticiones y unos 280 KB**, de los que se usa una fila de 16 y
dos partidos de 30; y la portada lo repite cada 10 s mientras hay una ingesta en marcha.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Equipo por equipo, con lo que hay | Ningún cambio; el *N+1* de [D-32] y [D-34], por equipos. Y el cliente tiene que deducir cuál es «la última jornada jugada», que no es la que el servidor llama en curso | Descartada |
| **(b) Un resumen en cada competición de la inscripción** | Campos nuevos en `TeamRegistrationCompetition`, resueltos al leer `listSeasonRegistrations` | **Elegida** |
| (c) Una operación nueva que lo junte | Una operación más (86), y la portada pide dos cosas sobre los mismos equipos | Descartada |

**Decisión: (b).** Cada `TeamRegistrationCompetition` suma **el resumen del equipo en esa competición**: su puesto
y su racha en la última clasificación que tiene, el último partido jugado y el próximo por jugar, cada uno con su
rival y el puesto de este. **Fijado en la mini-fase del catálogo** (R5.4 del plan de la rebanada 5): el campo
`summary`, un `TeamCompetitionSummary` con `position`, `form`, `lastMatch` y `nextMatch` (los dos con la forma de
`MatchResponse`, para no inventar otra forma de un partido) y `nextOpponentPosition`.

1. **Se calcula al leer, no se guarda**: la posición y la racha son las de la fila del equipo en la tabla guardada
   ([D-15], [D-34]), y los partidos, los de `Match`. Es una proyección, como el nombre en [D-32].
2. **«La última clasificación» la decide el servidor**: la de la jornada más alta que tiene tabla. Así la web no
   deduce nada de `isCurrent`, que señala la primera por jugar.
3. **Viaja también en `getTeamRegistration`**, que tiene la misma forma que cada elemento de la lista ([D-102]).
   Se acepta para no tener dos formas de lo mismo; la ficha del equipo lo recibe y no lo usa.
4. **Cada parte es nula si no hay dato**: sin tabla, ni puesto ni racha; sin partidos jugados, sin último; con la
   temporada acabada, sin próximo. La competición sigue en la lista.
5. **El puesto del rival es el que tiene al llegar al partido** (decisión 5 del plan R5): en el último, el de
   antes de jugarlo (`previousPosition` de su fila, como en [D-112]); en el próximo, el de la última
   clasificación, porque los partidos sin jugar no traen fila (`MatchTeam.standing` nulo). Es lo único del resumen
   que la web no podría sacar de los partidos del equipo.
6. **La jornada de descanso** ([D-105]) no cuenta como último partido; si la siguiente jornada es de descanso, el
   próximo es ese descanso, el partido contra el ficticio, para que la web pinte «Descansa». Sin puesto del rival.

**Lo que se asume a cambio.**

- **`listSeasonRegistrations` lee más tablas** (clasificación y partidos) por cada competición. Estimado de 28 ms a
  menos de 100 ms; **medido en R5.5** con una copia del club del desarrollador y el servidor de depuración: 327 ms
  leyendo todos los partidos de cada competición y las tablas de todas sus jornadas, y **97 ms** leyendo solo los
  partidos del equipo y solo la última tabla (`StandingRowRepository.latest`). El tiempo no era de Postgres
  (menos de 1 ms por consulta) sino de convertir las filas.
- **Un dato repetido**: el puesto y la racha del equipo salen aquí y en `GET /standings`; el último y el próximo
  partido, aquí y en `GET /matches`. Proyecciones, no se guardan dos veces.
- **Cambia una respuesta que ya existe**, sumando campos: no rompe a ningún cliente. El único hoy es la web.

**Enmienda** a la descripción de `TeamRegistrationCompetition` en el catálogo (R5.4), y a §5.1 y §5.2 del LLD.

### D-114 · La racha cuenta jornadas, no partidos: el descanso entra en ella

**Lo que lo obligó a decidirse** (2026-11-13, al revisar con el desarrollador los escenarios de la portada de la
rebanada 5, R5.3). La racha ([D-34]) son los últimos 5 partidos **jugados** del equipo, y el descanso de un grupo
impar ([D-105]) es un partido sin marcador, así que no entra: si el equipo descansó en la jornada 28, la racha llega
como 29, 27, 26, 25, 24. La web pinta el número de cada jornada para que el orden se lea solo ([DW-23]), y ese
hueco lo estropea.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Como está: el descanso no entra | Un hueco en los números | Descartada por el desarrollador |
| **(b) El descanso entra en la racha, con un valor propio** | `MatchOutcome` suma `descanso`; el cálculo reconoce el partido de descanso | **Elegida** |
| (c) La web lo deduce del hueco | Sin cambio en el servidor | Descartada: un hueco también puede ser un partido aplazado, y se pintaría como descanso |

**Decisión: (b).**

1. **La racha son las últimas 5 jornadas del equipo**, no sus últimos 5 partidos: una jornada de descanso es una
   de las cinco, con `outcome: descanso`. Las jornadas sin jugar (un aplazado) siguen fuera.
2. **Vale en todas partes donde viaja la racha**: en la clasificación (`StandingResponse.form`) y en el resumen de
   la portada ([D-113]). Las dos pantallas dicen lo mismo.
3. **El servidor reconoce el descanso en un solo sitio: una marca en el partido** (`matches.is_rest_day`, decidido
   con el desarrollador el 2026-11-13, en R5.5). La escribe la ingesta con lo que dice el adaptador al leer el
   calendario (`FederationMatch.isRestDay`), y la leen la racha y el resumen. Descartadas una marca en el equipo
   ficticio, porque la pregunta es si **el partido** es un descanso, y reconocerlo por el nombre «(No asignado)»,
   que metería una costumbre de la RFFM en el núcleo ([D-97], [D-105]): si la RFFM cambia el texto, la racha
   dejaría de ver los descansos sin que nada avise. **La marca es volátil**: la fuente la dice en cada pasada, y así
   los descansos guardados antes se marcan en la pasada siguiente de su competición, sin relleno en la migración
   (que no tiene adaptador que pregunte). **Y es una condición para integrar un conector nuevo** (lo pidió el
   desarrollador): todo adaptador tiene que marcar el descanso de su federación, o la racha no lo verá; está en la
   guía de alta de federaciones (§3.2 y la promesa 8).
4. **El último y el próximo partido no cambian** ([D-113], punto 6): el último es el último jugado de verdad.

**Lo que se asume a cambio.**

- **Un valor nuevo en una lista cerrada que ya se usa**: la web es el único cliente y se cambia a la vez.
- **Un equipo de un grupo impar enseña menos partidos en su racha**: cuatro resultados y un descanso, en vez de
  cinco resultados. Es lo que pasó en esas cinco jornadas.

**Enmienda** a [D-34] (la racha), a la descripción de `MatchOutcome` y de `form` en el catálogo (R5.4), y a §4.5 y
§5.1 del LLD.

### D-115 · Las fotos se guardan, mientras no haya Supabase, en una carpeta del disco detrás de un puerto

**Lo que lo obligó a decidirse** (2026-11-14, al abrir la rebanada 6, Plantilla, con el desarrollador). La foto
del jugador es una clave del almacén de ficheros, no una URL ([D-35]), y el almacén decidido para producción es
**Supabase Storage** (ADR del backend, punto 2). Pero en desarrollo no hay nada de Supabase: el servidor corre en
el Mac (`swift run` y `launchd`) y Docker solo levanta Postgres. Ni los escudos se guardan todavía ([D-19]): el
servidor devuelve su enlace vacío a la espera de ese almacén. Subir fotos (`uploadPlayerPhoto`) necesita uno ya.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) Una carpeta del disco**, elegida en la configuración | Nada que instalar; cada base con su carpeta | **Elegida** |
| (b) Supabase Storage de verdad, ya | Cuenta y claves ya; los escenarios dependen de internet; fotos de menores en la nube antes de desplegar | Descartada |
| (c) MinIO en Docker, que habla S3 como Supabase Storage | La pieza valdría casi tal cual para Supabase; un contenedor y una librería de S3 más | Descartada: más piezas para un ahorro que llega en la rebanada 16 |

**Decisión: (a).**

1. **El almacén es un puerto de la capa de Aplicación** (guardar, leer y borrar un fichero por su clave), y la
   carpeta del disco es su adaptador. Supabase Storage será otro adaptador del mismo puerto, al desplegar (rebanada
   16); nada fuera del adaptador cambia.
   **En el Mac, `backend/fotos/`** sin grabar, o la de `PHOTOS_DIR` (R6.8, 2026-11-16; sin fotos de verdad).
   **El adaptador vive en una pieza propia del servidor, `Storage`** (R6.8, 2026-11-16), aparte de la del saneado
   ([D-116]): cambian por motivos distintos.
2. **La carpeta se elige en la configuración del servidor**, como la base de datos: la del desarrollador, la de
   los escenarios (`tfm_test`) y la de cada prueba son distintas, y las fotos de una no se mezclan con las de otra.
3. **La clave lleva el club delante**, como el *schema* ([D-35]: el fichero se borra con el tenant), y **es nueva
   en cada subida** (enmienda de la R6.4: decía que salía del `playerId`). Desde [D-122] una foto puede ser de
   varias filas y de su perfil, y subir otra a la fila de una temporada pasada cambiaría la de la que está en curso;
   el fichero viejo se borra cuando ya no lo usa nadie.
4. **El escudo del club usará el mismo almacén** cuando le toque ([D-19]).

**Lo que se asume a cambio.**

- **La pieza de Supabase se escribe y se prueba en la rebanada 16**, no ahora.
- **Las fotos de la carpeta no van en las copias de la base**: quien copie la base para probar se lleva las claves
  sin los ficheros, y la ficha enseñará las iniciales.

### D-116 · La foto se sanea con dos librerías escritas en Swift: se abre, se gira, se reduce y se vuelve a guardar

**Lo que lo obligó a decidirse** (2026-11-14, rebanada 6). La API sanea la foto antes de guardarla ([D-35]):
comprueba que es de verdad un JPEG o un PNG, la guarda como JPEG, la reduce y le quita lo que lleva dentro (la
ubicación, en la foto de un menor). Tiene que hacerlo igual en el Mac del desarrollador y en el contenedor Ubuntu
de producción, que hoy no instala ninguna herramienta de imágenes; lo que solo hay en Mac (`sips`, las librerías de
Apple) no vale.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Llamar a ImageMagick | Un programa aparte en el Mac y en el contenedor; su historial con ficheros preparados a mala fe obliga a limitarlo por reglas, que alguna vez se han saltado | Descartada |
| (b) libvips | Instalarla en los dos sitios, y sin una forma cuidada de usarla desde Swift | Descartada |
| **(c) `swift-jpeg` y `swift-png`**, escritas en Swift | Dentro del servidor, sin instalar nada; solo entienden JPEG y PNG | **Elegida** |

**Decisión: (c).**

1. **La foto se abre hasta sus puntos de color y se vuelve a guardar como JPEG**: lo que llevaba dentro (la
   ubicación, el modelo del móvil) no pasa, porque no se copia nada más que los puntos.
2. **Antes se gira** según la nota de orientación del móvil (la etiqueta *Orientation* de EXIF), que el servidor
   lee él mismo: si se quitara sin girar, la foto saldría tumbada.
3. **Se reduce** a un tamaño máximo, con un código propio de pocas líneas: **800 puntos en el lado largo**
   (decidido en la R6.8, 2026-11-16; la ficha la enseña a 240 × 320, y una pantalla de Mac pide el doble). Un solo
   tamaño, que también usa la fila de la plantilla; la foto más pequeña no se agranda.
   **Se guarda con calidad 75** (misma fecha), en la escala de 0 a 100 de los programas de fotos: unos 43 KB.
   **Y antes de abrirla, un tope de 30 millones de puntos** (misma fecha), leídos en su cabecera: el tope de 5 MB
   mide el fichero, no la imagen, y un PNG de 1,2 MB con 20.000 × 20.000 puntos costó 35 s y 1,9 GB al abrirlo. Se
   responde **413**, como al pasar de 5 MB.
4. **Se comprueba al empezar `R6.8`**, con una foto de verdad del móvil del desarrollador: cuánto tarda, que sale
   derecha y que no le queda nada dentro. Si es lenta o falla, se vuelve a esta decisión y se elige (a).
   **Comprobado (2026-11-16)** con una foto HEIC de un iPhone (5712 × 4284, orientación 6, con ubicación), pasada
   a JPEG sin quitarle nada: sale derecha en las ocho orientaciones, como la gira Apple, y sin ubicación ni datos
   del móvil. **Un hallazgo**: el paso de la librería que junta los colores a tamaño completo tardaba 11 s en
   12 megapíxeles; **lo hace código nuestro** a la vez que reduce, y la foto entera queda en unos 2 s.
5. **Antes de añadirlas se mira su licencia** en el repositorio: un registro da Apache 2.0 y otro MPL 2.0.
   **Mirada en la R6.8**: Apache 2.0 las dos (`swift-jpeg` 2.1.0, `swift-png` 4.5.2) y las dos que traen consigo.

**Lo que se asume a cambio.**

- **Dos dependencias de un único autor**, poco usadas. Quedan detrás del puerto de saneado, así que cambiarlas es
  cambiar una pieza: **`Imaging`**, la única del servidor que las ve (R6.8, 2026-11-16).
- **El giro y la reducción son código nuestro**, con sus pruebas.

### D-117 · La foto llega a la web por un enlace firmado de una hora; con la carpeta del disco, lo firma y lo sirve nuestro servidor

**Lo que lo obligó a decidirse** (2026-11-14, rebanada 6). `PlayerResponse.photoUrl` es un enlace firmado y de vida
corta ([D-35]), y su plazo estaba abierto (LLD §9, punto 7). Con Supabase Storage, el enlace lo hace Supabase; con
la carpeta del disco ([D-115]) no hay nadie que lo haga. Y la forma importa: con el inicio de sesión (rebanada 16)
la web manda su permiso en una cabecera (el JWT de Supabase Auth, LLD §2.3), y una imagen puesta en la página no
puede mandarla: el navegador la pide solo. La firma hace de permiso dentro del propio enlace.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| **(a) Un enlace firmado que caduca, hecho por nuestro servidor**, y una ruta que entrega el fichero si la firma vale | Igual que Supabase: la web pone la imagen y ya está; una clave secreta para firmar | **Elegida** |
| (b) Una ruta sin firma, `GET /players/{id}/photo` | Lo más simple hoy; en la R16, o queda abierta a cualquiera o la web pide cada foto con su permiso y la monta ella | Descartada |
| (c) La foto dentro de la respuesta, como texto | Cerca de 2 MB por plantilla de 25 | Descartada |

**Decisión: (a).**

1. **El puerto del almacén ([D-115]) también da el enlace de una clave.** La carpeta del disco da uno a una ruta de
   nuestro servidor, con la hora en que caduca y una firma hecha con una clave secreta de la configuración; la
   ruta comprueba las dos cosas antes de leer el fichero. Supabase, en la rebanada 16, dará el suyo.
2. **El enlace dura una hora y se hace nuevo en cada lectura** del jugador o de la plantilla. Cierra el punto 7 de
   la §9 del LLD, también para los escudos ([D-19]).
3. **La ruta que entrega el fichero entra en el catálogo**, para que el censo la vea como a las demás. **Es la
   operación 86** (cerrado en la R6.4, 2026-11-15): `getPlayerPhotoFile`, `GET /player-photos/{clave}`, con la hora
   en que caduca y la firma. Por la clave del fichero, no por el jugador: una foto puede ser de la fila y del perfil
   ([D-122]). Una firma que no vale o caducada, 404, como una foto que no existe: no dice qué claves hay. Su
   descripción dice que solo existe con el almacén en disco; en la rebanada 16 desaparece. Descartado dejarla
   aparte, sin contar: el censo tendría que saltársela. La misma forma servirá para los escudos.
4. **La web no distingue los dos almacenes**: usa `photoUrl` tal cual.
5. **El enlace empieza por un prefijo de la configuración** (`PHOTOS_URL_PREFIX`, por defecto `/api`; R6.9,
   2026-11-16): la web pide al servidor por su recepcionista, que pasa lo que empieza por `/api` y deja el club en
   la dirección. Así la web lo usa tal cual (punto 4) sin que el servidor sepa su puerto.
6. **La ruta lleva solo el fichero** (`<código>.jpg`) **y el club sale de la dirección** (R6.9, misma fecha): la
   clave entera lleva una barra, que en un trozo de ruta habría que escribir `%2F`. La firma es de la clave entera,
   con su club, así que el enlace de un club en la dirección de otro da 404.
7. **La clave secreta es `PHOTOS_SIGNING_KEY` si está, y si no, una al azar al arrancar** (R6.9, misma fecha),
   sin guardarla: al relanzar, los enlaces de antes caducan como al pasar la hora. La firma, HMAC-SHA256.
8. **Los fallos de la subida llevan códigos de imagen** (R6.9, misma fecha): `NOT_AN_IMAGE` (400), `IMAGE_TOO_LARGE`
   (413, por peso o por puntos) y `UNSUPPORTED_IMAGE_TYPE` (415), para que el escudo los use tal cual.

**Lo que se asume a cambio.**

- **Una clave secreta más** en la configuración del servidor.
- **Una página abierta más de una hora** deja de cargar la foto si la vuelve a pedir, y enseña las iniciales hasta
  recargar.
- **El navegador no guarda la foto entre lecturas**: cada enlace nuevo es otra dirección. Con fotos reducidas
  ([D-116]) y unos 25 jugadores, se acepta.

### D-118 · El dorsal de la plantilla es opcional, y no se repite entre los que lo tienen

**Lo que lo obligó a decidirse** (2026-11-14, rebanada 6). El catálogo pedía a todo jugador un dorsal del 1 al 99,
sin repetir en su equipo y temporada (§3.5, [D-36]). Pero en la federación **el dorsal es de cada partido**: el acta
de la RFFM lo trae junto a cada jugador de ese partido ([Anexo RFFM §F.10]), y nada obliga a un club a
llevar dorsales fijos toda la temporada. El producto es para cualquier club (lo pidió el desarrollador: «tiene que
ser universal»), no solo para los que los fijan.

| Opción | Qué implica | Veredicto |
|--------|-------------|-----------|
| (a) Obligatorio y sin repetir, como estaba | Un equipo sin dorsales fijos tendría que inventárselos | Descartada |
| **(b) Opcional, y sin repetir entre los que lo tienen** | Un cambio en el catálogo; decir dónde van en la lista los que no tienen | **Elegida** |

**Decisión: (b).**

1. **`shirtNumber` pasa a ser anulable** en el alta, la corrección y la respuesta: del 1 al 99, o nulo.
2. **Dos jugadores del mismo equipo y temporada no pueden tener el mismo número** (409, como antes). Los que no
   tienen no chocan entre sí: el índice único sigue siendo parcial, solo entre los no borrados, y Postgres no
   compara nulos. El 409 lleva solo su código, **`SHIRT_NUMBER_TAKEN`** (R6.4): quién tiene el dorsal lo busca la
   web en la plantilla que ya pinta, como la vista previa del enganche ([D-110]); el *Problem* no cambia ni lleva
   el nombre de un menor.
3. **El orden de la plantilla**: por dorsal, y después los que no tienen, por nombre.
4. **El dorsal del acta no se toca con este**: el de cada partido lo manda la federación y no lo controlamos; se
   guardará con el partido (rebanada 7), sin comprobarlo contra el de la plantilla ni contra los demás.

**Lo que se asume a cambio.**

- **El dorsal de la plantilla es «el que suele llevar»**, no el de cada partido.
- **La pantalla tiene que pintar un jugador sin número**, donde el boceto pone siempre uno.

**Enmienda** a [D-36] (el índice parcial sigue, ahora sobre una columna que admite nulos), a la descripción de
`shirtNumber` y del orden de `listPlayers` en el catálogo (R6.4), y a §3.2, §3.5, §5.1 y §5.2 del LLD.

### D-119 · El jugador tiene un perfil que dura entre temporadas: nombre y año de nacimiento

**Lo que lo obligó a decidirse** (2026-11-14, rebanada 6, al revisar el camino de la ficha del jugador). [D-05]
eligió una fila por jugador, equipo y temporada, **sin nada que una las filas** del mismo chaval, y asumió que «no hay
identidad "persona" estable entre filas». El desarrollador lo reabrió: **un jugador no es efímero como una
competición**; su nombre y su nacimiento son datos de una persona que sigue de un año a otro.

**Decisión** (cada punto, revisado con el desarrollador uno a uno):

1. **Dos tablas, y las dos se crean ya**: el **perfil** del jugador, que dura, y el **jugador en una temporada** (la
   fila de [D-05]), con una clave ajena al perfil. El alta en la plantilla escribe en las dos a la vez. Descartado
   crear solo la fila con una columna de «código de jugador» que aún no apunta a nada: habría un código por fila, y
   el año siguiente tocaría mover datos.
2. **El reparto**: en el perfil, el **nombre** y el **año de nacimiento**; en la fila de la temporada, el equipo, la
   temporada, el dorsal ([D-118]), la demarcación y la foto ([D-35]), que cambian cada año.
3. **Del nacimiento, solo el año, opcional.** Es un dato de un menor, y se guarda solo lo que hace falta (ADR,
   requisito 7, RGPD): en fútbol base la categoría sale del año. No se comprueba contra la categoría del equipo: un
   chaval puede jugar en una superior. Descartadas la fecha completa (lo que más identifica a un menor, para nada
   que el sistema use) y no guardar nada.
4. **Los nombres en el catálogo: `Player` sigue siendo la fila de la temporada**, y el perfil es una pieza nueva,
   `PlayerProfile`. Las 7 operaciones y sus rutas no cambian; `PlayerResponse` suma `profileId` y el año de
   nacimiento, y el nombre se lee del perfil. Lo que ya apunta a `playerId` (ausencias, convocatorias, tarjetas y
   goles) sigue apuntando a la fila: cuenta para el equipo con el que se hizo. Descartado copiar a `Team` y su
   inscripción ([D-102]): cambiaría las 7 operaciones y el significado de `playerId`, y un jugador puede tener dos
   filas en la misma temporada ([D-37]).
5. **Corregir el nombre desde una fila corrige el del perfil**, en todas sus temporadas. **La corrección manda la
   ficha entera** (`PUT`, R6.6, elegido por el desarrollador): con una parcial, el código generado no distinguía
   «no lo cambio» de «déjalo vacío». Lo que no llega o llega vacío queda vacío; el año solo, si el perfil no tenía.
   Descartado marcar aparte qué se vacía: dos formas de decir algo del mismo campo.
6. **El perfil no tiene operaciones propias en esta versión.** Elegir un perfil que ya existe al dar de alta (para
   seguir al año siguiente) llega con la versión siguiente, con su pantalla (`/jugadores/:id`, con el código del
   perfil) o con el alta en bloque (LLD §9, punto 8).
7. **Dar de baja una fila no toca el perfil**: la fila solo se esconde ([D-36]) y se puede recuperar, así que su
   perfil tiene que seguir ahí. Quedan perfiles sin ninguna fila visible, que esta versión no enseña. Descartado
   esconder el perfil con su última fila: más reglas, y esconder no es borrar.
8. **El purgado de una temporada ([D-24], rebanada 11) borra también los perfiles que se queden sin ninguna fila**
   en ninguna temporada: si no, el nombre y el año de nacimiento de un menor seguirían en la base.
9. **El código del jugador en la federación** (`codjugador` del acta, [Anexo RFFM §F.10]) **es informativo**: nunca
   sirve para que el sistema funcione, tampoco para casar jugadores. **Enmendado por [D-126]** (2026-11-22): el
   perfil lo guarda, opcional, y el conector casa primero por él.

**Lo que se asume a cambio.**

- **Una tabla más**, y un alta que escribe en dos.
- **Perfiles sin filas visibles** hasta el purgado. La versión siguiente puede avisar de ellos y ofrecer borrarlos
  (lo apuntó el desarrollador, sin desarrollarlo).

**Enmienda** a [D-05], a la descripción de `PlayerResponse`, `CreatePlayerRequest` y `UpdatePlayerRequest` en el
catálogo (R6.4), y a §3.1, §3.2, §3.5, §4.6, §5.1 y §5.2 del LLD.

### D-120 · La plantilla se sincroniza con la federación, si la publica: solo añade, y cada fila dice si está federado

**Lo que lo obligó a decidirse** (2026-11-14, rebanada 6, al revisar la maqueta de la plantilla vacía). El catálogo
daba por hecho que «la federación no publica plantillas de fútbol base» (`createPlayer`, [D-21]). **La RFFM sí**: su
ficha de equipo (`https://www.rffm.es/fichaequipo/<código del equipo>`) lleva, en el mismo `__NEXT_DATA__` que ya lee
el adaptador, por cada jugador **solo su código y su nombre**, como «APELLIDOS, NOMBRE» en mayúsculas; ni dorsal, ni
demarcación, ni nacimiento (medido con dos equipos del desarrollador, 46 jugadores). Trae también técnicos y
delegados, para la rebanada 15. **La RFFM no deja leer la página desde otra web** (sin `Access-Control-Allow-Origin`).

**Decisión** (cada punto, revisado con el desarrollador uno a uno):

1. **Una capacidad nueva de la federación**, `federationProvidesTeamRoster`, en el catálogo de federaciones del
   Dominio, como `federationProvidesScorers` ([D-48]): si es `false`, la web no ofrece el botón. La RFFM, `true`.
2. **La hace el servidor, al pulsar «Sincronizar con la Federación»** en la plantilla, como el `/preview` del
   enganche: una operación nueva. No el navegador (no puede leer la página), y **no la ingesta de cada semana**: la
   plantilla es del club, y la ingesta pisaría lo que corrige.
3. **Solo añade**: da de alta a quien no esté en la plantilla de ese equipo y temporada; **no corrige ni da de baja a
   nadie**, y **no vuelve a crear a quien el club dio de baja** ([D-36]) aunque la federación lo siga listando,
   **ni añade a quien el club tiene en otro equipo de la temporada** (enmienda del 2026-11-15, [D-121]). Se puede
   pulsar siempre, y al acabar dice qué ha hecho («18 añadidos · 4 ya estaban · 1 dado de baja en el club · 1 en
   otro equipo · 2 sin año · 1 con nombre repetido · 1 con un nombre que no vale»).
4. **Casa con los perfiles del club ([D-119]) por el nombre exacto, sin contar tildes**, ya como «NOMBRE
   APELLIDOS»: con uno, ese; con ninguno, perfil nuevo; con varios, perfil nuevo, y lo dice. Nunca por parecido: unir
   a dos chavales distintos es peor que un duplicado, que se une después. El código de la federación no sirve para
   casar: es informativo ([D-119], punto 9). **Enmendado por [D-126]** (2026-11-22): casa el conector, primero por
   el código y, si no hay, por el nombre con estas mismas reglas. **«El mismo nombre»**: igual en mayúsculas, con un espacio entre palabras
   y sin tildes ni diéresis; **la eñe cuenta como letra distinta** (enmienda del 2026-11-15). El buscador del alta sí
   encuentra «Muñoz» al escribir «munoz»: ayuda a encontrar, no compara.
5. **Cada fila de la plantilla dice si está federado**: **«Federado»** si la última sincronización lo listó, **«No
   federado»** si no (el caso más probable: el club lo pone en el equipo antes de que la federación lo tenga), y
   vacío mientras esa plantilla no se ha sincronizado nunca o si la federación no publica plantillas. Tres campos,
   que escribe cada sincronización: en la **inscripción del equipo** (`team_registrations`, la que tiene el código de
   la federación que se usó), **la última sincronización de la plantilla**, en una columna propia
   (`roster_synced_at`), no en `updated_at`, que cambia con cualquier guardado de la inscripción; y en **la fila del jugador**, **federado o
   no**, guardado (calcularlo obligaría a mirar dos tablas), y **la última vez que la federación lo listó**. La baja
   sigue siendo del club. Descartado sacar la fecha de la plantilla de las de sus jugadores: si la federación no
   lista a nadie, se quedaría antigua. En el catálogo (R6.4), `PlayerResponse` lleva **`federated`** (`true`, `false` o
   `null`, que es «nunca sincronizada») y **`lastListedAt`** (fecha o `null`); descartados tres valores con nombre,
   una lista cerrada más para un sí o un no. **El alta a mano después de una sincronización pone `false`**: la
   federación aún no lo tiene; antes de la primera, `null`.
6. **El nombre se guarda siempre en mayúsculas** (también a mano), y la web lo formatea al pintarlo; la carga solo da
   la vuelta por la coma. Valga de donde venga: espacios limpios, solo letras, espacio, guion y apóstrofo, **al menos
   dos palabras**, hasta 120. **Un nombre de la federación que no vale no se añade**, y el resumen lo nombra para que
   el club lo dé de alta a mano (enmienda del 2026-11-15). Lo comprueba el dominio, y en el alta y la corrección un nombre que no vale es
   un **422 `INVALID_VALUE`** con el detalle `fullName: <motivo>` (R6.4); el catálogo solo pide de 1 a 120.
7. **La demarcación pasa a ser opcional**, como el dorsal ([D-118]): la federación no la da, y ponerle a todos la
   misma sería un dato inventado que parece verdad.
8. **El año de nacimiento es obligatorio en el alta a mano y la carga no lo pide** (enmienda al punto 3 de [D-119]):
   el perfil casado ya lo tiene, y el nuevo queda sin él, a la vista, para que el club lo rellene. Descartado pedir un
   año para todos: acierta en la cantera, pero no en juvenil ni en senior.
9. **El alta a mano elige el jugador** con un buscador mientras se escribe (desde 3 letras, hasta 10, sin tildes ni
   mayúsculas, palabra a palabra): uno que ya existe, o uno nuevo. **Una operación nueva para buscar perfiles**, y el
   alta acepta un `profileId` (422 si no existe en el club) o el nombre y el año (enmienda al punto 6 de [D-119]).
   En el catálogo son **dos esquemas cerrados**, y el alta exige exactamente uno (R6.4): «con perfil» o «jugador
   nuevo», los dos con el dorsal y la demarcación opcionales; las dos cosas a la vez, o ninguna, 400. Como el alta
   de una competición (por dirección o por campos). Descartado un esquema con todo opcional: la regla no se vería.
   **La búsqueda filtra en el servidor** (R6.4): `GET /player-profiles?q=&teamId=&seasonId=`, los tres
   obligatorios (`q` desde 3 letras; con menos, 400). Quita a los de esa plantilla, y cada uno lleva su perfil
   entero, su última plantilla (la fila no borrada más reciente, o `null`) y `otherTeamThisSeason` (el equipo, o
   `null`). Descartado buscar solo por `q` y filtrar en la web: de los 10, enseñaría menos de los que hay.
10. **La sincronización contesta al momento** (R6.4): `POST /teams/{teamId}/registrations/{seasonId}/roster-sync`,
   colgada de la inscripción, que tiene el código de la federación y la fecha. Un 200 con el resumen: `syncedAt`;
   cuántos se añadieron, ya estaban, no tienen año y estaban dados de baja; y, con nombre, los de nombre repetido,
   los de otro equipo (con su equipo) y los de nombre que no vale (como lo escribe la federación). Errores: 404 sin
   equipo; 422 con la temporada archivada, si la federación no publica plantillas o si el equipo no está enganchado;
   502 y 504, como el enganche. Descartado un 202 a la cola, como la ingesta: una operación más y un resumen que
   guardar, por una página de 25 jugadores. **La fecha se lee en la inscripción**: `TeamRegistrationResponse`
   gana `rosterSyncedAt` (o `null`), que la ficha del equipo ya pide; descartado devolverla con `listPlayers`, que
   dejaría de ser una lista.

**Lo que se asume a cambio.**

- **Duplicados cuando un nombre tecleado no casa** con el de la federación: se ven y se dan de baja; unirlos, con las
  pantallas del perfil.
- **Dos operaciones más** que las 7 de la rebanada: buscar perfiles y sincronizar la plantilla.
- **Perfiles sin año y filas sin demarcación** tras la primera sincronización.

**Enmienda** a [D-21] en lo que dice de plantillas, a [D-119] (puntos 3 y 6), a la descripción de `PlayerPosition`,
`CreatePlayerRequest`, `UpdatePlayerRequest` y `PlayerResponse` en el catálogo (R6.4), al anexo de la RFFM (la ficha
de equipo) y a §3.2, §3.7, §5.1, §5.2 y §5.6 del LLD.

**Enmienda del 2026-11-17 (R6.14, decisión 1): solo en la temporada en curso.** Lo medido al empezar el servidor
de la sincronización: el código de la federación que guarda cada inscripción es el de su ficha de equipo
(`fichaequipo/<código>`), y **la ficha no dice de qué temporada es** (ninguno de los 33 campos del equipo). Es la
plantilla de hoy, así que sincronizar una temporada pasada metería a los de hoy sin un solo error, el riesgo de
[D-84]. Se sincroniza solo en la temporada en curso: fuera de ella, **422 `SEASON_NOT_CURRENT`** (la archivada
sigue con `SEASON_ARCHIVED`), y la web no enseña el botón. En una futura, la plantilla se hace a mano. Descartado
dejarlo en cualquier temporada sin archivar, como decía el punto 10. Y con ella, la decisión 4 de R6.14: **la
temporada pasada, como la archivada, se ve pero no se cambia**; lo hará el servidor en R6.17.

### D-121 · Un jugador, una plantilla por temporada: para cambiarlo de equipo, baja en uno y alta en el otro

**Lo que lo obligó a decidirse** (2026-11-15, rebanada 6, al revisar los escenarios del alta). [D-37] daba por bueno
que un jugador que sube de equipo a mitad de temporada tuviera una fila nueva en el equipo nuevo, sin decir qué
pasaba con la vieja; y el buscador del alta ([D-120], punto 9) ofrecía a los de otros equipos de la misma temporada.
El desarrollador lo corrigió: **en el club, un jugador está en una sola plantilla por temporada**.

**Decisión.**

1. **Una sola fila no borrada por perfil ([D-119]) y temporada**: un índice único parcial, como el del dorsal
   ([D-118]).
2. **El alta de quien ya tiene fila en otro equipo de la temporada, 409**, y dice en qué equipo está. El buscador lo
   enseña, pero no deja elegirlo. El 409 lleva solo su código, **`PLAYER_ALREADY_IN_ROSTER`** (R6.4): el equipo ya
   lo ha dicho el buscador, y la web lo saca de ahí.
3. **Cambiarlo de equipo son dos pasos: baja en el viejo y alta en el nuevo.** La fila dada de baja solo se esconde
   ([D-36]): sus goles y tarjetas siguen contando para el equipo con que los hizo, que es lo que pedía [D-37].
4. **La sincronización ([D-120]) no añade a quien el club tiene en otro equipo** de la temporada; el resumen lo dice.

| Opción | Por qué se descarta |
|--------|---------------------|
| Dos filas activas a la vez ([D-37] tal cual) | En el club no pasa; y un jugador saldría en dos plantillas |
| Nunca dos filas, ni dada de baja | Obligaría a mover la fila de equipo, y sus goles pasados contarían para el otro ([D-37]) |

**Lo que no cambia.** En un partido puede jugar uno de otro equipo del club (de una categoría o una división
inferior): eso es del acta (rebanada 7), no de la plantilla; apuntado en el plan del backoffice.

**Enmienda** a [D-37] (el traslado) y a [D-120] (punto 9, el buscador); y a §3.2 y §5.2 del LLD (R6.4).

### D-122 · El perfil guarda el último dorsal, la última demarcación y la última foto, como ayuda: se copian al guardar una fila

**Lo que lo obligó a decidirse** (2026-11-15, rebanada 6, al revisar los escenarios del alta; lo propuso el
desarrollador). Con el perfil de [D-119], elegir un jugador que ya existe obligaba a teclear otra vez su dorsal y
su demarcación cada temporada, y a subir otra vez su foto.

**Decisión.**

1. **El perfil guarda, además del nombre y el año, el último dorsal, la última demarcación y la última foto.** Son
   una ayuda, **no mandan**: lo que vale es la fila de la plantilla, y no importa que el perfil esté perfectamente
   al día.
2. **Al elegir un perfil en el alta, el diálogo trae los tres**, y se pueden cambiar.
3. **Guardar una fila los copia al perfil**: el alta, corregir y poner o quitar la foto, en cualquier temporada. Lo
   vacío también se copia.
4. **La sincronización ([D-120]) los copia del perfil a la fila** del jugador que casa; **si el dorsal ya lo tiene
   otro de la plantilla ([D-118]), se deja vacío**, y el entrenador lo cambia después.
5. **La búsqueda de perfiles devuelve el registro entero**: nombre, año, dorsal, demarcación y foto.
6. **La foto también va en el perfil**, aunque es lo más delicado de un menor: cada club la usará a su manera, y el
   sistema es para todos. Sigue saneada ([D-35]) y firmada ([D-117]); se borra con el perfil, en el purgado (R11),
   cuando se queda sin filas.

| Opción para qué pone al día el perfil | Por qué se descarta |
|--------|---------------------|
| Solo si la fila es la de la temporada más reciente | Una regla más, para un dato que no tiene que ser exacto |
| Solo el alta | El perfil se quedaría con lo de antes de corregir |

**Lo que se asume a cambio.** La foto de un menor dura lo que dure su perfil, no solo su temporada; y una foto puede
estar a la vez en la fila y en el perfil, así que el fichero solo se borra cuando ya no lo usa ninguno de los dos
(se concreta en `R6.6`).

**Corregido en la R6.9** (2026-11-16): **dar de alta con un perfil que ya existe empieza la fila con la foto del
perfil**, como hace la sincronización (punto 4). El alta no lleva foto, que se sube aparte ([D-35]), y copiar al
perfil la de una fila vacía (punto 3) le borraba la que tenía: desde la R6.6, sin notarse mientras no había fotos.
Si en el diálogo se quita o se cambia, la web llama después a quitar o subir la foto. Un jugador nuevo empieza sin.

**Enmienda** a [D-119] (lo que guarda el perfil) y a [D-120] (lo que trae la sincronización); y a §3.2, §5.2 y §5.6
del LLD (R6.4).

### D-123 · La sincronización pone las tildes y las eñes que quita la RFFM, con un diccionario de nombres y apellidos en castellano

**Lo que lo obligó a decidirse** (2026-11-17, rebanada 6, al sincronizar de verdad en R6.16; lo propuso el
desarrollador). La RFFM escribe la mayoría de los nombres sin tildes ni eñes, aunque las lleven: «FERNANDEZ PEREZ,
JORGE». En su base, de 51 perfiles sincronizados, uno con tilde o eñe, y 26 palabras acabadas en «-EZ» sin ella. La
web pinta lo que hay («Jorge Fernandez Perez»), y el club tendría que corregirlos uno a uno. **Se trata de dejar
las menos correcciones posibles.**

**Decisión.**

1. **Un diccionario de nombres y apellidos escritos en castellano**, solo con las palabras que llevan tilde, eñe o
   diéresis («FERNÁNDEZ», «MUÑOZ», «JESÚS», «GÜELL»); la forma sin marcas con que se busca se saca de cada una.
   **Lo escribe Claude y lo revisa el desarrollador**: unos 300 a 400, los más frecuentes en España, medido antes
   cuánto cubre en la base del desarrollador. Con dos formas, **la castellana**: «Jesus» no existe en castellano,
   es «Jesús»; igual «Román», «Martín» y «Muñoz». Las pocas que existen de las dos maneras («Díez» y «Diez»), una a
   una con el desarrollador.
2. **Solo para los nombres que llegan de la federación** ([D-120]), en la sincronización: cada palabra se busca sin
   mirar tildes ni eñes, y si está, se guarda como en el diccionario; si no, como llega. **Lo que teclea el club no
   se toca**, en el alta ni al corregir: un «Jesus» que sea así se queda así.
3. **Una migración para los perfiles que ya están guardados**, solo los que **la federación ha publicado alguna
   vez** (alguna fila con `last_listed_at`): su nombre es el de la federación, salvo tildes. Sin ella, un «MUNOZ»
   guardado antes no casaría con el «MUÑOZ» que da el diccionario («el mismo nombre» distingue la eñe, [D-120]
   punto 4), y saldría repetido.
4. **«El mismo nombre» no cambia**: se compara después de pasar por el diccionario.

| Opción | Por qué se descarta |
|--------|---------------------|
| No hacer nada: el club corrige los nombres | Decenas de correcciones el primer año de cada club |
| El diccionario también para lo que teclea el club | El club no podría escribir un nombre fuera de la lista tal como es |
| Migrar todos los perfiles | Cambiaría también los nombres que tecleó el club |
| Partir de las listas del INE | Por lo que se sabe, sin tildes: habría que ponerlas a mano igual (sin comprobar) |
| Una regla («-EZ» lleva tilde) | No sirve para Martín, Jesús o Muñoz, y falla en las excepciones |

**Lo que se asume a cambio.** Una palabra que no está en el diccionario se queda sin tilde, y el club la corrige;
el diccionario se amplía con lo que vaya saliendo. Un «Jesus» tecleado a mano que después publica la federación
queda «Jesús» con la migración. Y una palabra con dos formas válidas puede quedar con la que no es.

**Revisada la lista** (2026-11-18, R6.17): 297 palabras. De las que existen de las dos maneras, entran Díez,
Sáez, Martí, Mía y Éric, y se quedan fuera Saiz, Zoe e Iker. En la base del desarrollador arregla 34 de sus 50
perfiles publicados. La migración es la 24ª (`SpellPublishedNamesInCastilian`).

**Enmienda** a [D-120] (lo que guarda la sincronización). Se hace en `R6.17`.

**Enmienda (2026-11-19, al cerrar `R6.18`): la lista, en un fichero que se cambia en caliente.** Salió al ver que
«IÑIGO» estaba sin tilde en la I, y es «ÍÑIGO» (esdrújula): corregir una palabra no debe obligar a recompilar ni a
relanzar el servidor. Decidido con el desarrollador, una a una:

1. **Dónde vive la lista**: en **un fichero de texto** del servidor, una palabra por línea, que la sincronización
   lee **cada vez que sincroniza**; la siguiente sincronización ya usa lo cambiado. Sigue en el repositorio, y cada
   cambio pasa por un PR, con sus pruebas (cada palabra con su marca, ninguna repetida). Leerlo cada vez no cuesta:
   unas 300 líneas, y se sincroniza a mano, equipo a equipo. Descartados: una tabla en la base, común a los clubes
   (se cambia con SQL también en internet, pero sin historial ni revisión, y es una tabla más); y leerlo al arrancar
   vigilando si cambia (lo mismo, con más piezas). **Para R16**: con el servidor en internet, cambiarlo pide acceso a
   sus ficheros; si hace falta sin desplegar, se pasa entonces a la tabla.
2. **Dónde y cuándo**: en una rama nueva del servidor, `feature/r6-plantilla-backend-4`, tras fusionar la de `R6.18`;
   es el paso **`R6.19`** del plan R6. Con él, «ÍÑIGO» con tilde (y en los nombres inventados de los escenarios).

Lo ya guardado no cambia al tocar la lista: un «IÑIGO» guardado y un «ÍÑIGO» nuevo son «el mismo nombre», así que no
salen repetidos. En la base del desarrollador no hay ninguno (contado el 2026-11-19).

**Cómo es el fichero** (2026-11-19, al empezar `R6.19`), decidido una a una con el desarrollador:

3. **`backend/diccionario-nombres.txt`**, una palabra por línea, en mayúsculas y con su marca; con líneas vacías y
   comentarios con `#` (texto plano: el JSON no admite comentarios). El servidor lo busca en `NAMES_DICTIONARY_FILE`
   y, si no está, en la carpeta desde la que se lanza.
4. **Nunca para la sincronización.** Una línea mala se salta y se usan las demás (de una palabra dos veces, la
   primera); si falta el fichero, se sincroniza sin diccionario. El resumen lo dice en los dos casos: la respuesta
   de `syncTeamRoster` gana el dato, y la web lo pinta. Propuesto por el desarrollador, frente a no sincronizar, a
   sincronizar sin avisar o a usar la última lista buena.
5. **La migración 24ª lee el mismo fichero**, de la misma manera. Ya corrió en la base del desarrollador; en un club
   nuevo no encuentra perfiles; y en R16 los datos se copiarán ya arreglados.

### D-124 · Los nombres se ordenan en español, y lo hace la base

**Lo que lo obligó a decidirse** (2026-11-16, al construir la pestaña Plantilla, decisión 5 de R6.11; decidido
el 2026-11-18, decisión 1 de R6.17). La plantilla se ordenaba en Swift (`<`) y el buscador de perfiles en la base
(`ORDER BY`), los dos por el número de cada letra: «ÁLVARO», «ÑAKO» y «ÓSCAR» iban detrás de «ZAPATA».

**Decisión.**

1. **Por nombre, en español**: la tilde junto a su letra, y la eñe detrás de la ene («ÁLVARO · NUÑO · NURIA · ÑAKO
   · ÓSCAR · ZAPATA»).
2. **Lo hace la base**, con la ordenación española de Postgres (`es-ES-x-icu`), en la plantilla y en el buscador.
   La plantilla pasa a ordenarse en la consulta: por dorsal, y los que no tienen, al final por nombre ([D-118]).
3. **Medido** que el Postgres de desarrollo (16, con ICU) la trae. **Para R16**: comprobar que el de Supabase también.

| Opción | Por qué se descarta |
|--------|---------------------|
| La plantilla, en Swift con una comparación en español | Sin comprobar que en Linux compare en español; y dos reglas, en Swift y en la base, que tendrían que coincidir |
| Que la web reordene | Cada cliente repetiría la regla |

**Lo que se asume a cambio.** El orden depende de que la base tenga ICU; una base sin él daría un error al
consultar, no un orden malo en silencio.

**Enmienda** a [D-118] (el orden de la plantilla). Se hace en `R6.17`.

### D-125 · El acta de la federación la carga la ingesta, sola, para los partidos del club: solo añade lo que la web no ha tocado

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 1 del plan R7). [D-57] dejó el acta solo para el
estado del partido, con dos bloqueos para leer el resto. Medido en las **91 actas** de los partidos jugados de los
equipos del desarrollador (recuentos, sin nombres):

- **Los códigos ya se han visto.** Gol: `100` normal (503), `101` penalti (16), `102` en propia puerta (5), que sale
  en la lista del equipo del que lo marca; leído así, el marcador cuadra en 90 de 91. Tarjeta: `100` amarilla (199),
  `101` roja (12); la doble amarilla son dos `100`, la segunda con `segunda_amarilla = "1"` (5, siempre con la
  primera): en el modelo, una roja con `is_second_yellow` ([D-45]).
- **Casar por el nombre, como la plantilla** ([D-120]): 391 de 432 jugadores (90 %) casan con la plantilla de su
  equipo (3 equipos con plantilla, 24 actas).
- Trae el dorsal de todos (432/432), titular o suplente, los cambios con su minuto (49) y el minuto de cada gol. No
  trae asistencia, zona, lado, parte del cuerpo ni la falta directa.

**Decisión** (el desarrollador, 2026-11-22): **automática**. La carga la hace **la ingesta**, para los partidos
en los que juega un equipo propio, y **solo escribe lo que la web no ha modificado**, como la plantilla. Si al
diseñarla no se ve clara, la alternativa aceptada para empezar es **cargarla la primera vez que se abre el acta**
en la web. **Lo que lee la federación va en su adaptador** (como `fetchTeamRoster`): pedir el acta y traducirla;
**escribir, en un caso de uso** de la aplicación, como `SyncTeamRoster`. Casar a los jugadores, en el conector
([D-126]).

**Por revisar en las decisiones siguientes del plan R7:** el código del jugador en la federación (hoy no se
guarda, [D-119] punto 9); qué pasa con el jugador que no casa y con el acta que llega antes que la plantilla; cómo
se sabe qué ha tocado la web; y si se calculan los minutos.

| Opción | Por qué se descarta |
|--------|---------------------|
| Todo a mano | El club teclearía lo que la federación ya publica |
| Un botón «Cargar desde la Federación», como la plantilla | El desarrollador lo quiere sin que nadie tenga que pulsar |

**Lo que se asume a cambio.** Una petición más por partido del club, no por partido del grupo ([D-57]), y un
segundo escritor en `Goal`, `Card` y `Appearance`: la frontera pasa a ser por fila, la que la web no ha tocado.

**Enmienda** a [D-57] (el acta, solo para el estado).

**Enmendada por [D-133]** (2026-11-22): el acta se carga una vez, cuando la federación la cierra, y en la
convocatoria manda el acta; las tarjetas y los goles del club se respetan.

### D-126 · El perfil guarda el código del jugador en la federación, opcional, y casar es del conector

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 9 del plan R7). Con el acta cargada sola
([D-125]), casar mal deja un gol o una tarjeta a nombre de otro chaval. Medido, sin nombres, comparando la ficha de
equipo de la RFFM con las actas de los equipos del desarrollador:

- **El código es el mismo en la ficha y en el acta**: en las 631 coincidencias de código coincide también el nombre.
- **Dura entre temporadas**: de los 42 jugadores de las actas de 2025/26, 36 siguen hoy en alguna ficha del club con
  el mismo código.
- **Por el código casan 631 de 665** apariciones de esta temporada (95 %); los 34 restantes son 7 jugadores de un
  equipo que no están en ninguna ficha enganchada del club (bajas, o de un equipo del club sin enganchar). **Por el
  nombre, 391 de 432** (90 %); de los 41 que no, 7 sí tienen su código en la ficha: el club corrigió el nombre.
- La ficha solo enseña la temporada en curso: las actas de temporadas pasadas solo casan por un código ya guardado,
  o por el nombre.

**Decisión** (el desarrollador, 2026-11-22):

1. **El código de la federación existe en nuestra base, opcional, en el perfil del jugador** ([D-119]), porque es de
   la persona y dura entre temporadas. No se repite dentro de un club. La web no lo enseña.
2. **Casar es responsabilidad del conector** de cada federación: cada una sabe qué es lo mejor que publica. La RFFM
   casa **primero por su código** y, si no lo hay, **por el nombre exacto** con las reglas de [D-120] (punto 4); una
   federación sin código, solo por el nombre.
3. **El conector no lee la base.** La aplicación le pasa nuestra lista (identificador, nombre y código si lo hay); el
   conector devuelve las parejas («el suyo con este código → nuestro jugador») y los que no ha casado. **Todo se
   escribe con nuestro identificador**, en el caso de uso, y al casar por el nombre a uno sin código se le guarda el
   suyo para la próxima vez.
4. **La sincronización de la plantilla usa el mismo casado**: las reglas del nombre se mudan de la aplicación al
   conector, escritas una vez. Los perfiles que ya hay cogen su código en la próxima sincronización, sin tocar datos
   a mano.

| Opción | Por qué se descarta |
|--------|---------------------|
| No guardarlo y casar por el nombre | 1 de cada 10 no casa, y cada nombre corregido por el club rompe el casado |
| Guardarlo en la fila de cada temporada | El código es de la persona: habría que copiarlo cada año |
| Que case la aplicación, igual para todas las federaciones | Tendría que saber qué publica cada una |
| Que el conector lea nuestros jugadores de la base | Tendría dos trabajos, y probarlo pediría base además de la federación falsa |

**Lo que se asume a cambio.** El conector deja de ser solo un traductor: también aplica una regla nuestra, la de
cuándo el jugador de la federación y el nuestro son la misma persona.

**Enmienda** a [D-119] (punto 9, el código informativo) y a [D-120] (punto 4, dónde se casa).

**Precisada al construirla** (2026-11-25, `R7.12`): **un perfil nuestro que ya tiene otro código no casa por el
nombre** con un jugador publicado que trae el suyo: son dos personas que se llaman igual, y juntarlas pondría los
goles de uno a nombre del otro. Sin código publicado, el nombre basta, como antes. Las reglas están en
`FederationPlayerMatching` (por código y luego por nombre, para la RFFM; solo por nombre, para la federación sin
código), y el conector elige la suya. La aplicación le pasa los nombres ya vueltos y con las tildes del castellano
([D-123]), porque el diccionario es suyo; el conector solo compara. Corregir el nombre de un jugador no le borra el
código.

### D-127 · La carga del acta completa la plantilla: la sincroniza si nadie lo hizo, y da de alta a quien juega sin estar

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 10 del plan R7). Con el acta cargada sola
([D-125]) y casada por el código ([D-126]), medido en las 37 actas de esta temporada de los equipos del
desarrollador: en 27 están todos en la ficha de su equipo; en 10, no, **7 jugadores** que la federación pone en el
acta sin listarlos en la ficha (un fallo suyo, comprobado por el desarrollador). Y de los 9 equipos del club, solo 3
tenían plantilla en el sistema.

**Decisión** (el desarrollador, 2026-11-22):

1. **El club tiene hasta el primer partido de liga para sincronizar la plantilla** con el botón ([D-120]). Si no lo
   ha hecho, **la ingesta la sincroniza con la primera acta**: la misma sincronización, que solo añade.
2. **El jugador del acta que no está en ninguna plantilla del club esa temporada se da de alta** en la del equipo
   del acta, como la sincronización: si juega, tiene los papeles en regla. Con su perfil si casa, o uno nuevo, sin
   año.
3. **El que el club dio de baja en ese equipo, también**: si ha jugado, no está de baja. Al revés que la
   sincronización, que respeta la baja ([D-120], punto 3).
4. **El que está en la plantilla de otro equipo del club no se da de alta aquí**: sus cifras no pueden mezclarse
   con las del otro equipo: cada apunte guarda el equipo con el que jugó ([D-128]).

| Opción | Por qué se descarta |
|--------|---------------------|
| Que el acta espere a que el club sincronice | En 6 de los 9 equipos no cargaría |
| Saltarse lo del jugador que no casa | No llegaría nunca |
| Dejarlo pendiente hasta que el club lo dé de alta | La federación ya dice que puede jugar |
| Respetar la baja del club | Si ha jugado, la baja está mal |

**Lo que se asume a cambio.** La ingesta escribe en la plantilla, que era solo del club y del botón, y puede deshacer
una baja.

**Enmienda** a [D-120] (punto 2, la sincronización solo con el botón; punto 3, la baja que se respeta).

### D-128 · Cada apunte del acta guarda el equipo con el que jugó; el jugador sigue con una plantilla por temporada

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 3 del plan R7). Un equipo puede llevar a un
partido a un jugador de otro equipo del club, de una categoría o división inferior (plan del backoffice, nota bajo
§4). `Appearance` y `Card` no guardan el equipo: sale de la fila del jugador ([D-05], [D-28]), así que ese partido
contaría para el equipo de su plantilla y **las cifras de los dos equipos se descuadrarían** (lo vio el
desarrollador). `Goal` no tiene el problema: el equipo que marca sale del partido ([D-04], [D-54]).

**Decisión** (el desarrollador, 2026-11-22):

1. **`Appearance` y `Card` guardan el equipo con el que jugó** el jugador, uno de los dos del partido. Las cifras de
   un equipo se cuentan por ese equipo, no por la plantilla del jugador.
2. **El jugador sigue con una sola plantilla por temporada** ([D-121]).
3. **Las reglas cambian**: «el equipo del jugador disputa el partido» pasa a ser «**el equipo del apunte disputa el
   partido, y el jugador es del club en esa temporada**». En `Goal`, el goleador y el asistente, del club y de esa
   temporada, en vez de «del equipo que marca» ([D-52]; en propia puerta, del que encaja, como antes).
4. **La plantilla enseña sus refuerzos, de solo lectura**: al final de la página, los jugadores de otros equipos del
   club que han jugado con este, con su equipo y su participación, leídos de las actas.

| Opción | Por qué se descarta |
|--------|---------------------|
| Que cuente para el equipo de su plantilla | Descuadra las cifras de los dos equipos |
| Varias plantillas por jugador, una principal y las demás de refuerzo | Deshace [D-121] y cambia el dorsal, la sincronización, la baja y la ficha del jugador; los refuerzos se sacan de las actas sin una segunda plantilla |

**Lo que se asume a cambio.** El equipo de un apunte se guarda aunque casi siempre coincide con el de la plantilla:
es el caso raro el que lo pide.

**Enmienda** a [D-05] (el equipo se alcanza por el jugador) y a [D-52] (a qué equipo pertenece el goleador).

**Precisada en `R7.4`** (2026-11-24): **el equipo es obligatorio** al apuntar una convocatoria o una tarjeta
(`teamId`), y no se deduce de la plantilla: en un partido entre dos equipos del club, solo así se sabe cuál es. El
servidor comprueba que ese equipo juegue el partido (422 si no). Lo mandan la web, que es el equipo de la página del
acta, y la carga del acta.

**Precisada en `R7.4`** (2026-11-24, punto 4): **los refuerzos, con una operación nueva** (la 89), que los trae ya
contados para un equipo y una temporada: de cada uno, su equipo, en cuántas actas del equipo está, en cuántas jugó y
en cuántas fue convocado sin minutos, y su último partido. Cuenta el servidor, como el resto de las agregaciones
(§3.4); la web no pide todas las convocatorias de la temporada para contarlas ella.

### D-129 · El dorsal del acta se guarda en la convocatoria, no en la plantilla

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 2 del plan R7). El plan R6 dejó apuntado que el
dorsal del acta lo manda la federación y va con el partido, no con la plantilla. El acta de la RFFM lo trae para
todos los jugadores (432 de 432 en las actas medidas, [D-125]).

**Decisión** (el desarrollador, 2026-11-22). **`Appearance` gana el dorsal, opcional** (1 a 99, como [D-118]): la
carga del acta lo pone y la web lo puede apuntar o corregir. **La plantilla no se toca.**

| Opción | Por qué se descarta |
|--------|---------------------|
| Rellenar también el dorsal de la plantilla si no lo tiene | El del acta puede cambiar de un partido a otro o ser el de un refuerzo ([D-128]), y chocaría con el dorsal que no se repite en el equipo ([D-118]) |

**Lo que se asume a cambio.** Un jugador puede tener un dorsal en la plantilla y otro en el acta; la web enseña en
cada sitio el suyo.

**Precisada en `R7.3`** (P10, 2026-11-23): en la R7 **la web no apunta ni corrige el dorsal** de la convocatoria; lo
enseña, el del acta o, sin acta, el de la plantilla. El servidor lo admite igual, para cuando haga falta.

### D-130 · Qué partidos tienen acta y hasta cuándo se lee de la federación: tres situaciones

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 8 del plan R7). Con el acta cargada sola
([D-125]) había que decir de qué partidos y hasta cuándo, y qué puede apuntar el club en cada momento.

**Decisión** (el desarrollador, 2026-11-22):

1. **Partidos entre dos rivales y jornadas de descanso: sin acta.** La web no los enlaza ni tiene página para ellos,
   y el servidor no acepta apuntes suyos (lo que no es del club no se detalla, §3.7).
2. **Partido jugado con el acta de la federación cerrada y cargada entera: la ingesta ya no la lee**, porque no va a
   cambiar. **El club la sigue completando** en la web: el desglose y lo que la federación no publica.
3. **Todos los demás, haya empezado o no** (por jugar, en juego, aplazado, suspendido): **la ingesta trae todo** lo
   que publique la federación, en cada pasada, y el club apunta todo.
4. **La temporada pasada**, como la situación 2. **La archivada, solo lectura**, como todo lo archivado.

| Opción | Por qué se descarta |
|--------|---------------------|
| Por estados: antes del partido solo la convocatoria; goles y tarjetas, solo jugado | La federación los trae cuando los tiene, y el club también puede apuntarlos |
| El acta cerrada, de solo lectura para todos | El club no podría apuntar el desglose, que es para lo que existe la web |

**Lo que se asume a cambio.** Cada pasada de la ingesta pide el acta de todos los partidos del club que no están
cerrados y cargados, también los que faltan por jugar; si la federación no publica nada antes del partido, la
petición no trae nada. Si cuesta demasiado, se acota al diseñar la carga.

**Enmendada por [D-133]** (2026-11-22): la ingesta no trae «en cada pasada, lo que haya»; carga el acta una vez,
cuando la federación la cierra. Y antes de la hora de comienzo, la web solo apunta la convocatoria.

### D-131 · Los códigos del acta de la RFFM, a nuestros tipos: el gol normal, sin tipo

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 7 del plan R7). [D-57] no podía cargar el acta
sin conocer los códigos; [D-125] los midió en 91 actas. Falta decir qué se guarda con cada uno.

**Decisión** (el desarrollador, 2026-11-22, el punto 1):

1. **Gol `100` («normal»): sin tipo de jugada** (`play_type` nulo). Puede ser de jugada o de falta, y la RFFM no lo
   distingue; **el club lo ve vacío y lo elige** en el acta.
2. Gol `101`: `penalti`. Gol `102`: `en_propia_puerta`, que la RFFM pone en la lista del equipo del que lo marca, así
   que en nuestro modelo marca el otro equipo ([D-52]).
3. Tarjeta `100`: `amarilla`. Tarjeta `101`: `roja`. **La doble amarilla** (dos `100`, la segunda con
   `segunda_amarilla = "1"`): **una** `roja` con `is_second_yellow` ([D-45]), y la primera amarilla no se guarda
   aparte, porque las que causan una roja no acumulan ([D-10]).
4. **Un código que no sea ninguno de estos** no se adivina: ese apunte no se carga y la pasada lo cuenta.

| Opción | Por qué se descarta |
|--------|---------------------|
| El gol normal, como «de jugada» | Parecería un dato seguro sin serlo |

**Lo que se asume a cambio.** Casi todos los goles llegan sin tipo (503 de 524 en lo medido) hasta que el club lo
apunta: la R10 contará «sin clasificar» mientras tanto.

### D-132 · Los minutos del acta no se calculan; un quinto estado de la convocatoria, «Convocado sin minutos»

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 12 del plan R7). Para cargar la convocatoria del
acta ([D-125]) hay que decir quién jugó y cuánto. Medido en las 91 actas: **81 sin ningún cambio** apuntado (49 en
total), cuando en fútbol base siempre los hay; de 11 a 14 titulares; y el campo `participacion`, marcado sin regla
(594 titulares con «1» y 463 con «0»; actas con todos a «1», con todos a «0» y mezcladas).

**Decisión** (el desarrollador, 2026-11-22):

1. **Los minutos no se calculan** con los cambios: saldrían números falsos. Siguen siendo del club y opcionales;
   nulo es «jugó, no sé cuánto» ([D-14]). La carga del acta no los escribe.
2. **«Jugado»: los titulares y los que entran en un cambio.** `participacion` no se lee.
3. **Los demás suplentes, en un estado nuevo, `convocado_sin_minutos`**, rotulado **«Convocado sin minutos»**: estuvo
   en el acta y no consta que jugara. El club lo cambia a «jugado» si salió. **Quinto valor de
   `Appearance.status`** (enmienda a [D-41]): `jugado, convocado_sin_minutos, baja_medica, sancionado, no_convocado`.
   Como `no_convocado`, **no admite minutos** ([D-42]).

| Opción | Por qué se descarta |
|--------|---------------------|
| Todos los del acta, «jugado» | El suplente que no salió contaría como jugado |
| Los demás suplentes, sin convocatoria | Desaparecerían del acta suplentes que la federación sí lista |

**Lo que se asume a cambio.** Como casi no hay cambios apuntados, casi todos los suplentes llegan como «Convocado
sin minutos» hasta que el club los revisa; la R10 los contará aparte de los que jugaron.

**Enmienda** a [D-41] (los cuatro estados de la convocatoria).

**Enmendada por [D-147]** (2026-11-29, mini-fase «Mejora del acta»): en las competiciones cuya federación apunta
todos los cambios (las que tienen línea en el fichero de duraciones, [D-145] y [D-146]), la carga calcula los
minutos, y mandan sobre los del club.

### D-133 · El acta se carga una vez, cuando la federación la cierra; en la convocatoria manda el acta

**Lo que lo obligó a decidirse** (2026-11-22, rebanada 7, decisión 11 del plan R7). [D-130] hacía leer el acta en
cada pasada hasta cerrarla, y con eso había que saber qué apuntes había tocado el club. El desarrollador lo
simplificó: **el acta es un único acto en el tiempo**, la federación no la publica por partes y las revisiones son
muy escasas. Medido: la página del acta existe antes del partido, con **`acta_cerrada = 0`** y sin jugadores ni
marcador (el próximo partido del club); con **`1`**, firmada y entera (los 5 del fin de semana y las 91 de [D-125]).

**Decisión** (el desarrollador, 2026-11-22):

1. **Cuándo se pregunta**: en cada pasada, por los partidos del club cuya fecha y hora de comienzo han pasado y que no
   tienen el acta cargada; sin hora, el final del día. La pasada del sábado por la noche carga los del sábado.
2. **Cuándo se carga**: **solo con `acta_cerrada = 1`**. Con `0`, nada, aunque exista la página o el partido esté en
   juego (`partido_en_juego`); se vuelve a preguntar. **Si la federación falla o tarda, lo mismo**: nada, ni a medias,
   y el partido no queda marcado (`R7.3`, P8, 2026-11-23).
3. **Una vez**: el partido queda marcado como cargado, con la fecha, y no se vuelve a leer. Una revisión de la
   federación la corrige el club a mano.
4. **Antes de la hora de comienzo, la web solo apunta la convocatoria**, con su estado previsto
   (`convocado_sin_minutos`, [D-132]; `no_convocado`, `baja_medica`, `sancionado`; `jugado`, no). Servirá más adelante
   para la mensajería con jugadores y padres. Goles y tarjetas, desde la hora de comienzo.
5. **En la carga, en la convocatoria manda el acta**: la de antes del partido era una previsión. A quien trae, le pone
   su estado y su dorsal (los minutos del club no se tocan), o lo crea; a quien no trae, lo deja. **Tarjetas y goles
   del club se respetan**: si ya está el mismo (tarjeta: jugador y tipo; gol: equipo, goleador y minuto), no se crea
   otro.

| Opción | Por qué se descarta |
|--------|---------------------|
| Leerla en cada pasada hasta cerrarla, y que cada apunte recuerde si vino de la federación y si el club lo cambió | La federación no la publica por partes: con una sola carga basta la marca del partido |
| Cargarla en cuanto la página existe | Existe antes del partido, vacía |
| Que en la convocatoria gane lo del club | Antes del partido es una previsión; el acta es lo que pasó |

**Lo que se asume a cambio.** Una revisión de la federación no llega sola. Y un gol puede quedar repetido si el club
y la federación ponen minutos distintos; lo borra el club.

**Enmienda** a [D-125] (el acta en cada pasada, solo lo que la web no ha tocado) y a [D-130] (punto 3).

**Enmendada por [D-137]** (2026-11-24): cada gol y cada tarjeta recuerdan si vinieron del acta, y los del club
se siguen borrando con el acta cargada.

**Enmendada por [D-134]** (2026-11-23): antes del partido no hay estado `no_convocado` (sin fila lo es); con el
acta cargada el club puede corregir la convocatoria; y el partido guarda una copia de la convocatoria del acta, lo
que esta entrada descartaba para cada apunte.

**Enmienda al punto 5** (2026-11-27, `R7.20`, el desarrollador): **la carga no rebaja un «Jugado» del club**. Si el
club tenía a un jugador «Jugado» y el acta lo trae como suplente sin cambio, se queda «Jugado», con sus minutos y el
dorsal del acta; la copia del acta lo guarda como lo trajo, y la diferencia lleva la marca «Cambiado por el club»
([D-134], punto 4). En las actas sin cambios apuntados (las de cadete, por ejemplo) el suplente que jugó sale así, y
el club sabe más que el acta. A cambio, el «Jugado» que el club puso por error a quien no jugó ya no lo corrige la
carga: queda a la vista con la marca, y el club lo anula. Lo que queda pendiente, sin decidir: los minutos oficiales
de las actas con los cambios apuntados (la duración por categoría y federación, y cómo se sabe qué actas los traen),
que cambiaría [D-132].

**Enmendada por [D-164]** (2026-12-06, fase «Acta en directo»), en el punto 4: todo se apunta **desde dos horas antes**
de la hora de comienzo, también «Jugado», los goles y las tarjetas. **Y por [D-167]**, en el punto 5: un gol del club
es el mismo que uno del acta con el minuto a ±3 como mucho, y en los del rival sin mirar el goleador.

### D-134 · La convocatoria: sin fila es «no convocado»; «Convocado» y «Convocado sin minutos», un solo estado

**Lo que lo obligó a decidirse** (2026-11-22 y 23, rebanada 7, decisión 5 del plan R7, sobre una maqueta). La
pantalla del acta enseña la plantilla entera, cada jugador con su estado, y apunta en bloque. Había que decir qué es
el jugador sin fila, qué estados se pueden apuntar en cada momento y si lo que trae el acta se puede corregir.

**Decisión** (el desarrollador):

1. **Sin fila, «no convocado».** [D-41] separaba «sin apuntar» de «no convocado» para que un club que se salta
   jornadas no acumulara «no convocado» sin decidirlo. Con el acta cargada sola ([D-125]), **las jornadas jugadas
   tienen siempre convocatoria**, y antes del partido nadie apunta a quien no va. **El valor `no_convocado`
   desaparece** de `Appearance.status`: quedan `convocado_sin_minutos, jugado, baja_medica, sancionado`.
2. **«Convocado» y «Convocado sin minutos» son el mismo valor**, `convocado_sin_minutos` ([D-132]): la web lo rotula
   «Convocado» antes de la hora de comienzo y «Convocado sin minutos» después.
3. **Qué pasa a qué**, que valida el servidor (422 si no): antes de la hora de comienzo, se crea con
   `convocado_sin_minutos`, `baja_medica` o `sancionado`, y anular es borrar la fila. Después, además,
   `convocado_sin_minutos` ↔ `jugado`. Cambiar entre `baja_medica`, `sancionado` y los otros dos es anular y volver
   a apuntar. **Antes de la hora de comienzo, el servidor rechaza también un gol o una tarjeta** (422, con un mensaje
   que lo dice; `R7.3`, P3): la regla vale para cualquier cliente, no solo para la web. **Pasar de `jugado` a
   `convocado_sin_minutos` borra los minutos** (`R7.3`, P4): anular es «no jugó», y el estado nuevo no los admite
   ([D-42]); rechazarlo obligaría a vaciarlos antes. **Los minutos van de 1 a 120** (422 si no; `R7.3`, P9): con 0
   no ha jugado, y 120 cubre la prórroga; vacío sigue siendo «jugó, no sé cuánto» ([D-14]).
4. **Con el acta cargada, la convocatoria se corrige igual**: en categorías inferiores el árbitro no apunta todos los
   cambios. La web lo avisa con un recuadro fijo y marca cada fila que no coincide con el acta («Cambiado por el
   club»). **El partido guarda la convocatoria del acta tal como llegó** (una columna en `matches`: cada jugador con
   el estado que trajo), escrita una vez, en la carga; la respuesta del acta dice, en cada fila y en cada jugador
   que el acta traía y ya no tiene fila, si coincide con ella.

| Opción | Por qué se descarta |
|--------|---------------------|
| Seguir con [D-41]: sin fila es «sin apuntar» | Obliga a apuntar uno a uno a los que no van; con el acta cargada sola, no hay jornadas sin apuntar |
| Una ventana de confirmación a cada cambio en un acta cargada | El club la vería toda la temporada |
| Bloquear la convocatoria del acta | El acta de base no siempre trae los cambios |
| Que cada convocatoria guarde el estado que trajo el acta | Anular a uno del acta borraría su fila, y con ella la marca |
| Sin marca, solo el aviso | No se vería qué se cambió |

**Lo que se asume a cambio.** «No convocado» deja de distinguirse de «nadie lo apuntó» en un partido sin acta (los
de federaciones que no la publican, o los amistosos). La R10 cuenta los no convocados como la plantilla menos la
convocatoria, solo en partidos con convocatoria.

**Enmienda** a [D-41] y a [D-133] (punto 4, y la convocatoria cargada).

**Precisada en `R7.4`** (2026-11-24): **compara el servidor**, y la web solo pinta. Con el acta cargada, cada fila
de la convocatoria dice si ha cambiado respecto a la copia (otro estado, o un jugador que el acta no traía), y
`getMatch` trae la fecha de la carga y los jugadores que el acta traía y ya no tienen fila. Sin acta cargada, no hay
nada que comparar. Así la regla está en un solo sitio, también para la app.

**Enmienda** (2026-11-26, rebanada 7, `R7.16`, decisión 3; el desarrollador): **lo que trajo el acta no se quita, se
completa**, como en los goles y las tarjetas ([D-137]). El punto 4 lo dejaba corregir todo, porque el árbitro de
categorías inferiores no apunta todos los cambios; pero lo que falta son **cambios**, y un cambio solo añade «jugado»,
nunca lo quita. Medido en un acta de cadete (`5601639`): 11 titulares y 6 suplentes en un lado, 11 y 7 en el otro, y
ningún cambio. Así que, con el acta cargada, en un jugador que trae la copia del acta:

- **No se borra su fila** (422 `LOCKED_BY_MATCH_REPORT`).
- **No baja de como lo trajo**: el que trajo `jugado` no pasa a `convocado_sin_minutos` (422
  `LOCKED_BY_MATCH_REPORT`); el que trajo `convocado_sin_minutos` pasa a `jugado` y vuelve, que es completar y
  deshacer lo completado.
- **Sus minutos sí se escriben**: el acta no los trae ([D-132]).

Lo que apunta el club y el acta no traía se apunta, se cambia y se borra igual. **Cada convocatoria dice cómo la
trajo el acta** (`reportStatus`, nulo si no venía o el acta no está cargada), para que la web no ofrezca lo que el
servidor rechazaría. La marca «Cambiado por el club» sigue: ahora la llevan el suplente pasado a «Jugado» y lo que
apunta el club sin venir en el acta; los que el acta traía y ya no tienen fila (`removedFromReport`) solo pueden ser
de antes de esta enmienda.

| Opción | Por qué se descarta |
|--------|---------------------|
| Solo el `jugado` del acta, fijo; los suplentes del acta se pueden quitar | Dos reglas en la misma acta; el suplente que el acta trae estuvo en el banquillo |
| Todo se corrige, con la marca (el punto 4) | Deja quitar lo que la federación dice, que en el resto del acta no se toca |

### D-135 · El gol: dos lados, pie izquierdo y derecho, cinco tipos de jugada y un comentario

**Lo que lo obligó a decidirse** (2026-11-22 y 23, rebanada 7, decisión 5 del plan R7). Al ver el formulario del gol
en la maqueta, el desarrollador echó en falta datos que el club quiere apuntar y que el LLD §3.3 no tenía.

**Decisión** (el desarrollador):

1. **Dos lados** en vez de `side`: `attack_side` (por dónde viene la jugada) y `shot_side` (desde dónde se remata,
   no por dónde entra el balón), los dos `izquierda, centro, derecha`.
2. **`body_part`: `pie_izquierdo, pie_derecho, cabeza, otro`** (antes, `pie`).
3. **`play_type`: `juego_abierto, falta_directa, tras_falta, tras_corner, penalti, en_propia_puerta`**. La falta
   directa va a gol sin tocar nadie más; «tras una falta» y «tras un córner» son jugadas que nacen de ellos.
4. **Un comentario**, `comment`, texto libre y opcional: lo que no cabe en lo catalogado.
5. **En un penalti**: la zona no puede ser `fuera_area` y no hay `shot_side`; el servidor lo rechaza (422). Sí hay
   lado del ataque.
6. **Con el acta cargada**, lo que trae la federación no se cambia: equipo, goleador, minuto, y si fue penalti o en
   propia puerta ([D-131]); el gol no se borra. Lo demás, sí.
7. **Solo es obligatorio el equipo que marca** (`R7.3`, P5). La regla, del desarrollador: **nada puede ser
   obligatorio si la federación puede no traerlo**, porque lo que dice la federación no se rechaza.

| Opción | Por qué se descarta |
|--------|---------------------|
| La falta directa como zona, o como un dato aparte | Es una forma de jugada, como el penalti |
| Un solo lado | El ataque por la izquierda puede acabar en un remate desde el centro |

**Lo que se asume a cambio.** El gol normal de la RFFM llega sin tipo ([D-131]) y ahora con más tipos entre los que
elegir; la R10 cuenta «sin clasificar» mientras tanto.

**Enmendada por [D-152]** (2026-12-04, rebanada 10): `en_propia_puerta` sale de los tipos de jugada y pasa a la
marca `own_goal`.

### D-136 · La tarjeta lleva un comentario; las del rival no se apuntan

**Lo que lo obligó a decidirse** (2026-11-23, rebanada 7, decisión 5 del plan R7).

**Decisión** (el desarrollador):

1. **`Card.comment`**, texto libre y opcional: el motivo, lo que dijo el árbitro.
2. **La doble amarilla se rotula «Segunda amarilla»**, con dos cartulinas amarillas de icono, y no «roja por doble
   amarilla»: ya se sabe que es roja, y así no se confunde con amarilla y luego roja directa. En el modelo sigue
   siendo una `roja` con `is_second_yellow` ([D-45]).
3. **Las tarjetas del rival no se apuntan**: no cuentan para nada del club.
4. **Con el acta cargada**, jugador, minuto y tarjeta no se cambian, y no se borra; el comentario, sí.
5. **Obligatorios, solo el jugador y la tarjeta**; el minuto y el comentario, no (`R7.3`, P5): como en el gol, nada
   obligatorio que la federación pueda no traer.

**Lo que se asume a cambio.** Nada que contar de las tarjetas del rival, como hoy.

### D-137 · Cada gol y cada tarjeta recuerdan si vinieron del acta

**Lo que lo obligó a decidirse** (2026-11-24, rebanada 7, `R7.4`, al cruzar el contrato con las decisiones). Con el
acta cargada, lo que trae la federación no se cambia ni se borra ([D-135], punto 6; [D-136], punto 4), pero el
servidor no sabía qué gol o qué tarjeta lo había traído: [D-133] descartó que cada apunte recordara su origen. Y
[D-133] dice que un gol que el club y la federación apuntan con minutos distintos queda repetido y «lo borra el
club», cosa que el bloqueo no dejaba.

**Decisión** (el desarrollador, 2026-11-24):

1. **Cada gol y cada tarjeta guardan si vinieron del acta**, puesto por la carga y de solo lectura para la web. Lo
   que la carga encuentra ya apuntado por el club y lo da por el mismo ([D-133], punto 5) pasa a ser del acta, con
   su desglose y su comentario.
2. **En los del acta**, el servidor rechaza cambiar lo que trajo la federación y rechaza borrarlos (422).
3. **Los que apuntó el club se corrigen y se borran igual**, también con el acta cargada: así se quita el repetido.
4. **Con el acta cargada no se añaden goles ni tarjetas**, como hasta ahora.

| Opción | Por qué se descarta |
|--------|---------------------|
| Con el acta cargada, todo bloqueado, sin recordar nada | El gol repetido no se podría borrar nunca |

**Lo que se asume a cambio.** Un campo más en `Goal` y en `Card`, escrito solo por la carga.

**Enmienda** a [D-133] (punto 5, y lo descartado de que cada apunte recuerde su origen).

### D-138 · La carga del acta en la pasada: una cuarta pasada por competición, con su fila

**Lo que lo obligó a decidirse** (2026-11-25, rebanada 7, `R7.12`, al diseñar la carga, siete puntos revisados uno a
uno). [D-125] y [D-133] dicen
qué carga la ingesta y cuándo, pero no dónde va en el recorrido ni qué pasa si un acta falla. Hoy cada competición
hace tres pasadas —calendario, clasificación y goleadores—, cada una con su fila en `ingestion_runs`, y si una falla
la competición cuenta como fallida ([D-86]).

**Decisión** (el desarrollador, 2026-11-25):

1. **Una cuarta pasada por competición, «las actas»**, después de los goleadores, con **su propia fila** en
   `ingestion_runs` (un tipo nuevo, con su migración). **Cada acta se escribe en su propia transacción**: la que falla
   (la federación tarda o trae algo que no se lee) no se carga, se cuenta, y **no hace fallida la competición**; se
   vuelve a pedir en la pasada siguiente, sin marca ([D-133], punto 2).

2. **Qué temporadas: la en curso siempre; la pasada, solo cuando se pide su temporada** (`POST /ingestion-runs` con
   su `seasonId`), como el resto de la pasada. La archivada, nunca: es de solo lectura. La pasada no tiene plantillas
   ni se puede sincronizar (la ficha es la de hoy, decisión 1 de R6.14), así que sus jugadores entran por el alta del
   acta ([D-127], punto 2), casados por el código si su perfil lo tiene.
3. **Lo que apunta la pasada, como las otras tres**: cuatro contadores nuevos —actas cargadas, actas aún sin cerrar,
   actas que fallaron y jugadores dados de alta por el acta (los de la sincronización que hace la carga, [D-127] punto
   1, y los que no estaban en ninguna plantilla, punto 2)— y tres motivos nuevos de omitido —un gol o una tarjeta con
   un código desconocido ([D-131], punto 4), un jugador con un nombre que no se lee y un acta que no se pudo leer—,
   los tres con el código del acta. Cambia el contrato: el tipo de pasada nuevo, los contadores y los motivos.
4. **El jugador del acta con un nombre que no se lee** (sin coma, con dos, o que el dominio no acepta): si su código
   casa con un perfil, se usa ese perfil; si no, **no se da de alta** —un perfil necesita un nombre válido—, se queda
   sin convocatoria, su tarjeta no se carga (es de un jugador) y su gol se carga sin goleador. Se apunta como omitido,
   con el código del acta. Medido (2026-11-25): **ninguno** en las 1631 apariciones de jugadores del club en 95 actas.
5. **Lo del rival**: sus jugadores, nada (ni convocatoria ni alta); sus goles, sin goleador ([D-09]); sus tarjetas,
   nada ([D-136]). El gol en propia puerta de un jugador del rival es un gol del club sin goleador; el de un jugador
   del club, un gol del rival a nombre de nuestro jugador, que no le cuenta ([D-52]). Así los goles cargados de cada
   lado son el marcador del acta. Medido en 95 actas: 338 goles del club y 206 del rival, 124 tarjetas del club y 111
   del rival, y 5 en propia puerta (3 de jugadores del club, 2 del rival).
6. **El partido entre dos equipos del club** (2 de 95 actas): **se cargan los dos lados**, cada uno como del club,
   con los jugadores casados contra todos los del club y cada convocatoria y cada tarjeta con el equipo con el que
   jugó ([D-128]). **El gol en propia puerta va a nombre del jugador que lo mete**, del equipo que encaja ([D-52]), y
   no le cuenta como goleador: aquí no es un rival, así que no se queda sin nombre como en el punto 5. Si un equipo
   no tenía la plantilla sincronizada, se sincronizan los dos ([D-127], punto 1).
7. **Antes de cargar, el acta tiene que ser de ese partido**: sus dos códigos de equipo, los de nuestro local y
   nuestro visitante. Si no lo son, no se carga, se cuenta entre las que fallaron y se vuelve a pedir, como la pasada
   del calendario, que compara el nombre de la competición antes de escribir.

| Opción | Por qué se descarta |
|--------|---------------------|
| No cargar esa acta hasta que se arregle | Sería la única acta cerrada que no se carga entera, y nadie lo vería fuera de los omitidos |
| Solo los omitidos, sin contadores nuevos | Se vería lo que falló, pero no cuántas actas se cargaron |
| Sin fila propia, sumada a la del calendario | Mezcla dos cosas en una fila, y luego no se ve qué falló |
| Que un acta que falla haga fallida la competición | El calendario y la clasificación ya se escribieron bien; el acta se reintenta sola |
| Solo la temporada en curso | La pasada se quedaría sin actas, y el club puede completarla ([D-130]) |
| Siempre las dos | Preguntaría cada noche por una temporada que ya no cambia |

**Lo que se asume a cambio.** Una migración y un cambio de contrato (el tipo de pasada, cuatro contadores y tres
motivos); y una petición más por partido del club hasta que su acta se cierra.

**Precisada al construirla** (2026-11-25, `R7.12`), lo que las decisiones no decían y hubo que fijar:

- **Si la ficha del equipo no llega**, el acta se carga igual —sus jugadores entran por el alta del acta— y la
  plantilla queda sin sincronizar: se intenta con la siguiente acta de ese equipo ([D-127], punto 1). La ficha se pide
  fuera de la transacción, una vez por equipo y pasada.
- **«El mismo gol» del club** es el del mismo equipo, goleador y minuto ([D-133], punto 5). Al pasar a ser del acta
  ([D-137]) conserva su desglose y su comentario; el tipo, el de la federación si dice penalti o propia puerta, y si
  no, el del club.
- **«La misma tarjeta» del club** es la del mismo jugador y tipo; al pasar a ser del acta conserva su comentario, y el
  minuto y si es por doble amarilla son los del acta ([D-136], punto 4). **Si el club apuntó suelta la primera
  amarilla de una doble y el acta trae la roja por doble amarilla, la fila del club pasa a ser esa roja**: la primera
  amarilla no es una sanción aparte ([D-45], [D-131] punto 3), y dejar las dos sería lo que `LOOSE_YELLOW_EXISTS` no
  deja escribir a la web.
- **La convocatoria que el club apuntó con otro equipo** para el mismo jugador se rehace con el del acta: el equipo es
  identidad ([D-37]).
- **La pasada de actas corre en cada recorrido**, también en el que lanza el enganche de un equipo: al enganchar uno
  a mitad de temporada, sus actas ya cerradas se cargan en esa misma pasada.
- **La copia del acta y la marca se escriben al final**, en la misma transacción: si algo del acta falla, no queda ni
  la marca, y se vuelve a pedir.

---

### D-139 · Corregir una ausencia manda la ausencia entera (`PUT`), no un `PATCH`

**Lo que lo obligó a decidirse** (2026-11-28, rebanada 8, decisión 1 del plan R8). [D-40] reabre una baja cerrada
por error con el `null` explícito del `PATCH` (`{"actualReturnDate": null}`). Pero el código generado no distingue
un campo que no llega de uno que llega `null` (nota de [D-65]): los dos son «no lo cambio». Así no se podría ni
reabrir una baja ni quitar el alta estimada cuando deja de saberse. Es lo que ya pasó con el jugador (R6.6) y con el
gol y la tarjeta (R7.17a).

**Decisión** (el desarrollador): **`PUT /v1/absences/{id}` con la ausencia entera** —tipo, inicio, alta estimada y
alta real—, como el jugador, el gol y la tarjeta. Lo que no llega, o llega `null`, queda vacío; el tipo y el inicio
tienen que llegar. `playerId` sigue sin estar: la ausencia es de quien es ([D-37], [D-40]).

**Lo que [D-40] sigue diciendo**, intacto: dar de alta es escribir la fecha de alta real, sin un sub-recurso de
estado; **reabrir es mandarla con el alta real vacía**; y una ausencia apuntada por error se borra, no se cierra.

| Opción | Por qué se descarta |
|--------|---------------------|
| Un sub-recurso «reabrir» | Va contra el criterio de [D-40] (un sub-recurso orquesta, oculta o transporta, no escribe un valor), y no arregla vaciar el alta estimada |
| Mantener el `PATCH` y leer a mano el cuerpo, sin el código generado | La única operación fuera del generador, con más código que mantener y probar |
| **`PUT` con la ausencia entera** | **Elegida**: la misma forma que las otras tres correcciones |

**Lo que se asume a cambio.** La web manda siempre las cuatro cosas, también para cambiar solo una; con una
ausencia de cuatro campos, nada.

---

### D-140 · Las ausencias de una temporada pasada se completan; la que sigue abierta al cambiar de fila, a mano

**Lo que lo obligó a decidirse** (2026-11-28, rebanada 8, decisión 7 del plan R8). En la plantilla, una temporada
pasada se ve pero no se cambia (`SEASON_ENDED`, R6); en el acta, la pasada se completa (R7). El contrato de las
ausencias solo cerraba la archivada. Y una ausencia es de la fila del jugador ([D-28]), que cambia al pasar de
temporada o de equipo ([D-121]).

**Decisión** (el desarrollador):

1. **La archivada, nada** (`SEASON_ARCHIVED`); **la en curso y la futura, todo**.
2. **La pasada sin archivar se completa, como el acta**: apuntar lo que se olvidó, corregir, dar de alta y borrar.
   Una ausencia es lo que pasó, no un dato del jugador como el dorsal; y una lesión abierta en mayo tiene que poder
   darse de alta.
3. **La ausencia abierta cuando el jugador cambia de fila** (de temporada, o de equipo a mitad de temporada) **se
   lleva a mano**: el club da de alta la vieja y apunta la nueva en la fila nueva. Ni el servidor ni la web la
   trasladan ni avisan.
4. **El inicio, dentro de la temporada de la fila; las vueltas, libres** (añadido en `R8.4`, 2026-11-28): la
   ausencia es de la temporada en que empieza, y su vuelta puede caer en la siguiente (lesionado en mayo, vuelve en
   septiembre). Un inicio fuera es 422 `INVALID_VALUE` con `startDate`. Así una ausencia no se apunta en la fila de
   otra temporada, donde la Plantilla que importa no la vería; y no hay que cerrarla el 30 de junio sin ser verdad.

| Opción | Por qué se descarta |
|--------|---------------------|
| La pasada, solo lectura, como la plantilla | Una lesión abierta en mayo se quedaría «en curso» para siempre |
| Que la web avise en la ficha nueva y la traslade en un paso | Buscar las filas del mismo perfil en otros equipos y temporadas, para un caso raro; se puede hacer después sin cambiar esto |

**Lo que se asume a cambio.** Un jugador lesionado que cambia de fila sale disponible en la nueva hasta que el club
apunta allí su ausencia.

---

### D-141 · La ausencia lleva un comentario; los cuatro tipos se quedan

**Lo que lo obligó a decidirse** (2026-11-28, rebanada 8, decisión 8 del plan R8). Una ausencia solo decía su tipo y
sus fechas; el gol y la tarjeta ya llevan un comentario ([D-135], [D-136]).

**Decisión** (el desarrollador):

1. **`Absence.comment`**, texto libre y opcional, hasta 500, recortado como el del gol y la tarjeta: «esguince de
   tobillo derecho», «2 partidos por protestar», «viaje con el colegio». Llega en el alta y en la corrección
   ([D-139]: lo que no llega queda vacío).
2. **Los tipos, los cuatro de siempre**: `lesion`, `enfermedad`, `sancion`, `otro`. El comentario **no sustituye a un
   tipo**: no se cuenta ni se filtra por él. Si un caso de `otro` se repite, sigue siendo un valor nuevo del
   enumerado, como dice el contrato.

**Lo que se asume a cambio.** Una columna y un campo más; nada que contar con ellos.

---

### D-142 · La vuelta real puede ser futura: la ausencia sigue en curso hasta ese día

**Lo que lo obligó a decidirse** (2026-11-28, rebanada 8, al planear los escenarios, `R8.3`). [D-38] da la ausencia
por terminada en cuanto tiene alta real. Si el martes el médico dice «vuelve el lunes» y el club lo apunta, el
jugador saldría disponible desde el martes. Se propuso no dejar una vuelta real posterior a hoy; el desarrollador lo
rechazó: **si se sabe, se apunta, y el sistema responde solo**.

**Decisión** (el desarrollador):

1. **La vuelta real puede ser cualquier día** desde el inicio, también posterior a hoy.
2. **`isActive`, enmienda a [D-38]**: la ausencia está en curso si **su inicio ya llegó** y **no tiene vuelta real,
   o su vuelta real aún no ha llegado** (vuelve ese día: ese día ya está disponible). Pasa sola a terminada el día de
   la vuelta, sin que nadie la toque, como pasa sola a en curso el día de inicio. El filtro `?active=` usa el mismo
   criterio.
3. **La unicidad de [D-39] no cambia**: sigue contando las que no tienen vuelta real. Un índice no puede depender del
   día de hoy, así que una ausencia con la vuelta apuntada, aunque sea futura, no impide apuntar otra del mismo tipo.

**Lo que se asume a cambio.** Durante esos días puede haber dos abiertas del mismo tipo (la que vuelve el lunes y una
nueva); es raro, y la segunda la apunta el club a sabiendas.

### D-143 · Al cargar el acta, el partido toma su marcador y queda «finalizado»; el calendario puede cambiarlo después

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 1). El acta se carga el mismo día
del partido ([D-133]); el calendario de la RFFM, el domingo por la noche o el lunes de madrugada. Mientras, la portada
y la cabecera del acta enseñaban el partido «por jugar», con el acta y sus goles ya cargados. El acta trae el marcador
(`goles_local`, `goles_visitante`) y el lector ya lo leía, pero la carga no lo escribía. Medido en la base de trabajo:
de los 37 partidos con acta, 36 con marcador del calendario, y en los 36 los goles del acta coinciden con él.

**Decisión** (el desarrollador):

1. **Al cargar el acta, el partido toma su marcador**, y con él el estado `finalizado` (el estado sale del marcador,
   [D-57]).
2. **El calendario puede cambiarlo después**, con la regla de lo volátil de siempre ([D-75]): si trae un marcador,
   pisa el que hay; si no trae nada, el del acta se queda.

| Opción | Por qué se descarta |
|--------|---------------------|
| Con el acta cargada, manda el acta y el calendario ya no toca el marcador | Una corrección de la federación (un resultado cambiado en los despachos) no llegaría nunca: el partido es de solo lectura para el club |

**Lo que se asume a cambio.** Si la federación cambia el resultado, el marcador puede dejar de cuadrar con los goles
apuntados del acta. No se sabe qué casos se dan de verdad: se elige este «por probar», y se revisa si aparece uno.

### D-144 · La racha de la portada llega hasta el último partido con marcador, no hasta la última clasificación

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 2). Con [D-143] el partido toma
el marcador del acta el mismo día, y el «Último» de la portada pasa a ser ese partido. Pero la racha ([D-34],
[D-113]) se calculaba solo hasta la jornada de la última clasificación de la federación, que llega con el
calendario. La portada decía «Último: perdido con tal» y la racha no lo tenía.

**Decisión** (el desarrollador): **la racha llega hasta la última jornada jugada**, la de la última clasificación o la
del último partido con marcador, la que vaya más lejos (la misma frontera que ya usan el «Último» y el «Próximo»).
Sigue saliendo de los partidos, como siempre, y con las mismas cinco jornadas.

| Opción | Por qué se descarta |
|--------|---------------------|
| La racha, hasta la última clasificación, como antes | No cuadra con el «Último», que ya enseña el partido del acta |

**Lo que se asume a cambio.** Mientras la federación no publique la clasificación, la racha va una jornada por delante
del puesto; cómo se avisa en la portada es de la web.

### D-145 · La duración del partido, en un fichero leído en caliente, por federación, modalidad y categoría

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 4). Para calcular los minutos
con los cambios del acta (enmienda pendiente a [D-132]) hace falta la duración del partido, y el acta no la trae.
Depende de la federación, la modalidad (fútbol 11, fútbol 7) y la categoría; la división, no.

**Decisión** (el desarrollador): **un fichero del servidor**, `duraciones-partido.txt`, una línea por federación,
modalidad y categoría con los minutos del partido. Se lee en cada pasada, como el diccionario de nombres ([D-123]):
se cambia sin compilar ni relanzar. **Si una competición no tiene línea, sus minutos no se calculan**, y la carga del
acta lo apunta en su registro.

| Opción | Por qué se descarta |
|--------|---------------------|
| Un campo de la competición, editable en la web | Base, API y pantalla para un dato que casi no cambia |
| Una tabla dentro del código | Cambiarla obliga a compilar y relanzar |

**Lo que se asume a cambio.** La duración la cambia quien tiene acceso al servidor, no el club desde la web.

**Enmendada** (2026-11-29, mini-fase «Mejora del acta», decisión 8, el desarrollador): **la falta de línea no se
apunta en el registro de la pasada**, porque con [D-146] es lo normal en fútbol base. Lo dice el acta, con un aviso
(`DW-35`); el servidor da la duración en el detalle del partido (`matchDurationMinutes`, nula sin línea). Las líneas
mal escritas del fichero van al log del servidor, como aviso.

**Enmendada por [D-158]** (2026-12-05, mini-fase «Duraciones del partido»): el fichero lleva **la duración de todas
las categorías**, y una quinta columna dice si el acta calcula minutos. Tener línea ya no es la bandera de [D-146].

### D-146 · Los minutos se calculan solo en las categorías cuya federación apunta los cambios: las que tienen línea en el fichero de duraciones

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 5). Los minutos solo salen
bien si el acta trae **todos** los cambios. Medido en la base de trabajo: en Preferente Aficionado, las 11 actas
cargadas traen cambios del club; en cadete y alevín, ninguna de 26. Y según el desarrollador, en la RFFM **juvenil y
senior apuntan los cambios en todas sus divisiones**: lo que manda es la categoría, no la división.

**Decisión** (el desarrollador):

1. **Se calcula por competición, no acta por acta**: los minutos se calculan en las competiciones que tienen línea en
   `duraciones-partido.txt` ([D-145]). Tener línea quiere decir «su federación apunta todos los cambios».
2. **Hoy, dos líneas en la RFFM**: fútbol 11, juvenil y senior, de 90 minutos. Las categorías de fútbol base no llevan línea.
3. **Un acta de esas competiciones sin ningún cambio también se calcula**: los titulares, el partido entero.

| Opción | Por qué se descarta |
|--------|---------------------|
| Acta por acta, si trae algún cambio | Un partido de senior sin cambios no se calcularía, y un acta con cambios a medias daría minutos falsos |
| Por división | La federación apunta los cambios por categoría: todas las divisiones de juvenil y senior los traen |

**Lo que se asume a cambio.** Si una categoría empieza a traer los cambios, hay que añadir su línea a mano.

**Enmendada por [D-158]** (2026-12-05, mini-fase «Duraciones del partido»): **calcula la que tiene `sí` en la quinta
columna** del fichero, no la que tiene línea. Juvenil y senior de la RFFM siguen calculando; las demás categorías
tienen línea, con su duración, y `no`. Si una categoría empieza a traer los cambios, se cambia su `no` por `sí`.

### D-147 · Los minutos del acta, calculados con sus cambios, mandan sobre los del club (enmienda a [D-132])

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 6). Con [D-145] y [D-146] hay
competiciones cuyas actas traen todos los cambios. [D-132] decía que los minutos no se calculan y que la carga no los
escribe. Medido: en la base de trabajo, de 202 convocatorias de senior, ninguna tiene minutos del club.

**Decisión** (el desarrollador):

1. **En las competiciones con línea en el fichero, la carga del acta calcula los minutos** de los que juegan, con la
   duración de su línea:
   - el titular que no sale, la duración entera; el que sale, hasta el minuto del cambio;
   - el que entra, desde el minuto del cambio hasta el final, o hasta que sale;
   - el expulsado (roja, o doble amarilla), hasta el minuto de la tarjeta;
   - si el cálculo da 0, se apunta 1 (un «Jugado» no admite 0, [D-42]). El descuento no cuenta: el acta no lo trae.
   El suplente que no entra sigue en «Convocado sin minutos», sin minutos.
2. **Mandan sobre los del club**: al cargar el acta, sus minutos sustituyen a los que hubiera. Antes del partido lo
   del club era una previsión ([D-133]). Después, el club los puede corregir, con la marca «Cambiado por el club»
   ([D-134]).
3. **Lo de `R7.20` no cambia**: si el club tenía «Jugado» a quien el acta trae como suplente sin cambio, se queda
   «Jugado», con sus minutos.
4. **En las demás competiciones, como hasta ahora** ([D-132]): los minutos no se calculan.

| Opción | Por qué se descarta |
|--------|---------------------|
| Manda el club: el acta solo rellena los vacíos | Un número puesto a ojo durante el partido ganaría al oficial |

**Lo que se asume a cambio.** Lo que el club apuntó antes de la carga se pierde. Sin descuento, los minutos son los
del reloj del acta, no los reales.

**Enmienda** a [D-132] (punto 1: los minutos no se calculan y la carga no los escribe).

### D-148 · Las actas cargadas antes de calcular minutos no se vuelven a leer

**Lo que lo obligó a decidirse** (2026-11-29, mini-fase «Mejora del acta», decisión 7). El acta se lee una vez
([D-133]). Las cargadas antes de [D-147], o antes de que su competición tuviera línea en el fichero ([D-146]), se
quedan sin minutos calculados.

**Decisión** (el desarrollador): **no se hace nada**. Solo se calculan las actas que se cargan desde entonces. Las de
la base de trabajo no valen para nada, y las instalaciones de los clubes empiezan de cero.

| Opción | Por qué se descarta |
|--------|---------------------|
| Volver a leerlas solas, con una marca en el partido | Un dato y una lectura más para unas actas que no hay |
| Una orden a mano | Lo mismo, y hay que acordarse de lanzarla |

**Lo que se asume a cambio.** Si un día se añade una línea al fichero en una instalación con actas cargadas, las
anteriores de esa competición se quedan sin minutos; el club los apunta a mano.

### D-149 · En el resumen de la portada, si la jornada del último partido aún no tiene clasificación, sus lados llevan su fila de la última

**Lo que lo obligó a decidirse** (2026-11-30, mini-fase «Mejora del acta», al pasar los escenarios de `MA.7`). Con
[D-143] el «Último» de la portada es el partido del acta el mismo día, pero su jornada aún no tiene clasificación:
cada lado sale con la fila nula ([D-112]) y el rival, sin el puesto con el que llegó. La posición ([D-113]) y el
puesto del rival del próximo ya salen de la última clasificación, la de la jornada anterior.

**Decisión** (el desarrollador): en el resumen de la portada, **si la jornada del último partido no tiene tabla,
cada lado lleva su fila de la última clasificación**, la de `positionRoundNumber`. El puesto de esa fila es el puesto
con el que el rival llegó al partido: el mismo número que tendrá el `previousPosition` de su fila cuando llegue la
tabla. Así los tres puestos de la fila salen de la misma clasificación, y la web los marca con su jornada (`DW-37`).
Cuando llega la tabla de la jornada, todo vuelve a ser como antes. **Sin campo nuevo**: cambia la descripción de
`MatchTeam.standing` en el resumen.

| Opción | Por qué se descarta |
|--------|---------------------|
| Sin puesto hasta que llegue la clasificación | Se pierde un dato que ya está (lo mismo que se descartó en `DW-34`) |
| Un campo nuevo en el resumen, como `nextOpponentPosition` | No hace falta: la fila de la última tabla ya lo dice |

**Lo que se asume a cambio.** Mientras dure, la fila de cada lado es de la jornada anterior a la del partido, no de
la suya: quien la lea mira `positionRoundNumber` y toma su `position`, no su `previousPosition` (la web lo hace).
Solo en el resumen de la portada: `listMatches` (Resultados y la jornada) sigue con la fila nula hasta que llega la
tabla.

**Enmienda** a [D-112] en el resumen de la portada.

---

### D-150 · La jornada en curso va detrás de la última jornada acabada

**Lo que lo obligó a decidirse** (2026-12-01, mini-fase «Mejora del acta», visto por el desarrollador en la ficha del
Cadete B). Un partido entre dos rivales de la jornada 9 se movió al miércoles 2 de diciembre, y la jornada se alargó
hasta ese día. La jornada 10 ya se había jugado el 29 de noviembre y la 11 era el 12 de diciembre. Con la regla de
[D-103] (punto 5), «la de fin más próximo que aún es ≥ hoy», el 1 de diciembre la jornada en curso era la 9. La ficha
buscaba la posición desde la 9, y Resultados dejaba sin puesto a los rivales de la 11.

**Decisión** (el desarrollador): **la jornada en curso es la de fin más próximo que aún es ≥ hoy, contando solo las
que van detrás de la última jornada ya acabada**. Un partido movido a más tarde no retiene a todo el grupo: si una
jornada posterior ya acabó, la suya ya no está en curso. Ese partido sigue en su jornada, con su fecha. El resto de la
regla no cambia: el día en Madrid, como mucho una, ninguna si la competición terminó, y a igual fin la de número
más bajo.

**Lo que se asume a cambio.** Una jornada que se alarga sin que ninguna posterior haya acabado sigue en curso hasta su
último partido, como antes.

**Enmienda** a [D-103] (punto 5) y a la descripción de `RoundResponse.isCurrent` del catálogo.

### D-151 · La categoría de la competición tampoco se cambia tras sincronizar, como el género

**Lo que lo obligó a decidirse** (2026-12-01, rebanada 9, decisión 2 del plan R9). El catálogo trataba `ageCategory`
como un rótulo, editable siempre como `divisionLabel` y `groupLabel`. No lo es: la ingesta la copia a cada rival que
crea (`CalendarPass`), donde entra en la clave única de `Team` (§3.5), y de ella sale la duración del partido con la
que se calculan los minutos del acta ([D-145]). Cambiarla tras sincronizar dejaría la competición diciendo una
categoría y sus rivales otra, los minutos contados con otra duración, y los rivales que llegaran después con la
categoría nueva.

**Decisión** (el desarrollador): **`ageCategory` sigue la guarda de [D-22] y [D-58]**: editable por `PATCH` solo
mientras `lastSyncedAt` sea nulo; después, **409** `NOT_EDITABLE_AFTER_SYNC`. Reenviar el mismo valor no es un
cambio y no se rechaza. Siempre editables quedan solo la división y el grupo, que de verdad solo se muestran.

**Lo que se asume a cambio.** Una categoría mal puesta en el alta solo se arregla antes de la primera pasada; después,
con lo que traiga la R13 para la competición que nunca llegó a sincronizar, o borrando y volviendo a crear.

**Enmienda** a [D-58] y a las descripciones de `updateCompetition` y `UpdateCompetitionRequest` del catálogo.

### D-152 · «En propia puerta» es una marca del gol, aparte del tipo de jugada (enmienda a [D-52])

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, decisión 8 del plan R10). Desde [D-135], «en propia
puerta» es uno de los valores de `play_type`: un gol es `tras_corner` **o** `en_propia_puerta`. Para la ficha del
jugador, el desarrollador pidió que el gol en propia puerta lleve **la jugada del rival que lo provocó**, como un gol
encajado: el rival saca un córner y nuestro defensa la mete en su portería. Con un solo campo no se puede apuntar.

**Decisión** (el desarrollador):

- **`Goal.own_goal`**, booleano, obligatorio, falso por omisión. Es un hecho del gol, no un derivado: no es la
  bandera `counts_for_scorer` que [D-52] descartó, porque no repite lo que dice otro campo.
- **`play_type` pierde `en_propia_puerta`** y queda en `juego_abierto, falta_directa, tras_falta, tras_corner,
  penalti`, nulo «sin clasificar» ([D-131]). En un gol en propia puerta, `play_type` es la jugada del rival.
- **Los goles en propia puerta que ya hay** pasan a `own_goal = true` con `play_type` nulo, en una migración nueva
  ([D-90]). **La carga del acta** (código `102`) pone la marca en vez del tipo.
- **Lo demás de [D-52] sigue**, con la marca en el sitio del enumerado: con `own_goal`, el goleador es del equipo que
  encaja y no le suma; y no admite asistencia (`own_goal ⇒ NOT assisted AND assist_player_id IS NULL`). En el
  `PATCH`, `ownGoal` y `scorerPlayerId` viajan juntos cuando cambia la marca.

**Lo que se asume a cambio.** Un valor menos en el catálogo y un campo más: los clientes que mandaran
`playType = en_propia_puerta` reciben 422. Hoy el único cliente es la web, que cambia en la misma rebanada.

**Enmienda** a [D-52] y a [D-135] (la lista de `play_type`), y al gol del catálogo (`GoalResponse`,
`CreateGoalRequest`, `UpdateGoalRequest`, `GoalPlayType`).

### D-153 · El gol del rival lleva «nuestro portero», opcional, y la carga del acta lo deja vacío

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, decisión 5 del plan R10). Para dar a cada jugador sus
goles encajados, el gol tiene que decir quién estaba en nuestra portería. Hoy no lo dice. Los datos del acta de la
RFFM marcan al portero de la convocatoria (`"portero": "1"`), visto en 3 actas, pero la ingesta no lo guarda.

**Decisión** (el desarrollador):

- **`Goal.goalkeeper_player_id?`**: solo en los goles **que encaja el equipo propio** (también los de propia
  puerta); en los que marca, 422. Es un jugador del club en esa temporada ([D-128]), y **cualquiera, no solo los
  porteros**: con los cambios agotados, un jugador de campo se pone de portero si el portero se lesiona o lo
  expulsan.
- **La carga del acta lo deja vacío**, aunque el dato esté en la RFFM: lo apunta el club. Se puede escribir también en
  los goles que trajo el acta (`from_report`, [D-137]), como el desglose.
- **Los encajados de un jugador** son los goles con su `goalkeeper_player_id`.

**Lo que se asume a cambio.** Hasta que el club lo apunte, nadie tiene goles encajados.

### D-154 · La sanción la apunta el club desde un aviso, y la ausencia guarda la tarjeta que la provocó

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, decisiones 9 y 10 del plan R10). La sanción automática
a partir de las tarjetas, pedida en la R9: si la apunta el servidor solo o la web avisa y el club la confirma, y cómo
se sabe que ya está apuntada. Las 73 tarjetas del club en la base de trabajo vienen de la carga del acta, y hay
sanciones que nadie ha apuntado.

**Decisión** (el desarrollador):

- **El servidor no crea sanciones**: sigue [D-10] («de `Card` no nace ninguna `Absence`»). Calcula **avisos** (ver
  [D-155]); la web los enseña y, con un clic, abre el formulario de ausencia rellenado, que el club revisa y guarda.
- **`Absence.card_id?`**: la tarjeta que provocó la sanción. Solo con `type = sancion`, y la tarjeta es del mismo
  jugador (422 si no). La pone la web al guardar desde el aviso; las sanciones apuntadas a mano no la llevan.
- **El aviso se da por atendido** cuando hay una ausencia ligada a esa tarjeta, en curso o ya cumplida (sin
  borrar): una sanción cumplida no vuelve a avisar. *(Precisado en `R10.10`: «viva» decía solo «sin borrar».)*
- **La ausencia dice cómo está su tarjeta** (`AbsenceResponse.cardCheck`, calculado al leer): `vigente`,
  `tarjeta_borrada` o `ya_no_sanciona` con los tramos de hoy.
- **Si la tarjeta se borra o se corrige, o cambian los tramos** ([D-51]), la ausencia no se toca. El aviso de la
  ausencia lo dice («la tarjeta ya no está», «con los tramos de hoy, esta tarjeta ya no lleva sanción») y el club decide.
- **Una tarjeta con una sanción viva** (decisión 13 del plan R10): si está de sanción no juega, así que no debería
  verla; si la ve, la sanción viva se cierra con vuelta real en la fecha de ese partido y se abre otra. [D-39] (no dos
  ausencias vivas del mismo tipo) no cambia.
- **Una sanción viva sin tarjeta** (apuntada a mano; decisión 14 del plan R10): el formulario pregunta si es la de
  esta tarjeta. Si lo es, se le pone `card_id` y no se cierra; si no, como el punto anterior.

**Lo que se asume a cambio.** Un clic por sanción. A cambio, nunca hay que deshacer algo que el servidor guardó solo,
y con una roja directa el club escribe lo que diga el comité.

### D-155 · Cuándo sale un aviso de sanción y cuántos partidos propone

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, decisiones 11 y 12 del plan R10). Los tramos guardan
umbrales, no partidos, y [D-10] solo dice que las rojas «provocan sanción directa» y que el ciclo se reinicia tras
cumplir.

**Decisión** (el desarrollador):

- **Un aviso por cada tarjeta que provoca sanción**: la amarilla que llega al final de un tramo, cada roja directa y
  cada doble amarilla.
- **Las amarillas se cuentan en toda la temporada y la competición**, con los tramos de hoy ([D-51]), sin las de una
  doble amarilla, que no se guardan ([D-45]). **El reinicio del ciclo sale solo**: tras el final de un tramo, la
  cuenta sigue hacia el del siguiente; no se guarda nada.
- **Pasado el último tramo, se repite su anchura**: con el último en 16–20, hay sanción a la 25.ª, a la 30.ª…
- **Sin tramos, no hay avisos por amarillas**; por rojas, siempre.
- **Cada aviso propone 1 partido**, también con una roja directa: el club lo cambia si el comité dice otra cosa.

**Lo que se asume a cambio.** Seguir repitiendo el último tramo es una regla que el club no ha escrito; hoy nadie
pasa de 5 amarillas.

### D-156 · Las cifras de equipo y de jugador, las calcula el servidor

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, decisiones 2 a 4 y 7 del plan R10). Qué cuenta cada
cifra de la pestaña Estadísticas, la Plantilla y la ficha del jugador. Encontrado al prepararlas: solo 10 de 570
partidos con «jugado» tienen minutos, y 18 de 88 goles del club los marcó un jugador que en ese partido figura como
«convocado sin minutos».

**Decisión**, en los modelos de lectura de §4.5:

- **Partidos jugados**: los de `jugado`; los de `convocado_sin_minutos`, aparte ([D-132]). La media de goles,
  entre los jugados.
- **Goles de un jugador**: sin los de propia puerta ([D-52], [D-152]), que se cuentan aparte; **encajados**, los de
  [D-153]. El gol en un partido en que figura como «convocado sin minutos» se cuenta y se devuelven esos partidos (puede haber varios), para
  avisar.
- **Por equipo, solo los partidos con ese equipo** ([D-128]); en la ficha, además el total si jugó con más de uno.
- **El desglose cuenta solo los goles con el dato**, y dice cuántos son de cuántos; los de propia puerta van dentro, y
  se cuentan también aparte.
- **El puesto en los goleadores de la liga** se saca de los goles, y los empates lo comparten: la RFFM no lo trae.

**Lo que se asume a cambio.** Cinco operaciones nuevas en el catálogo, de solo lectura.

### D-157 · El goleador de la liga se casa con el jugador del club por un puerto del conector

**Lo que lo obligó a decidirse** (2026-12-04, rebanada 10, al preparar `R10.7`). La decisión 3 del plan R10 pone,
debajo de los 3 primeros de la liga, al mejor goleador del equipo con su puesto. [D-09] dice que las filas del ranking
no se cruzan con `Player`: son texto del proveedor. Cruzar por el nombre del equipo sería frágil.

**Decisión** (el desarrollador): **casar es del conector, por un puerto**, como en la plantilla y el acta
([D-126], punto 2): cada federación sabe qué es lo mejor que publica para identificar a un jugador.

- **Un puerto nuevo de `FederationClient`** para el ranking: la aplicación le pasa las filas (con lo que guardan:
  código y nombre) y nuestros jugadores de la temporada (identificador, nombre y código del perfil); el conector
  devuelve las parejas. **No lee la base**, como `matchPlayers`.
- **Aparte de `matchPlayers`**, porque la regla puede ser otra: el ranking está lleno de rivales, y casar por el
  nombre podría dar a un rival el nombre de uno de los nuestros. **La RFFM casa solo por su código**
  (`codigo_jugador`, que la fila ya guarda como `federation_player_id`, [D-93]; el perfil, también, [D-126]). En la
  base de trabajo, 65 filas del ranking casan así con 53 perfiles del club.
- `LeagueScorerResponse.playerId`: el jugador del club de la pareja; **nulo** si el conector no lo casa.
- La web toma como «el mejor del equipo» la primera fila cuyo `playerId` es de la plantilla del equipo.

**Lo que se asume a cambio.** Con la RFFM, un jugador del club sin código en su perfil no se reconoce en el ranking.
Una federación sin código tendrá que decidir en su conector si casa por el nombre.

**Enmienda** a [D-09] (el ranking sigue siendo del proveedor, pero sus filas se reconocen por el código).

### D-158 · La duración del partido, de todas las categorías; «el acta calcula minutos», en una quinta columna

**Lo que lo obligó a decidirse** (2026-12-05, mini-fase «Duraciones del partido», decisión 1). El directo desde la
banda, que el desarrollador está maquetando, necesita la duración de la parte en todas las categorías: la 2ª parte
sigue la cuenta (46' en senior), porque el acta no guarda la parte de cada evento. Pero `duraciones-partido.txt`
([D-145]) hacía dos cosas a la vez: daba la duración y, con tener línea, encendía el cálculo de los minutos del acta
([D-146]). Añadir las líneas de fútbol base encendía ese cálculo donde los minutos saldrían falsos.

**Decisión** (el desarrollador): **una columna más en el mismo fichero**, la quinta, `minutos-del-acta`, con `sí` o
`no`. Calcula los minutos la categoría con `sí`; todas las demás tienen su duración y `no`. Sigue siendo un fichero
leído en caliente, con `MATCH_DURATIONS_FILE` y su copia en `install.sh`. **Una línea de cuatro datos, la de antes,
está mal escrita**: no se usa y va al log, como las demás líneas malas.

| Opción | Por qué se descarta |
|--------|---------------------|
| Dos ficheros: uno de duraciones y otro con las categorías que calculan | El doble de piezas (variable, copia en `install.sh`, lectura) y una categoría con bandera y sin duración por decidir |
| Que la línea de cuatro datos valga «no» | El cálculo de senior se podría apagar con un fichero viejo sin que nadie lo viera |

**Lo que se asume a cambio.** Un fichero viejo, de cuatro datos, deja sin duraciones: hay que instalar el del mismo
commit (`install.sh` ya lo copia).

**Enmienda** a [D-145] (el fichero lleva todas las categorías) y a [D-146] (calcula la del `sí`, no la que tiene línea).

### D-159 · Las duraciones de la RFFM, por categoría y modalidad

**Lo que lo obligó a decidirse** (2026-12-05, mini-fase «Duraciones del partido», decisión 2). Con [D-158] el fichero
lleva todas las categorías, y hacen falta sus minutos.

**Decisión** (los minutos, del desarrollador). En la RFFM **alevín es la única categoría con las dos modalidades**, y
dura lo mismo en las dos; las de abajo juegan solo fútbol 7, y las de arriba, solo fútbol 11.

| Modalidad | Categoría | Minutos | Minutos del acta |
|---|---|---|---|
| futbol_7 | prebenjamin | 40 | no |
| futbol_7 | benjamin | 50 | no |
| futbol_7 | alevin | 60 | no |
| futbol_11 | alevin | 60 | no |
| futbol_11 | infantil | 70 | no |
| futbol_11 | cadete | 80 | no |
| futbol_11 | juvenil | 90 | sí |
| futbol_11 | senior | 90 | sí |

**Lo que se asume a cambio.** **Chupetines** (30 minutos) se queda fuera: no es una categoría del sistema
(`TeamCategory` va de prebenjamín a senior), y añadirla toca el dominio, el catálogo, la web y el emparejamiento por el
nombre de la competición. Pendiente, con su propio trabajo.

### D-160 · El detalle del partido da la duración siempre, y aparte si el acta calcula los minutos

**Lo que lo obligó a decidirse** (2026-12-05, mini-fase «Duraciones del partido», decisión 3). `matchDurationMinutes`
venía nula sin línea, y la web deducía del nulo el aviso de `DW-35`. Con [D-158], la duración ya no dice si se
calculan los minutos.

**Decisión** (el desarrollador), pensando ya en la web de la fase E:

1. **`matchDurationMinutes` cambia de sentido**: la duración de su línea, siempre que la tenga. Nula solo sin línea.
2. **`minutesFromReport`**, nuevo y obligatorio: `true` si la carga del acta calcula los minutos de su categoría (el
   `sí` de [D-158]); `false` si no, también sin línea.

| Opción | Por qué se descarta |
|--------|---------------------|
| Dos campos nuevos y `matchDurationMinutes` con su sentido de antes hasta la fase E | No rompe nada, pero deja un campo que retirar y el buen nombre con el sentido equivocado |

**Lo que se asume a cambio.** Hasta la fase E la web de hoy no enseña el aviso de `DW-35` en alevín, infantil y
cadete, y sus escenarios fallan. No está en producción.

### D-161 · El reloj del directo, en su rebanada

**Lo que lo obligó a decidirse** (2026-12-05, mini-fase «Duraciones del partido», decisión 4). El reloj del directo
necesita la duración de la parte.

**Decisión** (el desarrollador): **no se expone nada más ahora**. El detalle del partido ya da la duración de todas
las categorías ([D-160]); la parte es su mitad, y la 2ª arranca en la mitad más uno. Lo que pida la pantalla del
directo (la duración de la parte, el número de partes, una petición más ligera para el móvil) se decide en su
rebanada.

| Opción | Por qué se descarta |
|--------|---------------------|
| Un campo con la duración de la parte, ya | Sería adivinar lo que necesitará una pantalla que aún no se ha decidido |

**Lo que se asume a cambio.** Se da por hecho que todas las categorías juegan dos partes.

**Concretada por [D-166]** (2026-12-06, fase «Acta en directo»): el reloj guarda la hora real de cada «Comienzo» y
«Fin», y no se corrige desde el móvil.

### D-162 · Cada cuadro de la racha lleva su partido

**Lo que lo obligó a decidirse** (2026-12-05, rebanada 10, subfase de los enlaces de la portada; `DW-45`). La portada
lleva ahora de cada cuadro de la racha al acta de su partido, y la racha solo decía la jornada y el resultado
([D-34], [D-114]). Buscar el partido por la jornada obligaría a la web a pedir los partidos de cada equipo de la
portada.

**Decisión** (el desarrollador, con `DW-45`): **`FormEntry` lleva `matchId`**, obligatorio, el partido de esa jornada;
en el descanso, el suyo contra el equipo ficticio ([D-105]). Es la misma racha en la clasificación, la portada y el
rendimiento, así que va en las tres; la web la usa en la portada y en el rendimiento, no en la clasificación.

**Lo que se asume a cambio.** Un campo más por cuadro: cinco identificadores por fila de clasificación.

### D-163 · El desglose cuenta cada zona por el lado del remate

**Lo que lo obligó a decidirse** (2026-12-06, rebanada 10, al ver el dibujo del área; decisión 18 del plan). El dibujo
partía la portería en tres por el lado del remate, y una sola cifra por zona. Al entrenador le sirve desde dónde se
remató, no por dónde entró el balón; y el desglose ([D-156]) daba la zona y el lado del remate por separado, no
juntos.

**Decisión** (el desarrollador): **`GoalBreakdown` lleva `zoneByShotSide`**, obligatorio: el área pequeña, el área
grande y fuera del área, cada una por izquierda, centro y derecha (`BreakdownSides`, con su propia puerta). Cuenta los
goles con zona y lado del remate, **menos las faltas directas** (su tipo de jugada ya lo dice todo) **y los
penaltis** (van en su punto, `zone.penalti`). `shotSide` y `zone` siguen como estaban, para el texto.

**Lo que se asume a cambio.** Las nueve cifras no suman lo mismo que `zone`: les faltan las faltas directas y los
goles sin lado del remate.

### D-164 · Se puede apuntar el partido desde dos horas antes de su hora de comienzo (enmienda a [D-133])

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisiones 1 y 2 del plan). Con el directo, los
titulares se marcan en el campo antes de empezar, y el partido puede empezar antes de lo apuntado. Hoy, antes de la
hora de comienzo solo se apunta la convocatoria sin «Jugado», y los goles y las tarjetas dan `422 MATCH_NOT_STARTED`
([D-133], punto 4).

**Decisión** (el desarrollador):

1. **Desde dos horas antes de la hora de comienzo** se apunta todo: la convocatoria con «Jugado», los goles y las
   tarjetas. La regla es del servidor, así que vale para el directo y para la web normal.
2. **El margen, fijo en el código** (`Kickoff.reportOpensMinutesEarly`, 120): casi nunca cambiará, y un fichero
   para un número sería excesivo. *(Al construir `AD.1`, el desarrollador lo subió de una hora a dos, para que el
   entrenador prepare los titulares desde casa, y lo sacó de la configuración.)*
3. **Sin hora, la regla de siempre**: cuenta como que empieza a las 24:00. El día del partido la hora siempre se sabe;
   si falta, la web del directo lo avisa (`DW-46`).
4. Con el acta de la Federación cargada, nada nuevo, como antes.
5. **El detalle del partido dice desde cuándo**, `reportOpensAt` *(añadido en `AD.1b`)*: la web no repite la regla, y
   el margen se cambia en un solo sitio.

| Opción | Por qué se descarta |
|--------|---------------------|
| Que lo abra el «▶ Comienzo» del directo | Depende de que alguien lo pulse, y no sirve para preparar los titulares |
| La hora exacta, como hasta ahora | El partido que empieza antes de lo apuntado rechazaría sus primeros goles |
| Sin hora, abrir todo el día | No pasa: el día del partido la hora se sabe |

**Lo que se asume a cambio.** La web normal también deja apuntar goles dos horas antes.

### D-165 · Un reenvío del directo no graba dos veces lo mismo

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisión 3 del plan). En los campos la cobertura
va y viene. El directo guarda en el móvil lo que se apunta y lo envía cuando hay red (`DW-47`), así que un mismo
evento puede llegar dos veces: la primera llegó, pero la respuesta se perdió.

**Decisión** (el desarrollador): **un reenvío nunca graba dos veces el mismo gol, tarjeta, cambio, convocatoria o
«Comienzo»**. Si llega algo ya grabado, el servidor responde como si lo grabara y no hace nada. Cómo lo reconoce, al
construir.

| Opción | Por qué se descarta |
|--------|---------------------|
| Sin red, avisar y que se repita a mano | En la banda no hay tiempo, y se puede perder un gol |

**Lo que se asume a cambio.** Lo que se apunta sin red llega tarde a la web normal.

**Cómo quedó al construirlo** (`AD.3`, 2026-12-06, visto con el desarrollador): **el móvil pone el identificador** de
cada gol, tarjeta o convocatoria, en un campo `id` opcional del alta. Si ya hay uno con él, **también borrado**, no se
crea otro y se responde **200** con el que hay; la primera vez, 201. La web normal no lo manda, y el servidor lo pone
como siempre. Corregir (`PUT`, `PATCH`) ya deja lo mismo si se repite; un `DELETE` repetido da 404, y el móvil lo toma
como hecho; y el reloj ya lo cumple ([D-166], vale la primera). Los cambios llevarán el mismo campo (`AD.4`).
Descartada una cabecera de «petición ya vista» con su tabla: una pieza más para lo mismo, y más difícil de seguir.

**Enmendada por [D-173]** (2026-12-08, auditoría 003, H-137): *"si ya hay uno con él"* pasa a exigir **el mismo
partido y equipo** (y jugador en tarjetas y convocatorias). Si no coinciden, es un choque de ids: **409
`ID_ALREADY_USED`**, en vez de devolver otro evento con 200 y perder el nuevo.

### D-166 · El reloj del directo guarda la hora real de cada parte (concreta [D-161])

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisión 4 del plan). El reloj tiene que
aguantar si se bloquea el móvil o se recarga la página, y el minuto de cada evento sale de él.

**Decisión** (el desarrollador):

1. **Se guarda la hora real de cada «Comienzo» y «Fin»** de las dos partes, primero en el móvil y después en el
   servidor ([D-165]). El minuto se calcula siempre a partir de ella; la duración de la parte, de su línea de
   `duraciones-partido.txt` ([D-158], [D-161]).
2. **No se corrige desde el móvil.** El minuto de un evento mal apuntado se arregla en la oficina, con la web normal;
   la carga del acta lo deja a la vista con su marca, como el resto de lo que el club cambia.

| Opción | Por qué se descarta |
|--------|---------------------|
| Ajustar el reloj en el móvil («empezó hace X minutos», −1 / +1) | Más pantalla en la banda para un despiste que se arregla luego en la oficina |
| Contar el reloj solo en el móvil | Se pierde al cerrar el navegador |

**Lo que se asume a cambio.** Un «Comienzo» pulsado tarde deja los minutos de esa parte corridos, hasta que se
corrigen en la oficina.

**Cómo quedó al construirlo** (`AD.2`, 2026-12-06, visto con el desarrollador):

- **Las cuentas no usan el reloj, sino el minuto de cada evento**, que el móvil calcula con el reloj al tocar y se
  guarda con el evento. Los minutos de cada jugador ([D-169]) y el casado de los goles ([D-167]) salen de esos
  minutos. Por eso **corregir es corregir el evento** en la web normal (goles, tarjetas y minutos jugados ya se
  corrigen; el minuto de un cambio, desde `AD.4`), y tocar después las horas del reloj no arreglaría nada.
- **Cuatro columnas en `matches`** (`first_half_started_at`, `first_half_ended_at`, `second_half_started_at`,
  `second_half_ended_at`), como la copia del acta: `save` no las toca, y la ingesta del calendario no las pisa. Se
  escriben con `COALESCE`: una que ya tiene hora no cambia, tampoco con dos móviles a la vez ([D-168]).
- **`PUT /v1/matches/{id}/clock/{mark}`** con la hora del toque (`at`). Como un gol: partido del club, temporada sin
  archivar, acta abierta a esa hora ([D-164]) y sin cargar; fuera de orden, `INVALID_VALUE`. Una marca ya apuntada
  responde 200 como estaba, también si entretanto se cargó el acta ([D-165]).
- **El detalle del partido lleva `clock`**, y la web normal lo enseña de solo lectura (`DW-51`).

### D-167 · Al cargar el acta, un gol del club se casa con el suyo con un margen de minutos (enmienda a [D-133])

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisión 5 del plan). La carga da un gol por ya
apuntado si coinciden equipo, goleador y minuto ([D-133], punto 5); si no, crea otro y el gol sale repetido. Con el
directo, el minuto del móvil y el del árbitro casi nunca coinciden, y en los goles del rival el directo no sabe el
goleador.

**Decisión** (el desarrollador):

1. **Es el mismo gol si coinciden el equipo y el goleador y el minuto difiere en ±3 como mucho.** En los del rival, sin
   mirar el goleador. El gol en propia puerta, por el equipo al que se le suma.
2. **Cada gol se casa con uno solo, el de minuto más cercano**, por arriba o por abajo; **en empate, el de minuto más
   bajo** *(precisado en `AD.5`)*: con el 32 del acta y el club en el 30 y el 34, el del 30.
3. **Al casarlos, manda el acta** en el minuto y en el goleador del rival; lo que el club apuntó de más (tipo de
   jugada, zona, asistencia, parte del cuerpo…) se queda.
4. **El margen, fijo en el código**, como el de [D-164].
5. Lo que no case, como hasta ahora: el gol del acta se crea y el del club se queda, para que lo revise.

| Opción | Por qué se descarta |
|--------|---------------------|
| Por orden: el 1º del club con el 1º del acta | Un gol olvidado en el directo descuadra todos los de detrás |
| Dejarlo como está | Con el directo, el gol repetido sería lo normal |

**Lo que se asume a cambio.** Dos goles del mismo jugador a menos de 3 minutos, con uno solo apuntado, pueden casarse
con el que no es; el minuto lo corrige el acta.

**Cómo quedó** (`AD.5`): `MatchReportRules.goalMinutesMargin` y `goalMinuteDistance` en el dominio; dos goles sin
minuto siguen siendo el mismo, y con un solo minuto, no. «Sin mirar el goleador» vale para todo gol que **suma al
rival**, también la propia puerta de uno de los nuestros, que el directo apunta como «Jugador rival».

### D-168 · No se controla cuántos móviles llevan el mismo partido

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisión 8 del plan). Dos personas pueden abrir
el directo del mismo partido.

**Decisión** (el desarrollador): **se da por hecho que lo lleva una persona**. Lo único que se cuida es el reloj: si
llegan dos «Comienzo» de la misma parte, o dos «Fin», **vale el primero**. El directo entra como la web normal: sin
usuario por ahora, y con el de la autenticación cuando llegue (F0).

| Opción | Por qué se descarta |
|--------|---------------------|
| Un móvil se queda el partido y los demás solo miran | Hay que poder liberarlo si se queda sin batería: mucho trabajo para un caso raro |
| Varios apuntan a la vez y ven lo de los otros | El mismo gol apuntado dos veces, y más trabajo |

**Lo que se asume a cambio.** Si dos móviles apuntan el mismo gol, sale dos veces, y uno lo deshace.

### D-169 · Al terminar el partido, el directo calcula los minutos de cada jugador

**Lo que lo obligó a decidirse** (2026-12-06, fase «Acta en directo», decisión 10 del plan). En fútbol base la
Federación no apunta los cambios en el acta ([D-158]), y los minutos se ponen a mano. El directo tiene los titulares,
los cambios, las expulsiones y el reloj.

**Decisión** (el desarrollador): **al pulsar «Fin partido», el servidor calcula los minutos** y los guarda en la
convocatoria de cada jugador, con la regla de [D-147]: el titular, desde el principio hasta que sale o hasta el final;
el que entra, desde que entra; el expulsado, hasta la roja; sobre la duración oficial, sin descuento. **En las
categorías con `sí` en `duraciones-partido.txt`, al cargar el acta mandan los suyos** ([D-147]): son los oficiales. En
el resto se quedan los del directo.

| Opción | Por qué se descarta |
|--------|---------------------|
| Que el directo solo apunte eventos, y los minutos a mano | Se pierde la mayor ganancia del directo en fútbol base |

**Lo que se asume a cambio.** Para calcularlos hay que saber los cambios del partido (quién sale y quién entra, y
cuándo), que hoy no se guardan: cómo se guardan, al construir.

**Cómo se guardan los cambios** (`AD.4a`, 2026-12-06, visto con el desarrollador):

- **Una tabla nueva, `substitutions`**: una fila por cada «Cambio» del móvil, con el minuto y **dos listas sin
  emparejar**, los que salen y los que entran, tantos como salen. No encaja en las tablas que hay: en la convocatoria
  habría que guardar varios «entró y salió» por jugador, y deshacer un cambio de tres tocaría tres filas sin saber que
  iban juntas.
- **Un jugador puede salir y volver a entrar** (en fútbol base se puede). La regla de [D-147], una entrada y una
  salida, no basta: los minutos del directo suman tramos (`AD.4b`).
- **Titular es quien tiene «Jugado» y su primer movimiento no es una entrada**: sin marca nueva. Los que salen tienen
  que estar en el campo en ese minuto, y los que entran, convocados y fuera; la roja saca del campo.
- **El descuento se guarda como el último minuto de la parte** (30+2' → 30'): la 2ª parte sigue la cuenta ([D-161])
  y no puede repetirse, y así el descuento no suma minutos, como en la carga del acta.
- El que entra pasa a «Jugado»; **deshacer** quita el cambio entero, y el que entró vuelve a «Convocado sin minutos»
  si no tiene otro movimiento. **El minuto se corrige** desde la web normal (`PUT`), y los minutos se recalculan.

**Cómo se calculan** (`AD.4b`): cada jugador suma sus tramos en el campo (cada entrada abre uno; cada salida o la roja
lo cierra; al final se cierra lo que quede), sobre la duración de su línea, sin descuento y con 0 que es 1, como
[D-147]. Al pulsar «Fin partido», y otra vez si después se apunta, corrige o deshace un cambio. Sin línea de duración,
no se calcula; con el acta cargada en una categoría con «sí», tampoco: mandan los del acta.

### D-170 · La convocatoria guarda si el jugador fue titular

**Lo que lo obligó a decidirse** (2026-12-07, fase «Acta en directo», al probar la pantalla de titulares de `AD.8`, el
desarrollador). El titular no se guardaba en ningún sitio: la Federación lo publica en el acta (`titular`, 0 o 1), pero
la carga solo lo usaba para poner «Jugado» y calcular los minutos ([D-147]); y el directo lo deducía por una regla
(«Jugado» y su primer movimiento no es una entrada, [D-169]), que no se ve y no vale para las actas de la Federación.

**Decisión** (el desarrollador):

1. **Un campo en cada fila de la convocatoria, «titular»** (sí o no), que **solo es «sí» con «Jugado»**. Al dejar
   «Jugado», vuelve a «no».
2. **Lo escriben tres**: la carga del acta, con el `titular` de la Federación (en la convocatoria manda el acta,
   [D-133]); los titulares del directo, que guardan «Jugado» y titular a la vez; y la web normal, con una marca en el
   acta (`DW-56`).
3. **Los minutos del directo lo usan** ([D-169]): titular es quien lo tiene marcado. La regla del primer movimiento
   sobra.
4. **Las titularidades en las estadísticas, después de esta fase**, como mejora aparte: el dato queda guardado.

| Opción | Por qué se descarta |
|--------|---------------------|
| Seguir deduciéndolo | No se ve, y en las actas de la Federación se pierde |

**Lo que se asume a cambio.** Las actas ya cargadas no tienen el dato: la carga no las vuelve a leer ([D-148]). En la
base de trabajo del desarrollador quedan sin titulares; las instalaciones de los clubes empiezan de cero.

**Cómo quedó** (`AD.8b`): la columna `appearances.is_starter` (migración 34ª, «no» por defecto, `CHECK` solo con
`jugado`); la copia del acta guarda también el titular (`starter` en su documento; las de antes, «no»). En la API,
`starter` en el alta y la corrección, y `starter` y `reportStarter` en la respuesta; quitar el titular que trajo el
acta es 422 `LOCKED_BY_MATCH_REPORT`.

### D-171 · Lo que entra tiene tope: el cuerpo, las listas y cada texto libre

**Lo que lo obligó a decidirse** (2026-12-08, auditoría 003, perspectiva 2). Nadie había declarado cuánto puede
medir lo que entra, y el sistema lo descubría tarde y mal: un cuerpo JSON se recogía entero sea cual fuera su
tamaño (H-127, S1), una lista de tramos sin límite congelaba la API de todos los clubes (H-128, S1), y nueve textos
libres no tenían tope en ningún sitio (H-123) ni más regla que *"no vacío"* contada sobre tres caracteres (H-134).

**Decisión** (el desarrollador, con los máximos medidos en la base de trabajo):

| Qué | Tope | Máximo real medido |
|---|---|---|
| El cuerpo de una petición JSON | **256 KB** (la foto conserva sus 5 MB) | Unos pocos KB |
| Tramos de sanción por competición | **20** | 4 |
| Competiciones por petición de `triggerIngestion` (y deduplicadas) | **100** | 5 por temporada |
| Nombre del club | **120** | 15 |
| Nombre corto del club | **40** | 6 |
| Rótulos de la competición (división, grupo) | **120** | 21 / 8 |
| Identificadores de federación (temporada, competición, grupo, equipo) | **40**, y **solo letras, números y guion** | 8 |
| Letra del equipo | **10**, letras y números | 1 |

**Los textos, con un tipo y no con `trimmed.isEmpty`**: la limpieza de `PlayerName` (forma compuesta, espacios
Unicode, sin caracteres de control ni de formato) **con su tope**, sin la regla de las dos palabras. Los
identificadores, con alfabeto cerrado: así la coordenada no puede llevar nada que cambie la URL de la federación
aunque alguien olvide codificarla (H-130).

| Opción | Por qué se descarta |
|--------|---------------------|
| Topes al límite de lo medido (p. ej., 20 para el nombre) | Lo medido es un club; otro, o la FCF, puede publicar rótulos más largos |
| Solo el tope del cuerpo | No para H-128: 109 KB de tramos ya congelaban la API |

**Lo que se asume a cambio.** Un texto legítimo más largo que su tope es un 422 que se resuelve subiendo el tope,
no un dato perdido.

### D-172 · Un comentario mide lo que ve quien lo escribe

**Lo que lo obligó a decidirse** (2026-12-08, auditoría 003, H-136). El tope de 500 del comentario lo contaba el
Dominio en caracteres visibles y la base en puntos de código: un comentario con emojis que el Dominio aceptaba lo
rechazaba la base, con un 500.

**Decisión** (el desarrollador): **500 caracteres visibles** (grafemas: un balón cuenta uno). El `CHECK` de la base
deja de ser una copia exacta, que no puede serlo porque Postgres no cuenta grafemas, y pasa a ser un **tope de
seguridad amplio** (2.000 puntos de código).

| Opción | Por qué se descarta |
|--------|---------------------|
| Contar puntos de código también en el Dominio | A quien escribe le "caben" menos caracteres de los que ve |

**Lo que se asume a cambio.** La base ya no repite la regla exacta: la sostiene el VO (H-120 decía *"copia"*, y era
una copia que medía distinto).

### D-173 · Un reenvío del directo es el mismo partido y el mismo equipo (enmienda a [D-165])

**Lo que lo obligó a decidirse** (2026-12-08, auditoría 003, H-137). [D-165] reconoce un reenvío por el `id` que pone
el móvil, y devuelve lo guardado *sin mirar nada más*. Un id repetido por error del cliente devolvía **otro** evento
con 200, y el nuevo se perdía sin aviso.

**Decisión** (el desarrollador): con un `id` que ya existe, es **reenvío** (200 con lo que hay, como hasta ahora) si
coinciden **partido y equipo**, y además **el jugador** en tarjetas y convocatorias. Si no, es un **choque de ids:
409**. El resto del cuerpo no se compara: el móvil puede reenviar una versión retocada del mismo evento, y eso
sigue siendo un reenvío; las correcciones van por `PUT`/`PATCH`.

| Opción | Por qué se descarta |
|--------|---------------------|
| Comparar el cuerpo entero | Un reenvío retocado sería un 409 que el móvil no sabría resolver |

**Lo que se asume a cambio.** Dos eventos distintos del mismo partido, equipo y jugador con el mismo id siguen
siendo indistinguibles de un reenvío: solo puede pasar si el móvil reutiliza un id, y entonces se queda el primero.

### D-174 · Las pasadas se leen también por temporada, filtradas y paginadas (enmienda a [D-89])

**Lo que lo obligó a decidirse** (2026-12-19, plan R14, decisión 1). La pantalla de Ingesta del backoffice contesta a
*«¿qué ha fallado?»*, y no a *«¿cómo va esta competición?»*: elegir competición ya se hace en la portada. Necesita
**las pasadas de toda una temporada, mezcladas**, con filtro por estado (por defecto, las fallidas) y por competición,
y paginadas: la temporada en curso lleva ya 557 pasadas. **No vale pedirlas competición a competición desde la web**:
el número de competiciones crece con el tamaño del club (la base de trabajo tiene 7, pero un club de 40 equipos pasa
de largo las 80), y abrir la pantalla costaría decenas de peticiones. Tiene que ser **una petición por página**, sea
cual sea el club. [D-89] decía que el registro «es el detalle, no la lista», y
que quitar el `competitionId` obligatorio lo convertiría en un segundo endpoint disfrazado.

**Decisión** (el desarrollador): **se amplía `listIngestionRuns`**, sin operación nueva.

- **Ámbito alternativo**, como `Absence`: `?competitionId=` **o** `?seasonId=`, uno de los dos obligatorio. Los dos
  juntos acotan (la competición dentro de la temporada; si no es de ella, lista vacía).
- **Filtro por desenlace**: `?outcome=failed|succeeded|accepted`; sin él, todas.
- **Paginación** con `?page` y `?perPage` (los parámetros comunes, §5.3), y la respuesta envuelta en
  `{ data, page, perPage, total }`. Desaparece `?limit=`.
- **El orden lo pone el servidor, antes de paginar**: `startedAt` descendente por defecto, con el `id` de desempate
  para que una página sea siempre la misma (como `Match`, §5.1). `?order=asc` lo invierte. El cliente **nunca**
  reordena una página: ordenaría solo las filas que tiene.

| Opción | Por qué se descarta |
|--------|---------------------|
| Una operación nueva, por temporada, dejando la de hoy | Dos operaciones casi iguales que mantener, con el mismo recurso detrás |
| Paginar con marcador («las 20 siguientes a esta») | No hay «página 2 de 5» ni se salta de página, y no es como el resto del catálogo |

**Lo que se asume a cambio.**
- **La respuesta cambia de forma** (de lista a sobre): hay que adaptar sus usos, dos ayudas de los escenarios de la web
  y las pruebas del servidor. No la usa ninguna pantalla todavía.
- **Una pasada que entra mientras se mira la página 2 corre todo un puesto**: una fila sale repetida o se salta. La
  ingesta corre tres noches por semana, más el ↻ a mano, así que será raro; recargar lo arregla.
- **Pide un índice** por `started_at` que sirva sin competición: el de hoy empieza por `competition_id`.

**Ampliada por [D-176]** (2026-12-19, decisión 4): `?outcome=` admite también `warning` y `review`.


### D-175 · El motivo de un fallo se lee en castellano, sacado de una tabla de patrones

**Lo que lo obligó a decidirse** (2026-12-19, plan R14, decisión 3). `IngestionRun.error` es el texto técnico del
error ([D-85]), pensado para quien programa:
`Application.FederationError.transportFailure(url: "https://www.rffm.es/…", reason: "…deadlineExceeded")`. La pantalla
de Ingesta la mira quien no programa, y necesita saber **qué ha pasado y qué hacer**: esperar, repetir o avisar. En la
base de trabajo hay tres clases: la federación no contesta a tiempo (28), no encuentra la competición (8) y un fallo
al guardar (3).

**Decisión** (el desarrollador): **el servidor devuelve la frase y el qué hacer ya escritos**, sacados de una tabla.

- **La tabla de patrones**, `ingestion_error_messages`: la federación (`rffm`…, o vacía para los fallos que no son de
  ninguna, como el de guardar), **una expresión regular** sobre el texto técnico, la frase, el qué hacer y el orden
  en que se prueban. La rellena una migración con los casos conocidos; no se esperan muchos más.
- **En la parte común de la base** (`public`, junto a `tenants`), una sola para todos los clubs: los errores de una
  federación son los mismos para cualquiera de sus clubs. Las federaciones no tienen tabla ([D-17]), así que la
  columna es el código del catálogo, sin clave ajena.
- **Se busca al leer**, en `listIngestionRuns`, y no se guarda al fallar: corregir una frase o añadir un patrón vale
  también para las pasadas antiguas. Son 20 filas por página contra unas pocas reglas.
- **La respuesta** lleva, junto al `error` de siempre, **`errorMessage`** y **`errorAdvice`**; los tres, solo en las
  fallidas. Si ningún patrón encaja, una frase genérica: el fallo no se conoce todavía y hay que pasar el texto
  técnico a quien mantiene la aplicación.

| Opción | Por qué se descarta |
|--------|---------------------|
| Un código corto (`errorKind`) que la web traduce | La frase quedaría en la web, y cada federación nueva pediría tocarla (el desarrollador) |
| Las reglas en un fichero de configuración | El desarrollador prefiere tabla; se cambia igual sin tocar código |
| Guardar la frase al fallar la pasada | Una frase corregida no llegaría a las pasadas que ya están |

**Lo que se asume a cambio.**
- **Los patrones miran el texto técnico**, que nombra tipos del código (`FederationError.transportFailure`): si se
  renombra uno, su patrón deja de encajar y sale la frase genérica. Se ve, y se arregla con una fila.
- **Una tabla en la parte común** es la primera que no es la lista de clubs; las migraciones comunes ya existen para
  `tenants`.

**Ampliada por [D-176]** (2026-12-19, decisión 4): la tabla sirve también a los avisos, y los campos pasan a llamarse
`message` y `advice`.


### D-176 · Los avisos de una pasada: su mensaje, su bloque y un estado propio (amplía [D-174] y [D-175])

**Lo que lo obligó a decidirse** (2026-12-19, plan R14, decisión 4). `skipped` ([D-85]) mezcla dos clases de cosas,
y el código ya las distingue (`IngestionSkip.Reason`): las que **se arreglan solas** en una pasada próxima —un
partido sin fecha, una fila de la clasificación de un equipo que el calendario aún no nombró, un partido arrastrado
por un equipo que se quedó fuera— y las que **necesitan a alguien** —dos candidatos igual de buenos, la fuente que
ha cambiado, un acta ilegible, un club con el nombre de otro—. Una pasada `succeeded` con de las segundas quedaba
escondida entre las buenas: en la 2026/27 de la base de trabajo, 18 de 414.

**Decisión** (el desarrollador):

- **Cada motivo, en la tabla de mensajes de [D-175]**, que pasa a ser de errores **y** avisos: la clase (error o
  aviso), la federación, la clave (el patrón en los errores, **el código del motivo** en los avisos), la frase, el
  qué hacer y, en los avisos, **el bloque**: «para mirar» o «se arregla solo». Una fila por cada uno de los 13
  motivos.
- **Un estado derivado, `warning`**: `succeeded` con algún señalado «para mirar». No se guarda: sale de `skipped` y
  la tabla al leer, como la frase. `outcome` sigue con sus tres valores, que son lo que pasó; la respuesta añade
  **`status`**: `failed`, `warning`, `succeeded` o `accepted`, las mismas palabras que el filtro.
- **`?outcome=`, un solo valor por opción del filtro**: `review`, `failed`, `warning`, `succeeded` o `accepted`, y
  sin nada, todas. **`review` («para revisar») = `failed` + `warning`, y solo lo sabe el servidor**: la web manda lo
  que se eligió, tal cual (el desarrollador). Filtra antes de paginar, como los demás.
- **`message` y `advice`** (los `errorMessage` y `errorAdvice` de [D-175]) van en toda pasada con algo que decir: en
  una fallida, los de su error; en una con avisos, los de su motivo «para mirar» más repetido. Y **cada señalado**
  trae su `message` y su bloque.

| Opción | Por qué se descarta |
|--------|---------------------|
| La web traduce «Para revisar» a `failed,warning` | La regla quedaría escrita a mano en la web (el desarrollador) |
| Guardar `warning` como un `outcome` más | Mezcla lo que pasó con cómo se lee; y cambiar un bloque obligaría a reescribir pasadas |
| Una tabla para errores y otra para avisos | Las mismas columnas dos veces |

**Lo que se asume a cambio.**
- **Filtrar por `warning` mira dentro del documento `skipped`** y cruza con la tabla: más caro que filtrar por una
  columna, en una tabla de cientos de filas por temporada.
- **Un motivo que se repite cada pasada** (el club con el nombre de otro, en el Senior A) **deja «Con avisos» cada
  pasada** hasta que alguien lo arregle. Es lo que se quiere: no se esconde.


### D-177 · El escudo del club se sube como la foto del jugador, y se guarda en PNG

**Lo que lo obligó a decidirse** (2026-12-19, plan R14, decisión 6). La pantalla Club corrige el nombre y el nombre
corto, y el desarrollador quiere también el escudo. `Club.crest_key` existe desde F0, pero nada lo escribe y
`getClub` devuelve `crestUrl` nulo (un `TODO` en `ClubHandler`). [D-115] lo dejó dicho: los escudos esperaban un
almacén, y la R6 ya lo montó para las fotos.

**Decisión** (el desarrollador): **el escudo reutiliza lo de las fotos.**

- **`PUT /club/crest`** (sube o cambia) y **`DELETE /club/crest`** (quita), con el cuerpo, los topes (5 MB, 30
  millones de puntos, 413) y los errores de `PUT /players/{playerId}/photo`. Responden el club entero, con su
  `crestUrl`.
- **El mismo almacén** ([D-115]), en su propia carpeta; con Supabase (R16), se muda con las fotos.
- **El mismo saneado** ([D-116]), **con dos diferencias**: **se guarda como PNG** y no como JPEG, porque un escudo
  suele traer el fondo transparente y en JPEG saldría un recuadro; y **se reduce a 256 puntos** en el lado largo, no
  a 800, porque sale pequeño y en cada pantalla.
- **El mismo enlace firmado de una hora** ([D-117]): `getClub` y `updateClub` devuelven por fin `crestUrl`.
- **La clave del fichero, como la de la foto** (una nueva en cada subida), y no derivada del `slug` como los de los
  rivales ([D-19]): con una clave fija, un escudo cambiado seguiría saliendo el viejo mientras dure el enlace.

| Opción | Por qué se descarta |
|--------|---------------------|
| Solo nombre y nombre corto | El almacén ya existe; dejar el escudo para otra rebanada no ahorra nada |
| Un `crestUrl` tecleado, una dirección de internet | La imagen viviría fuera de la aplicación: lo que [D-35] descartó para las fotos |

**Lo que se asume a cambio.**
- **El saneado escribe PNG por primera vez**: hasta ahora solo lo leía. La librería es la misma (`swift-png`).
- **Los escudos de los rivales siguen sin guardarse** ([D-19]): los trae la federación, y es otra historia.

**Precisada en la decisión 7** (`DW-63`): la web admite también el escudo en PDF y lo convierte a PNG antes de
subirlo; al servidor solo llegan PNG y JPEG, como aquí.


### D-178 · Las pasadas de más de 5 semanas se borran (enmienda a [D-85])

**Lo que lo obligó a decidirse** (2026-12-29, plan R14, `R14.8b`). El registro de las pasadas ([D-85]) crece en cada
disparo y nada lo recorta: en la base de trabajo, 679 filas en 12 semanas con 8 competiciones, unas 55 por semana; un
club con 80 competiciones haría unas 30.000 al año. Ordenarlas no es el problema (medio milisegundo hoy, y con índice
desde la R14): **es que no sirven para nada** pasadas unas semanas. Son datos de funcionamiento, sin valor ni para
estadísticas: cómo responde la federación es cosa de la federación (el desarrollador).

**Decisión** (el desarrollador): **borrado directo a las 5 semanas.**

- **Se borran todas las que empezaron hace más de 35 días**, sin excepciones: también las que se quedaron pendientes y
  la última de una competición. El plazo es fijo, en el código (`IngestionRun.retention`).
- **Lo hace el comando `ingest` al terminar cada club**, aunque alguna competición haya fallado; no hay otra tarea que
  instalar. El ↻ de la web no borra.
- **Si el borrado falla, la ingesta no**: queda un aviso en el log y el disparo siguiente lo vuelve a intentar.

| Opción | Por qué se descarta |
|--------|---------------------|
| Guardarlas todas | Crecen sin fin y nadie las lee |
| Guardar siempre la última de cada clase | Una excepción más para un caso raro: que nadie reintente en 5 semanas |
| Una tarea programada aparte | Otra cosa que instalar y vigilar, para un borrado de un instante |

**Lo que se asume a cambio.**
- **No se puede deshacer.**
- **Una temporada pasada sale vacía en la pantalla de Ingesta**, que tiene que decir que solo guarda las últimas 5
  semanas.
- **El estado de la ingesta ([D-89]) olvida un fallo de hace más de 5 semanas** que nadie haya reintentado: de «Con
  fallos» pasa a desactualizada, o a que nunca se sincronizó. Sigue avisando, porque la última sincronización con éxito
  vive en la competición (`last_synced_at`) y no se toca.

[D-01]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-02]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-03]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-04]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-05]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-06]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-07]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-08]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-09]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-10]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-11]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-12]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-13]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-14]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-15]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-16]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-17]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-18]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-19]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-20]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-21]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-22]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-23]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-24]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-25]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-26]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-27]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-28]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-29]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-30]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-31]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-32]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-33]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-34]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-35]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-36]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-37]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-38]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-39]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-40]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-41]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-42]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-43]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-44]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-45]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-46]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-47]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-48]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-49]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-50]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-51]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-52]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-53]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-54]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-55]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-56]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-57]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-58]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-59]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-60]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-61]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-62]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-63]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-64]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-65]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-66]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-67]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-68]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[Anexo de la Federación]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.1]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.2]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.3]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.4]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.5]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.6]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.7]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.8]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.9]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.10]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.11]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.12]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.13]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.14]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.17]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.18]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo FCF]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.1]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.2]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.3]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.4]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.5]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.6]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.7]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.8]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.9]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.10]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.11]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.11.3]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12.2]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12.4]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12.5]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.10.4]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.10.8]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[D-69]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-70]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-71]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-72]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-73]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-74]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-75]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-76]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-77]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-78]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-79]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-80]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-81]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-82]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-83]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-84]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-85]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-86]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-87]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-88]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-89]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-90]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-91]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-92]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-93]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-94]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-95]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-96]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-97]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-98]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-99]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-100]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-101]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-102]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-103]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-104]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-105]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-106]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-107]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-108]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-109]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-110]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-111]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-112]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-113]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-114]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-115]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-116]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-117]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-118]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-119]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-120]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-121]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-122]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-23]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[Anexo RFFM §F.3.1]: ./API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo FCF §C.13]: ./API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[D-123]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-124]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-125]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-126]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-127]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-128]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-129]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-130]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-131]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-132]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-133]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-134]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-135]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-136]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-137]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-138]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-139]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-140]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-141]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-142]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-143]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-144]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-145]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-146]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-147]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-148]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-149]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-150]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-151]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-152]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-153]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-154]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-155]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-156]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-157]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-158]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-159]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-160]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-161]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-162]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-163]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-164]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-165]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-166]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-167]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-168]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-169]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-170]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-171]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-172]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-173]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-174]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-175]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-176]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-177]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-178]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
