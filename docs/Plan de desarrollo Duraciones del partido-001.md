# Plan de desarrollo · Duraciones del partido

> Mini-fase del servidor abierta durante la [rebanada 10](./Plan%20de%20desarrollo%20R10%20Estadisticas-001.md), con su
> fase B cerrada y la web (fase C) en marcha. Arregla lo que dejó la mini-fase
> [Mejora del acta](./Plan%20de%20desarrollo%20Mejora%20del%20acta-001.md): no añade pantallas. Lo que se haga en el
> servidor se apunta **solo aquí**; la web irá en una **fase E**, tras la fase D de la R10.
>
> Parte de: la [bitácora de decisiones del backend](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) (`D-145` a
> `D-148`) y la de la web ([`DW-35`](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md)).
>
> **Convención de remisiones**, la de siempre: `DW-nn` es el anexo de la web; `D-nn`, la bitácora del backend.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: servidor cerrado el 2026-12-05** (`DP.0` a `DP.4`); la web, en la fase E (§7) (rama `claude/mini-duraciones-backend-2c62db`, cortada de
> `feature/r10-estadisticas-backend-1`).
>
> **La fase E se hace en la fase [«Acta en directo»](./Plan%20de%20desarrollo%20Acta%20en%20directo-001.md)**, paso
> `AD.7` (2026-12-06, a petición del desarrollador). Lo que se haga, se apunta allí.

---

## 1. Objetivo

**Tener la duración del partido de todas las categorías**, sin encender el cálculo de minutos donde no vale.

Hoy `backend/duraciones-partido.txt` (`D-145`) hace dos cosas a la vez: da la duración y **hace de bandera** —tener
línea quiere decir «la carga del acta calcula los minutos con los cambios del acta» (`D-146`)—. Por eso solo lleva
juvenil y senior de la RFFM. El directo desde la banda (la maqueta del desarrollador) necesita la duración de la
parte en todas las categorías: la 2ª parte sigue la cuenta (46' en senior), porque el acta no guarda la parte de cada
evento.

**Fuera**: el reloj del directo y su pantalla, que serán de su propia rebanada.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| La duración de cada categoría y modalidad de la RFFM, en el fichero | Decisión 2, `D-159` |
| «El acta calcula minutos», en una quinta columna del fichero | Decisión 1, `D-158` |
| El detalle del partido con la duración siempre (`matchDurationMinutes`) y `minutesFromReport` aparte | Decisión 3, `D-160` |

---

## 3. Lo que se ha medido

**Las competiciones de la base de trabajo** (2026-12-05, `club_celtic-castilla`):

| Temporada | Competición | Modalidad | Categoría |
|---|---|---|---|
| 2025/26 | PRIMERA INFANTIL | futbol_11 | infantil |
| 2025/26 | SEGUNDA ALEVIN F-7 | futbol_7 | alevin |
| 2026/27 | PREFERENTE AFICIONADO | futbol_11 | senior |
| 2026/27 | PREFERENTE CADETE | futbol_11 | cadete |
| 2026/27 | PRIMERA ALEVIN | futbol_11 | alevin |
| 2026/27 | PRIMERA CADETE | futbol_11 | cadete |
| 2026/27 | SEGUNDA INFANTIL | futbol_11 | infantil |

**Quién lee hoy la duración**: la carga del acta (`IngestMatchReports`, para calcular minutos) y el detalle del
partido (`GetMatch`, `matchDurationMinutes`, nula sin línea). **La web** deduce del nulo el aviso de `DW-35`
(`MatchScreen.vue`).

---

## 4. Decisiones antes de construir

### Decisión 1 · Cómo se separa la duración de «el acta calcula minutos» (`D-158`, enmienda a `D-145` y `D-146`)

**Decidido** (2026-12-05): **una columna más en el mismo fichero**, la quinta, `minutos-del-acta`, con `sí` o `no`:
«la carga del acta calcula los minutos de cada jugador con los cambios del acta». Cada línea dice todo de su
categoría, y no puede haber bandera sin duración. Sigue siendo un fichero, leído en caliente (`D-145`), con su
variable `MATCH_DURATIONS_FILE` y su copia en `install.sh`. **Una línea de cuatro datos, la de antes, está mal
escrita**: no se usa y va al log; si valiera «no», el cálculo de senior se podría apagar sin que nadie lo viera.

```
# federación   modalidad   categoría   minutos   minutos-del-acta
RFFM           futbol_11   senior      90        sí
RFFM           futbol_11   cadete      80        no
```

Descartado: **dos ficheros**, uno de duraciones y otro con las categorías que calculan minutos. El doble de piezas
(otra variable, otra copia en `install.sh`, otra lectura) y una categoría con bandera y sin duración por decidir.

### Decisión 2 · Las duraciones de cada categoría y modalidad de la RFFM (`D-159`)

**Decidido** (2026-12-05, los minutos los da el desarrollador). En la RFFM, **alevín es la única categoría con las
dos modalidades**, y dura lo mismo en las dos; las de abajo juegan solo fútbol 7 y las de arriba, solo fútbol 11.
Juvenil y senior siguen como estaban (`D-146`).

| Federación | Modalidad | Categoría | Minutos | Minutos del acta |
|---|---|---|---|---|
| RFFM | futbol_7 | prebenjamin | 40 | no |
| RFFM | futbol_7 | benjamin | 50 | no |
| RFFM | futbol_7 | alevin | 60 | no |
| RFFM | futbol_11 | alevin | 60 | no |
| RFFM | futbol_11 | infantil | 70 | no |
| RFFM | futbol_11 | cadete | 80 | no |
| RFFM | futbol_11 | juvenil | 90 | sí |
| RFFM | futbol_11 | senior | 90 | sí |

**Fuera, de momento: chupetines** (30 minutos, según el desarrollador). No es una categoría del sistema
(`TeamCategory` va de prebenjamín a senior): añadirla toca el dominio, el catálogo, la web y el emparejamiento por
el nombre de la competición. Pendiente, con su propio trabajo.

### Decisión 3 · Qué recibe la web: la duración siempre, y la bandera aparte (`D-160`, enmienda a `DW-35`)

**Decidido** (2026-12-05): el detalle del partido se prepara ya para la fase E.

- **`matchDurationMinutes` cambia de sentido**: la duración de su línea en el fichero, **siempre que la tenga**.
  Nula solo sin línea (chupetines, o una federación sin duraciones).
- **`minutesFromReport`**, nuevo y obligatorio: `true` si la carga del acta calcula los minutos de esa categoría (la
  quinta columna, `sí`); `false` si no, también sin línea.

**Lo que se asume a cambio**: la web de hoy deduce el aviso de `DW-35` del nulo, así que **hasta la fase E el aviso
no sale** en las categorías con duración y sin cálculo (alevín, infantil, cadete), y sus escenarios fallan. La web
no está en producción: vale.

Descartado: **dos campos nuevos y el viejo con su sentido de antes** hasta la fase E. No rompe nada, pero deja un
campo que retirar y el buen nombre con el sentido equivocado.

### Decisión 4 · El reloj del directo, en su rebanada (`D-161`)

**Decidido** (2026-12-05): **nada más ahora**. El detalle del partido ya da la duración de todas las categorías
(decisión 3); la parte es su mitad y la 2ª arranca en la mitad más uno. Lo que pida la pantalla del directo (la
duración de la parte, el número de partes, una petición más ligera para el móvil) se decide en su rebanada. Se da por
hecho que todas las categorías juegan dos partes. Descartado: un campo con la duración de la parte ya, que sería
adivinar lo que necesitará una pantalla sin decidir.

---

## 5. Lo que le falta al servidor

**No hay operaciones nuevas ni tablas nuevas.**

| Qué | Dónde | Paso |
|---|---|---|
| Cada línea con cinco datos; la de cuatro, mal escrita (`D-158`) | `MatchDurations` (`Domain`) | `DP.1` |
| La quinta columna en las dos líneas de hoy (`D-158`) | `duraciones-partido.txt` | `DP.1` |
| Las ocho líneas de la RFFM (`D-159`), a la vez que la carga mira el `sí`: antes, el cadete calcularía | `duraciones-partido.txt` | `DP.2` |
| La carga del acta calcula minutos solo con `sí` (`D-158`) | `IngestMatchReports` | `DP.2` |
| `matchDurationMinutes` siempre y `minutesFromReport` (`D-160`) | `openapi.yaml`, `GetMatch`, censo, README del backend | `DP.3` |

**Lo que no cambia**: las tablas (no hay migración), las actas ya cargadas (`D-148`) y `install.sh`, que ya copia el
fichero del mismo commit.

---

## 6. Los pasos

Todo en esta rama.

| Paso | Qué |
|---|---|
| `DP.0` | Las cuatro decisiones, una a una; este plan y las bitácoras (`D-158` a `D-161`, enmiendas a `D-145`, `D-146` y `DW-35`) |
| `DP.1` | El dominio y el fichero: la duración y la bandera, leídas del texto; la quinta columna en las dos líneas de hoy. Pruebas primero |
| `DP.2` | La aplicación: la carga del acta calcula minutos con la bandera, no con la duración; y las ocho líneas de `D-159` en el fichero. Pruebas primero |
| `DP.3` | El catálogo y la API: el detalle del partido con sus campos; censo en `0` y README del backend |
| `DP.4` | El cierre: la batería entera (recuento del XML), mutación con su catálogo, `AGENTS.md`, este plan al día y avisar de relanzar el servidor y reinstalar la ingesta |

---

## 7. Lo que hará la web en la fase E

Tras la fase D de la R10, con esta rama fusionada:

1. Regenerar `schema.d.ts` del catálogo (trae `minutesFromReport`, obligatorio: la comprobación de tipos falla hasta
   que la web lo use en sus datos de prueba).
2. **El aviso de `DW-35` sale con `minutesFromReport` a `false`**, no con `matchDurationMinutes` nulo
   (`MatchScreen.vue`, `minutesNotice`), con sus pruebas de piezas (`MatchScreen.test.ts`).
3. Los escenarios del aviso en verde otra vez: el servidor de los escenarios ya lee el fichero del repositorio
   (`backoffice/e2e/support/config.ts`), con su quinta columna.
4. `DW-35` al día: «cuándo» dice `minutesFromReport`.

---

## 8. Estado

| Paso | Qué | Commit |
|------|-----|--------|
| `DP.0` | Las cuatro decisiones, este plan y las bitácoras (`D-158` a `D-161`; enmiendas a `D-145`, `D-146` y `DW-35`) | `f6100b6` |
| `DP.1` | `MatchDurations` lee cinco datos: la quinta columna, `sí` (o `si`) o `no`, da `minutesFromReport`; la línea de cuatro, mala (`notFiveFields`), y una quinta que no es `sí` ni `no`, también (`invalidMinutesFromReport`). El fichero, con la quinta columna en juvenil y senior. Pruebas: el dominio (cinco), el fichero del repositorio, y los textos de las pruebas de la aplicación y del log con cinco datos. La batería entera en verde: **1474** en el XML (1471 + 3 omitidos) | `3b94e39` |
| `DP.2` | **La carga del acta calcula los minutos solo con «sí»** en la línea de su competición (`D-158`), no por tener línea. Y las ocho líneas de `D-159` en `duraciones-partido.txt`, en el mismo paso: antes, el cadete habría calculado. Pruebas: «no» en la quinta columna no calcula (con las de sin línea y sin fichero), el fichero del repositorio con sus ocho líneas, y `getMatch` por HTTP ya da 80 en cadete (`D-160`). La batería entera en verde: **1474** (1471 + 3 omitidos) | `991f3df` |
| `DP.3` | **El detalle del partido con `minutesFromReport`** (`D-160`): en el catálogo, obligatorio, y `matchDurationMinutes` con su sentido nuevo (la duración siempre que haya línea); en `GetMatch` y su respuesta. Pruebas: el caso de uso con «sí», con «no», sin línea y sin fichero; por HTTP, cadete (80, `false`) y senior (90, `true`). El README del backend (`MATCH_DURATIONS_FILE`). Censo en `0`, con los dos campos nombrados por las pruebas. La batería entera en verde: **1474** (1471 + 3 omitidos). **La web no compila sus tipos** hasta la fase E: el campo nuevo es obligatorio | `43cf4cd` |
| `DP.4` | **El cierre.** **Mutación 11/11** (`Tools/Mutate/Catalogs/DP.json`): la quinta columna en el dominio (seis datos, «si», «no», una que no es ni una cosa ni otra, mayúsculas, sin línea, tener línea como bandera), la carga sin mirar el «sí», la cabecera y la respuesta HTTP. **1474 tests** leídos del XML (1471 + 3 omitidos), censo en `0`. `AGENTS.md` y este plan al día. **Mini-fase del servidor cerrada**; la web, en la fase E (§7) | — |

---

## 9. Lo aprendido

- **Una línea que sirve para dos cosas es una bandera escondida.** El fichero de `D-145` daba la duración y, con
  tener línea, encendía el cálculo; el primer dato nuevo que hizo falta (la duración de fútbol base) no cabía sin
  encender lo otro. Lo mismo en el catálogo: la web leía el aviso del nulo de `matchDurationMinutes`. Cuando un
  dato dice además «sí o no», mejor un campo para cada cosa desde el principio.
- **El orden de los pasos importa cuando el dato y su uso cambian a la vez.** Las ocho líneas no podían entrar en
  `DP.1`: con la carga de entonces, el cadete habría calculado minutos falsos. Entraron en `DP.2`, con la carga ya
  mirando el «sí»; cada commit, coherente por sí mismo.
- **Un formato que endurece deja fuera las copias viejas.** La línea de cuatro datos ya no vale, así que la ingesta
  instalada sin reinstalar se queda sin minutos: se avisa en el cierre y en `AGENTS.md`.
