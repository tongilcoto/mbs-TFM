# AGENTS.md

Este fichero es la referencia principal para agentes (Claude Code y similares) que trabajen en este repositorio. `CLAUDE.md` redirige aquí.

## Qué es este proyecto

Proyecto (TFM) para la gestión técnica de pequeños clubs de fútbol españoles: gestión manual de estadísticas de sus distintos equipos, en todas las categorías (desde pre-benjamín a senior), pudiendo existir varios equipos por categoría.

El caso base es **un único club**. Como ampliación de alcance de negocio, el producto puede ofrecerse a **varios clubs** en modo **SaaS multi-tenant**, con dos modelos de propiedad: **gestionado por el proveedor** (instancia compartida con aislamiento por club) o **instancia dedicada del club** (sus propias claves). Esto no invalida el caso de un solo club.

## Documentación clave

**Transversal (todo el proyecto):**

- [docs/Project Seed.md](./docs/Project%20Seed.md) — origen y reglas del proyecto.
- [docs/Project HLD-001.md](./docs/Project%20HLD-001.md) — diseño de alto nivel (artefactos y relaciones).
- [docs/Plan de desarrollo backend pre backoffice-001.md](./docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md) — **cómo se construye**: los dos
  bucles (alcance y TDD) y las fases **F0–F10**: andamiaje primero, después la ingesta.
- [backend/Plan F10-001.md](./backend/Plan%20F10-001.md) — **la última fase, entregada el 2026-09-24,
  troceada en ciclos**: qué quedó decidido, el «Leer antes» de cada bloque y lo que se midió.
  Autocontenido: una sesión nueva arranca de ahí sin releer el LLD entero.
- [backend/Plan de auditoría-002.md](./backend/Plan%20de%20auditor%C3%ADa-002.md) — **la auditoría de lo
  construido tras la 001** (F6-bis → F10-ter) antes de montar `launchd` y abrir el backoffice: bloques
  A-8 a A-15, hallazgos H-51 a H-100, y una puerta por cada cosa que desbloquea. **Cerrada el
  2026-10-04**, con las tres puertas abiertas.
- [backend/Plan de auditoría-003.md](./backend/Plan%20de%20auditor%C3%ADa-003.md) — **la arquitectura, con el BFF
  ya de verdad** (64 operaciones): tres perspectivas, de las que la **1** —arquitectura limpia, agnosticismo de
  federación y la división BFF/ingesta— está **cerrada el 2026-12-07** (bloques A-16 a A-23, hallazgos H-101 a
  H-122, cero S1, cuatro S2). La 3 (accesos) espera a la auth.
- [backend/Plan de auditoría-003-P2.md](./backend/Plan%20de%20auditor%C3%ADa-003-P2.md) — **la perspectiva 2 de
  la 003, los datos que entran**: qué dato inválido aceptan las 64 operaciones que rompa una operación, la de
  ahora o una futura. Sin auth, no se audita contra un atacante; lo que es seguridad pura queda en su §10, el
  punto de partida de la perspectiva 3. **Cerrada el 2026-12-08** (bloques A-24 a A-30, hallazgos H-123 a
  H-139, **dos S1**, cuatro S2), y su ronda de arreglos (R-10 … R-17) **hecha**: cierra los once que no eran S4.
- [backend/Plan launchd-001.md](./backend/Plan%20launchd-001.md) — **la ingesta corriendo sola en el Mac**,
  con `launchd` y contra la base local de desarrollo. **Cerrado el 2026-10-11**: el agente dispara
  sábado, domingo y lunes y avisa si falla. La medida del `null` y el reintento (bloques M y R), **aplazados
  al despliegue**. Su manual de uso: [README §6.5](./backend/README.md#ingesta-programada).
- [docs/Plan de desarrollo backoffice-001.md](./docs/Plan%20de%20desarrollo%20backoffice-001.md) — **la web del backoffice,
  rebanada a rebanada**, **rehecho desde cero el 2026-10-15** revisando pantalla por pantalla con el
  desarrollador: los objetivos, cómo se trabaja (qué va en el plan y qué en los anexos), el mapa de pantallas
  revisado contra el catálogo y **las 16 rebanadas** con las operaciones de cada una (las 85, repartidas; eran 83 hasta `D-102`). La
  10, Estadísticas, necesita peticiones que **no están en el catálogo**. Desde la rebanada 1, cada una tiene
  su propio plan, `docs/Plan de desarrollo R<n> <nombre>-001.md`, con su ficha, sus pasos y lo que se comprobó: la 1, [Portada base](./docs/Plan%20de%20desarrollo%20R1%20Portada%20base-001.md), **cerrada el 2026-10-20**; la 2, [Alta de equipo](./docs/Plan%20de%20desarrollo%20R2%20Alta%20de%20equipo-001.md), **cerrada el 2026-10-24**; la 3, [Enganche](./docs/Plan%20de%20desarrollo%20R3%20Enganche-001.md), **cerrada el 2026-10-27**; la 4, [Resultados](./docs/Plan%20de%20desarrollo%20R4%20Resultados-001.md), **cerrada el 2026-11-13**; la 5, [Portada del boceto](./docs/Plan%20de%20desarrollo%20R5%20Portada%20del%20boceto-001.md), **cerrada el 2026-11-14**, con su mini-fase `R5.12` hecha el mismo día; la 6, [Plantilla](./docs/Plan%20de%20desarrollo%20R6%20Plantilla-001.md), **cerrada el 2026-11-22**; la 7, [Acta del partido](./docs/Plan%20de%20desarrollo%20R7%20Acta%20del%20partido-001.md), **cerrada el 2026-11-27**; la 8, [Ausencias](./docs/Plan%20de%20desarrollo%20R8%20Ausencias-001.md), **cerrada el 2026-11-29**; y entre la 8 y la 9, la mini-fase [Mejora del acta](./docs/Plan%20de%20desarrollo%20Mejora%20del%20acta-001.md), **cerrada el 2026-12-01**; la 9, [Competiciones](./docs/Plan%20de%20desarrollo%20R9%20Competiciones-001.md), **cerrada el 2026-12-03**; la 10, [Estadísticas](./docs/Plan%20de%20desarrollo%20R10%20Estadisticas-001.md), **cerrada el 2026-12-06**. El primer intento, con fichas y decisiones sin revisar, se borró el
  2026-10-16; queda en la historia de git (commit `d6a16e6`).

**Por módulo** (ADR = decisiones; LLD = diseño de bajo nivel; Docs = material de apoyo):

| Módulo | ADR | LLD | Docs |
|--------|-----|-----|------|
| **API backend + Base de datos** | [ADR-API_y_BBDD-001](./docs/ADR-API_y_BBDD-001.md) — tecnología BD/API y despliegue (ver resumen abajo) | [API_y_BBDD LLD-001](./docs/API_y_BBDD%20LLD-001.md) — arquitectura Clean/Hexagonal/DDD, modelo de datos, ORM, contrato API · Anexos: [Decisiones de diseño — bitácora](./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) · [Federación de Madrid (RFFM)](./docs/API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md) · [Federación de Cataluña (FCF)](./docs/API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md) | [mockups móvil](./docs/design-assets/mobile/) · [OpenAPI](./backend/Sources/APIContract/openapi.yaml) · [Guía de alta de una federación nueva](./docs/API_y_BBDD%20Guia-Alta-Federacion-001.md) — qué implementa el adaptador, con qué datos y qué promete, para las tres ingestas y el enganche (A-9) |
| **Web backoffice** | [ADR-Backoffice-001](./docs/ADR-Backoffice-001.md) — **cerrado el 2026-10-12**: web que se descarga al navegador, Vue + TypeScript, descripciones de datos generadas del catálogo, PrimeVue, dos máquinas en Fly.io (Caddy + web, y la API sin dirección pública) y pruebas con Vitest y BDD (Playwright + Cucumber) con accesibilidad · [CORS explicado sencillo](./docs/lessonsToLearn/CORS%20explicado%20sencillo%20-%20la%20web%20y%20la%20API%20en%20la%20misma%20direcci%C3%B3n.md) · [La web del backoffice por dentro](./docs/lessonsToLearn/La%20web%20del%20backoffice%20por%20dentro%20-%20el%20andamiaje%20de%20la%20rebanada%200.md) — documento de estudio de la rebanada 0, para quien no viene del desarrollo web | [Backoffice LLD-001](./docs/Backoffice%20LLD-001.md) — **cerrado el 2026-10-14** (§1–§11; el inicio de sesión, reservado para el final): cómo se organiza y se comporta la web en todas sus pantallas (carpetas, `/api/v1`, peticiones, errores, formularios, mapa de pantallas, datos de la federación, club, tema, accesibilidad y pruebas); las fichas de cada pantalla van en el plan de desarrollo · Anexo: [Decisiones de diseño — bitácora](./docs/Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md) — el porqué de cada regla del LLD (`DW-nn`); lo que cambia lo que responde el servidor va en la bitácora del backend | [Borrador inicial](./docs/backoffice_initial_draft.md) — el encuadre acordado antes de abrir el módulo: rebanadas verticales (pantalla + sus endpoints), la ingesta en local con `launchd` como prerrequisito, y la autenticación al final |
| **App iOS** | *(pendiente)* | *(pendiente)* | — |
| **App Android** | *(pendiente)* | *(pendiente)* | — |

## Decisiones de diseño transversales (detalle en el LLD-001)

- **El backend son tres módulos sobre un modelo de datos común** (§2.1): **BFF** (REST para backoffice y
  apps), **ingesta** de la API de la federación, y **gestión de usuarios** (transversal).
- **Cada entidad tiene un solo dueño de escritura** (§5.1), en tres papeles: *entrada de la ingesta*
  (`Season`, `Competition` — las crea el administrador), *salida de la ingesta* (`OpponentClub`, `Match`,
  `Round`… — solo corregibles) y *dominio manual* (`Player`, `Goal`, `Card`…). Regla:
  **el BFF corrige lo que la ingesta trae; no crea ni borra filas *emparejadas* con la federación.**
  Al tocar el spec o el LLD, respetar esta frontera: no añadir `POST`/`DELETE` a entidades de salida.
- **`Team` es la excepción, y es deliberada** (`D-66`): el club forma el equipo, lo inscribe en la
  federación y **solo entonces** la federación publica calendario — es fuente de verdad del *calendario*,
  no del *equipo*. Así que `Team` tiene `POST` (sin ningún dato de federación) y `DELETE` **mientras no
  esté emparejado**; un equipo sin código en ninguna inscripción no tiene segundo escritor. **El código de
  la federación de un equipo propio va en su inscripción de cada competición, no en `Team`** (`D-101`): el
  número es la plaza del club en la división, y la letra puede pasar a otro número de un año a otro. **El rival, en
  cambio, es de una temporada** (`D-104`): lleva `season_id`, y cada temporada tiene sus filas. La otra mitad de la
  regla, sin la cual esto no se sostiene: **la ingesta no crea equipos propios**, así que todo lo que
  encuentra y no reconoce es de un `OpponentClub`. `gender` y `modality` pasan a ser identidad de alta:
  van en `CreateTeamRequest`, nunca en el `PATCH`.
- **El copia-pega de la URL de la federación vive en el equipo, no en la competición** (`D-67`):
  `POST /v1/teams/{id}/federation-link` (+ su `/preview`) engancha, crea en cascada `Season` y
  `Competition` si hacen falta y **encola** la primera ingesta → **202**, no 201. Su razón escrita —que la
  FCF costaba ~34 peticiones— **caducó** (hoy cuesta una, `D-74`) y **está rehecha en F3**: el `202` se
  mantiene porque lo caro es lo que viene *detrás* del calendario —~240 partidos y **un escudo por club** que
  descargar y subir a Storage (`D-19`)— y porque encolar es lo que permite reintentar sin romper el enganche.
  F10 tiene que medirlo para cerrarlo del todo. `POST /v1/competitions` se conserva solo como vía para
  semillas, *scripts* y tests.
- **La cadena de emparejamiento tiene tres pasos, y los tres se escribieron en F4 con enmienda** (§3.7):
  el paso 2 de equipos compara **la clave única entera** —nombre normalizado, categoría, **letra**, género y
  modalidad—, porque *"nombre más categoría"* fusionaba el "Infantil A" y el "Infantil B" del mismo club
  (`D-77`); el *"si no"* que encadena los pasos significa **"si el anterior no resolvió"**, no *"si el dato no
  viene"*, o `D-76` no llega a ocurrir nunca (`D-78`); y cuando el paso inexacto encuentra dos, **no se
  decide: se reporta** (`D-79`). Al tocarla, dos cosas: la *"marca para revisión manual"* de §3.7 **no es una
  columna** —es el escalón que devuelve la cadena—, y el paso 2 **no puede alcanzar equipos propios sin
  enganchar**, que es el límite que `D-76` le dejó escrito.
- **`modality` y `gender`, cuando el equipo lo crea la ingesta, los hereda de su `Competition`** (§3.2, `D-07`, `D-58`): los dos entran en la
  clave única de `Team` y **ninguno es campo de escritura de `Team`**. La federación no publica género por
  equipo —va en el nombre de la competición—, así que el `/preview` lo propone y el administrador lo confirma
  en el alta. No devolver `gender` a `UpdateTeamRequest`: una inferencia mal puesta ahí no da un dato feo, da
  un 409 de unicidad.
- **La inscripción del equipo lleva la competición, y eso se decidió antes de que la tabla existiera**
  (`D-68` + enmienda): `TeamRegistration` es `(team_id, season_id, competition_id?)`. La razón no es
  rendimiento —derivar la pareja de `Match` cuesta milisegundos, medido en §9.12— sino que **hay un instante
  en que el sistema sabe que un equipo va con una competición y no lo puede leer**: entre el `202` del
  enganche (`D-67`) y la primera pasada no existe ni un `Match`. Es el mismo agujero que creó la entidad en
  el eje de la temporada, tapado ahora en el de la competición. **No es `Participation`** (`D-27`): la
  escribe el club, no la ingesta. Al tocarla: el `UNIQUE` de tres columnas va con **`NULLS NOT DISTINCT`**, y
  la coherencia con la temporada es una **FK compuesta**, no una guarda.
- **Una migración aplicada es inmutable, y el esquema de un club no depende de cuándo se dio de alta**
  (`D-90`, §4.6). Lo segundo está **medido** y es la buena noticia: un alta limpia y un club migrado en tres
  lotes de tres días dan el mismo esquema **byte a byte** —cuatro caminos, un solo `md5`—, y no por
  disciplina: `provision-tenant` no tiene juego propio, llama a la misma función que `migrate-tenants`. Lo
  primero es la única vía que queda para romperlo, y **ya pasó una vez**: `_fluent_migrations` guarda el
  **nombre** de la migración, no su contenido, así que un *schema* que ya la aplicó **no recibe jamás** una
  edición posterior de su `prepare`, sin error y sin aviso. Al añadir una tabla en F7/F8/F10: se añade al
  final de la lista **que le toque por FK**, y lo que haya que corregir de una vieja va en una migración
  **nueva**. Y si el recorrido encuentra un club roto **se para** —correcto por `D-86`: una migración a
  medias *es* estado a medias— diciendo de quién era.
- **La federación es un catálogo en código, no una tabla** (§3.6): soportar una nueva exige un adaptador.
  **Y ese adaptador es dueño del universo de datos de su federación de punta a punta** (`D-97`): su URL, su
  JSON, dónde pega la letra del equipo, cómo codifica la modalidad. Nada de eso es conocimiento del *core*,
  y la consecuencia es la que hay que proteger: **cada federación nueva se escribe sin tocar la anterior**.
  Por eso `coordinate(fromCalendarURL:)` va en `FederationClient` y no en un puerto aparte — el criterio para
  admitir un método nuevo ahí es *"¿es conocimiento del universo de esa federación?"*, no *"lo necesita un
  caso de uso"*. **Escrito en F10 (Bloque B), y con tres cosas que no se ven en la firma:** va **sin
  implementación por defecto** —así el adaptador que venga no puede nacer sin leer su propia URL, y el
  compilador lo dice en vez de la ejecución—; **no es `async`**, porque es la única operación del puerto que
  no habla con la fuente; y **rechazar la URL que no es suya es también del adaptador**, que es quien conoce
  su *host* — el llamante llega por club → `Club.federation` → `FederationClientProvider` y **no sabe de qué
  federación es lo que le han pegado**. Lo que sale del adaptador es un `DomainError`, no su error interno:
  ver el criterio del 400 abajo.
  Lo que sí es dato es cuál es la del club (`Club.federation`), una por tenant. El catálogo describe también
  **qué sabe hacer** cada proveedor, no solo sus coordenadas (`D-17`, `D-55`).
- **Los dos proveedores se parecen mucho más de lo que dicen los documentos antiguos, y eso es reciente.**
  El 2026-08-28 se descubrió que **la FCF ha rehecho su web y ahora publica una API JSON** ([D-74],
  [Anexo FCF §C.10]): coordenada de tres códigos numéricos como la de Madrid, calendario entero en **una**
  petición, identificador de partido (`CODACTA`) e identificador de club como campo propio. **§C.1–§C.9 del
  anexo FCF están obsoletas** — describen el sitio de raspado anterior. De las diferencias que ese anexo daba
  por medidas, **solo sobrevive una**: la FCF publica **únicamente la clasificación vigente** (`D-55`,
  reverificado), así que las jornadas anteriores al alta se calculan (`D-15`).
- **Y aun pareciéndose tanto, la FCF está hoy FUERA DEL ALCANCE, decidido y medido** (`D-95`,
  [Anexo FCF §C.12]). No por trabajo: porque **su clasificación está rota en origen** —`played`, `won`,
  `drawn` y `lost` llegan concatenando casa y fuera sin separador, y su propia web los pinta en crudo—,
  porque **dice que no con el contenedor vacío** en vez de con `null`, lo que ante la retirada de `D-94`
  vaciaría un ranking entero sin dejar fallo, y porque **cambió de forma en 23 días y hacia atrás**. Al
  tocar cualquier cosa que mencione la FCF: el catálogo del Dominio **sigue declarando sus capacidades** —es
  lo que `D-17` pide— y la raíz de composición **devuelve `nil` a propósito**; las dos cosas a la vez son el
  diseño, no una incoherencia. **No quitar `.fcf` del enumerado** (`D-90`) y **no escribir su adaptador**
  hasta que se cumpla la condición de reapertura, que está escrita y se comprueba en una llamada.
- **Esas dos razones caducadas se rehicieron en F3, y ninguna regla cambió: cambiaron de argumento.**
  `D-56` (*ausente o vacío nunca sobrescribe*) ya no se apoya en que la FCF borre nada —no lo hace: 240 de
  240— sino en que **los dos errores no cuestan lo mismo** (`D-75`): ignorar un vacío real se corrige solo en
  la pasada siguiente; escribir un silencio pierde el dato y `Match` no tiene `PATCH`. La cadencia semanal de
  §5.6 sigue siendo **requisito**, pero por `D-55` —la clasificación de la FCF no se puede pedir hacia
  atrás—, no por la fecha. Y el `202` de `D-67`, arriba. **La lección se repite: una regla puede sobrevivir a
  su ejemplo, pero hay que ir a comprobarlo.**
- **Una coordenada equivocada no falla: devuelve el calendario de otra competición** (`D-84`, **con enmienda
  del 2026-09-02**). Lo que la entrada decía —que la RFFM reutiliza los códigos entre temporadas— **es falso**:
  cada temporada recibe un bloque nuevo (PREFERENTE AFICIONADO G1 es `24037456` en 25-26 y `26737701` en
  26-27). Lo cierto, medido: **`competicion`+`grupo` lo determinan todo y `temporada` se ignora**. La
  conclusión no cambia —la guarda sigue haciendo falta— pero **el riesgo principal sí**. Y ojo con cómo se
  cuenta, que es fácil contarlo mal: **los códigos no caducan solos con el tiempo.** Siguen apuntando
  exactamente a lo mismo —*"Primera Cadete Grupo 4 **de 25-26**"*—, y servir eso es correcto. Lo que pasa es
  que **la coordenada lleva la temporada dentro y nada en la respuesta lo dice**, así que el fallo lo comete
  un humano en el alta: al llegar la temporada nueva se copian los códigos del año pasado y la ingesta
  sincroniza 2025 en una competición marcada como 2026, sin un solo error. Y **no da 404 nunca** en esa ruta:
  con `competicion`/`grupo` inexistentes responde `200` con `calendar: null`, y con otra `temporada`
  responde `200` con el calendario **de los mismos códigos** e **ignora el parámetro**. Consecuencias:
  confirma con dato la regla de §3.5 (`Competition` se identifica por `season_id` **+**
  `federation_group_id`); obliga a la ingesta a **comparar el nombre contra `Competition.federation_name`
  antes de escribir**; y le da al canario de Plan §4.4 **cuatro** señales en vez de dos. Al tocar cualquier
  adaptador de federación: **una premisa sobre un sistema de terceros no se hereda, se mide** — ésta llevaba
  escrita desde F2 y era falsa.
- **Y el nombre no distingue temporadas, así que hacen falta dos guardas y no una** (`D-91`,
  [Anexo RFFM §F.17], medido el 2026-09-13 sobre PRIMERA CADETE G4). Los rótulos `competicion` y `grupo` son
  **idénticos** en 25-26 y 26-27, de modo que la guarda del nombre caza *"me equivoqué de competición"* y es
  **ciega** al error que ocurre cada verano, *"me traje los códigos del año pasado"*. La señal que no puede
  ser eco son **las fechas**, que se van un año entero: la pasada exige que **la mediana** de las fechas del
  calendario caiga en la ventana de la `Season`. **Mediana** y no *"todas dentro"* —un aplazado a julio
  tumbaría la competición para siempre— ni *"que solapen"* —un solo aplazado la haría pasar—. Las dos guardas
  son complementarias, y **la de las fechas vale también para la FCF**, que no publica nombre pero sí fecha.
  Y una lección de método que ya va por la tercera vez: **el dato estaba medido desde el 2026-09-02 y la
  conclusión que se sacó de él era incompleta** — la tabla de §F.16 ya mostraba el mismo nombre en las cuatro
  filas. *Hay que volver a leer una medición cuando se construya algo encima.*
- **Y medir no basta cuando la fuente te devuelve tu propio parámetro** (`D-84` enmendada,
  [Anexo RFFM §F.16]). El `calendar.temporada` de la RFFM **es el eco de lo que le pediste**, no un dato suyo:
  con los códigos de 2025-26 y `temporada=22` responde *"2026-2027"* y sirve los partidos de 2025-26. Así se
  escribió mal `D-84` en F5, **midiendo**. La regla que se añade: **desconfiar de todo campo que se parezca a
  lo que enviaste**, y buscar una señal que no pueda ser eco — aquí, las fechas de los partidos.
- **El recorrido de la ingesta no se detiene en el primer fallo, y eso solo es seguro por dos cosas que ya
  estaban puestas** (`D-86`): la pasada es **atómica** (`D-83`) y **deja constancia** de su fallo (`D-85`). La
  unidad de aislamiento es la **competición**: abortar haría que una sola coordenada equivocada —de las que
  `D-84` demuestra que existen y que no dan error— dejara sin sincronizar a todo lo que va detrás. Las dos
  mitades son inseparables: **se continúa y se apunta**, y el comando sale con código distinto de cero.
  **Y eso vale para el fallo de datos, no para el de la base** (`D-86` enmendada el 2026-09-12, H-23): el
  ámbito que escribe la constancia usa **el mismo recurso que acaba de fallar**, así que con la base caída el
  recorrido continuaba sin apuntar nada — exactamente lo que `D-86` declara inseguro. Ahora se **para**, y para
  distinguir un caso del otro **se le pregunta a la base si sigue ahí** en vez de clasificar el error: los
  códigos de un `PSQLError`, un *pool* agotado y un relevo del *pooler* son una premisa sobre un sistema ajeno
  (`D-84`). Se para también el recorrido de los clubes que faltan, porque el *pool* y el Postgres son **uno
  solo** (§6.4) y la caída no está aislada por club. Lo que **no** se aplaza al parar: las competiciones sin
  intentar no han movido su `last_synced_at` y entran enteras en el disparo siguiente. Ojo al
  copiar esto a las migraciones por tenant (§9.3): **no es la misma pregunta** — una migración a medias deja
  *schemas* a distinta versión y nada que lo diga.
- **La cadencia de la ingesta vive fuera del proceso; lo que el código trae es un antirrebote** (`D-87`). No
  hay temporizador dentro del servidor: lo dispara un cron (§5.6 pide **lunes** + fin de semana). El
  `--min-interval-hours` (6 por defecto) es un **mínimo** que hace inofensivo un disparo de más — **no es el
  tope semanal**, que es un máximo y lo hace cumplir el calendario de disparos. Y **la competición que nunca
  se sincronizó entra siempre**: sin esa excepción, la recién dada de alta por el enganche de `D-67` esperaría
  para siempre. Lo encontró la comprobación de mutación, no un rojo.
- **`LeagueScorer` no tenía clave de negocio, y era la única de la salida de la ingesta sin ella** (`D-93`).
  §3.5 enumera las unicidades del modelo y esa entidad **no aparecía**; mientras el ranking no se ingería no se
  notaba. La alternativa aparente —`(competición, nombre, equipo)`— **la desmiente el propio *spec***, que dice
  en la descripción del `id` que *"`fullName` no es identificador: dos jugadores pueden llamarse igual"*. La
  clave es **`federation_player_id`**, que las dos federaciones publican (`codigo_jugador` / `codjugador`) y
  que está medido: 426/426 filas únicas y no vacías. Es obligatorio —al revés que sus tres hermanas, que son
  anulables porque sus entidades tienen un estado intermedio— y **no viaja en el DTO**, igual que `synced_at`.
- **Y es la única salida de la ingesta que *borra*** (`D-94`). `D-75` dice que lo que la fuente deja de
  publicar no se destruye, y por eso ningún otro repositorio tiene `delete`. La condición que autoriza la
  excepción es **"la tabla es estado vigente y no histórico"**, y solo la cumple ésta: una fila de
  clasificación es la foto de una jornada que ya pasó y sigue siendo verdad; un goleador que el proveedor dejó
  de publicar es una fila **indistinguible de las buenas** dentro de una tabla que afirma ser la de hoy. La
  retirada va por la marca `synced_at` y **dentro del mismo ámbito que la escritura**, para que una caída a
  mitad no pueda dejar la tabla vacía. Al añadir la séptima salida de la ingesta: **si tiene jornada, es
  histórico y no se borra**.
- **El módulo de ingesta asoma exactamente dos endpoints, y el `POST` no crea filas de resultado**
  (`D-88`, **enmendada por `D-96`**: sí crea una fila `accepted` —sin un solo campo de la pasada— para
  que el backoffice pueda enterarse leyendo; quien escribe **el dato** sigue siendo el job).
  `GET /v1/ingestion-runs` lee el registro; `POST /v1/ingestion-runs` **pide que el job pase** —el cuerpo no
  lleva ni un campo de la pasada, lleva qué sincronizar, igual que `Competition` como entrada (`D-16`)—, y
  responde **200** con una competición (cabe en la respuesta) o **202** con una temporada (decenas de
  competiciones y ~240 partidos cada una: es `D-67` un nivel más abajo). El `202` **planifica antes de
  responder**, para que una `seasonId` inexistente dé 404 y no un 202 con un fallo invisible detrás. **Y ese
  recurso es el *detalle*, no la lista** (`D-89`): el resumen —*"¿está al día?"*— viaja con la competición
  (`ingestionHealth`, `lastIngestionAt`) como derivado de lectura. Ojo con la trampa: `last_synced_at` **no**
  sirve para saber si algo va mal, porque una pasada fallida hace `rollback` sin tocarla (`D-83`). El cuerpo
  lleva **lista** de competiciones porque la pantalla que lo usa son equipos con una casilla al lado: marcar
  tres es **una** acción del usuario. Y diseñarlo destapó §9.12 — **ninguna lectura sirve la terna *(equipo,
  temporada, competición)***, que es lo que el backoffice llama *"un equipo"*; hoy costaría N+1 peticiones.
  No es fallo del modelo (la participación se deriva por diseño, `D-27`/`D-28`): es una vista derivada que
  falta.
- **La cascada del enganche presta la categoría del EQUIPO a la competición que crea, y eso no es una
  elección entre varias** (F10, Bloque C). La federación **no publica la categoría de edad** —va en el
  nombre, como el género— y `FederationLinkRequest` no la lleva: el contrato pide `gender` y no la edad. Así
  que cuando la cascada de `D-67` crea la `Competition`, `ageCategory` sale del equipo que se está
  enganchando, `modality` de la coordenada (`tipojuego`) y `gender` del cuerpo. La consecuencia hay que
  leerla entera para no confundirla con un descuido: **en el alta de una competición nueva la edad cuadra
  por construcción**, y de las tres que `identityMatches` compara (`D-58`, §3.2) las que de verdad muerden
  son las otras dos. La tercera se cobra cuando **la competición ya existe** —la que dio de alta otro equipo
  o `seed-competition`—, que es exactamente el caso de `D-58`: el Cadete A enganchado a la juvenil. Por eso
  el `/preview` enseña **la identidad de la fila** cuando la hay y **los rótulos de la fuente** siempre: los
  rótulos están para *reconocer* el grupo (`D-16`), la identidad para *decidir* si esto va a dar un 409. Y
  por eso la negativa vive en el Dominio (`Team.requireIdentityMatches`) y no en el caso de uso: la otra
  puerta que afirma esta correspondencia a mano —`POST /teams` + `PUT /registrations`, del backoffice—
  **sigue sin fase**, y tendría que acordarse de escribirla otra vez.
- **Y la abre el `202`, la cierra la pasada, y el mecanismo es el mismo por las dos puertas** (F10-bis).
  `IngestionOutcome.accepted` no es un estado que alguien ponga y otro mire: es **una fila que transita**. La
  escribe quien acepta —el enganche de `D-67` y el `POST /v1/ingestion-runs`, los dos `202`— y la **cierra la
  propia pasada**, que **adopta** su `id` y su `startedAt` en vez de escribir una fila nueva. Adoptar y no
  *"escribo la mía y cierro la otra"* tiene un motivo exacto: `closed(as:at:)` arrastra los contadores **del
  informe sobre el que se llama**, y los de una fila aceptada son ceros — cerrando la otra, el resultado
  quedaría en una fila y los contadores en ninguna. Consecuencias al tocar esto: `record` es ***upsert* por
  `id`** y ya no *"solo inserta"* (la excepción está razonada en el puerto), `findAccepted` **filtra por
  `outcome` y por `kind`** —sin lo primero, la pasada del cron adoptaría la fila cerrada de la semana pasada
  y la ingesta se caería en la segunda pasada de cada competición, medido con mutación—, y **aceptar dos
  veces no deja dos filas**, porque la pasada cierra una. De regalo, una propiedad que nadie pidió: si el
  proceso muere entre el `202` y la pasada, **la siguiente pasada *de esa competición* cierra lo que quedó
  abierto** — que no es lo mismo que *"la siguiente del cron"* (A-11·H-57, medido): el antirrebote la aplaza
  hasta 6 h después del último éxito, y **una competición fuera de la temporada vigente no la recorre el cron
  nunca**, así que su fila se queda `accepted` hasta que alguien la pida por `-c`. **Y dos pasadas pueden
  adoptar la misma fila** —el cron encima del botón—, así que desde el arreglo de A-11·H-55 hay tres piezas y
  ninguna sobra: `record` **no pisa una fila ya cerrada** (la bloquea con `FOR UPDATE` y devuelve
  `.alreadyClosed`, y la pasada que llegó tarde escribe **la suya**); el ámbito que escribe de las tres
  pasadas **empieza bloqueando la competición** (`CompetitionRepository.lock`), para que dos pasadas
  escriban una detrás de otra; y el `202` **no encola lo que este proceso ya tiene en marcha**
  (`IngestionsInFlight`). La tercera es memoria del proceso **a propósito**: una fila `accepted` no dice si
  alguien trabaja en ella —puede ser huérfana—, y negarse por *"ya hay fila abierta"* dejaría una huérfana
  sin poder reintentarse desde el botón.
- **La fila `accepted` de `D-96` va DENTRO del ámbito de su cascada, al revés que la constancia de `D-85`.**
  No es una incoherencia: son dos cosas distintas con el mismo nombre de tabla. El registro de `D-85` vive
  en su **propio** ámbito precisamente para que el `rollback` de la pasada fallida no se lleve la constancia
  **del fallo**; la fila `accepted` es la constancia de que **esto se ha aceptado**, y sin la cascada no hay
  nada que aceptar — una fila prometiendo una pasada sobre una competición que el `rollback` se llevó es
  peor que no tener fila. Al tocar cualquiera de las dos: la pregunta no es *"¿dentro o fuera?"* sino
  *"¿qué deja de ser verdad si la transacción se deshace?"*.
- **Ojo con el atajo "RFFM = JSON, FCF = *scraping*": ya no vale por partida doble.** La FCF es JSON puro; y
  en la RFFM el **calendario sigue siendo HTML** con el JSON dentro de un `__NEXT_DATA__` embebido
  ([Anexo RFFM §F.7, §F.15]) — solo sus rutas `/api/…` son JSON directo. Evidencia campo a campo en los
  anexos y en `docs/Federation APIs examples/`; **no deducir nada de memoria, y revalidar el anexo antes de
  escribir su adaptador** — es la lección de `D-74`.

## Dónde va cada cosa al documentar

El LLD de API/BD se dividió en tres ficheros **por naturaleza del contenido**, no por tema (decisión `D-26`).
Al escribir documentación nueva, aplicar este criterio:

| Si el contenido… | Va a |
|------------------|------|
| lo necesita alguien **para escribir el código** | el **LLD** (normativo) |
| es la razón por la que se **descartó otra opción** | el **Anexo de Decisiones** (bitácora, entradas `D-nn`) |
| es una **observación sobre un sistema de terceros** (muestras, deducciones) | el **Anexo de la Federación** |

Tres señales de que algo **no** es LLD aunque lo parezca: una **tabla de opciones con veredicto**, una
narrativa **"antes pensábamos X, ahora Y"**, o un **volcado JSON**. El LLD enuncia el *qué* en una línea y
enlaza con `[D-nn]`. Detalle campo a campo de los DTOs: **solo** en el spec OpenAPI, nunca duplicado en el
LLD (`D-25`).

### Al cerrar una fase (o una mini-fase): los sitios que el cierre no toca solo

Cada cierre escribe su detalle en su plan y su lección al final de este fichero, y **eso no basta**: la auditoría
002 (`A-8`·H-51) encontró *"F10 en curso"* cuatro secciones por encima de *"F10 entregada"*, y el README parado
en F8 con seis cifras viejas. La deriva cae siempre en lo que el cierre no tiene delante, así que el cierre no se
da por hecho sin estos seis pasos:

1. **El recuento, medido y no copiado**: `REQUIRE_DB=1 swift test --xunit-output /tmp/x.xml`, y el total
   **leído del XML** (`grep -c '<testcase ' /tmp/x-swift-testing.xml`), no de la línea de resumen (H-07).
2. **La cabecera del [README](./backend/README.md)**: §0 (fases entregadas, recuento, tabla de operaciones y
   *"las otras N"*), el recuento y la duración de §5, la tabla de filtros de §5 con los de la fase, y las tablas
   de §3 si la fase añadió una.
3. **«Estado actual» de este fichero**, y el rótulo de su plan en «Documentación clave».
4. **Los rótulos de su plan de fase**: cada `### Bloque` con su ✅, y la cabecera con la fecha de cierre.
5. **Las cifras que la fase movió**, buscadas por el número viejo en todo el árbol y no solo en los ficheros
   que se tocaron: `grep -rn "<cifra vieja>" AGENTS.md backend/*.md docs/ backend/Sources backend/Tests`. Sirve para
   tests, migraciones, operaciones del `filter`, motivos de `IngestionSkip.Reason`, códigos `Problem` afirmados…
   Una cifra que va acompañada de *"los N que faltan"* se mueve **con** ella.
6. **Si la fase tocó el puerto de federación, o lee algo que publica la federación** (un fichero de datos por
   federación, una regla sobre nombres u horas…): la **cabecera de `FederationClient.swift`** (quién llama y las
   promesas), la **[guía de alta](./docs/API_y_BBDD%20Guia-Alta-Federacion-001.md)** (sus métodos, sus pasos y su
   §10), el **catálogo de capacidades** de `FederationCode`, y la pregunta *¿vale para cualquier federación, o
   solo para la RFFM?*. La auditoría 003 (A-19, A-23) encontró cinco hallazgos con esta misma causa: tres métodos
   que escribieron sus promesas solo en su comentario, una capacidad que nadie declaró y dos datos de la RFFM
   convertidos en regla del núcleo (H-104, H-105, H-115, H-121, H-122).

Las cifras de un registro fechado (*"Hecho el …: 537 → 539 tests"*) **no se tocan**: son historia y son
correctas. Lo que se actualiza es lo que dice *"hoy"*.

## Decisiones técnicas (resumen — detalle y razones en el ADR-API_y_BBDD-001)

- **Base de datos:** PostgreSQL gestionado en **Supabase** (BD + Auth + Storage), **región UE** (RGPD; datos de menores).
- **API backend:** **Swift — Vapor + Fluent** (ORM oficial), estilo **REST** con **OpenAPI**. API *tenant-aware*.
- **Contrato de la API: *design-first*** (`D-65`). El *spec* es la **fuente de verdad** y de él se generan los tipos
  y el `APIProtocol` con `swift-openapi-generator` + `vapor/swift-openapi-vapor`. **Al tocar el *spec*, tenerlo
  presente: el generador emite tipos, no validación** — ignora `readOnly`, `pattern`, longitudes, rangos,
  `minProperties`, `default`, `tags` y `security`. Esas reglas las hace cumplir el **Dominio** (Value Objects) o el
  *handler*, según la tabla de reparto del LLD §5.5. No dar por hecho que declararlo en el YAML lo hace cumplir.
- **Autenticación:** **Supabase Auth** (`auth.users`), *pool* compartido; *claims* de tenant (`club_id`, `role`) hechos cumplir por la API/RLS.
- **Multi-tenancy:** **una sola base de código**; aislamiento por **_schema_ por club** (tier gestionado) o **proyecto por club** (tier dedicado). Modelo *pooled* (`club_id` en tablas compartidas) descartado.
- **Despliegue:** **PaaS con Docker**, **Fly.io** preferente para Vapor (compilación de Swift en *builder* remoto/CI, no en el host); Railway/Render como alternativas. Tope de coste **20 $/mes** en el tier gestionado.

## Licencia

Repositorio **propietario** — ver [LICENSE](./LICENSE) (`LicenseRef-Proprietary`, declarada también en
`info.license` del *spec*). No es código abierto: no publicar fragmentos fuera del repositorio ni añadir
cabeceras de licencias permisivas a ficheros nuevos.

## Idioma

El desarrollador es hispanohablante y toda la documentación del proyecto se escribe en español (es-ES). Responde y documenta en español salvo que se indique lo contrario.

## Artefactos previstos

El proyecto se compone de los siguientes artefactos, aún por construir:

- Base de datos
- API backend
- Web backoffice
- App iOS de consulta
- App Android de consulta

Los tres primeros artefactos (base de datos, API backend y web backoffice) se alojarán mediante servicios cloud contratados para tal fin.

## Estado actual

Las **decisiones tecnológicas de BD/API y despliegue están tomadas** (ver ADR y resumen arriba) y el
**backend camina**: del [Plan de desarrollo](./docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md) están entregadas **F0**
—`GET /v1/club` responde de HTTP a Postgres contra tenants aislados—, **F1**, que añade `Season` y
`Competition` en dominio y persistencia, **F2**, el puerto `FederationClient` con el adaptador del
calendario de la RFFM contra volcados reales (Plan §4.3), **F3**, la **política de *upsert*** de §3.7
—`UpsertPolicy`, `Kickoff` y `MatchResult` en el Dominio, sin una sola bandera nueva en el esquema (Plan
§4.5)—, **F4**, la **cadena de emparejamiento** —`MatchingChain`, `MatchOutcome` y `NormalizedName`, también
sin columnas nuevas (Plan §4.6)—, **F5**, la **ingesta del calendario de punta a punta** —las cuatro
entidades de salida contra Postgres real, el transporte HTTP y el canario (Plan §4.7)—, y **F6**, el **job**:
el `AsyncCommand`, el recorrido por tenant, la cadencia y **los dos primeros endpoints desde F0** (Plan §4.8).
Y las dos que la auditoría añadió: **F6-bis** —el sobre del puerto de federación y la resiliencia del
recorrido— y **F6-ter**, el segundo freno de `D-86` bajo el arnés. Y **F7**, la **clasificación**: la entidad
9 de §3.2 con sus **dos fuentes** —ingerida de la federación o calculada desde `Match` (`D-15`)—, su
puerto, su adaptador contra volcado real, su tabla y su pasada (Plan §4.9). Y **F8**, los **goleadores**: la
entidad 15 de §3.2, con la clave de *upsert* que esa sección no tenía (`D-93`), la **única retirada de filas de toda la
salida de la ingesta** (`D-94`) y un hallazgo que nadie buscaba — **un `CHECK` derivado de un enumerado no se
mantiene solo** (Plan §4.10).
Y **F9**, que **no escribió código y eso es su resultado**: el adaptador de la **FCF** se aplazó al
revalidar la fuente antes de escribirlo (`D-95`, Plan §4.11). Y **F9-bis**, la mini-fase que **le pone voz al
equipo que la fuente publica sin código**: el motivo número diez de `IngestionSkip`, y con él el ensanche
—decidido, no heredado— de lo que esa lista significa.
Y **F10**, **entregada el 2026-09-24**: el enganche del equipo con su federación (`D-67`), troceado en
[su propio plan](./backend/Plan%20F10-001.md) —siete bloques, 47 ciclos—, con las dos puertas
`POST /teams/{id}/federation-link` y `/preview` asomadas a HTTP. Antes de cerrarla, **F10-bis**: el ciclo de
vida de la pasada aceptada (`D-96`). Y después, **F10-ter**: el identificador que sabe escribirse, en
minúscula y en un solo sitio (`TypedIdentifier`).
Y la [auditoría 002](./backend/Plan%20de%20auditor%C3%ADa-002.md), **cerrada el 2026-10-04**: ocho bloques
(A-8 … A-15), 50 hallazgos, **dos S1, los dos arreglados** —la retirada de goleadores podía vaciar la tabla
con éxito (H-53) y dos enganches a la vez dejaban dos cascadas (H-73)—, y **las tres puertas abiertas**:
`launchd`, la rebanada 1 y la rebanada 2. Lo abierto tiene dueño: H-58 en la rebanada 1, y H-59, H-85 y H-92
al montar `launchd`. Su último bloque, A-9, dejó la
[guía de alta de una federación nueva](./docs/API_y_BBDD%20Guia-Alta-Federacion-001.md), con las siete
promesas que el puerto no puede imponer (la séptima, de `D-101`).
Y la [auditoría 003](./backend/Plan%20de%20auditor%C3%ADa-003.md), **perspectiva 1 cerrada el 2026-12-07** con
**1.554 tests**: la frontera HTTP es delgada y uniforme, el Dominio es rico, `Persistence` es un adaptador y la
ingesta es un caso de uso con tres conductores. **Cero S1.** Los cuatro S2 son tres de agnosticismo —la hora de
Madrid en el Dominio (H-105), las actas y plantillas sin capacidad declarada (H-115) y el diccionario castellano
aplicado a cualquier federación (H-121), con dueño *antes del segundo conector*— y `Tenancy` mezclando el
middleware con el enrutado (H-106), *antes de la auth*. Lo que bloquea la perspectiva 2 está en su nota de
cierre de A-23.
**Y su ronda de arreglos, cerrada el 2026-12-08** (rama `feature/auditoria-3-fixes`, §9 del plan): nueve
arreglos (R-1 … R-9) que cierran once hallazgos —toda la puerta de la perspectiva 2 y los baratos—, con
**1.570 tests**. Lo que más se nota al trabajar: **un `import` sin declarar es ahora un error de compilación**
(`DeclaredImportsPlugin`); **la ingesta se monta en `App/IngestionWiring`**; y **el ámbito de una lista es un
tipo** que no se construye sin él (LLD §5.5). Quedan, cada uno con su dueño: H-106 (antes de la auth), H-105,
H-115 y H-121 (antes del segundo conector) y H-114 (con el despliegue).
**Y su perspectiva 2, cerrada el 2026-12-08** ([su plan](./backend/Plan%20de%20auditor%C3%ADa-003-P2.md)): 17
hallazgos y **dos S1, que bloquean el despliegue** porque cada uno deja sin servicio a todos los clubes con una
petición: **los cuerpos JSON no tienen tope** (H-127: el transporte generado los recoge enteros, ×4–5 en
memoria) y **una lista de tramos de sanción sin `maxItems` congela la API** (H-128: un `INSERT` por tramo en la
fila única de `D-100`; 109 KB, 17 s, y 500 en las demás peticiones). La lectura de fondo: **lo que tiene un VO de
verdad aguanta** (`PlayerName`, los rangos, la foto, SQL y tenant, cerrados por construcción); los hallazgos
están donde no lo hay —la cantidad, los textos que no son nombres (sin tope ni alfabeto: H-123, H-134), la
coordenada que sale **sin codificar** hacia la RFFM (H-130, H-131) y las costuras del directo (H-136, H-137)—.
**Al escribir un texto libre nuevo, que no sea con `trimmed.isEmpty`**: es el hueco de tres de esos hallazgos.
**Y su ronda de arreglos, cerrada el 2026-12-08** (rama `feature/auditoria-3-p2-fixes`, §8 del plan, decisiones
`D-171` a `D-173`): ocho arreglos (R-10 … R-17) que cierran **los once hallazgos que no eran S4**, con **1.611
tests**. Lo que más se nota al trabajar: **un cuerpo JSON de más de 256 KB es un 413 `BODY_TOO_LARGE`** antes de
leerlo (`RequestBodyLimit`); **los textos libres pasan por `Domain/FreeText`** —`label`, `identifier`, `letter`—, y
uno nuevo tiene que hacerlo también; **lo que va a la URL de la RFFM se codifica** con los no reservados de RFC 3986;
y **el `id` que pone el móvil y choca con otro evento es 409 `ID_ALREADY_USED`** (`D-173`, enmienda a `D-165`). **Tras
fusionar: `migrate-tenants`** (la 35ª, el `CHECK` del comentario a tope de seguridad, `D-172`).
Y **`launchd` está montado** ([su plan](./backend/Plan%20launchd-001.md), 2026-10-11): la ingesta corre sola
en el Mac contra la base de desarrollo, con un binario instalado desde un commit (H-85) y un aviso cuando
falla (H-59). La medida del `null` y su reintento (H-92) quedan **aplazados al despliegue**. Y una lección
medida: con la tapa cerrada, `launchd` **no espera a que se abra el portátil**, sino que lanza el disparo en un
despertar en segundo plano sin red; por eso el envoltorio espera a la red (`L-L.6`).
**612 tests**, **632** desde `D-101` (2026-10-18), **682** tras el servidor de la rebanada 1, **697** con `D-104` y `D-105` (2026-10-21) **705** con la temporada sin código de `D-106` (`R2.6`, 2026-10-24) **717** con `createSeason` (`R2.7`) **724** con el enganche que busca la temporada por su etiqueta (`R2.8`) **736** con `createTeam` (`R2.9`), **743** con los nombres del servidor generados del catálogo (`D-109`, bloque T) **748** con el `/preview` que dice quién del club tiene cada código (`D-110`, `R3.6`) **755** con `getTeam` (`R3.7`) y **757** con el propio que gana a un rival duplicado con su código (2026-10-27, en la R3) **769** con `getTeamRegistration` y `TeamRef.nameWithLetter` (`R4.5`, 2026-10-29) **792** con `listRounds` y `getRound` (`R4.6`) **807** con `getStanding` (`R4.7`) y **831** con `listMatches` (`R4.8`); **853** al cerrar la rebanada 5 y **1062** al cerrar la 6 (2026-11-22). Y el **backoffice, empezado** el 2026-10-16 con su
[plan](./docs/Plan%20de%20desarrollo%20backoffice-001.md): la primera parte de la rebanada 0 (`R0.1`–`R0.7`) deja la web
vacía que arranca, con los tipos sacados del catálogo, la conexión con el servidor, el revisor de código,
PrimeVue (4.5.5, fija: la 5 cambió de licencia) y **4 pruebas de piezas**. Cómo se usa, en
[backoffice/README.md](./backoffice/README.md). Y la segunda, el arnés de los escenarios (`R0.8`–`R0.13`),
**cerrada el 2026-10-16, y con ella la rebanada 0**: `npm run e2e` arranca su propio servidor (8081, `tfm_test`),
su web (5174) y una federación falsa (8090) con las respuestas grabadas, crea un club `bo_` por escenario y pasa
axe en los dos modos al final de cada uno. Para eso, la dirección de la RFFM se lee de `RFFM_BASE_URL`
(mini-fase `R0.8`; sin ella, la de verdad).
La **rebanada 1** (la portada) tiene [su plan](./docs/Plan%20de%20desarrollo%20R1%20Portada%20base-001.md), y **su parte del
servidor está cerrada** (`R1.1`–`R1.10`, 2026-10-19): el catálogo con la lectura del equipo en una temporada
(`D-102`), el estado de la ingesta con `pending` (enmienda de `D-89`) y la lista cerrada de códigos de error
(`ProblemCode`), que el censo vigila; y tres operaciones nuevas, `listSeasons`, `listCompetitions` y
`listSeasonRegistrations`: el servidor sirve **9 de las 85**. Por el camino, `D-103` (la temporada en curso es la que
contiene hoy) y H-58 cerrado. **682 tests**; cada paso, con su catálogo de mutación (`Tools/Mutate/Catalogs/R1-6`
a `R1-9`). Y **la web de la rebanada 1, cerrada el 2026-10-20, y con ella la rebanada** (`R1.11`–`R1.18`): el
marco (cabecera con el club, menú, modo claro y oscuro, «Saltar al contenido», «Esta página no existe» y la página
entera cuando el club falla), la portada con los equipos de una temporada, su competición, cómo va su ingesta y su
última sincronización en la hora de quien mira, el selector de temporada en la dirección (`?temporada=2025-26`) y
sus cuatro estados; un mensaje en español para cada código de error. **80 pruebas de piezas y 35 escenarios**, con
axe en los dos modos. Los escenarios preparan sus datos **por la propia aplicación y al azar, con semilla**
(LLD-B §11.3): el enganche y la ingesta de verdad contra competiciones que inventa la federación falsa, y la base
solo como último recurso. **La tabla de equipos, revisada el 2026-10-21**, antes de la rebanada 2: el rival pasa a
ser de una temporada (`D-104`), con el paso 2 de la cadena de equipos arreglado (ya no casa con un rival de otro
código, como pedía §3.7), y la jornada de descanso de un grupo impar se guarda como partido contra el equipo
ficticio de la federación, con la fecha de su jornada (`D-105`). **La rebanada 2** (el alta de equipos) tiene
[su plan](./docs/Plan%20de%20desarrollo%20R2%20Alta%20de%20equipo-001.md), con las decisiones revisadas el
2026-10-23: la temporada nace en la web sin código de la federación y el primer enganche se lo pone (`D-106`), y
dar de alta un equipo que ya existe lo inscribe en la temporada (`D-107`). **Cerrada el 2026-10-24** (`R2.1`–`R2.17` y el bloque T): en el servidor, la temporada sin código, `createSeason` y `createTeam` (**11 de las 85** operaciones, 35 códigos de error) y los nombres de cada lista cerrada en el catálogo, que el servidor genera al compilar y la web lee (`D-108`, `D-109`); en la web, las reglas del catálogo con Ajv, el formulario de alta con «Crear nueva temporada», «Dar de alta un equipo» en la portada y «Guardado» al volver, y la tabla de la portada ordenable por sus columnas, con la competición sin la categoría delante y los equipos iguales distinguidos. **743 tests** en el backend; en la web, **195 pruebas de piezas y 68 escenarios**, con las etiquetas `@e2e` y `@ui`. Lo aprendido, en la §9 de su plan. **Pendiente**: la revisión con VoiceOver de la rebanada (LLD-B §10.7 *b*), que hará el desarrollador. Lo siguiente, la **rebanada 3**: el enganche desde la web, que estrena las acciones de cada fila de la portada.
**La rebanada 3** (el enganche, «Sincronizar con la Federación») tiene [su plan](./docs/Plan%20de%20desarrollo%20R3%20Enganche-001.md), con seis decisiones revisadas el 2026-10-25. **Cerrada el 2026-10-27** (`R3.1`–`R3.16`). En el servidor: el `/preview` dice quién del club tiene ya cada código (`takenBy`, `D-110`), con las mismas comprobaciones que el 409 del enganche, y `getTeam` (**12 de las 85** operaciones); y, encontrado al probar con los datos del desarrollador, **un propio gana a un rival con su mismo código** en la cadena del calendario y en la clasificación (`cf18e40`): una ingesta con el binario anterior a `D-101` había duplicado dos equipos propios como rivales; de ahí también la regla de despliegue del README del backend (una migración que cambia lo que significa una columna se instala el mismo día). **757 tests**. En la web: las acciones de cada fila de la portada como iconos con su texto por ratón y teclado (`IconAction`, Lucide copiado en `AppIcon`; PrimeIcons 8 ya no es MIT), la pantalla de sincronizar en dos pasos (`/equipos/:id/federacion`), la vuelta a la portada en la temporada del calendario con su aviso, y la portada que se refresca sola mientras algo está en marcha (`refreshWhile`). **316 pruebas de piezas y 112 escenarios** (unos 3 min 30 s), con axe en los dos modos, y la revisión a mano en Chrome, Safari y VoiceOver. Lo que deja para la rebanada 13, en la fila de su plan: «Dejar de sincronizar», el segundo equipo del club en un grupo ya sincronizado (`D-110`), sincronizar un rival (422) y la competición de la dirección, que la RFFM no comprueba (Anexo RFFM §F.20). Lo siguiente: la rebanada 4, Resultados (ficha del equipo, jornada y clasificación).
**La rebanada 4** (Resultados) tiene [su plan](./docs/Plan%20de%20desarrollo%20R4%20Resultados-001.md), con siete decisiones revisadas el 2026-10-27 y 28 sobre una maqueta en HTML (`R4.1`): el nombre del club + letra en los partidos (`D-111`, un rótulo nuevo de `TeamRef` junto a `shortDisplayName`), el puesto de cada lado del partido en la misma consulta que los partidos (`D-112`), el camino `/temporadas/:temporada/competiciones/:id`, la cabecera en tres cajas, los partidos en tabla por jornada y relanzar la ingesta adelantado de la rebanada 14. Los documentos de lo decidido, en `R4.2` (2026-10-29): `D-111` y `D-112` en la bitácora, y en el LLD-B **la temporada en el camino** de todo lo que es de una temporada (`/temporadas/:temporada/equipos/:id/resultados`, §6.5, `DW-22`), salvo la portada. `R4.3` (2026-10-29): la pantalla de jornada revisada, **42 escenarios nuevos** sin definir (154 en total) y la federación falsa con una competición con jornadas jugadas y su clasificación; y arreglado `ingestionFinished`, que volvía antes de la última pasada. **La ingesta no lee el acta** (`D-57`): aplazado y suspendido no se alcanzan; pendiente en el plan del backoffice. `R4.4`, la mini-fase del catálogo (`nameWithLetter`, `MatchTeam.standing` y tres códigos nuevos), y `R4.5`, `getTeamRegistration` (**13 de las 85**). `R4.6`, `listRounds` y `getRound`, con la jornada en curso calculada al leer (**15 de las 85**). `R4.7`, `getStanding`, con la racha calculada de los partidos (**16 de las 85**). `R4.8`, `listMatches`, con la fila de la clasificación en cada lado del partido (`D-112`) (**17 de las 85**). `R4.9`, el cierre del servidor: **831 tests**, los cuatro catálogos de mutación 55/55 sobre el código final, censo en `0`. En la web, `R4.10`, la portada: el nombre de cada equipo lleva a su ficha, y ↻ en la celda de la ingesta de cada competición vuelve a traer sus datos (**334 pruebas de piezas**). `R4.11`, la ficha del equipo (`/temporadas/:temporada/equipos/:id/resultados`) con su título y sus tres cajas: la temporada, la competición con su ingesta y ↻, y la posición (**362 pruebas de piezas**). `R4.12`, la pestaña Resultados: los partidos de la temporada en una tabla, en orden de jornada, con el puesto de cada equipo y la línea del propio tras cada jornada (**389 pruebas de piezas**). Al revisarla, la jornada de descanso apagada, el puesto en un óvalo, y el puesto con el que cada equipo llega al partido (**enmienda a `D-112`**: `MatchStanding.previousPosition`). `R4.13`, jornada y clasificación (`/temporadas/:temporada/competiciones/:id?jornada=`): los partidos de la jornada, *Anterior* / *Siguiente* y su selector, y la clasificación con el puesto anterior y la racha (**427 pruebas de piezas**). `R4.14`, los 42 escenarios de la rebanada en verde: **154 escenarios** en 4 min 45 s, con axe en los dos modos. `R4.15`, la revisión a mano con el teclado y el zoom al 200 %, con tres hallazgos arreglados; VoiceOver, aplazado al final del proyecto. `R4.16`, el cierre: **831 tests** leídos del XML, el censo en `0`, **426 pruebas de piezas** y **154 escenarios**. **Cerrada el 2026-11-13.** Queda abierto VoiceOver, aplazado al final del proyecto, y leer el acta (`D-57`). Lo siguiente: la rebanada 5, la portada del boceto (posición, racha, último resultado y próximo partido).
**La rebanada 5** (la portada del boceto) tiene [su plan](./docs/Plan%20de%20desarrollo%20R5%20Portada%20del%20boceto-001.md), con seis decisiones revisadas una a una el 2026-11-13: cada competición de la lista de equipos de la temporada trae su resumen (posición, racha, último y próximo partido con el puesto del rival), en vez de 15 peticiones más por portada (`D-113`); la tabla de la portada, con cuatro columnas más; la racha con el número de cada jornada sobre el color, como en la clasificación, y la letra solo en un partido suelto (`DW-23`); los colores de la R4; casa o fuera con un icono; y cada cuadro de la racha y el próximo partido llevan a su jornada. `R5.3` (2026-11-13): **16 escenarios** revisados y sin definir (170 en total), y la federación falsa con grupos impares y su descanso, todas las jornadas jugadas y la jornada en curso sin hora. Al revisarlos, **el descanso entra en la racha** como un cuadro vacío: la racha cuenta jornadas, no partidos (`D-114`), también en la clasificación. `R5.4`, el catálogo: cada competición de la lista de equipos trae `summary` (`TeamCompetitionSummary`: puesto, racha, último y próximo partido con la forma de `/matches`, y el puesto del rival en el próximo), provisional vacío hasta `R5.5`, y `MatchOutcome` suma `descanso`; **831 tests**, censo en `0`, la web con **426** pruebas. `R5.5`, el resumen calculado: el descanso es una marca en el partido (`matches.is_rest_day`, migración 20ª), que pone la ingesta con lo que dice el adaptador, y **marcarlo es condición para integrar un conector nuevo** (promesa 8 de la guía de alta); la racha lo cuenta como `descanso`; y cada competición de la lista de equipos y de la ficha trae su resumen, leyendo solo los partidos del equipo y la última tabla (97 ms en la base del desarrollador, 327 antes de afinarlo). **850 tests**, mutación 28/28, censo en `0`. `R5.6`, el cierre del servidor: **850 tests**, censo en `0`, mutación 28/28 sobre el código final. En la web, `R5.7`: la racha, una pieza común de la clasificación y la portada (`StreakBoxes`), con el descanso como un cuadro vacío («Descansó en la jornada N»). `R5.8`: las cuatro columnas de la portada, entre Competición e Ingesta (posición, racha, último y próximo partido), cada cuadro de la racha y el próximo como enlace a su jornada, y ordenar por posición; y piezas comunes nuevas: el texto al pasar el ratón y al llegar con el teclado (`useTip`, sacado de `IconAction`), casa o fuera (`VenueIcon`) y la letra del resultado (`OutcomeLetter`). `R5.9`: los 16 escenarios en verde; uno encontró que el refresco de la portada no traía el resumen al acabar la ingesta, arreglado en su commit. `R5.10`: la revisión a mano; al 200 % la portada se salía por la derecha, y ahora la tabla va en su caja desplazable; las 52 paradas del tabulador de la portada, dadas por buenas por el desarrollador. `R5.11`, el cierre: **850 tests** leídos del XML, el censo en `0`, **453 pruebas de piezas** y **170 escenarios**. **Cerrada el 2026-11-14.** Al revisarla se encontró que **en el grupo de infantil del desarrollador la RFFM da al ficticio del descanso el código `-27824126`, no `-1`**, y la ingesta descarta sus 26 descansos por no tener fecha: lo arregla la mini-fase `R5.12` (§7.E de su plan), **hecha el 2026-11-14**: el adaptador toma por ficticio cualquier código negativo (enmienda a `D-105`), y una migración, la 21ª, borra el ficticio que se quedó con su código y sin partidos; **853 tests**, mutación 8/8 y 1 equivalente, censo en `0`. Queda abierto, como en la R4, VoiceOver (al final del proyecto) y leer el acta (`D-57`); y quitar la letra V, E o D del último partido, que el desarrollador se lo está pensando. Después, la rebanada 6, Plantilla.
**La rebanada 6** (Plantilla) tiene [su plan](./docs/Plan%20de%20desarrollo%20R6%20Plantilla-001.md), con nueve decisiones revisadas una a una el 2026-11-14 (`R6.1`), con un dibujo de la foto, una maqueta en HTML y lo medido en la RFFM: las fotos, mientras no haya Supabase, en una carpeta del disco detrás de un puerto (`D-115`), saneadas con `swift-jpeg` y `swift-png` (`D-116`) y servidas con un enlace firmado de una hora (`D-117`); el dorsal opcional y sin repetir (`D-118`); la ficha del jugador en `/temporadas/:temporada/jugadores/:id`; la plantilla en tabla, el alta en un diálogo, y corregir y dar de baja en cada fila y en la ficha; **un perfil del jugador que dura entre temporadas** (`PlayerProfile`: nombre en mayúsculas y año de nacimiento), con un buscador en el alta (`D-119`, enmienda a `D-05`); y **«Sincronizar con la Federación»**, porque la RFFM sí publica la plantilla de cada equipo en su ficha de equipo: solo añade, casa por nombre exacto y cada jugador dice si está federado (`D-120`). Dos operaciones nuevas (buscar perfiles y sincronizar), y el catálogo pasa de 85 a 88, con la ruta que entrega la foto. Al revisar los escenarios (`R6.3`, 2026-11-15) salieron dos decisiones más: **un jugador, una plantilla por temporada** (`D-121`) y **el perfil guarda el último dorsal, demarcación y foto** como ayuda (`D-122`); y 119 escenarios nuevos, sin definir, en cuatro ficheros. La rama del servidor, `feature/plantilla-backend`; la web, en otra. `R6.4` (2026-11-15), el catálogo, con siete decisiones más: el alta en dos formas cerradas (con perfil o jugador nuevo), el nombre que no vale es un 422 `INVALID_VALUE`, «federado» es sí, no o nulo, los 409 del dorsal y del jugador en otra plantilla solo llevan su código, la búsqueda de perfiles filtra en el servidor, la sincronización contesta al momento con su resumen y su fecha se lee en la inscripción; **88 operaciones**, y la clave de la foto es nueva en cada subida (enmienda a `D-115`); 854 tests. `R6.5`: el nombre, el año, el dorsal y las reglas de la plantilla en el dominio, y **la migración 22ª** con las dos tablas y sus índices únicos parciales; **882 tests**, censo en `0`. `R6.6`: las cinco operaciones de datos de jugadores, servidas (22 en total); corregir es un `PUT` con la ficha entera, porque el código generado no distingue un campo que no llega de uno con `null`; **920 tests**, censo en `0`. `R6.7`: el buscador de perfiles, sin tildes, palabra a palabra y con la eñe como «n», con la misma tabla de letras en el dominio y en la base; **937 tests**. `R6.8` (2026-11-16): el almacén de fotos y su saneado, en dos piezas nuevas del servidor, `Storage` (una carpeta del disco, `backend/fotos/` o `PHOTOS_DIR`) e `Imaging` (la única que ve `swift-jpeg` y `swift-png`); probado al empezar con una foto de un iPhone: sale derecha y sin ubicación en unos 2 s, porque el paso de la librería que junta los colores (11 s) lo hace código nuestro; la foto se guarda a 800 px y calidad 75, y no se abre si pasa de 30 millones de puntos; **955 tests**. `R6.9`: las tres operaciones de la foto, servidas (26 en total): subirla (saneada, con clave nueva, también al perfil), quitarla (el fichero, solo si ya no lo usa nadie, ni una fila dada de baja) y entregarla por un enlace firmado de una hora (`/api` delante, solo el fichero en la ruta, `PHOTOS_SIGNING_KEY` o una al azar); los fallos, `NOT_AN_IMAGE`, `IMAGE_TOO_LARGE` y `UNSUPPORTED_IMAGE_TYPE`; y un arreglo aparte de la R6.6: el alta con un perfil le borraba la foto, y ahora la fila empieza con la del perfil (`D-122`); **979 tests**. `R6.10`: el cierre del servidor sin la sincronización, con la mutación 43/43 (`Catalogs/R6-10.json`), tras quitar dos comprobaciones que sobraban y arreglar los tests de las tres que sobrevivieron la primera vez; **981 tests** leídos del XML (978 + 3 omitidos), censo en `0`. En la web, `R6.11` a `R6.13`: la pestaña Plantilla (cada pestaña de la ficha en su fichero), el alta en un diálogo con su buscador de perfiles, corregir y la baja, y la ficha del jugador con su foto. `R6.14` y `R6.15`, el servidor de la sincronización (la ficha de equipo de la RFFM, leída de una grabación con los datos cambiados) y la federación falsa que la publica: solo en la temporada en curso, una temporada pasada se ve pero no se cambia, y dos códigos nuevos; **1024 tests**. `R6.16`, la web de la sincronización (el resumen en una caja, «Federado» en cada fila, el club en un sitio común, `DW-24`). `R6.17`, los arreglos del servidor: el alta pide inscripción, la temporada terminada no se cambia (`SEASON_ENDED`), el orden por nombre en español en la base (`D-124`) y **el diccionario de nombres y apellidos** que pone las tildes y eñes que quita la RFFM (`D-123`); **1044 tests**. `R6.18`, los **123 escenarios** de la rebanada en verde, con los fallos que destaparon arreglados aparte (la ficha del jugador y el buscador del alta no pasaban axe). `R6.19`, **el diccionario en un fichero que se lee en caliente** (`backend/diccionario-nombres.txt`, `NAMES_DICTIONARY_FILE`; enmienda a `D-123`): nunca para la sincronización, y su resumen dice las líneas malas o que falta; **1062 tests**, mutación 13/13. Y, a petición del desarrollador, **el gris secundario de la web** (`R6.18b`, `R6.19b`, `R6.19d` a `R6.19f`: el botón gris, el óvalo del puesto, «Federado», los selectores de temporada y de jornada, un color con nombre en el tema), y **la clasificación que dice de dónde sale**, «Federación» o «Calculada», sin la etiqueta «Federación» de arriba (`R6.19c`, `DW-25`). `R6.20`, la revisión a mano: al 200 % todo cabe; en Safari, el alta ofrecía la agenda del Mac, arreglado. `R6.21`, el cierre: **1062 tests** (1059 + 3 omitidos), censo en `0`; en la web, **622 pruebas de piezas** y **293 escenarios** en unos 10 min. **Cerrada el 2026-11-22.** Queda abierto VoiceOver y Safari a mano (al final del proyecto), comprobar en Safari el arreglo de la agenda, leer el acta (`D-57`), la letra V/E/D del último partido, y para la R16, `es-ES-x-icu` en Supabase y cómo se cambia allí el diccionario. Lo siguiente: la rebanada 7, el acta del partido.
**La rebanada 7** (el acta del partido) tiene [su plan](./docs/Plan%20de%20desarrollo%20R7%20Acta%20del%20partido-001.md), con doce decisiones revisadas una a una el 2026-11-22 y 23 (`R7.1`) sobre una maqueta en HTML y lo medido en 91 actas de la RFFM: **el acta la carga la ingesta, sola y una vez, cuando la federación la cierra** (`D-125`, `D-133`); el código del jugador en la federación, en el perfil, y casar es del conector (`D-126`); la primera acta sincroniza la plantilla y da de alta a quien juega sin estar (`D-127`); **cada apunte guarda el equipo con el que jugó**, y la plantilla enseña sus refuerzos (`D-128`); el dorsal del acta, en la convocatoria (`D-129`); los minutos no se calculan, y **sin fila es «no convocado»**, con «Convocado sin minutos» como un solo estado (`D-132`, `D-134`); el gol con dos lados, seis tipos y comentario (`D-135`); y la temporada archivada en tono de archivo, para toda la web (`DW-26`). `R7.3` (2026-11-24): **154 escenarios nuevos**, sin definir; los de la temporada archivada, hasta la rebanada 11, porque la web aún no la abre. `R7.4`, el catálogo, con cuatro decisiones más: **cada gol y cada tarjeta recuerdan si vinieron del acta** (`D-137`), el equipo del apunte obligatorio, compara el servidor, y los refuerzos con una operación nueva (**89 operaciones**). `R7.5`: las reglas del acta en el dominio (la hora de comienzo, los estados, los minutos, la forma del gol y de la tarjeta, y lo que el acta deja fijo), siete códigos de error nuevos, y **las migraciones 25ª y 26ª**, con las tres tablas del acta y lo que escribe en el partido y en el perfil; **1113 tests**. `R7.6`: **`getMatch` y las cinco operaciones de la convocatoria** (**33 de las 89**), con el equipo del apunte, el estado según la hora, los minutos que se borran al dejar «Jugado», y lo que el club ha cambiado del acta, que compara el servidor. `R7.7`: **las cinco operaciones de los goles** (**38 de las 89**): el que encaja lo pone el servidor, el goleador del lado propio, el penalti, y lo que el acta deja fijo. `R7.8`: **las cinco operaciones de las tarjetas** (**43 de las 89**): con el equipo del partido, una de cada tipo, la segunda amarilla sin una amarilla suelta, y en una del acta, solo el comentario. `R7.9`: **los refuerzos de la plantilla**, la operación 89 (**44 de las 89**), contados en el servidor. `R7.10`, el cierre de B1: **mutación 37/37**, **1204 tests**, censo en verde. La rama del servidor, `feature/r7-acta-backend-1`. B2, en `feature/r7-acta-backend-2` (`R7.11` a `R7.13`): **el acta de la RFFM leída y cargada por la ingesta**, sola y una vez, cuando la federación la cierra; los jugadores casados por código o por nombre, el alta del que no está, el refuerzo del de otro equipo y la plantilla sincronizada con la primera acta; y la federación falsa que la publica; **1286 tests**. La web, en `feature/r7-acta-backoffice-1`: `R7.14`, **la pantalla del acta** de solo lectura, con el enlace desde el marcador de Resultados; `R7.15`, el navegador entre partidos y la etiqueta del selector de jornada (con el rival, en casa o fuera); `R7.16`, **la convocatoria** para apuntar (casillas, botones en bloque, «Apuntar como», minutos, refuerzos) y el aviso «Guardado» que flota (`DW-27`), con `R7.16b`: **lo que trajo el acta no se quita, se completa** (enmienda a `D-134`); `R7.17a`, **corregir un gol o una tarjeta manda la ficha entera** (`PUT`, nota en `D-65`), y `R7.17`, **los goles**; `R7.18`, **las tarjetas**, con su cartulina; `R7.19`, **los refuerzos al final de la Plantilla** y **el tono de archivo** con su sello (`DW-26`, con pruebas de piezas: la web aún no abre las temporadas archivadas). `R7.20`: **los 156 escenarios en verde**, uno por fichero, y la decisión que salió al hacerlo: **la carga no rebaja un «Jugado» del club** (enmienda a `D-133`); pendiente, sin decidir, los minutos oficiales de las actas con cambios apuntados (`D-132`). `R7.21`, el cierre: **1295 tests** en el backend, **730 pruebas de piezas** y **449 escenarios** en la web. **Cerrada el 2026-11-27.** Lo siguiente: la rebanada 8, las ausencias (lesiones y sanciones).

**La rebanada 8** (las ausencias: lesiones, enfermedades, sanciones) tiene [su plan](./docs/Plan%20de%20desarrollo%20R8%20Ausencias-001.md), con ocho decisiones revisadas una a una el 2026-11-28 (`R8.1`), tres de ellas sobre maquetas: **corregir manda la ausencia entera** (`D-139`, enmienda a `D-40`); **la temporada pasada se completa** y la ausencia abierta al cambiar de fila se lleva a mano (`D-140`); un **comentario** (`D-141`); la **sanción se apunta en partidos** y la web rellena la vuelta prevista con el calendario (`DW-28`); **la convocatoria del acta avisa de la ausencia y deja elegido lo que toca**, sin apuntarlo (`DW-29`); la ficha del jugador con su sección y el formulario **«Baja | Sanción»** (`DW-30`); en la Plantilla, **la columna «Disponibilidad», solo con «No disponible»** (`DW-31`) y la que **aún no ha empezado, en ámbar** (`DW-32`). Al planear los escenarios, **la vuelta real puede ser futura** y la ausencia sigue en curso hasta ese día (`D-142`, enmienda a `D-38`). `R8.3`: **44 escenarios nuevos**, sin definir. La fase B, el servidor, en `feature/r8-ausencias-backend-1`: el catálogo (`R8.4`, con el inicio dentro de la temporada, punto 4 de `D-140`), las reglas y **la migración 28ª** (`R8.5`), y **las cinco operaciones de las ausencias** (`R8.6` a `R8.8`, **49 de las 89**), con la ausencia de un jugador dado de baja que se puede cerrar; `R8.9`, el cierre de la fase B: **mutación 27/27**, **1343 tests**, censo en verde. La web, en `feature/r8-ausencias-backoffice-1` (PR #60): `R8.10`, **la sección «Ausencias» de la ficha del jugador** y las reglas de fechas, con «hoy» en Madrid; `R8.11`, **apuntar y corregir**, con el primer calendario de la web (`DatePicker`); `R8.12`, **los partidos de sanción** que rellenan la vuelta prevista con el calendario, sin descansos ni aplazados; `R8.12b`, a petición del desarrollador, **la columna «Estado»** (enmienda a `DW-30`); `R8.13`, **dar de alta y borrar**, y **dar de baja a un jugador da de alta sus ausencias abiertas** (`DW-33`); `R8.14`, **la columna «Disponibilidad» de la Plantilla**; y `R8.15`, **el aviso en la convocatoria del acta**, con «Apuntar como» elegido una vez por partido. Los escenarios, en `feature/r8-ausencias-tests`: `R8.16`, escenarios y web al día entre sí (el formulario empieza en «Baja»); `R8.17` y `R8.18`, **los 58 escenarios de la rebanada en verde**, y un arreglo de los pasos antiguos de la Plantilla, que leían el año en su columna de antes; `R8.19`, el cierre: **1343 tests** en el backend; en la web, **842 pruebas de piezas** y **507 escenarios** en unos 20 min. En el mapa de pantallas, el acta pasa a verde; la Plantilla y la ficha, con ✅ R8, siguen en ámbar hasta la R10. **Cerrada el 2026-11-29.** Lo siguiente, antes de la R9, una mini-fase: quitar el aviso del compilador de `ListTeamReinforcements.swift`, los minutos con la duración de cada competición y el resultado del acta antes que el del calendario.

**La mini-fase «Mejora del acta»**, entre la R8 y la R9, tiene [su plan](./docs/Plan%20de%20desarrollo%20Mejora%20del%20acta-001.md), con diez decisiones revisadas una a una (`MA.0`, y tres más al construir), en `feature/mejora-acta`. Quitado el aviso del compilador de `ListTeamReinforcements.swift` (`66be4ce`). **Al cargar el acta, el partido toma su marcador y «finalizado»**, y el calendario puede cambiarlo después (`D-143`, `MA.1`); **la racha de la portada llega hasta el último partido con marcador** (`D-144`), y **el puesto que va por detrás lleva su jornada al lado, en ámbar** (`DW-34`, «15º J9»; `MA.2`). **La duración del partido, en `duraciones-partido.txt`**, leído en caliente (`D-145`, `MATCH_DURATIONS_FILE`), solo con juvenil y senior de la RFFM (`D-146`), y en el acta un aviso cuando la categoría no calcula minutos (`DW-35`, `MA.3`). El lector de la RFFM lee el minuto y quién sale de cada cambio (`MA.4`), y **los minutos se calculan con los cambios del acta y mandan sobre los del club** (`D-147`, `MA.5`, mutación 14/14); las actas ya cargadas no se vuelven a leer (`D-148`). En la web (`MA.6`), el enlace al acta desde la jornada (`DW-36`). Al pasar los escenarios (`MA.7`), con el acta antes que la clasificación, **los puestos de los rivales salen de la última clasificación y llevan su jornada** (`D-149`, `DW-37`). Fuera del plan: la ingesta instalada lleva el diccionario y las duraciones (`bb1a9e6`), y **la jornada en curso va detrás de la última jornada acabada** (`D-150`, `a13f007`), visto en los datos del desarrollador. `MA.8`, el cierre: **1382 tests** en el backend; en la web, **861 pruebas de piezas** y **528 escenarios** en unos 20 min. **Cerrada el 2026-12-01.** El partido aplazado ya tiene ejemplo real: es el de `D-150`, y su acta no dice «aplazado», solo la fecha nueva; queda por decidir si se marca así (`D-57`). Lo siguiente: la rebanada 9.

**La rebanada 9** (Competiciones) tiene [su plan](./docs/Plan%20de%20desarrollo%20R9%20Competiciones-001.md), con siete decisiones revisadas el 2026-12-01 (`R9.1`), la 1 y la 2 sobre maquetas. Al ver la 2, el desarrollador **la recortó**: solo corregir el nombre (división y grupo) y **los tramos de sanción**, escritos como umbrales (`5, 10, 13, 16` → 0-5, 6-10, 11-13, 14-16; `D-51`, ahora con **422 `INVALID_VALUE`**); borrar una competición y corregir sus códigos van a la R13, y **la sanción automática a partir de las tarjetas del acta, a la R10** (`c9076f7`). **La categoría, como el género, no se cambia tras sincronizar** (`D-151`, enmienda a `D-58`): de ella cuelgan los equipos y la duración de los partidos. La pantalla, en `DW-38`. `R9.3`: 17 escenarios, 23 con los ejemplos, sin definir. La fase B, en `feature/r9-competiciones-backend-1`: el catálogo (`R9.4`), la regla en el dominio (`R9.5`), leer y corregir la competición (`R9.6`) y **la migración 29ª**, la tabla de los tramos, que el LLD describía sin que existiera (`R9.7`); **53 de las 89**, mutación 27/27 (`R9.8`). La web, en `feature/r9-competiciones-backoffice-1`: **«Competiciones» en el menú**, la lista de una temporada con los umbrales de cada competición (`R9.9`), y **la ventana «Competición»** con el nombre y los tramos que salen al escribir los umbrales (`R9.10`). Los escenarios, en `feature/r9-competiciones-tests-1`: los 23 en verde (`R9.11`), con dos textos cambiados porque ya existían. `R9.12`, el cierre: **551 escenarios** en unos 21 min, **887 pruebas de piezas** y **1413 tests** en el backend. **Cerrada el 2026-12-03.** Lo siguiente: la rebanada 10, Estadísticas, que ya lleva la sanción automática a partir de las tarjetas.

**La rebanada 10** (Estadísticas) tiene [su plan](./docs/Plan%20de%20desarrollo%20R10%20Estadisticas-001.md), con catorce decisiones revisadas una a una el 2026-12-03 y 04 (`R10.1`) sobre maquetas en HTML: entran las seis piezas, también **el desglose de goles en dibujo** («la joya de la corona»), con el área, la figura del jugador y los iconos en **ficheros SVG que se cambian sin tocar el código** (`DW-39`, `DW-40`); **«Nuestro portero» en el gol del rival** (`D-153`); **«En propia puerta», una marca aparte del tipo de jugada** (`D-152`, enmienda a `D-52`); las cifras de la Plantilla y de la ficha (`DW-42`, `DW-43`); y **la sanción a partir de las tarjetas, con un aviso y un clic**, ligada a su tarjeta (`D-154`, `D-155`, `DW-44`). Al revisar, «Área pequeña» y «Área grande»; y **el goleador de la liga se reconoce por un puerto del conector** de cada federación (`D-157`). `R10.3`: 60 escenarios sin definir. La fase B, en `feature/r10-estadisticas-backend-1`: el catálogo (`R10.4`), el gol con **la migración 30ª** (`R10.5`), la sanción con su tarjeta y **la 31ª** (`R10.6`), los goleadores de la liga (`R10.7`), el rendimiento —con la racha de siempre— y el desglose del equipo (`R10.8`), las cifras de cada jugador (`R10.9`) y los avisos de sanción (`R10.10`); **59 de las 94**. **Hasta la fase C, la web no manda la marca nueva del gol**: no relanzar el servidor ni pasar `migrate-tenants` antes. La fase C, en `feature/r10-estadisticas-backoffice-1` (PR #68): la ventana del gol, la pestaña Estadísticas con **el área en nueve casillas por el lado del remate** (decisión 18, `D-163`), la Plantilla, la ficha del jugador y los avisos de sanción; y, pedida por el desarrollador, **la portada lleva al acta** (`DW-45`, `D-162`). La fase D, en `feature/r10-estadisticas-tests-1`: los escenarios en verde, con tres desajustes decididos en `R10.22` (contestar no guarda; el aviso de la ficha dice su partido; la 6.ª amarilla). **Cerrada el 2026-12-06.** Queda la fase E, la web de la mini-fase «Duraciones del partido», que se hace dentro de la fase «Acta en directo» (`AD.7`).

**La mini-fase «Duraciones del partido»**, del servidor, abierta durante la R10 para el directo desde la banda, tiene [su plan](./docs/Plan%20de%20desarrollo%20Duraciones%20del%20partido-001.md), con cuatro decisiones revisadas una a una el 2026-12-05 (`DP.0`). **`duraciones-partido.txt` lleva la duración de todas las categorías y una quinta columna, `sí` o `no`: si el acta calcula los minutos** (`D-158`, enmienda a `D-145` y `D-146`); tener línea ya no es la bandera, y la línea de cuatro datos, la de antes, está mal. Las ocho líneas de la RFFM (`D-159`): prebenjamín 40, benjamín 50 y alevín 60 en fútbol 7; alevín 60, infantil 70, cadete 80, juvenil y senior 90 en fútbol 11, y solo juvenil y senior con `sí`; chupetines, fuera hasta que sea una categoría. **El detalle del partido da `matchDurationMinutes` siempre y `minutesFromReport` aparte** (`D-160`, enmienda a `DW-35`): hasta la **fase E** de la web, tras la fase D de la R10, el aviso de los minutos no sale en fútbol base y la web no compila sus tipos. El reloj del directo, en su rebanada (`D-161`). En la rama de la mini-fase, cortada de `feature/r10-estadisticas-backend-1`: `DP.1` a `DP.3`, y el cierre `DP.4` con **mutación 11/11** (`Tools/Mutate/Catalogs/DP.json`), **1474 tests** y censo en `0`. **Tras fusionar, reinstalar la ingesta** (`Tools/Deploy/install.sh main`): con el fichero viejo, de cuatro datos, no calcula ningún minuto.

**La fase «Acta en directo»** (apuntar el partido desde la banda, con el móvil), para completar el MVP, tiene [su plan](./docs/Plan%20de%20desarrollo%20Acta%20en%20directo-001.md), sobre la maqueta del desarrollador en `spikes/maqueta-directo/` (en git desde el cierre), con once decisiones revisadas una a una el 2026-12-06 (`AD.0`): **se apunta desde dos horas antes de la hora de comienzo**, también «Jugado», goles y tarjetas, y sin hora la regla de siempre (`D-164`, enmienda a `D-133`); **sin cobertura, se guarda en el móvil y se envía solo**, sin grabar dos veces (`D-165`, `DW-47`); **el reloj guarda la hora real de cada parte** y no se corrige desde el móvil (`D-166`, concreta `D-161`); **al cargar el acta, los goles se casan con el minuto a ±3** (`D-167`, enmienda a `D-133`); no se controla cuántos móviles llevan el partido (`D-168`); **al pulsar «Fin partido», los minutos de cada jugador**, y en juvenil y senior mandan los del acta (`D-169`, con `D-147`); las pantallas, sin tarjetas al cuerpo técnico (`DW-46`); «Deshacer», solo lo último (`DW-48`); en el gol, «Siguiente» ya graba (`DW-49`); y **en la web normal, el marcador provisional «sin confirmar»**, sin tocar el resultado oficial (`DW-50`). La fase B, el servidor, en `feature/acta-en-directo-backend-1`: al construir, el margen pasa a **dos horas, fijo en el código** (`AD.1`), y el detalle del partido dice desde cuándo se apunta, `reportOpensAt` (`AD.1b`); **el reloj**, cuatro columnas en `matches` (migración 32ª), `PUT /v1/matches/{id}/clock/{mark}` con la hora del móvil y `clock` en el detalle (`AD.2`; las cuentas usan el minuto de cada evento, y el reloj sale en el acta de solo lectura, `DW-51`); **el reenvío**, con el `id` que pone el móvil en el alta de gol, tarjeta y convocatoria: 200 con el que hay (`AD.3`); **los cambios**, la tabla `substitutions` (migración 33ª) y `/v1/substitutions`, sin emparejar y con vuelta al campo (`AD.4a`); **los minutos al «Fin partido»**, sumando tramos (`AD.4b`); y **el casado de los goles a ±3**, el más cercano y en empate el de minuto más bajo (`AD.5`). Además, `DW-52`: los titulares, ya marcados al volver y cambiables hasta el «Comienzo». `AD.6`, el cierre: **mutación 31/31** (`AD-1-3`, `AD-4`, `AD-5`), **1545 tests**, censo en `0`; la web compila y pasan sus 984 pruebas de piezas. **Tras fusionar: `migrate-tenants` y reinstalar la ingesta.** **La web de «Duraciones del partido» (su fase E) va dentro**, al empezar la web (`AD.7`): desde `D-160` el aviso de los minutos no sale en fútbol base. La fase C, la web, en `feature/acta-en-directo-backoffice-movil-1`: el aviso de los minutos y desde cuándo se apunta (`AD.7`); **el directo en la misma web, sin cabecera ni menú**, en `/temporadas/:temporada/partidos/:id/directo` (`DW-53`), con «▶ Directo» en el acta y junto al «Próximo» de la portada desde que se abre el acta hasta acabar el día (`DW-54`), y los titulares (`AD.8`); **el titular en la convocatoria** (`D-170`, migración 34ª, `AD.8b`) y en el acta el botón «Titular» y la columna «Demarcación» (`DW-56`, `DW-57`, `AD.8c`); la principal con el reloj (`AD.9`), las hojas del gol, la tarjeta y el cambio (`AD.10`, `AD.11`); **sin cobertura, una cola en el navegador** que se envía sola, y «Deshacer» (`AD.12`, `screens/live/store.ts`); el marcador «Sin confirmar» en el acta (`AD.13`); y los escenarios, `directo.feature` y diez más en el acta (`AD.14`), que encontraron dos fallos, cada uno en su commit: la hora del reloj con milésimas y el buscador de refuerzos con nombres con guion. **Cerrada el 2026-12-07** (`AD.15`): 1551 tests en el servidor, 1090 pruebas de piezas en la web. **Tras fusionar: relanzar el servidor, `migrate-tenants` (34ª) y reinstalar la ingesta** (`Tools/Deploy/install.sh main`), que ya escribe el titular al cargar el acta.

**La rebanada 14** (Ingesta y club), adelantada a la 11, la 12 y la 13, tiene [su plan](./docs/Plan%20de%20desarrollo%20R14%20Ingesta%20y%20club-001.md), con siete decisiones revisadas una a una sobre maquetas (`R14.1`). **La pantalla Ingesta** (`/ingesta`): las pasadas de una temporada, filtradas por estado («Para revisar» de entrada) y competición, **ordenadas y paginadas en el servidor** (`D-174`, enmienda a `D-89`; `DW-58`), con el detalle al pinchar y «Copiar el detalle» (`DW-59`). **El motivo, en castellano y con qué hacer, sale de una tabla común a todos los clubs**, `public.ingestion_messages`, que se cambia sin tocar el código y se busca al leer (`D-175`, `D-176`); la web no traduce nada. **Un estado propio, «Con avisos»**, para la que terminó bien y dejó algo que mirar (`DW-61`). El estado de la ingesta, en la portada y en la ficha del equipo, es un enlace a esa pantalla (`DW-62`). **La pantalla Club** (`/club`): el nombre, el nombre corto con «Así se verá» y **el escudo**, guardado como la foto del jugador pero en PNG de 256 puntos y con su transparencia (`D-177`); **el PDF lo convierte la web** antes de subirlo, con pdf.js, que se descarga solo al elegir uno (`DW-63`). Al usar un nombre del club en un sitio nuevo de la web, se añade a la lista de `NamesPreview.vue`. **Las pasadas de más de 5 semanas se borran** al acabar cada `ingest` (`D-178`), a propuesta del desarrollador. **Cerrada el 2026-12-29** (`R14.1`–`R14.15`): 1670 tests en el servidor, 1224 pruebas de piezas y 691 escenarios.

**App iOS y app Android siguen sin empezar.**

**F5 es la fase que junta lo que F3 y F4 entregaron sueltos**: la cadena decide qué fila es, `UpsertPolicy`
decide qué se le escribe. El volcado real de una temporada jugada entra entero —30 jornadas, 240 partidos, 16
equipos— y la segunda pasada no duplica nada contra los `UNIQUE` de verdad. Trae además **la entidad 21 del
modelo**, `IngestionRun` (`D-85`): el registro de cada pasada, escrito **fuera** de su transacción para que
sobreviva al `rollback` de la que falla — que es la única que nadie ve, porque la ingesta no tiene usuario
delante.

**De F0 a F5 no se añadió un solo endpoint, y no fue un descuido: era el plan.** F1 entrega entidades,
*Value Objects*, puertos, `Record`s y migraciones **sin ningún caso de uso**; F3 y F4, dos reglas puras sin
llamante; y F5, la pasada entera, cuyo adaptador primario es un `AsyncCommand` y **no un Controller**
(§2.3-b). **F6 es la primera que mueve el `filter`**, con las dos operaciones que el módulo de ingesta sí
necesita asomar (`D-88`): `GET /v1/ingestion-runs` —el registro de `D-85`, que si no no lo lee nadie— y
`POST /v1/ingestion-runs`, el disparador manual del job. Las siguientes llegaron en **F10**
(`POST /teams/{id}/federation-link` + `/preview`). El `filter` de `openapi-generator-config.yaml` **es**
literalmente el alcance entregado (`D-69`): al añadir un endpoint, se añade ahí primero — y el compilador
para el *build* hasta que el *handler* exista.

Sí existe ya un **artefacto ejecutable**: el *spec* OpenAPI en [`backend/Sources/APIContract/openapi.yaml`](./backend/Sources/APIContract/openapi.yaml), que se construye **entidad a entidad** en paralelo al §5 del LLD (hoy: `Club`, `Season`, `Competition`, `OpponentClub`, `Team`, `Round`, `Match`, `StandingRow`, `LeagueScorer` — con la que queda **cerrada toda la superficie de salida de la ingesta**— y, del **dominio manual**, `Player`, `Absence`, `Appearance`, `Card` y `Goal` con CRUD completo, más `CompetitionSanctionBracket`, que es **configuración** y se escribe como conjunto con un `PUT` (`D-50`). más las cuatro de **roles y permisos** (`StaffMember`, `StaffPosition`, `PositionPermission`,
`StaffAssignment`), más `TeamRegistration`, la inscripción del equipo en la temporada (`D-68`). **El contrato queda completo: las 20 entidades que §3.2 tenía cuando se cerró tienen sus endpoints**).
**La 21ª, `IngestionRun`, ya también**: la añadió F5 al modelo y F6 le dio su recurso, con el job delante
(`D-85`, `D-88`). Validación:

```sh
npx @redocly/cli lint backend/Sources/APIContract/openapi.yaml
```

### El backend: cómo está montado y cómo se trabaja

> **Para levantarlo, hablarle con `curl`, mirar la BD con TablePlus o ver los cuerpos que cruzan la frontera
> en los tests: [`backend/README.md`](./backend/README.md)** — el manual de a bordo, verificado comando a
> comando. Lo de aquí abajo es el mapa; ése es el manual.

Paquete SwiftPM en `backend/`, **Swift 6** en todos los *targets* (modo de lenguaje `.v6` + *upcoming
features*; **sin** `defaultIsolation: MainActor`, que es recomendación de apps, no de un backend).

**Un *target* por capa, y el grafo de `Package.swift` ES la Regla de dependencia de §2.2** — no una
convención de carpetas. Comprobado: `import Vapor` desde `Domain` o `Application` **no compila**.

```
Run ─► App ─┬─► HTTPAdapter ─┬─► APIContract   (tipos generados del spec)
            │                └─► Application
            ├─► Persistence ────► Application
            ├─► Federation ─────► Application   (adaptadores RFFM / FCF)
            ├─► Storage ────────► Application   (el almacén de fotos, D-115)
            ├─► ConfigFiles ────► Application   (los ficheros en caliente, D-145 y D-123)
            ├─► Imaging ────────► Application   (el saneado de la foto, D-116)
            ├─► Tenancy
            └─► Application ────► Domain        (Domain no depende de nada)

APIContract ◄── EnumNamesPlugin ─► EnumNamesTool ─► EnumNamesCore   (al compilar: los nombres, D-109)
todos       ◄── DeclaredImportsPlugin                                (al compilar: cada import, declarado; H-101)
```

**`Federation` cuelga de `App` desde F6**, y hasta entonces no colgaba: de F2 a F5 lo mantuvo en el grafo de
*build* su *target* de tests, porque el adaptador no tenía llamante. Ese llamante es el job de ingesta
(§2.3-b), y la raíz de composición es el único sitio donde el puerto y su implementación se conocen.

| Target | Capa (§2.2) | Qué contiene |
|---|---|---|
| `Domain` | Dominio | Entidades, *Value Objects*, catálogo de federaciones y **las dos mitades de §3.7**: la política de *upsert* (F3) y la **cadena de emparejamiento** (F4). F5 añade las cuatro entidades de la **salida** de la ingesta —`Round`, `OpponentClub`, `Team`, `Match`— y `IngestionRun`. F7, `StandingRow` y `StandingTable`, el *fallback* calculado de `D-15`. F8, `LeagueScorer` — con eso la salida de la ingesta está **completa**. **Sin** `import Vapor/Fluent` |
| `Application` | Aplicación | Casos de uso y **puertos** (`ClubRepository`, `TenantUnitOfWork`, `FederationClientProvider`). F6 añade `IngestClubCalendars`: **el recorrido de un club**, con sus reglas de alcance y de fallo. F7 añade `StandingsSyncPlan` —qué jornadas entran y de dónde sale cada una— y `IngestStandings`, cuya **unidad es la jornada** y no la competición. F8 añade `IngestScorers`, cuya unidad **vuelve a ser la competición** (§3.2) y que es la única pasada con una operación de **retirada** (`D-94`). F10 añade al puerto de federación **la inversa de la coordenada** —leer la URL que el administrador pega—, que es su **única operación que no habla con la fuente** (`D-97`)— y los **dos casos de uso del enganche** (`PreviewFederationLink`, `LinkTeamToFederation`), con `TeamRegistrationRepository` y `TeamRepository.find(_:)` como puertos nuevos. **Un fichero por recurso**, con sus casos de uso dentro (`Goals.swift`: listar, leer, crear, cambiar, borrar); **el de un solo caso de uso, con su nombre** (`GetRound.swift`, `GetMatch.swift`). Hasta la R5 era un fichero por caso de uso, y las dos formas conviven (auditoría 003, H-118) |
| `APIContract` | — | Generado del *spec* por el plugin. **No se edita a mano**. Desde `D-109`, también los nombres en español de cada lista (`displayName`), que escribe `EnumNamesPlugin` desde `x-enum-names` |
| `EnumNamesCore` · `EnumNamesTool` · `EnumNamesPlugin` | Herramienta de compilación | `D-109`: leen el *spec* y la configuración del generador (con Yams) y escriben los nombres de las listas en `APIContract`; paran la compilación si falta o sobra un nombre, o si una lista no está en `filter.schemas`. No viajan al binario |
| `HTTPAdapter` | Adaptador primario | Conforma el `APIProtocol` generado; mapea DTO ↔ dominio |
| `Persistence` | Adaptador secundario | `…Record` de Fluent, repositorios, migraciones |
| `Federation` | Adaptador secundario | Adaptadores de las APIs de federación. **Sin Vapor ni Fluent**: lo que hace es parsear texto ajeno |
| `Storage` | Adaptador secundario | **El almacén de fotos** (`PhotoStore`, `D-115`) y la firma de sus enlaces (`D-117`). Hoy una carpeta; en la R16, Supabase Storage. **Solo fotos** (A-16·H-107) |
| `ConfigFiles` | Adaptador secundario | Los lectores de los dos ficheros que se cambian en caliente: `duraciones-partido.txt` (`D-145`) y `diccionario-nombres.txt` (`D-123`). Le pasan el texto al Dominio. Separados de `Storage` en la auditoría 003 (H-107) porque cambian por otro motivo |
| `Imaging` | Adaptador secundario | El saneado de la foto (`PhotoSanitizer`, `D-116`): la única pieza que ve las librerías de imágenes |
| `DeclaredImportsPlugin` | Herramienta de compilación | **Cada target declara lo que importa**, y el build lo hace cumplir: un `import` sin declarar es un error en `swift build` y en Xcode (A-16·H-101). Se cuelga de todos los targets con un bucle al final de `Package.swift` |
| `Tenancy` | Infraestructura | Plano de control, `SET LOCAL search_path`, middleware |
| `App` | — | **Raíz de composición**: el único sitio que cablea las capas. Y los `AsyncCommand`: `migrate-tenants`, `provision-tenant`, `ingest` (F6) y las dos herramientas de operación, `seed-competition` y `seed-team` (F10, `C-F.1`) |

```sh
cd backend
docker compose up -d                      # Postgres 16 efímero en :5434
swift build
swift test                                # 4 niveles (§8.1); los 2 primeros sin I/O
swift test --filter FederationTests       # los adaptadores de federación: sin red y sin Docker
                                          # (sus volcados: Tests/FederationTests/Fixtures/README.md —
                                          #  son copias de docs/, y en Xcode no se leen: una sola línea)
swift run Run migrate --yes               # plano de control (public.tenants)
swift run Run provision-tenant atleti     # alta de club: schema + registro + migraciones
swift run Run migrate-tenants             # recorre todos los clubes (§4.7)
                                          # hoy son DIECINUEVE migraciones por tenant:
                                          #   clubs -> seasons -> opponent_clubs ->
                                          #   teams -> competitions -> rounds ->
                                          #   matches -> standing_rows ->
                                          #   league_scorers ->
                                          #   ingestion_runs -> (+kind, +contadores)
                                          #   -> (+round_id) -> (+contadores de
                                          #   goleadores Y EL CHECK DE kind REHECHO)
                                          #   -> (F10-bis: finished_at ANULABLE, el
                                          #   CHECK de outcome REHECHO y el índice
                                          #   por started_at) -> (F10: la tabla
                                          #   team_registrations, con el UNIQUE
                                          #   NULLS NOT DISTINCT de tres columnas,
                                          #   la FK COMPUESTA a la temporada de la
                                          #   competición y, de paso, los dos
                                          #   índices compuestos de matches que
                                          #   §4.6 mandaba y no existían —H-36—)
                                          #   -> (F10: se RETIRA el índice de
                                          #   ingestion_runs por finished_at, que
                                          #   desde que la consulta ordena por
                                          #   started_at no tiene ningún lector)
                                          #   -> (D-101: el código del equipo propio
                                          #   pasa de teams a team_registrations)
                                          #   -> (D-104: el rival es de una
                                          #   temporada: teams.season_id, su CHECK y
                                          #   las dos claves únicas rehechas)
                                          #   -> (D-106: seasons.federation_season_id
                                          #   ANULABLE; su revert se para si alguna
                                          #   temporada no tiene código)
                                          #   Las que ALTERAN ingestion_runs son
                                          #   varias y no una porque cada una ya
                                          #   estaba aplicada cuando llegó la
                                          #   siguiente (`D-90`). Y la de F8 rehace
                                          #   el CHECK de `kind` porque un enumerado
                                          #   derivado NO se mantiene solo: se
                                          #   deriva al migrar y ahí se congela.
                                          #   Las dos de F10 van SEPARADAS aunque
                                          #   sean de la misma fase: no son la misma
                                          #   razón, y una migración que hace dos
                                          #   cosas no se revierte a medias
                                          #   El orden es el de FK, y cada fase
                                          #   añade la suya AL FINAL DE LA LISTA
                                          #   QUE LE TOQUE, no al final a secas
                                          #   (`D-90`). Una ya aplicada NO se
                                          #   edita: `_fluent_migrations` guarda
                                          #   el nombre, no el contenido
                                          #   --revert exige --yes: borra las tablas de
                                          #   TODOS (o del que diga -t). Si uno falla, el
                                          #   recorrido SE PARA y el error dice de qué
                                          #   club fue (`D-86`, §9.3)
swift run Run seed-competition -t atleti -u "<URL del calendario>" \
                               -c cadete -g masculino
                                          # HERRAMIENTA, no contrato: da de alta la
                                          # *entrada* de la ingesta desde la URL pegada
                                          # (`D-22`), con los rótulos que dice la
                                          # federación y pasando por el Dominio. Valida
                                          # antes de escribir. Hasta que llegue F10 (`D-67`)
swift run Run seed-team -t atleti -c cadete -g masculino -m futbol_11 -l A
                                          # LA OTRA MITAD (F10, `C-F.1`): el EQUIPO
                                          # PROPIO. Nace propio y SIN enganchar —las
                                          # dos claves nulas—, que es el único estado
                                          # desde el que `D-67` engancha y el único en
                                          # que la fila no tiene segundo escritor
                                          # (`D-66`). `POST /v1/teams` es del
                                          # backoffice y NO existe: sin esto la base de
                                          # trabajo no puede tener un equipo propio.
                                          # Categoría, género y modalidad son IDENTIDAD
                                          # y no tienen defecto honesto: equivocarlas da
                                          # un 409, no un rótulo feo. La letra nula ES
                                          # un valor —«el único equipo»—, no un comodín.
                                          # NO escribe TeamRegistration, y desde el
                                          # bloque D de F10 ya no es porque la tabla
                                          # falte: quien la escribe es LA CASCADA DEL
                                          # ENGANCHE (`D-68`, `C-C.10`), que es la que
                                          # sabe en qué competición queda inscrito.
                                          # Manual: README §6.3
swift run Run ingest                      # LA PASADA DE INGESTA (§2.3-b, F6)
                                          #   -t <slug[,slug]>  solo esos clubes
                                          #   -c <uuid>         solo esa competición
                                          #   --season <uuid>   esa temporada, aunque no sea la vigente
                                          #   --force           ignora el antirrebote de 6 h
                                          # Sale con código 1 si algo falló: es la
                                          # única señal que ve el cron (`D-86`).
                                          # Antes salía 133 —el SIGTRAP de un
                                          # `throw` en el nivel superior—, que no
                                          # se distingue de un crash (`A-5`/H-39)
swift run Run serve
curl http://atleti.localhost:8080/v1/club   # el club va en el subdominio (§6.1)
curl "http://atleti.localhost:8080/v1/ingestion-runs?competitionId=<uuid>"   # el registro (D-85)
HTTP_TRACE=1 swift test --filter APITests --no-parallel   # ver los cuerpos HTTP
FEDERATION_LIVE=1 swift test --filter RFFMCanaryTests     # el CANARIO: pasa el parser por
                                          # encima de la respuesta VIVA (Plan §4.4). Fuera de
                                          # `swift test`, y con red. Coordenada configurable por
                                          # FEDERATION_LIVE_SEASON/_COMPETITION/_GROUP/_NAME
docker compose down -v
```

**Cinco cosas que hay que saber antes de tocar este código:**

- **El *spec* se genera *filtrado*** (`D-69`). `APIProtocol` obliga a implementar **todas** las operaciones
  generadas, así que el `filter` de `openapi-generator-config.yaml` lista solo las implementadas — esa lista
  **es** el alcance entregado. Al añadir un endpoint, **se añade ahí primero**. El *spec* no se toca: sigue
  completo.
- **Todo acceso a datos de tenant entra por `TenantUnitOfWork`** (§6.2). No se pasan `Database` por ahí: el
  aislamiento depende de que haya **un** punto de paso.
- **El contexto de actor (`ActorContext`) ya cruza la frontera de los casos de uso** (§7.4), aunque hoy solo
  lleve el club. Un caso de uso nuevo lo recibe **desde el principio**, no cuando llegue §7.
- **El ámbito de tenant *es* una transacción, y eso condiciona cómo se escribe un test** (§6.2). Lo que se
  escriba dentro de un `withRepositories` **no lo ve otra conexión** hasta que cierra, así que un `SELECT` en
  crudo para comprobar una columna no encuentra nada; y una violación de restricción **aborta la transacción
  entera** (`25P02`), de modo que dos intentos que deban fallar en el mismo ámbito hacen que el segundo pase
  por el motivo equivocado. `TenantFixture` (nivel 3) obliga a declarar cada ámbito justo por eso. **Y el
  acceso de tenant tiene una sola conexión, a propósito** (`D-100`): se construye **una vez**
  (`app.tenantUnitOfWork`) y lo comparten servidor y comandos, así que dos ámbitos nunca están abiertos a la
  vez. No se construye otro con `db(.control)` ni se sube `maxConnectionsPerEventLoop` sin hacer antes seguras
  las tres carreras de `INSERT` del enganche; `TenantUnitOfWorkTests` se pone en rojo si pasa.
- **El `CHECK` de un enumerado se deriva, nunca se teclea** (§4.6, `D-02`): `sqlValueList` es genérico sobre
  `CaseIterable where RawValue == String`, así que un enumerado nuevo lo hereda solo. Y el `switch` sobre
  `DomainError` en `ProblemMiddleware` es **exhaustivo** a propósito — un caso de error nuevo no compila hasta
  que alguien decida su código HTTP. **Y ese código no se elige a ojo**: el 422 es para el cuerpo que se
  decodificó y dice algo que la regla no admite; el **400**, *"para lo que ni siquiera se pudo decodificar"*.
  Por eso la URL de calendario ilegible de F10 (`unreadableFederationURL`) es un **400** y no un 422 — no es
  un campo del modelo, es **el sobre** del que salen los cuatro parámetros de la coordenada (`D-22`)—, y por
  eso hay que mirar **qué códigos declara el *spec* en esa ruta** antes de decidir: un 422 que el contrato no
  declara no lo sabe leer un cliente generado.
- **`IngestionRun.skipped` ya no es *"lo que la pasada no escribió"*: es *"lo que dejó señalado"*** (F9-bis).
  Nueve de sus **diez** motivos son filas ausentes; el décimo —`unidentifiedTeam`, el equipo que la fuente
  publica sin código— es una fila que **sí** se escribió, pero coja. La consecuencia para quien la lee: **se
  lee por el motivo de cada línea y no se cuenta**, porque su longitud ya no es *"cuántas filas faltan"*. Al
  añadir el motivo número once: `IngestionSkip.Reason` **cruza la frontera HTTP** —enumerado espejo en el
  *spec* y traducción a mano en `IngestionHandler.toContract()`—, así que toca **cuatro** *targets* y el
  `switch` exhaustivo obliga a escribir la línea pero **no** a escribirla bien. *(El recuento decía **once**
  aquí, en el plan de F10 y en la descripción del propio* spec*; son diez, contados en los dos lados el
  2026-09-24. Lo vigila ahora `ContractEnumTests`.)*
- **Un identificador sabe escribirse, y no se escribe a mano** (`F10-ter`). Los **once** —`TeamID`,
  `SeasonID`, `IngestionRunID`…— conforman `TypedIdentifier`, que decide la forma canónica **una vez**: RFC
  4122 §3, minúscula. Se interpola el identificador, `"\(teamID)"`, **nunca** `raw.uuidString.lowercased()`
  ni, mucho menos, `"\(teamID.raw)"` — que era el defecto: 14 puntos de salida se acordaban de bajar la caja
  y 14 no, y el `detail` de un problema no casaba con el id que el cliente había enviado. `raw` sigue siendo
  el `UUID` para quien lo necesite de verdad (repositorios, columnas). Al añadir el identificador número doce:
  conformarlo y ponerle su renglón en `IdentifierTextTests`, que los enumera a mano porque Swift no deja
  recorrer los tipos que cumplen un protocolo.
- **Lo que se queda sin arnés no es lo complicado: es lo que ningún montaje llega a ejercer** (medido el
  2026-09-25, [Plan de desarrollo §4.1](./docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md), detalle bajo `F10-ter`). Los
  cuatro campos que cruzaban la frontera sin una sola aserción eran **un anulable que todas las *fixtures*
  dejaban en nulo** —el escudo del `/preview`, el del club— y **un camino que la batería no provoca** —el
  `roundId`, que solo existe en la pasada de clasificación, y ésa no ocurre con un calendario vacío—. Ninguno
  se habría encontrado leyendo el código. **El método que los encontró cuesta dos minutos y conviene repetirlo
  cuando el *spec* crezca**: cruzar los campos que el contrato declara contra el árbol de tests y mirar los
  que tienen cero aciertos. Hoy: **61 campos, 0 sin afirmar** (recontado en `A-14`·H-72 contando los
  anidados; F10-ter había contado 52 sin decir cómo), y **23 de 32** códigos `Problem` afirmados **por
  código** y no solo por *status* (`A-7`·H-46 lo dejó en 3 de 14; F10-ter, en 17 de 30; la ronda de A-14
  sumó cinco y el `NOT_FOUND` que H-68 hizo alcanzable; la de A-12, `OWN_TEAM_NOT_IN_CALENDAR`, que nace
  con su test). Los nueve que faltan: `BAD_REQUEST`,
  `DATABASE_UNAVAILABLE`, `EMPTY_PATCH`, `EMPTY_SELECTION`, `INGESTION_FAILED`, `INVALID_LIMIT`,
  `INVALID_UUID`, `NOT_EDITABLE_AFTER_SYNC` y `RUN_NOT_RECORDED`.
- **Los errores que no son de la ruta sino de todas los cubre el `default` de cada operación** (`D-99`,
  `A-14`·H-67). El middleware decide el código por el **tipo** de error, no por la ruta, así que el club
  desconocido, la petición sin club o la base caída pueden salir por cualquiera. Las 85 operaciones del
  *spec* declaran `default: DefaultProblem`, y `SpecConventionTests` lo exige **sobre el YAML**, porque el
  compilador solo ve las del `filter`. Al añadir una operación al *spec*: su `default`, y en la ruta solo los
  códigos **propios** de ella.
- **Y los valores de un test tienen que ser distintos entre sí cuando lo que se prueba es un mapeo.** Los
  trece contadores de `IngestionRunResponse` se afirman con 1..13 **a propósito**: con ceros, o con el mismo
  número repetido, una permutación es **invisible** y el test pasa igual con los campos cruzados. Lo mismo
  vale para los enumerados espejo (`C-E.9`) y para el UUID del identificador, que lleva letras adrede porque
  uno de solo dígitos se escribe igual en las dos cajas.
- **Los tests citan el diseño.** Cada `@Test` lleva su `§x` o su `D-nn`: es lo que permite revisar una fase
  leyendo los tests en vez del código (Plan §9). `swift-testing`, no XCTest (`D-70`).
- **Y se escriben con esqueleto: el rojo tiene que ser de aserción, no de compilación** (Plan §5.1). Escribir
  el test primero compra la presión de diseño, pero un `cannot find 'X' in scope` **no** demuestra que la
  aserción cace nada, porque no llegó a ejecutarse. Antes de implementar, la función existe con su firma
  definitiva y **devuelve mal a propósito** — un valor válido pero equivocado, nunca `fatalError()`, que
  trapea y se lleva la ejecución entera. Y una regla por ciclo: con un *suite* entero el esqueleto no dice
  nada. Es lo que F2 se saltó (Plan §4.3).

**Si abres el proyecto en Xcode y ves `Cannot find type 'Components' in scope`, no está roto.** `Components`
y el resto del contrato **no existen en disco hasta que el plugin corre** (`D-69`), así que el índice de Xcode
no los conoce **antes de la primera compilación exitosa**. Además, Xcode pide **confiar y habilitar** los
plugins de *build* de paquetes externos: si ese aviso no se acepta, el plugin no corre nunca y el error no se
va. Orden: aceptar el aviso → ⌘B → si persiste, *File ▸ Packages ▸ Reset Package Caches* y volver a compilar.
**La CLI es la fuente de verdad**, no el índice de Xcode: si `swift build` pasa, el código está bien.
*(Comprobado con Swift 6.3.2 y con la 6.4 de Xcode 27 Beta: el paquete compila con las dos.)*

**El club viaja en el subdominio, nunca en una cabecera que ponga el cliente.** `*.localhost` resuelve a
127.0.0.1 sin configurar nada, así que **desarrollo usa la misma vía que producción**:
`http://atleti.localhost:8080/v1/club`. La cabecera `X-Club` existe solo como andamiaje y está **restringida
por lista blanca a `.development` y `.testing`** — aceptarla en producción sería dejar abierto un conmutador
de tenant, porque es un dato que controla el cliente por completo.

**Deuda declarada de F0**, para que nadie la confunda con diseño: el tenant se resuelve por `Host`, **no** por
*claim* firmado. §6.1 dice que el *claim* es autoritativo, el subdominio solo enrutado, y que una discrepancia
**se rechaza**; `TenantResolutionMiddleware` es el sitio donde eso se corregirá.

Próximos pasos: **el orden y el método los fija ahora el [Plan de desarrollo backend pre backoffice-001](./docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md)**
(**F0** = esqueleto que camina con `GET /v1/club`; **F1** = `Season` y `Competition`, la *entrada* de la
ingesta; **F2–F10** = la ingesta propiamente dicha).
Con F0–F6, **F6-bis**, **F6-ter**, **F7**, **F8**, **F9-bis**, **F10-bis**, **F10** y **F10-ter**
entregadas y **F9
aplazada sin escribir código** ([D-95], Plan §4.11), **la ingesta está completa de punta a punta**: el
enganche de [D-67] es por donde entra el usuario y era lo último que faltaba
([`backend/Plan F10-001.md`](./backend/Plan%20F10-001.md), 47 ciclos en siete bloques, **541 tests**).

**Lo que F10 deja puesto y conviene saber antes de tocar la frontera HTTP:**

- **Las dos puertas de [D-67] existen**: `POST /v1/teams/{id}/federation-link/preview` → **200** sin
  persistir nada, y `POST /v1/teams/{id}/federation-link` → **202** con la cascada escrita y la primera
  ingesta encolada. El manual con los `curl` y los ocho códigos de error está en
  [`backend/README.md` §4.1](./backend/README.md#enganche).
- **La traducción error → HTTP tiene UN sitio y es `ProblemMiddleware`.** F10 midió que los códigos que el
  contrato declara ya salían correctos por ahí cuando el error se escapa de un *handler*, así que **no se
  duplicó** en los *handlers*: un segundo sitio decidiendo el mismo código HTTP es lo que acaba divergiendo.
  Lo que un *handler* sí atrapa es lo que quiera servir como respuesta **tipada** del contrato.
- **`FederationError` ya se distingue en producción** (`A-6`/H-15): `transportFailure` → **504**, las otras
  tres → **502**. Ojo a la mitad que no se ve en el `case`: lo que sale de un *handler* llega **envuelto** en
  un `ServerError`, así que un tipo de error nuevo hay que añadirlo **también** a la lista de desenvoltorio o
  la traducción no lo alcanza nunca.
- **El actor sale de un puerto, `ActorResolver`** (`C-E.2`): la guarda de §6.1 dejó de comparar un valor
  consigo mismo. El adaptador de producción sigue leyéndolo del `Host` —la deuda declarada de F0—, así que
  **montar la auth es cambiar ese adaptador**, no el middleware ni los *handlers*.
- **El 409 del enganche tiene TRES causas y la tercera se escribió midiendo contra la base de trabajo**
  (`C-E.10`): *"ese `federationTeamId` ya pertenece a otro equipo"*. Es el desenlace **normal de enganchar
  tarde** —la ingesta no crea equipos propios ([D-66]), así que el equipo que nadie enganchó ya existe como
  rival con su código— y daba un **500 con el SQL en crudo**. Ningún test de la batería podía verlo: en todos
  los montajes el código estaba libre.

**F9 era el adaptador de la FCF y no se escribió, y conviene saber por qué antes de reabrirlo.** La fase
abrió, hizo lo primero que [D-74] manda —**revalidar el anexo antes de escribir el adaptador**— y la
revalidación la paró ([Anexo FCF §C.12], medido el 2026-09-20): la clasificación de la FCF publica `played`,
`won`, `drawn` y `lost` como **la cifra de casa y la de fuera concatenadas sin separador** —`played: "1515"`,
`won: "107"`, 16/16 filas contra el calendario del mismo grupo—, y **no es que no sepamos descodificarlo**:
su propio frontal las pinta en crudo, así que su web enseña `1515` en la columna de partidos jugados. Además
dice que no con **el contenedor vacío** —`{}`, `[]`, `{"data":[]}`, los tres con `200`—, indistinguible de
*"todavía no hay datos"*, que con la retirada de [D-94] vaciaría el ranking entero ante un `grupId` mal
tecleado. Y **cambió de forma en 23 días, hacia atrás**: de 21 a 23 claves por partido y la letra pegada al
nombre del equipo **también en una liga terminada en mayo**.

**Aplazarla no costó tocar nada, y eso es lo que hay que no romper:** `CatalogFederationClientProvider`
devuelve `nil` para `.fcf`, las dos puertas de `POST /v1/ingestion-runs` dan **501** con cuerpo RFC 7807
(`H-28`) y el recorrido salta el club **sin dejarle pasadas fallidas** ([D-85]) — no hay fallo que registrar,
hay federación sin adaptador. **`FederationCode.fcf` se queda en el enumerado**: quitarla no destensaría el
`CHECK` de un *schema* que ya existe ([D-90]) y tiraría lo medido. La condición de reapertura está escrita y
se comprueba en una llamada ([D-95]). **La consecuencia de negocio, sin adornos: un club catalán no se puede
dar de alta con ingesta**, y eso lo hereda F10, que es la fase del enganche.

**Lo que de la FCF sigue siendo bueno y está medido** ([Anexo FCF §C.12.5]), para el día que se retome: el
host del escudo (`files.fcf.cat`, que **no viaja en la respuesta** al revés que en la RFFM), la letra suelta
al final del nombre, `CODACTA` único en 240/240, la clave de jornada que **sí** coincide con su campo, el
formato de `COMIENZO1`, el par `CERRADA`/`ESTADO` como única señal de "jugado" —el marcador no sirve: los
pendientes traen `"0"`— y que **no hacen falta cabeceras de navegador**, al revés de lo que decía un
comentario nuestro heredado del §C.1 obsoleto. Su ranking de goleadores publica `goles`, `penalti` y `total`
como **números JSON y no como cadenas**, lo que rompe la regla de §F.11 que vale en Madrid; y **`total` no es
el total de goles, son partidos jugados** — 0/50 filas cuadran con `goles + penalti`, medido en F8. El
`goals` del modelo sale de **`goles`**.

**Y lo que F8 dejó desmentido, que hay que leer antes de añadir el cuarto caso a `IngestionKind`** (el acta
de `D-57`): *"el `CHECK` de un enumerado se deriva solo"* es **falso** para un *schema* que ya existe. `D-02`
y `sqlValueList` derivan la expresión, sí — **una sola vez, cuando la migración corre**. Lo que queda en la
base es el texto de aquel día, y `D-90` explica por qué no se actualiza: `_fluent_migrations` guarda el
nombre, no el contenido. Se midió en `club_atleti` antes de arreglarlo. **Un caso nuevo en un enumerado con
`CHECK` obliga a una migración que lo *rehaga*** (`replaceCheckConstraint`), o un alta limpia lo acepta y un
club vivo lo rechaza con un `23514` que nadie relaciona con Swift. Lo vigila `MigrationIntegrityTests`, y hizo
falta **tumbar dos versiones del test con mutación** para escribirlo bien: un *schema* migrado antes de que el
caso existiera **no se puede fabricar ejecutando el código de ahora**, porque el código de entonces ya no está.

Las otras dos reglas que F8 sí heredó de F7 y cumplió: su pasada cae del lado **nulo** de `round_id`
—`LeagueScorer` es estado vigente único, no *snapshot* por jornada (§3.2), y el `CHECK` ya lo admitía sin
tocarlo porque se escribió enunciando la regla y no enumerando los casos—; y **no copiar la forma del sobre**,
que es lo que F6-bis avisó. En `/api/scorers` esa advertencia valía doble: su equivalente catalán es **un
array pelado, sin sobre ninguno**, así que `FederationScorerTable` lleva **un** campo y deja fuera hasta el
`codigo_competicion` que su vecina celebra —aquí ese código **se envía**, luego solo podría ser eco—. **La auditoría está cerrada**: ocho bloques, **cero S1**, 50 hallazgos, y su
último bloque dejó una fase más — la misma válvula que parió F6-bis. **F6-ter fue una función y su test**:
`IngestCommand.stopsTraversal(_:)`, la pregunta *"¿este resultado detiene el recorrido?"* sacada del bucle,
porque `D-86` enmendada tiene **dos** frenos y el del recorrido de **clubes** emparejaba un caso de error entre
dos *targets* sin que nada lo comprobara (`A-7`/H-45). Ahora los dos entran por la misma puerta —son la misma
razón contada desde dos sitios— y el desenlace del club viaja **entero** hasta la decisión, porque
`diagnosticText` pierde el caso del error. **Lo que sigue fuera del arnés, y está declarado**: el *cable* —la
línea que llama a la regla—, que solo se cierra haciendo inyectable la unidad de trabajo de `ingest`; la
**regla** sí está afirmada por su nombre. Iba antes de F7 por el mismo argumento que F6-bis: F7 y F8 **no
estrenan recorrido, le cuelgan trabajo**. F6-bis era *"arréglalo antes de que F7 y F8 lo copien"* en dos mitades: **la resiliencia del
recorrido** (`4d66aa0`) y **el sobre del puerto**, que dejó `FederationRound.label` fuera —no lo leía nadie— y
`seasonLabel` **opcional** —la FCF no la publica y en la RFFM es el eco de nuestro propio parámetro—, más la
guarda de temporada de `D-91`. Al añadirle `fetchStandings` y `fetchScorers`: **no copiar la forma del
sobre**. `/api/standings` y `/api/scorers` de la RFFM traen `competicion` y `grupo` y sus equivalentes de la
FCF no, así que un DTO modelado por analogía reproduce H-08 y H-09 **dos veces más** antes de que exista el
adaptador catalán.

**F7: `StandingRow`, con la clasificación histórica de la RFFM y el
*fallback* calculado desde `Match`** (`D-15`, `D-55`). **Los tres deberes que F6 arrastraba están hechos**: el
recorrido continúa tras un fallo y la unidad de aislamiento es la competición (`D-86`), la cadencia vive fuera
del proceso y el código trae un antirrebote que no es el tope semanal (`D-87`), y el registro tiene su `GET`
—más un `POST` que dispara la pasada, que no estaba previsto y lo pidió el desarrollador para controlarlo
desde la web (`D-88`)—.

**Quedan dos deberes que no son de código, van juntos y conviene no perderlos**: **montar el cron** y **montar
el CI**. F6 entrega el comando, pero quién lo llama los lunes y los fines de semana es una decisión de
despliegue; hasta que exista, el tope semanal de §5.6 **no lo garantiza nada**. *(En local ya lo llama
`launchd` ([Plan launchd-001](./backend/Plan%20launchd-001.md)); el cron de producción sigue pendiente y va
con Fly.io.)* Y **no hay CI de ningún tipo**,
con el agravante de que el código sí está preparado: la guarda de `DatabaseAvailability` falla con `CI` o
`REQUIRE_DB` definidas y **nadie las define**, así que hoy un verde puede significar *"no se probó nada que
toque la base"* — el texto de la salida es **idéntico** corriendo y omitiendo, y lo único que cambia es la
duración: 5,70 s contra 0,002 s (`A-7`/H-07, medido). Al correr la batería a mano: **`REQUIRE_DB=1 swift test`,
nunca `swift test` a secas**. Y si hace falta una señal legible por máquina, `--xunit-output` trae los
recuentos por *target* y el motivo de cada omitido. Los dos deberes son la misma decisión de despliegue,
porque el canario necesita exactamente lo mismo que el cron.

**La vara de medir sigue siendo la misma, y va subiendo**: F3 hizo el bucle de Plan §5.1 entero (doce ciclos,
11/11 mutaciones), F4 lo repitió con **16/16**, F5 con **35 mutaciones, 34 cazadas y 1 equivalente** sobre
**35 ciclos**, y F6 con **23/23**, F6-bis con **8/8**, F6-ter con **4/5 — y la que sobrevive es el borde
declarado de la fase, no un descuido**: lo que queda sin testigo es la línea que *llama* a la regla, porque la
unidad de trabajo de `ingest` no es inyectable; la regla en sí tiene sus cuatro. Y **F7 con 57/57**, de las
que **cinco sobrevivieron a la primera pasada**: una era un defecto real —el orden de la tabla dependía del
recorrido de un `Dictionary`, que depende del proceso— y cuatro eran *"falta un test"* —tres de ellas son las tres alternativas que `D-91` descartó, así que los tests dicen también por qué la regla es la mediana— — pero **cinco sobrevivieron a la primera pasada y las cinco eran "falta un
test"**, una de ellas seria: *"la competición que nunca se sincronizó no entra"* pasaba toda la batería, y
significaba que una competición recién dada de alta se quedaría esperando para siempre. Ningún rojo la habría
encontrado, porque ningún test tenía motivo para existir hasta que la mutación preguntó. F5 aportó una lectura que no se había dado: una mutación superviviente son *"falta un test"* o
*"sobra el código"* — **y a veces ninguna de las dos**, porque el programa mutado es el mismo programa
(cruzar los dos marcadores que `Match` le pasa a `Kickoff` no es observable: `Kickoff` solo pregunta *"¿hay
marcador?"*, y esa pregunta es simétrica).

**Y una lección de F7 sobre el propio instrumento de medir, que conviene tener delante antes de creerse una
mutación superviviente.** En esa fase el guion de mutación falló **tres veces, por tres motivos distintos**, y
las tres veces el fallo se leyó como un resultado: un `$0` sin escapar en el reemplazo de `perl` hizo que una
mutación **no compilara** y el detector lo contó como *"sobrevive"*; el detector comprobaba `error:` **antes**
que `✘`, y como un fallo de Postgres trae esa palabra dentro, leyó dos mutaciones **cazadas** como fallos de
compilación; y un patrón que no casaba producía un *"sobrevive"* sin haber mutado nada. Es el mismo error que
`H-07`: confundir *"no se ejecutó"* con un resultado. **Una mutación que no compila, o que no llegó a
aplicarse, no es una mutación que sobrevive** — el guion tiene que comprobar que el fichero cambió, que
compila, y mirar el `✘` antes que el `error:`.

**Y desde `A-15`·H-52 el guion está versionado: [backend/Tools/Mutate/](./backend/Tools/Mutate/README.md).**
Hasta entonces vivía en la sesión que lo usaba: falló **cinco** veces (tres en F7, dos en F10-bis), y **ninguna
cifra de mutación anterior se puede repetir**. Ahora **una cifra de mutación se afirma con su catálogo**:
`Tools/Mutate/Catalogs/<bloque>.json`, versionado junto al arreglo que sostiene, con qué se rompe, dónde y qué
filtro tiene que caer. El guion no lee `error:` nunca, trata como **inválido** (ni suma ni resta) lo que no
casó, no compiló o no ejecutó ningún test, y pasa la batería sin mutar al empezar y al acabar. Sus reglas son
tests suyos (`swift test --package-path Tools/Mutate`), fuera de la batería del backend a propósito.

**Y su hermano, el censo del contrato: [backend/Tools/Census/](./backend/Tools/Census/README.md)** (`A-15`,
punto 7, H-72). Cuenta qué códigos `Problem` y qué campos de las respuestas del contrato no nombra ningún test,
contra una lista de huecos conocidos con su motivo (`known-gaps.json`). **Al añadir un endpoint en una
rebanada, se pasa**: un hueco nuevo, o uno de la lista que ya no lo es, lo hace salir con `1`. Encuentra
huecos; no certifica cobertura, que es cosa de la mutación (H-47).

**Y dos defectos que F6 solo encontró ejecutando el sistema contra la base de trabajo**, no con la batería:
el motivo de una pasada fallida era ilegible —`PSQLError` esconde su descripción; se arregla con
`String(reflecting:)`— y **la pasada con éxito no medía su duración**, porque el informe se construye al
empezar. Los dos en `IngestionRun`, y los dos invisibles por la misma razón de método: **los niveles 2 y 3
corren con un reloj fijo y con dobles sin restricciones**, que es lo que los hace baratos y lo que oculta esta
clase de fallo. Al añadir algo a `IngestionRun`, ejecutarlo y mirar la tabla.

**Y una lección de arnés nueva, de F6: un test de nivel 3 puede romper los de otras suites.** El primer test
del recorrido enumeraba **todos** los tenants de `public.tenants`, y las suites corren en paralelo — así que
se puso a ingerir los clubes de las demás y a escribirles filas en sus *schemas*. **Probar una regla global
con efectos globales, en una batería paralela, no es un test: es una carrera.** Se parte en dos: la regla
*"sin filtro son todos"* se afirma sobre una consulta **sin efectos**, y el recorrido de verdad se lanza sobre
una lista explícita de clubes. Al escribir un test que enumere algo compartido, mirar esto primero.

**Los dos deberes que F5 arrastraba están hechos** (Plan §4.3 y §4.4). El **volcado de temporada en curso**
existe —de hecho es de una temporada **jugada**, la 2025-26 entera: 240 partidos con marcador y con hora, así
que la rama de "partido jugado" ya la ejercita dato real—. Y el ***canario*** está escrito y verificado en
vivo: `FEDERATION_LIVE=1 swift test --filter RFFMCanaryTests`. **No compara bytes** —el calendario cambia cada
semana por diseño—: pasa el parser por encima de la respuesta viva y exige que no falle. Al tocarlo, saber que
tiene **cuatro** señales y no dos, porque `D-84` obligó: sin red · coordenada mala · código HTTP raro ·
formato cambiado. Solo la última es para lo que existe.

**Y una lección de la rebanada 3, del servidor: donde dos fuentes pueden decir lo mismo, quién gana se escribe y se
prueba.** La clasificación juntaba rivales e inscripciones con `uniquingKeysWith: first`, y la cadena del
calendario cogía el primero con el código; con datos limpios daba igual. Un despliegue tardío lo destapó: la base
se migró a `D-101` al arrancar el servidor de desarrollo, la ingesta de `launchd` siguió cinco días con el binario
anterior, creó dos equipos propios como rivales, y desde entonces la tabla se escribía en ellos sin avisar. Ahora
gana el propio (`cf18e40`), y el README del backend tiene la regla: una migración que cambia lo que significa una
columna se instala el mismo día (plan R3, fila de R3.11).

Sigue pendiente de diseño: forma del *tier* dedicado (§9.2), fallo parcial y paralelismo de las migraciones por
tenant (§9.3), política de retención RGPD (§9.4) y estimación de costes cloud por *tier*.

## Equipo

El desarrollo cuenta con un único desarrollador humano, con la ayuda de Claude Code.

[Anexo FCF §C.10]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[Anexo FCF §C.12.5]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Catalunya-FCF.md
[D-85]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-90]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-94]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-95]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-96]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-97]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-74]: ./docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[Anexo RFFM §F.7, §F.15]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.16]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
[Anexo RFFM §F.17]: ./docs/API_y_BBDD%20LLD-Anexo-Federacion-Madrid-RFFM.md
