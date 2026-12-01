# Plan de desarrollo · Mejora del acta

> Mini-fase entre la [rebanada 8](./Plan%20de%20desarrollo%20R8%20Ausencias-001.md) y la 9 del
> [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md). Mejora lo que dejó la
> [rebanada 7](./Plan%20de%20desarrollo%20R7%20Acta%20del%20partido-001.md): no añade pantallas. Lo que se haga en el
> servidor se apunta **solo aquí**.
>
> Parte de: el [LLD del backend](./API_y_BBDD%20LLD-001.md) (§3.7, la ingesta) y su
> [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) (`D-57`, `D-75`, `D-125`, `D-132`,
> `D-133`); y la rebanada 8, cerrada el 2026-11-29: **1343 tests** en el backend y, en la web, **842 pruebas de
> piezas y 507 escenarios**.
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: mini-fase cerrada el 2026-12-01** (`MA.0` a `MA.8`, rama `feature/mejora-acta`).

---

## 1. Objetivo

Dos mejoras del acta del partido, y una limpieza:

1. **El resultado del partido sale del acta en cuanto se carga**, sin esperar al calendario. Hoy la portada y la
   cabecera del acta enseñan el partido «sin jugarse» hasta que la RFFM actualiza su calendario (domingo por la
   noche o lunes de madrugada), aunque el acta, con sus goles, se cargó el mismo día.
2. **Los minutos jugados se calculan** en las actas que traen los cambios apuntados, con la duración del partido de
   cada competición (enmienda a `D-132`).
3. Limpieza, ya hecha: el aviso del compilador de `ListTeamReinforcements.swift` (`66be4ce`).

**Fuera**: el estado aplazado o suspendido que trae el acta (`D-57`), hasta tener un ejemplo real.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| El partido con el marcador y «Finalizado» en cuanto se carga su acta, en la portada y en la cabecera del acta | Decisión 1, `D-143` |
| En la portada, la racha hasta la última jornada con acta, y el puesto con su jornada en ámbar si va por detrás | Decisiones 2 y 3, `D-144`, `DW-34` |
| El fichero `duraciones-partido.txt`, leído en caliente, con juvenil y senior de la RFFM | Decisiones 4 y 5, `D-145`, `D-146` |
| Los minutos de cada jugador, calculados con los cambios del acta, en esas competiciones | Decisión 6, `D-147` |

---

## 3. Lo que se ha medido

**El ejemplo** (2026-11-29): `/temporadas/2026-27/partidos/1a92b33a-3757-4a7c-ad1c-fc024c9e080d`, del sábado
2026-11-28 a las 12:00. Acta cargada a las 23:52, con 7 goles; el partido, `programado` y sin marcador.

- El acta de la RFFM trae el marcador (`goles_local`, `goles_visitante`) y el lector del servidor ya lo lee
  (`FederationMatchReport.homeScore`/`awayScore`), pero la carga no lo escribe en el partido.
- El calendario escribe el marcador con la regla de lo volátil (`D-75`): lo que trae pisa lo que hay, y si no trae
  nada, lo que hay se queda. El estado sale del marcador: con él, `finalizado`; sin él, `programado`.
- En la base de trabajo, de los 37 partidos con acta: 36 con marcador del calendario, y en los 36 **los goles del
  acta coinciden con él**; 1 sin marcador, el del ejemplo.

**Los cambios del acta** (2026-11-29). Un acta con cambios, de Preferente Aficionado (`codacta` 5589127, 13-09-2026):
4 cambios por equipo, cada uno con `minuto`, `codjugador_entra`, `codjugador_sale`, `entradorsal` y `saledorsal`. El
lector del servidor hoy solo lee `codjugador_entra`. En la base de trabajo, las actas cargadas con algún cambio del
club, por competición:

| Competición | Actas | Con cambios |
|---|---|---|
| Preferente Aficionado | 11 | 11 |
| Preferente Cadete | 9 | 0 |
| Primera Cadete | 10 | 0 |
| Primera Alevín | 7 | 0 |

La federación apunta los cambios en la categoría senior, y en las de fútbol base, nunca.

---

## 4. Decisiones antes de construir

### Decisión 1 · Al cargar el acta, el partido toma su marcador; el calendario puede cambiarlo después (`D-143`)

**Decidido** (2026-11-29): al cargar el acta, el partido toma su marcador y, con él, el estado `finalizado`. El
calendario lo puede cambiar después con la regla de siempre (`D-75`): si trae un marcador, pisa el que hay; si viene
vacío, el del acta se queda. Descartado que mande el acta para siempre: una corrección de la federación no llegaría
nunca, porque el club no puede cambiar el marcador. No se sabe qué casos se dan de verdad; se elige este «por
probar».

**Lo que arregla solo**: la portada y la cabecera del acta leen el estado y el marcador del servidor, así que la web
no cambia. En la portada, el «Último» y el «Próximo» salen de los marcadores de los partidos (`TeamSummary`): con el
del acta, el partido del sábado pasa a «Último» y el «Próximo» es el de la jornada siguiente.

### Decisión 2 · La racha de la portada llega hasta el último partido con marcador (`D-144`)

**Decidido** (2026-11-29): la racha se calcula hasta la última jornada jugada, la de la última clasificación o la del
último partido con marcador, la que vaya más lejos. Es la misma frontera que ya usan el «Último» y el «Próximo». Antes
se paraba en la jornada de la última clasificación: con el partido del sábado en «Último», la racha no lo tenía.

**Lo que no se puede arreglar igual**: el puesto. Sale de la clasificación de la federación, que depende de los demás
partidos de la jornada y llega con el calendario. Mientras, va una jornada por detrás de la racha (decisión 3).

### Decisión 3 · El puesto que va por detrás de la racha lleva su jornada al lado, en ámbar (`DW-34`)

**Decidido** (2026-11-29, con maqueta de las cuatro opciones): en la portada, junto al puesto, una etiqueta ámbar con
la jornada de la clasificación («15º J9»), **solo cuando es anterior a la última jornada de la racha**. Descartados:
el puesto en gris con «de la J9» debajo, un asterisco con nota al pie, y quitar el puesto. El servidor añade al
resumen la jornada del puesto. El puesto de los rivales, sin marca.

### Decisión 4 · La duración del partido, en un fichero leído en caliente (`D-145`)

**Decidido** (2026-11-29): un fichero del servidor, `duraciones-partido.txt`, con una línea por federación, modalidad
y categoría y los minutos. Se lee en cada pasada, como el diccionario de nombres: se cambia sin relanzar. Sin línea,
los minutos de esa competición no se calculan y la carga lo apunta. Descartados: un campo editable en la web (mucho
trabajo para un dato que casi no cambia) y una tabla en el código.

### Decisión 5 · Los minutos se calculan en las categorías con línea en el fichero (`D-146`)

**Decidido** (2026-11-29): se calcula por competición, no acta por acta. Tener línea en `duraciones-partido.txt` quiere
decir que su federación apunta todos los cambios. En la RFFM, según el desarrollador, **juvenil y senior los apuntan
en todas sus divisiones**: manda la categoría, no la división. Hoy, dos líneas: RFFM, fútbol 11, juvenil y senior, de **90 minutos** (confirmado por el desarrollador). Un
acta de esas competiciones sin ningún cambio también se calcula (los titulares, el partido entero). Descartado acta
por acta («si trae algún cambio»): un partido sin cambios no se calcularía, y uno con cambios a medias saldría mal.

### Decisión 6 · Los minutos del acta, calculados con sus cambios, mandan sobre los del club (`D-147`)

**Decidido** (2026-11-29). En las competiciones con línea en el fichero, la carga calcula los minutos: el titular que
no sale, el partido entero; el que sale, hasta el minuto del cambio; el que entra, desde ese minuto hasta el final o
hasta que sale; el expulsado, hasta el minuto de la tarjeta. Si da 0, se apunta 1. El descuento no cuenta, porque el
acta no lo trae. El suplente que no entra sigue en «Convocado sin minutos». **Mandan sobre los del club**, como manda
el acta en la convocatoria (`D-133`), y el club los puede corregir después. El «Jugado» del club a quien el acta trae
como suplente sin cambio se queda, como en `R7.20`. Descartado que el acta solo rellene los vacíos: un número puesto a
ojo ganaría al oficial.

### Decisión 7 · Las actas ya cargadas no se vuelven a leer (`D-148`)

**Decidido** (2026-11-29): no se hace nada. Solo se calculan los minutos de las actas que se carguen desde entonces.
Las de la base de trabajo no valen para nada y las instalaciones de los clubes empiezan de cero. Descartados: volver a
leerlas solas, con una marca en el partido, y una orden a mano.

---

### Decisión 8 · En el acta, un aviso cuando la categoría no calcula minutos; la falta de línea no se apunta (`DW-35`, enmienda a `D-145`)

**Decidido** (2026-11-29, a propuesta del desarrollador, al construir `MA.3`). `D-145` apuntaba en el registro de la
pasada la competición sin línea en el fichero, pero con `D-146` eso es lo normal en fútbol base, y llenaría el
registro de avisos. En su lugar, **el acta lo dice**: un segundo aviso «info», bajo el de la situación, «⏱️ En esta
categoría la Federación no apunta los cambios en el acta, así que los minutos de cada jugador no se calculan: se
apuntan a mano.». Sale desde la hora de comienzo (esperando el acta o con ella cargada), solo en competiciones sin
línea, y no en una temporada archivada. El servidor da la duración en el detalle del partido,
`matchDurationMinutes` (nula sin línea). **Las líneas mal escritas del fichero**, al log del servidor, como aviso.

### Decisión 9 · En la jornada, el partido del club lleva a su acta, como en Resultados (`DW-36`)

**Decidido** (2026-11-29, a propuesta del desarrollador, al construir `MA.4`). La R7 puso el enlace al acta solo en
Resultados, en la ficha del equipo; la pantalla de la jornada y la clasificación, la que se abre desde la portada, no
lo tenía, y no estaba en ninguna rebanada. **La misma regla que en Resultados**: en los partidos del club, el marcador
lleva al acta; en los que aún no se han jugado, la hora o «por fijar». Entre dos rivales y en la jornada de descanso,
sin enlace: no tienen acta (`D-130`).

### Decisión 10 · Con el acta antes que la clasificación, los puestos de los rivales salen de la última y llevan su jornada (`D-149`, `DW-37`)

**Decidido** (2026-11-30, al pasar los escenarios de `MA.7`). El sábado por la noche, con el acta cargada y sin la
clasificación de la jornada, el «Último» de la portada salía sin el puesto con el que llegó el rival: el servidor lo
saca de la fila de la jornada del partido (`D-112`), que aún no existe. **El servidor** (`D-149`): en el resumen de la
portada, si la jornada del último partido no tiene tabla, cada lado lleva su fila de la última clasificación, la
misma de la que salen la posición y el puesto del rival del próximo; su puesto es el puesto con el que llegó el
rival. Sin campo nuevo. **La web** (`DW-37`): el puesto de los dos rivales, en «Último» y en «Próximo», lleva la
etiqueta ámbar de su jornada con la regla de `DW-34`. El ejemplo del desarrollador, el Cadete B tras ganar 2-0 en la
jornada 11: «15º J10», «Último … 14º J10 C.D. MASRIVER A» y «Próximo … 3º J10 U.D. ARROYOFRESNO A». El lunes, con la
clasificación de la jornada 11, todo vuelve a ser como antes.

## 5. Lo que le falta al servidor

**No hay operaciones nuevas ni tablas nuevas.** Cambia lo que hace la carga del acta y lo que dice el resumen de la
portada.

| Qué | Dónde | Paso |
|---|---|---|
| La carga del acta escribe el marcador del acta en el partido, y con él «finalizado» (`D-143`) | `IngestMatchReports` | `MA.1` |
| La racha, hasta la última jornada jugada (`D-144`) | `TeamSummary` | `MA.2` |
| El resumen dice de qué jornada es el puesto (`DW-34`): un campo nuevo en el catálogo | `openapi.yaml`, `CompetitionSummaries` | `MA.2` |
| El fichero de duraciones, leído en cada pasada (`D-145`) | Como `NamesDictionaryConfig` | `MA.3` |
| La duración de la competición en el detalle del partido, `matchDurationMinutes` (`DW-35`) | `openapi.yaml`, `GetMatch` | `MA.3` |
| La ingesta instalada lleva el diccionario y las duraciones (fuera del plan) | `Tools/Deploy` | `bb1a9e6` |
| El lector de la RFFM lee de cada cambio el minuto y quién sale, y de cada tarjeta, la expulsión | `RFFMMatchReportParser` | `MA.4` |
| La carga calcula los minutos y mandan sobre los del club (`D-146`, `D-147`); las líneas malas del fichero, al log, al leerlo | `IngestMatchReports` | `MA.5` |
| En el resumen de la portada, sin tabla en la jornada del último partido, la fila de la última clasificación en cada lado (`D-149`): solo la descripción en el catálogo | `CompetitionSummaries`, `openapi.yaml` | `MA.7` |

**Lo que no cambia**: las tablas (los minutos ya están en `appearances.minutes`), la web del acta (enseña los minutos
que haya) y la federación de Cataluña (sin línea en el fichero, no se calcula).

---

## 6. Los escenarios

*(Se escriben en `MA.6`, con la* skill *de escenarios, sobre esta lista. La lista es orientativa: se enseña antes de
escribirlos.)*

| Fichero | Qué cubre |
|---|---|
| Añadidos a `jornada` | El marcador de un partido del club lleva a su acta; en uno por jugar, la hora o «por fijar»; entre dos rivales y en el descanso, sin enlace |
| Añadidos a la portada | El partido con acta y sin calendario, en «Último» con su marcador; el «Próximo», el siguiente; la racha con esa jornada; el puesto con su jornada en ámbar, y sin ella cuando la clasificación está al día; con la decisión 10, el puesto del rival del «Último» y el del «Próximo», también con su jornada |
| Añadidos a `acta-*.feature` | La cabecera con el marcador del acta; el aviso de los minutos en una categoría sin línea, y sin él en una con línea o antes del partido; los minutos de un titular, del que sale, del que entra, del que entra y sale y del expulsado; los minutos del club sustituidos. «Sin línea, sin minutos» no es un escenario aparte: es la tabla de «cómo juega» que ya había, ahora en una categoría que no calcula minutos |

**Lo que no tiene escenario**: el cálculo caso a caso y la lectura del fichero (pruebas del servidor); la etiqueta de
la jornada con y sin desfase (pruebas de piezas).

---

## 7. Los pasos

Todo en `feature/mejora-acta`, salvo que el desarrollador quiera ramas por fases.

### A · Las decisiones

| Paso | Qué |
|---|---|
| `MA.0` | Las siete decisiones, una a una, y este plan con las bitácoras (`D-143` a `D-148`, `DW-34`) |

### B · El servidor

| Paso | Qué |
|---|---|
| `MA.1` | El marcador del acta al partido, con su estado (`D-143`). Pruebas primero; el calendario vacío no lo borra y uno distinto lo cambia |
| `MA.2` | La racha hasta la última jornada jugada (`D-144`) y la jornada del puesto en el resumen (`DW-34`): catálogo, censo y README del backend |
| `MA.3` | `duraciones-partido.txt` con sus dos líneas, leído en cada pasada (`D-145`, `D-146`); y `matchDurationMinutes` en el detalle del partido (`DW-35`) |
| `MA.4` | El lector de la RFFM: minuto y quién sale de cada cambio (la expulsión ya la leía). Acta de ejemplo: la grabación de las pruebas, que ya trae cambios con los datos cambiados |
| `MA.5` | El cálculo de los minutos en la carga, y que manden sobre los del club (`D-147`); la federación falsa de los escenarios, con cambios. Mutación del cálculo |

### C · La web

| Paso | Qué |
|---|---|
| `MA.6` | Regenerar `schema.d.ts`; en la portada, la etiqueta ámbar de la jornada del puesto (`DW-34`), en el acta, el aviso de los minutos (`DW-35`), y en la jornada, el enlace al acta de los partidos del club
(`DW-36`), con sus pruebas de piezas; y escribir los escenarios de §6 |

### D · Los escenarios en verde y el cierre

| Paso | Qué |
|---|---|
| `MA.7` | Los escenarios de §6 en verde y la pasada entera; con la decisión 10, la fila de la última clasificación en el resumen (`D-149`, pruebas primero) y la etiqueta de los puestos de los rivales (`DW-37`, con sus pruebas de piezas) |
| `MA.8` | El cierre: cifras, este plan al día y lo aprendido |

---

## 8. Estado

| Paso | Qué | Commit |
|------|-----|--------|
| — | El aviso de Foundation, fuera del plan | `66be4ce` |
| `MA.0` | Las siete decisiones, este plan y las bitácoras (`D-143` a `D-148`, `DW-34`) | `bfcd2c2` |
| `MA.1` | La carga del acta escribe su marcador en el partido, con «finalizado» (`D-143`): tres pruebas de la carga (por jugar, con el del calendario, sin marcador) y el marcador en la de Postgres | `e811d60` |
| `MA.2` | La racha hasta la última jornada jugada (`D-144`) y `positionRoundNumber` en el resumen de la portada (`DW-34`): catálogo, caso de uso, respuesta; dos pruebas del dominio, y el campo en las del caso de uso y de la API. Censo en verde | `37d61c9` |
| — | La ingesta instalada lleva el diccionario de nombres y las duraciones, fuera del plan | `bb1a9e6` |
| — | La decisión 9 (`DW-36`): el enlace al acta desde la jornada | `15a19b2` |
| — | Las pruebas de piezas de la portada, con `positionRoundNumber`: la web regenera `schema.d.ts` del catálogo al comprobar tipos, y desde `MA.2` no pasaba (fuera del plan) | `7622945` |
| `MA.3` | `duraciones-partido.txt` (juvenil y senior de la RFFM, 90), su lectura en `Domain`, `Application` y `Storage`, y `MATCH_DURATIONS_FILE`; la decisión 8 (`DW-35`, enmienda a `D-145`) y `matchDurationMinutes` en el detalle del partido. Pruebas: el texto, el fichero del repositorio, la configuración, la cabecera con y sin línea, y la API con cadete y senior. Censo en verde | `2848ad9` |
| `MA.4` | El lector de la RFFM lee de cada cambio el minuto, el que entra y el que sale (`cameOnMinute`, `wentOffMinute`); las expulsiones ya las leía (roja y doble amarilla, con su minuto). Acta de ejemplo: la grabación de las pruebas, ya con los datos cambiados, que trae 7 cambios. Tres pruebas | `7e3233f` |
| `MA.5` | **Los minutos con los cambios del acta** (`D-147`): `PlayedMinutes` en el dominio (titular, cambios, expulsión, el descuento, el 0 que es 1, sin minuto no se sabe); la carga los escribe con la duración de su competición y mandan sobre los del club; el lector dice también «salió» sin minuto; las líneas malas del fichero, al log (`LoggedMatchDurations`), solo en la ingesta; `MATCH_DURATIONS_FILE` en el README; la federación falsa publica cambios con minuto y a quién sustituyen. **Mutación 14/14** (`Tools/Mutate/Catalogs/MA-5.json`) | `f2bbf4c` |
| — | La federación falsa de los escenarios no repite un rival en dos ligas del mismo escenario: con la semilla 772578, la ingesta de la segunda liga chocaba con `uq_teams_identity` y fallaba «Ordenar por la ingesta» (fuera del plan) | `31a7133` |
| `MA.6` | **La web y los escenarios**: en la portada, la jornada en ámbar junto al puesto que va por detrás de la racha (`DW-34`, «15º J9», y al lector «puesto de la jornada 9»); en el acta, el aviso de los minutos (`DW-35`); en la jornada, el enlace al acta del partido del club (`DW-36`: el resultado, o la hora o «por fijar»). 14 pruebas de piezas nuevas, 856 en verde. Los escenarios de §6 escritos (21 nuevos; y en la portada y la jornada, «partido» donde la racha y el último partido decían «jornada», y la tabla de «cómo juega» de la carga, ahora en una categoría que no calcula minutos), con sus pasos por hacer en `MA.7` | `0dda4ed` |
| — | La jornada en curso va detrás de la última jornada acabada (`D-150`): un partido entre dos rivales de la jornada 9 del Cadete B, movido al 2 de diciembre, la dejaba en curso con la 10 ya jugada, y Resultados se quedaba sin el puesto de los rivales de la 11. Una prueba del dominio (fuera del plan) | `a13f007` |
| `MA.7` | **Los pasos de los escenarios de §6**: los minutos del acta, el acta antes que el calendario, el enlace al acta desde la jornada y la jornada en ámbar en la portada; la federación falsa publica duraciones y actas sin marcador en el calendario. La decisión 10: en el resumen de la portada, si la jornada del último partido aún no tiene clasificación, sus dos lados llevan la fila de la última (`D-149`, con su prueba del caso de uso), y la jornada en ámbar junto al puesto de los rivales en Último y Próximo (`DW-37`, la pieza `RoundTag`, 5 pruebas de piezas nuevas, 861 en verde). La suite entera en verde: 528 de 528, semilla 694254 | `6229724` |
| `MA.8` | **El cierre.** **1382 tests** en el backend, leídos del informe (1379 + 3 omitidos); en la web, **861 pruebas de piezas** y **528 escenarios** en unos 20 min. El README del backend, `AGENTS.md`, el estado de este documento y lo aprendido (§9), al día. Sin pantallas nuevas: el mapa de pantallas no cambia. **Mini-fase cerrada** | — |

---

## 9. Lo aprendido

- **Lo que la federación publica antes cambia lo que se puede enseñar en otros sitios.** Con el acta antes que la
  clasificación, el «Último» de la portada se quedaba sin el puesto del rival (decisión 10, `D-149`, `DW-37`); salió al
  pasar los escenarios, no al decidir. Al cambiar de dónde o cuándo llega un dato, repasar cada pantalla que lo
  enseña, con la federación a medias: el acta ya cargada y la clasificación aún no.
- **Un partido movido estira su jornada.** Uno entre dos rivales, pasado al 2 de diciembre, dejaba la jornada 9 «en
  curso» con la 10 ya jugada (`D-150`). Lo vio el desarrollador en sus datos, no los escenarios: la federación falsa
  no mueve partidos. Mirar la web con los datos de verdad al final de cada paso sigue encontrando lo que no se inventó.
- **Lo que la ingesta lee en caliente se instala con ella.** La ingesta programada corre desde la carpeta instalada,
  y allí no estaba el diccionario de nombres (`bb1a9e6`). Cada fichero nuevo que lee el servidor va también en
  `install.sh`, en el mismo paso.
- **Un campo obligatorio nuevo en el catálogo rompe la comprobación de tipos de la web**, aunque el paso sea solo del
  servidor: `schema.d.ts` se regenera del catálogo (`7622945`). En los pasos del servidor que tocan el catálogo,
  pasar también la de la web.
- **Una semilla que falla se apunta y se repite.** Con la 772578, la federación falsa ponía un rival en dos ligas
  del mismo escenario y la ingesta chocaba con `uq_teams_identity` (`31a7133`); con la semilla, el fallo se pudo
  repetir y arreglar.
