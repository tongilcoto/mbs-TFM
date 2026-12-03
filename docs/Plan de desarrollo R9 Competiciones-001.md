# Plan de desarrollo R9 · Competiciones

> Rebanada 9 del [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md) (§4). Como las
> rebanadas [1](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md) a
> [8](./Plan%20de%20desarrollo%20R8%20Ausencias-001.md), toca la web y el servidor, y lo que se haga en el
> servidor se apunta **solo aquí**.
>
> Parte de: el [LLD del backoffice](./Backoffice%20LLD-001.md) y su
> [anexo de decisiones](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md) (§7, «Quién es dueño de cada dato»); el
> [LLD del backend](./API_y_BBDD%20LLD-001.md) (§3.7, «Política de *upsert*», y §5.1: `Competition` y
> `CompetitionSanctionBracket`) y su [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md)
> (`D-10`, `D-22`, `D-50`, `D-51`, `D-58`); y la [mini-fase «Mejora del acta»](./Plan%20de%20desarrollo%20Mejora%20del%20acta-001.md),
> cerrada el 2026-12-01: **1382 tests** en el backend y, en la web, **861 pruebas de piezas y 528 escenarios**.
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: rebanada cerrada el 2026-12-03** (`R9.1` a `R9.12`): las decisiones y los escenarios, el
> servidor (`feature/r9-competiciones-backend-1`, PR #63), la web (`feature/r9-competiciones-backoffice-1`, PR #64) y los
> escenarios en verde y el cierre (`feature/r9-competiciones-tests-1`).

---

## 1. Objetivo

**El club fija cuántas amarillas llevan a una sanción en cada competición**: con 5, un partido; con 10, otro; y
así. Y, de paso, **arregla cómo se lee su nombre**: la federación publica la división y el grupo como texto libre
(«SEGUNDA ALEVIN F-7 · GRUPO 17» junto a «PRIMERA INFANTIL · Grupo 12»), y la corrección se mantiene aunque la ingesta
vuelva a pasar (LLD §3.7).

**Una rebanada pequeña, y a propósito** (decisión 2): con todo sincronizado, lo único de la competición que el club
puede cambiar sin romper nada es su nombre. Los tramos no se notan hasta la R10.

**Por qué ahora**: las cifras de cada jugador (R10) cuentan sus amarillas pendientes, y esas dependen de los tramos
de su competición (`D-10`). Sin esta rebanada, la R10 no tendría contra qué contarlas.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| **La pantalla Competiciones** (`/competiciones`), con su entrada en el menú | §3 · decisión 1 |
| **Corregir el nombre**: la división y el grupo | §3 · decisión 2 |
| **Fijar sus tramos de sanción** | §3 · decisiones 4 a 6 |
| En el servidor, **cuatro operaciones**: leer y corregir la competición, y leer y sustituir sus tramos | §5 |

**Lo que no trae** (llega después): las amarillas pendientes de cada jugador (R10), que son las que usan los tramos; **la sanción automática a partir de las tarjetas**, que el desarrollador planteó en `R9.5` y se fue a la R10, con la misma cuenta; y
**borrar la competición y corregir sus códigos de la federación**, que pasan a la R13 (decisiones 2 y 3).

---

## 3. La ficha de la pantalla

*(Escrita en `R9.2`, con las decisiones de §4, `DW-38`. Las palabras de la pantalla, entre comillas, son las de las
maquetas: se fijan al construir.)*

### Competiciones (`/competiciones?temporada=2026-27`)

- **En el menú**, «Competiciones», debajo de «Equipos».
- **La cabecera**, como la portada: el título «Competiciones» y el selector «Temporada». Sin `?temporada=`, la misma
  temporada que elige la portada.
- **La tabla**, una fila por competición de la temporada, en el orden de `listCompetitions`:

| Columna | Qué dice | Ejemplo |
|---|---|---|
| Competición | `displayName` | «Cadete · PRIMERA CADETE · Grupo 4» |
| Modalidad | | «Fútbol 11» |
| Equipo del club | El equipo propio que juega en ella; vacía si no hay | «Cadete B» |
| Tramos de sanción | Los umbrales, o «Sin tramos» en gris | «5 · 10 · 13 · 16» |

- **Un clic en la fila abre la ventana «Competición»**, con su nombre debajo del título:
  - **Nombre**: «División» y «Grupo», para escribir; ninguno puede quedar vacío.
  - **Tramos de sanción**: un campo, «Amarillas que llevan a un partido de sanción, de menor a mayor», con los
    umbrales separados por comas. Debajo, al momento, «De 0 a 5 · de 6 a 10 · de 11 a 13 · de 14 a 16», o, vacío,
    «Sin sanción por acumulación de amarillas». Lo que no son números enteros mayores que 0 de menor a mayor se avisa
    bajo el campo y no deja guardar.
  - Una frase fija, en ámbar: «Cuenta todas las amarillas de la temporada, también las de antes del cambio».
  - «Cancelar» y «Guardar». **Guardar manda solo lo que cambió**: el nombre por `updateCompetition`, los tramos por
    `replaceSanctionBrackets`. Al terminar, la ventana se cierra y la fila se pinta con lo nuevo.
- **Sin competiciones en la temporada**: un texto que lo dice, como la portada sin equipos.

---

## 4. Decisiones antes de construir

*Se revisan una a una con el desarrollador (`R9.1`), cada una con lo que haga falta para verla.* Lo que ya está
decidido en el LLD del backend y se da por bueno salvo que una decisión lo cambie: los rótulos se corrigen siempre,
y los códigos de la federación y el género, solo antes de la primera sincronización (§3.7, `D-58`); la ingesta no
pisa la división ni el grupo corregidos (§3.7, «Política de *upsert*»); una competición solo se borra sin jornadas,
partidos ni clasificación (§5.1); los tramos se escriben enteros, como umbrales, y el servidor deriva cada tramo
(`D-50`, `D-51`); una competición sin tramos no sanciona por acumulación (`D-10`); y cambiar los tramos vale hacia
atrás, para toda la temporada (`D-51`).

### Decisión 1 · Las competiciones de una temporada, con el selector de la portada (`DW-38`)

**Qué hay que decidir.** La pantalla Competiciones es una lista. En la base de trabajo hay 7 competiciones, 5 de la
2026/27 y 2 de la 2025/26, todas sincronizadas y con un equipo del club en cada una.

| Opción | Veredicto |
|---|---|
| **(a) Las de una temporada, con el mismo selector que la portada** (`/competiciones?temporada=2026-27`) | **Elegida** (el desarrollador) |
| (b) Todas, agrupadas por temporada | Descartada: la lista crece cada año, y las temporadas pasadas se archivan (R11), así que casi siempre sobrarían |

**Decisión: (a).** Una competición solo existe dentro de su temporada, y sus tramos valen para esa temporada.
**Las columnas**: la competición (su nombre, `displayName`), la modalidad, el equipo del club que juega en ella y sus
tramos de sanción (cómo se pintan, decisiones 4 y 6). Un clic en la fila lleva a corregirla (decisión 2). Vista sobre
una maqueta en HTML (fuera del repositorio) con las competiciones de la base de trabajo.

### Decisión 2 · Solo se corrige el nombre: la división y el grupo (`D-151`, enmienda a `D-58`)

**Qué hay que decidir.** El catálogo deja corregir siempre la categoría, la división y el grupo, y, antes de la
primera sincronización, también el género y los dos códigos de la federación. Lo que se nota de cada uno:

| Campo | Dónde se nota | Para el club |
|---|---|---|
| División y grupo | Solo en el nombre que se lee: portada, ficha del equipo, Jornada y clasificación, y acta (`competitionLabel`) | Arreglar cómo se lee |
| Códigos de la federación | Solo en la ingesta: son la dirección del calendario | Nada, una vez sincronizada. Antes, solo si el enganche se hizo con un código mal puesto |
| Categoría y género | Se copian a cada rival que crea la ingesta, y forman parte de su identidad (§3.5); la categoría decide además la duración del partido (`D-145`) | Nada, una vez sincronizada: cambiarlos rompe |

**El hueco encontrado: la categoría no es un rótulo.** El catálogo la trataba como la división y el grupo, pero
`CalendarPass` se la pone a cada rival y la duración del partido sale de ella. Cambiarla tras sincronizar dejaría la
competición diciendo una cosa y sus rivales otra, y el acta contaría los minutos con otra duración: el mismo motivo
por el que `D-58` bloquea el género.

**Decisión** (el desarrollador, 2026-12-01: «apenas aporta nada»):

1. **El formulario de corregir solo tiene la división y el grupo.** La categoría, el género y los códigos no se
   enseñan: en el club todo está sincronizado, y no hay que explicar por qué algo está bloqueado si no se ve.
2. **La categoría, bloqueada en el servidor tras sincronizar, como el género** (`D-151`, enmienda a `D-58`): 409
   `NOT_EDITABLE_AFTER_SYNC`, también para quien llame a la API sin la web.
3. **Corregir los códigos de una competición cuya primera pasada falló** se va a la R13, junto a «dejar de
   sincronizar».

El formulario sale en una ventana encima de la lista, al hacer clic en la fila: `/temporadas/:t/competiciones/:id`
ya es Jornada y clasificación.

### Decisión 3 · Borrar, a la R13

Una competición solo se borra sin jornadas, partidos ni clasificación (§5.1), y todas las sincronizadas los tienen
(las 7 de la base de trabajo). La única que se podría borrar es la que se dio de alta y nunca llegó a sincronizar,
que es el mismo caso de los códigos mal puestos. **Decisión: `deleteCompetition` pasa a la R13**, con él.

### Decisiones 4 a 7 · Los tramos, en la misma ventana que el nombre (`DW-38`)

Propuestas juntas, para ir rápido, y aceptadas las cuatro (el desarrollador, 2026-12-01), sobre una maqueta en HTML
de la ventana con tramos y sin ellos.

| # | Qué | Decisión |
|---|---|---|
| 4 | **Cómo se escriben los tramos** | Un campo con los umbrales separados por comas («5, 10, 13, 16»), que es lo que recibe el servidor (`D-51`), y debajo, al momento, cómo quedan («De 0 a 5 · de 6 a 10…»). En la misma ventana que el nombre, con un solo «Guardar». En la lista, «5 · 10 · 13 · 16». Lo que no va de menor a mayor se avisa bajo el campo y no se guarda |
| 5 | **El aviso de que vale hacia atrás** | Una frase fija bajo el campo: «Cuenta todas las amarillas de la temporada, también las de antes del cambio». Sin paso de confirmación |
| 6 | **La competición sin tramos** | El campo vacío y «Sin sanción por acumulación de amarillas»; en la lista, «Sin tramos» en gris. Vaciarlo borra los tramos |
| 7 | **Quién puede cambiarlo** | Se aplaza, como en las otras rebanadas: aún no hay usuarios ni roles |

---

## 5. Lo que le falta al servidor

**Hoy no hay ninguna de las cuatro operaciones**: están en el catálogo, pero no pasan aún por el generador de código.
**Tampoco la tabla de los tramos** (`competition_sanction_brackets`): el LLD la describe (§3.2, §3.5), pero ninguna
migración la crea. La competición sí tiene ya en el dominio su corrección con la guarda de `D-22` y `D-58`
(`Competition.applying`). Con las cuatro, el servidor serviría **53 de las 89**.

**La lista pide los tramos competición a competición** (`getSanctionBrackets`, una vez por fila): son cinco o seis por
temporada, y así el catálogo no cambia. Si algún día son muchas, se meterían en `listCompetitions`.

| Qué | Operaciones | Paso |
|---|---|---|
| **El catálogo al día**: la categoría, bloqueada tras sincronizar (`D-151`), y los códigos de error de cada operación | — | `R9.4` |
| **Las reglas**: la categoría en la guarda, y los tramos que salen de los umbrales (`D-51`) | — | `R9.5` |
| **La competición**: leerla y corregirla | `getCompetition`, `updateCompetition` | `R9.6` |
| **Los tramos**: su tabla (migración nueva), leerlos y sustituirlos | `getSanctionBrackets`, `replaceSanctionBrackets` | `R9.7` |

---

## 6. Los escenarios

*(Escritos en `R9.3`, con la* skill *de escenarios, sobre la lista de casos que aprobó el desarrollador. Sus pasos
se definen con la web y se ponen en verde en la fase D.)*

| Fichero | Escenarios | Qué cubre |
|---|---|---|
| `competiciones.feature` (nuevo) | 17 (23 con los ejemplos) | La entrada del menú; la lista de la temporada en curso, sus columnas, el selector y la temporada vacía; la columna de los tramos, con y sin; corregir la división y el grupo (en la fila y en la portada), que se mantiene tras pasar la ingesta, los campos vacíos y «Cancelar»; los tramos que salen al escribir, el aviso de que valen hacia atrás, guardarlos, vaciarlos y los umbrales que no van de menor a mayor |

**Lo que no tiene escenario:** lo que la ventana no enseña, que se manda solo lo que cambió y los umbrales mal
escritos en todas sus combinaciones (pruebas de piezas); la categoría que el servidor rechaza tras sincronizar
(pruebas del servidor); quién puede cambiarlo (aplazado). **Supuesto, por fijar al construir:** el aviso de lo que no
se puede guardar sale bajo su campo al pulsar «Guardar», y la ventana sigue abierta.

---

## 7. Los pasos

### A · Las decisiones y los escenarios

| Paso | Qué |
|---|---|
| `R9.1` | La revisión de las decisiones con el desarrollador, una a una |
| `R9.2` | Los documentos de lo decidido: la bitácora del backend (`D-nn`), el LLD-B y su anexo si hace falta (`DW-nn`), y esta ficha al día |
| `R9.3` | Los escenarios |

### B · El servidor

*(Apuntados el 2026-12-01, al cerrar `R9.3`. En `feature/r9-competiciones-backend-1`. Cada operación, a la tabla del
README del backend en su paso.)*

| Paso | Qué |
|---|---|
| `R9.4` | **El catálogo**, solo documentos: en `openapi.yaml`, la categoría junto al género en `updateCompetition` y `UpdateCompetitionRequest` (`D-151`); y en cada una de las cuatro operaciones, sus códigos: `COMPETITION_NOT_FOUND` (404), `NOT_EDITABLE_AFTER_SYNC` (409) e `INVALID_VALUE` con su campo (400). Las operaciones entran en el filtro del generador en su paso. El servidor compila y el censo sigue igual. El linter del catálogo lo pasa el desarrollador |
| `R9.5` | **Las reglas en el dominio**, en ciclos TDD: la categoría en la guarda de `Competition.applying` (`D-151`); y los tramos que salen de los umbrales: `seq` y `yellowFrom` derivados, de menor a mayor y mayores que 0 (`D-51`) |
| `R9.6` | **Leer y corregir la competición**, en ciclos TDD con pruebas de la API: `getCompetition` y `updateCompetition`; los rótulos siempre, la categoría, el género y los códigos solo sin sincronizar (409), el mismo valor no es un cambio |
| `R9.7` | **Los tramos**, en ciclos TDD: la migración de la tabla `competition_sanction_brackets` (única por competición y `seq`, §3.5), probada contra Postgres; `getSanctionBrackets` (en orden, lista vacía sin tramos, 404 del ámbito) y `replaceSanctionBrackets` (sustituye el conjunto, `[]` los borra, idempotente) |
| `R9.8` | **El cierre de la fase B**: tests, mutación (su catálogo en `Tools/Mutate/Catalogs/R9-8.json`), censo en verde. El servidor sirve **53 de las 89** |

### C · La web (`feature/r9-competiciones-backoffice-1`)

*(Apuntados el 2026-12-02, al abrir la fase C.)* Dos pasos, para ir rápido. Cada uno se ve en el navegador antes del
siguiente; sus escenarios siguen sin definir hasta la fase D.

| Paso | Qué |
|---|---|
| `R9.9` | **La pantalla, de solo lectura**: los tipos de datos sacados otra vez del catálogo (cambió en `R9.4`); «Competiciones» en el menú, debajo de «Equipos»; la ruta `/competiciones?temporada=`, con el selector de la portada; la tabla de §3 con sus cuatro columnas («Tramos de sanción», los umbrales separados por « · » o «Sin tramos» en gris), y la frase de la temporada sin competiciones |
| `R9.10` | **La ventana «Competición»**: «División» y «Grupo», que no quedan vacíos; el campo de los umbrales, leído por una pieza aparte con sus pruebas (enteros mayores que 0, de menor a mayor), con los tramos que salen debajo al momento o «Sin sanción por acumulación de amarillas»; la frase fija en ámbar; «Guardar» manda solo lo que cambió (`updateCompetition`, `replaceSanctionBrackets`), cierra y repinta la fila; los avisos bajo su campo, con la ventana abierta; «Cancelar» no guarda nada |

### D · Los escenarios en verde y el cierre (`feature/r9-competiciones-tests-1`)

*(Apuntados el 2026-12-02, al cerrar la fase C, que se fusionó en el PR #64.)*

| Paso | Qué |
|---|---|
| `R9.11` | **`competiciones.feature` en verde** (23 con los ejemplos), con axe en los dos modos. Los tramos de antes de cada escenario y el nombre ya corregido, por la API (`replaceSanctionBrackets`, `updateCompetition`). Un desajuste entre los escenarios y la web que salga al definir los pasos, se plantea aquí |
| `R9.12` | **El cierre**: la pasada entera, en segundo plano; el mapa de pantallas de 🚧 R9 a ✅ R9; la fila de la R9 en el plan del backoffice; `AGENTS.md` y su enlace en «Documentación clave»; el estado de este plan; y la descripción del PR |

---

## 8. Estado

| Paso | Hecho | Lo que se comprobó |
|---|---|---|
| **R9.1** | ✅ 2026-12-01 | Las siete decisiones: la 1 y la 2 una a una, sobre maquetas en HTML (fuera del repositorio) con las competiciones de la base de trabajo; la 4 a la 7, juntas, para ir rápido. Al ver la 2, el desarrollador recolocó la rebanada («apenas aporta nada»): solo el nombre y los tramos; borrar y los códigos, a la R13. Encontrado al prepararla: la categoría no es un rótulo (la copia la ingesta a los rivales y decide la duración del partido), y de ahí `D-151` |
| **R9.2** | ✅ 2026-12-01 | En la bitácora del backend, `D-151` (enmienda a `D-58`), y en el LLD del backend §5.1, la categoría junto al género. En el anexo de la web, `DW-38`. Esta ficha (§3). En el plan del backoffice, el mapa en ámbar con 🚧 R9, la fila de la R9 recortada y la de la R13 con la competición que nunca llegó a sincronizar |
| **R9.3** | ✅ 2026-12-01 | La lista de casos, aprobada (15 casos). `competiciones.feature`: 17 escenarios, 23 con los ejemplos; dos más que la lista, al escribirla: el aviso de que los tramos valen hacia atrás, aparte de lo que sale al escribir, y «Sin sanción por acumulación de amarillas» con el campo vacío. Con `--dry-run`, **551 escenarios** (528 + 23 sin definir) |
| **R9.4** | ✅ 2026-12-01 | **El catálogo**, con una decisión revisada con el desarrollador: unos umbrales que no son enteros mayores que 0 de menor a mayor dan **422 `INVALID_VALUE`** con `thresholds: …`, no 400 como decía el catálogo (enmienda a `D-51`, como `R8.4`, decisión 1). En `openapi.yaml`: la categoría junto al género en `updateCompetition` y `UpdateCompetitionRequest` (`D-151`); y los códigos de las cuatro operaciones: `COMPETITION_NOT_FOUND` (404), `EMPTY_PATCH` y `BAD_REQUEST`/`INVALID_UUID` (400), `INVALID_VALUE` (422) y `NOT_EDITABLE_AFTER_SYNC` (409). En el LLD del backend, §5.1. Encontrado: la tabla de los tramos no la crea ninguna migración (a `R9.7`). El servidor compila, **1382 tests** (1379 + 3 omitidos) y el censo, en verde y sin cambios. El linter del catálogo, por pasar por el desarrollador |
| **R9.5** | ✅ 2026-12-01 | **Las reglas en el dominio**, en ciclos TDD, cada uno visto fallar antes. La categoría entra en la guarda de `Competition.applying` (`D-151`): sincronizada, 409 `NOT_EDITABLE_AFTER_SYNC` con `ageCategory`, y el mismo valor no es un cambio; el test de los rótulos ya no la incluye. `SanctionBracket.derive(thresholds:)` (`SanctionBracket.swift`, 5 tests, uno con 6 casos): `seq` y `yellowFrom` derivados, sin umbrales ningún tramo, y lo que no es mayor que 0 de menor a mayor, `INVALID_VALUE` en `thresholds`. **1388 tests** (1385 + 3 omitidos). A mitad, el desarrollador preguntó por la sanción automática a partir de las tarjetas: no estaba en ninguna rebanada y se fue a la R10, en su commit (`c9076f7`) |
| **R9.6** | ✅ 2026-12-01 | **Leer y corregir una competición**, servidas (**51 de las 89**): `getCompetition` y `updateCompetition`, con 11 pruebas de la API primero (`CompetitionDetailEndpointTests`, contra Postgres, sobre el club sembrado de la lista), vistas fallar todas antes. La respuesta es la de la lista, con el estado de la ingesta (`ListCompetitions.listings(of:)`, sacado de `execute`). Sincronizada: la división y el grupo se guardan; la categoría (`D-151`) y un código, 409 `NOT_EDITABLE_AFTER_SYNC` con su campo; reenviar lo que ya tiene, 200. Sin sincronizar, todo. `{}`, 400 `EMPTY_PATCH`; un rótulo en blanco, 422 `INVALID_VALUE`; la que no existe, 404 `COMPETITION_NOT_FOUND`. En el catálogo, el 400 de `INVALID_UUID` en las dos (`getCompetition` no lo declaraba). El censo: `NOT_EDITABLE_AFTER_SYNC` deja de ser hueco sabido (por fin tiene llamante por HTTP). **1399 tests** (1396 + 3 omitidos). En el README del backend, la fila y el §4.4 |
| **R9.7** | ✅ 2026-12-01 | **Los tramos**, servidos (**53 de las 89**, las cuatro de la R9). **La migración 29ª** (`CreateSanctionBrackets`): la tabla `competition_sanction_brackets`, que el LLD describía desde F1 sin que ninguna migración la creara; única por competición y `seq`, `CHECK` de la posición desde 1 y de `yellow_from` entre 0 y `yellow_to`, y se va con su competición; 5 pruebas contra Postgres (`SanctionBracketSchemaTests`), vistas fallar antes; las anclas de las migraciones (29) y de los `CHECK` (53), al día. El repositorio lee por `seq` y sustituye el conjunto (borrar y escribir, en la transacción del club). `getSanctionBrackets` y `replaceSanctionBrackets`, con 8 pruebas de la API primero (`SanctionBracketEndpointTests`): sin tramos, lista vacía; los derivados en orden y solo de su competición; sustituir cambia el conjunto entero, `[]` lo borra, repetirlo deja lo mismo; `[5,3]`, `[5,5]` y `[0]`, 422 `INVALID_VALUE` en `thresholds`, sin tocar lo guardado; 404 y los dos 400. En el catálogo, el 400 de las dos, como respuesta común con su descripción. **Arreglado de paso**: las tres baterías de competiciones compartían club de pruebas y, al correr a la vez, se pisaban; cada una tiene ya el suyo. **1412 tests** (1409 + 3 omitidos), censo en verde. En el README del backend, la fila y el §4.4 |
| **R9.8** | ✅ 2026-12-02 | **El cierre de la fase B.** Mutación **27/27** (`Tools/Mutate/Catalogs/R9-8.json`): la categoría bloqueada tras sincronizar y el campo que nombra el 409; los tramos que salen de los umbrales (el 0, el repetido, dónde empieza cada tramo, la posición); guardar y devolver la corrección; el `PATCH {}` y el que solo trae la categoría; los dos 404; el orden, el ámbito de la lista y la sustitución entera; la única por posición, los dos `CHECK` y el borrado en cascada; y la respuesta. **Una sobrevivió en la primera pasada**: sustituir los tramos de una competición borrando también los de las demás; ninguna prueba ponía tramos en dos a la vez. Una prueba más de la API (`replacingLeavesTheOtherCompetitionsAlone`), y cazada. **1413 tests** (1410 más 3 omitidos) y el censo en verde; el servidor sirve **53 de las 89** |
| **R9.9** | ✅ 2026-12-02 | **La pantalla, de solo lectura.** «Competiciones» en el menú, debajo de «Equipos»; `/competiciones?temporada=`, con el selector y la temporada que elige la portada (la misma pieza, `chooseSeason`). Pide los equipos y las competiciones de la temporada a la vez, y después los tramos de cada competición, también a la vez; si falla uno, la pantalla da el error, para no decir «Sin tramos» de una que sí los tiene. Las filas, en una pieza aparte con sus pruebas (`competitions/rows.ts`): el nombre que da el servidor, la modalidad, el equipo del club (vacío si no hay, los dos con coma si hay dos) y los umbrales, el final de cada tramo, con « · ». Vista en el navegador con la base de trabajo: la temporada en curso, la pasada, una que no existe, y una competición con tramos puestos por la API. **865 pruebas de piezas** (4 nuevas, y la del menú con su segunda entrada) |
| **R9.10** | ✅ 2026-12-02 | **La ventana «Competición».** Se abre con un clic en la fila, o con el nombre, que es un botón, con el teclado; al cerrarla, el foco vuelve a la fila. «División» y «Grupo», que no quedan vacíos; el campo de los umbrales, y debajo, al momento, los tramos que salen o «Sin sanción por acumulación de amarillas»; la frase fija en ámbar. La regla de los umbrales, la misma que la del servidor, en una pieza aparte con sus pruebas (`competitions/competitionForm.ts`, 22): solo cifras, mayores que 0 y cada una mayor que la anterior; una coma de más se salta; vacío borra los tramos. «Guardar» manda solo lo que cambió (el nombre sin los espacios de los lados) y pinta en la fila cada parte que se guarda; lo que no se puede guardar se avisa bajo su campo, con el foco en él y la ventana abierta. **Visto en el navegador** con la base de trabajo: corregir el grupo y poner umbrales a la vez (un `PATCH` y un `PUT`), el aviso de `5, 3`, el grupo vacío, «Cancelar», y vaciar los umbrales; lo cambiado para probar, devuelto a como estaba. **887 pruebas de piezas** |
| **R9.11** | ✅ 2026-12-02 | **`competiciones.feature` en verde**: los 23 con los ejemplos, con axe en los dos modos, con dos semillas (11 y 222). Los pasos, en `competiciones.steps.ts`, sobre los de la portada (dar de alta equipos que juegan, elegir temporada); los tramos de antes y el nombre ya corregido, por la API. **Cambiado en los escenarios**, dos textos que ya existían: «Then estoy en Competiciones» pasa a **«Then se abre Competiciones»**, porque el mismo texto es el Given que abre la pantalla y Cucumber no distingue Given de Then (como en la R3); y «When pasa la ingesta» a **«pasa la ingesta de la competición»**, porque aquel es el de las actas y necesita un partido. **Rojo visto**: con los umbrales de la columna separados por comas, caen los dos escenarios que la miran, diciendo lo que leyeron. **Y de paso, la pasada entera** (lanzada sin querer, 22 min): 551 escenarios, todos en verde salvo los 37 que chocaban por esos dos textos |
| **R9.12** | ✅ 2026-12-03 | **El cierre.** La pasada entera, en segundo plano: **551 escenarios y 5170 pasos, en verde**, en 20 min 43 s (semilla 195074). **887 pruebas de piezas** en la web y **1413 tests** en el backend. En el mapa de pantallas del plan del backoffice, el menú «Competiciones» y `/competiciones`, de 🚧 R9 a ✅ R9, en verde; su fila en la tabla de estado. `AGENTS.md`: la rebanada 9 cerrada y su plan en «Documentación clave». **Lo aprendido**: recortar la rebanada al ver la decisión 2, en vez de seguir con lo planeado, la dejó en tres días; y al planear los tramos salió que su tabla no existía (`R9.7`) y que la sanción automática no estaba en ninguna rebanada (va a la R10) |

---

## 9. Lo aprendido

*Al cerrar la rebanada.*
