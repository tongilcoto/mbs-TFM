# Plan de desarrollo · Acta en directo

> Fase para completar el MVP, tras la [rebanada 10](./Plan%20de%20desarrollo%20R10%20Estadisticas-001.md) del
> [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md): **apuntar el partido desde la
> banda, con el móvil**, mientras se juega. Lo que se haga en el servidor se apunta **solo aquí**.
>
> Parte de: la maqueta del desarrollador, en `spikes/maqueta-directo/` (cinco pantallas en HTML, sin servidor,
> aprobadas el 2026-12-05; en git desde el cierre de la fase); el [LLD del backend](./API_y_BBDD%20LLD-001.md) y su
> [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) (`D-133`, `D-136`, `D-147`, `D-158` a
> `D-161`); el [LLD de la web](./Backoffice%20LLD-001.md) y su
> [anexo](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md); y la mini-fase
> [«Duraciones del partido»](./Plan%20de%20desarrollo%20Duraciones%20del%20partido-001.md), que dejó la duración de
> todas las categorías para el reloj. **Su web, la que aquel plan llamaba «fase E», va aquí** (`AD.7`).
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: fase B, el servidor, cerrada el 2026-12-06** (`AD.0` a `AD.6`, en
> `feature/acta-en-directo-backend-1`, fusionada). **Fase C, la web, cerrada el 2026-12-07**
> (`AD.7` a `AD.15`, en `feature/acta-en-directo-backoffice-movil-1`). **La fase entera, cerrada**: queda fusionar.

---

## 1. Objetivo

**Que quien lleva el equipo apunte el partido desde la banda, con el móvil y una mano**: los titulares, el reloj de
las dos partes, los goles, las tarjetas y los cambios. Lo que se apunta es lo mismo que el acta de la web (rebanada
7), y la web normal lo ve al momento.

La ganancia está sobre todo en **fútbol base**: allí la Federación no apunta los cambios en el acta (`D-158`), así que
hoy los minutos de cada jugador se ponen a mano. Con el directo, salen solos.

**Fuera**:

- las tarjetas al cuerpo técnico (decisión 7);
- controlar que solo un móvil lleve el partido (decisión 8);
- corregir el reloj desde el móvil (decisión 4);
- entrar con usuario y contraseña, que sigue siendo la deuda de toda la web (F0).

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| Las cinco pantallas de la maqueta, en el móvil, contra el servidor: titulares, la principal con el reloj, gol, tarjeta y cambio | Decisiones 2, 6, 7 y 9; `DW-46`, `DW-48`, `DW-49` |
| Se puede apuntar el partido desde dos horas antes de su hora de comienzo | Decisión 1; `D-164` |
| Sin cobertura, lo apuntado se guarda en el móvil y se envía solo; un reenvío no repite nada | Decisión 3; `D-165`, `DW-47` |
| El reloj guarda la hora real de cada «Comienzo» y «Fin»: aguanta si se bloquea el móvil o se recarga la página | Decisión 4; `D-166` |
| Al cargar el acta, los goles del directo se casan con los del acta aunque el minuto no coincida | Decisión 5; `D-167` |
| Al pulsar «Fin partido», los minutos de cada jugador | Decisión 10; `D-169` |
| En la web normal, el marcador provisional con la marca «sin confirmar» hasta que llega el oficial | Decisión 11; `DW-50` |
| En el acta, el aviso de los minutos otra vez en fútbol base, con `minutesFromReport` (la web de «Duraciones del partido») | `D-160`, `DW-35` |

---

## 3. Lo que se ha medido

*(2026-12-06, al revisar la maqueta contra el código.)*

**Cuándo se puede apuntar un gol o una tarjeta.** Hoy, desde la hora de comienzo y hasta que se carga el acta de la
Federación. Lo comprueba el servidor (`MatchReportRules.requireCanAddEntry`, en
`backend/Sources/Domain/MatchReport.swift`), que responde `422 MATCH_NOT_STARTED` antes de esa hora, y la web lo
repite (`hasStarted`, en `backoffice/src/screens/match/report.ts`). **Sin hora, cuenta como que empieza a las
24:00**: en la práctica, después del partido. La convocatoria, antes de esa hora, solo admite «Convocado», sin
«Jugado» (`D-133`, punto 4).

**Un gol del club y el mismo gol del acta.** Al cargar el acta, el gol ya está si coinciden **equipo, goleador y
minuto** (`D-133`, punto 5); si no, se crea otro, y el documento lo admite: «un gol puede quedar repetido si el club y
la federación ponen minutos distintos; lo borra el club». Era raro mientras los goles se apuntaban en la oficina. Con
el directo será lo normal: el reloj del móvil y el del árbitro casi nunca dan el mismo minuto, y en los goles del
rival el directo no sabe el goleador. Las tarjetas no tienen el problema: se comparan por jugador y tipo.

**Los minutos.** En las categorías con `sí` en `duraciones-partido.txt` (juvenil y senior de la RFFM), **los minutos
del acta mandan sobre los del club** (`D-147`). En el resto, el acta no los calcula y quedan los del club.

**El marcador de la web normal.** Sale solo del resultado oficial que trae la Federación (`scoreboardOf`, en
`report.ts`): sin él, «Por jugar», aunque haya goles apuntados.

**Quién apunta.** La web no pide usuario: la autenticación es deuda de F0, y el servidor está preparado para
añadirla sin tocar cada pantalla (`ActorResolver`).

**La maqueta.** Cinco ficheros en `spikes/maqueta-directo/`, pensados para Fútbol 11 con 18 convocados (el peor
caso): `0-titulares`, `1-principal`, `2-gol`, `3-tarjeta` y `4-cambio`. Dos desajustes, que resuelven las decisiones:
el gol dice en un comentario que «Siguiente» ya graba, y el código no graba hasta «Guardar» (decisión 9); y la
tarjeta deja elegir al cuerpo técnico, que el servidor no guarda (`D-136`; decisión 7). El comentario de
`1-principal` sobre la duración de las partes ya lo resolvió la mini-fase «Duraciones del partido».

---

## 4. Decisiones antes de construir

*(Revisadas una a una con el desarrollador el 2026-12-06.)*

### Decisión 1 · Se puede apuntar desde dos horas antes de la hora de comienzo (`D-164`, enmienda a `D-133`)

**Decidido**: el partido se puede apuntar (titulares con «Jugado», goles y tarjetas) **desde dos horas antes** de su
hora de comienzo. Así el entrenador prepara los titulares desde casa o en el campo; los convocados ya estarán, o se marcan allí con la
web normal. La regla está en el servidor, así que vale también para la web normal. Lo de «con el acta de la
Federación cargada ya no se añade nada» no cambia. **El margen va fijo en el código**: casi nunca cambiará, y un fichero
para un número sería excesivo. *(Al construir `AD.1`, el desarrollador subió el margen de una hora a dos, y lo dejó
fijo en el código en vez de en la configuración.)* Descartado: que lo abra el botón «▶ Comienzo» (depende de que alguien lo pulse) o dejar la
regla de la hora exacta (el partido que empieza antes de lo apuntado rechazaría sus primeros goles).

### Decisión 2 · El partido sin hora no tiene trato especial (`D-164`, punto 3; `DW-46`)

**Decidido**: el día del partido siempre se sabe la hora. **Sin hora se queda la regla de hoy**: cuenta como que
empieza a las 24:00. Si pasa, la web del móvil solo avisa de que falta la hora y de que se pone en la web normal.
Descartados: abrir todo el día y que el «Comienzo» lo abra.

### Decisión 3 · Sin cobertura, se guarda en el móvil y se envía solo (`D-165`, `DW-47`)

**Decidido**: lo que se apunta queda guardado en el móvil al momento y se envía en cuanto hay red. En «Lo último» sale
con ⏳ hasta que llega al servidor, y **un reenvío nunca graba el mismo evento dos veces**. Con ello:

- el minuto es el del momento en que se tocó, no el de la llegada;
- lo pendiente sobrevive aunque se cierre el navegador o se bloquee el móvil;
- si el servidor lo rechaza al llegar (por ejemplo, porque entretanto se cargó el acta), se queda en «Lo último» con
  una marca de error y el motivo, sin desaparecer en silencio.

Descartado: avisar y obligar a repetirlo, porque en la banda no hay tiempo y se puede perder un gol.

### Decisión 4 · El reloj guarda la hora real; los despistes, en la oficina (`D-166`, concreta `D-161`)

**Decidido**: el reloj guarda la hora real de cada «▶ Comienzo» y «⏹ Fin», primero en el móvil y luego en el
servidor, por el camino de la decisión 3. El minuto se calcula siempre a partir de esa hora, y la duración de la parte
sale de `duraciones-partido.txt` (`D-158`): la parte es la mitad, y la 2ª sigue la cuenta (`D-161`). **No se corrige
desde el móvil**: el minuto de un evento mal apuntado se arregla después, en la oficina, con la web normal. Descartados:
ajustar el reloj («empezó hace X minutos», −1 / +1) y corregir el minuto de cada evento desde el móvil.

### Decisión 5 · Al cargar el acta, los goles se casan con un margen de minutos (`D-167`, enmienda a `D-133`)

**Decidido**: un gol del club es el mismo que uno del acta si coinciden **el equipo y el goleador, y el minuto difiere
en ±3 como mucho**. En los goles del rival no se mira el goleador. Al casarlos, el acta manda en el minuto y en el
nombre del goleador rival, y lo que el club apuntó de más (tipo de jugada, zona, asistencia…) se queda. Con ello:

- cada gol se casa con uno solo, el de minuto más cercano: dos goles del mismo jugador en el 30' y el 32' no se cruzan;
- el margen va fijo en el código, como el de la decisión 1;
- el gol en propia puerta se casa igual, por el equipo al que se le suma;
- lo que no case se queda como hoy: el gol del acta se crea y el del club se mantiene, para revisarlo en la oficina.

Descartados: casar por orden (el 1º del directo con el 1º del acta; un gol olvidado descuadra todos los de detrás) y
dejarlo como está (con el directo, el gol repetido sería lo normal).

### Decisión 6 · «Deshacer» quita solo lo último (`DW-48`)

**Decidido**: cada toque quita el evento más reciente que quede, y se puede pulsar varias veces seguidas. Un cambio de
varios jugadores se deshace de una vez; un gol corrige el marcador; lo que estaba pendiente de enviar (⏳) ya no se
envía. Como en la maqueta, un toque basta, sin confirmación, y sale «Deshecho: …». Lo de más atrás se corrige en la
oficina. Descartado: borrar cualquier evento de «Lo último», con confirmación.

### Decisión 7 · Solo tarjetas a jugadores del club (`DW-46`)

**Decidido**: el directo apunta tarjetas solo a jugadores, como la web normal (`D-136`). **Las del cuerpo técnico, para
después del MVP**: piden dar de alta al cuerpo técnico de cada equipo y ampliar las tarjetas, las sanciones y la carga
del acta, una rebanada entera.

### Decisión 8 · No se controla cuántos móviles llevan el partido (`D-168`)

**Decidido**: se da por hecho que lo lleva una persona. Solo se cuida que, si llegan dos «Comienzo» de la misma parte
(o dos «Fin»), **valga el primero**. El directo entra como la web normal: sin usuario por ahora, y con el de Supabase
cuando llegue la autenticación (F0). Descartados: que un móvil se quede el partido (hay que poder liberarlo si se queda
sin batería) y que varios apunten a la vez viendo lo de los otros.

### Decisión 9 · En el gol, «Siguiente» ya lo graba (`DW-49`)

**Decidido**: en la primera pantalla del gol, «Siguiente» graba el gol con lo que ya se sabe (equipo y goleador), y la
segunda pantalla solo lo completa. Salir con ✕ en la segunda lo deja sin detalle, no lo borra. Descartado: no grabar
hasta «Guardar», con un «Guardar» también en la primera pantalla.

### Decisión 10 · Al pulsar «Fin partido», los minutos de cada jugador (`D-169`)

**Decidido**: el directo calcula los minutos con los titulares, los cambios, las expulsiones y el reloj, y los guarda
en la convocatoria de cada jugador: el titular, desde el principio hasta que sale o hasta el final; el que entra, desde
que entra; el expulsado, hasta la roja. Sobre la duración oficial, sin descuento. Con ello:

- **en juvenil y senior mandan los del acta** cuando se carga (`D-147`), porque son los oficiales;
- en fútbol base, donde el acta no los calcula, se quedan los del directo;
- si alguno sale mal, se corrige en la oficina, como ahora.

Descartado: que el directo solo apunte los eventos y los minutos se pongan a mano.

### Decisión 11 · El resultado oficial, solo de la Federación; en la web normal, uno provisional (`DW-50`)

**Decidido**: **el servidor no toca el resultado oficial ni el estado del partido**; los sigue trayendo el calendario
de la Federación. **La web normal pinta un marcador provisional** contando los goles apuntados, con la marca «sin
confirmar», hasta que llega el oficial. Descartados: dejar «Por jugar» hasta que llegue (se pierde lo apuntado en el
directo) y que «Fin partido» escriba un resultado provisional en el partido (mezcla lo del club con lo oficial y
añade casos a la carga del calendario).

---

### Decisiones al construir

*(Tras probar el desarrollador la pantalla de titulares de `AD.8`, 2026-12-07.)*

### Decisión 12 · La convocatoria guarda si el jugador fue titular (`D-170`, `DW-56`)

**Decidido**: un campo «titular» en cada fila de la convocatoria, solo con «Jugado». Lo escriben la carga del acta (con
el `titular` que publica la Federación, que hasta ahora se perdía), los titulares del directo y la web normal (una
marca en el acta). El acta lo enseña, y los minutos del directo lo usan en vez de la regla del primer movimiento
(`D-169`). Las actas ya cargadas se quedan sin el dato (`D-148`). **Las titularidades en las estadísticas, después de
esta fase.**

### Decisión 13 · La demarcación, una columna de la convocatoria del acta (`DW-57`)

**Decidido**: una columna «Demarcación» detrás de «Jugador», con el nombre completo y una raya si no la tiene.
Descartado marcar solo a los porteros con 🧤.

## 5. Lo que le falta al servidor

| Qué | Paso |
|---|---|
| El margen de dos horas antes de la hora de comienzo, para la convocatoria con «Jugado», los goles y las tarjetas (`D-164`), fijo en el código | `AD.1` |
| El detalle del partido dice desde cuándo se apunta, `reportOpensAt` (`D-164`) | `AD.1b` |
| Guardar la hora real de cada «Comienzo» y «Fin» de las dos partes, con el primero que llega como bueno (`D-166`, `D-168`), y devolverla en el detalle del partido | `AD.2` |
| Que un reenvío no grabe dos veces el mismo gol, tarjeta, cambio o «Comienzo» (`D-165`) | `AD.3` |
| Los cambios del partido, con quién sale y quién entra (`D-169`) | `AD.4a` |
| El titular en la convocatoria, escrito por la carga del acta, el directo y la web (`D-170`) | `AD.8b` |
| Los minutos de cada jugador al pulsar «Fin partido» (`D-169`) | `AD.4b` |
| En la carga del acta, casar los goles con el margen de minutos (`D-167`), fijo en el código | `AD.5` |

**Lo que se decide al construir**, con la regla de siempre de encajar en las tablas que hay antes que crear una
nueva: dónde se guardan las horas del reloj, cómo reconoce el servidor un reenvío, y si los cambios (quién sale y
quién entra, en qué minuto) se guardan como eventos o solo como minutos de la convocatoria. Hoy la web solo guarda
los minutos de cada jugador, y para calcularlos al final y para «Deshacer» hay que saber los cambios del partido.

**Lo que no cambia**: el resultado y el estado del partido (decisión 11), las tarjetas al cuerpo técnico (decisión
7) y la autenticación.

---

## 6. La ficha de las pantallas del móvil

*(Decidida una a una con el desarrollador el 2026-12-06, tras `AD.7`.)*

1. **Dónde vive** (`DW-53`): **dentro de la misma web**, con sus propias direcciones colgadas del acta:
   `…/partidos/:id/directo` (la principal), `…/directo/titulares`, y las hojas de gol, tarjeta y cambio, para que el
   «atrás» del móvil funcione como en la maqueta. En ellas el marco no pinta ni la cabecera ni el menú lateral.
   Descartada una web aparte: habría que duplicar la llamada al servidor, los tipos, los colores, las pruebas y la
   instalación.
2. **Por dónde se entra** (`DW-54`): **un botón «▶ Directo» en el acta y otro en la portada**, junto al «Próximo» de
   cada equipo, desde que se abre el acta hasta que se carga la de la Federación, y nunca en una temporada archivada.
   Lleva a los titulares si el reloj aún no ha empezado, y a la principal si ya hay un «Comienzo».
3. **Qué pide al servidor** (`DW-55`): **las operaciones que ya hay**, sin tocar el servidor: el detalle del partido
   (equipos, apertura, reloj y duración; la parte es la mitad, `D-161`), la convocatoria, la plantilla (nombres,
   dorsales y porteros), los goles, las tarjetas y los cambios. Seis peticiones al entrar; el móvil se guarda la copia
   y trabaja con ella (`DW-47`), así que no vuelve a pedirlo todo. Descartada, de momento, una petición única para el
   móvil: se puede añadir si en el campo se nota lento, sin cambiar las pantallas.

**La fase C empieza por la web de «Duraciones del partido»** (los cuatro puntos de su §7). Desde `D-160` la duración
llega siempre, y la web, que decide el aviso de los minutos por la duración vacía, ya no lo enseña en fútbol base: hay
que leer `minutesFromReport`. Los tipos de la web sí compilan (comprobado el 2026-12-06 con `npm run typecheck`).

---

## 7. Los escenarios

*(Se escriben con la* skill *de escenarios, sobre esta lista. La lista es orientativa: se enseña antes de
escribirlos.)*

| Fichero | Qué cubre |
|---|---|
| Nuevo, el directo | Los titulares; el reloj por sus fases y el descuento; gol nuestro, del rival y en propia puerta; «Siguiente» graba; la tarjeta y la segunda amarilla; los cambios de varios a la vez; «Deshacer»; lo pendiente con ⏳ y su envío; el aviso del partido sin hora |
| Los del aviso de los minutos, ya escritos | Otra vez en verde, con `minutesFromReport` (`AD.7`) |
| Añadidos a `acta-*.feature` | Apuntar dos horas antes de la hora de comienzo, y no antes; el marcador provisional «sin confirmar» y el oficial cuando llega; los goles del directo casados con los del acta, con el minuto dentro y fuera del margen; los minutos del directo, y los del acta en juvenil y senior |

**Lo que no tiene escenario**: el cálculo de los minutos caso a caso y el casado de los goles caso a caso (pruebas del
servidor); el guardado en el móvil sin red (pruebas de piezas).

---

## 8. Los pasos

### A · Las decisiones

| Paso | Qué |
|---|---|
| `AD.0` | Las once decisiones, una a una, y este plan con las bitácoras (`D-164` a `D-169`, `DW-46` a `DW-50`) |

### B · El servidor, en `feature/acta-en-directo-backend-1`

| Paso | Qué |
|---|---|
| `AD.1` | El margen de dos horas (`D-164`): la regla en el dominio, fija en el código. Pruebas primero |
| `AD.1b` | El detalle del partido dice desde cuándo se apunta (`reportOpensAt`), para que la web no repita la regla |
| `AD.2` | El reloj (`D-166`, `D-168`): guardar y leer la hora real de cada «Comienzo» y «Fin»; catálogo, censo y README del backend. Diseño visto con el desarrollador: cuatro columnas en `matches`, `PUT …/clock/{mark}` con la hora del móvil, vale la primera |
| `AD.3` | El reenvío sin repetir (`D-165`) en goles, tarjetas, convocatoria y reloj. Diseño visto con el desarrollador: el móvil pone el id, y un reenvío devuelve el que hay |
| `AD.4a` | **Guardar los cambios** (`D-169`): la tabla `substitutions`, con quién sale y quién entra sin emparejar; apuntar, listar, corregir el minuto (desde la web normal, pedido al construir `AD.2`) y deshacer |
| `AD.4b` | Los minutos al pulsar «Fin partido» (`D-169`), sumando los tramos de cada jugador (puede volver a entrar), con `D-147` en juvenil y senior; y de nuevo al corregir el minuto de un cambio. Mutación del cálculo |
| `AD.5` | El casado de los goles en la carga del acta (`D-167`). Mutación del casado |
| `AD.6` | El cierre de la fase B: mutación, tests y censo |

### C · La web: la de «Duraciones del partido» y la del móvil

| Paso | Qué |
|---|---|
| `AD.7` | **La web de «Duraciones del partido»** (su §7): el aviso de los minutos con `minutesFromReport` (`MatchScreen.vue`, `minutesNotice`), sus pruebas de piezas, sus escenarios otra vez en verde y `DW-35` al día. Y **la web normal deja de calcular cuándo se abre el acta**: usa `reportOpensAt` (`report.ts`, `hasStarted`); y **el reloj en el acta, de solo lectura**, con la nota de que se tomó desde el móvil (`DW-51`) |
| — | La ficha de las pantallas del móvil (§6: `DW-53` a `DW-55`) |
| `AD.8` | Por dónde se entra, y los titulares: ya marcados al volver y cambiables hasta el «Comienzo» (`DW-52`) |
| `AD.8b` | **El titular en el servidor** (`D-170`): el campo en la convocatoria (migración 34ª), en el catálogo y en el alta y la corrección; la carga del acta lo escribe; los minutos del directo lo usan. Pruebas primero; mutación |
| `AD.8c` | **El titular y la demarcación en la web** (`DW-56`, `DW-57`). En el acta, la columna «Demarcación» detrás de «Jugador» (el nombre, o una raya), y en las filas con «Jugado», el botón «Titular» (marcado con ✓, y bloqueado si lo trajo el acta); sin poder cambiar el acta, solo el texto. Los titulares del directo guardan «Jugado» y titular a la vez, y salen marcados al volver solo los titulares. Pruebas de piezas: **1023** en verde; revisor sin errores; los **170** escenarios del acta en verde | — |
| `AD.9` | **La pantalla principal del directo** (maqueta 1). Arriba, el marcador (de los goles apuntados) y **el reloj**: el minuto sale de la hora real de cada «Comienzo» (`D-166`), la 2ª parte sigue la cuenta y el descuento en rojo («30+2'»), y su botón por fases; terminar una parte pide un segundo toque en 3 s; la marca se apunta con la hora del móvil y lo dice una franja arriba. En medio, «Lo último» (goles, tarjetas y cambios, del minuto más alto al más bajo) y «En el campo · En el banquillo» con los titulares (`D-170`). Abajo, los cuatro botones, que de momento dicen que la hoja llega en el siguiente paso. `clock.ts` (con `eventMinute`, el minuto que se guardará con cada evento: el descuento, el último de la parte) y `events.ts`; `fetchLive` pide también goles, tarjetas y cambios (`DW-55`). Los colores de los botones, en el tema (`--p-directo-…`). **Precisión de `DW-54`**: la principal manda a los titulares solo si no hay ningún titular marcado; si no, «Al partido» volvería a los titulares. Pruebas de piezas: el reloj (12), lo apuntado (6) y la pantalla (6): **1047** en verde; revisor sin errores | — |
| `AD.10` | **La hoja del gol** (maqueta 2; `DW-49`), en `…/directo/gol?equipo=club|rival&minuto=34`: la principal pasa el minuto del reloj al tocar (`eventMinute`, `D-169`). **1 · quién**: el equipo, «En propia puerta» y el goleador de los del campo (el banquillo, tras su tarjeta), o «Jugador rival»; **«Siguiente» graba el gol** con el id del móvil (`D-165`) y, si se vuelve atrás, lo corrige. **2 · cómo**: el tipo, la asistencia (de quién, en una capa con la misma rejilla), la zona, la parte del cuerpo, los dos lados y un comentario; «Guardar» lo completa y la principal lo dice en su franja. ✕ antes de «Siguiente», nada; después, el gol sin detalle. Las reglas son las del formulario del acta (`goals.ts`): en propia puerta se pregunta igual el tipo (`DW-41`; la maqueta lo escondía). En un gol del rival, encaja el portero que está en el campo (`D-153`). Piezas nuevas: `sheet.ts` (en el campo y en el banquillo, el portero, `newId`, la franja) y `PlayerTiles`. Pruebas de piezas: **1060** en verde; revisor sin errores | — |
| `AD.11` | **Las hojas de la tarjeta y del cambio** (maquetas 3 y 4). **Tarjeta**, en una pantalla: amarilla o roja y a quién (los del campo; el banquillo tras su tarjeta), solo jugadores del club (`DW-46`); en la esquina, la que ya lleva; el expulsado, apagado. **La segunda amarilla no se elige**: una amarilla a quien ya tiene una lo es, y como el servidor no admite una segunda amarilla con la primera suelta (`D-45`), **corrige la primera a «roja por segunda amarilla»** con el minuto de la segunda; una roja directa, aparte. **Cambio**: los que salen (del campo) y «Sustituidos por»; los que entran (del banquillo, también el que salió y vuelve), tantos como salen; un cambio sin emparejar con el id del móvil (`D-169`, `D-165`). En la rejilla, el último movimiento («salió en el 27'»). Los cuatro botones de la principal ya llevan a sus hojas, con el minuto del reloj. Pruebas de piezas: **1070** en verde; revisor sin errores; la web se construye | — |
| `AD.12` | **Sin cobertura y «Deshacer»** (`DW-47`, `DW-48`), con el diseño visto con el desarrollador. **El almacén del directo** (`store.ts`), uno por partido y compartido por la principal y las hojas: la copia del partido en el navegador (con red, del servidor; sin red, la copia), **la cola** de lo que falta por enviar (las marcas del reloj, los goles y sus correcciones, las tarjetas, los cambios y los borrados), que se envía en orden al apuntar, al volver la red, cada 15 s y al abrir la página, y **lo apuntado desde este móvil**. Lo apuntado se ve al momento en la copia (`applyOp`); las hojas ya no esperan al servidor. En «Lo último», ⏳ en lo que no ha llegado y ⚠ con su motivo en lo rechazado; arriba, «⏳ N por enviar · sin conexión». **«Deshacer»** quita lo último apuntado desde este móvil: sin enviar, de la cola; enviado, con su borrado; la segunda amarilla vuelve a amarilla con su minuto; el reloj no se deshace. La principal vuelve a pedirlo todo al entrar, y no al volver de una hoja (`DW-55`). Pruebas de piezas: el almacén (10) y la principal (⏳, ⚠, «Deshacer»): **1083** en verde; revisor sin errores; la web se construye | — |
| `AD.13` | **El marcador provisional en el acta de la web normal** (`DW-50`): sin el resultado oficial, el de los goles apuntados, con «Sin confirmar» en ámbar debajo, o «En juego · sin confirmar» mientras corre el reloj del directo (también 0 - 0 sin goles); con el oficial, el oficial. Solo en el acta, que es donde están los goles; la portada y Resultados siguen con el oficial. Pruebas de piezas: **1088** en verde; revisor sin errores; los **170** escenarios del acta en verde | — |
| `AD.14` | **Los escenarios** (§7), con la lista de 26 vista antes de escribirlos. **`directo.feature`, nuevo (20)**: entrar por «▶ Directo» desde la portada y el acta, y cuándo no sale; los titulares («Al partido» y al volver); el reloj («Comienzo», el segundo toque para terminar y los minutos de cada jugador al «Fin partido», con un cambio); el gol («Siguiente» graba, «Guardar» completa, el del rival con el portero del campo); la amarilla y la segunda amarilla; un cambio de dos por dos; sin conexión (lo que falta por enviar, y el envío al volver la red); «Deshacer» de un gol y de una segunda amarilla. **«El partido de hoy»**: la Federación falsa mueve la jornada en curso a hoy, con la hora dentro de una hora, y lo trae la ingesta. **Añadidos al acta (10)**: apuntar un gol dos horas antes (`acta`); el estado del marcador «Sin confirmar» y «En juego · sin confirmar» (`acta`); la columna «Demarcación» y el botón «Titular» (`acta-convocatoria`); la carga apunta los titulares del acta, y su «Titular» no se quita; un gol del club a tres minutos del acta y uno del rival sin goleador se casan con el del acta y toman su minuto (`acta-federacion`). Los dos títulos de «antes y después de la hora de comienzo» del acta dicen ahora «de abrirse el acta» (`D-164`). **Hallazgo, en su commit**: la web mandaba la hora del reloj con milésimas y el servidor la rechazaba (400): el reloj del directo no se guardaba; ahora va en segundos, con su prueba de piezas. Se quedan sin escenario, y lo dice la cabecera de `directo.feature`: el descuento y la 2ª parte del reloj, cada caso de las hojas, el reenvío, deshacer cambios y tarjetas nuevas, y recargar con cosas por enviar (pruebas de piezas y del servidor). Pruebas de piezas: **1089** en verde; los **200** escenarios del acta y del directo en verde, y el directo dos veces más con otras semillas. **La pasada entera: 641 de 642** (`SEMILLA=446140`); el que falla es uno de antes, el refuerzo de `acta-convocatoria` con «Álvaro García-Patiño del Río», que falla igual sin los cambios de este paso. **Arreglado en su commit**: el buscador de refuerzos partía el nombre por guiones y apóstrofos, pero lo escrito solo por espacios, y «garcía-patiño» no encontraba a nadie; ahora parte los dos igual (`lineup.ts`, `matchesSearch`), con su prueba de piezas (**1090**) | — |
| `AD.15` | **El cierre.** En el servidor (fase B y `AD.8`, `AD.8b`): **1551** tests (1548 + 3 omitidos), mutación 8/8 en `AD.8b` y 31/31 en la fase B, censo en verde, 34 migraciones. En la web: **1090** pruebas de piezas en verde, compila y se construye; el revisor, sin errores (los 3 avisos de siempre en `App.test.ts`). Escenarios: **la pasada entera, 642 de 642 en verde** (`SEMILLA=290776`; `directo.feature`, 20 nuevos; 10 nuevos en el acta). El mapa de pantallas, con el acta y el directo en verde y sus dos entradas (el acta y la portada). `AGENTS.md` al día y lo aprendido (§10). **Tras fusionar**: `swift run Run migrate-tenants` (la migración 34ª, `AD.8b`), relanzar el servidor (`swift run Run serve`) y reinstalar la ingesta (`Tools/Deploy/install.sh main`), que ya escribe el titular al cargar el acta | — |
| `AD.8c` | **El titular y la demarcación en la web** (`DW-56`, `DW-57`): en el acta, la marca de titular y la columna «Demarcación»; los titulares del directo guardan el titular |
| `AD.9` | La pantalla principal: marcador, reloj y «Lo último» |
| `AD.10` | El gol, en dos pantallas, con «Siguiente» que graba (`DW-49`) |
| `AD.11` | La tarjeta y los cambios |
| `AD.12` | Sin cobertura: lo pendiente y su envío (`DW-47`); y «Deshacer» (`DW-48`) |

### D · La web normal

| Paso | Qué |
|---|---|
| `AD.13` | El marcador provisional «sin confirmar» (`DW-50`) |

### E · Los escenarios en verde y el cierre

| Paso | Qué |
|---|---|
| `AD.14` | Los escenarios de §7, escritos y en verde, y la pasada entera |
| `AD.15` | El cierre: cifras, este plan al día, el mapa de pantallas y lo aprendido |

---

## 9. Estado

| Paso | Qué | Commit |
|------|-----|--------|
| `AD.0` | Las once decisiones, este plan y las bitácoras (`D-164` a `D-169`, `DW-46` a `DW-50`); el directo en el mapa de pantallas | `e8e1faa` |
| — | La web de «Duraciones del partido» entra en esta fase (`AD.7`), a petición del desarrollador; sus tipos ya compilan | `70b2e1a` |
| `AD.1` | **El acta se abre dos horas antes de la hora de comienzo** (`D-164`): `Kickoff.reportIsOpen`, con `reportOpensMinutesEarly = 120` fijo en el código; sin hora, sin margen. La convocatoria con «Jugado», los goles y las tarjetas la usan; la ingesta sigue preguntando por el acta con `hasStarted`. El 422 `MATCH_NOT_STARTED` dice «Aún no se puede apuntar el partido», y el catálogo, las dos horas. Pruebas: el dominio (el margen, con hora y sin ella) y los tres casos de uso dos horas antes; el «antes» de las pruebas pasa a 2 h 01 min antes. La batería entera en verde: **1480** en el XML (1477 + 3 omitidos) | — |
| `AD.1b` | **El detalle del partido dice desde cuándo se apunta**: `reportOpensAt`, obligatorio (`D-164`), con `Kickoff.reportOpensAt` (con hora, dos horas antes; sin hora, las 00:00 de Madrid del día siguiente), para que la web no repita la regla; la web lo usará en `AD.7`. Pruebas: el dominio, el caso de uso y por HTTP. La batería entera en verde: **1482** (1479 + 3 omitidos); censo en verde; la web compila y sus pruebas del acta pasan | — |
| `AD.2` | **El reloj del directo** (`D-166`, `D-168`): `MatchClock` en el dominio (cuatro marcas en orden; vale la primera); **la migración 32ª**, cuatro columnas en `matches` (`first_half_started_at`…), con un `CHECK` de orden, escritas con `COALESCE` para que no se pisen; `PUT /v1/matches/{id}/clock/{mark}` (`recordClockMark`) con la hora del móvil, y `clock` en el detalle del partido. Como un gol: partido del club, temporada sin archivar, acta abierta a esa hora y sin cargar; una marca ya apuntada responde 200 como estaba, también tras cargarse el acta. Pruebas: el dominio, el caso de uso y por HTTP (las cuatro marcas, el reenvío, fuera de orden, antes de abrirse, entre rivales); las de integridad, con 32 migraciones y 55 `CHECK`. La batería entera en verde: **1498** (1495 + 3 omitidos); censo en verde | — |
| `AD.3` | **El reenvío sin repetir** (`D-165`): **el móvil pone el id** de cada gol, tarjeta o convocatoria, en un campo `id` opcional del alta; si ya hay uno con él, también borrado, no se crea otro y se responde **200** con el que hay (201 la primera vez). `Recorded` en la aplicación y `findIncludingDeleted` en los tres repositorios. La web normal no manda `id`. Corregir (`PUT`, `PATCH`) ya deja lo mismo, un `DELETE` repetido da 404, y el reloj ya lo cumplía (`AD.2`). Pruebas: los tres casos de uso (el reenvío, y el de uno ya deshecho) y los tres por HTTP. La batería entera en verde: **1506** (1503 + 3 omitidos); censo en verde; la web compila y sus pruebas del acta pasan | — |
| `AD.4a` | **Los cambios del directo** (`D-169`): `Substitution` en el dominio (salen y entran sin emparejar, tantos como salen) y `Lineup`, quién está en el campo (titular es quien tiene «Jugado» y su primer movimiento no es una entrada; la roja saca); **la migración 33ª**, la tabla `substitutions` con dos listas `uuid[]`; `GET`, `POST`, `PUT` (el minuto) y `DELETE` de `/v1/substitutions`, con el `id` del móvil (`D-165`) y `SUBSTITUTION_NOT_FOUND`. El que entra pasa a «Jugado»; al deshacer, vuelve a «Convocado sin minutos» si no tiene otro movimiento. En la web, el mensaje del código nuevo (`errors.ts`), para que compile. Pruebas: el dominio, los casos de uso y por HTTP; integridad con 33 migraciones y 57 `CHECK`. La batería entera en verde: **1527** (1524 + 3 omitidos); censo en verde (los dos sellos de tiempo, a su lista); en la web, **984** pruebas de piezas | — |
| — | **`DW-52`**, a pregunta del desarrollador: la pantalla de titulares sale con los «Jugado» ya marcados y se cambian hasta el «Comienzo». Sin cambios en el servidor | — |
| `AD.4b` | **Los minutos al terminar** (`D-169`): `Lineup.minutesPlayed` suma los tramos de cada jugador (entra, sale, vuelve; la roja cierra; el descuento no cuenta; 0 es 1) y `LiveMinutes` los escribe en su «Jugado» al pulsar «Fin partido», y de nuevo al apuntar, corregir o deshacer un cambio con el partido terminado. Sin línea de duración, nada; con el acta cargada en una categoría con «sí», nada (`D-147`). Pruebas: el dominio (seis casos), los casos de uso y por HTTP (el recorrido entero: cambio, cuatro marcas y minutos en la convocatoria). **Mutación 13/13** (`Tools/Mutate/Catalogs/AD-4.json`). La batería entera en verde: **1538** (1535 + 3 omitidos); censo en verde; la web compila | — |
| `AD.5` | **Casar los goles del acta con margen** (`D-167`): `MatchReportRules.goalMinutesMargin` (3, fijo en el código) y `goalMinuteDistance`; la carga del acta casa cada gol con el del club del mismo equipo, el mismo goleador (sin mirarlo en un gol que suma al rival) y el minuto a ±3, **el más cercano**; manda el minuto y el goleador del acta. La prueba de «otro minuto», con 36 frente a 40. Pruebas: el dominio y cinco de la carga (dentro y fuera del margen, el más cercano, otro goleador, la propia puerta del directo como «Jugador rival»). **Mutación 7/7** (`Tools/Mutate/Catalogs/AD-5.json`). La batería entera en verde: **1544** (1541 + 3 omitidos); censo en verde. **Tras fusionar, reinstalar la ingesta** (`Tools/Deploy/install.sh main`) | — |
| — | **El empate**, a pregunta del desarrollador: a igual distancia gana el gol del club de minuto más bajo (`D-167`, punto 2). Una prueba de la carga y su mutación: **8/8** | — |
| `AD.6` | **El cierre de la fase B.** **Mutación 31/31**: `AD-1-3` (10, nuevo: el margen de dos horas, el reloj y el reenvío), `AD-4` (13) y `AD-5` (8). **1545 tests** leídos del XML (1542 + 3 omitidos), censo en `0`; en la web, compila y pasan sus **984** pruebas de piezas. Los escenarios de la web no se han pasado: van con la fase E (`AD.14`). `AGENTS.md` y este plan al día. **Tras fusionar**: `swift run Run migrate-tenants` (migraciones 32ª y 33ª) y reinstalar la ingesta (`Tools/Deploy/install.sh main`), que casa los goles con margen | — |
| `AD.7` | **La web de «Duraciones del partido», `reportOpensAt` y el reloj**, en `feature/acta-en-directo-backoffice-movil-1`. El aviso de los minutos sale con `minutesFromReport` a `false` (`DW-35` al día). **La web ya no calcula cuándo se abre el acta**: `isOpen` lee `reportOpensAt` y abre «Jugado», los goles y las tarjetas, y el aviso de antes dice cuándo se abre; «Convocado» o «Convocado sin minutos» sigue mirando la hora de comienzo (`D-134`). El mensaje de `MATCH_NOT_STARTED`, al día. **El reloj del directo**, de solo lectura y «tomado desde el móvil» (`DW-51`, `clockNotice`, `formatClockTime`). Pruebas de piezas: las reglas, la hora del reloj y la pantalla (abierta antes de la hora, el reloj con y sin marcas): **993** en verde; revisor de estilo sin errores. Escenarios: `acta.feature` (25, con los del aviso de los minutos otra vez en verde) y los cuatro `acta-*.feature` (145): **170 en verde**. En el mapa de pantallas, el acta en ámbar con 🚧 AD | — |
| — | **La ficha de las pantallas del móvil** (§6), decidida una a una: en la misma web (`DW-53`), se entra por el acta y la portada (`DW-54`), y con las operaciones que hay (`DW-55`) | — |
| — | **`reportOpensAt` en todo partido** (`MatchResponse`), no solo en el detalle: la portada lo necesita para «▶ Directo» (`DW-54`). Fuera del plan; una prueba de la lista de partidos. **1544** tests (la del caso de uso, quitada: ya no es del detalle) | `07e8edc` |
| `AD.8` | **La entrada y los titulares.** Las direcciones del directo, colgadas del acta y sin el marco (`meta.bare`, `DW-53`), y cada pantalla se descarga al abrirla. **«▶ Directo»** en el acta y junto al «Próximo» de la portada (`DW-54`), con `liveIsOpen`, **solo hasta el final del día del partido** (enmienda a `DW-54`: un escenario de la portada sacó «▶ Directo» en un partido de hace un mes sin acta). **Los titulares** (maqueta 0, `DW-52`): los convocados por dorsal, el portero 🧤, tantos como juegan en la modalidad, los «Jugado» ya marcados, el aviso sin portero, y «Al partido» guarda solo lo que cambia y lleva a la principal; con el «Comienzo» ya pulsado, a la principal; antes de abrirse el acta, cuándo se abre; pasado el día, que el directo ya no se usa. La principal, provisional hasta `AD.9`: lleva a los titulares si no ha empezado. `fetchLive` pide lo que dice `DW-55`. Pruebas de piezas: las reglas (`live.test.ts`), las direcciones, la portada, el acta y la pantalla de titulares: **1016** en verde; revisor sin errores. **La batería entera de escenarios**: 611 de 612 a la primera (semilla 713297), y el que faltaba, en verde con la enmienda | — |
| — | **Las decisiones 12 y 13**, tras probar el desarrollador los titulares: el titular, guardado en la convocatoria (`D-170`, `DW-56`), y la demarcación en el acta (`DW-57`). Dos pasos nuevos, `AD.8b` y `AD.8c` | — |
| `AD.8b` | **El titular en el servidor** (`D-170`): `isStarter` en la convocatoria y en la copia del acta (que ahora guarda el `titular` de la Federación), **la migración 34ª** (`is_starter`, con su `CHECK`: solo con «Jugado»); `starter` en el alta y la corrección, y `starter` y `reportStarter` en la respuesta; dejar «Jugado» lo quita, y el del acta no se quita (`LOCKED_BY_MATCH_REPORT`). La carga del acta lo escribe; **los minutos y quién está en el campo usan el titular marcado**, no la regla del primer movimiento (`Lineup(starters:)`). Pruebas: el dominio, los casos de uso, la carga, los cambios (el que entró no está en el campo antes de su minuto) y por HTTP; integridad con 34 migraciones y 58 `CHECK`. **Mutación 8/8** (`Tools/Mutate/Catalogs/AD-8b.json`). **1551** tests (1548 + 3 omitidos); censo en verde; la web compila y pasan sus 1016 pruebas de piezas; escenarios de la convocatoria y de la carga del acta (89) en verde | — |

---

## 10. Lo aprendido

*(2026-12-07, al cerrar.)*

- **Las pruebas de piezas no ven lo que solo exige el servidor de verdad.** La web mandaba la hora del reloj con
  milésimas, el servidor la rechazaba y en la pantalla no se notaba, porque el móvil se apunta su copia antes de
  enviar. Lo encontró el primer escenario contra el servidor de verdad, en `AD.14`. En la próxima fase, **un escenario
  por cada operación nueva que mande la web, en el mismo paso que la pantalla**, no todos al final.
- **Probar en local con los datos de verdad, pronto.** El titular y la demarcación (decisiones 12 y 13) no estaban en
  la maqueta ni en las decisiones: salieron cuando el desarrollador probó los titulares con su plantilla. Mejor ahí
  que después de cerrar.
- **«El partido de hoy» por los caminos de la aplicación.** Mover la jornada en curso a hoy en la Federación falsa y
  pasar la ingesta dio un partido de verdad para el directo, sin tocar la base de datos.
- **La pasada entera con otra semilla saca fallos viejos.** El buscador de refuerzos no encontraba los nombres con
  guion escritos enteros; salió con una semilla que dio un «García-Patiño». Fue en su propio commit.
- **Avisar de relanzar el servidor también cuando el cambio del servidor va en otro commit del mismo paso**
  (`AD.8`): el desarrollador probó con el servidor de antes y no vio «▶ Directo».
