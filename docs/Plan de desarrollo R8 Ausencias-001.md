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
> **Estado del documento: las ocho decisiones revisadas el 2026-11-28** (`R8.1`), en
> `feature/r8-ausencias-backend-1`. Lo siguiente, `R8.2`: el LLD del backend y la ficha de las pantallas (§3) al día.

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

*(Se escribe con las decisiones de §4.)*

### Las ausencias, en la ficha del jugador (`/temporadas/:temporada/jugadores/:id`)

### La disponibilidad, en la Plantilla (`/temporadas/:temporada/equipos/:id/plantilla`)

### Los casos que el boceto no enseña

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
  …», y el historial debajo; en el móvil, fichas.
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

*(Se escriben en `R8.3`, con la* skill *de escenarios, sobre la lista de casos que apruebe el desarrollador.)*

---

## 7. Los pasos

### A · Las decisiones y los escenarios

| Paso | Qué |
|---|---|
| `R8.1` | La revisión de las decisiones con el desarrollador, una a una |
| `R8.2` | Los documentos de lo decidido: la bitácora del backend (`D-nn`), el LLD-B y su anexo si hace falta (`DW-nn`), y esta ficha al día |
| `R8.3` | Los escenarios escritos y revisados, sin definir |

### B · El servidor

*(Se apuntan al cerrar `R8.3`. Cada operación, a la tabla del README del backend en su paso.)*

### C · La web

*(Se apuntan al cerrar la fase B.)*

### D · Los escenarios en verde y el cierre

*(Se apuntan al cerrar la fase C.)*

---

## 8. Estado

| Paso | Hecho | Lo que se comprobó |
|---|---|---|
| **R8.1** | ✅ 2026-11-28 | Las ocho decisiones, una a una: la 4, la 5 y la 6 sobre dos maquetas en HTML (fuera del repositorio), con datos inventados; el selector «Baja \| Sanción» lo propuso el desarrollador. En la bitácora del backend, `D-139` a `D-141` y la nota de enmienda en `D-40`; en el anexo de la web, `DW-28` a `DW-32` |

---

## 9. Lo aprendido
