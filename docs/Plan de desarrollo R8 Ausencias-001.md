# Plan de desarrollo R8 · Ausencias

> Rebanada 8 del [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md) (§4). Como las
> rebanadas [1](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md) a
> [7](./Plan%20de%20desarrollo%20R7%20Acta%20del%20partido-001.md), toca la web y el servidor, y lo que se haga en el
> servidor se apunta **solo aquí**.
>
> Parte de: el [LLD del backoffice](./Backoffice%20LLD-001.md) y su
> [anexo de decisiones](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md); el
> [LLD del backend](./API_y_BBDD%20LLD-001.md) (§3.2 y §5.1: `Absence`) y su
> [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) (`D-10`, `D-38` a `D-41`, `D-65`);
> el boceto 5 (`docs/design-assets/mobile/5-Team-Roster.png`); y la rebanada 7, cerrada el 2026-11-27: **1295
> tests** en el backend y, en la web, **730 pruebas de piezas y 449 escenarios**.
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: rebanada cerrada el 2026-11-29** (`R8.1` a `R8.19`): las decisiones y los escenarios, el
> servidor (`feature/r8-ausencias-backend-1`, PR #59), la web (`feature/r8-ausencias-backoffice-1`, PR #60) y los
> escenarios en verde con el cierre (`feature/r8-ausencias-tests`).

---

## 1. Objetivo

**El club apunta cuándo un jugador no puede jugar y por qué**: una lesión, una enfermedad, una sanción u otro
motivo, con el día en que empieza, el día en que se espera que vuelva y el día en que vuelve de verdad. Con eso,
la plantilla dice de un vistazo quién está **disponible** y quién no.

**Por qué ahora**: la convocatoria del acta (R7) ya apunta «Baja médica» y «Sancionado» partido a partido; la
ausencia es el periodo que lo explica. Las cifras de cada jugador (R10) y los tramos de sanción (R9) vienen
después.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| **En la ficha del jugador, sus ausencias**: la lista, y apuntar, corregir, dar de alta y borrar | §3 · decisiones 1, 2 y 4 |
| **En la Plantilla, «No disponible»** en quien no lo está, con sus fechas | §3 · decisión 5 |
| **En la convocatoria del acta, el aviso de la ausencia** y «Apuntar como» ya elegido | §3 · decisión 3 |
| En el servidor, **las cinco operaciones de las ausencias** y su tabla | §5 |

**Lo que no trae** (llega después): las cifras de cada jugador (jugados, baja médica, sanción: R10) y los tramos de
sanción por amarillas (R9).

---

## 3. La ficha de las pantallas

*(Escrita en `R8.2`, con las decisiones de §4. Las palabras de la pantalla, entre comillas, son las de las maquetas:
se fijan al construir.)*

**Dos reglas de fechas para las tres pantallas.** Las fechas de una ausencia son días sin hora, y «hoy» es el día de
Madrid, comparado como texto (LLD-B §9.7):

- **Una ausencia está en curso** si su inicio ya llegó y no tiene vuelta real, o la tiene y aún no ha llegado
  (`D-38` con su enmienda, `D-142`); **aún no ha empezado** si su inicio es posterior a hoy; **está cerrada** si su
  vuelta real es hoy o antes. **Abiertas** son las en curso y las que aún no han empezado.
- **Una ausencia cubre el día de un partido** si empieza ese día o antes, y su vuelta real, si la tiene, es
  posterior a ese día. La vuelta prevista no cuenta: es una previsión, y quien vuelve antes se da de alta.

### Las ausencias, en la ficha del jugador (`/temporadas/:temporada/jugadores/:id`, `DW-30`)

- **La sección «Ausencias»**, debajo de los datos y la foto: en su título, «NO DISPONIBLE» (rojo) si tiene alguna en
  curso, o «DISPONIBLE»; y «+ Apuntar ausencia» donde se puede escribir.
- **La tabla**: Motivo, **Estado** («EN CURSO» en rojo, «EMPIEZA EL 13 DIC» en ámbar o «Cerrada» en gris; columna
  añadida antes de `R8.13`, a petición del desarrollador), Desde, Vuelta prevista y Vuelta (la fecha, o una raya) y
  el comentario cortado, entero al pasar el ratón (`D-141`). **Primero las abiertas** (las
  en curso y las que aún no han empezado), después las cerradas; dentro de cada grupo, de la más reciente a la más
  antigua por su inicio. En el móvil, cada ausencia es una ficha.
- **En cada fila**: «Dar de alta» (solo las abiertas), «Corregir» y «Borrar».
- **El formulario de apuntar y corregir**: arriba, **«Baja | Sanción»**; con «Baja», «Motivo» (Lesión, Enfermedad,
  Otro motivo); con «Sanción», **«Partidos de sanción»**. Después «Desde» (obligatoria), «Vuelta prevista», «Vuelta»
  y «Comentario». «Desde» solo deja fechas de la temporada de la ficha (`D-140`, punto 4). Corregir abre el mismo formulario con lo que tiene, y en una sanción, «Partidos de sanción»
  vacío (no se guarda, `DW-28`). Se guarda la ausencia entera (`D-139`).
- **«Partidos de sanción» rellena la vuelta prevista** (`DW-28`): cuenta los partidos del equipo del jugador en esa
  temporada, de todas sus competiciones, desde el día de inicio (incluido), por fecha; los descansos no son partido,
  y los que no tienen fecha no cuentan. La vuelta prevista es **el día siguiente al último partido de la sanción**.
  Debajo del campo, cuáles ha contado («13 dic (J14) y 20 dic (J15)»). Si el calendario no tiene tantos partidos, la
  vuelta prevista se queda vacía y lo dice. Cambiar el número, el inicio o pasar a «Baja» la vuelve a calcular o la
  deja como esté; escribirla a mano manda sobre el cálculo.
- **«Dar de alta»**: un diálogo con «Vuelve el», hoy si no se cambia; puede ser un día posterior a hoy (`D-142`), y
  hasta ese día sigue en curso.
- **«Borrar»**: pide confirmación y explica que es para lo apuntado por error; lo que ocurrió, se da de alta
  (`D-40`).
- **Sin ausencias**: «DISPONIBLE» y «No tiene ausencias apuntadas en esta temporada».

### La disponibilidad, en la Plantilla (`/temporadas/:temporada/equipos/:id/plantilla`, `DW-31`, `DW-32`)

- **La columna «Disponibilidad»**, después de la demarcación. Disponible y sin nada por venir, vacía.
- **Con una en curso**: «NO DISPONIBLE» en rojo y, debajo, una línea por cada una: «Lesión · desde 5 dic · vuelve 6
  ene» o «· sin fecha de vuelta». La fecha es la vuelta real si está apuntada (`D-142`), y si no, la prevista.
- **Con una que aún no ha empezado**: «A PARTIR DEL 13 DIC» en ámbar y su línea, sin «NO DISPONIBLE». Con las dos,
  primero la de rojo.
- **Una sola petición** por plantilla: las ausencias del equipo y la temporada, sin el filtro `active` (`D-38`). Si
  falla, la tabla se ve igual y la columna dice que no se han podido pedir.
- **Los refuerzos** (R7) no llevan disponibilidad: son de otro equipo, y su ausencia está en su ficha.

### El aviso, en la convocatoria del acta (`/temporadas/:temporada/partidos/:id`, `DW-29`)

- **Un jugador sin apuntar con una ausencia que cubre el día del partido** lleva junto al nombre su aviso («Lesión
  desde 5 dic»), **la casilla marcada y «Apuntar como» elegido**: lesión o enfermedad, «Baja médica»; sanción,
  «Sancionado». Con dos a la vez, gana la sanción. **«Otro motivo», solo el aviso.**
- Nada se apunta hasta «Apuntar (n)». Desmarcar o cambiar «Apuntar como» se respeta mientras no se recargue.
- **Ya apuntado** (también por el acta de la Federación), solo el aviso: lo apuntado manda.
- **Una petición más** al abrir el acta: las ausencias de la plantilla del equipo. Si falla, el acta se ve sin
  avisos. Los refuerzos, sin aviso.

### Los casos que el boceto no enseña

- **La temporada archivada**: la sección y la columna se ven, sin botones (`D-140`; la web aún no abre las
  archivadas, R11).
- **La temporada pasada sin archivar**: la ficha deja apuntar, corregir, dar de alta y borrar (`D-140`), aunque los
  datos del jugador ya no se cambien (R6).
- **La segunda abierta del mismo tipo** (`D-39`): el servidor la rechaza, y el formulario lo dice arriba con su
  mensaje («Ya tiene una lesión abierta: dale de alta antes»).
- **Fechas incoherentes** (la vuelta antes del inicio): el formulario lo dice junto al campo, antes de enviar.
- **Un jugador dado de baja de la plantilla**: su ficha no se abre (R6), así que **al darle de baja se le da de alta de sus ausencias abiertas** con fecha de hoy (la que aún no ha empezado, con su inicio), y la confirmación lo dice (`DW-33`, decidido en `R8.13`).
- **La ausencia abierta al cambiar de fila** (`D-140`): sin aviso; el club la da de alta y apunta la nueva.

---

## 4. Decisiones antes de construir

*Se revisan una a una con el desarrollador (`R8.1`), cada una con lo que haga falta para verla.* Lo que ya está
decidido en el LLD del backend y se da por bueno salvo que una decisión lo cambie: «en curso» no se guarda, se
calcula con las fechas (`D-38`); dos ausencias abiertas a la vez sí, pero no dos del mismo tipo (`D-39`); dar de
alta es poner la fecha de vuelta, y una ausencia apuntada por error se borra, no se cierra (`D-40`); la ausencia
no crea convocatorias ni la convocatoria crea ausencias (`D-41`); la sanción no se apunta sola con las tarjetas
(`D-10`); y la ausencia es de la fila de la temporada del jugador, sin equipo ni temporada propios (`D-28`).

### Decisión 1 · Corregir una ausencia manda la ausencia entera (`D-139`, enmienda a `D-40`)

**La pregunta.** El contrato corrige la ausencia con un `PATCH` en el que una fecha mandada vacía la borra: así se
reabre una baja cerrada por error y se quita el alta estimada. Pero el código generado no distingue una fecha
mandada vacía de una que no llega (nota de `D-65`): ninguno de los dos casos funcionaría. Ya pasó con el jugador
(R6.6) y con el gol y la tarjeta (R7.17a), y el LLD del backend lo avisaba para esta rebanada.

| Opción | Qué supone |
|---|---|
| **(a) Corregir mandando la ausencia entera** (`PUT`): lo que llega vacío queda vacío | Como el jugador, el gol y la tarjeta |
| (b) Un «Reabrir» con su propia dirección | Contra `D-40`, y no arregla vaciar el alta estimada |
| (c) Mantener el `PATCH` y leer el cuerpo a mano | La única operación fuera del generador |

**Decisión** (el desarrollador, 2026-11-28): **(a)**. `updateAbsence` pasa a ser `PUT /absences/{id}` con el tipo,
el inicio, el alta estimada y el alta real; el tipo y el inicio, obligatorios. Reabrir es mandarla con el alta real
vacía. Lo demás de `D-40` sigue: dar de alta es escribir una fecha, y lo apuntado por error se borra.

### Decisión 2 · La sanción se apunta en partidos, y la web saca la fecha de vuelta del calendario (`DW-28`)

**La pregunta.** La ausencia guarda fechas, pero una sanción se impone en partidos; cuándo vuelve el jugador depende
del calendario del equipo (los descansos no cuentan, un aplazado lo cambia). El calendario ya está en el servidor.

| Opción | Qué supone |
|---|---|
| (a) Solo fechas | El club hace la cuenta a mano |
| **(b) Fechas, con una ayuda en la web** | Con «Sanción», el formulario pide «Partidos» y rellena la vuelta prevista; se guarda la fecha |
| (c) Guardar el número de partidos | El servidor recalcula la vuelta siempre; campo y reglas nuevas |

**Decisión** (el desarrollador, 2026-11-28): **(b)**. El número de partidos no se guarda y el servidor no cambia; la
fecha rellenada se puede corregir. Si se aplaza un partido después, se corrige a mano. Qué partidos cuentan y qué
día se pone, en la ficha de la pantalla (§3).

### Decisión 3 · La convocatoria avisa de las ausencias y deja elegido lo que toca, sin apuntarlo (`DW-29`)

**La pregunta.** Ninguna sale de la otra en el servidor (`D-41`). ¿Ayuda la web a apuntar en la convocatoria del acta
a quien tiene una ausencia ese día?

| Opción | Qué ve el club |
|---|---|
| (a) Nada | Como hoy |
| (b) Un aviso en la fila | «Lesión desde 5/12», y apunta como hoy |
| **(c) El aviso, y ya elegido lo que toca** | La casilla marcada y «Apuntar como» elegido; basta pulsar «Apuntar (n)» |

**Decisión** (el desarrollador, 2026-11-28): **(c)**. Lesión o enfermedad, «Baja médica»; sanción, «Sancionado»;
«Otro motivo», solo el aviso. Nada se apunta sin que el club pulse. Qué día cuenta, en la ficha de la pantalla
(§3). La convocatoria pide las ausencias de la plantilla: la pantalla del acta entra en esta rebanada.

### Decisión 4 · Las ausencias en la ficha del jugador (`DW-30`)

**La pregunta.** Dónde y cómo se ven las ausencias de un jugador, y cómo se apuntan, se corrigen, se dan de alta y
se borran. Vista sobre una maqueta en HTML (fuera del repositorio) con seis situaciones: la ficha, apuntar una baja,
apuntar una sanción, dar de alta, borrar y sin ausencias.

**Decisión** (el desarrollador, 2026-11-28):

- **4a** · Una sección «Ausencias» debajo de los datos, con «DISPONIBLE» o «NO DISPONIBLE» y «+ Apuntar ausencia».
- **4b** · Una tabla (Motivo, Desde, Vuelta prevista, Vuelta), las abiertas arriba con «EN CURSO» o «EMPIEZA EL
  …», y el historial debajo; en el móvil, fichas. *(Enmienda del 2026-11-29, al construir: el estado va en su
  columna, «Estado», detrás del motivo, con «Cerrada» en las cerradas; «Vuelta» solo lleva la fecha. Ver `DW-30`.)*
- **4c** · En cada fila, «Dar de alta» (solo abiertas), «Corregir» y «Borrar».
- **4d** · «Dar de alta», con una fecha, hoy si no se cambia.
- **4e** · «Borrar» pide confirmación y dice que es para lo apuntado por error (`D-40`).
- **4f** · **El formulario empieza por «Baja | Sanción»** (propuesta del desarrollador, frente a un «Motivo» con
  los cuatro tipos o a dos botones): con «Baja», el motivo (Lesión, Enfermedad, Otro motivo); con «Sanción», los
  partidos (`DW-28`).
- **4g** · Sin ausencias, «DISPONIBLE» y una frase.

### Decisión 5 · En la Plantilla, una columna «Disponibilidad» solo con «No disponible» (`DW-31`)

**La pregunta.** Cómo se ve la disponibilidad en la tabla de la Plantilla. Vista sobre una maqueta con tres formas:

| Opción | Cómo se ve |
|---|---|
| **(a) Una columna, solo para quien no está disponible** | Celda vacía si está disponible; si no, «NO DISPONIBLE» y una línea por ausencia en curso |
| (b) Una columna con las dos palabras, como el boceto | Todos con su recuadro verde o rojo |
| (c) Junto al nombre | Una etiqueta al lado del nombre y las ausencias debajo |

**Decisión** (el desarrollador, 2026-11-28): **(a)**, que sigue la regla de rotular la excepción (`DW-25`). Con dos
ausencias en curso, dos líneas.

### Decisión 6 · La ausencia que aún no ha empezado se avisa en la Plantilla, en ámbar (`DW-32`)

**La pregunta.** Una ausencia apuntada por adelantado no está en curso hasta su día de inicio (`D-38`). ¿La enseña
la Plantilla antes? Vista sobre la misma maqueta: hoy martes, una sanción desde el sábado.

| Opción | Qué se ve el martes |
|---|---|
| (a) No se ve hasta que empieza | Celda vacía; solo la ficha dice «EMPIEZA EL 13 DIC» |
| **(b) Se avisa antes, en ámbar** | «A PARTIR DEL 13 DIC» y la línea de la ausencia, sin «NO DISPONIBLE» |

**Decisión** (el desarrollador, 2026-11-28): **(b)**, para preparar el partido del fin de semana. El servidor no
cambia: la web pide las ausencias sin el filtro `active`.

### Decisión 7 · Qué se puede apuntar en cada temporada (`D-140`)

**La pregunta.** En la plantilla, la pasada solo se ve (R6); en el acta, se completa (R7); el contrato de las
ausencias solo cierra la archivada. Y la ausencia es de la fila, que cambia con la temporada o el equipo (`D-121`).

- **7a** · La archivada, nada; la en curso y la futura, todo.
- **7b** · La pasada sin archivar: (i) solo se ve, como la plantilla; **(ii) se completa, como el acta**.
- **7c** · La ausencia abierta al cambiar de fila: **(i) a mano**; (ii) la web avisa y la traslada.

**Decisión** (el desarrollador, 2026-11-28): **7a; 7b (ii); 7c (i)**. Una lesión abierta en mayo tiene que poder
darse de alta; trasladarla, para un caso raro, se puede hacer después.

### Decisión 8 · La ausencia lleva un comentario; los cuatro tipos se quedan (`D-141`)

**La pregunta.** ¿Bastan los cuatro tipos (Lesión, Enfermedad, Sanción, Otro motivo)? ¿Lleva la ausencia un
comentario, como el gol y la tarjeta (`D-135`, `D-136`)?

| Opción | Qué supone |
|---|---|
| (a) Sin comentario | Como el contrato |
| **(b) Un comentario opcional, hasta 500 letras** | En el formulario, en la ficha (cortado, entero al pasar el ratón) y en la línea de la Plantilla; una columna en el servidor |

**Decisión** (el desarrollador, 2026-11-28): **los cuatro tipos, y (b)**. El comentario no se cuenta ni se filtra.

---

## 5. Lo que le falta al servidor

**Hoy no hay nada de las ausencias**: ni la tabla ni el código, y las operaciones ni siquiera pasan aún por el
generador de código (`openapi-generator-config.yaml` solo deja pasar el tipo `AbsenceType`). Las cinco operaciones
están en el catálogo desde F1. Con ellas, el servidor serviría **49 de las 89**.

| Qué | Operaciones | Paso |
|---|---|---|
| **El catálogo al día**: `updateAbsence` pasa a `PUT` con la ausencia entera (`D-139`), el comentario en las tres formas (`D-141`) y lo que se escribe en una temporada pasada (`D-140`) | — | *por apuntar* |
| **La tabla** `absences`, con la unicidad de `D-39` y el comentario (migración 28.ª) | — | *por apuntar* |
| **Las ausencias**: en curso por el día de hoy (`D-38`), una abierta de cada tipo (`D-39`), la archivada cerrada y la pasada abierta (`D-140`) | `listAbsences`, `getAbsence`, `createAbsence`, `updateAbsence`, `deleteAbsence` | *por apuntar* |

**Lo que no cambia en el servidor**, aunque lo pida la web: los partidos de la sanción (`DW-28`), el aviso en la
convocatoria (`DW-29`) y la ausencia por adelantado en la Plantilla (`DW-32`) los resuelve la web con lo que ya
sirve.

**Los códigos de error nuevos**: *por apuntar* al escribir el catálogo (como mínimo, el de la ausencia que no existe
y el de la segunda abierta del mismo tipo).

---

## 6. Los escenarios

*(Escritos en `R8.3`, con la* skill *de escenarios, sobre la lista de casos que aprobó el desarrollador. Sus pasos
se definen con la web y se ponen en verde en la fase D.)*

| Fichero | Escenarios | Qué cubre |
|---|---|---|
| `ausencias.feature` (nuevo) | 32 (41 con los ejemplos) | La sección de la ficha del jugador: el distintivo, la tabla y su orden; apuntar una baja o una sanción, con los partidos de sanción; lo que no se guarda; corregir, vaciar y reabrir; dar de alta, también con una vuelta futura (`D-142`); borrar; la temporada pasada |
| Añadidos a `plantilla.feature` | 6 (8) | La columna «Disponibilidad»: en curso, por empezar, vacía, sin fecha de vuelta, la vuelta futura, las dos a la vez; y los refuerzos, sin ella |
| Añadidos a `acta-convocatoria.feature` | 6 (9) | El aviso de la ausencia y «Apuntar como» elegido; «Otro motivo»; la que no cubre el día; lesión y sanción; ya apuntado; los refuerzos |

**Lo que no tiene escenario:** las reglas de fechas una a una, todas las combinaciones de los partidos de sanción, el
comentario cortado y las peticiones de ausencias que fallan (pruebas de piezas); lo que el servidor rechaza y la web
no deja mandar (pruebas del servidor); la temporada archivada (la web no la abre, R11).

---

## 7. Los pasos

### A · Las decisiones y los escenarios

| Paso | Qué |
|---|---|
| `R8.1` | La revisión de las decisiones con el desarrollador, una a una |
| `R8.2` | Los documentos de lo decidido: la bitácora del backend (`D-nn`), el LLD-B y su anexo si hace falta (`DW-nn`), y esta ficha al día |
| `R8.3` | Los escenarios escritos y revisados, sin definir |

### B · El servidor

*(Apuntados el 2026-11-28, al cerrar `R8.3`. En `feature/r8-ausencias-backend-1`. Cada operación, a la tabla del
README del backend en su paso.)*

| Paso | Qué |
|---|---|
| `R8.4` | **La mini-fase del catálogo**, solo documentos: en `openapi.yaml`, `updateAbsence` pasa a `PUT` con la ausencia entera (`D-139`); `comment` en el alta, la corrección y la respuesta (`D-141`); `isActive` con la vuelta futura (`D-142`); en la temporada pasada se escribe y en la archivada no (`D-140`); los códigos de error nuevos (al menos la ausencia que no existe, 404, y la segunda sin vuelta del mismo tipo, 409), descritos en las operaciones y añadidos a la lista de códigos cuando el servidor los emita. Las operaciones entran en el filtro del generador (`openapi-generator-config.yaml`) en su paso, `R8.6` a `R8.8`: así el servidor compila en cada uno. El servidor compila y el censo apunta los huecos hasta su paso. El linter del catálogo lo pasa el desarrollador |
| `R8.5` | **La tabla y sus reglas**, en ciclos TDD: en el dominio, las fechas (la vuelta prevista y la real, no antes del inicio), en curso, por empezar y cerrada con el reloj inyectado (`D-38`, `D-142`), y el comentario (recortado, hasta 500); **la migración 28.ª**: la tabla `absences` con sus `CHECK`, el índice único parcial de las que no tienen vuelta real, **sin las borradas** (`D-39`, precisado en `R8.2`), y el índice por jugador; probada contra Postgres |
| `R8.6` | **Apuntar y leer una**, en ciclos TDD: `createAbsence` y `getAbsence`; el jugador del club y no borrado, la temporada archivada no, la pasada sí (`D-140`), y el 409 de la segunda sin vuelta |
| `R8.7` | **La lista**, en ciclos TDD: `listAbsences` con sus dos ámbitos (el jugador, o el equipo y la temporada; a medias, 400), los filtros `active` y `type`, y el orden por inicio |
| `R8.8` | **Corregir y borrar**, en ciclos TDD: `updateAbsence` con la ausencia entera (lo que no llega queda vacío, reabrir con el 409 si ya hay otra) y `deleteAbsence` (borrado lógico, y la borrada no cuenta para el 409) |
| `R8.9` | **El cierre de la fase B**: tests, mutación (su catálogo en `Tools/Mutate/Catalogs/R8-9.json`), censo en verde. El servidor sirve **49 de las 89** |

**Decisiones de `R8.4`** (2026-11-28), una a una con el desarrollador:

| Qué | Opciones | Elegida |
|---|---|---|
| **1 · Qué código da una fecha incoherente** (una vuelta prevista o real anterior al inicio) | `INVALID_VALUE` con el campo, como las demás reglas de un valor (los minutos, el penalti fuera del área); o uno propio | **`INVALID_VALUE`**, con `expectedReturnDate: …` o `actualReturnDate: …` en el `detail`: la web ya lo pinta junto a su campo (`errors.ts`), y los códigos propios quedan para estados y choques con otra fila |
| **2 · Si las fechas tienen que caer en la temporada de la fila** (del 1 de julio al 30 de junio) | Sin regla; el inicio dentro y las vueltas libres; las tres dentro | **El inicio dentro, las vueltas libres** (punto 4 de `D-140`): un inicio fuera es `INVALID_VALUE` con `startDate`; la vuelta de una lesión larga puede caer en la temporada siguiente. La web limita «Desde» a las fechas de la temporada de la ficha |



### C · La web (`feature/r8-ausencias-backoffice-1`)

*(Apuntados el 2026-11-29, al abrir la fase C.)* Cada paso se ve en el navegador antes del siguiente; sus escenarios
siguen sin definir hasta la fase D.

| Paso | Qué |
|---|---|
| `R8.10` | **El arranque y la sección de la ficha, de solo lectura**: los tipos de datos sacados otra vez del catálogo (cambió en `R8.4`: `PUT` y el comentario); los mensajes de `ABSENCE_ALREADY_OPEN` y `ABSENCE_NOT_FOUND`, en su commit aparte. **Las dos reglas de fechas** de §3 (en curso, por empezar o cerrada; cubre el día de un partido) en una pieza aparte con sus pruebas, para las tres pantallas. **La sección «Ausencias»** sin botones: «DISPONIBLE» o «NO DISPONIBLE», la tabla con las abiertas arriba, «EN CURSO» o «EMPIEZA EL …», el comentario cortado, las fichas en el móvil y la frase sin ausencias |
| `R8.11` | **Apuntar y corregir**: «+ Apuntar ausencia» y «Corregir» abren el mismo formulario, con «Baja \| Sanción», el motivo, «Desde» (solo fechas de la temporada de la ficha), «Vuelta prevista», «Vuelta» y «Comentario»; se guarda la ausencia entera (`D-139`). La fecha incoherente, junto a su campo antes de enviar; la segunda abierta del mismo tipo, arriba con su mensaje (`D-39`) |
| `R8.12` | **Los partidos de sanción** (`DW-28`): la cuenta de los partidos del equipo desde el inicio, sin descansos ni partidos sin fecha; la vuelta prevista, el día siguiente al último; debajo, cuáles ha contado, o que el calendario no tiene tantos; recalculada al cambiar el número, el inicio o el tipo, y la escrita a mano manda |
| `R8.13` | **Dar de alta y borrar**: «Vuelve el», hoy si no se cambia y también un día futuro (`D-142`); «Borrar», con confirmación y la explicación de que es para lo apuntado por error (`D-40`). **Se decide aquí**, con la web más hecha, cómo se cierra la ausencia abierta de un jugador dado de baja de la plantilla, cuya ficha no se abre (R6; el servidor ya lo deja, `D-140`, punto 3) |
| `R8.14` | **La columna «Disponibilidad» de la Plantilla** (`DW-31`, `DW-32`): vacía, «NO DISPONIBLE» en rojo con una línea por ausencia en curso, o «A PARTIR DEL …» en ámbar; una sola petición por plantilla, y si falla, la columna lo dice; los refuerzos, sin ella |
| `R8.15` | **El aviso en la convocatoria del acta** (`DW-29`): junto al nombre, la ausencia que cubre el día del partido, con la casilla marcada y «Apuntar como» elegido; «Otro motivo» y lo ya apuntado, solo el aviso; nada se apunta hasta «Apuntar (n)»; si la petición falla, el acta sin avisos |

**Decisiones de `R8.13`** (2026-11-29, con el desarrollador):

| Qué | Opciones | Elegida |
|---|---|---|
| **1 · La ausencia abierta de un jugador dado de baja**, que sin ficha no tiene por dónde cerrarse | Que la baja le dé de alta con hoy y lo diga; lo mismo con una casilla; o dejarlas abiertas | **Que la baja le dé de alta con hoy** ([`DW-33`](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md)): la confirmación dice cuáles, y al confirmar se dan de alta antes de la baja. La que aún no ha empezado, con su día de inicio; la que ya tiene vuelta futura, con la suya. Sin tocar el servidor |

### D · Los escenarios en verde y el cierre (`feature/r8-ausencias-tests`)

*(Apuntados el 2026-11-29, al cerrar la fase C, que se fusionó en el PR #60.)*

| Paso | Qué |
|---|---|
| `R8.16` | **Los escenarios y la web, al día entre sí.** El formulario de la ausencia empieza en «Baja», con «Motivo» a la vista, como dicen el escenario y la maqueta (se construyó sin nada elegido); en la web y en sus pruebas de piezas. Los escenarios que leían el estado en «Vuelta» pasan a «Estado» (`R8.12b`, enmienda a `DW-30`), enseñados antes de grabar. Otro desajuste que salga al definir los pasos, se plantea aquí |
| `R8.17` | **`ausencias.feature` en verde** (41 con los ejemplos), con axe en los dos modos. Antes, el apoyo de los escenarios: apuntar ausencias por la API (`createAbsence`) con las fechas contadas desde hoy en Madrid, y un calendario con un descanso para los partidos de sanción, con la federación falsa |
| `R8.18` | **Lo añadido a `plantilla.feature` (8) y a `acta-convocatoria.feature` (9) en verde**, un commit por fichero |
| `R8.19` | **El cierre**: la pasada entera (507), en segundo plano; el mapa de pantallas, la Plantilla, la ficha y el acta de 🚧 R8 a ✅ R8; `AGENTS.md`; el estado de este plan y lo aprendido; y la descripción del PR. Después, la mini-fase de antes de la R9 |

---

## 8. Estado

| Paso | Hecho | Lo que se comprobó |
|---|---|---|
| **R8.1** | ✅ 2026-11-28 | Las ocho decisiones, una a una: la 4, la 5 y la 6 sobre dos maquetas en HTML (fuera del repositorio), con datos inventados; el selector «Baja \| Sanción» lo propuso el desarrollador. En la bitácora del backend, `D-139` a `D-141` y la nota de enmienda en `D-40`; en el anexo de la web, `DW-28` a `DW-32` |
| **R8.2** | ✅ 2026-11-28 | En el LLD del backend: el comentario en el modelo (§3.2), la unicidad de las abiertas sin las borradas (§3.5, precisado aquí) y `Absence` en §5.1 (`PUT`, la temporada pasada, el cambio de fila); fuera el «Ojo para la R8». En el LLD de la web: la ficha del jugador con sus ausencias (§6.1) y «hoy», un día de Madrid en texto (§9.7). En este plan, la ficha de las pantallas (§3), con dos reglas de fechas y lo que las decisiones 2 y 3 dejaban abierto |
| **R8.3** | ✅ 2026-11-28 | La lista de casos, aprobada, con una pregunta resuelta que dio `D-142` (la vuelta real puede ser futura y la ausencia sigue en curso hasta ese día, enmienda a `D-38`; en el LLD del backend §5.1 y en §3 de este plan). **44 escenarios nuevos** (58 con los ejemplos, §6). La pasada en seco de Cucumber lee **507**: los 449 de antes, intactos, y 58 sin definir |
| **R8.4** | ✅ 2026-11-28 | **El catálogo**, con dos decisiones revisadas una a una (una fecha incoherente, `INVALID_VALUE` con su campo; el inicio dentro de la temporada de la fila y las vueltas libres, punto 4 de `D-140`). En `openapi.yaml`: `updateAbsence` pasa a `PUT` con la ausencia entera (`D-139`); `AbsenceComment` en el alta, la corrección y la respuesta (`D-141`); `isActive` y el filtro `active` con la vuelta futura (`D-142`); la temporada pasada se escribe y la archivada no, también al borrar (`D-140`); y en cada operación sus códigos: `ABSENCE_NOT_FOUND` (404) y `ABSENCE_ALREADY_OPEN` (409), que entran en la lista de códigos cuando el servidor los emita. En el LLD del backend, §5.1. El servidor compila, **1295 tests** (1292 + 3 omitidos) y el censo, en verde y sin cambios: las operaciones entran en el filtro del generador en su paso. El linter del catálogo (Redocly 1), válido, pasado por el desarrollador |
| **R8.5** | ✅ 2026-11-29 | **Las reglas de la ausencia en el dominio** (`Absence.swift`, 9 tests): el tipo, las dos vueltas no antes del inicio (`INVALID_VALUE` con su campo), en curso / por empezar / cerrada según el día de Madrid, con la vuelta real que puede ser futura y la prevista que no cuenta (`D-38`, `D-142`), y el inicio dentro de la temporada (`D-140`, punto 4); el comentario, el de los goles y las tarjetas (`EntryComment`). **La migración 28ª**, `CreateAbsences`: la tabla, `CASCADE` desde el jugador, 4 `CHECK` (51 en total) y `uq_absences_open` sin las borradas, probada contra Postgres (9 tests: una sin vuelta de cada tipo, de tipos distintos sí, la vuelta apuntada y la borrada no cuentan, los `CHECK`). LLD del backend §4.6. **1312 tests** (1309 + 3 omitidos) y el censo, en verde. **Hay que pasar migrate-tenants** para tener la tabla en la base de trabajo |
| **R8.6** | ✅ 2026-11-29 | **Apuntar y leer una ausencia**, servidas (**46 de las 89**): `createAbsence` y `getAbsence`, con pruebas de la API primero (10, contra Postgres). El jugador del cuerpo que no existe, 422 `REFERENCE_NOT_FOUND` con `playerId`, como en la convocatoria y la tarjeta (**salió al construir**: el catálogo decía `PLAYER_NOT_FOUND`, corregido en él y en el LLD); la temporada archivada, 422 `SEASON_ARCHIVED`, y la pasada, sí (`D-140`); una fecha que no es `AAAA-MM-DD`, 422 `INVALID_VALUE` con su campo (el generador no mira el formato, `D-65`); la segunda sin vuelta del mismo tipo, 409 `ABSENCE_ALREADY_OPEN`, mirada antes de escribir, y la que tiene la vuelta apuntada no cuenta (`D-142`); `isActive` con el día de hoy. Dos códigos nuevos en la lista: `ABSENCE_ALREADY_OPEN` y `ABSENCE_NOT_FOUND`. `createdAt` y `updatedAt` de la respuesta, al censo como en las tarjetas. README del backend §0. **1322 tests** (1319 + 3 omitidos) y el censo, en verde. **Hay que relanzar el servidor** |
| **R8.7** | ✅ 2026-11-29 | **La lista**, servida (**47 de las 89**): `listAbsences`, con 8 pruebas de la API más (18 en total). Las de un jugador, o las de una plantilla (el equipo y la temporada) en una sola consulta; a medias o sin ámbito, 400 `MISSING_SCOPE`; un id que no es UUID, 400 `INVALID_UUID`; el jugador, el equipo o la temporada que no existen, 404 con su código, y uno sin ausencias, lista vacía. Por inicio, de la más reciente a la más antigua; `active=true`, las en curso, y `false`, las cerradas y las que aún no han empezado (`D-38`, `D-142`); `type`. Rotas a propósito tres reglas (el orden, el filtro `active` y la plantilla), las pruebas avisan de las tres. README del backend §0. **1330 tests** (1327 + 3 omitidos) y el censo, en verde. **Hay que relanzar el servidor** |
| **R8.8** | ✅ 2026-11-29 | **Corregir y borrar**, servidas (**49 de las 89**: las cinco de las ausencias), con 13 pruebas de la API más (31 en total), vistas fallar antes. `updateAbsence` con la ausencia entera (`D-139`): cambia cada campo, lo que no llega queda vacío (la vuelta prevista y el comentario), dar de alta con hoy la cierra y con un día futuro la deja en curso (`D-142`), reabrir con la vuelta vacía, y 409 `ABSENCE_ALREADY_OPEN` si al reabrir ya hay otra (`D-39`); sin chocar consigo misma; los 422 de las fechas y de la temporada archivada; 404 la que no existe. `deleteAbsence`: borrado lógico, ya no se lee ni se lista, y no cuenta para el 409; la ya borrada, 404; en la archivada, 422 `SEASON_ARCHIVED` (`D-140`). **Salió al construir**: la ausencia de un jugador dado de baja tiene que poder cerrarse (`D-140`, punto 3), así que su temporada se busca también entre las filas dadas de baja; con su prueba. Rotas a propósito dos reglas (las filas dadas de baja y que una ausencia no choque consigo misma), las pruebas avisan. README del backend §0. **1343 tests** (1340 + 3 omitidos) y el censo, en verde. **Hay que relanzar el servidor** |
| **R8.9** | ✅ 2026-11-29 | **El cierre de la fase B.** Mutación **27/27** (`Tools/Mutate/Catalogs/R8-9.json`): las dos vueltas no antes del inicio, el día de la vuelta y el del inicio (`D-142`), el 1 de julio y el 30 de junio de la temporada (`D-140`, punto 4), «abierta» con la vuelta apuntada, una sin vuelta de cada tipo (otro tipo, ella misma, las otras), la temporada archivada al apuntar, corregir y borrar, el inicio dentro de la temporada al apuntar y al corregir, el orden, los filtros `active` y `type`, la plantilla, el 404 del ámbito, el comentario, el jugador dado de baja, el índice sin las borradas, dos `CHECK` de la base, `isActive` y la vuelta real de la respuesta. **1343 tests** (1340 + 3 omitidos) y el censo, en verde. El servidor sirve **49 de las 89**. `AGENTS.md` al día. **Fase B cerrada**; lo siguiente, la fase C (la web), con sus pasos por apuntar |
| **R8.10** | ✅ 2026-11-29 | **El arranque y la sección de la ficha, de solo lectura.** Los tipos de datos, sacados otra vez del catálogo, y los mensajes de `ABSENCE_NOT_FOUND` y `ABSENCE_ALREADY_OPEN`, en su commit (el del tipo, «Ya tiene una lesión abierta», lo pondrá el formulario en `R8.11`). **Las reglas de fechas** en `screens/player/absences.ts`, con 23 pruebas de piezas: en curso, por empezar o cerrada; cubre el día de un partido; el orden de la ficha y la columna «Vuelta». «Hoy» es el día de Madrid (`madridToday`), no el del ordenador como el `todayHere` de las temporadas (LLD-B §9.7). **La sección «Ausencias»** (`AbsencesSection.vue`) debajo de los datos y la foto: «DISPONIBLE» o «NO DISPONIBLE», la tabla con las abiertas arriba, «EN CURSO» con «vuelve el …» debajo si ya está apuntada, «EMPIEZA EL …» en ámbar, el comentario cortado con el entero al pasar el ratón, la frase sin ausencias y el aviso si la petición falla; en el móvil, fichas. 5 pruebas de la ficha más: **778 pruebas de piezas**. Vista contra el servidor de trabajo (sin ausencias) y, con la respuesta cambiada en el navegador, con cuatro, en escritorio y a 375 px sin desplazamiento lateral; también por el desarrollador |
| **R8.11** | ✅ 2026-11-29 | **Apuntar y corregir.** «+ Apuntar ausencia» junto al título de la sección y «Corregir» (el lápiz) en cada fila, en todas las temporadas menos la archivada (`D-140`). El formulario (`AbsenceDialog.vue`): «Baja \| Sanción» como un botón partido, con radios por debajo para el teclado y el lector; con «Baja», el motivo; «Desde», «Vuelta prevista» y «Vuelta» con el calendario de PrimeVue (`DatePicker`, el primero de la web: en español, desde el lunes, y se puede escribir dd/mm/aaaa), «Desde» limitado a la temporada de la ficha y las vueltas no antes de «Desde»; y «Comentario». Corregir abre con lo que tiene y manda la ausencia entera (`D-139`). Lo que falla antes de enviar, junto a su campo (`absenceForm.ts`); el `INVALID_VALUE` del servidor, junto al suyo; `ABSENCE_ALREADY_OPEN`, arriba y con su tipo («Ya tiene una lesión abierta: dale de alta antes.», `D-39`). 12 pruebas del formulario y 8 de la ficha: **798 pruebas de piezas**; rotas a propósito dos reglas (la archivada y el mensaje con su tipo), las pruebas avisan. Visto en el navegador con el guardar desviado (sin escribir en la base de trabajo): el calendario, lo que se manda y «Guardado»; a 375 px, sin desplazamiento lateral. «Partidos de sanción», en `R8.12` |
| **R8.12** | ✅ 2026-11-29 | **Los partidos de sanción** (`DW-28`). Con «Sanción», «Partidos de sanción» debajo del selector; el formulario pide el calendario del equipo en la temporada (`fetchAllMatches`) al elegirla. La cuenta, en `sanction.ts`: los partidos desde «Desde» (incluido), por fecha y hora, **sin descansos ni aplazados** (un aplazado no se juega ese día; decidido al construir, los suspendidos sí cuentan); la vuelta prevista, el día siguiente al último. Debajo, cuáles ha contado («Cuenta los partidos del 12 dic (J9) y 19 dic (J10).»), o que el calendario no tiene tantos (la vuelta, vacía) o que no se ha podido pedir. Se vuelve a calcular al cambiar el número o «Desde»; escrita a mano después, se queda; pasar a «Baja» no la toca. **Salió al construir**: el título, «Apuntar baja» o «Apuntar sanción» (y «Corregir …»), como dice `DW-30`; y el calendario de las fechas se abre con su icono y no al llegar con el tabulador, que tapaba los campos de debajo. 10 pruebas de la cuenta y 5 de la ficha: **813 pruebas de piezas**; rotas a propósito dos reglas (los aplazados y el recálculo con «Desde»), las pruebas avisan. Visto con el calendario de un equipo de la base de trabajo, con el teclado y sin guardar: se salta el descanso y cuenta las jornadas que tocan |
| **R8.12b** | ✅ 2026-11-29 | **La columna «Estado»** en la tabla de la ficha, a petición del desarrollador al ver la tabla (el estado en «Vuelta» se leía raro), elegida entre tres formas: detrás del motivo, con «EN CURSO» (rojo), «EMPIEZA EL 13 DIC» (ámbar) o «Cerrada» (gris); «Vuelta», solo la fecha real o una raya. En el móvil, el motivo y el estado arriba, las fechas previstas y la vuelta debajo. Enmienda a `DW-30` (punto 2) y a §3. Fuera `returnCell`, que ya no hace falta: **809 pruebas de piezas** |
| **R8.13** | ✅ 2026-11-29 | **Dar de alta y borrar.** En cada fila, «Dar de alta» (solo las abiertas, un botón con texto), y los iconos «Corregir» y «Borrar». «Dar de alta» (`DischargeDialog.vue`): «Vuelve el», hoy si no se cambia (o su inicio, si aún no ha empezado), no antes del inicio, y un día futuro la deja en curso (`D-142`); manda la ausencia entera con la vuelta (`D-139`); aviso «Dado de alta». «Borrar» (`DeleteAbsenceDialog.vue`): confirmación con el foco en «Cancelar», que dice que es para lo apuntado por error y que lo que ocurrió se da de alta (`D-40`); aviso «Borrada». **La decisión del jugador dado de baja** (`DW-33`): el diálogo «Dar de baja» de la plantilla y de la ficha pide sus ausencias, dice cuáles se cierran y las da de alta antes de la baja (`closingOnLeave`). **Salió al probarlo**: en el móvil, los botones de la fila se salían 20 px de la ficha; la rejilla, con `minmax(0, 1fr)`. 5 pruebas de la ficha, 1 de las reglas y 2 de la plantilla: **817 pruebas de piezas**. Visto en el navegador contra el servidor de trabajo, abriendo y cancelando los dos diálogos (sin cambiar la ausencia que hay) |
| **R8.14** | ✅ 2026-11-29 | **La columna «Disponibilidad» de la Plantilla** (`DW-31`, `DW-32`), detrás de la demarcación. Una sola petición por plantilla, `GET /absences?teamId=&seasonId=` sin `active`, a la vez que los jugadores, y otra vez tras una baja (`DW-33`). En `absences.ts`, `availabilityOf`: vacía si no hay nada; «NO DISPONIBLE» (rojo) con una línea por ausencia en curso; «A PARTIR DEL 13 DIC» (ámbar) con cada una que aún no ha empezado, después de la de rojo. La línea, «Lesión · desde 5 dic · vuelve 6 ene» (la vuelta real si está apuntada, si no la prevista) o «· sin fecha de vuelta», y el comentario detrás, cortado y entero al pasar el ratón (`D-141`). Si la petición falla, la tabla se ve igual y un aviso encima lo dice, con «Reintentar». Los refuerzos, en su tabla, sin la columna. 6 pruebas de las reglas y 4 de la Plantilla: **827 pruebas de piezas**. Visto contra el servidor de trabajo (la petición, la columna vacía) y, con la respuesta cambiada en el navegador, con cuatro ausencias en tres jugadores; a 375 px, la tabla se desplaza en su caja, como antes |
| **R8.15** | ✅ 2026-11-29 | **El aviso en la convocatoria del acta** (`DW-29`). Una petición más al abrir el acta, las ausencias de la plantilla del equipo (`GET /absences?teamId=&seasonId=`); si falla, el acta sin avisos. En `absences.ts`, `matchNotices`: las que cubren el día del partido (la vuelta prevista no cuenta), con su aviso («Lesión desde 15 nov»; con dos, las dos) y lo que se deja elegido: lesión o enfermedad, «Baja médica»; sanción, «Sancionado», que gana si hay las dos; «Otro motivo», nada. En la convocatoria, el aviso debajo del nombre, en ámbar; al que no está apuntado, la casilla marcada y «Apuntar como» elegido, **una vez por jugador y partido**: lo que el club desmarque o cambie se respeta hasta recargar, también tras guardar a otro. Ya apuntado (también por el acta), solo el aviso; los refuerzos, sin aviso. Nada se apunta hasta «Apuntar (n)». 5 pruebas de las reglas y 8 del acta: **840 pruebas de piezas**; rota a propósito la regla de «una vez» (la prueba de desmarcar avisa). Visto en un acta del 13 dic de un equipo de la base de trabajo, con la respuesta de las ausencias cambiada en el navegador y sin apuntar nada: lesión con «Baja médica», sanción con «Sancionado», «Otro motivo» sin marcar, «Apuntar (2)»; a 375 px, sin desplazamiento lateral. **Fase C cerrada**; lo siguiente, la fase D (los 58 escenarios en verde y el cierre), con sus pasos por apuntar |
| **R8.16** | ✅ 2026-11-29 | **Los escenarios y la web, al día entre sí.** Repasados los 58 escenarios contra lo construido; dos desajustes, los dos en `ausencias.feature`. **El formulario empieza en «Baja»**, con «Motivo» a la vista y el título «Apuntar baja», como decían el escenario y la maqueta (se había construido sin nada elegido); en la web (`emptyAbsenceDraft`) y en 3 pruebas de piezas: **842**. **El estado, en su columna** (`R8.12b`): el esquema «La vuelta de una ausencia … dice» pasa a «El estado … dice …, y su vuelta …» con «Cerrada» y la raya, y cinco pasos más leen el estado en «Estado»; en la cabecera, el vocabulario y los textos ya fijados. `plantilla.feature` y `acta-convocatoria.feature`, sin cambios. La pasada en seco lee **507** (449 + 58 sin definir) |
| **R8.17** | ✅ 2026-11-29 | **`ausencias.feature` en verde: 41 de 41**, con axe en los dos modos, en 1 min 33 s. El apoyo: `e2e/support/absences.ts` (apuntar ausencias por la API, `createAbsence`; hoy en Madrid y los días contados desde él; cómo escribe la web los días, «5 dic 2026», y cómo se escriben en el calendario, `05/12/2026`), `calendarWithRest` en `invented.ts` (cinco equipos y tres jornadas desde hoy: a los dos días juega el del club, a los nueve descansa, a los dieciséis juega otra vez) y `ausencias` en los datos del escenario. Los pasos, en `e2e/steps/ausencias.steps.ts`. **Para escribir una vuelta anterior a «Desde»**, que el calendario no deja elegir, el paso la pone antes que «Desde». Roto a propósito el texto «Cerrada» en la web: fallan los 2 escenarios que lo miran, y no otros |
| **R8.18** | ✅ 2026-11-29 | **Lo añadido a `plantilla.feature` y a `acta-convocatoria.feature`, en verde**, con axe en los dos modos: `plantilla.feature` **29 de 29** (los 8 de la disponibilidad) y `acta-convocatoria.feature` **55 de 55** (los 9 del aviso). Los pasos, en `e2e/steps/disponibilidad.steps.ts`, con lo de `ausencias.steps.ts` (`absenceFor`, `daysAgo`, `daysAhead`). **Salió al pasarlos**: dos escenarios de antes de la Plantilla leían el año en su columna de antes; la columna «Disponibilidad» (`R8.14`) la movió un sitio, y el mapa de columnas de `plantilla.steps.ts` no se había puesto al día (en su commit). Roto a propósito que el acta deje elegido «Apuntar como»: fallan los 4 escenarios que llegan marcados, y no otros |
| **R8.19** | ✅ 2026-11-29 | **El cierre.** La pasada entera: **507 de 507 escenarios** en 19 min 31 s, con axe en los dos modos, también los ficheros de antes que usan el mapa de columnas de la Plantilla (la ficha del jugador, el alta, la sincronización). **842 pruebas de piezas**; el backend no cambia en las fases C y D: **1343 tests**. El mapa de pantallas del plan del backoffice: el acta, `✅ R7, ✅ R8`, a verde; la Plantilla (`✅ R6, ✅ R7, ✅ R8, R10`) y la ficha del jugador (`✅ R6, ✅ R8, R10`), en ámbar hasta la R10. `AGENTS.md` al día, el estado de este documento y lo aprendido (§9). **Rebanada 8 cerrada** |

---

## 9. Lo aprendido

- **Una columna nueva en una tabla mueve las de detrás, también para los escenarios.** La «Disponibilidad» (`R8.14`)
  corrió el año un sitio, y dos escenarios antiguos de la Plantilla lo leían en la columna de antes; no se vio hasta
  pasar el fichero en `R8.18`. Como en la R7: en cada paso de la web, pasar los ficheros de escenarios de las
  pantallas que toca, no solo los nuevos.
- **Revisar los escenarios contra lo construido antes de definir sus pasos.** Dos desajustes (el formulario que debía
  empezar en «Baja» y el estado que se leía en «Vuelta») salieron en `R8.16`, en un rato, en vez de como fallos
  sueltos al pasarlos.
- **Un calendario que no deja elegir un día tampoco deja escribirlo.** El `DatePicker` de PrimeVue descarta lo escrito
  fuera de `min-date`; para probar el error de la vuelta anterior al inicio, el paso escribe la vuelta antes que
  «Desde» (`R8.17`). Y abierto al llegar con el tabulador tapaba los campos de debajo: se abre con su icono
  (`:show-on-focus="false"`, `R8.12`).
- **Lo que se deja elegido para el usuario, una sola vez.** La convocatoria marca a quien tiene una ausencia, pero si
  el club lo desmarca no se vuelve a marcar al guardar a otro (`R8.15`): lo elegido de oficio no pisa lo que ya ha
  cambiado alguien.
- **Una prueba que pasa a la primera se rompe a propósito.** En `R8.17` y `R8.18`, cambiar un texto o una regla de la
  web hizo fallar justo los escenarios que la miran, y no otros: así se sabe que miran lo que dicen.
- **Enseñar datos inventados en el navegador del desarrollador**, cambiando la respuesta de la API, vale para todas las
  fichas a la vez y se quita recargando: decirlo al darle el código (`R8.10`).

