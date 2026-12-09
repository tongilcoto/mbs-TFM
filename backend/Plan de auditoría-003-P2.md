# Plan de auditoría-003 · Perspectiva 2 · Los datos que entran

> **Cerrada el 2026-12-08** con A-30: siete bloques, 17 hallazgos (H-123 … H-139), **dos S1** y cuatro S2.
> La premisa de §1 no salta. Ver la nota de cierre de A-30 en §6: el veredicto y la ronda de arreglos (§8).
>
> **Abierto el 2026-12-08**, con las decisiones de §9 tomadas.
>
> Es la **segunda perspectiva** de la [auditoría 003](./Plan%20de%20auditor%C3%ADa-003.md) (su §0), y se abre
> porque la primera **cerró su puerta**: la ronda 1 de arreglos (R-1…R-5) está mergeada en `main` (#75).
> Hereda **todo** de aquel fichero: la escala de §2, las once reglas de §3, la convención `§x` → LLD-001 y
> `D-nn` → bitácora. **La numeración sigue**: bloques desde **A-24**, hallazgos desde **H-123**.
>
> **Plan y libro a la vez**: cada bloque de §5 escribe su resultado en §6, aunque sea *"nada"*.

---

## 0. Qué es esto, y qué no

**La pregunta de la perspectiva:** de todo lo que un cliente puede mandar a las **64 operaciones** del
`filter`, **¿qué dato inválido acepta el servidor que rompa una operación, la de ahora o una futura?**

**No se busca un atacante** (decisión 2 de §9). Hoy no hay autenticación ni autorización: cualquiera puede
hacer cualquier cosa, así que *"¿quién puede mandar esto?"* no tiene respuesta todavía. Lo que sí la tiene es
*"¿y si lo manda?"*. El modelo es **H-103**: `provision-tenant` aceptaba un *slug* que el Dominio rechazaba al
leer, y el resultado era **un club que existe y no se puede abrir**. Esta perspectiva busca todos los H-103
que quedan en las 64 operaciones.

La perspectiva 1 ya contestó **dónde** se valida cada cosa (A-20, H-111; LLD §5.5, que es **normativa**):
formato en el *handler*, rangos y longitudes en los *Value Objects* del Dominio, tipos y `enum` en el código
generado, el ámbito de las listas en un `Scope` de `Application` (R-4). Aquí no se vuelve a preguntar
*dónde*: se pregunta **si basta**.

**Qué queda fuera**, y quién lo lleva:

| Fuera | Por qué | Dueño |
|---|---|---|
| Quién puede llamar a qué; leer o escribir en otro club | No hay auth | **Perspectiva 3** (ver §10, la lista que se le pasa) |
| Lo que solo importa frente a alguien con mala intención: eco en errores, metadatos de la foto, enlaces firmados, amplificación, logs | Es seguridad, no validez del dato | **Perspectiva 3** (§10) |
| Las 35 operaciones fuera del `filter` | No tienen código | Su fase |
| El frontal del backoffice | Esta auditoría es del backend. Sí entra **qué dato guardado le rompería** (A-27·5) | El frontal |
| El despliegue (proxy, TLS, límites del balanceador, *rate limiting*) | No hay despliegue | Deber de despliegue, con H-77 y H-114 |

---

## 1. La premisa

> Si **A-25** (el tamaño) y **A-26** (lo que se interpreta) juntos producen **más de dos S1**, la perspectiva
> deja de ser auditoría y pasa a ser **fase de reparación**, antes de seguir con A-27.

Son esos dos porque no dependen de ninguna regla de negocio: un cuerpo sin tope o un dato que llega al SQL sin
ligar son defectos **en todas** las operaciones a la vez.

---

## 2. Cómo se mide un hallazgo

**La escala de 001 §2** (S1 cimiento · S2 coste creciente · S3 local · S4 nota), leída con el criterio de §0:
**qué rompe el dato inválido, y cuánto cuesta deshacerlo después**.

- **S1**: con una petición, **deja inservible** una operación para todo el club (como H-103) o **tumba el
  proceso** para todos los clubes.
- **S2**: el dato se guarda y **rompe operaciones futuras** concretas —una lectura que da 500, una estadística
  que sale mal, un duplicado que se salta un `UNIQUE`, una pasada de ingesta que choca con él—. Cuesta más
  cuanto más filas haya guardadas así, porque arreglarlo pide una **migración de limpieza**.
- **S3**: el dato inválido se rechaza, pero **con el código equivocado** (500 en vez de 400/422); o se acepta,
  estropea solo esa fila, se ve, y se corrige con la propia API.
- **S4**: lo que aguanta, escrito para no volver a medirlo.

---

## 3. Las reglas del juego

Las **once** de 003 §3 siguen en vigor. Dos más, propias de esta perspectiva:

12. **Un hallazgo se reproduce con la petición que lo provoca y con la operación que se rompe después**:
    la escritura que acepta el dato y la lectura, edición, pasada o cálculo que falla por él. Contra un
    servidor local o con un test de nivel 4 (`APITests`), y la reproducción se escribe en §6.
13. **Un tope que falta es hallazgo; el valor del tope, no.** La auditoría dice *"este texto no tiene
    límite"*; cuánto debe medir es una decisión `D-nn` de la ronda de arreglos, con su porqué.

---

## 4. Los bloques, y el orden

```
          ┌──────── tamaño (A-25) ────────┐
 cliente ─┤ cuerpo · consulta · listas     ├─► generado ─► handler ─► Application ─► Dominio ─► SQL (A-26)
          └─ texto libre (A-27) ──────────┘                                               │
                                                                                          ▼
                 ida y vuelta (A-28): ¿lo que entra se puede leer, editar, ingerir y calcular después?
                 la foto y la URL del enganche (A-29): lo que acaba en disco o en la coordenada
```

| Orden | Bloque | Sesión | Por qué ahí |
|---|---|---|---|
| 1 | **A-24** · El mapa de entrada | ½ | Sin el inventario de campos, los demás no tienen sobre qué escribir |
| 2 | **A-25** · Tamaño y cantidad | 1 | Premisa. Ya hay una sospecha fuerte (§6) |
| 3 | **A-26** · Lo que se interpreta | 1 | Premisa |
| 4 | **A-27** · El texto libre | 1 | Nombres y comentarios: lo que más se escribe a mano |
| 5 | **A-28** · Ida y vuelta | 1 | **El corazón de la perspectiva**: el H-103 de cada escritura |
| 6 | **A-29** · La foto y la URL del enganche | ½–1 | Las dos entradas que no son JSON |
| 7 | **A-30** · Cierre | ½ | Los 500, la matriz, el veredicto y la lista para la perspectiva 3 |

**~6 sesiones.** Se arranca como dice 003 §4-bis, cambiando el fichero:

```
Ejecuta el bloque A-n del plan de auditoría en `backend/Plan de auditoría-003-P2.md`.

Lee primero la base común (003 §2-§3, este fichero §0-§4 y §6) y el «Leer antes» de tu bloque.

Cuatro límites:
  1. Audita SOLO tu bloque. Lo que sea de otro, a §6 con su bloque, y sigues.
     Lo que sea de seguridad y no de validez, a §10.
  2. NO arregles nada (regla 2).
  3. Todo hallazgo con la petición que lo provoca y la operación que rompe
     (regla 12); si no, *sospecha*.
  4. Rellena la matriz de §6-bis en las filas que tu bloque cubra.
```

---

## 5. Los bloques

### A-24 · El mapa de entrada · ½ sesión

**La pregunta:** ¿qué puede mandar un cliente, campo a campo, y qué dice el *spec* de cada campo?

**Leer antes:** LLD §5.5 (la tabla normativa); `openapi-generator-config.yaml` (el `filter`).

1. **El inventario**, con un *script* sobre el *spec* filtrado: una fila por **entrada** de cada una de las 64
   operaciones —ruta, consulta, cuerpo (cada campo, recursivo)— con *tipo*, *formato*, las palabras clave de
   validación que declara (`maxLength`, `pattern`, `minimum`/`maximum`, `maxItems`, `readOnly`) y **quién
   las hace cumplir según §5.5**.
2. **Los textos libres**: cada `string` sin `enum`, `format` ni `pattern`. Para cada uno: ¿tiene tope en el
   *spec*? ¿en un VO? ¿en un `CHECK`? (A-20 dejó la pista: los 12 `maxLength` del *spec* son de `staff-*`).
3. **Las listas** (`array`) en cuerpos: `maxItems` en el *spec* y quién lo cumple.
4. **Los campos `readOnly` que aparecen en un tipo de escritura** (el generador ignora `readOnly`, §5.5).
   Solo listarlos; los ataca A-28.

**Entrega:** §6-bis con las columnas *Entrada · Tipo · Lo que declara el spec · Quién lo cumple* rellenas.

---

### A-25 · Tamaño y cantidad · 1 sesión · **premisa**

**La pregunta:** ¿hay alguna entrada cuyo tamaño no tenga techo, de forma que **una** petición tumbe el
proceso o deje guardado algo que luego no se puede servir?

**Leer antes:** `Configure.swift` (la cadena de middleware); `VaporTransport.swift` de `swift-openapi-vapor`;
`PhotoHandler.swift`; `Sources/Imaging/`.

1. **El cuerpo JSON.** La sospecha de §6: el transporte registra las rutas con `body: .stream`, así que
   `routes.defaultMaxBodySize` de Vapor no actúa, y el *runtime* recoge el JSON con `upTo: .max`. Medir con
   un cuerpo de 100 MB a una escritura cualquiera: ¿qué código devuelve y cuánta memoria pide el proceso?
   ¿Pasa **antes** de resolver el tenant (con un club inexistente)?
2. **La foto**: `maxPhotoBytes` al recoger, `PhotoRules.maxPoints` antes de decodificar. ¿El tope de puntos
   se mira **antes** de reservar los píxeles? (Una imagen de 20 KB que declara 60.000×60.000.)
3. **Las listas en cuerpos** (de A-24·3): un `replaceSanctionBrackets` con 100.000 tramos. ¿Se guarda? ¿Se
   puede leer después, y calcular las sanciones con ella?
4. **Las listas en respuestas**: `perPage` 1–100 en los tres paginados; ¿qué listas **no** paginan y crecen
   con lo que el cliente ha escrito? (Si una escritura sin tope hace que una lectura sin paginar acabe siendo
   inservible, es de aquí.) `searchPlayerProfiles`: ¿cuántas palabras admite y cuánto `LIKE` genera?

---

### A-26 · Lo que se interpreta · 1 sesión · **premisa**

**La pregunta:** ¿llega algún dato del cliente a un sitio donde se **interpreta** en vez de guardarse, de
forma que un valor raro cambie lo que hace la operación?

**Leer antes:** `SQLHelpers.swift`; `PlayerRecord.swift` (la búsqueda); `TenantRouting.swift`,
`TenantResolver.swift`, `TenantResolutionMiddleware.swift`; el almacén de fotos; `RFFMEndpoints.swift`.

1. **SQL a mano.** Los 49 `.raw(` y los `unsafeRaw` de `Sources`: para cada uno, ¿el texto crudo es una
   **constante del código** o puede venir de fuera? Los de `SQLHelpers` son de migración (constantes, se
   comprueba); los de ejecución son `PlayerRecord.swift:344,462-469` y `MatchReportRecords.swift:382,726`.
   El `LIKE` de la búsqueda: la cabecera dice que `PlayerSearch` deja solo letras; probarlo con `%`, `_`,
   `\` y letras de otros alfabetos. Un `%` que llegue al `LIKE` no es una fuga: es **una búsqueda que
   devuelve lo que no debe**.
2. **El tenant hasta el `search_path`.** ¿El *schema* sale de `public.tenants` (dato del servidor) o del
   *host*? La lectura de preparación dice lo primero; confirmarlo con *hosts* raros (comillas, mayúsculas,
   Unicode, puerto, `X-Club` en un entorno que no la admite). Aquí lo que se mira es que un *host* raro no
   resuelva **el club equivocado**; que alguien elija otro club a propósito es de la perspectiva 3.
3. **Rutas de fichero.** Dónde guarda la foto y con qué nombre: ¿interviene algo del cliente (id de ruta,
   nombre del fichero del *multipart*, `Content-Type`)?
4. **Los parámetros que se reenvían a la federación**: los cuatro valores que `coordinate(fromCalendarURL:)`
   saca de la URL acaban en peticiones a la RFFM. ¿Se codifican al construir la URL de salida, o un valor con
   `&` o `/` cambia la petición? Un enganche guardado con una coordenada así **falla en cada pasada**.

---

### A-27 · El texto libre · 1 sesión

**La pregunta:** de los textos que se escriben a mano y se guardan tal cual, ¿cuáles no deberían entrar,
porque rompen algo al leerlos, buscarlos, compararlos o pintarlos?

**Leer antes:** el inventario de textos de A-24; `EntryComment` (`MatchReport.swift:94`); `NormalizedName`,
`CastilianNames`, `PlayerSearch`.

1. **Topes**: cada texto libre sin tope en el Dominio (de A-24·2). Reproducción: un nombre de 1 MB que entra
   y sale por la API (si A-25·1 no lo para antes), y lo que pasa con él en las listas y en el acta.
2. **Recorte y vacío**: `minLength: 1` en el *spec*; ¿el Dominio recorta antes de contar? ¿Qué pasa con
   `"   "`, `"\u{200B}"` (espacio de ancho cero) o `"\u{00A0}"`? Un nombre que *parece* vacío y no lo es.
3. **Caracteres de control**: `\u{0000}` (Postgres lo rechaza en `text`: ¿400 o 500?), saltos de línea y
   tabuladores en un nombre, `\u{202E}` (cambio de dirección) que desordena cómo se pinta.
4. **Normalización Unicode**: `"José"` en NFC y en NFD. ¿Son el mismo jugador para los `UNIQUE`, para la
   búsqueda y para el casado con la federación (`NormalizedName`)? Dos perfiles para la misma persona, uno de
   ellos invisible a la búsqueda, es exactamente un dato que rompe operaciones futuras.
5. **Lo que el frontal va a usar como enlace o imagen**: si algún campo escribible acaba en un `href` o un
   `src` (`crestUrl` del club, si lo es), ¿se valida que sea una URL `https`? Una URL inválida guardada
   rompe la pantalla de todos los que la abran.

---

### A-28 · Ida y vuelta · 1 sesión

**La pregunta:** lo que una escritura acepta, ¿se puede **leer, editar, borrar, ingerir y calcular**
después? Es la pregunta de H-103, hecha a cada escritura del `filter`.

**Leer antes:** H-103 y H-108 (*"`Persistence` reconstruye por el `init` que valida"*); H-120 (los `CHECK`
repiten los VO); LLD §5.5 (la frontera de propiedad); `D-21`, `D-65`, `D-66`.

1. **Escritura contra lectura.** Para cada escritura, los valores **en el borde** de lo que acepta (rangos,
   longitudes, opcionales a `null`, fechas límite). ¿El `init` que valida al leer acepta **todo** lo que el
   camino de escritura deja guardar? Una diferencia entre los dos caminos es un H-103.
2. **Dominio contra `CHECK`.** Lo contrario: ¿hay algo que el Dominio acepta y la base rechaza? Eso es un
   500 al escribir (S3), y H-120 dice que los `CHECK` son copia de los VO: se ataca la copia en el borde.
3. **Ids cruzados.** En las escrituras que llevan varios ids (gol con jugador y partido, tarjeta, cambio,
   ausencia, convocatoria): un jugador de **otro equipo**, de **otra temporada**, borrado (`deleted_at`), un
   partido sin jugar o de otra competición. A-21 dice que las reglas entre agregados viven en los casos de
   uso (`Goals.swift:196`); aquí se buscan **las que faltan**, mirando qué cálculo posterior se tuerce
   (estadísticas, sanciones, el directo).
4. **Campos que no son del BFF** (de A-24·4): mandar cada campo `readOnly` que aparezca en un tipo de
   escritura (`federationTeamId`, `slug`, `modality`, `lastSyncedAt`…) y ver si el servidor lo ignora, lo
   rechaza o **lo guarda**. Si lo guarda, ¿qué hace la siguiente pasada de ingesta con él (`D-21`)?
5. **Valores que pone el servidor.** ¿Alguna escritura acepta un instante o un id que debería poner él
   (`createdAt`, la hora de una marca del reloj)? Una hora del cliente fuera de la duración del partido
   rompe `LiveMinutes`.
6. **Borrar y rehacer.** Crear, borrar y volver a crear lo mismo (el mismo dorsal, la misma convocatoria, la
   misma ausencia): ¿los `UNIQUE` parciales sobre `deleted_at IS NULL` lo permiten, o queda bloqueado para
   siempre?

---

### A-29 · La foto y la URL del enganche · ½–1 sesión

**La pregunta:** las dos entradas que no son JSON, ¿dejan guardado algo que luego no se pueda usar?

**Leer antes:** `D-35`; `PhotoHandler.swift`, `Sources/Imaging/`, `Sources/Storage/`; `RFFMEndpoints.swift`
(`isOwnCalendarURL`, `coordinate`); `PreviewFederationLink`, `LinkTeamToFederation`.

1. **La foto**: el `Content-Type` contra los bytes (`D-35`: falseado es 400); un fichero truncado, un PNG con
   paleta o transparencia, un JPEG progresivo o CMYK. ¿Se **reencoda siempre** (`LibraryPhotoSanitizer`), de
   modo que lo que se guarda lo puede abrir cualquier cliente? ¿O hay un camino que guarda los bytes tal
   cual?
2. **La URL del enganche.** El servidor **no la pide**: saca la coordenada y llama a su propio *host*
   (`D-97`). Lo que importa es **qué coordenada sale**, porque se guarda y la ingesta la usa en cada pasada.
   Probar: `https://rffm.es@otro.com/…`, `https://rffm.es.otro.com/…`, `HTTPS://RFFM.ES:443/…`, la URL con
   fragmento (`#`), con el `?` dos veces (el `split(separator: "?").last` de `coordinate`), con parámetros
   repetidos y con valores codificados (`%20`). ¿Alguna da una coordenada que no es la que el usuario veía?
3. **Lo que vuelve de la federación** (decisión 1): ¿los textos que trae (nombres, rótulos) pasan por los
   mismos VO que los del BFF? LLD §5.5 lo promete (*"para que el job de ingesta pase por la misma regla"*).
   Si la ingesta guarda algo que el BFF no aceptaría, el club no podrá **editar** esa fila después.

---

### A-30 · Cierre · ½ sesión

1. **Los 500.** Todo dato inválido que en los bloques anteriores haya acabado en 500 en vez de 400/422,
   reunido: ¿es una familia (p. ej., errores de Postgres que nadie traduce) o casos sueltos?
2. **Consolidar §6-bis**: cada entrada con su veredicto.
3. **Veredicto de la premisa** (§1) y **qué queda antes de abrir la auth**.
4. **Cerrar §10**: la lista que hereda la perspectiva 3, ordenada.

---

## 6. Libro de hallazgos

| # | Bloque | Severidad | Hallazgo | Reproducción | Estado | Se arregla en |
|---|---|---|---|---|---|---|
| **H-123** | A-24 → A-27 | **S2** — *graduado por A-27* | **Nueve textos libres de escritura no tienen tope en ningún sitio**: ni `maxLength` en el *spec*, ni VO en el Dominio, ni `CHECK` en la base. `updateClub`: `name`, `shortName`. `updateCompetition`: `divisionLabel`, `groupLabel`, `federationCompetitionId`, `federationGroupId`. `createSeason`: `federationSeasonId`. `createTeam`: `letter`. `linkTeamToFederation`: `ownTeamFederationId`. Los cuatro identificadores de federación, además, **se reenvían a la RFFM** en cada pasada (A-26·4), y `letter` forma parte de la clave única del equipo (§3.5), o sea, de un índice *btree*. **Corrige la observación de A-20**: sí hay dos topes declarados y cumplidos, `fullName` (120, `PlayerName.maxLength`) y `comment` (500, `EntryComment.maximumLength`). | Inventario de A-24 (`/tmp/a24/inventario.rb`, ver la nota de cierre); `grep -rnE "maxLength\|count <=" Sources/Domain` → solo `PlayerName` y `EntryComment`; `grep -rn char_length Sources/Persistence` → solo `comment`. | **Cerrado en R-13** (2026-12-08): `Domain/FreeText`, tres reglas en un sitio —`label` (NFC, cualquier espacio Unicode es uno, fuera control y formato, tope en caracteres que se ven), `identifier` (letras y números ASCII y guion, hasta 40) y `letter` (letras y números, hasta 10)—, aplicadas en los cinco `init` de los nueve textos con los topes de `D-171`. **Dos cosas que el arreglo encontró**: `TeamRegistration.linked` construía con el `init` privado, **sin validar**, así que el código del enganche no pasaba por ninguna regla, ni la de *no vacío*; y un rótulo de la RFFM ya guardado con un espacio al final (`"SEGUNDA INFANTIL "`), que ahora se lee limpio. **Se aparta del plan en dos cosas**: es un espacio de nombres que limpia y devuelve `String`, no un tipo nuevo en cada propiedad (habría tocado Dominio, casos de uso, `Persistence` y los mapeos por lo mismo), y `trimmed` **no se retira**: lo usan aún `OpponentClub` y `LeagueScorer`, que solo escribe la ingesta, y el comentario, que es de R-16. Antes de cambiar la regla de lectura se comprobó que todo lo guardado en la base de trabajo la cumple. **A-27 lo había graduado a S2, con medida**: un `name` y un `shortName` de 1 MB se aceptan (200), y como el nombre del club va en la etiqueta **de cada equipo** (`TeamLabels.swift:30`), la lista de partidos de un equipo pasa de **2.587 bytes a 6.002.523**: todas las pantallas del club cargan megas por cada fila. Se corrige con otro `PATCH`, pero el coste no es de una fila, es de todas las lecturas. Y en `letter`, que **no se puede corregir por la API** (`updateTeam` no está en el `filter`), 3.000 letras dan 500 (la fila no cabe en el índice único, H-133) | Regla 13: un `D-nn` con el tope de cada uno, en el VO |
| **H-124** | A-24 | **S3** | **`triggerIngestion` es la única escritura que acepta claves desconocidas, y una errata cambia lo que hace.** `TriggerIngestionRequest` no lleva `additionalProperties: false` (las otras 20 escrituras JSON sí), así que el código generado no llama a `ensureNoAdditionalProperties`. Un `{"competitionID": [...]}` —con la errata de mayúsculas— se decodifica como `{}`, que el contrato define como *"la temporada vigente entera"*: el usuario pide resincronizar **un** equipo y el servidor lanza **todas** las competiciones de la temporada, con `202` en vez de `200`. No guarda nada inválido (la ingesta es idempotente), por eso no es S2; pero es el único sitio donde un cuerpo mal escrito **no da 400**. | Sonda de nivel 1 sobre el tipo generado: `{"competitionID": [uuid]}` decodifica con `seasonId == nil` y `competitionIds == nil`; la misma errata en `CreateGoalRequest` lanza. En `Types.swift`, `TriggerIngestionRequest` no tiene `init(from:)` propio (el sintetizado ignora claves). | **Cerrado en R-14** (2026-12-08): `additionalProperties: false` en `TriggerIngestionRequest`; el código generado ya llama a `ensureNoAdditionalProperties` y la errata da 400. Un test de nivel 4, en rojo antes | — |
| **H-125** | A-24 | **S3** — *documental en una mitad* | **El *spec* y el código no dicen lo mismo en tres entradas.** (1) `searchPlayerProfiles.q` declara `maxLength: 120` y **nadie lo cumple**: `PlayerSearch` exige 3 letras y no pone techo, así que el número de palabras —y de `LIKE` en el SQL (`PlayerRecord.swift:461`)— no tiene límite (lo mide A-25·4). Es la única palabra clave de rango del *spec* que §5.5 asigna a un VO y no está en el VO. (2) `getPlayerPhotoFile.signature` declara `maxLength: 200` y tampoco se comprueba; la firma se compara, así que una larga solo falla, y sin coste visible. (3) Al revés: `LinkTeamToFederationRequest.seasonLabel` **no** declara el `pattern` de `SeasonLabel` y el *handler* sí lo exige (`FederationLinkHandler.swift:110`); el contrato publicado se queda corto. | Inventario de A-24; `PlayerSearch.swift:32-38`; `grep -n signature Sources/Application/PlayerPhotos.swift`. | **Cerrado en R-15** (2026-12-08): (1) `PlayerSearch.maximumLength = 120`, y con más el *handler* da el 400 de siempre con el motivo completo; (3) el `pattern` de `SeasonLabel` en el `seasonLabel` del enganche (no un `$ref`: el campo lleva su propia descripción). (2), la firma, **se deja**: se compara entera y una larga solo falla, sin coste | — |
| **H-126** | A-24 | **S4** — lo que se sostiene, para no volver a medirlo | **El resto del contrato de entrada se cumple, y dónde dice §5.5.** **Cero campos `readOnly` en los tipos de escritura** del `filter`: cada escritura tiene su esquema propio y los campos de la ingesta (`slug`, `federationTeamId`, `modality`, `lastSyncedAt`) **no existen** en ellos, así que A-28·4 no tiene qué atacar (la advertencia de §5.5 vale para el *spec* entero, no para lo implementado). **Cero cabeceras declaradas**: las únicas que se leen son `Host`/`X-Club` (el middleware) y el `Content-Type` de la foto. Todos los ids de ruta y consulta son UUID que lee el *handler* (`INVALID_UUID`). **Cada rango numérico declarado se cumple**: `page ≥ 1`, `perPage` y `limit` 1–100 en el *handler*; dorsal, minuto, minutos, año de nacimiento y umbrales (> 0 y ascendentes, `SanctionBracket.derive`) en el Dominio (H-111). **Cada `minItems` también**: `competitionIds` en el *handler*, `playersOut` en `Substitution`, y `playersIn` por *"tantos como salen"*. El `pattern` de `photoKey`, en `PhotoKey.init?`; las fechas `format: date` de la ausencia, en el *handler* (`AbsenceHandler.swift:151`); `minLength: 1` de los textos, en el Dominio con `trimmed.isEmpty` (pero ver la sospecha de A-27). | Inventario de A-24 y los `grep` de su nota de cierre. | — | — |
| **H-127** | A-25 | **S1** | **Los cuerpos JSON no tienen tope: el servidor recoge entero lo que le manden, y la memoria crece ×4–5 sobre el tamaño del cuerpo.** `swift-openapi-vapor` registra cada ruta con `body: .stream` (`VaporTransport.swift:44`), así que `routes.defaultMaxBodySize` de Vapor no actúa; y el *runtime* recoge el JSON con `Data(collecting: body, upTo: .max)` (`CurrencyExtensions.swift:141,163,193`). Nada en `Configure.swift` lo limita antes. **Basta conocer el *slug* de un club, que es público** (va en el subdominio): con un club o una ruta inexistentes el cuerpo **no** se lee. Con un club válido se lee **siempre, entero, antes del *handler***, aunque la operación acabe en 404 o el JSON esté mal formado. **La memoria no se devuelve** al terminar (se queda en el *heap* del proceso). En un contenedor de 512 MB–1 GB, que es lo habitual en un PaaS, **una petición de ~150–250 MB mata el proceso, y con él la API de todos los clubes**. *Ese último paso es por construcción*: en el Mac no se ha llevado el proceso hasta el OOM. | Servidor local (`serve --port 8799`), `PATCH /v1/competitions/{id inexistente}` con `{"divisionLabel":"a…"}`: **100 MB → 404 en 2,9 s, pico de 383 MB** (desde 11 MB); **300 MB → 404 en 6,7 s, pico de 1,41 GB, y después 1,41 GB**; 100 MB cortado (JSON roto) → 400, pico de 1,51 GB. Con `X-Club: no-existe` o `POST /v1/nada`: 404 y pico de 26 MB. | **Cerrado en R-10** (2026-12-08): `RequestBodyLimit`, entre `ProblemMiddleware` y la resolución de tenant, 256 KB (`D-171`), 413 `BODY_TOO_LARGE`. Corta por `Content-Length`, por el flujo (el `Abort` de Vapor) y por lo ya recogido, porque `collect(max:)` no mira el máximo de un cuerpo en búfer. La foto, fuera. Cinco tests; las dos ramas que no son la de `Content-Length`, **cada una con su mutación** | — |
| **H-128** | A-25 | **S1** | **Una lista sin `maxItems` congela la API de todos los clubes, y lo que deja guardado ralentiza cada lectura de estadísticas después.** `replaceSanctionBrackets` acepta cualquier número de umbrales (ascendentes y > 0 es la única regla, `D-51`), y `FluentSanctionBracketRepository.replace` hace **un `INSERT` por tramo**, uno tras otro, dentro de la transacción de la petición. Por `D-100` (H-77) **todas las transacciones de tenant del proceso van en fila**, así que mientras dura, **ninguna otra petición de ningún club** consigue conexión: esperan 10 s y salen con **500** (`connectionRequestTimeout`). **Lo que queda guardado también rompe**: con 100.000 tramos, cada `listTeamPlayerStats` de esa competición tarda **12 s** (frente a menos de 1 s), y `PUT` devuelve 19 MB. Se arregla con otro `PUT` de pocos tramos, pero hasta que alguien se dé cuenta, la pantalla de la plantilla no se puede usar. **La misma clase, por construcción y sin reproducir**: `triggerIngestion.competitionIds` hace un `find` por id, también en fila, y **no deduplica** antes del bucle (`IngestClubCalendars.swift:298`; `accept` e `inFlight` deduplican el trabajo, no las consultas). | Sonda temporal de nivel 4 (`APITests`, club de `PlayerStatisticsEndpointTests`, base de test): **20.000 umbrales (109 KB) → 200 a los 17 s; un `GET /v1/club` lanzado a los 2 s espera 10 s y da 500**, cuando sin carga tarda 5 ms. **100.000 umbrales (589 KB) → 200 a los 127 s, 19 MB de respuesta; `listTeamPlayerStats` después, 12,4 s.** La sonda se borró. | **Cerrado en R-11** (2026-12-08): como mucho **20 umbrales** (`D-171`), regla en `SanctionBracket.derive` (422 `INVALID_VALUE`) y `maxItems` en el *spec*; `replace` en **un solo `INSERT`**. `competitionIds` **deduplicado** (`[A, A]` es una, y da 200) y con tope de **100** en el *handler*, junto a su `minItems` (400 `TOO_MANY_ITEMS`, código nuevo). **Se aparta del plan en una cosa**: no se añade un `find` de varias al puerto; con el tope y deduplicados, el bucle son como mucho 100 consultas (unos 50 ms), y un método nuevo en el puerto no lo justificaba. Cuatro tests, en rojo con el esqueleto | — |
| **H-129** | A-25 | **S4** — lo que se sostiene, para no volver a medirlo | **Lo que sí tiene techo.** **El tenant es el primer filtro**: con un club o una ruta desconocidos el cuerpo no se lee (H-127). **La foto**: tope de 5 MB al recoger (`PhotoHandler.swift:40`) y **los puntos se miran en la cabecera, antes de decodificar** (`LibraryPhotoSanitizer.swift:27`). Medido en el borde, con una imagen de un solo color de 5.477 × 5.477 (30 M de puntos): **un PNG de 99 KB llega a 289 MB de pico y 48 s; un JPEG de 474 KB, a 300 MB y 55 s**. Son cifras de *build* de depuración, y el tiempo en *release* será bastante menor (la cabecera da unos 2 s para 12 MP). La memoria tiene techo: es el precio del tope de 30 M elegido en `D-116`. **La paginación**: `perPage` y `limit` 1–100 en los cuatro sitios. **La búsqueda**: sin tope propio (H-125), pero **el límite de URL de NIO (~80 KB) la corta en unas 13.000 palabras**, que generan unos 39.000 parámetros, por debajo de los 65.535 de Postgres; **10.000 palabras tardan 0,5 s**. **Las listas del cambio** (`playersOut`/`playersIn`): cada jugador tiene que estar convocado y la primera que falla para el bucle, así que están acotadas por la convocatoria real. | Servidor local y sondas temporales de nivel 1 (`ImagingTests`) y 4, todas borradas; `curl` de búsqueda contra `celtic-castilla` (solo lectura). | — | — |
| **H-130** | A-26 | **S2** — *el efecto en la RFFM, por construcción* | **Los valores de la coordenada llegan a la URL de la RFFM sin codificar, y `updateCompetition` permite inyectar parámetros.** `RFFMEndpoints` arma las tres URL concatenando texto (`:55-58`, `:97`, `:134-135`). `federationCompetitionId` y `federationGroupId` son texto libre sin más regla que *"no vacío"* (H-123), y se pueden editar mientras la competición no se haya sincronizado. Un `federationCompetitionId = "1&temporada=999"` sale como `…&competicion=1&temporada=999&grupo=7`, con **dos `temporada`**; un grupo `"7&round=99"` hace que la clasificación pida **dos `round`**. Cuál de los dos usa la RFFM no se ha comprobado, para no llamarla. Si usa el inyectado, la primera pasada **mete el calendario de otra competición en ésta**. A partir de ahí las coordenadas quedan bloqueadas (409, §3.7), y el BFF no borra partidos ni jornadas (§5.1): **se limpia a mano en la base**. Por el enganche no pasa con un `&` suelto, porque `coordinate` parte por `&`; pero un `%26` se guarda **tal cual, sin decodificar**, y se reenvía. | Sonda temporal de nivel 1 (`FederationTests`) sobre `RFFMEndpoints.calendar`/`standings`/`scorers`: la URL que sale, leída con `URLComponents.queryItems`, trae el parámetro dos veces. URL pegada con `competicion=1%26temporada%3D999` → se guarda `1%26temporada%3D999`. Borrada. | **Cerrado en R-12** (2026-12-08): las cinco URL de salida codifican cada valor con los caracteres **no reservados** de RFC 3986, y nada más —**no** con `URLComponents.queryItems`, que según la versión de Foundation deja pasar `&` y `=`—, también los dos segmentos de ruta, que con `.urlPathAllowed` dejaban pasar `/`. El alfabeto de los identificadores en el Dominio llega con R-13 (`D-171`) | — |
| **H-131** | A-26 → A-29 | **S2** — *el efecto en la RFFM, por construcción* | **Una URL de calendario pegada con un fragmento (`#…`) se engancha bien y deja rotas para siempre la clasificación y los goleadores de esa competición.** `coordinate(fromCalendarURL:)` trocea la consulta a mano y **no quita el fragmento**: de `…&grupo=7#jornada-3` guarda `grupo = "7#jornada-3"`. La petición de calendario sale bien (el fragmento va al final y no se envía), así que el *preview* y el enganche funcionan. Pero en las otras dos URL el grupo va **en medio**, y el `#` **se come lo que viene detrás**: la clasificación se pide **sin `round`** y los goleadores **sin `idCompetition`**, en todas las pasadas. Y como la competición ya está sincronizada, **las coordenadas no se pueden corregir** (409). Lo mismo, más suave, con un parámetro repetido (`grupo=7&grupo=8`): gana el último, sin aviso. | La misma sonda: `…&grupo=7#jornada-3` → guarda `7#jornada-3`; `standings` → `["idGroup=7"]` con fragmento `jornada-3&round=3`; `scorers` → `["idGroup=7"]` con fragmento `jornada-3&idCompetition=1`. | **Cerrado en R-12** (2026-12-08): la URL pegada se lee con `URLComponents` —separa el fragmento y decodifica cada valor— y un parámetro repetido es un error nuevo, `RFFMURLError.repeatedParameter`, que llega al cliente como el resto: 400 por `unreadableFederationURL`. Cinco tests nuevos en `RFFMCalendarURLTests` (uno, con siete valores), en rojo antes del arreglo | — |
| **H-132** | A-26 | **S4** — lo que se sostiene, para no volver a medirlo | **Fuera de la federación, nada de lo que manda el cliente se interpreta.** **SQL**: de las 101 interpolaciones dentro de bloques SQL de `Sources` (sin `TestSupport`), 61 son `ident`, 23 `bind`/`binds`, 6 fragmentos `SQLQueryString` hechos a su vez de `ident` y `bind` (`TeamRecord.swift:121`, `MatchReportRecords.swift:641-650`), y 11 `unsafeRaw`, **todas constantes**: 10 en los ayudantes de migración y la intercalación española. **El `LIKE`**: `PlayerSearch` quita todo lo que no es letra, así que `%`, `_` y `\` no llegan (`co%y` busca `coy`); las letras de otros alfabetos dan `[]`, y un `\0` da 400. **El tenant**: el *slug* se busca **ligado** (`TenantResolver.swift:17`), y el *schema* sale **de la fila**, entre comillas de identificador (`TenantRouting.swift:41`). De 14 *hosts* y cabeceras raros (comillas, mayúsculas, dos niveles, punto final, el nombre del *schema*, `public`, Unicode, `X-Club` contra `Host`), **ninguno resuelve un club equivocado**. **Las fotos**: `PhotoKey` solo admite `<slug>/<uuid en minúsculas>.jpg`, y la ruta `..%2F..`, otro club o un UUID en mayúsculas dan 404. Dos detalles sin coste: `X-Club` distingue mayúsculas y `Host` no, pero la cabecera solo existe en desarrollo; y el decodificador de consulta **no traduce `+` por espacio** (RFC 3986, nota de A-25). La web manda `%20` y no lo sufre. | El *script* de interpolaciones de la nota de cierre de A-26; `curl` contra el servidor local, todo de lectura. | — | — |
| **H-133** | A-27 → A-30 | **S3** | **Dos datos inválidos que acaban en 500 en vez de 4xx.** (1) **`\u0000` en cualquier texto libre**: el Dominio lo deja pasar, porque ninguno de los VO de texto, salvo `PlayerName`, mira los caracteres, y Postgres lo rechaza en `text` (`PSQLError`). Sale `500 INTERNAL`. (2) **Una `letter` larga** (3.000 letras aleatorias): no cabe en la fila del índice único del equipo (`TeamRecord.swift:67`) y también sale 500. Las 3.000 `a` repetidas **sí entraban**, porque Postgres las comprime: el borde depende del contenido. No se guarda nada inválido, por eso no pasa de S3; pero el cliente no sabe qué ha hecho mal. Es la primera familia de la lista que A-30·1 tiene que reunir. | Sonda temporal de nivel 4 (`APITests`, club de `TeamCreationEndpointTests`): `POST /v1/teams` con `letter` `\u0000` → 500; con 3.000 letras aleatorias → 500; `PATCH /v1/club` con `name` `a\u0000b` → 500. Borrada. | **Cerrado** (2026-12-08): en R-13 los textos de `FreeText` —el `\0` es un carácter de control (422) y la `letter` larga se para en su tope de 10— y en R-16 el comentario, que rechaza los de control salvo los saltos de línea | — |
| **H-134** | A-27 | **S2** | **Los textos que no son nombres de jugador aceptan caracteres invisibles y de control, y con ellos se hacen dos cosas que parecen la misma.** `String.trimmed` (`Club.swift:60`), que sostiene **todos** los `minLength: 1` salvo `PlayerName`, solo quita espacio, tabulador y `\n`. Nada filtra el resto. Así que un **espacio duro** (`U+00A0`), un **espacio de ancho cero** (`U+200B`), un **`\r`** o un **cambio de dirección** (`U+202E`, que da la vuelta a lo que se pinta detrás) **cuentan como "no vacío" y se guardan**: en `letter`, en el nombre del club y, por construcción, en las otras etiquetas de H-123 y en el comentario (`EntryComment` usa el mismo `trimmed`). Lo más caro es `letter`: **un equipo con `letter` = espacio duro se pinta igual que uno sin letra**, la clave única los ve distintos, y **no se puede corregir por la API**. Son dos «Alevín» que el club no puede distinguir ni arreglar. | La misma sonda: `letter` `U+00A0`, `U+200B`, `U+000D` y `U+202E A` → **201**, y la respuesta trae exactamente esos caracteres; `PATCH /v1/club` con `name` `U+00A0`, `U+200B` y `U+202E abc` → **200**, y se leen así. | **Cerrado en R-13** (2026-12-08), con H-123: ver allí. Doce tests de nivel 1 (`FreeTextTests`, `TeamRegistrationTests`) y cinco de nivel 4 con los casos de la sonda de A-27, **en rojo contra el Dominio de antes** (comprobado con `git stash` de los cinco `init`) | — |
| **H-135** | A-27 | **S4** — lo que se sostiene, para no volver a medirlo | **Los nombres de jugador y la equivalencia Unicode aguantan.** `PlayerName` es el modelo que los demás textos no siguen: pasa a forma compuesta (NFC) **antes** de nada, parte por cualquier espacio Unicode, solo admite letras, espacio, guion y apóstrofo, y exige dos palabras. Así que ninguno de los casos de H-134 entra en un nombre de jugador. **Las dos formas de `É`** (`U+00C9` y `E` + `U+0301`): el segundo equipo da **409 `TEAM_ALREADY_REGISTERED`**, porque la comprobación previa compara cadenas de Swift (`CreateTeam.swift:77`), que son iguales por equivalencia canónica. Ojo: la base **no**, porque compara bytes, y la otra forma solo la para el caso de uso. **A-27·5 no tiene objeto**: ningún campo escribible del `filter` acaba en un `href` ni en un `src` (`crestUrl` no está en `UpdateClubRequest`, y `photoUrl` la compone el servidor). | La misma sonda; `grep -n "precomposed" Sources/Domain/PlayerName.swift`. | — | — |
| **H-136** | A-28 → A-30 | **S3** | **El tope del comentario se cuenta de dos maneras, y un comentario corriente con emojis acaba en 500.** `EntryComment` cuenta **caracteres visibles** (`String.count`, grafemas: `MatchReport.swift:104`) y los tres `CHECK` cuentan **puntos de código** (`char_length`: `chk_goals_comment`, el de tarjetas y `chk_absences_comment`). Cada emoji corriente lleva dos o más (`⚽️` = balón + selector de variante; una bandera, dos letras regionales), así que **un comentario que el Dominio acepta lo rechaza la base**, con un 500 que no dice qué pasa. No hace falta forzarlo: 450 letras con 30 balones ya no caben. **En el directo es peor que en la web**: el móvil guarda lo apuntado y lo reenvía (`D-165`), y un 500 no es un rechazo del que pueda aprender. H-120 tenía estos `CHECK` por *"copia del VO"*: son una copia que **mide distinto**. | Sonda temporal de nivel 4 (`APITests`, club de `GoalEndpointTests`): `POST /v1/goals` con 500 `🇪🇸` (500 grafemas, 1.000 puntos) → **500** `INTERNAL` (`sqlState: 23514`); con 300 `⚽️` (300 / 600) → **500**; con 500 letras → 201. Borrada. | **Cerrado en R-16** (2026-12-08), por `D-172`: el VO sigue contando **lo que se ve** (500), y los tres `CHECK` pasan a un tope de seguridad de **2.000 puntos de código** con una migración nueva, la 35ª (`WidenEntryCommentChecks`, cifras escritas en ella por `D-90`). `EntryComment` rechaza además los caracteres de control salvo `\n`, `\r` y `\t` —el `\0` que quedaba de H-133— y deja los de formato, porque el de unión de ancho cero es parte de los emojis de familia. Cuatro tests nuevos y dos cambiados (el ancla de migraciones, a 35; el de la ausencia, de 500 a 2.000); el de nivel 4, en rojo contra el código de antes. **Hay que pasar `migrate-tenants`** | — |
| **H-137** | A-28 | **S3** | **El `id` que pone el móvil (`D-165`) devuelve lo que haya con ese id aunque lo que llega sea otra cosa, y el evento nuevo se pierde sin aviso.** `record` busca el id **antes de cualquier comprobación** (`Goals.swift:206`, y lo mismo en `Cards.swift:166`, `Appearances.swift:233` y `Substitutions.swift:100`) y, si existe, responde 200 con lo guardado, *"sin mirar nada más"*. `D-165` lo decidió para el **reenvío**, que es *el mismo* evento. Pero el servidor no comprueba que lo sea: un móvil que reutilice un id por un error suyo (dos goles seguidos con el mismo, un borrador clonado…) recibe **200 con otro gol**, y el que se quería apuntar **no existe**. Por la regla 11 no se discute la decisión, sino lo que no previó: el reenvío y el choque **se distinguen comparando el cuerpo**, y hoy no se compara. Además, se salta las comprobaciones: con un id existente, un alta que sería 422 (un partido entre dos rivales, `D-130`) también da 200. | La misma sonda: gol 1 (`cadeteA`, minuto 10, «el primero») → 201; gol 2 (`rival`, minuto 77, otro comentario) **con el id del 1** → **200 con el gol 1 tal cual**; el mismo id en `s.rivals` (sin id, 422) → **200**. | **Cerrado en R-17** (2026-12-08), por `D-173` (enmienda a `D-165`, escrita en las dos): en los cuatro `record`, el id existente es un reenvío solo si coinciden **partido y equipo** —y **jugador** en tarjetas y convocatorias—; si no, **409 `ID_ALREADY_USED`**, código nuevo, declarado en las cuatro altas (`createGoal` y `createSubstitution` no tenían 409). Un reenvío retocado sigue siendo 200. Cuatro tests de nivel 4, uno por recurso, en rojo antes | — |
| **H-138** | A-28 | **S4** — lo que se sostiene, para no volver a medirlo | **La ida y vuelta aguanta en todo lo que pasa por el Dominio.** **Escritura contra lectura**: `Persistence` reconstruye con el **mismo** `init` que valida al escribir (H-108), así que lo que entra por la API se puede leer. Las dos asimetrías que hay son de la base contra el Dominio, no al revés: H-136 y la `letter` larga de H-133. **Ids cruzados**: la temporada del jugador se comprueba contra la del partido (`MatchReportRules.requirePlayer`), y el equipo contra el partido (`requireTeam`). Que el jugador **no** tenga que ser de ese equipo ni estar convocado lo decide `D-46` (*"dos registros manuales independientes; vale igual para `Goal`"*), y los refuerzos (R8) lo necesitan. La tarjeta de una ausencia se comprueba contra el jugador (`Absences.swift:31`). **Campos que no son del BFF**: ninguno en los tipos de escritura (H-126). **Valores que pone el cliente**: la hora del reloj (`at`) solo se compara con la marca anterior, y la primera vale para siempre (`D-166`), pero **las cuentas no la usan**: los minutos salen del minuto de cada evento, que el Dominio limita a 0–120 y la web corrige. Una hora disparatada se ve, no se propaga. **Borrar y rehacer**: los cinco `UNIQUE` de las tablas con borrado lógico llevan `WHERE deleted_at IS NULL` (dorsal, perfil por temporada, convocatoria, tarjeta, ausencia abierta), así que lo borrado no bloquea lo nuevo. | Lecturas citadas; `grep -n partialUniqueIndex -A3 Sources/Persistence/*.swift`. | — | — |
| **H-139** | A-29 | **S4** — lo que se sostiene, para no volver a medirlo | **La foto y la URL del enganche se tratan como entrada hostil, y lo que trae la federación pasa por los mismos VO que el BFF.** **La foto se reencoda siempre** (`LibraryPhotoSanitizer.sanitize` termina en `saveJPEG(points)`, sin ningún camino que guarde los bytes de entrada). Ocho formatos válidos raros —gris, gris con alfa, RGBA con transparencia, PNG de 16 bits, paleta de 8 y de 1 bit, JPEG en color y en gris— salen como **JPEG RGB que `sips` abre**. Lo truncado, un PNG con extensión de JPEG, un HTML con cabecera de JPEG y un JPEG declarado PNG se rechazan con **400 `NOT_AN_IMAGE`** (`D-35`). El CMYK y los 16 bits de JPEG se rechazan a propósito (`LibraryPhotoSanitizer.swift:55`); no se pudo generar uno con `sips`. **La URL del enganche**: el *host* se lee con `URLComponents` y se compara entero, así que `rffm.es@otro.com`, `www.rffm.es.otro.com`, el IDN parecido, `\@` y la URL dentro de otra se rechazan, y `otro.com@rffm.es` —cuyo *host* **es** `rffm.es`— se acepta con razón. El esquema y la ruta no se miran (`ftp://`, `javascript://`, otra ruta), y **no importa: la URL no se guarda ni se pide**, solo se le saca la coordenada. Lo que sí importa de ella son H-130 y H-131. **Lo que trae la federación**: los nombres pasan por `PlayerName`, y los que no lo cumplen **no se guardan**: salen en el resumen (`SyncTeamRoster.swift:137-138`, `summary.invalidName`). Etiquetas y rivales pasan por los `init` del Dominio (H-113), así que **lo que la ingesta guarda, el BFF lo puede editar**. Comparten, eso sí, los huecos de H-123 y H-134, acotados aquí por el tope de 8 MB de la respuesta (`HTTPFederationTransport.swift:98`). | Sondas temporales de nivel 1 (`ImagingTests` con imágenes generadas a mano y comprobadas con `sips`; `FederationTests` con 14 URL), borradas. | — | — |

*Sospechas que A-24 pasa a otros bloques:*

- **A-25·3:** ninguna lista de cuerpo tiene `maxItems` en el *spec* ni en el código: `thresholds` (tampoco
  `minItems`), `playersOut`/`playersIn`, `competitionIds`.
- **A-27·2:** → **Confirmada por A-27: H-134.** `String.trimmed` (`Club.swift:60`), que sostiene **todos** los `minLength: 1`, solo quita
  espacio, tabulador y `\n`: ni `\r`, ni el espacio duro (`U+00A0`), ni el de ancho cero (`U+200B`).
- **A-28·2:** → **Confirmada: H-136.** El tope del comentario **no cuenta lo mismo en los dos sitios**: el Dominio usa `String.count`
  (grafemas) y el `CHECK` usa `char_length` (puntos de código). 500 banderas (`🇪🇸`, dos puntos de código cada
  una) pasan el VO y la base las rechaza: un 500 al escribir. Y `full_name` **no tiene `CHECK`** de longitud,
  así que el tope de 120 no tiene segunda línea (H-120 no lo listaba, pero conviene saberlo).
- **A-28·5:** → **El `id`, confirmada: H-137; la hora del reloj, descartada por `D-166` (H-138).** El `id` que pone el móvil en `createGoal`, `createCard`, `createAppearance` y
  `createSubstitution` (`D-165`): *"si ya hay uno con él, también borrado, se responde 200 con el que hay"*.
  ¿Y si ese id es de un gol **de otro partido**, o el cuerpo no coincide con lo guardado? Y `recordClockMark.at`,
  la hora de la marca, la pone el cliente.

*Sospechas registradas al preparar el plan (2026-12-08), sin severidad hasta que su bloque las confirme:*

- **A-25:** → **Confirmada: H-127 (S1).** **Los cuerpos JSON no tienen tope.** `swift-openapi-vapor` registra cada ruta con `body: .stream`
  (`VaporTransport.swift:44`), así que el `defaultMaxBodySize` de Vapor no se aplica, y `swift-openapi-runtime`
  recoge el JSON con `Data(collecting: body, upTo: .max)` (`CurrencyExtensions.swift:141,163,193`). La foto es
  la única entrada con tope propio (`PhotoHandler.swift:40`). Si se confirma, toca **las 64 a la vez**.
- **A-24 / A-27:** ningún texto libre de escritura del `filter` tiene `maxLength` (A-20); el único tope del
  Dominio que se ha visto es `EntryComment.maximumLength = 500`. → **Confirmada y corregida por A-24: H-123**
  (son nueve sin tope; `fullName` y `comment` sí lo tienen).

### Nota de cierre de A-24 · el mapa de entrada (2026-12-08)

**Cuatro hallazgos: tres S3 (H-123 provisional, H-124, H-125) y un S4 (H-126).** A-24 no es bloque de la
premisa.

**El método**, para que el recuento se pueda repetir (la lección de H-72): un *script* de Ruby
(`ruby -ryaml`, el mismo de F10-ter) que recorre el *spec*, se queda con las operaciones del `filter`, sigue
los `$ref`, aplana `allOf` y trata `oneOf [X, null]` como *X anulable*, y emite una fila por entrada (ruta,
consulta, cabecera y cada campo del cuerpo, recursivo) con las palabras clave que declara. **No está
versionado**: vive en `/tmp/a24/inventario.rb`. Si se quiere repetir en la perspectiva 3, se sube a
`Tools/Census` (decisión de la ronda de arreglos).

**Las cifras.** **64 operaciones, 63 con entrada** (`getClub` no recibe nada) y **246 entradas**: 98 de ruta
y consulta, **148 de cuerpo** en **22 escrituras** (21 JSON y la foto). **Cero cabeceras** declaradas.

*Filas del inventario; un `enum` anulable cuenta dos (la alternativa y el valor).*

| Clase de entrada | Filas | Quién la cumple | Hueco |
|---|---|---|---|
| UUID (ruta, consulta, cuerpo) | la mayoría | *Handler* (`INVALID_UUID`) | — |
| `enum` | 33 | Código generado | — |
| Rango numérico (`minimum`/`maximum`) | 23 | *Handler* (`page`, `perPage`, `limit`) o Dominio (el resto) | — |
| `minItems` | 3 | *Handler* (`competitionIds`) o Dominio (`playersOut`, `playersIn`) | `thresholds` sin `minItems`; **ninguna** lista con `maxItems` → A-25·3 |
| `pattern` | 2 (`label`, `photoKey`) | Dominio / `Application` | `seasonLabel` del enganche, sin `pattern` en el *spec* (H-125) |
| Fechas `format: date` | 6 | *Handler* | — |
| **Texto libre** | **20** (14 campos distintos) | `minLength` en el Dominio; tope en `fullName` (×2) y `comment` (×6) | **9 sin tope** (H-123); `q` y `signature` con tope declarado y no cumplido (H-125) |
| `readOnly` en escritura | **0** | — (no existen) | — |
| Claves desconocidas | 21 cuerpos JSON | Código generado, en 20… | …y `triggerIngestion` no (H-124) |

**La lectura.** §5.5 se cumple **casi entera**: cada palabra clave tiene dueño, y el dueño es el que la tabla
dice. Los huecos son de dos clases. **Lo que nadie declaró**: los topes de nueve textos y de cuatro listas;
ahí no hay contradicción entre *spec* y código, sencillamente no se decidió (A-25 y A-27 dirán cuánto
cuesta). **Lo que se declaró y se perdió por el camino**: el tope de `q` y el `additionalProperties` de
`triggerIngestion`. Esos son los baratos.

### Nota de cierre de A-25 · ¿hay entradas sin techo? (2026-12-08)

**Dos S1 (H-127, H-128) y un S4 (H-129).** Es el primer bloque de la premisa, y **ya pone dos S1 sobre la
mesa**: el umbral de §1 es *"más de dos"* entre A-25 y A-26, así que **un solo S1 más en A-26 convierte la
perspectiva en fase de reparación**.

**Lo que tienen en común los dos S1, y por qué no se vieron antes.** Ninguno es un fallo de validación en el
sentido de A-20: los dos datos son **válidos para el Dominio** (un nombre de 300 MB, cien mil umbrales
ascendentes). Lo que falla es **la cantidad**, que nadie declaró, y cada uno la convierte en otra cosa: H-127
en memoria, H-128 en tiempo de conexión. Y H-128 es más grave de lo que parece por su tamaño (**109 KB**, que
pasaría cualquier tope razonable de H-127), porque se apoya en una decisión buena tomada por otra razón: el
*pool* de una conexión de `D-100`, que pone **todas** las transacciones del proceso en fila para evitar tres
carreras de `INSERT`. Esa fila hace que una transacción larga de un club sea una espera para todos. **Arreglar
H-127 no arregla H-128**: hacen falta los dos.

**Cómo se midió**, para repetirlo: un servidor propio en el puerto 8799 contra la base de trabajo, **sin
escribir nada en `celtic-castilla`**: escrituras contra ids inexistentes (el cuerpo se decodifica entero y
luego sale el 404) y lecturas. Lo que necesitaba escribir (los tramos) se hizo en la base de test con una
sonda de `APITests`, y la foto, en el saneador directamente, porque el caso de uso exige un jugador real
antes de sanear. Las tres sondas se borraron.

**Una trampa del instrumento, apuntada para A-26**: el decodificador de consulta del *runtime* **no traduce
`+` por espacio** (RFC 3986, no `application/x-www-form-urlencoded`). Las primeras medidas de la búsqueda
mandaban `coy+coy`, que llega como la palabra `coycoy`, y daban `[]`. La web no lo sufre (`openapi-fetch` usa
`encodeURIComponent`, que manda `%20`), pero un cliente que codifique como formulario **busca otra cosa sin
que nada falle**.

### Nota de cierre de A-30 · los 500, el veredicto y lo que pide la ronda de arreglos (2026-12-08)

#### Los 500: una familia, no casos sueltos

| Hallazgo | Dato que entra | Quién dice que no | Código de Postgres |
|---|---|---|---|
| H-133 | `\u0000` en cualquier texto libre | Postgres (`text` no admite el nulo) | `22021` |
| H-133 | Una `letter` larga | El índice único del equipo | `54000` |
| H-136 | Un comentario con emojis | El `CHECK` del comentario | `23514` |
| H-128 | *Cualquier* petición mientras dura una transacción larga | El *pool* de `D-100` | `connectionRequestTimeout` |

**`ProblemMiddleware` no traduce ningún error de Postgres a 4xx**, y está bien que no lo haga: H-120 dejó
escrito que las restricciones son **segunda línea** y que la regla vive en el VO. Los tres primeros son los
sitios donde **la segunda línea resultó ser la primera**. El arreglo no es traducir `22021` o `23514` a 422,
sino **poner la regla en el VO** para que la base no llegue a verlo. El cuarto es otra cosa: no es un dato
malo de esa petición, sino de **otra**, y se cierra con H-128.

#### El veredicto

**Perspectiva 2 cerrada: siete bloques, 17 hallazgos (H-123 … H-139).**

| Severidad | Hallazgos |
|---|---|
| **S1** | **H-127** (el cuerpo sin tope), **H-128** (una lista de tramos que congela la API) |
| **S2** | **H-123** (nueve textos sin tope), **H-130** (la coordenada sin codificar), **H-131** (la URL con fragmento), **H-134** (caracteres invisibles y de control) |
| **S3** | H-124 (`triggerIngestion` y las claves desconocidas), H-125 (*spec* y código), H-133 (los 500 de la base), H-136 (el comentario contado dos veces), H-137 (el `id` del móvil) |
| **S4** | H-126, H-129, H-132, H-135, H-138, H-139 |

**La premisa de §1 no salta** (A-25 + A-26: dos S1, el umbral es *"más de dos"*). **La respuesta a la
pregunta de la perspectiva**, en una línea: **lo que entra por el Dominio es sólido; lo que no tiene dueño en
el Dominio, no.** Los VO con reglas de verdad (`PlayerName`, los rangos de H-111, `Slug`, `SeasonLabel`, la
foto) aguantan todo lo que se les ha tirado. Los hallazgos están donde **no hay VO**:
- **la cantidad**: el cuerpo (H-127) y las listas (H-128);
- **los textos que no son nombres**: H-123, H-134, H-133;
- **lo que sale hacia la federación**: H-130, H-131;
- **las costuras del directo**: H-136, H-137.

**Datos ya rotos en la base de trabajo: ninguno.** Consultado en `club_celtic-castilla` (solo lectura): cero
coordenadas con `#`, `&`, `%`, `?` o espacios (7 competiciones, 2 temporadas), cero `letter` no alfanuméricas
(113 equipos), ningún comentario de gol por encima de 450 (207 goles) y 4 tramos. **Los arreglos no necesitan
migración de limpieza**, y el servidor no está desplegado, así que no hay más bases que mirar.

**Antes del despliegue**, además de lo que ya tenía su dueño (H-77, H-114): **H-127 y H-128**. Los dos dejan
a todos los clubes sin servicio con una petición. **Antes de la auth**: nada de esta perspectiva. La lista de
§10 es lo que la perspectiva 3 se lleva.

### Nota de cierre de A-29 · ¿lo que acaba en disco o en red se trata como hostil? (2026-12-08)

**Un S4 (H-139). Nada nuevo que arreglar**: lo que este bloque temía de la URL ya lo encontró A-26 (H-130,
H-131), y el coste de la foto lo midió A-25 (H-129).

**Las dos entradas que no son JSON son las mejor defendidas del sistema**, y no por casualidad: son las
únicas que se diseñaron pensando en lo que podía llegar (`D-35` para la foto, *"falseado es 400"*;
`isOwnCalendarURL`, con su comentario sobre mayúsculas en el *host*). Lo que falló en A-26 no fue la puerta de
entrada de la URL, sino lo que se hace **después** con lo que se le saca.

### Nota de cierre de A-28 · ¿lo que entra se puede usar después? (2026-12-08)

**Dos S3 (H-136, H-137) y un S4 (H-138). Ningún H-103 nuevo.**

**La pregunta del bloque —el H-103 de cada escritura— tiene buena respuesta**: no hay ninguna escritura que
deje guardado algo que luego no se pueda leer. Es la consecuencia directa de H-108 (*"`Persistence`
reconstruye por el `init` que valida"*): cuando el mismo `init` guarda la puerta de entrada y la de salida,
lo que entra, sale. H-103 existió porque `provision-tenant` **no pasaba por el `init`**, y R-5 lo cerró.

**Lo que se rompe está en las costuras, no en el Dominio.** H-136 es la base midiendo distinto que el VO del
que se dice copia; H-137, un atajo antes de las comprobaciones que da por hecho que el cliente nunca se
equivoca de id. Los dos salen del directo (`D-165`, emojis tecleados en un móvil), que es lo último que se
construyó y lo que menos ha pasado por una auditoría.

**Las sospechas de A-24 para este bloque**: la del comentario, confirmada (H-136); la del `id` del móvil,
confirmada (H-137); la de la hora del reloj, **descartada** por `D-166`. Y la de `full_name` sin `CHECK`
queda en nota: el tope de 120 solo lo pone el VO, y como todo nombre de jugador pasa por `PlayerName`, hoy
no hace falta segunda línea.

### Nota de cierre de A-27 · ¿qué texto no debería entrar? (2026-12-08)

**Dos S2 (H-123 graduado, H-134), un S3 (H-133) y un S4 (H-135).**

**Hay dos clases de texto en el sistema, y solo una tiene dueño.** Los **nombres de jugador** tienen un VO
de verdad, `PlayerName`, escrito con cuidado (NFC, espacios Unicode, alfabeto cerrado, tope de 120), porque
son lo que se casa con la federación y lo que se busca. **Todo lo demás** —nombre del club, etiquetas de la
competición, letra del equipo, identificadores de federación, comentarios— pasa por un `trimmed.isEmpty`
copiado en ocho tipos, que solo sabe de tres caracteres. Los tres hallazgos de este bloque son ese hueco
visto desde tres sitios: **sin tope** (H-123), **sin alfabeto** (H-134) y, por eso, **un 500 cuando Postgres
pone el límite que el Dominio no puso** (H-133). El arreglo es uno: **un VO de etiqueta**, como `PlayerName`
pero sin la regla de las dos palabras.

**Lo que no se ha visto y se temía**: la equivalencia Unicode. Swift compara por equivalencia canónica, y el
único `UNIQUE` con texto libre (`letter`) tiene su comprobación previa en Swift. Por eso las dos formas de
`É` no hacen dos equipos. Es una protección **accidental**, que depende de que nadie quite la comprobación
previa confiando en el índice; conviene escribirla.

### Nota de cierre de A-26 · ¿se interpreta algo de lo que entra? (2026-12-08)

**Dos S2 (H-130, H-131) y un S4 (H-132). Cero S1.**

**La premisa de §1 no salta**: A-25 y A-26 suman **dos S1** (H-127, H-128), y el umbral es *"más de
dos"*. **La perspectiva sigue siendo auditoría.** Pero es un *no* justo, y conviene leerlo así: los dos S1
son **transversales**, y su arreglo es barato y no depende de ninguna decisión de negocio (un tope de cuerpo,
`maxItems` y un `INSERT` de lote). La ronda de arreglos debería empezar por ellos.

**Lo que dice el bloque.** Las tres piezas donde el plan temía inyección —SQL, tenant y disco— están
**cerradas por construcción**: todo va ligado o entre comillas de identificador, y lo que se interpreta es
siempre un dato **del servidor** (el *schema* de la fila, la clave de la foto que él generó). Lo que **sí** se
interpreta es lo único que **sale** del sistema: la coordenada hacia la RFFM. Y las dos formas en que se
rompe tienen el mismo origen que los S2 de la perspectiva 1 (H-105, H-115, H-121): **un dato de la
federación que el núcleo trata como texto opaco cuando no lo es**. La coordenada es *"opaca"* para el Dominio
(`D-74`), pero acaba **pegada dentro de una URL**, y quien la pega no la codifica.

**Por qué S2 y no S1**: rompen **una** competición, no el club entero. Pero son los primeros hallazgos de la
perspectiva cuyo arreglo **no se hace con la API**: una vez sincronizada, la coordenada está bloqueada, y lo
que la ingesta trajo con ella no lo borra el BFF.

**El método.** Un *script* de Ruby (`/tmp/a26-sql.rb`) que busca los bloques `.raw(…)` y `SQLQueryString(…)`
de cada fichero y clasifica cada `\(…)` por su etiqueta. **Ojo al repetirlo desde la sesión de Xcode**: la
*shell* es zsh y **no parte `$VAR` en palabras**, así que la lista de ficheros hay que pasarla con `xargs`.
- **A-26:** → **Confirmada por A-26: H-132.** El tenant **parece** cerrado: el *slug* se resuelve contra `public.tenants` antes de llegar al
  `SET LOCAL search_path TO \(ident:)`, y `X-Club` solo existe en `development`/`testing`. Hay que
  confirmarlo, no suponerlo.
- **A-26 / A-29:** → **Confirmada por A-26: H-130 y H-131.** `coordinate(fromCalendarURL:)` trocea la consulta a mano (`split` por `?`, `&` y `=`),
  sin decodificar; los valores se guardan y van a peticiones a la RFFM en cada pasada.

---

## 6-bis. La matriz de entradas

*La rellena A-24; los demás bloques, sus columnas.* De las 246 entradas, aquí van **las que no son UUID,
`enum` ni booleano** —esas las cumple el generado o el *handler* sin excepción (H-126)— más las listas, las
fechas y las que el plan señala.

| Operación | Entrada | Tipo | Declara el *spec* | Quién lo cumple (§5.5) | Tope (A-25/A-27) | Se interpreta (A-26) | Ida y vuelta (A-28) | Hallazgos |
|---|---|---|---|---|---|---|---|---|
| `updateClub` | `name`, `shortName` | texto | `minLength: 1` | Dominio (`Club.init`, `trimmed`) | **Ninguno** | | | H-123 |
| `updateClub` | `settings` | objeto vacío | `additionalProperties: false`, sin campos | Generado | — | | | — |
| `createSeason` | `label` | texto | `pattern ^\d{4}/\d{2}$` | Dominio (`SeasonLabel`) | Por el patrón | | | — |
| `createSeason` | `federationSeasonId` | texto | `minLength: 1` | Dominio (`Season.init`) | **Ninguno** | Se reenvía a la federación | | H-123 |
| `updateCompetition` | `divisionLabel`, `groupLabel` | texto | `minLength: 1` | Dominio (`Competition.swift:109`) | **Ninguno** | | | H-123 |
| `updateCompetition` | `federationCompetitionId`, `federationGroupId` | texto | `minLength: 1` | Dominio | **Ninguno** | **Sin codificar en la URL de la RFFM: inyecta parámetros** | Bloqueadas tras la primera pasada | H-123, **H-130** |
| `createTeam` | `letter` | texto anulable | `minLength: 1` | Dominio (`Team.swift:84`) | **Ninguno** | En la clave única (índice) | | H-123 |
| `previewFederationLink`, `linkTeamToFederation` | `federationCalendarUrl` | texto | `format: uri` | Adaptador de federación (`coordinate`) | Ninguno | **Se trocea a mano: guarda el fragmento y el `%26` sin decodificar** | La coordenada se guarda y se bloquea | **H-131**, H-130 |
| `linkTeamToFederation` | `ownTeamFederationId` | texto | `minLength: 1` | Dominio (`TeamRegistration.swift:99`) | **Ninguno** | Se compara con lo que publica la federación | | H-123 |
| `linkTeamToFederation` | `seasonLabel` | texto | **nada** | *Handler* (`SeasonLabel`) | Por el patrón | | | H-125 |
| `recordClockMark` | `at` | instante | `format: date-time` | Generado | — | | **Hora del cliente** | (A-28·5) |
| `createPlayer`, `updatePlayer` | `fullName` | texto | `minLength: 1`, `maxLength: 120` | Dominio (`PlayerName`) | 120, **sin `CHECK`** | | | (A-28·2) |
| `createPlayer`, `updatePlayer` | `birthYear` | entero | 1900–2100 | Dominio | Rango | | | — |
| `uploadPlayerPhoto` | cuerpo | binario JPEG/PNG | — | *Handler* (`maxPhotoBytes`) e `Imaging` | `maxPhotoBytes`, `maxPoints` | Se decodifica | Se reencoda | (A-25·2, A-29·1) |
| `getPlayerPhotoFile` | `photoKey` | texto | `pattern`, `maxLength: 40` | `Application` (`PhotoKey.init?`) | Por el patrón | Ruta de fichero: **cerrada** (`..`, otro club → 404) | | H-132 |
| `getPlayerPhotoFile` | `signature`, `expires` | texto, entero | `maxLength: 200`; `int64` | **Nadie** el tope; se compara | Ninguno | | | H-125 |
| `searchPlayerProfiles` | `q` | texto | `minLength: 3`, `maxLength: 120` | Dominio (`PlayerSearch`), **solo el mínimo** | **Ninguno** (el de la URL) | Una cláusula `LIKE` por palabra, **ligada y sin comodines** | | H-125, H-132 |
| `createAbsence`, `updateAbsence` | `startDate`, `expectedReturnDate`, `actualReturnDate` | fecha | `format: date` | *Handler* (`AbsenceHandler.swift:151`) | — | | Orden entre fechas → A-28·1 | — |
| Ausencia, tarjeta, gol (crear y editar) | `comment` | texto anulable | `maxLength: 500` | Dominio (`EntryComment`) y `CHECK` | 500, **contados distinto** | | | (A-28·2) |
| Cambio, gol, tarjeta, convocatoria (crear) | `id` | UUID opcional | `format: uuid` | *Handler* | — | | **Lo pone el móvil** (`D-165`) | (A-28·5) |
| `replaceSanctionBrackets` | `thresholds[]` | lista de enteros | `minimum: 1` por elemento | Dominio (`SanctionBracket.derive`) | **Sin `maxItems`: 109 KB congelan la API 17 s** | | **100.000 tramos: 12 s por lectura de estadísticas** | **H-128** |
| `createSubstitution` | `playersOut[]`, `playersIn[]` | listas de UUID | `minItems: 1` | Dominio (`Substitution`) | Sin `maxItems`, acotada por la convocatoria | | | H-129 |
| `triggerIngestion` | `competitionIds[]` | lista de UUID | `minItems: 1` | *Handler* | **Sin `maxItems` ni deduplicado: un `find` por id, en fila** | | | H-128 (por construcción) |
| **Las 21 escrituras JSON** | el cuerpo entero | — | — | **Nadie** | **Sin tope: ×4–5 en memoria, no se devuelve** | | | **H-127** |
| `triggerIngestion` | el cuerpo | objeto | **sin `additionalProperties: false`** | — | | **Una errata = la temporada entera** | | H-124 |
| Los tres paginados | `page`, `perPage` | entero | `page ≥ 1`, `perPage` 1–100 | *Handler* | Rango | | | — |
| `listIngestionRuns` | `limit` | entero | 1–100 | *Handler* | Rango | | | — |

---

## 7. Estado

| Bloque | Estado |
|---|---|
| A-24 | **Cerrado** 2026-12-08 — H-123…H-126, cero S1 |
| A-25 | **Cerrado** 2026-12-08 — H-127, H-128 (**dos S1**), H-129. **Un S1 más en A-26 dispara §1** |
| A-26 | **Cerrado** 2026-12-08 — H-130, H-131 (S2), H-132. **La premisa de §1 no salta** (dos S1 entre A-25 y A-26) |
| A-27 | **Cerrado** 2026-12-08 — H-133, H-134 (S2), H-135; H-123 graduado a S2 |
| A-28 | **Cerrado** 2026-12-08 — H-136, H-137 (S3), H-138; ningún H-103 nuevo |
| A-29 | **Cerrado** 2026-12-08 — H-139 (S4). Lo que temía de la URL lo encontró A-26 |
| A-30 | **Cerrado** 2026-12-08 — **perspectiva 2 cerrada**: 17 hallazgos, dos S1, cuatro S2. La premisa no salta |

---

## 8. Ronda de arreglos

Como en la perspectiva 1: **después** de cerrar A-30, en rama aparte, un arreglo por commit, con
`REQUIRE_DB=1 swift test --xunit-output` y el recuento de `<testcase>` antes de cada uno.

**Propuesta** (2026-12-08, pendiente de las decisiones de abajo). La numeración sigue la de la perspectiva 1
(R-1…R-9).

#### Ronda 1 · los S1, antes de cualquier despliegue

| Orden | Arreglo | Hallazgos | Qué | Prueba que lo cierra |
|---|---|---|---|---|
| **R-10** ✅ | El tope del cuerpo | H-127 | Un *middleware* **antes** del transporte generado que corte por `Content-Length` y, sin ella, al contar los bytes del flujo; 413 con `Problem`. La foto conserva su tope propio, que es mayor | Nivel 4: un cuerpo de tope + 1 → 413, **sin** llegar al *handler*; uno justo en el tope → el código de siempre |
| **R-11** ✅ | Las listas | H-128 | `maxItems` en el *spec* y en el Dominio (`SanctionBracket.derive`), y `replace` en un solo `INSERT`; `competitionIds` deduplicado y leído en **una** consulta | Nivel 4: tope + 1 umbrales → 422; la sonda de A-25 (una lectura concurrente durante el `PUT`) en verde |

#### Ronda 2 · los S2

| Orden | Arreglo | Hallazgos | Qué | Prueba que lo cierra |
|---|---|---|---|---|
| **R-12** ✅ | La coordenada hacia la federación | H-130, H-131 | La URL de salida con `URLComponents.queryItems` (cada valor codificado); la URL pegada leída con `URLComponents` (decodifica y separa el fragmento) y **parámetros repetidos rechazados** | Nivel 1: los casos de la sonda de A-26 (`&` inyectado, `#…`, `%26`, `grupo` repetido) |
| **R-13** ✅ | Un VO de etiqueta | H-123, H-134, H-133 (1) | El tipo que usan los nueve textos de H-123 en lugar de `trimmed.isEmpty`: la limpieza de `PlayerName` (NFC, espacios Unicode, sin control ni formato) **con tope**, sin la regla de las dos palabras; `trimmed` retirado | Nivel 1 sobre el VO; nivel 4: los casos de la sonda de A-27 → 422 |

#### Ronda 3 · los S3 baratos

| Arreglo | Hallazgos | Qué |
|---|---|---|
| **R-14** ✅ | H-124 | `additionalProperties: false` en `TriggerIngestionRequest` |
| **R-15** ✅ | H-125 | El tope de `q` en `PlayerSearch`; `$ref: SeasonLabel` en el `seasonLabel` del enganche |
| **R-16** ✅ | H-136 | Que el VO y el `CHECK` del comentario cuenten lo mismo |
| **R-17** ✅ | H-137 | Enmienda a `D-165`: el mismo `id` con otro partido o equipo, 409 |

#### Nota de cierre de la ronda de arreglos (2026-12-08)

**Ocho arreglos, once hallazgos cerrados**: los dos S1 (H-127, H-128), los cuatro S2 (H-123, H-130, H-131, H-134) y
los cinco S3 (H-124, H-125, H-133, H-136, H-137). **1.611 tests** (1.570 + 41), cero fallos; cada arreglo en su
commit, con la batería pasada y sus tests en rojo antes. Tres códigos nuevos en `ProblemCode` (`BODY_TOO_LARGE`,
`TOO_MANY_ITEMS`, `ID_ALREADY_USED`); el censo del contrato, en `0`. **Una migración nueva, la 35ª: hay que pasar
`migrate-tenants`.**

**Lo que los arreglos encontraron y la auditoría no**:

- **R-10**: `collect(max:)` de Vapor **no mira el máximo** si el cuerpo ya está en búfer, y corta con `>=`. Y una
  mutación destapó que el primer test del cuerpo sin `Content-Length` no vigilaba lo que decía: en `VaporTesting`
  ese cuerpo llega en flujo. Ahora cada camino tiene su test, cada uno con su mutación.
- **R-12**: `URLComponents.queryItems` no es una garantía de codificación —depende de la versión de Foundation—, y
  las dos rutas con código (ficha y acta) dejaban pasar `/`.
- **R-13**: `TeamRegistration.linked` construía con el `init` privado y **no validaba nada**: el código del enganche
  no pasaba ni por la regla de *no vacío*. Y antes de endurecer una regla que también se usa al leer, se comprobó la
  base de trabajo: limpia, salvo un rótulo de la RFFM con un espacio al final, que ahora se lee sin él.

**Lo que se apartó del plan, y está en cada fila**: R-11 no añade un `find` de varias al puerto (con el tope, cien
consultas); R-13 es un espacio de nombres que limpia `String` y no un tipo por propiedad, y deja `trimmed` en los dos
tipos que solo escribe la ingesta; R-15 deja la firma de la foto sin tope.

#### Decisiones del desarrollador antes de empezar

1. **Los topes** (regla 13): ¿cuánto mide el cuerpo de una petición JSON (R-10), cuántos tramos de sanción y
   cuántas competiciones por petición (R-11), y cuánto cada texto de H-123 (R-13)?
2. **Qué es *"500 caracteres"*** para quien escribe un comentario (R-16): ¿lo que ve (grafemas, y el
   `CHECK` fuera o en `unicodeScalars`) o lo que cuenta la base?
3. **Qué es *"el mismo"* evento** en un reenvío del directo (R-17): ¿basta partido y equipo, o hay que
   comparar el cuerpo entero?
4. **¿Rondas 2 y 3 en la misma rama que la 1**, como se hizo en la perspectiva 1?

**Decididas el 2026-12-08** (el desarrollador):

1. **Los topes**: los recomendados, salvo competiciones por petición, que son **100** → [`D-171`].
2. **500 caracteres visibles** (grafemas), y el `CHECK` como tope de seguridad amplio → [`D-172`].
3. **Reenvío = mismo partido y equipo** (y jugador en tarjetas y convocatorias); si no, 409 → [`D-173`], enmienda
   a `D-165`.
4. **Una sola rama**, `feature/auditoria-3-p2-fixes`, con las tres rondas en orden y un commit por arreglo.
   Base: **1.570 tests**, 0 fallos, 3 omitidos.

---

## 9. Decisiones del desarrollador

1. **¿Entran las respuestas de la federación?**
   → **Decidido (2026-12-08): solo como un punto** (A-29·3: ¿pasan por los mismos VO que el BFF?), no un
   bloque. El adaptador y su *parser* tienen sus tests contra volcados reales.
2. **¿Contra qué se mide?**
   → **Decidido (2026-12-08): contra datos inválidos, no contra un atacante.** No hay autenticación ni
   autorización: todo el mundo puede hacer todo, así que lo único que se puede auditar hoy es que **un dato
   inválido no rompa operaciones futuras**. La escala de §2 está escrita con ese criterio, y lo que solo
   tiene sentido frente a un atacante va a §10.
3. **¿Fichero aparte o sección dentro de `Plan de auditoría-003.md`?**
   → **Decidido (2026-12-08): fichero aparte**, y la perspectiva 3 tendrá el suyo: cuando haya auth, la
   lista de §10 es su punto de partida.

---

## 10. Lo que se pasa a la perspectiva 3

> **Cerrada con A-30** (2026-12-08): nueve preguntas. Es el punto de partida del fichero de la perspectiva 3.

Preguntas que salen al preparar o ejecutar esta perspectiva y que **solo tienen sentido con un actor que
quiere hacer daño o que no debería poder hacer algo**. Se anotan aquí y no se auditan.

| De | Pregunta | Por qué espera a la auth |
|---|---|---|
| Preparación | ¿Algún error devuelve lo que entró? (`RFFMURLError.notThisFederation(url:)` lleva la URL del cliente; `ProblemMiddleware` con `exposesInternalDetail` fuera de producción) | El eco solo es problema si quien lo lee no debía verlo |
| Preparación | Los metadatos de la foto (EXIF con GPS de un menor): ¿se quitan al reencodar? | Es privacidad, no validez; con el reencodado de A-29·1 se sabrá de paso |
| Preparación | El enlace firmado de `getPlayerPhotoFile`: caducidad, qué firma, si sirve para otro jugador | Es acceso |
| Preparación | `triggerIngestion` y `linkTeamToFederation`: cuántas peticiones a la federación provoca cada llamada, y qué impide repetirla mil veces | Con autorización, la pregunta es *quién* puede dispararla |
| Preparación | Texto del cliente en los logs sin escapar (saltos de línea que falsifican entradas) | Solo importa frente a alguien que lo busque |
| Preparación | Elegir otro club por el *host* o por `X-Club` | Es la resolución de tenant con *claims* (§7.2) |
| A-25 | La foto cuesta ~300 MB y decenas de segundos de CPU en el borde de `D-116`, y **no hay límite de subidas a la vez** | Es volumen deliberado: con autorización, la pregunta es cuántas a la vez y quién |
| A-25 | Un JSON mal formado devuelve en `detail` el `DecodingError` entero del *runtime* | Es eco: lo que entró vuelve a salir |
| Preparación | `RequestTraceMiddleware` y su doble candado: ¿aguanta en cualquier entorno que no sea `development`/`testing`? | Es fuga de datos personales, no validez |
