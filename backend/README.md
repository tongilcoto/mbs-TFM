# Backend · Manual de a bordo

> **Cómo arrancar el backend**, usar la API y los comandos, y ver qué pasa por dentro.
> **El porqué de cada decisión no está aquí**: está en [`docs/`](../docs/), y este fichero enlaza en vez de
> repetirlo.

| Si buscas… | Está en |
|---|---|
| cómo se arranca, qué comando hay, por qué falla algo | **este fichero** |
| qué hace cada capa y por qué | [AGENTS.md](../AGENTS.md) · [LLD-001](../docs/API_y_BBDD%20LLD-001.md) |
| por qué se decidió así | [bitácora `D-nn`](../docs/API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) |
| qué entregó cada fase y qué midió | [Plan de desarrollo](../docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md) §4 |

Convención: **`§x` sin enlace se refiere al LLD**, y `D-nn` a la bitácora de decisiones. Las referencias a
secciones de *este* fichero van siempre como enlace, para no confundirlas con las del LLD.

| | |
|---|---|
| [0 · Qué hay montado](#0-qué-hay-montado) | [1 · Arranque](#1-arranque-en-60-segundos) |
| [2 · Ejecución y entorno](#2-ejecución-y-entorno) | [3 · La base de datos](#3-la-base-de-datos) |
| [4 · La API con `curl`](#4-la-api-con-curl) | [5 · Los tests](#5-los-tests) |
| [6 · Los comandos](#6-los-comandos) | [7 · El *spec*](#7-el-spec) |
| [8 · Cuando algo falla](#8-cuando-algo-falla) | |

---

## 0. Qué hay montado

Entregadas **F0 a F8** y **F10**, más F6-bis, F6-ter, F9-bis, F10-bis y F10-ter; **F9 aplazada sin código**
(`D-95`). Y el **backoffice**, empezado: rebanadas 1 a 5 cerradas ([portada](../docs/Plan%20de%20desarrollo%20R1%20Portada%20base-001.md), [alta de equipo](../docs/Plan%20de%20desarrollo%20R2%20Alta%20de%20equipo-001.md), [enganche](../docs/Plan%20de%20desarrollo%20R3%20Enganche-001.md), [resultados](../docs/Plan%20de%20desarrollo%20R4%20Resultados-001.md) y [portada del boceto](../docs/Plan%20de%20desarrollo%20R5%20Portada%20del%20boceto-001.md)), y la mini-fase `R5.12`, el descanso con cualquier código negativo en la RFFM. La rebanada 6 ([plantilla](../docs/Plan%20de%20desarrollo%20R6%20Plantilla-001.md)), empezada: las cinco operaciones de datos de jugadores, el buscador de perfiles, y la foto: su almacén, su saneado y sus tres operaciones; la parte del servidor, cerrada (mutación 43/43). Y la sincronización de la plantilla con la RFFM (R6.14, mutación 36/36). La rebanada 7 ([acta del partido](../docs/Plan%20de%20desarrollo%20R7%20Acta%20del%20partido-001.md)), con su primera parte del servidor cerrada (B1): las tablas del acta, `getMatch`, la convocatoria, los goles, las tarjetas y los refuerzos (mutación 37/37); la carga del acta, en otra rama. La rebanada 8 ([ausencias](../docs/Plan%20de%20desarrollo%20R8%20Ausencias-001.md)), con su parte del servidor cerrada: la tabla y las cinco operaciones de las ausencias (mutación 27/27). La mini-fase [mejora del acta](../docs/Plan%20de%20desarrollo%20Mejora%20del%20acta-001.md): el marcador del acta en el partido en cuanto se carga, los minutos calculados con los cambios del acta y la duración de cada competición (`duraciones-partido.txt`, mutación 14/14), y la jornada en curso detrás de la última acabada. La rebanada 9 ([competiciones](../docs/Plan%20de%20desarrollo%20R9%20Competiciones-001.md)), con su parte del servidor cerrada: leer y corregir una competición, la categoría bloqueada tras sincronizar, y los tramos de sanción con su tabla (mutación 27/27). La rebanada 14 ([ingesta y club](../docs/Plan%20de%20desarrollo%20R14%20Ingesta%20y%20club-001.md)), con su parte del servidor cerrada: las pasadas de la ingesta por temporada, filtradas y paginadas, con su motivo en castellano (la tabla común de mensajes), y el escudo del club (mutación 49/49), y el borrado de las pasadas de más de 5 semanas (6/6). **1670 tests.** Qué trajo cada fase: [Plan §4](../docs/Plan%20de%20desarrollo%20backend%20pre%20backoffice-001.md). La
[auditoría 002](./Plan%20de%20auditor%C3%ADa-002.md) está **cerrada** (2026-10-04). Para conectar una
federación nueva: [la guía de alta](../docs/API_y_BBDD%20Guia-Alta-Federacion-001.md).

| Operación HTTP                                                                        |                                   |
| ------------------------------------------------------------------------------------- | --------------------------------- |
| `GET /v1/club` · `PATCH /v1/club`                                                     | F0                                |
| `PUT /v1/club/crest` · `DELETE /v1/club/crest` · `GET /v1/club-crests/{crestKey}`      | Backoffice R14 (R14.7): el escudo del club, como la foto, en PNG de 256 puntos (`D-177`) |
| `GET /v1/ingestion-runs` · `POST /v1/ingestion-runs`                                  | F6; el `GET`, por temporada, filtrado y paginado, en la R14 (R14.6) |
| `POST /v1/teams/{id}/federation-link/preview` · `POST /v1/teams/{id}/federation-link` | F10 — [§4.1](#enganche)           |
| `GET /v1/seasons`                                                                     | Backoffice R1 — [§4.3](#temporadas) |
| `POST /v1/seasons`                                                                    | Backoffice R2 — [§4.3](#temporadas) |
| `GET /v1/competitions`                                                                | Backoffice R1 — [§4.4](#competiciones) |
| `GET /v1/competitions/{id}` · `PATCH /v1/competitions/{id}`                           | Backoffice R9.6: una competición, como en la lista; corregirla — [§4.4](#competiciones) |
| `GET /v1/sanction-brackets?competitionId=` · `PUT …`                                 | Backoffice R9.7: los tramos de sanción de una competición; sustituirlos con los umbrales — [§4.4](#competiciones) |
| `GET /v1/seasons/{id}/registrations`                                                  | Backoffice R1; el resumen, R5 — [§4.5](#equipos-de-la-temporada) |
| `POST /v1/teams`                                                                      | Backoffice R2 — [§4.6](#alta-de-equipo) |
| `GET /v1/teams/{id}`                                                                  | Backoffice R3 — [§4.6](#alta-de-equipo) |
| `GET /v1/teams/{id}/registrations/{seasonId}`                                         | Backoffice R4; el resumen, R5 — [§4.5](#equipos-de-la-temporada) |
| `GET /v1/rounds?competitionId=` · `GET /v1/rounds/{id}`                               | Backoffice R4 — [§4.7](#jornadas) |
| `GET /v1/standings?roundId=`                                                          | Backoffice R4 — [§4.7](#jornadas) |
| `GET /v1/matches?…`                                                                   | Backoffice R4 — [§4.8](#partidos) |
| `GET /v1/players?teamId=&seasonId=` · `GET /v1/players/{id}`                          | Backoffice R6.6 |
| `POST /v1/players` · `PUT /v1/players/{id}` · `DELETE /v1/players/{id}`               | Backoffice R6.6 |
| `GET /v1/player-profiles?q=&teamId=&seasonId=`                                        | Backoffice R6.7 |
| `PUT /v1/players/{id}/photo` · `DELETE /v1/players/{id}/photo`                        | Backoffice R6.9 |
| `GET /v1/player-photos/{fichero}?expires=&signature=`                                 | Backoffice R6.9: la foto, por su enlace firmado (`D-117`) |
| `POST /v1/teams/{id}/registrations/{seasonId}/roster-sync`                            | Backoffice R6.14: sincronizar la plantilla con la federación, solo en la temporada en curso (`D-120`) |
| `GET /v1/matches/{id}`                                                                | Backoffice R7.6: la cabecera del acta, con la fecha de la carga y los que el club ha quitado (`D-134`). Acta en directo AD.1b: `reportOpensAt`, desde cuándo se apunta (`D-164`), y desde AD.8 en todo partido, también en `GET /v1/matches` y el resumen de la portada; AD.2: `clock`, el reloj del directo (`D-166`) |
| `PUT /v1/matches/{id}/clock/{mark}`                                                   | Acta en directo AD.2: una marca del reloj del directo, con la hora del móvil; vale la primera (`D-166`, `D-168`) |
| `GET /v1/appearances?matchId=` \| `?playerId=` · `GET /v1/appearances/{id}`           | Backoffice R7.6: la convocatoria; sin fila, «no convocado» (`D-134`) |
| `POST /v1/appearances` · `PATCH /v1/appearances/{id}` · `DELETE /v1/appearances/{id}` | Backoffice R7.6: apuntar con el equipo del partido (`D-128`) y el estado según la hora (`D-133`); R7.16: lo que trajo el acta no se quita (enmienda a `D-134`). Acta en directo AD.1: desde dos horas antes de la hora de comienzo (`D-164`); AD.3: con el `id` del móvil, un reenvío devuelve 200 con el que hay (`D-165`); AD.8b: `starter`, el titular, solo con «Jugado» (`D-170`) |
| `GET /v1/teams/{id}/registrations/{season}/performance`                             | Backoffice R10.8: el rendimiento del equipo, total, en casa y fuera, con la racha de los 5 últimos partidos con marcador (`D-156`) |
| `GET /v1/teams/{id}/registrations/{season}/goal-breakdown`                          | Backoffice R10.8: el desglose de los goles marcados y encajados; cada cifra cuenta los goles con ese dato, y cuántos fueron en propia puerta (`D-152`, `D-156`) |
| `GET /v1/teams/{id}/registrations/{season}/player-stats`                            | Backoffice R10.9: las cifras de cada jugador de la plantilla, solo con este equipo; «Sanción a» con los tramos de hoy y los partidos en que marcó figurando «Convocado sin minutos» (`D-155`, `D-156`) |
| `GET /v1/players/{id}/stats`                                                        | Backoffice R10.9: las cifras de la ficha del jugador, en total y por equipo, y sus tres desgloses de goles: marcados, encajados de portero y en propia puerta (`D-153`, `D-156`) |
| `GET /v1/sanction-notices?matchId=` \| `?playerId=`                                  | Backoffice R10.10: los avisos de sanción de un partido o de un jugador: el umbral de amarillas, cada roja, sin las que ya tienen sanción ligada; proponen 1 partido (`D-154`, `D-155`). Y en cada ausencia ligada a su tarjeta, `cardCheck` |
| `GET /v1/league-scorers?competitionId=`                                             | Backoffice R10.7: el ranking de goleadores, paginado; el puesto siempre, sacado de los goles si la federación no lo trae (`D-156`), y el jugador del club en las filas que el conector reconoce (`D-157`) |
| `GET /v1/goals?…` · `GET /v1/goals/{id}`                                              | Backoffice R7.7: los goles de un partido, un equipo o un jugador, paginados (`D-47`, `D-49`) |
| `POST /v1/goals` · `PUT /v1/goals/{id}` · `DELETE /v1/goals/{id}`                      | Backoffice R7.7: desde la hora y sin el acta cargada; en uno del acta, lo de la federación queda fijo (`D-135`, `D-137`). R10.5: «en propia puerta» es la marca `ownGoal`, aparte del tipo (`D-152`), y «nuestro portero», `goalkeeperPlayerId`, en los goles que encaja el club (`D-153`). Acta en directo AD.1: desde dos horas antes de la hora de comienzo (`D-164`); AD.3: con el `id` del móvil, un reenvío devuelve 200 con el que hay (`D-165`) |
| `GET /v1/cards?matchId=` \| `?playerId=` · `GET /v1/cards/{id}`                       | Backoffice R7.8: las tarjetas de un partido, de un jugador o de los dos (`D-47`) |
| `POST /v1/cards` · `PUT /v1/cards/{id}` · `DELETE /v1/cards/{id}`                      | Backoffice R7.8: con el equipo del partido (`D-128`); la segunda amarilla, una roja (`D-45`); en una del acta, solo el comentario (`D-136`). Acta en directo AD.1: desde dos horas antes de la hora de comienzo (`D-164`); AD.3: con el `id` del móvil, un reenvío devuelve 200 con el que hay (`D-165`) |
| `GET /v1/substitutions?matchId=` · `POST /v1/substitutions`                            | Acta en directo AD.4a: los cambios, sin emparejar; con el `id` del móvil (`D-165`, `D-169`) |
| `PUT /v1/substitutions/{id}` · `DELETE /v1/substitutions/{id}`                         | Acta en directo AD.4a: corregir el minuto desde la web normal; deshacer el cambio entero (`DW-48`) |
| `GET /v1/teams/{id}/registrations/{seasonId}/reinforcements`                          | Backoffice R7.9: los refuerzos de la plantilla, ya contados (`D-128`, la operación 89) |
| `GET /v1/absences/{id}` · `POST /v1/absences`                                        | Backoffice R8.6: una ausencia, con `isActive` según el día de hoy (`D-38`, `D-142`); una sin vuelta de cada tipo (`D-39`); en la temporada pasada sí y en la archivada no (`D-140`). R10.6: una sanción guarda la tarjeta que la provocó, `cardId`, del mismo jugador (`D-154`) |
| `GET /v1/absences?playerId=` \| `?teamId=&seasonId=`                                 | Backoffice R8.7: las de un jugador o las de una plantilla, en una consulta; por inicio, con `active` y `type` (`D-38`, `D-40`) |
| `PUT /v1/absences/{id}` · `DELETE /v1/absences/{id}`                                 | Backoffice R8.8: corregir con la ausencia entera (`D-139`), que es también dar de alta y reabrir; borrar lo apuntado por error (`D-40`), y la borrada no cuenta para el 409 |
| Las otras 36 del *spec*                                                               | ⛔ no generadas — [§7](#7-el-spec) |

**La tabla solo recoge lo que se puede llamar por HTTP, no todo lo que está hecho.** De F1 a F5 no se añadió
ningún endpoint, y era lo previsto: la ingesta se lanza con un comando (`ingest`), no desde la API (§2.3-b).
El resto se ve en [la base de datos](#3-la-base-de-datos), en [los comandos](#6-los-comandos) o en
[los tests](#5-los-tests).

---

## 1. Arranque en 60 segundos

```sh
cd backend
docker compose up -d db            # Postgres 16 en localhost:5434
swift run Run migrate --yes        # crea lo común: public.tenants y public.ingestion_messages

swift run Run provision-tenant atleti \
  --federation rffm --name "Club Atlético de Ejemplo" --short-name "CD Atleti"

swift run Run serve                # la API en :8080 (otro puerto: --port 8765)
```

```sh
curl -s http://atleti.localhost:8080/v1/club | jq     # en otra terminal
```

**`provision-tenant` da de alta un club**: crea su *schema*, lo registra en `public.tenants`, le pasa las
migraciones y escribe su fila en `clubs`. Es idempotente: repetirlo no duplica nada.

| Parámetro | ¿Obligatorio? | Qué es |
|---|---|---|
| `<slug>` (`atleti`) | **sí** | El identificador del club. Va sin guion delante y es **lo que se teclea en el subdominio** para hablarle (`atleti.localhost`), y de él sale el nombre del *schema* |
| `--federation`, `-f` | **sí** | De qué federación se sincroniza el club entero. No tiene valor por defecto: hay que decirla siempre (§3.6). Hoy solo vale **`rffm`**: `fcf` está en el catálogo pero todavía no se puede sincronizar, y se rechaza (H-93) |
| `--name` | no | El nombre oficial. Por defecto, el *slug*. **No tiene forma corta**: `-n` ya lo usa la librería de comandos (ConsoleKit) |
| `--short-name` | no | El nombre corto. Por defecto, el nombre |
| `--schema`, `-s` | no | El nombre del *schema*. Por defecto, `club_<slug>`; no hace falta cambiarlo |

**`serve` levanta la API.** Sin parámetros escucha en `127.0.0.1:8080`:

| Parámetro | Por defecto | Qué es |
|---|---|---|
| `--port`, `-p` | `8080`, o `API_PORT` | El puerto. Si lo cambias, cambia en todos los `curl`: `http://atleti.localhost:8765/…` |
| `--hostname`, `-H` | `127.0.0.1` | La interfaz donde escucha |
| `--bind`, `-b` | — | Las dos cosas juntas: `-b 127.0.0.1:8765` |

- **Para usar otro puerto siempre, mejor `export API_PORT=8765` que `--port`**: `serve` lo toma como puerto
  por defecto, y `provision-tenant`, `seed-team` y `seed-competition` lo usan en los `curl` que imprimen
  para pegar. Con `--port` solo se entera `serve`, y esos `curl` siguen diciendo `8080`.
- **`*.localhost` apunta a 127.0.0.1 sin configurar nada**, así que en local el club se indica igual que en
  producción: en el subdominio (§6.1). No hace falta ninguna cabecera.
- Para parar: `Ctrl-C`, y `docker compose down` (conserva datos) o `down -v` (los borra).

---

## 2. Ejecución y entorno

```sh
docker compose up -d db && swift run Run serve   # modo normal: API nativa, BD en Docker
docker compose --profile full up --build         # todo en Docker, release, ~3 min
```

El segundo no es para desarrollar: sirve para comprobar que todo seguiría funcionando desplegado. Dentro de
Docker la API se conecta a `db:5432`, y desde el Mac la misma base está en `localhost:5434`. **Es la misma
base de datos.**

| Variable | Por defecto | Para qué |
|---|---|---|
| `DB_HOST` / `DB_PORT` | `localhost` / `5434` | `db` / `5432` dentro de compose |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `tfm` | |
| `DOMAIN_SUFFIX` | `localhost` | El sufijo que se recorta del `Host` (§6.1) |
| `API_PORT` | `8080` | Puerto por defecto de `serve` (`--port` gana) y el de los `curl` que imprimen los comandos. **Mejor en `backend/.env.development`** que en el perfil del shell: Vapor lo lee solo al arrancar desde `backend/`, vale únicamente para este proyecto, y la web lo lee también para saber adónde mandar sus peticiones ([README de la web](../backoffice/README.md#para-ver-datos-el-servidor-tiene-que-estar-en-marcha)) |
| `PHOTOS_DIR` | `fotos/`, en la carpeta desde la que se lanza | La carpeta de las fotos de los jugadores (`D-115`): con `swift run Run serve` desde `backend/`, `backend/fotos/`, que no se graba en el repositorio. **No uses fotos de verdad en el Mac.** Cada test usa una temporal suya |
| `PHOTOS_URL_PREFIX` | `/api` | Por dónde empieza el enlace de la foto (`photoUrl`, `D-117`): `/api` es el del recepcionista de la web, que se lo quita al pasar la petición al servidor. Para un `curl` directo, quítalo a mano |
| `PHOTOS_SIGNING_KEY` | una al azar en cada arranque | La clave que firma los enlaces de las fotos (`D-117`). Sin ella, al relanzar el servidor los enlaces de antes dejan de valer y la web enseña las iniciales hasta recargar |
| `NAMES_DICTIONARY_FILE` | `diccionario-nombres.txt`, en la carpeta desde la que se lanza | El diccionario de nombres y apellidos en castellano (`D-123`), que pone las tildes y eñes que quita la Federación al sincronizar. Con `swift run Run serve` desde `backend/`, el del repositorio. **Se lee en cada sincronización**: corregir una palabra no pide relanzar el servidor (R6.19). Si falta, o tiene líneas malas, la sincronización no se para y su resumen lo dice |
| `MATCH_DURATIONS_FILE` | `duraciones-partido.txt`, en la carpeta desde la que se lanza | La duración del partido de cada competición, por federación, modalidad y categoría (`D-145`), de todas las categorías (`D-159`), y en una quinta columna, `sí` o `no`, si la federación apunta todos los cambios en el acta (`D-158`): con `sí`, la carga del acta calcula los minutos de cada jugador (`D-147`). **Se lee en cada pasada**, sin relanzar. Con `no`, o sin línea, no se calculan, y el acta lo avisa (`DW-35`, con `minutesFromReport`, `D-160`); una línea mala, también la de cuatro datos, no se usa y va al log, como aviso. La ingesta instalada lleva la suya en `current/` |
| `LOG_LEVEL` | `info` | `debug` muestra cada petición y cada SQL. Vale también en `swift test` |
| `HTTP_TRACE` | apagado | `1` vuelca los **cuerpos** HTTP. Solo en `.development` / `.testing` |
| `RFFM_BASE_URL` | `https://www.rffm.es` | Dónde pide la ingesta los datos de la RFFM. Solo para pruebas: los escenarios del backoffice ponen aquí una federación falsa. **La URL que se pega en el enganche sigue siendo la de la RFFM de verdad** |
| `REQUIRE_DB` | apagado | `1` hace **fallar** los tests de BD en vez de omitirlos ([§5](#5-los-tests)). `CI` la activa sola |
| `KEEP_TEST_DATA` | apagado | `1` conserva los *schemas* de test. **Solo la mira `swift test`** |

> **`--log debug` no muestra el cuerpo de las peticiones ni de las respuestas**, con ningún nivel de log:
> Vapor registra la petición, las cabeceras y el SQL, pero nunca el cuerpo. Para eso está `HTTP_TRACE=1`, que
> es una variable aparte. Solo funciona en desarrollo y en los tests, porque esos cuerpos llevan **datos de
> menores** (§3.2): volcarlos en producción sería una fuga de datos.

```sh
HTTP_TRACE=1 swift run Run serve --log debug     # cuerpos + SQL
```

**En `serve`, cada línea empieza por la hora**, en hora local y con el mismo formato que el log de la ingesta
programada (§6.5):

```
2026-10-20T19:25:40+0200 [ INFO ] GET /v1/club [request-id: 1DF07ABF-…]
```

Los demás comandos no la llevan: `ingest` la lanza `launchd` con un guion que ya la pone, y saldría dos veces.

---

## 3. La base de datos

**TablePlus / psql** — host `127.0.0.1`, puerto **5434**, usuario y contraseña `tfm`, SSL desactivado.

| | `tfm` | `tfm_test` |
|---|---|---|
| Quién escribe | tú, y `swift run Run …` | `swift test`, y los escenarios de la web |
| *Schemas* de club | `club_<slug>` | `test_<slug>` y `e2e_<slug>`; los de la web, `bo_<slug>` |
| Si la borras | pierdes tu trabajo | nada: se recrea sola |

```
tfm
├── public          ← lo común: la lista de clubes, tenants   (+ su _fluent_migrations)
├── club_atleti     ← un club: sus ONCE tablas    (+ su _fluent_migrations)
└── club_celtic     ← otro club: las mismas tablas, datos distintos
```

Las once tablas de hoy, en el orden en que se crean. **No son las 21 entidades de §3.2**, solo las que han
necesitado las fases entregadas:

```
clubs · seasons · opponent_clubs · teams · competitions · rounds · matches
      · standing_rows · league_scorers · ingestion_runs · team_registrations
```

**Cada *schema* tiene su propia `_fluent_migrations`**: las migraciones se llevan club a club, y revertir
uno no toca a los demás (§4.7). **La API no filtra por club**: antes de cada consulta elige el *schema* del
club (`search_path`), y la misma consulta lee de uno o de otro (§6.2). Por eso ninguna tabla tiene columna
de club ni ninguna ruta lleva `clubId`.

```sh
docker compose exec db psql -U tfm -d tfm
\dn                        -- los schemas: ahí están los clubes
\dt club_atleti.*          -- las tablas de un club
```

---

## 4. La API con `curl`

**A qué club le hablas lo dice el subdominio**: `atleti.localhost` es el club con *slug* `atleti`. La ruta
no lleva el club en ningún sitio.

```sh
curl -s http://atleti.localhost:8080/v1/club | jq

curl -s -X PATCH http://atleti.localhost:8080/v1/club \
  -H 'Content-Type: application/json' -d '{"name":"Renombrado"}' | jq
```

`PATCH` es **parcial**: lo que no mandas no se toca (§5.5).

**Dos campos del `GET` no se guardan en la base**: `federationProvidesRoundStandings` (la federación publica
la clasificación de cada jornada) y `federationProvidesScorers` (publica goleadores). Dicen **qué puede
traer la ingesta para este club** y dependen solo de su federación, así que se calculan al responder a
partir del catálogo de federaciones que vive en el código (`Sources/Domain/FederationCode.swift`, `D-17`).
Cambiar lo que publica una federación es tocar ese fichero, no un dato.

**Los errores llegan como `application/problem+json`** (§5.4): el `code` es para que un programa decida, y el
`title` es para leerlo. Los que salen al montar o al llamar están en [§8](#8-cuando-algo-falla).

**Si no puedes usar el subdominio**, hay una alternativa en desarrollo: llamar a `localhost` sin subdominio
y decir el club en la cabecera `X-Club`. Sirve para herramientas que no resuelven `*.localhost` o que no
permiten tocar el `Host`:

```sh
curl -s -H 'X-Club: atleti' http://localhost:8080/v1/club | jq
```

`X-Club` **solo funciona en `.development` y `.testing`**: cualquier cliente puede poner la cabecera que
quiera, así que en producción serviría para leer otro club con solo cambiarla (§6.1).

<a id="enganche"></a>

### 4.1 El enganche — dar de alta lo que la ingesta va a sincronizar

La ingesta ([§4.2](#42-la-ingesta)) no busca sola qué sincronizar: recorre **las competiciones que el club
ya tiene dadas de alta**. Con el club recién creado no hay ninguna, y una ingesta no hace nada. Esto va
primero.

**Una competición se da de alta enganchando un equipo del club**: se pega en la ficha del equipo la URL de
su calendario en la web de la federación (`D-67`). Con eso se crean de una vez la temporada (si no existía),
la competición y la inscripción del equipo, y se encola su primera ingesta.

**La temporada se busca en dos pasos** (`D-106`): por el código de la URL (`temporada=21`) y, si no está, por su
**etiqueta**. Así, la temporada que el club creó antes sin código ([§4.3](#temporadas)) la reconoce el primer
enganche y **le pone el código**, en vez de crear otra. Si la temporada de esa etiqueta ya tiene **otro** código,
las dos puertas responden **409 `SEASON_ALREADY_LINKED`**, con los dos códigos en el `detail`: o la URL es de
otra temporada, o la del club se enganchó con otra cosa.

> **Cuando exista la web**, esto se hace desde la ficha del equipo y los `curl` de aquí sobran. Hasta
> entonces, este es el camino, y son tres pasos.

**Paso 0 — el equipo.** Se crea con `POST /v1/teams` ([§4.6](#alta-de-equipo)), o con un comando
([§6.3](#seed-team)), que no lo inscribe en ninguna temporada:

```sh
swift run Run seed-team -t atleti -c cadete -g masculino -m futbol_11 -l A
```

| Parámetro | ¿Obligatorio? | Qué es |
|---|---|---|
| `--tenant`, `-t` | **sí** | El *slug* del club |
| `--category`, `-c` | **sí** | Edad: `prebenjamin`, `benjamin`, `alevin`, `infantil`, `cadete`, `juvenil`, `senior` |
| `--gender`, `-g` | **sí** | `masculino`, `femenino`, `mixto` |
| `--modality`, `-m` | **sí** | `futbol_11`, `futbol_7`, `futbol_5`, `futbol_sala`, `futbol_playa` |
| `--letter`, `-l` | no | Distingue equipos de la misma edad, género y modalidad (`A`, `B`…). **Sin `-l` es otro equipo, no "cualquiera"**: el que no lleva letra porque es el único |

**Las cuatro primeras no se pueden cambiar después** (`D-58`), y equivocarse no da un error al crear el
equipo, sino un **409** al engancharlo, si la competición es de otra edad, género o modalidad.

La salida empieza así:

```
Equipo listo: 3f2a9c1e-…
  cadete A · masculino · futbol_11
  propio, SIN enganchar y SIN inscribir (la inscribe la cascada de D-67)
```

Debajo imprime además el `curl` del paso 1 con el UUID ya puesto, **solo como recordatorio: no lo ejecuta**.
Puedes pegarlo desde ahí o seguir con el paso 1 de aquí, que es el mismo.

**Copia el UUID de `Equipo listo` a una variable**, que es la que usan los `curl` de abajo:

```sh
TEAM=3f2a9c1e-…
```

**Paso 1 — verificar.** Se manda la URL del calendario, copiada tal cual de la web de la federación. El
servidor **consulta a la federación en ese momento y no guarda nada**: devuelve lo que hay en esa URL para
que lo mire una persona.

```sh
URL="https://www.rffm.es/competicion/calendario?temporada=21&tipojuego=1&competicion=24037548&grupo=24037549"

curl -s -X POST http://atleti.localhost:8080/v1/teams/$TEAM/federation-link/preview \
  -H 'Content-Type: application/json' -d "{\"federationCalendarUrl\":\"$URL\"}" | jq
```

La respuesta tiene esta forma (recortada):

```json
{
  "season":      { "federationSeasonId": "21", "label": "2025/26", "exists": false },
  "competition": {
    "ageCategory": "cadete", "gender": "masculino", "modality": "futbol_11",
    "divisionLabel": "Primera", "groupLabel": "Grupo 1", "roundCount": 30,
    "alreadyRegistered": false,
    "teams": [
      { "federationTeamId": "3349086", "rawName": "CELTIC CASTILLA C.F. 'A'" },
      { "federationTeamId": null,      "rawName": "OTRO EQUIPO" }
    ]
  },
  "identityMatches": true,
  "ageCategoryChecked": true
}
```

**Qué mirar, en este orden:**

| Campo | Qué dice | Qué hacer |
|---|---|---|
| `competition.teams[]` | Los equipos del grupo, con el nombre tal cual lo publica la federación | **Buscar el tuyo y apuntar su `federationTeamId`**: es el `ownTeamFederationId` del paso 2. Es la comprobación importante: un dígito mal en la URL **no da error**, devuelve el calendario de otra liga (`D-84`), y solo una persona que no encuentra su club en la lista lo detecta (`D-16`) |
| `teams[].federationTeamId: null` | La federación publica ese equipo sin código | Se ve, pero **no se puede elegir**. Si es el tuyo, no se puede enganchar con esta URL |
| `teams[].takenBy` | **El equipo del club que ya tiene ese código** (`D-110`), como `TeamRef`; sin la clave si nadie lo tiene | `isOwn: true`: un equipo propio sincronizado en esta competición; si es el tuyo, ya lo está. `isOwn: false`: un rival de esta temporada, que escribió la ingesta de otro equipo del club en el mismo grupo; elegirlo da **409** y hoy no tiene salida (rebanada 13 del backoffice) |
| `competition.ageCategory` · `gender` · `modality` | Edad, género y modalidad de la competición | Comprobar que son las del equipo. `gender` es una **propuesta**: se deduce de si el nombre dice `FEMENINO`, y en el paso 2 se confirma o se corrige |
| `identityMatches` | `true` si las tres de arriba coinciden con las del equipo | En `false`, **el paso 2 dará 409**. O la URL no es de este equipo, o el equipo se creó con algo mal |
| `ageCategoryChecked` | `false` si la edad **no se ha podido comprobar** | Pasa cuando la competición es nueva y su nombre no dice edad (*"TERCERA FEDERACIÓN RFEF"*): entonces se usa la del equipo y `identityMatches` sale `true` sin saberlo. **Compruébalo tú**: si no es su edad, la competición se crea mal y todos los rivales la heredan (A-12·H-75) |
| `season.label` · `season.exists` | La temporada que dice la federación, y si ya está en la base | En `false`, el paso 2 **la creará**. Su `label` es lo que se manda como `seasonLabel` |
| `competition.alreadyRegistered` | `true` si ese grupo ya está dado de alta en esa temporada | Avisa de que ese grupo ya existe. Puede ser normal (otro equipo del club en el mismo grupo) o un enganche repetido |

**Paso 2 — confirmar.** Se vuelve a mandar la URL (el paso 1 no guardó nada), con lo que has comprobado:

```sh
curl -s -i -X POST http://atleti.localhost:8080/v1/teams/$TEAM/federation-link \
  -H 'Content-Type: application/json' \
  -d "{\"federationCalendarUrl\":\"$URL\",\"ownTeamFederationId\":\"3349086\",\"gender\":\"masculino\",\"seasonLabel\":\"2025/26\"}"
```

| Campo | ¿Obligatorio? | Qué va |
|---|---|---|
| `federationCalendarUrl` | **sí** | La misma URL del paso 1 |
| `ownTeamFederationId` | **sí** | El `federationTeamId` de tu equipo en `teams[]`. Si no está en esa lista, **409** |
| `gender` | **sí** | El `competition.gender` del paso 1, o el corregido |
| `seasonLabel` | solo si `season.exists` era `false` | El `season.label` del paso 1 |

**El `202` ya deja una fila en `ingestion_runs`** (`D-96`), con `outcome: accepted`; su id es el `jobId` de
la respuesta. Cuando la ingesta termina, actualiza esa misma fila, no crea otra. Para ver cómo va:

```sh
curl -s "http://atleti.localhost:8080/v1/ingestion-runs?competitionId=<el competitionId del 202>" | jq
```

**El código se apunta en la inscripción de esa competición, no en el equipo** (`D-101`). La temporada siguiente
el mismo equipo se engancha con el código que tenga entonces: la federación cambia la letra de un número a
otro, y tu «Juvenil A» puede ser otro número cada año.

**Los rivales, en cambio, son de una temporada** (`D-104`): cada temporada la ingesta crea sus propias filas
de rival, con la letra y el código de ese año, y un rival del año pasado con tu código no bloquea el enganche.

**Los errores del enganche:**

| Caso | Código | `code` |
|---|---|---|
| URL que no es de la federación **del club** | **400** | `UNREADABLE_FEDERATION_URL` |
| La temporada es nueva y la federación no publica su nombre | **400** | `SEASON_LABEL_UNAVAILABLE` |
| Equipo inexistente | **404** | `TEAM_NOT_FOUND` |
| El equipo ya está enganchado **en esa competición**, con otro código | **409** | `ALREADY_LINKED_TO_FEDERATION` |
| Ese código ya es de un rival **de esa temporada**, o de otro equipo tuyo en esa competición | **409** | `FEDERATION_TEAM_ID_TAKEN` |
| Ese código no es de ningún equipo del calendario | **409** | `OWN_TEAM_NOT_IN_CALENDAR` |
| La competición dice otra edad, género o modalidad | **409** | `COMPETITION_IDENTITY_MISMATCH` |
| El club es de una federación que todavía no se puede sincronizar (FCF, `D-95`) | **501** | `FEDERATION_ADAPTER_MISSING` |
| La federación no responde | **504** | `FEDERATION_UNREACHABLE` |
| La federación responde mal, con error, o sin calendario | **502** | `FEDERATION_*` |

**`FEDERATION_TEAM_ID_TAKEN` es el 409 más probable si ya ha pasado alguna ingesta.** La ingesta no crea
equipos del club (`D-66`): si en un calendario encuentra un equipo del club que nadie ha enganchado, lo da
de alta como **rival**, con su código de la federación. Al intentar engancharlo después, ese código ya lo
tiene el rival. La respuesta dice qué equipo lo tiene, para resolverlo con `/ownership` cuando exista
(`D-20`); unir las dos filas en una está sin diseñar (§9.5). Por eso conviene **enganchar los equipos antes
de la primera ingesta**.

**Hay dos códigos para los fallos de la federación** porque piden cosas distintas: **504** es «la RFFM no
contesta» (reintentar más tarde) y **502** es «contesta algo que no entendemos» (puede haber cambiado su
formato). El enganche es la única ruta que espera a la federación dentro de la propia petición. Antes de F10
todos estos casos salían como un 500 (`A-6`/H-15).

### 4.2 La ingesta

**Una ingesta es una pasada que descarga de la federación los datos de las competiciones del club** —
calendario y resultados, clasificaciones y goleadores— y los escribe en la base. Normalmente no la lanza
nadie a mano: la lanza `launchd` tras los partidos del fin de semana con el comando `ingest` ([§6.4](#ingest),
[§6.5](#ingesta-programada)), que se salta lo sincronizado hace menos de 6 h.

Este endpoint es **el disparador manual**, el botón de *"sincroniza ahora"*: **no** respeta esas 6 h, porque
quien lo pulsa quiere los datos ya. Solo recorre competiciones que existan, así que antes hay que haber
enganchado algún equipo ([§4.1](#enganche)).

```sh
# Una competición: síncrona, 200, con el resultado dentro
curl -s -X POST http://atleti.localhost:8080/v1/ingestion-runs \
  -H 'Content-Type: application/json' -d '{"competitionIds":["<uuid>"]}' | jq

# La temporada vigente entera: 202, y dice qué ha aceptado
curl -s -i -X POST http://atleti.localhost:8080/v1/ingestion-runs \
  -H 'Content-Type: application/json' -d '{}'

# Qué pasó: las últimas pasadas de una competición, de la más reciente hacia atrás, de 5 en 5
curl -s "http://atleti.localhost:8080/v1/ingestion-runs?competitionId=<uuid>&perPage=5" | jq

# Lo que hay que revisar de toda una temporada: las fallidas y las que tienen avisos (R14, D-174 a D-176)
curl -s "http://atleti.localhost:8080/v1/ingestion-runs?seasonId=<uuid>&outcome=review" | jq
```

**El `GET` va por competición o por temporada, y paginado** (R14.6, `D-174`): `?competitionId=` o `?seasonId=`
(al menos uno), `?outcome=` (`review`, `failed`, `warning`, `succeeded`, `accepted`), `?order=asc` para empezar por
la más antigua, y `?page=`/`?perPage=` (25 por omisión, 100 como mucho). Llega en el sobre
`{ data, page, perPage, total }`, y cada pasada trae su `status` y, si falló o tiene avisos, su `message` y su
`advice` en castellano, sacados de la tabla común de mensajes (`D-175`, `D-176`).

**Qué se recorre lo decide el cuerpo del `POST`**, que tiene dos campos, los dos opcionales:

| Cuerpo | Recorre | Respuesta |
|---|---|---|
| `{}` | Todas las competiciones de la **temporada vigente** | **202** con la lista de lo aceptado |
| `{"seasonId":"<uuid>"}` | Todas las de **esa** temporada, aunque no sea la vigente. Si no existe, **404**: no cae a la vigente | **202** |
| `{"competitionIds":["<uuid>"]}` | **Solo esa** competición, y espera a que termine | **200** con la pasada hecha |
| `{"competitionIds":["<a>","<b>"]}` | Solo esas, sin mirar de qué temporada son | **202** |

- **Si van los dos campos, gana `competitionIds`**, por ser más concreto.
- **200 o 202 depende de lo que se pide, no de los datos.** Con `{}` sale 202 aunque el club tenga una sola
  competición (`D-88`): así quien llama sabe qué respuesta le llega sin saber cuántas competiciones hay.
- **`competitionIds` vacía es 400**, no *"todas"*. Para la temporada entera, se omite el campo.
- **Un campo mal escrito no da error, se ignora.** `{"competitionId":"…"}` (en singular) se lee como `{}` y
  recorre la temporada entera con un 202. Si esperabas un 200 y llega un 202, revisa el nombre.
- **El cuerpo no se puede omitir**: un `POST` sin cuerpo da **400**, porque el código generado a partir del
  *spec* lo lee siempre (`D-65`). Para «todo», `{}`.
- **Las pasadas que fallan también quedan registradas**: el `POST` da **502** y el `GET` enseña la fila con
  su `outcome` y su motivo, con el `sqlState` y la restricción si el fallo vino de Postgres (`D-85`).

<a id="temporadas"></a>
### 4.3 Las temporadas

**Las temporadas del club, de la más reciente a la más antigua.** Es lo que usa el selector de temporada de la
portada del backoffice (rebanada 1).

```sh
curl -s http://atleti.localhost:8080/v1/seasons | jq                        # sin las archivadas
curl -s "http://atleti.localhost:8080/v1/seasons?includeArchived=true" | jq  # con ellas
```

- **`isCurrent: true` marca la temporada en curso**: la que contiene el día de hoy, del 1 de julio al 30 de
  junio, contado en hora de Madrid (`D-103`). **Puede no haber ninguna**: en julio, antes de crear la del año,
  o si la siguiente se creó por adelantado, que no está en curso hasta su 1 de julio.
- `startDate` y `endDate` son días sin hora (`2026-07-01`), y salen de la etiqueta.
- **`archivedAt` no viene si la temporada no está archivada**: el campo falta, no llega como `null`.
- **`federationSeasonId` tampoco viene si la temporada no tiene código de la federación** (`D-106`): el club la
  crea en la web solo con su etiqueta, y el primer enganche se lo pone. Mientras no lo tenga, **la ingesta no
  puede sincronizar sus competiciones** —no debería tener ninguna, porque solo nacen en un enganche—, y si
  alguna lo intenta, la pasada falla con `seasonWithoutFederationCode` en el motivo, sin llamar a la federación.

**Dar de alta una temporada** (rebanada 2): basta la etiqueta. Es lo que hace el formulario de alta de equipo del
backoffice, con «Crear nueva temporada».

```sh
curl -s -X POST http://atleti.localhost:8080/v1/seasons \
     -H 'Content-Type: application/json' -d '{"label": "2027/28"}' | jq
```

- **201** con la temporada, **sin `federationSeasonId`**: se lo pone el primer enganche (`D-106`). Se puede mandar
  también, para semillas y pruebas.
- **409 `SEASON_ALREADY_EXISTS`** si ya hay una con esa etiqueta —**también archivada**, aunque no salga en la
  lista— o con ese código. El `detail` dice cuál de los dos: `label: ya hay una temporada con '2027/28'`.
- **422 `INVALID_VALUE`** si la etiqueta no es una temporada: `2027-28` o `2027/29`. Las dos las rechaza el
  Dominio: el servidor no aplica el `pattern` del catálogo, que es para la web.

<a id="competiciones"></a>
### 4.4 Las competiciones

**Las competiciones del club, con cuatro filtros que se suman.** Es lo que usa la portada del backoffice para
poner nombre a la competición de cada equipo (rebanada 1).

```sh
curl -s http://atleti.localhost:8080/v1/competitions | jq                         # todas, de todas las temporadas
curl -s "http://atleti.localhost:8080/v1/competitions?seasonId=<uuid>" | jq       # las de una temporada
curl -s "http://atleti.localhost:8080/v1/competitions?ageCategory=cadete&gender=femenino" | jq
```

| Filtro | Valores |
|---|---|
| `seasonId` | El `id` de una temporada (`GET /v1/seasons`). Si no es un UUID, **400**; si no es de ninguna temporada, lista vacía |
| `modality` | `futbol_11`, `futbol_7`, `futbol_5`, `futbol_sala`, `futbol_playa` |
| `ageCategory` | `prebenjamin`, `benjamin`, `alevin`, `infantil`, `cadete`, `juvenil`, `senior` |
| `gender` | `masculino`, `femenino`, `mixto` |

- Salen ordenadas por categoría y grupo.

**Cada competición dice cómo va su ingesta** (`D-89`, con su enmienda del 2026-10-18). Se calcula al pedirla, a
partir del registro de pasadas (`/v1/ingestion-runs`):

| `ingestionHealth` | En la portada | Cuándo |
|---|---|---|
| `failing` | Con fallos | Hay una pasada pedida y **lleva 15 minutos sin acabar ninguna pasada del club**: se da por perdida |
| `pending` | En marcha | Hay una pasada pedida, y las del club van acabando |
| `failing` | Con fallos | La última pasada de **alguna** de las tres clases (calendario, clasificación, goleadores) falló |
| `never` | Sin datos todavía | El calendario nunca se ha sincronizado bien |
| `stale` | Desactualizada | La última sincronización buena es de hace **más** de una semana |
| `ok` | Al día | El resto |

- Se mira en ese orden, de arriba abajo, y gana el primero que se cumple.
- **`previousIngestionHealth` solo viene con `pending`**: dice cómo estaba antes de la pasada en marcha, para no
  perder un fallo anterior («La anterior tuvo fallos»).
- `lastSyncedAt` es la última sincronización **buena**; `lastIngestionAt`, cuándo acabó la última pasada, **bien
  o mal**. Si son distintas, la última falló.

**Una competición, y corregirla** (rebanada 9). La misma respuesta que en la lista, estado de la ingesta incluido:

```sh
curl -s http://atleti.localhost:8080/v1/competitions/<uuid> | jq
curl -s -X PATCH http://atleti.localhost:8080/v1/competitions/<uuid> \
  -H 'Content-Type: application/json' -d '{"divisionLabel":"Primera Infantil","groupLabel":"Grupo 12"}' | jq
```

| Campo del `PATCH` | Cuándo se puede cambiar |
|---|---|
| `divisionLabel`, `groupLabel` | **Siempre**: solo se leen, y la ingesta no los vuelve a escribir (§3.7). Vacíos, **422** `INVALID_VALUE` |
| `ageCategory`, `gender`, `federationCompetitionId`, `federationGroupId` | **Solo si aún no se ha sincronizado** (`lastSyncedAt` vacío). Después, **409** `NOT_EDITABLE_AFTER_SYNC` (`D-22`, `D-58`, `D-151`); reenviar el valor que ya tiene no es un cambio |

- `{}` es **400** `EMPTY_PATCH`; una competición que no es del club, **404** `COMPETITION_NOT_FOUND`.

**Los tramos de sanción por amarillas** (rebanada 9, `D-10`, `D-50`, `D-51`). Se mandan los **umbrales** y el
servidor saca los tramos: `[5, 10, 13, 16]` son 0-5, 6-10, 11-13 y 14-16.

```sh
curl -s "http://atleti.localhost:8080/v1/sanction-brackets?competitionId=<uuid>" | jq
curl -s -X PUT "http://atleti.localhost:8080/v1/sanction-brackets?competitionId=<uuid>" \
  -H 'Content-Type: application/json' -d '{"thresholds":[5,10,13,16]}' | jq
```

- **`PUT` sustituye el conjunto entero**; `{"thresholds":[]}` los borra. Repetirlo deja lo mismo.
- Sin tramos, **lista vacía**: esa competición no sanciona por acumulación.
- Umbrales que no son mayores que 0 de menor a mayor: **422** `INVALID_VALUE`, con `thresholds: …`.
- **Vale hacia atrás**: las amarillas pendientes (R10) se cuentan con los tramos de hoy.

<a id="equipos-de-la-temporada"></a>
### 4.5 Los equipos de una temporada

**Los equipos del club en una temporada, cada uno con las competiciones en las que juega** (`D-102`). Es la
lista de la portada del backoffice (rebanada 1); el nombre y el estado de cada competición salen de §4.4.

```sh
curl -s http://atleti.localhost:8080/v1/seasons/<id de la temporada>/registrations | jq
```

- **Un elemento por equipo**: `team` (el equipo, igual que en cualquier otra respuesta), `seasonId` y
  `competitions`, una lista con el `competitionId` y el código del equipo en la federación
  (`federationTeamId`) de cada una.
- **Cada competición trae `summary`, cómo le va al equipo en ella** (`D-113`, rebanada 5): `position` y `form` (la
  racha, las últimas 5 jornadas con el descanso como una más, `D-114`) de la última clasificación; `lastMatch` y
  `nextMatch`, con la forma de `/matches` (el próximo puede ser el descanso, el partido contra el ficticio); y
  `nextOpponentPosition`, el puesto del rival en la última clasificación. **La última clasificación** es la de la
  jornada más alta que tiene tabla. Sin clasificación, sin partidos jugados o con todo jugado, la parte que falta
  sale nula (y la racha, vacía).
- **Si la jornada del último partido aún no tiene clasificación** (el acta llegó antes que la tabla, `D-143`), cada
  lado de `lastMatch` lleva su fila de la última clasificación, la de `positionRoundNumber` (`D-149`).
- **Un equipo inscrito sin competición todavía** (el estado de junio) sale con `competitions` vacía.
- Solo equipos **propios**. Ordenados por categoría, de menor a mayor edad, y por letra.
- `team.clubName` es el **nombre corto** del club, y `team.displayName`, «nombre corto + categoría + letra»
  (`Celtic Cadete B`).
- Una temporada que no existe da **404**; un `id` que no es un UUID, **400**.

**Y un solo equipo en una temporada** (rebanada 4): la ficha del equipo del backoffice. La misma forma que un
elemento de la lista.

```sh
curl -s http://atleti.localhost:8080/v1/teams/<id del equipo>/registrations/<id de la temporada> | jq
```

- **404 con tres códigos**: `TEAM_NOT_FOUND` si el equipo no está en el club, `SEASON_NOT_FOUND` si la temporada
  no existe, y **`TEAM_NOT_REGISTERED` si los dos existen pero el equipo no juega esa temporada** (un rival
  nunca lo está). **400 `INVALID_UUID`** si uno de los dos no es un UUID.

<a id="alta-de-equipo"></a>
### 4.6 El alta de un equipo

**Un equipo del club, inscrito en una temporada** (`D-66`, `D-68`). Es el formulario de alta del backoffice
(rebanada 2). No lleva ningún dato de la federación: se engancha después ([§4.1](#enganche)).

```sh
curl -s -X POST http://atleti.localhost:8080/v1/teams -H 'Content-Type: application/json' \
     -d '{"category": "alevin", "letter": "A", "gender": "masculino", "modality": "futbol_7",
          "seasonId": "<id de la temporada>"}' | jq
```

- **201** con el equipo nuevo, ya inscrito en esa temporada, sin competición.
- **Si el equipo ya existe, lo inscribe y responde 200** (`D-107`): «el mismo» es uno propio con la misma
  categoría, letra, género y modalidad. El «Alevín A» de este año y el del que viene son el mismo equipo; lo
  que cambia es su inscripción. **Sin letra es otro equipo**, no «cualquiera».
- **409 `TEAM_ALREADY_REGISTERED`** si ya estaba inscrito en esa temporada.
- **404 `SEASON_NOT_FOUND`** si la temporada no existe; **400** si `seasonId` no es un UUID; **422** si la letra
  solo tiene espacios.

**Y para leer uno, propio o rival** (rebanada 3): la pantalla del enganche del backoffice lo usa para saber qué
equipo sincroniza.

```sh
curl -s http://atleti.localhost:8080/v1/teams/<id del equipo> | jq
```

- **200** con el equipo. `clubName` y `displayName` salen del club **propio o del rival**, según quién sea: «Celtic
  Alevín A», «U.D. ARROYOFRESNO Cadete A». Un rival lleva además su club, su temporada y su código; los campos
  nulos no salen (LLD-B §3.8).
- **404 `TEAM_NOT_FOUND`** si no está en el club; **400 `INVALID_UUID`** si el id no es un UUID.


<a id="jornadas"></a>
### 4.7 Las jornadas de una competición y su clasificación

**Las jornadas, por número, y cuál está en curso** (rebanada 4): la ficha del equipo del backoffice saca de ahí la
posición, y la pantalla de jornada y clasificación, su selector.

```sh
curl -s "http://atleti.localhost:8080/v1/rounds?competitionId=<id de la competición>" | jq
curl -s http://atleti.localhost:8080/v1/rounds/<id de la jornada> | jq
```

- **`startDate` y `endDate` son días** (`2025-10-11`), sacados de las fechas de sus partidos (`D-81`).
- **`isCurrent` se calcula al leer**: es la jornada de esa competición con la fecha de fin más próxima que aún no ha
  pasado, contando el día en Madrid. Entre dos jornadas, la próxima; **ninguna** si la competición ya terminó.
- **404 `COMPETITION_NOT_FOUND`** si la competición no existe, y **`ROUND_NOT_FOUND`** si la jornada no existe.
  **400 `BAD_REQUEST`** sin `competitionId`, e **`INVALID_UUID`** si un id no es un UUID.

**Y la clasificación de una jornada** (`D-34`): por puesto, cada fila con su equipo y su racha.

```sh
curl -s "http://atleti.localhost:8080/v1/standings?roundId=<id de la jornada>" | jq
```

- **La fila es la guardada** por la ingesta, de la federación o calculada (`D-15`), con el puesto anterior
  (`previousPosition`, nulo en la primera jornada o en la primera tras un alta tardía).
- **`team`** dice el equipo con los nombres de **su** club, el propio o el rival: `displayName` (corto + categoría +
  letra), `shortDisplayName` (corto + letra) y `nameWithLetter` (nombre + letra, `D-111`).
- **`form`, la racha, no se guarda**: se calcula de los partidos hasta esa jornada, los últimos cinco jugados, del
  más reciente al más antiguo, cada uno con su jornada y `victoria`, `empate` o `derrota`.
- **Una jornada sin tabla todavía** (sin jugar, o sin ingerir) da la lista vacía. **404 `ROUND_NOT_FOUND`** si la
  jornada no existe; **400 `BAD_REQUEST`** sin `roundId`, e **`INVALID_UUID`** si no es un UUID.

<a id="partidos"></a>
### 4.8 Los partidos

**Los partidos de una jornada, de una competición o de un equipo**, paginados y en orden de calendario (rebanada 4):
la pestaña Resultados del backoffice pide los de un equipo en una temporada, y la pantalla de jornada, los de una
jornada.

```sh
curl -s "http://atleti.localhost:8080/v1/matches?teamId=<id del equipo>&seasonId=<id de la temporada>" | jq
curl -s "http://atleti.localhost:8080/v1/matches?roundId=<id de la jornada>" | jq
```

- **Hace falta un ámbito**: `roundId`, `competitionId` o `teamId` (de local o de visitante); si vienen varios, se
  suman. `seasonId` solo acota. Sin ámbito, **400 `MISSING_SCOPE`**.
- **En orden de calendario**: por fecha, y dentro del día por hora, con las horas sin fijar al final; `order=desc`,
  al revés. `status` filtra por estado.
- **Paginado**: `page` (desde 1) y `perPage` (de 1 a 100, 25 si no viene); la respuesta lleva `page`, `perPage`,
  `total` (todos los que cumplen el filtro) y `data`. Fuera de rango, **400 `BAD_REQUEST`**.
- **Cada partido**: su jornada (`roundNumber`), la fecha como día y la hora como `HH:MM` (sin ella si la Federación no
  la ha fijado), el estado, el campo y el código del acta.
- **Cada lado** (`home`, `away`): el equipo, con los nombres de su club como en la clasificación, su marcador (sin él
  si no se ha jugado) y **`standing`, su fila de la clasificación de esa jornada** (`D-112`): puesto, el puesto
  anterior (con el que llegó al partido; sin él en la jornada 1), J, G, E, P, goles y puntos. **Si la jornada no tiene tabla, `standing` no viene** (los nulos no viajan, LLD-B §3.8).
- **404 con el código de su ámbito**: `ROUND_NOT_FOUND`, `COMPETITION_NOT_FOUND`, `TEAM_NOT_FOUND` o
  `SEASON_NOT_FOUND`; **400 `INVALID_UUID`** si un id no es un UUID.
---

## 5. Los tests

```sh
REQUIRE_DB=1 swift test                 # 1670 tests (1667 corren; los 3 canarios, omitidos), ~1 min — la forma recomendada
swift test                              # igual, pero se SALTA los de BD si Docker está parado
swift test --filter DomainTests         # nivel 1 · sin Docker
swift test --filter ApplicationTests    # nivel 2 · sin Docker
swift test --filter FederationTests     # nivel 1 · federación, sin red
swift test --filter PersistenceTests    # nivel 3 · Postgres
swift test --filter APITests            # nivel 4 · Postgres
swift test --no-parallel --disable-xctest                 # para LEER la salida
HTTP_TRACE=1 swift test --filter APITests --no-parallel   # los cuerpos HTTP
LOG_LEVEL=debug swift test --filter PersistenceTests      # el SQL de Fluent
KEEP_TEST_DATA=1 swift test --filter ClubUpdateTests      # conserva los schemas
```

> ⚠️ **Usa `REQUIRE_DB=1`, no `swift test` a secas** (`A-7`/H-07). Sin la variable, si Docker está parado,
> los tests que usan la base **se saltan sin avisar**: la salida dice lo mismo y cuenta los mismos tests que
> una pasada completa. Solo se nota en el tiempo: **23 s frente a 0,002 s**. Saltarlos está bien para ir
> rápido mientras programas; para saber si algo está roto, usa la variable.

**Los tests de cada fase** (Plan §9). Las comillas simples **hacen falta**: sin ellas, `zsh` interpreta el
`|` como una tubería.

| Fase | Filtro | Docker |
|---|---|---|
| F3 · política de *upsert* | `'UpsertPolicyTests\|KickoffTests\|KickoffMergeTests\|MatchResultTests'` | no |
| F4 · cadena de emparejamiento | `'MatchingChainTests\|NormalizedNameTests'` | no |
| F5 · entidades de la ingesta | `'RoundTests\|OpponentClubTests\|TeamTests\|MatchTests\|IngestionRunTests'` | no |
| F5 · la pasada, con dobles | `IngestCalendarTests` | no |
| F5 · las tablas y la pasada real | `'IngestionPersistenceTests\|CalendarIngestionEndToEndTests'` | **sí** |
| F6 · el recorrido y sus argumentos | `'IngestClubCalendars\|IngestArguments'` | no |
| F6 · el recorrido por tenant · los endpoints | `TenantTraversal` · `IngestionEndpoint` | **sí** |
| F6-ter · el freno del recorrido | `IngestTraversalStop` | no |
| F7 · la fila, el cálculo y la PREV | `'StandingRowTests\|StandingTable\|StandingPrevious'` | no |
| F7 · parser · plan · pasada | `RFFMStandingsParser` · `StandingsSyncPlan` · `IngestStandingsTests` | no |
| F7 · la tabla · los dos volcados | `StandingPersistence` · `StandingIngestionEndToEnd` | **sí** |
| F8 · el goleador y su clave de *upsert* | `LeagueScorerTests` | no |
| F8 · parser · pasada | `RFFMScorersParser` · `IngestScorersTests` | no |
| F8 · la tabla, el `UNIQUE` y la retirada | `LeagueScorerPersistence` | **sí** |
| F8 · que el `CHECK` de un enumerado siga vivo | `MigrationIntegrity` | **sí** |
| F10 · el Dominio del enganche | `'TeamRegistrationTests\|GenderProposal'` | no |
| F10 · la cascada y el `/preview`, con dobles | `'FederationLinkTests\|FederationLinkPreview'` | no |
| F10 · la inscripción y sus invariantes en el esquema | `TeamRegistrationPersistence` | **sí** |
| F10 · las dos puertas en HTTP · los enumerados espejo | `FederationLinkEndpoint` · `ContractEnum` | **sí** |
| F10-ter · el identificador en minúscula | `IdentifierText` | no |
| Backoffice R3 · `getTeam` y quién tiene cada código en el `/preview`, con dobles | `'GetTeamTests\|FederationLinkPreview'` | no |
| Backoffice R3 · `getTeam` en HTTP | `TeamReadEndpoint` | **sí** |
| Backoffice R4 · la jornada en curso y la racha, en el Dominio | `'RoundTests\|FormTests'` | no |
| Backoffice R4 · los cuatro casos de uso, con dobles | `'GetTeamRegistration\|RoundQueries\|GetStanding\|ListMatches'` | no |
| Backoffice R4 · las lecturas nuevas (jornada por id, partidos por jornada y equipo, filas de varias jornadas) | `IngestionPersistenceTests` | **sí** |
| Backoffice R4 · las cinco operaciones en HTTP | `'SeasonRegistrationEndpoint\|RoundEndpoint\|StandingEndpoint\|MatchEndpoint'` | **sí** |

> **`--filter` busca por los nombres en Swift** (el tipo de la *suite* y la función del `@Test`), como
> expresión regular. Eso tiene tres consecuencias:
>
> - **Trae más de lo que parece**: `Standing` encuentra 75 tests y `Scorer` 58, frente a los 31 y 23 de los
>   filtros de la tabla. `Season` también coge `SeasonLabel`.
> - **No busca en la descripción del `@Test`**: `--filter reconoce` da 0 tests aunque esa palabra aparezca en
>   seis descripciones. Para buscar por descripción, `grep` en `Tests/`.
> - **Pásalo con `REQUIRE_DB=1`**, o parecerá que el filtro trae la mitad.

**Los tests no tocan tus datos.** Usan la base `tfm_test`, que crean ellos, y borran su *schema* al
terminar. Si una pasada anterior se cortó a medias, `swift test` limpia lo que quedó al arrancar. Con
`KEEP_TEST_DATA=1` los datos se conservan y se pueden mirar en TablePlus sobre `tfm_test`. Es más práctico
que un *breakpoint*, que en un test de integración te deja delante de **una transacción sin confirmar**.

> ⚠️ **`KEEP_TEST_DATA=1`, solo con un test o con una *suite* que no repita club** (`A-15`·H-88). Los datos
> conservados siguen ahí **para el test siguiente de la misma pasada**, y las *suites* que reutilizan su club
> entre tests chocan con lo que dejó el anterior (`23505 … uq:seasons.label`). Con todos los tests salen
> **42 fallos que no son del código**. Para investigar un fallo, filtra hasta ese test.

```sh
docker compose exec db psql -U tfm -d tfm_test -c '\dn'   # lo que dejan los tests
```

### 5.1 El canario — **no** corre con `swift test`

```sh
FEDERATION_LIVE=1 swift test --filter RFFMCanaryTests
```

Es la única prueba que **se conecta a internet**, y por eso va aparte. Los tests normales usan respuestas de
la federación guardadas en ficheros, y contestan «¿he roto yo el parser?». El canario consulta la web real y
contesta «¿ha cambiado la federación?». Si fuera dentro de `swift test`, un fallo podría deberse simplemente a
que la RFFM está caída.

**Son tres tests**, uno por cada cosa que lee la ingesta: calendario, clasificación y goleadores (estos dos
desde `A-15`·H-86). **No compara con una respuesta guardada**, porque el calendario cambia cada semana. Pasa
nuestro parser por la respuesta real, comprueba que no falla y que se cumplen reglas que solo se romperían
si la federación cambia algo: posiciones de 1 a N, ganados + empatados + perdidos = jugados, la competición
que devuelve `/api/standings` es la pedida, y los goles bajan al bajar en la tabla de goleadores. **Puede
dar cuatro resultados, y solo uno pide trabajo:**

| Lo que sale | ¿Hay que hacer algo? |
|---|---|
| *"No se pudo hablar con la RFFM"* · *"Respondió 500"* | no |
| *"La coordenada no designa nada"*: la competición pedida vino vacía | **repetirlo primero**: la RFFM a veces devuelve vacíos pasajeros en clasificación y goleadores (H-61, 2 de 5 pasadas el 2026-10-03). Si se repite, probar con otra competición por variable |
| **⚠️ El parser falla con la respuesta real** | **sí**: guardar una respuesta nueva, revisar el anexo de la RFFM, y solo entonces cambiar el parser |

**Solo hace falta `FEDERATION_LIVE=1`.** Las otras seis variables eligen qué competición consultar. Por defecto
es la misma de las respuestas guardadas, para que el canario y los tests normales hablen de lo mismo; es de
una temporada pasada, así que sigue funcionando, pero ya no refleja la actual:

| Variable | Por defecto |
|---|---|
| `FEDERATION_LIVE_SEASON` | `21` |
| `FEDERATION_LIVE_COMPETITION` | `24037548` |
| `FEDERATION_LIVE_GROUP` | `24037549` |
| `FEDERATION_LIVE_MODALITY` | `futbol_11` — es el `tipojuego` de la URL |
| `FEDERATION_LIVE_NAME` | `PRIMERA DIVISION AUTONOMICA CADETE` |
| `FEDERATION_LIVE_ROUND` | `30` — la jornada de la clasificación, la del volcado de F7 |

Si la modalidad no existe, **falla y dice cuáles valen**, en vez de usar `futbol_11` sin avisar: el canario
daría verde mirando otra modalidad.

> **El filtro es `RFFMCanaryTests`, el nombre del tipo.** Con `--filter FederationCanary`, que es la
> descripción de la *suite*, no encuentra nada y da `0 tests … passed`, que **parece un verde**.

### 5.2 La comprobación de mutación — `Tools/Mutate`

```sh
swift build -c release --package-path Tools/Mutate
Tools/Mutate/.build/release/mutate Tools/Mutate/Catalogs/A-13.json --dry-run   # ¿casan los cambios?
Tools/Mutate/.build/release/mutate Tools/Mutate/Catalogs/A-13.json             # 6 mutaciones, 6 cazadas
swift test --package-path Tools/Mutate                                         # los tests del guion
```

Cambia a propósito una línea del código y comprueba que algún test falla. Si ninguno falla, esa línea no
está probada de verdad. Cada lista de cambios es un **catálogo** en `Tools/Mutate/Catalogs/`, y un resultado
de mutación se cita siempre con el suyo (`A-15`·H-52). Las mutaciones que tocan la base de datos necesitan
Docker. El resumen se guarda en `.build/mutation-reports/`. Las reglas, el formato del catálogo y los cuatro
resultados posibles (cazada, sobrevive, equivalente, **inválida**) están en [su README](./Tools/Mutate/README.md).

### 5.3 El censo del contrato — `Tools/Census`

**Cuenta lo que el servidor promete en su catálogo y ningún test nombra**: códigos de error y campos de las
respuestas. Lo que se acepta sin test va apuntado, con su motivo, en `Tools/Census/known-gaps.json`.

```sh
swift build --package-path Tools/Census
Tools/Census/.build/debug/census          # códigos Problem y campos del contrato sin test que los nombre
swift test --package-path Tools/Census    # los tests del censo
```

**Pásalo al añadir un endpoint.** Busca en el *spec* los códigos de error y los campos que ningún test
menciona, y sale con `1` si aparece alguno nuevo, o si alguno de los apuntados en
`Tools/Census/known-gaps.json` ya tiene test. **También sale con `1` si el servidor emite un código de error que
no está en la lista del catálogo** (`ProblemCode`, en `openapi.yaml`): se añade allí. **Que un test mencione algo no significa que lo compruebe**
(H-47): el censo encuentra huecos, pero no garantiza cobertura; para eso está la mutación. El método y sus
límites, en [su README](./Tools/Census/README.md).

### 5.4 Las dos herramientas son paquetes aparte, y Xcode las enseña cerradas

`Tools/Mutate` y `Tools/Census` tienen **cada una su propio `Package.swift`**, separado del servidor, por dos
motivos:

- **Sus tests no se mezclan con los del servidor.** El recuento de §0 es solo del servidor; los de las
  herramientas se pasan con `swift test --package-path Tools/…`.
- **El censo usa una librería para leer el catálogo (Yams)** que el servidor no necesita.

**Al abrir `backend/Package.swift` en Xcode, salen cerradas**: Xcode trata una carpeta con su propio
`Package.swift` como otro proyecto y no deja navegarla. Para ver su código, **File → Open** sobre
`Tools/Census/Package.swift` o `Tools/Mutate/Package.swift`, y se abren en su propia ventana. Para usarlas
basta la terminal, con los comandos de §5.2 y §5.3. Cuándo se pasan en cada paso, en el
[plan del backoffice §2.5](../docs/Plan%20de%20desarrollo%20backoffice-001.md).

---

## 6. Los comandos

Todos se lanzan con `swift run Run <comando>` y **trabajan siempre sobre `tfm`**, tu base manual; los tenants
de los tests los crean y borran los propios tests. `swift run Run --help` los lista, y
`swift run Run <comando> --help` da los parámetros de cada uno.

| Comando | Para qué | Dónde |
|---|---|---|
| `migrate` · `migrate-tenants` · `provision-tenant` | Crear las tablas y dar de alta clubes | [§6.1](#provision) |
| `seed-competition` | Dar de alta una competición sin equipo: semillas, *scripts* y tests | [§6.2](#seed-competition) |
| `seed-team` | Dar de alta un equipo del club, para engancharlo | [§6.3](#seed-team) |
| `ingest` | La pasada de la federación | [§6.4](#ingest) |
| — (`launchd`) | `ingest` programado en el Mac | [§6.5](#ingesta-programada) |

<a id="provision"></a>

### 6.1 `migrate`, `migrate-tenants` y `provision-tenant` — las tablas y los clubes

```sh
swift run Run migrate --yes                           # lo común: los clubes (public.tenants) y los mensajes de la ingesta
swift run Run migrate-tenants                         # migraciones nuevas a TODOS los clubes
swift run Run migrate-tenants -t atleti               # solo a uno
swift run Run migrate-tenants --revert --yes          # revierte TODOS: pide --yes
swift run Run provision-tenant atleti -f rffm --name "Nombre Largo" --short-name "Corto"
```

- **Cuando una fase añade tablas, vuelve a pasar `migrate-tenants`.** Fluent aplica solo las que faltan.
- **Y `migrate`, cuando añade algo a lo común.** Desde la R14 (R14.5) hay una segunda tabla común,
  `public.ingestion_messages`: la frase en castellano y el qué hacer de cada error y aviso de la ingesta (`D-175`,
  `D-176`), una para todos los clubs. La migración la crea **con sus filas**; cambiar una frase después es un
  `UPDATE` y vale al momento, también para las pasadas antiguas.
- **`--revert` exige `--yes`**: borra las tablas de todos los clubes, con sus datos. Si falla en un club, el
  comando **se para** y dice en cuál (`D-86`); para seguir, se vuelve a lanzar.
- **`--name` no tiene forma corta**: `-n` ya lo usa la librería de comandos (ConsoleKit). `-f` y `-s` sí
  funcionan.
- **`provision-tenant` hace cuatro cosas**: crea el *schema*, registra el club en `public.tenants`, pasa las
  migraciones y escribe la fila del club en `clubs`. Si falta esta última, la API responde
  `500 TENANT_NOT_PROVISIONED`. Se puede repetir sin miedo: no duplica nada.

> ⚠️ **`migrate-tenants` necesita una conexión directa a Postgres, nunca a través de un *pooler*** (§6.4).
> Elige el *schema* de cada club con un `SET` que dura toda la conexión, y un *pooler* en modo transacción
> puede repartir esas órdenes entre conexiones distintas. El resultado no sería un error, sino **tablas
> creadas en el *schema* de otro club**.

> ⚠️ **Dos cosas que no se deben editar nunca, porque fallan sin avisar** (`D-90`):
>
> - **Una migración ya aplicada.** Fluent apunta en `_fluent_migrations` el nombre de cada migración, no su
>   contenido: una base nueva recibiría la versión editada, y un club que ya la tenía, no.
> - **El `CHECK` de un enumerado.** Se genera a partir de `sqlValueList` una sola vez, al migrar. Si añades un
>   caso al `enum`, los *schemas* que ya existen no se enteran: hace falta una migración nueva que rehaga el
>   `CHECK` (`replaceCheckConstraint`). Si no, un club nuevo acepta el valor y uno existente lo rechaza con un
>   error `23514`. Lo encontró F8 y lo vigila `MigrationIntegrityTests`.
>
> Para ver los `CHECK` que hay ahora:
>
> ```sh
> docker exec backend-db-1 psql -U tfm -d tfm \
>   -c "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conname LIKE 'chk_%';"
> ```

<a id="seed-competition"></a>

### 6.2 `seed-competition` — la *entrada* de la ingesta

La ingesta solo recorre temporadas y competiciones que ya existan en la base (`D-16`). La forma normal de
darlas de alta es el enganche ([§4.1](#enganche)). Este comando da de alta **solo la competición, sin
equipo**, y se mantiene para semillas, *scripts* y tests:

```sh
swift run Run seed-competition -t atleti \
  -u "https://www.rffm.es/competicion/calendario?temporada=21&tipojuego=1&competicion=24037548&grupo=24037549" \
  -c cadete -g masculino
```

Muestra los nombres que da la federación para la temporada, la competición y el grupo, y deja preparados el
`ingest` y el `curl` para lanzar la primera ingesta. **Es una herramienta de apoyo, no parte de la API**: el
`POST /v1/competitions` del *spec* es otra cosa. Frente a meter la fila a mano en la base:

- **Se pega la URL entera** en vez de teclear los códigos: un dígito mal no da error, sincroniza otro
  calendario (`D-22`).
- **Los nombres los pone la federación**, no quien teclea.
- **Pasa por las reglas del Dominio**, como el resto del código.
- **Comprueba antes de escribir**: si la URL está incompleta o no lleva a ninguna competición, falla sin
  dejar nada a medias.

**Qué escribe, comparado con el enganche:**

| | Escribe |
|---|---|
| `/preview` ([§4.1](#enganche), paso 1) | **Nada**: consulta a la federación y enseña lo que hay |
| `federation-link` ([§4.1](#enganche), paso 2) | Temporada, competición, **el equipo emparejado y su inscripción**, y encola la primera ingesta |
| `seed-competition` | Temporada y competición. **Nada del equipo** |

> ⚠️ **Para los equipos del club, engancha; no uses esto.** Si la competición entra por aquí y pasa una
> ingesta antes del enganche —y `launchd` la pasa solo—, la ingesta crea al equipo del club **como rival**,
> con su código. Engancharlo después da `409 FEDERATION_TEAM_ID_TAKEN`, y fundir las dos filas está sin
> diseñar (§9.5).

<a id="seed-team"></a>

### 6.3 `seed-team` — el equipo propio, para poder engancharlo

Da de alta un equipo del club. Hace falta para el enganche ([§4.1](#enganche)), que se hace sobre un equipo
que ya existe: crear equipos desde la API (`POST /v1/teams`) le toca al *backoffice*, que todavía no está
hecho.

```sh
swift run Run seed-team -t atleti -c cadete -g masculino -m futbol_11 -l A
```

Los parámetros están explicados en el paso 0 de [§4.1](#enganche).

**El equipo queda como equipo del club, no como rival, y sin emparejar con la federación.** Es el único
estado desde el que se puede enganchar.

**Edad, género y modalidad tienen que estar bien, porque después no se pueden cambiar** (`D-58`). Junto con
la letra, son lo que identifica al equipo. Si alguno está mal, el comando no lo detecta. El error aparece
al enganchar, como un **409**, cuando la competición no coincide con el equipo.

**Comprueba antes de escribir.** Si el club ya tiene un equipo con esa edad, género, modalidad y letra, lo
dice y da su UUID, en vez de crear otro o fallar con un error de base de datos difícil de leer.

**Sin `-l` es un equipo distinto**: el que no lleva letra porque es el único de su edad, género y
modalidad. No significa «cualquier letra»: `cadete` sin letra y `cadete A` son dos equipos.

> **No inscribe al equipo en ninguna temporada** (`D-68`): `team_registrations` queda vacía. Lo hace el
> enganche, porque es el que sabe en qué temporada y competición juega. Mientras tanto, el equipo existe pero
> no aparece en las pantallas que filtran por temporada.

<a id="ingest"></a>

### 6.4 `ingest` — la pasada de la federación

```sh
swift run Run ingest                        # todos los clubes, temporada vigente
swift run Run ingest -t atleti              # un club (o varios: -t "atleti,otro")
swift run Run ingest -c "<uuid>,<uuid>"     # competiciones concretas, en el orden pedido
swift run Run ingest --season <uuid>        # una temporada aunque no sea la vigente
swift run Run ingest --force                # no se salta nada (ver «antirrebote» abajo)
swift run Run ingest --min-interval-hours 24   # cambia las 6 h del antirrebote
swift run Run ingest --fail-if-empty          # un club sin nada que recorrer sale con 1 (lo usa launchd)
```

**Cada competición se sincroniza en tres pasadas**, y cada una deja sus propias filas en `ingestion_runs`:

| `kind` | Qué escribe | Filas por competición |
|---|---|---|
| `calendar` | Jornadas, partidos, equipos y clubes rivales (`Round`, `Match`, `Team`, `OpponentClub`) | **1** |
| `standings` | La clasificación (`StandingRow`): la que publica la federación o, si no la publica, calculada con los resultados (`D-15`) | **una por jornada** que haya que actualizar |
| `scorers` | Los goleadores (`LeagueScorer`) | **1** |

El calendario va primero porque crea los equipos y los partidos que necesitan las otras dos. Como la
clasificación deja una fila por jornada, **una competición dada de alta a mitad de temporada deja muchas
filas en su primera ingesta**. Los goleadores **no siempre se piden**: si la federación del club no los
publica, no hay de dónde sacarlos (`D-48`).

```sh
docker exec backend-db-1 psql -U tfm -d tfm -c "
SELECT kind, outcome, round_id IS NULL AS sin_jornada, league_scorers_retired AS retirados,
       round((extract(epoch from finished_at - started_at))::numeric, 3) AS seg
FROM club_atleti.ingestion_runs ORDER BY finished_at DESC LIMIT 10;"
```

- **Sale con código `1` si algo falló**, que es lo único que ve un programador de tareas (`D-86`). Un fallo en
  una competición **no para las demás**.
- **`round_id` solo lo tienen las filas de clasificación**, y la base de datos lo obliga.
- **El antirrebote**: por defecto, `ingest` se salta las competiciones sincronizadas hace menos de 6 h, para
  no repetir trabajo. Una competición **que nunca se ha sincronizado entra siempre**.
- **Cuántas veces por semana se sincroniza no lo decide el antirrebote**, sino los disparos programados de
  `launchd`: fin de semana y lunes (`D-87`, §5.6, [§6.5](#ingesta-programada)). El código no lo limita; se
  puede comprobar después en `ingestion_runs`.
- **Las pasadas de más de 5 semanas se borran solas** (`D-178`): al terminar cada club, `ingest` quita de
  `ingestion_runs` todas las que empezaron antes, y dice en el *log* cuántas. Los partidos, las clasificaciones y
  los goleadores que trajeron no se tocan. Si el borrado falla, la ingesta no: queda un aviso y se reintenta en el
  disparo siguiente.
- **Sin `--fail-if-empty`, no tener nada que sincronizar no es un fallo**: sale con `0` y un aviso
  (*"nada que recorrer"*), porque es lo normal en un club recién dado de alta. Con el *flag* sale con `1`, y
  así lo lanza `launchd` ([§6.5](#ingesta-programada)): ahí no mira nadie, y una ingesta que no sincroniza
  nada tiene que avisar. Lo que se salta el antirrebote **no** cuenta como «nada»: es un disparo de más, y la
  salida dice cuántas se saltó.

<a id="ingesta-programada"></a>

### 6.5 La ingesta programada en macOS — `launchd`

**Opcional.** Programa `ingest` con `launchd`, el programador de tareas de macOS, para que tu base local vaya
acumulando datos reales sin lanzarla a mano. Por defecto se dispara los **sábados y domingos a las 23:30 y
los lunes a las 08:00**, en hora local (`D-87`; las horas, `DL-3` del
[Plan launchd-001](./Plan%20launchd-001.md)). Si a esa hora el Mac está **dormido**, macOS lo lanza en
uno de sus despertares en segundo plano, que no tienen red; el guion **espera a que vuelva la red** (hasta
12 h) y entonces lanza la ingesta. Si en 12 h no hay red, avisa y no lanza nada. Es para la base local; en producción (Fly.io) se programará de otra forma (§1.6 del plan).

> **Solo macOS.** Como es una utilidad de desarrollo, solo se ha preparado para macOS: `launchd` no existe en
> Linux, y los guiones usan herramientas propias de macOS (`launchctl`, `plutil`, el `mv` de BSD y las
> notificaciones con `osascript`). En Linux, `ingest` funciona igual ([§6.4](#ingest)), pero programarlo
> habría que hacerlo a mano, con `cron` o con un temporizador de `systemd`.

**Antes de montarlo:**

- **Postgres tiene que estar levantado a la hora de los disparos** (`docker compose up -d db`). Si no, el
  disparo falla y avisa.
- **El club tiene que tener equipos enganchados** ([§4.1](#enganche)). Si no, no hay nada que sincronizar y
  cada disparo avisa de ello.
- **Usa la base de `docker compose`** (`localhost:5434`, usuario `tfm`). `launchd` no hereda las variables de
  tu terminal: si tu base es otra, añade las `DB_*` ([§2](#2-ejecución-y-entorno)) en `EnvironmentVariables`
  de la plantilla `Tools/Deploy/ingest.plist`.
- **Decide el nombre del agente** en `launchd`. Es opcional: por defecto se llama `local.tfm.ingest`. Si
  quieres otro (p. ej., `com.<tu-usuario>.tfm.ingest`), ponlo en tu perfil de shell, porque `status`, `run` y
  `uninstall` lo buscan por ese nombre:

  ```sh
  export TFM_AGENT_LABEL=com.<tu-usuario>.tfm.ingest
  ```

  Mejor decidirlo ahora: cambiarlo después obliga a quitar antes el agente con el nombre viejo (ver el aviso
  de abajo).

**Montarlo son dos comandos**, desde `backend/` y en este orden, porque `agent.sh install` se niega si no hay
nada instalado:

```sh
Tools/Deploy/install.sh          # compila e instala; ~3 min la primera vez, ~20 s después
Tools/Deploy/agent.sh install    # da de alta el agente en launchd
Tools/Deploy/agent.sh status     # comprobarlo: disparos programados y binario instalado
```

**Son tres piezas, y ninguna se ejecuta desde el repositorio:**

```
~/Library/LaunchAgents/local.tfm.ingest.plist               ← CUÁNDO   (lo escribe agent.sh install)
        │  launchd, a esa hora, ejecuta…
        ▼
~/Library/Application Support/tfm/current/run-ingest.sh     ← QUÉ PASA EN CADA DISPARO
        │                                                       (lo copia install.sh, del commit)
        ▼
~/Library/Application Support/tfm/current/Run ingest --fail-if-empty
                                                              (lo compila install.sh, del commit)
```

- **`run-ingest.sh` no programa nada**: es el envoltorio. Lanza `ingest`, escribe cada línea en el log con la
  hora y el commit delante y, si el código de salida no es `0`, **avisa**.
- **El binario y el envoltorio se instalan desde un commit, no desde tus ficheros de trabajo** (A-15·H-85).
  `swift build`, `swift test` y `Tools/Mutate` reescriben `.build`; si `launchd` usara `.build/debug/Run`, un
  disparo en mitad de una prueba de mutación ejecutaría contra tu base código roto a propósito. Por eso **lo
  que no está en un commit no se instala**, y cambiar de rama no cambia lo que se ejecuta.

**Los dos guiones**, desde `backend/`:

| Para | Comando |
|---|---|
| **Instalar** o **actualizar** el binario y el envoltorio | `Tools/Deploy/install.sh`: instala **lo último que hay en un commit de tu rama** (lo no commiteado no entra). `install.sh main` o `install.sh <sha>` instala otra rama o un commit concreto |
| **Dar de alta** el agente en `launchd` (una vez, o si cambias la plantilla) | `Tools/Deploy/agent.sh install` |
| **Ver** el estado: disparos, último código de salida, binario, fallos | `Tools/Deploy/agent.sh status` |
| **Disparar ya**, sin esperar a la hora | `Tools/Deploy/agent.sh run` |
| **Quitarlo** (el binario y los logs se quedan) | `Tools/Deploy/agent.sh uninstall` |

**Para que `launchd` ejecute un cambio del código**: commit y `Tools/Deploy/install.sh`. **No hay que volver
a dar de alta el agente**: apunta a `current/`, e `install.sh` cambia ese enlace de una vez. Guarda las cinco
últimas versiones en `releases/`, y volver a una es `install.sh <sha>` (instantáneo si sigue ahí). El guion
**avisa** si instalas desde una rama que no es `main`, o con cambios sin commitear en `Sources/` (que no
entran).

**Regla: una migración que cambia lo que significa una columna se instala el mismo día.** La base se migra con
`swift run Run migrate-tenants` (`serve` no migra nada al arrancar), pero la ingesta de `launchd` sigue con el
binario de `current/`, que no cambia hasta `install.sh`. Mientras tanto, ese binario lee la base nueva con las reglas viejas, y no falla:
escribe mal sin avisar. Pasó el 2026-10-18: `D-101` sacó de `teams` el código de los equipos propios, la base se
migró a las 16:25, y a las 23:30 la ingesta corrió con el binario del 12 de octubre (`f982c9d`). No encontró a
los propios por su código y los creó como rivales. Hubo que limpiarlos a mano el 27 (plan R3, fila de R3.11).
Así que, tras una migración de ese tipo, **commit e `install.sh` antes del siguiente disparo**. Si no da tiempo,
`agent.sh uninstall` hasta instalar.

**Para personalizarlo:**

| Qué | Cómo |
|---|---|
| **Las horas** | Edita `StartCalendarInterval` en `Tools/Deploy/ingest.plist` (`Weekday`: 0 = domingo, 1 = lunes… 6 = sábado) y vuelve a pasar `agent.sh install` |
| **Dónde se instala** (por defecto, `~/Library/Application Support/tfm`) | `TFM_HOME`, puesta igual para `install.sh` y para `agent.sh install` |
| **Dónde van los logs** (por defecto, `~/Library/Logs/tfm`) | `TFM_LOG_DIR`, antes de `agent.sh install` |

> **Si cambias el nombre después de montarlo, quita antes el agente viejo.** Si no, habría dos agentes y cada disparo se
> ejecutaría dos veces. `agent.sh install` lo comprueba: si otro agente ya lanza esta ingesta, se para y
> dice cómo quitarlo (`launchctl bootout gui/<uid>/<nombre-viejo>` y borrar su `.plist`).

#### Dónde mirar

Con las rutas por defecto; si cambiaste `TFM_LOG_DIR` o `TFM_HOME`, en las tuyas.

| Qué | Dónde |
|---|---|
| La salida de cada disparo, con hora y commit | `~/Library/Logs/tfm/ingest.log` |
| **Los fallos, uno por línea con su motivo. No se borra solo** | `~/Library/Logs/tfm/ULTIMO_FALLO` — bórralo cuando lo hayas visto |
| Lo que falle **antes** de que arranque el envoltorio (p. ej., que no exista) | `~/Library/Logs/tfm/launchd.log` — normalmente vacío |
| Lo que escribió cada pasada | `ingestion_runs`, igual que con `ingest` a mano ([§6.4](#ingest)) |
| Qué versión está instalada | `agent.sh status`, o `~/Library/Application Support/tfm/current/VERSION` |

**Cuándo avisa**: solo si el código de salida no es `0`. Entonces sale una **notificación de macOS** («TFM ·
ingesta falló») y una línea en `ULTIMO_FALLO`, las dos con el motivo:

| El motivo dice | Qué pasa | Qué hacer |
|---|---|---|
| *"la base no responde: ¿está Docker parado?"* | Postgres no estaba a la hora del disparo. La pasada se detuvo sin dejar nada a medias (`D-86`) | Levantar Docker; entra en el disparo siguiente, o `agent.sh run` |
| *"<club>: nada que recorrer…"* | **No hay temporada vigente con competiciones**: el disparo no habría acumulado nada (H-59) | Dar de alta la temporada y enganchar los equipos ([§4.1](#enganche)) |
| *"<club>: N competición(es) sincronizada(s), M con fallo…"* | Alguna pasada falló; las demás siguieron (`D-86`) | Su fila de `ingestion_runs` dice cuál y por qué. Un `null` de la RFFM suele ser pasajero (H-61) |
| *"no se pudo ejecutar el binario instalado"* | No hay nada en `current/` | `Tools/Deploy/install.sh` |

> **Lo que no cubre:** el Mac **apagado** a la hora del disparo (está por comprobar si se recupera: `L-L.4`
> del plan), y que nadie mire las notificaciones. Un disparo **de más** no avisa ni repite trabajo: el antirrebote lo salta
> y la línea lo dice (*"N saltada(s) por el antirrebote"*).

---

## 7. El *spec*

`Sources/APIContract/openapi.yaml` — **8.462 líneas, 89 operaciones en 50 rutas y las 21 entidades de §3.2**, más el perfil del jugador (`D-119`) y los refuerzos de la plantilla (`D-128`, la 89).
Es la **fuente de verdad** (`D-25`): de él se generan los tipos y el `APIProtocol` (`D-65`).

```sh
npx @redocly/cli lint Sources/APIContract/openapi.yaml
ls .build/plugins/outputs/backend/APIContract/destination/OpenAPIGenerator/GeneratedSources/
```

**Para añadir un endpoint**: se añade su operación a `filter.operations` en `openapi-generator-config.yaml`
y se compila. **No compilará**, porque falta su método; se implementa y ya compila. Esa lista es exactamente
lo que está entregado de la API (`D-69`), y ese error de compilación es lo que garantiza que el código sigue
al *spec* y no al revés.

- **Los nombres en español de cada lista cerrada también salen del *spec*** (`D-108`, `D-109`): cada lista
  lleva su tabla `x-enum-names`, y al compilar, `EnumNamesTool` los escribe en Swift junto a los tipos
  (`Components.Schemas.TeamCategory.alevin.displayName` es «Alevín»). **Un nombre se cambia en el YAML, nunca en
  Swift.** Si a una lista le falta un nombre, le sobra uno, o no está en `filter.schemas` de
  `openapi-generator-config.yaml` —el generador solo fabrica los tipos que usan las operaciones servidas—, la
  compilación se para y dice cuál. Una lista nueva: su tabla en el YAML y una línea en `filter.schemas`.
- **El generador crea los tipos, pero no valida** (`D-65`): ignora `pattern`, `minLength`, `readOnly`,
  `minProperties`, `default`, `tags` y `security`. Que algo esté en el YAML **no** significa que se compruebe.
- **Los errores se traducen a HTTP en un solo sitio: `ProblemMiddleware`.** También los que se escapan de un
  *handler* (H-40): le llegan envueltos en un `ServerError`, y los desenvuelve. Por eso un tipo de error nuevo
  hay que añadirlo **también** a su lista de desenvoltorio, o se queda en 500. Además traduce lo que pasa
  antes de llegar al *handler*: el club que no existe, la ruta que no existe o un parámetro obligatorio que
  falta.
- **Un *handler* solo atrapa un error si quiere devolverlo como una respuesta del *spec***. Y lo que
  devuelve tiene que ser una de las respuestas que el *spec* declara: el tipo generado no tiene otras.

**Las capas, qué hay en cada *target* y quién puede depender de quién: [AGENTS.md](../AGENTS.md).** Para
comprobar que una capa no puede usar lo que no le toca:

```sh
swift package clean
echo "import Vapor" > Sources/Domain/Prueba.swift
swift build --target Domain      # error: no such module 'Vapor'
rm Sources/Domain/Prueba.swift
```

El `swift package clean` hace falta: sin él, también falla (la regla se cumple), pero con un mensaje que
despista (`missing required module '_NumericsShims'`).

---

## 8. Cuando algo falla

| Síntoma | Causa casi segura |
|---|---|
| `Cannot find type 'Components' in scope` en Xcode | Los tipos del contrato no existen hasta que corre el plugin. Acepta el aviso de confianza y ⌘B. **La CLI es la fuente de verdad**, no el índice |
| En Xcode, `Tools/Census` o `Tools/Mutate` salen cerradas y no se pueden abrir | Son paquetes aparte ([§5.4](#54-las-dos-herramientas-son-paquetes-aparte-y-xcode-las-enseña-cerradas)). **File → Open** sobre su `Package.swift` |
| `connection refused` al 5434 | `docker compose up -d db` |
| Verde sospechosamente rápido (0,002 s) | Corriste sin `REQUIRE_DB=1` y Docker estaba parado: **no se probó nada que toque la base** |
| `400 TENANT_NOT_RESOLVED` | Llamaste a `localhost:8080` sin subdominio ni `X-Club` |
| `404 UNKNOWN_TENANT` | Falta `swift run Run provision-tenant <slug>` |
| `500 TENANT_NOT_PROVISIONED` | El *schema* existe pero `clubs` está vacío. Repite `provision-tenant`: es idempotente |
| `23514` al ingerir | Un `CHECK` del *schema* que se quedó atrás — ver el aviso de [§6.1](#provision) |
| Los tests se caen con **señal 5** | Una `Application` destruida sin esperar a que se cierre. Usa `TestEnvironment.withApp` |
| Los tests fallan **la primera vez** y pasan a la segunda | Dos *suites* en paralelo inicializando lo mismo a la vez. Esa inicialización va en `TestEnvironment.bootstrap()` |
| `too many clients already` (`53300`) en los tests | Más de 100 conexiones a Postgres a la vez. Las pruebas abren como mucho **4** `Application` a la vez (`AppSlots`, en `TestSupport`); si vuelve a salir, mira cuántas conexiones tienes abiertas tú (`pg_stat_activity`) antes de subir el número |
| `PSQLError – Generic description…` | PostgresNIO oculta el detalle; `String(reflecting:)` lo muestra |
| `Address already in use` (errno 48) al hacer `serve` | Ya hay un `Run serve` vivo: `lsof -nP -iTCP:8080 -sTCP:LISTEN` y `kill <PID>` |
| `Test Suite … Executed 0 tests` de XCTest | No hay tests de XCTest en el proyecto (`D-70`), pero SwiftPM lanza también su ejecutor, que no encuentra nada. `--disable-xctest` lo quita |
| Docker no arranca | Suele ser disco lleno |

```sh
LOG_LEVEL=debug swift run Run serve    # cada petición y cada SQL
swift package clean && swift build     # cuando el build se comporta raro
```
