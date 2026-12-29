# Anexo de Decisiones · Bitácora de decisiones de diseño del backoffice

- **Estado:** vivo — se añade una entrada cada vez que se descarta una alternativa
- **Fecha:** 2026-10-15. Las catorce primeras entradas se **trasladaron** del LLD-B, cerrado el 2026-10-14:
  no son decisiones nuevas, solo cambian de sitio
- **Documento principal:** [Backoffice LLD-001](./Backoffice%20LLD-001.md)

> **Qué es este anexo.** El **por qué** del diseño de la web: qué alternativa había, por qué se descartó, qué
> se eligió y **qué se asume a cambio**. El LLD-B dice la regla en una línea y enlaza aquí.
>
> **Por qué existe.** Por lo mismo que la bitácora del backend ([D-26]): un LLD que mezcla la regla con su
> discusión se vuelve difícil de usar como referencia al construir.
>
> **Cómo se lee.** No de corrido: se entra por el índice o por el enlace `[DW-nn]` desde el LLD-B o el plan.
> Cada entrada se entiende sola.
>
> **Ámbito.** Solo las decisiones de **diseño de la web**. Las **tecnológicas** (Vue, PrimeVue, Fly.io, las
> herramientas de pruebas) viven en el [ADR-Backoffice-001](./ADR-Backoffice-001.md). Las que cambian **lo que
> responde el servidor** van en la [bitácora del backend](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md)
> aunque las pida una pantalla, porque las apps del móvil usarán las mismas respuestas.

---

## Índice

| Id | Decisión | Impacta (LLD-B) |
|---|---|---|
| **Cómo está hecha por dentro** | | |
| **DW-01** | Tres partes, y la frontera entre ellas la vigila el revisor de código | §1.2 |
| **DW-02** | Los datos van bajo `/api/v1`; el servidor sigue en `/v1` | §1.3 |
| **DW-03** | Cada pantalla pide sus datos al entrar: sin memoria entre pantallas | §2.4, §3.3 |
| **DW-04** | Un solo límite de 30 s, por encima de los 20 s que el servidor espera a la federación | §3.4, §4.4 |
| **DW-05** | El «cargando…» se enseña desde el primer momento | §3.1, §3.5 |
| **DW-19** | Las acciones de una fila son iconos con su texto por ratón y por teclado, no un menú ⋮ ni botones con texto | §3.7 |
| **DW-20** | Lo que está en marcha se refresca solo, cada 10 s y como mucho 5 minutos | §2.4 |
| **DW-21** | Un nulo puede llegar como clave ausente, y la web los trata igual | §3.8 |
| **DW-24** | El club que pide el marco al arrancar lo leen también las pantallas, de un sitio común | §2.1 |
| **Cómo se comporta** | | |
| **DW-06** | El campo de un error se lee del texto de `detail`, sin esperar a un campo `field` | §4.3, §4.5 |
| **DW-07** | Las reglas de los formularios se leen del catálogo con Ajv | §5.1 |
| **DW-08** | Dos personas editando lo mismo: se queda lo último que se guardó | §5.6 |
| **DW-09** | En el camino va el identificador del servidor, no un nombre legible | §6.3 |
| **DW-22** | La temporada va en el camino de lo que es de una temporada; en la portada, detrás de `?` | §2.2, §6.4, §6.5 |
| **DW-18** | Un 502, 503 o 504 sin código es «no se ha podido conectar»: es el recepcionista, no el servidor | §4.1, §4.4 |
| **Las reglas del negocio en la pantalla** | | |
| **DW-10** | Lo que no se permite nunca se oculta; lo que se permite a veces se desactiva con el motivo a la vista | §7.4, §10 |
| **Lo transversal** | | |
| **DW-11** | Un club por dirección, sin selector de club | §8.2, §12 |
| **DW-12** | Modo claro y oscuro, aunque los bocetos son solo oscuros | §9.3, §9.4 |
| **DW-23** | La racha pinta el número de cada jornada sobre el color del resultado; un solo partido, su letra V, E o D | §9.4 |
| **DW-26** | Lo de una temporada archivada se ve en tono de archivo: otro fondo, también en las tablas, y un sello | §9.9 |
| **Las pruebas** | | |
| **DW-13** | Los clubs de los escenarios llevan el prefijo `bo_` | §11.2 |
| **DW-14** | La federación falsa va detrás del servidor, y eso no es un simulacro | §11.3 |
| **DW-15** | Las pruebas de piezas buscan por papel y nombre, y por eso Testing Library usa la versión 10 de su parte común | §11 |
| **DW-16** | TypeScript 5.9 y no 6, para que los tipos se fabriquen del catálogo sin forzar nada | §1.1 |
| **DW-17** | «Cargando» y «error» se prueban reteniendo la petición y parando el servidor de pruebas, sin simulacros | §11.5 |

---

## Cómo está hecha por dentro

### DW-01 · Tres partes, y la frontera entre ellas la vigila el revisor de código

**Qué hay que decidir.** Cómo se reparte el código de la web para que se pueda probar sin simular el servidor,
que es lo que pide el ADR (decisión 6).

**Decisión.** Tres partes —**pantallas** (`screens/`), **piezas** (`components/`) y **conexión** (`api/`)—, y
cada una solo usa la de debajo. Las piezas **no pueden** hablar con el servidor.

**Por qué este reparto: se ve desde las pruebas.** Las **piezas** se prueban con Vitest pasándoles datos, como
a una función; las **pantallas**, en los escenarios BDD contra el servidor real. No queda nada a medio camino
—una pieza que pide sus propios datos— que obligue a simular el servidor para probarla.

**Por qué la regla la comprueba una herramienta.** Es la misma idea que las capas del servidor (LLD del
backend §2.2, [D-01]): las dependencias van en un solo sentido, y **eso no se deja a la buena voluntad**. El
revisor de código (ESLint) da error si un fichero de `components/` usa algo de `api/`, antes de ejecutar nada.

---

### DW-02 · Los datos van bajo `/api/v1`; el servidor sigue en `/v1`

**Qué hay que decidir.** Con qué comienzo pide la web los datos, sabiendo que en producción la web y la API
comparten dirección (nota de CORS) y el servidor contesta hoy en `/v1/…`.

**La alternativa descartada: pedir directamente en `/v1/…`.** No toca nada, pero al leer una dirección no se
sabe a la primera si es de datos o de la web: `/v1/teams` podría ser una pantalla.

**Decisión.** Desde el navegador, siempre `/api/v1/…`. El recepcionista (Vite en local, Caddy en producción)
quita el `/api` al pasarle la petición al servidor, que **no cambia**.
`https://celtic-castilla.miapp.com/api/v1/teams` se lee como datos sin conocer el proyecto.

**Lo que se asume a cambio.** La misma petición tiene **dos formas de escribirse**, según por dónde entre:
`/api/v1/…` por el recepcionista (la web, las apps del móvil, la prueba de humo) y `/v1/…` directo al servidor
(sus pruebas y un `curl` al 8080). **Lo que lo controla:** una dirección con `/api` que llega al servidor sin
pasar por el recepcionista da «no encontrado», y esa es la pista de que alguien se lo saltó.

---

### DW-03 · Cada pantalla pide sus datos al entrar: sin memoria entre pantallas

**Qué hay que decidir.** Si la web guarda en memoria lo que ya descargó para enseñarlo al volver a una
pantalla.

**La alternativa descartada.** Una herramienta que guarda en memoria lo ya descargado (Pinia Colada, TanStack
Query) y, al volver a una pantalla, enseña al momento lo que tenía mientras lo actualiza por detrás.

**Decisión.** Cada pantalla pide sus datos al entrar, también al volver a una que ya se había visto, y no se
guarda nada en memoria entre pantallas. Tras guardar un cambio, la pantalla vuelve a pedir lo que enseña.

**Razones:**

- **Siempre se ve lo que hay en el servidor**, también lo que acaba de cambiar un compañero. Lo grave en
  esta web no es esperar un momento, sino corregir un acta mirando datos viejos.
- **No hay que acordarse de nada después de guardar.** Con datos guardados, cada cambio obliga a decir qué
  otros datos ya no valen; si se olvida, la pantalla enseña algo que ya no es verdad.
- **Las pruebas ven lo que respondió el servidor**, sin una pantalla que cambia sola después de aparecer y
  pasos que tienen que esperar a que se asiente.
- **El coste es pequeño:** pocos usuarios, un servidor que responde rápido y pantallas que piden poco.

**Lo que se asume a cambio.** Un «cargando…» corto al entrar en cada pantalla (LLD-B §3).

**Cuándo se revisa.** Si una pantalla **se mide** lenta. Entonces se añade la memoria solo donde haga falta. Es
barato porque todas las peticiones salen de `api/` ([DW-01]).

---

### DW-04 · Un solo límite de 30 s, por encima de los 20 s que el servidor espera a la federación

**Qué hay que decidir.** Cuánto espera la web una respuesta antes de rendirse, y si el límite es el mismo para
todas las peticiones.

**Decisión.** **30 segundos, uno solo para todas.**

**Por qué 30 y no menos.** La vista previa del enganche con la federación
(`POST /v1/teams/{id}/federation-link/preview`) pregunta **en directo** a la federación, y el servidor espera
hasta **20 segundos** antes de dar su propio error (`backend/Sources/Federation/HTTPFederationTransport.swift`,
LLD del backend §2.3-c). Ese error dice más («la federación no responde») que el de la web («el servidor no
responde»). Si la web se rindiera antes de los 20 s, ese mensaje no llegaría nunca.

**Lo que hay que vigilar.** El número depende de otro que vive en el servidor. **Si alguna vez se sube el
límite del servidor, hay que subir este por encima.**

---

### DW-05 · El «cargando…» se enseña desde el primer momento

**Qué hay que decidir.** Si el «cargando…» aparece en cuanto se pide, o tras una pequeña espera, para que no
parpadee cuando la respuesta llega enseguida.

**La alternativa descartada.** Esperar unos milisegundos y enseñarlo solo si la respuesta no ha llegado.

**Decisión.** Se enseña **en cuanto se pide**.

**Lo que se asume a cambio.** Puede parpadear un instante con un servidor rápido. A cambio, **la pantalla se
comporta siempre igual**, y el escenario que comprueba el estado *cargando* no depende de la velocidad del
servidor.

---

## Cómo se comporta

### DW-06 · El campo de un error se lee del texto de `detail`, sin esperar a un campo `field`

**Qué hay que decidir.** Cómo sabe la web junto a qué campo del formulario enseñar un error de valor
(`INVALID_VALUE`, 422, y `NOT_EDITABLE_AFTER_SYNC`, 409), si el error del servidor no trae un campo que lo
diga.

**Lo que hay hoy.** El servidor escribe `detail` siempre igual: `<campo>: <motivo>` (`name: no puede estar
vacío`). Y el catálogo ya dice que `detail` «nombra el campo, para que la UI pueda señalarlo» (`openapi.yaml`,
respuesta 422 de `PATCH /club`), aunque no dice el formato exacto.

**La alternativa descartada: añadir ahora un campo `field` al error.** El servidor comprueba **un campo cada
vez** (el Dominio se para en el primer error). Lo que de verdad hace falta es que devuelva **todos los errores
a la vez**, y con ese cambio habrá que decidir cómo viaja el campo de cada uno. Añadir `field` antes sería
tocar el error dos veces.

**Decisión.** La web lee ese formato tal cual. **Es un acuerdo publicado, no un truco**: depende de algo que
el catálogo ya promete, y lo que falta —escribir el formato exacto en el catálogo— se hace con la portada.

**Lo que hay que vigilar.** Si el servidor cambia el formato, el error deja de salir junto a su campo. Lo
vigila un escenario BDD que provoca un error de valor y comprueba dónde sale.

**Cuándo se revisa.** Cuando el servidor aprenda a devolver todos los errores de valor a la vez.

---

### DW-07 · Las reglas de los formularios se leen del catálogo con Ajv

**Qué hay que decidir.** De dónde saca la web las reglas para comprobar un formulario antes de enviarlo
(obligatorio, longitud, lista cerrada…), sabiendo que el servidor ya las tiene escritas en el catálogo.

**Las dos alternativas descartadas.**

| Opción | Por qué no |
|---|---|
| Escribirlas a mano en la web | Una segunda copia de las reglas, que se queda atrás el día que cambie el catálogo |
| Generar código de comprobación a partir del catálogo | Funciona, pero añade otra cosa generada que mantener para conseguir lo mismo que la siguiente |

**Decisión.** El catálogo es **OpenAPI 3.1**, y en esa versión cada dato se describe en un formato estándar de
reglas (*JSON Schema*). Un comprobador ya hecho, **Ajv**, lee esas reglas **tal cual**, sin traducirlas ni
generar código, y devuelve todos los fallos con su campo.

**Amplía la decisión 3 del ADR**, que generaba del catálogo «solo las descripciones de los datos». La idea es la
misma —una sola fuente de verdad, sin copias a mano— y no añade código generado: Ajv usa la descripción que ya
está en el catálogo.

**Lo que se asume a cambio.** Lo que el catálogo no puede describir lo sigue comprobando solo el servidor (que
ya exista un equipo igual, un nombre que solo tiene espacios…), y llega como error, de uno en uno. **El
servidor sigue siendo quien manda**: la comprobación de la web solo ahorra un viaje y enseña todos los fallos
juntos.

**Cómo llega el catálogo a la web** (añadido el 2026-10-23, con la rebanada 2,
[su decisión 3](./Plan%20de%20desarrollo%20R2%20Alta%20de%20equipo-001.md)). La web se ejecuta en el navegador y
no puede leer `openapi.yaml`, y el servidor no lo publica. Así que llega **igual que las descripciones de los
datos**: `npm run gen:api` genera, además de `schema.d.ts`, un `src/api/schemas.json` con solo los esquemas
(`components/schemas`, con esa estructura para que sus `$ref` sigan valiendo), sin guardarlo en el repositorio.
Tipos y reglas salen del mismo catálogo, a la vez: la web nunca comprueba con unas reglas distintas de las de los
tipos con los que compiló. Se descartaron importar el `.yaml` al compilar (una pieza más de Vite, y el catálogo
entero dentro de la web) y pedírselo al servidor al abrir (podría ser otro catálogo que el de los tipos).

- **Las piezas**: `ajv` 8 con `Ajv2020` (el catálogo es OpenAPI 3.1, que es JSON Schema 2020-12), `ajv-formats`
  para `format: uuid`, y `yaml` para leer el catálogo en `gen:api`.
- **Ajv en modo estricto**: las palabras de OpenAPI que no son de JSON Schema (`discriminator`…) se le declaran,
  en vez de apagarlo, para que una regla mal escrita siga saltando.
- **El mensaje de un `pattern` lleva el ejemplo del catálogo** (`examples`): «El formato no es válido. Por
  ejemplo: 2024/25». Sigue sin haber texto por campo escrito a mano.
- **Lo que supone para el despliegue**: el fichero nace al compilar y viaja dentro de `dist/`. La web solo hay que
  recompilarla cuando cambia el catálogo; las reglas de cómo se coordina con el servidor, pendientes de la
  rebanada 16, están en el plan del backoffice (§4).

---

### DW-08 · Dos personas editando lo mismo: se queda lo último que se guardó

**Qué hay que decidir.** Qué pasa si dos personas abren y guardan lo mismo a la vez.

**La alternativa descartada.** Detectar el choque y avisar a la segunda persona. Hoy el servidor no detecta
ese choque.

**Decisión.** **Se queda lo último que se guardó**, sin aviso.

**Por qué se acepta.** Los usuarios son pocos y rara vez tocarán lo mismo a la vez.

**Cuándo se revisa.** Si algún día molesta. Y entonces **se resuelve en el servidor, no en la web**.

---

### DW-09 · En el camino va el identificador del servidor, no un nombre legible

**Qué hay que decidir.** Cómo se nombra cada equipo, partido o jugador en la dirección
(`/equipos/:id/plantilla`).

**La alternativa descartada.** Un nombre legible: `/equipos/cadete-a`. Exigiría añadir ese dato al servidor y
mantener que no se repita.

**Decisión.** `:id` es **el identificador que da el servidor** (un UUID): `/equipos/3f2a91c4-…/plantilla`.

**Lo que se asume a cambio.** Una dirección larga e ilegible. Se acepta porque es una herramienta interna en la
que casi nadie escribe los caminos a mano, y no pide nada al servidor.

---

## Las reglas del negocio en la pantalla

### DW-10 · Lo que no se permite nunca se oculta; lo que se permite a veces se desactiva con el motivo a la vista

**Qué hay que decidir.** Qué ve el usuario ante una acción que no puede hacer: nada, un botón desactivado, o
un botón que al pulsarlo da error.

**Decisión.**

- **Lo que no se permite nunca, no aparece.** En un partido no hay botón «Borrar».
- **Lo que se permite a veces aparece desactivado y con el motivo escrito**, por ejemplo: «No se puede borrar:
  el equipo está sincronizado con la Federación». *(Decía «Para dejar de gestionarlo, libéralo»; corregido el
  2026-10-25: liberar deshace una reclamación, no un enganche. Dejar de sincronizar no existe todavía; es de la
  rebanada 13.)* Así el usuario sabe que la
  acción existe y qué le falta para poder hacerla.

**La alternativa descartada para el motivo: un globo al pasar el ratón.** No lo ve quien usa el teclado ni
quien usa un lector de pantalla (LLD-B §10). Por eso el motivo va **escrito en la pantalla**.

---

## Lo transversal

### DW-11 · Un club por dirección, sin selector de club

**Qué hay que decidir.** Si dentro de la web se puede cambiar de club.

**La alternativa descartada.** Un selector de club dentro de la web.

**Decisión.** **No hay forma de cambiar de club dentro de la web.** Cambiar de club es abrir otra dirección, y
eso arranca la web desde cero, con la memoria vacía.

**Por qué.** Así **los datos de dos clubes no se pueden mezclar nunca**, ni por una respuesta que llega tarde
ni por algo que quedó en memoria.

**Cuándo se revisa.** Si algún día una persona trabaja para dos clubes, lo resolverá el inicio de sesión
(LLD-B §12).

---

### DW-12 · Modo claro y oscuro, aunque los bocetos son solo oscuros

**Qué hay que decidir.** Si la web tiene solo el modo oscuro de los bocetos del móvil o también uno claro.

**La alternativa descartada.** Solo oscuro, como los bocetos.

**Decisión.** **Los dos, con un interruptor.** La primera vez se sigue la preferencia del sistema; después
manda la elección del usuario.

**Por qué.** El fondo oscuro va bien en el móvil, pero en el ordenador, que es donde más se usará el backoffice
(ADR §1), el contexto cambia: oficinas con luz, pantallas grandes, ratos largos.

**Lo que se asume a cambio.**

- **Cada color tiene dos valores**, uno por modo, y todo texto tiene que leerse en los dos. Por eso el análisis
  de axe mira cada pantalla dos veces.
- **Se guarda una cosa en el navegador**, la elección del modo: es la única excepción con nombre a «en el
  navegador no se guarda nada» (LLD-B §2.3).

---

## Las pruebas

### DW-13 · Los clubs de los escenarios llevan el prefijo `bo_`

**Qué hay que decidir.** Cómo se llaman los clubs que crea cada escenario, para poder barrerlos después sin
tocar nada más.

**Las alternativas descartadas: `e2e_` o `test_`.** Las pruebas del backend borran al arrancar los *schemas*
con esos dos prefijos (`TestEnvironment.swift`, `disposableSchemaPrefixes`). Si los escenarios los usaran, una
pasada de las pruebas del backend se llevaría los clubs de un escenario a medias.

**Decisión.** **`bo_`**. Y al revés: el barrido de los escenarios solo toca `bo_`, así que tampoco se lleva lo
del backend.

---

### DW-14 · La federación falsa va detrás del servidor, y eso no es un simulacro

**Qué hay que decidir.** Cómo preparan los escenarios los datos que solo trae la federación (partidos,
competiciones, clasificación), si el ADR prohíbe simular el servidor y esos datos no se pueden crear por el
servidor (LLD-B §7).

**Decisión.** Una **federación falsa**: un servidor pequeño que devuelve las respuestas grabadas que ya usa el
backend, puesto en el lugar de rffm.es. El escenario engancha el equipo y **ejecuta la ingesta de verdad**,
como en producción.

**Por qué no contradice el «sin simulacros» del ADR.** **No sustituye a nada nuestro**: se pone detrás del
servidor, no delante. El «sin simulacros» hablaba de nuestro servidor, que aquí funciona entero. Es lo mismo
que hacen las pruebas del backend, que nunca llaman a la federación de verdad. Y de paso la ingesta queda
probada.

**Por qué una sola técnica.** Sirve igual para los `Given` de la portada que para las pantallas en las que el
servidor llama a la federación en ese momento (el enganche). Cada escenario elige su `Given`; por debajo,
siempre la misma pieza.

**Lo que se asume a cambio.** Si un escenario necesita algo que no está grabado, hay que grabar una respuesta
nueva.

---

### DW-15 · Las pruebas de piezas buscan por papel y nombre, y por eso Testing Library usa la versión 10 de su parte común

**Qué hay que decidir.** El ADR eligió Testing Library porque busca las cosas como lo haría un usuario
(decisión 6): «el botón que dice *Dar de alta*». Eso es buscar por **papel** (botón, párrafo, encabezado…) y
**nombre**, y es lo que hace que una prueba de piezas compruebe de paso la accesibilidad: si la búsqueda no
encuentra el botón, un lector de pantalla tampoco. Al montar las pruebas (`R0.2`, 2026-10-16) apareció que
Testing Library para Vue, en su última versión (8.1), trae dentro una versión vieja (9.3) de
`@testing-library/dom`, la parte que hace las búsquedas. Esa versión no conoce algunos papeles: buscar un
párrafo por su papel fallaba antes de comparar nada.

**La alternativa descartada: dejarla y buscar por texto cuando un papel no se reconozca.** No cuesta nada
hoy, pero una búsqueda por papel que falla sin motivo a la vista es justo el rojo que no prueba nada
(Plan backoffice §2.3), y cada vez habría que averiguar si falla la pieza o la herramienta.

**Decisión.** Obligar a Testing Library para Vue a usar la **10.4**, la misma que ya usa jest-dom, con
`overrides` en `package.json`. Comprobado: el párrafo y un botón se encuentran por su papel, y el
`package-lock.json` solo pierde los 67 paquetes de la copia vieja, sin añadir ni cambiar ninguno.

**Lo que se asume a cambio.** Testing Library para Vue no está hecho para la 10, aunque funciona. Si algún
día da problemas, se quita el `overrides` y se vuelve a buscar por texto donde un papel no se reconozca. Y
cuando salga una versión de Testing Library para Vue que traiga la 10, el `overrides` sobra.

---

### DW-16 · TypeScript 5.9 y no 6, para que los tipos se fabriquen del catálogo sin forzar nada

**Qué hay que decidir.** El ADR decidió que la web saca sus tipos de datos del catálogo (decisión 3), y la
herramienta que los fabrica es `openapi-typescript` (LLD-B §1.1). Al montarla (`R0.3`, 2026-10-16), su última
versión (7.13, de junio de 2026) **no se dejaba instalar**: solo acepta TypeScript 5, y la plantilla de Vite
había traído TypeScript 6.

**La alternativa descartada: instalarla ignorando el aviso** (`--legacy-peer-deps`). Se instala, pero nadie
garantiza que fabrique bien los tipos con TypeScript 6, y un tipo mal fabricado es un error que el editor no
avisaría: la herramienta que tiene que vigilar el catálogo sería la primera sin vigilar. Además, el aviso se
queda apagado para todos los paquetes, no solo para este.

**Decisión.** **TypeScript 5.9.3**, la última de la serie 5. Con ella encaja todo sin forzar nada: Vue,
`vue-tsc` y la configuración de Vue aceptan cualquier versión desde la 5.8. Comprobado: en el
`package-lock.json` solo cambia TypeScript, y los tipos, las pruebas y la fabricación de la web siguen en
verde.

**Lo que se asume a cambio.** La web va una versión de TypeScript por detrás de la que trae Vite. Cuando salga
una versión de `openapi-typescript` que acepte TypeScript 6 (o 7), se puede subir.

---

### DW-17 · «Cargando» y «error» se prueban reteniendo la petición y parando el servidor de pruebas, sin simulacros

**Qué hay que decidir.** Cada pantalla tiene cuatro estados (LLD-B §3.1), y los escenarios tienen que probar
los cuatro. Pero el ADR no admite simulacros (decisión 6), y el servidor de pruebas contesta en milisegundos:
«cargando» dura demasiado poco para verlo, y el servidor no falla si nadie lo tumba. Se decidió con la portada
([Plan R1, decisión 4](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md)).

| Opción | Por qué no |
|---|---|
| Un retraso de mentira en el servidor | Sería código del servidor que solo existe para las pruebas |
| Probar «cargando» solo con Vitest | La pantalla entera quedaría sin probar en ese estado |
| Que Playwright guarde la respuesta y la entregue más tarde | Funciona, pero Playwright tendría que coger la respuesta y volver a servirla él. Retener la petición es más sencillo y no toca la respuesta |

**Decisión.**

- **Cargando: se retiene la petición.** Playwright la para antes de que salga, el escenario comprueba el
  «cargando» y luego la suelta tal cual. Llega al servidor de verdad y la respuesta vuelve sin que nadie la
  toque. Solo cambia **cuándo** sale.
- **Error de servidor: se para el servidor de pruebas** (el 8081) y se vuelve a arrancar al acabar, que cuesta
  0,25 s (medido en `R0.9`). Nunca se toca el servidor del desarrollador ni su Postgres.
- **Hay dos errores de servidor, y se prueban por separado.** Lo primero que pide la web es el club: con el
  servidor parado antes de abrir, sale **la página entera** (LLD-B §8). Para el error **dentro de la
  pantalla**, se retiene su petición, se para el servidor y se suelta: va a un servidor parado y falla de
  verdad. Después se arranca otra vez y *Reintentar* tiene que traer los datos.

**Por qué no es un simulacro.** Es el argumento de [DW-14]: todo es de verdad salvo lo que no se puede
controlar. La petición y la respuesta son las del servidor; el fallo es un servidor parado de verdad. El
escenario solo elige el momento.

**Lo que se asume a cambio.** Parar el servidor de pruebas solo es seguro porque **los escenarios se ejecutan
de uno en uno** (`cucumber.mjs` no pide ejecución en paralelo). Si algún día se ejecutan en paralelo, estos
escenarios necesitarán su propio servidor.

---

### DW-18 · Un 502, 503 o 504 sin código es «no se ha podido conectar»: es el recepcionista, no el servidor

**Qué hay que decidir.** Qué enseña la web cuando el servidor está caído. La web no habla con él directamente:
pasa por el recepcionista (Vite en desarrollo, Caddy en producción, LLD-B §1.3). Medido el 2026-10-18, con la
web apuntando a un servidor que no existe:

```
HTTP/1.1 502 Bad Gateway
Content-Type: text/plain
(cuerpo vacío)
```

Así que la web **no ve un fallo de conexión**: ve un error **sin código**. Con la regla del LLD-B §4.1, el
número elige un mensaje genérico de su familia, y saldría «error del servidor» **sin** *Reintentar*. Es justo
el fallo pasajero para el que existe el botón.

**Decisión.** Un **502, 503 o 504 sin código** es «No se ha podido conectar con el servidor», **con
*Reintentar***. Los 502 y 504 que manda el propio servidor (los de la federación, `INGESTION_FAILED`) traen su
`code`, así que no se confunden: sin código solo puede venir del recepcionista.

**Lo que se asume a cambio.** Si algún día delante del servidor hubiera otra pieza que contestara con su propio
cuerpo de error (un balanceador con página HTML, por ejemplo), seguiría sin traer `code` y caería en esta
regla, que es lo correcto. Lo que no cubre es un recepcionista que contestara 500: ése seguiría siendo «error
del servidor».

---

### DW-19 · Las acciones de una fila son iconos con su texto por ratón y por teclado, no un menú ⋮ ni botones con texto

**Qué hay que decidir** (2026-10-25, rebanada 3). La portada tiene que dejar hacer cosas desde la fila del equipo
sin entrar en su ficha. La rebanada 3 trae la primera, sincronizar con la Federación; la 14, relanzar la ingesta, y
la 13 puede poner otras (corregir, borrar). Se decidió sobre una maqueta en HTML de cada forma con las acciones de
las tres rebanadas, para ver cómo crece.

| Opción | Lo que se vio | Veredicto |
|---|---|---|
| (a) Un botón ⋮ con menú | Cabe todo sin ensanchar la tabla, pero la acción no se ve hasta abrirlo; y relanzar la ingesta es **de cada competición**, así que el menú del equipo necesita un apartado con una opción por competición | Descartada |
| (b) Un botón con texto por acción | Con cuatro o cinco acciones aprieta la tabla y repite lo mismo en cada línea | Descartada: no escala |
| **(c) Iconos, con su texto al pasar el ratón o al llegar con el teclado** | Ocupan poco, y cada uno puede ir **donde está lo que afecta**: el de relanzar, en la celda de la ingesta de su competición | **Elegida** |

**Decisión: (c)**, con las condiciones del LLD-B §3.7: el texto sale por los dos caminos, el lector lee el nombre
con la fila detrás, y 40 × 40 px.

**No contradice [DW-10]**, que descartó el globo al pasar el ratón para el **motivo** de lo desactivado. Aquí el
texto es el **nombre** de la acción, y llega también por teclado y al lector. Una acción desactivada sigue
llevando su motivo escrito a la vista (§7.4): el de relanzar una ingesta que ya está en marcha es el propio «En
marcha» de su celda.

**Lo que se asume a cambio.** Un icono no se lee solo: hay que elegir dibujos reconocibles, y quien no pasa el
ratón ni usa el teclado ve solo el dibujo. Por eso el caso que más lo pide, el equipo sin competición, lleva
además un enlace con texto. Y cada acción nueva ensancha la columna unos 40 px.

### DW-20 · Lo que está en marcha se refresca solo, cada 10 s y como mucho 5 minutos

**Qué hay que decidir** (2026-10-25, rebanada 3). Al sincronizar un equipo, la portada lo enseña «En marcha», y
la ingesta acaba unos segundos o minutos después. [DW-03] dice que cada pantalla pide sus datos al entrar; sin
más, «En marcha» se queda hasta recargar, y en la maqueta parecía colgada.

| Opción | Veredicto |
|---|---|
| (a) Nada: hasta recargar | Descartada: parece colgada, y hasta la rebanada 14 no hay otro sitio donde verlo acabar |
| (b) Volver a pedir una vez, a los pocos segundos | Descartada: acierta solo si la ingesta ya acabó |
| **(c) Volver a pedir cada 10 s mientras haya algo en marcha** | **Elegida** |

**Decisión: (c)**, con sus límites: solo con la pestaña a la vista, como mucho 5 minutos seguidos por si una pasada
no acaba nunca, sin «Cargando…» ni errores pintados por un refresco, y sin anunciarlo al lector (LLD-B §2.4). Vale
para todas las filas, también para las ingestas que lanza `launchd`.

**Lo que se asume a cambio.** Una petición cada 10 s mientras dure la ingesta, y una enmienda a [DW-03]: los datos
ya no se piden **solo** al entrar. Se prueba sin simulacros ([DW-17]): la federación falsa retiene el calendario y
el escenario ve el cambio sin recargar.

### DW-21 · Un nulo puede llegar como clave ausente, y la web los trata igual

**Qué hay que decidir** (2026-10-25, rebanada 3, R3.5). Al añadir `takenBy` al `/preview`, obligatorio y anulable,
el JSON de verdad enseñó que **los nulos no viajan**: el `Codable` que genera `swift-openapi-generator` usa
`encodeIfPresent`, y un campo vacío sale sin su clave. Ya pasaba con `crestUrl` y con `federationTeamId`; el
catálogo dice una cosa y el servidor manda otra.

| Opción | Veredicto |
|---|---|
| **(a) Aceptarlo: la web trata «falta» igual que «nulo»** | **Elegida** |
| (b) Que el servidor mande `null` explícito en `takenBy` | Descartada: una conversión a JSON escrita a mano para un campo, y el resto de nulos de la API seguiría igual |

**Decisión: (a)** (LLD-B §3.8). Es lo que ya pasa con todos los nulos de la API, y la web no necesita
distinguirlos: ningún campo del catálogo da un significado distinto a «falta» y a «nulo» en una respuesta.

**Lo que se asume a cambio.** El catálogo promete una clave que no llega, y los tipos de TypeScript no lo avisan;
la regla vive en el LLD-B y en las pruebas de piezas que prueban la clave ausente. Si un día un cliente valida las
respuestas contra el catálogo (Ajv, la app del móvil), fallará en los obligatorios anulables, y se arregla en el
servidor para todos a la vez.


### DW-22 · La temporada va en el camino de lo que es de una temporada; en la portada, detrás de `?`

**Qué hay que decidir** (2026-10-29, rebanada 4, R4.2). La R1 decidió que la temporada va detrás de `?` en todas las
pantallas (`/?temporada=2025-26`, `/equipos/:id/plantilla?temporada=2025-26`; plan R1, decisión 5). Al decidir el
camino de jornada y clasificación, el desarrollador lo propuso con la temporada **en el camino**
(`/temporadas/:temporada/competiciones/:id`), y al revisar el de la ficha señaló que tenía que ser igual: los
resultados también son de una temporada.

| Opción | Veredicto |
|---|---|
| (a) Siempre detrás de `?`, como hasta ahora | Descartada: la temporada no es un filtro de la ficha sino parte de lo que se mira |
| **(b) En el camino lo que es de una temporada; detrás de `?` lo que se elige dentro de la pantalla** | **Elegida** |
| (c) En el camino también en la portada (`/temporadas/2025-26/equipos`) | Descartada: `/` a secas tiene que llevar a algún sitio, y la portada ya funciona así desde la R1 |

**Decisión: (b)** (LLD-B §6.5). La ficha del equipo y sus pestañas son el equipo **en una temporada**, que en el
servidor es su inscripción (`/teams/{teamId}/registrations/{seasonId}`, `D-102`): resultados, plantilla y
estadísticas lo son. Una competición es de una sola temporada. Lo que va detrás de `?` es lo que se elige mirando
esa pantalla: la jornada, el orden. **Queda más estructurado**, y el camino dice de un vistazo de qué temporada es
lo que se ve.

**Lo que se asume a cambio.**

- **La portada es distinta de las demás**: `/?temporada=`. Se acepta porque es la entrada.
- **Cambiar de temporada en la ficha cambia el camino**, no un parámetro; para quien navega es lo mismo.
- **`/equipos/:id` sin temporada** abre la ficha en la temporada en curso, para que un enlace al equipo funcione sin
  saberla.
- **La sección de gestión `/temporadas`** (rebanada 11) y estos caminos comparten el principio; no chocan, porque
  `/temporadas` a secas es la lista y lo de debajo, lo de cada una.

### DW-23 · La racha pinta el número de cada jornada sobre el color del resultado; un solo partido, su letra V, E o D

**Qué hay que decidir** (2026-11-13, rebanada 5, decisión 3 de su plan). La portada suma la racha de cada equipo:
sus últimos 5 resultados, el más reciente primero, cada uno con su jornada (`FormEntry`). El LLD-B §9.4 dice que el
color nunca va solo: «una victoria es verde **y además** lleva una V». La rebanada 4 ya pintaba dos cosas distintas:
en la pestaña Resultados, **la letra** de cada partido sobre su color; en la racha de la clasificación, **el número
de la jornada** sobre el color, con el resultado en el texto al pasar el ratón y en el que lee el lector de
pantalla («Victoria en la jornada 7»).

| Opción | Veredicto |
|---|---|
| (a) La letra V, E o D en cada cuadro de la racha, y la jornada al pasar el ratón | Descartada: en una fila de cinco letras no se sabe hacia qué lado va el tiempo |
| **(b) El número de la jornada sobre el color, como el boceto y la clasificación de la R4** | **Elegida** |
| (c) El número y la letra a la vez | Descartada: no caben en un cuadro pequeño sin leerse mal |

**Decisión: (b).** Lo que dijo el desarrollador: en otras webs nunca sabe si la racha va de izquierda a derecha o al
revés; con el número de la jornada, el orden se lee solo. **Un partido suelto** (la pestaña Resultados) sigue con
su letra: ahí el orden lo da la fila, y lo que falta es el resultado.

- **La racha es la misma pieza en la portada y en la clasificación**: el número sobre el color, el texto «Victoria
  en la jornada 7» al pasar el ratón o al llegar con el teclado, y el mismo texto para el lector de pantalla.
- **Los colores, los de la rebanada 4** (`--p-estado-bien`, `--p-estado-sin-datos`, `--p-estado-fallo`), con el
  número en el color del fondo para que axe dé el contraste por bueno en los dos modos.
- **La jornada de descanso, un cuadro vacío**: solo el borde y su número, con el texto «Descansó en la jornada 28».
  Lo propuso el desarrollador al revisar los escenarios (R5.3): sin él, los números de la racha tenían un hueco. El
  servidor lo manda como una jornada más de la racha (`D-114`).

**Lo que se asume a cambio.**

- **En la racha, el resultado se ve solo por el color**: quien no distingue el verde del rojo tiene que pasar el
  ratón o leerlo con el lector de pantalla. Es una excepción a la primera regla del §9.4, que se acepta porque el
  número es lo que hace legible la racha, y el resultado de cada partido se ve entero en la pestaña Resultados.
---

### DW-24 · El club que pide el marco al arrancar lo leen también las pantallas, de un sitio común

**Qué hay que decidir** (2026-11-17, rebanada 6, decisión 2 de `R6.16`). La pestaña Plantilla enseña «Sincronizar
con la Federación» solo si la federación del club publica las plantillas: lo dice `federationProvidesTeamRoster`, en
los datos del club (`GET /club`). El marco (`App.vue`) ya los pide **una vez al arrancar** (§2.1), pero solo los usa
él, para el nombre y el escudo: no los pasa a las pantallas.

| Opción | Veredicto |
|---|---|
| **(a) El marco deja el club en un sitio común de la web, y las pantallas lo leen de ahí** | **Elegida** |
| (b) La pantalla vuelve a pedir el club cada vez que se abre | Descartada: una petición más cada vez, que puede fallar y necesita su aviso, para un dato que ya está en memoria; y va contra el «una vez» del §2.1 |

**Decisión: (a).** Como el aviso «Guardado» (`notice.ts`), que pone una pantalla y enseña el marco: un fichero
pequeño, `club.ts`, con el club que guarda el marco al recibirlo. Las pantallas solo se pintan cuando ya está
(`App.vue` no pinta ninguna sin él, §8.1), así que siempre lo encuentran.

- **No cambia `DW-03`** (cada pantalla pide sus datos al entrar): el club es la excepción que ya tenía el §2.1, y
  sigue siendo la única. Lo que cambia es que ahora lo leen también las pantallas.
- **Servirá para las capacidades que vengan**, como `federationProvidesScorers` en la R10 (los goleadores).

**Lo que se asume a cambio.** Si alguien cambia la federación del club con la web abierta, la web no lo sabe hasta
recargar. Es lo mismo que ya pasa con el nombre y el escudo, y la federación de un club no cambia en una temporada.

---

### DW-25 · Lo que se rotula es de dónde sale la clasificación, no que la página sea de la Federación

**Qué hay que decidir** (2026-11-20, rebanada 6, `R6.19c`; enmienda al LLD-B §7.5). La etiqueta «Federación» junto
a las pestañas de la ficha del equipo, y junto al selector de jornada de la competición, explicaba por qué no hay
botones de crear ni borrar (§7.5). El desarrollador, al verla: **es obvia y redundante**, porque toda la web parte
de la sincronización con la Federación. Lo que contradice esa idea es **la clasificación que calcula la aplicación**
cuando la federación del club no publica la de cada jornada (`D-29`, `D-55`: con la FCF, las jornadas anteriores al
alta), que el servidor ya avisa con `ClubResponse.federationProvidesRoundStandings` y la web no usaba.

| Opción | Veredicto |
|---|---|
| (a) Dejar la etiqueta y añadir la marca de la calculada | Descartada: la etiqueta no dice nada que no se sepa |
| **(b) Quitar la etiqueta y marcar de dónde sale cada clasificación** | **Elegida** |
| (c) Cambiar el texto o el sitio de la etiqueta | Descartada, por lo mismo que la (a) |

**Decisión: (b).** Sin la etiqueta. Cada clasificación dice de dónde sale, con una marca del gris secundario del tema
(`SourceMark.vue`, como el óvalo del puesto):

- **«Federación»**: **la última clasificación siempre**, con las dos federaciones (la de la jornada en curso o, si aún
  no tiene tabla, la de la anterior: `roundsToLookIn`), y todas si la federación publica la de cada jornada (la RFFM).
  Lo pidió el desarrollador al ver la primera versión, que marcaba también la última.
- **«Calculada»**, con una frase debajo, en las anteriores cuando la federación no la publica.
- Va **junto al título de la clasificación** de la competición. **No en la caja Posición** de la ficha, ni en la
  columna Posición de la portada ni en la de Resultados: enseñan siempre la última, que es siempre de la Federación,
  así que la marca no diría nada (la caja la llevó en la primera versión, y el desarrollador la quitó al verla).

**Lo que se asume a cambio.** Con la FCF, las jornadas entre el alta y la última también son oficiales (el servidor
guarda la clasificación cada semana), pero el servidor no lo dice jornada a jornada, y la web las marca «Calculada».
Afinarlo pide un dato más del servidor por jornada; hoy no hay ningún club de la FCF. En un club de la RFFM no sale
nunca «Calculada»: se vio forzándolo a mano, sin grabar.

---

### DW-26 · Lo de una temporada archivada se ve en tono de archivo: otro fondo, también en las tablas, y un sello

**Qué hay que decidir** (2026-11-23, rebanada 7, decisión 5 del plan). El acta es la primera pantalla que se
diseña para una temporada archivada, que es de solo lectura. Hasta ahora eso solo lo decía un aviso (🔒) arriba,
que se lee una vez y se olvida.

| Opción | Veredicto |
|---|---|
| (a) Solo el aviso arriba | Descartada: con la pantalla llena de tablas, no se nota que no se puede tocar |
| (b) Otro fondo solo en la página | Descartada al verla: la tabla de jugadores tapa casi todo el fondo, y no se notaba |
| **(c) Otro fondo en la página y en las tablas y recuadros, y un sello junto al título** | **Elegida** |

**Decisión: (c), para toda la web**, no solo el acta (el desarrollador, al ver la maqueta). Un tono cálido y apagado,
de papel viejo, con rayas diagonales muy suaves, en el fondo de la página y en el de las tablas; la cabecera de cada
tabla un punto más oscura; y el sello «Temporada aaaa-aa · archivada» junto al título. Lo demás, igual que en una
temporada en curso.

**Lo que se asume a cambio.** Son más valores en el tema: cada nombre de color de fondo tiene cuatro (claro, oscuro,
y los dos de archivo), y el análisis de contraste tiene que pasar también por una pantalla archivada.

**Nota (2026-11-24, `R7.3`).** La web aún no abre las temporadas archivadas, ni escribiendo su dirección (`R6.18`,
decisión 2), hasta la rebanada 11. Así que el tono se construye y se prueba con pruebas de piezas, y sus escenarios
llegan con la rebanada 11.

**Nota (2026-11-27, `R7.19`).** Construido. Los valores de archivo, en `palette.ts` (`archivo.claro` y
`archivo.oscuro`: fondo, superficie, cabecera de las tablas y **texto suave**), con su contraste AA vigilado por
`palette.test.ts`: el gris suave de siempre no llegaba a 4,5 sobre el papel viejo, así que en archivo lleva el suyo,
del mismo tono cálido. Mientras se ve una pantalla de una temporada archivada, `<html>` lleva `data-archivo`
(`useArchiveTone`), y `archive.css` cambia esos nombres y pone las rayas; el sello, `ArchiveStamp`. En el acta, la
ficha del equipo y la del jugador.

---

### DW-27 · El aviso «Guardado» flota y no mueve la pantalla

**Qué hay que decidir** (2026-11-26, rebanada 7, `R7.16`). El aviso salía arriba del contenido y lo empujaba unos
47 px hacia abajo; a los 5 s desaparecía y lo subía otra vez. En la convocatoria del acta, con un icono en cada fila,
el clic siguiente a guardar caía en la fila de al lado: pasó al probarla en el navegador.

| Opción | Veredicto |
|---|---|
| **(a) Que flote, por encima de la pantalla, sin mover nada** | **Elegida** (el desarrollador) |
| (b) Dejarlo arriba, empujando el contenido | Descartada: en las pantallas donde se pulsa mucho y seguido, el clic cae en otro sitio |

**Decisión: (a), para toda la web, arriba en el centro**, justo debajo de la cabecera: donde se mira. Se probó
primero abajo a la derecha, y el desarrollador lo pidió en el centro: esa esquina es la última que se ve. En el
móvil, de lado a lado. Sigue siendo la misma zona que el lector lee
en voz alta sin mover el foco (§10.3), siempre en la página y vacía si no hay aviso; vacía no ocupa sitio, y no
recoge clics.

**Lo que se asume a cambio.** Mientras se ve, tapa durante 5 s un trozo de lo de arriba, y deja pasar los clics.

---

### DW-28 · La sanción se apunta en partidos, y la web saca la fecha de vuelta del calendario

**Qué hay que decidir** (2026-11-28, rebanada 8, decisión 2 del plan R8). Una ausencia guarda fechas (inicio, vuelta
prevista y vuelta real, `D-38`), pero una sanción se impone en partidos: 1 por cinco amarillas o por doble amarilla,
y en una roja directa lo que diga el comité. Cuándo vuelve depende del calendario del equipo: los descansos no
cuentan, y un aplazado lo cambia.

| Opción | Veredicto |
|---|---|
| (a) Solo fechas: el club hace la cuenta | Descartada: la cuenta, con descansos de por medio, es justo lo que cuesta |
| **(b) Fechas, con una ayuda en la web**: con el tipo «Sanción», el formulario pide «Partidos» y rellena la vuelta prevista con el calendario del equipo | **Elegida** (el desarrollador) |
| (c) Guardar el número de partidos y que el servidor calcule siempre la vuelta | Descartada por ahora: un campo y reglas nuevas (¿qué competición?) para recalcular solo los aplazados |

**Decisión: (b).** El número de partidos **no se guarda**: solo sirve para rellenar la fecha de vuelta prevista,
que se guarda como en cualquier ausencia y se puede corregir a mano. El servidor no cambia. Qué partidos cuentan
(los del equipo del jugador desde el día de inicio, saltando los descansos) y qué día se pone se fijan en la ficha
de la pantalla (plan R8, §3).

**Lo que se asume a cambio.** Si se aplaza un partido después de apuntar la sanción, la fecha no se recalcula sola:
hay que corregirla. Y al volver a abrir la sanción, el formulario no sabe de cuántos partidos era.

---

### DW-29 · La convocatoria avisa de las ausencias y deja elegido lo que toca, sin apuntarlo

**Qué hay que decidir** (2026-11-28, rebanada 8, decisión 3 del plan R8). Un jugador con una ausencia de tres semanas
hay que apuntarlo «Baja médica» o «Sancionado» en cada partido de esas semanas. El servidor no lo hace solo (`D-41`):
se equivocaría con un aplazado o con una baja que empieza el sábado por la tarde. La pregunta es si la web ayuda.

| Opción | Veredicto |
|---|---|
| (a) Nada: el club se acuerda | Descartada: el mismo trabajo cada jornada |
| (b) Un aviso en la fila («Lesión desde 5/12») | Se queda corta: avisa, pero hay que apuntarlo igual |
| **(c) El aviso, y la casilla marcada con «Apuntar como» ya elegido** | **Elegida** (el desarrollador) |

**Decisión: (c).** En la convocatoria del acta, el jugador sin apuntar que tiene una ausencia el día del partido
lleva su aviso junto al nombre, la casilla marcada y «Apuntar como» elegido: lesión o enfermedad, «Baja médica»;
sanción, «Sancionado». **Nada se apunta hasta que el club pulsa «Apuntar (n)»**, y se puede desmarcar si al final
jugó. **«Otro motivo» solo lleva el aviso**: la convocatoria no tiene estado para él, y quien no va se queda sin
fila, «no convocado» (`D-134`). Qué día cuenta como «tiene ausencia ese día» se fija en la ficha de la pantalla
(plan R8, §3).

**Lo que se asume a cambio.** Una petición más al abrir el acta (las ausencias de la plantilla, una sola, `D-38`); y
que un «Apuntar (n)» pulsado deprisa apunte también a los que venían elegidos.

---

### DW-30 · Las ausencias en la ficha del jugador: una sección con su tabla, y el formulario con «Baja | Sanción»

**Qué hay que decidir** (2026-11-28, rebanada 8, decisión 4 del plan R8): dónde y cómo se ven las ausencias de un
jugador, y cómo se apuntan, se corrigen, se dan de alta y se borran. Revisado sobre una maqueta en HTML con seis
situaciones, en los dos modos y a 375 px.

**Decisión** (el desarrollador):

1. **Una sección «Ausencias»** debajo de los datos y la foto, con «DISPONIBLE» o «NO DISPONIBLE» en su título y el
   botón «+ Apuntar ausencia».
2. **Una tabla**: Motivo, Desde, Vuelta prevista y Vuelta. **Las abiertas arriba**, «EN CURSO» (rojo) o, si aún no
   ha empezado, «EMPIEZA EL 13 DIC» (ámbar); debajo, el historial, de la más reciente a la más antigua. El servidor
   las da por fecha de inicio (`D-38`): abrirlas arriba es cosa de la web. En el móvil, cada ausencia, una ficha.
3. **En cada fila**, «Dar de alta» (solo en las abiertas), «Corregir» y «Borrar».
4. **El formulario de apuntar y corregir empieza por un selector de dos partes, «Baja | Sanción»** (lo propuso el
   desarrollador, frente a un solo «Motivo» con los cuatro tipos o a dos botones en la ficha). Con «Baja», el
   «Motivo»: Lesión, Enfermedad u Otro motivo; con «Sanción», «Partidos de sanción», que rellena la vuelta prevista
   (`DW-28`). Después, Desde (obligatoria), Vuelta prevista y Vuelta. El título dice «Apuntar baja» o «Apuntar
   sanción». En el servidor sigue habiendo un solo tipo con cuatro valores: el selector solo los reparte.
5. **«Dar de alta»**, un diálogo con una sola fecha, la de hoy si no se cambia.
6. **«Borrar» pide confirmación y explica** que es para lo apuntado por error, y que lo que ocurrió se da de alta
   (`D-40`).
7. **Sin ausencias**, «DISPONIBLE» y «No tiene ausencias apuntadas en esta temporada».

**Lo que se asume a cambio.** Un clic más para apuntar una sanción (el selector) que con dos botones en la ficha.

**Enmienda del 2026-11-29** (al construir la tabla, antes de `R8.13`): el desarrollador vio raro el estado dentro de
«Vuelta». **El estado va en su propia columna, «Estado», detrás del motivo**: «EN CURSO» (rojo), «EMPIEZA EL 13 DIC»
(ámbar) o «Cerrada» (gris). «Vuelta» lleva solo la fecha de la vuelta real, o una raya. Descartadas la columna al
final y dejar sin rótulo las cerradas.

---

### DW-31 · En la Plantilla, una columna «Disponibilidad» que solo se rellena con «No disponible»

**Qué hay que decidir** (2026-11-28, rebanada 8, decisión 5 del plan R8). El boceto 5 pone en cada ficha
«DISPONIBLE» o «NO DISPONIBLE»; la Plantilla de la web es una tabla (plan R6, decisión a). Revisado sobre una maqueta
con tres formas.

| Opción | Veredicto |
|---|---|
| **(a) Una columna, rellena solo en quien no está disponible** | **Elegida** (el desarrollador) |
| (b) Una columna con «DISPONIBLE» o «NO DISPONIBLE» en todos, como el boceto | Descartada: casi toda la plantilla diría «DISPONIBLE», y lo que importa se vería menos (`DW-25`) |
| (c) Una etiqueta junto al nombre, sin columna | Descartada: carga la celda del nombre, que ya lleva el enlace y la marca de federado |

**Decisión: (a).** La columna «Disponibilidad», después de la demarcación. Disponible, la celda vacía; no disponible,
«NO DISPONIBLE» en rojo y, debajo, una línea por cada ausencia en curso: «Lesión · desde 5 dic · vuelve 6 ene», o
«sin fecha de vuelta». Con dos a la vez, dos líneas. **Se rotula la excepción** (`DW-25`). La Plantilla pide las
ausencias del equipo y la temporada en una sola petición (`D-38`).

**Lo que se asume a cambio.** Una columna más en una tabla que ya tiene seis; en el móvil, la demarcación y el año se
pueden quitar antes que esta.

---

### DW-32 · La ausencia que aún no ha empezado se avisa en la Plantilla, en ámbar

**Qué hay que decidir** (2026-11-28, rebanada 8, decisión 6 del plan R8). Una ausencia apuntada por adelantado («el
sábado cumple sanción») no está en curso hasta su día de inicio (`D-38`): hasta entonces el jugador está disponible.
La Plantilla se mira entre semana para preparar el partido del fin de semana.

| Opción | Veredicto |
|---|---|
| (a) No se ve en la Plantilla hasta que empieza; solo en la ficha | Descartada: quien prepara la convocatoria no ve al que no podrá ir |
| **(b) Se avisa antes, en ámbar, sin decir «No disponible»** | **Elegida** (el desarrollador) |

**Decisión: (b).** En la columna «Disponibilidad» (`DW-31`), «A PARTIR DEL 13 DIC» en ámbar y debajo la línea de la
ausencia. No dice «NO DISPONIBLE», porque aún lo está. Con una en curso y otra por venir, las dos: la de rojo arriba.
El ámbar significa lo mismo que en la ficha, «todavía no» (`DW-30`). El servidor no cambia: la web pide las
ausencias del equipo y la temporada sin el filtro `active` y aparta ella las que no han empezado.

**Lo que se asume a cambio.** Una ausencia apuntada con meses de antelación también sale; se acepta, porque es raro.

---

### DW-33 · Al dar de baja a un jugador, sus ausencias abiertas se dan de alta

**Qué hay que decidir** (2026-11-29, rebanada 8, al construir `R8.13`). Un jugador dado de baja de la plantilla ya no
tiene ficha (R6), y su ausencia abierta no sale en la Plantilla ni en el acta: no tendría por dónde cerrarse, y se
quedaría abierta para siempre. El servidor sí deja cerrarla (`D-140`, punto 3).

| Opción | Veredicto |
|---|---|
| **(a) El diálogo «Dar de baja» lo dice, y al confirmar la web le da de alta con hoy** | **Elegida** (el desarrollador) |
| (b) Lo mismo, con una casilla «Darle de alta hoy», marcada | Descartada: una decisión más para un caso sin otra salida |
| (c) Dejarlas abiertas | Descartada: si un día se cuentan las ausencias (R10), saldrían sin cerrar |

**Decisión: (a).** Al abrir la confirmación, la web pide las ausencias del jugador y añade una línea por cada abierta
(«Tiene una lesión abierta (desde el 20 nov 2026): se le da de alta con fecha de hoy.»). Al confirmar, primero las da
de alta, con la ausencia entera (`D-139`), y después le da de baja; si un alta falla, no sigue y lo dice. **La que
aún no ha empezado se cierra con su día de inicio**, porque la vuelta no puede ser antes (decidido al construir); la que
ya tiene la vuelta apuntada para más adelante (`D-142`) se queda con la suya. Si no se pueden pedir sus ausencias, la
baja sigue y lo avisa. El servidor no cambia.

**Lo que se asume a cambio.** Dos o tres peticiones más al dar de baja a un jugador con ausencias, y una baja que se
queda a medias si el alta va bien y la baja falla: se vuelve a pulsar y ya no hay altas que hacer.

---

### DW-34 · En la portada, el puesto que va por detrás de la racha lleva su jornada al lado, en ámbar

**Qué hay que decidir** (2026-11-29, mini-fase «Mejora del acta», decisión 3). Con `D-143` y `D-144` la racha y el
«Último» de la portada llegan hasta el partido del acta, el mismo día. El puesto sale de la clasificación de la
federación, que llega con el calendario uno o dos días después: mientras, es el de la jornada anterior.

| Opción | Veredicto |
|---|---|
| **(a) Al lado del puesto, una etiqueta ámbar con su jornada («15º J9»)** | **Elegida** (el desarrollador) |
| (b) El puesto en gris, con «de la J9» debajo | Descartada: la tarjeta crece y el número pierde fuerza |
| (c) Un asterisco y una nota al pie de la tarjeta | Descartada: una línea más en cada tarjeta |
| (d) Sin puesto hasta que llegue la clasificación | Descartada: se pierde un dato que vale |

**Decisión: (a).** La etiqueta sale **solo cuando el puesto es de una jornada anterior a la última de la racha**; si
no, la tarjeta es la de siempre (se rotula la excepción, [DW-25]). El servidor dice en el resumen de qué jornada es
el puesto. El puesto de los rivales en «Último» y «Próximo» no lleva marca.

**Lo que se asume a cambio.** Hay que saber leer «J9»; el lector de pantalla lo dice entero («puesto de la jornada
9»).

---

### DW-35 · En el acta, un aviso cuando la categoría no calcula los minutos

**Qué hay que decidir** (2026-11-29, mini-fase «Mejora del acta», decisión 8, a propuesta del desarrollador). Los
minutos de cada jugador solo se calculan en las competiciones cuya federación apunta todos los cambios en el acta
(`D-146`): en las demás se apuntan a mano. Hay que decirlo en algún sitio, y el registro de la pasada no es el sitio
(se llenaría de avisos de fútbol base, enmienda a `D-145`).

**Decisión** (el desarrollador): en la pantalla del acta, **un segundo aviso «info»**, bajo el de la situación, con el
mismo estilo: «⏱️ En esta categoría la Federación no apunta los cambios en el acta, así que los minutos de cada
jugador no se calculan: se apuntan a mano.».

- **Cuándo**: con el acta abierta (esperándola o con ella cargada), y solo si el partido llega con
  **`minutesFromReport` a `false`** *(desde `AD.7`; antes, `matchDurationMinutes` nulo)*. Antes de abrirse el acta no
  hay minutos que apuntar; en una temporada archivada no se cambia nada.
- **El servidor** da `matchDurationMinutes` en el detalle del partido: la duración de su línea en el fichero de
  duraciones, o nula sin línea.

**Lo que se asume a cambio.** Un aviso más en cada acta de fútbol base, una vez empezado el partido.

**Enmendada por `D-160`** (2026-12-05, mini-fase «Duraciones del partido»; se hace en la **fase E**, tras la fase D
de la R10): el servidor da la duración de todas las categorías, así que **el aviso sale con `minutesFromReport` a
`false`**, no con `matchDurationMinutes` nulo. Hasta la fase E, la web de hoy no lo enseña en alevín, infantil y
cadete. **Hecho en `AD.7`** (2026-12-06, fase «Acta en directo»), y «desde la hora de comienzo» pasa a ser «con el
acta abierta», dos horas antes (`D-164`).

---

### DW-36 · En la jornada, el partido del club lleva a su acta, como en Resultados

**Qué hay que decidir** (2026-11-29, mini-fase «Mejora del acta», decisión 9, a propuesta del desarrollador). La R7
puso el enlace de cada partido a su acta en Resultados, en la ficha del equipo. La pantalla de la jornada y la
clasificación, la que se abre desde la portada, enseña los mismos partidos sin enlace, y no estaba en ninguna
rebanada.

**Decisión** (el desarrollador): **la misma regla que en Resultados** (Plan R7, §3). En los partidos del club, el
marcador es el enlace a su acta; en los que aún no se han jugado, lo que ocupa su sitio (la hora o «por fijar»),
porque antes del partido ya se apunta la convocatoria. **Entre dos rivales y en la jornada de descanso, sin
enlace**: no tienen acta (`D-130`).

**Lo que se asume a cambio.** Nada que no tuviera ya Resultados.

---

### DW-37 · En la portada, el puesto de los rivales que va por detrás de la racha también lleva su jornada

**Qué hay que decidir** (2026-11-30, mini-fase «Mejora del acta», al pasar los escenarios de `MA.7`). Con `D-149`,
mientras la Federación no publica la clasificación de la jornada del último partido, los tres puestos de la fila de
un equipo salen de la clasificación anterior: el suyo, el del rival del último partido y el del rival del próximo.
[DW-34] solo marcaba el del equipo.

**Decisión** (el desarrollador), con el ejemplo del Cadete B el sábado por la noche, tras ganar 2-0 en la jornada 11:

| Columna | Lo que se ve |
|---|---|
| Posición | «15º J10» ([DW-34]) |
| Último | «V · En casa · 2 - 0 · 14º J10 · C.D. MASRIVER A» |
| Próximo | «Sáb 19 dic, hora por fijar · Fuera · 3º J10 · U.D. ARROYOFRESNO A» |

La misma etiqueta ámbar y la misma regla que [DW-34]: **solo cuando la clasificación va por detrás de la racha**, y
el lector dice «puesto de la jornada 10». En «Último», mientras dure, el puesto es el `position` de la fila
(`D-149`), que es el puesto con el que llegó el rival; con la tabla al día, el `previousPosition` de siempre. El
lunes, con la clasificación de la jornada 11, las tres etiquetas se van y los números son los de siempre.

**Lo que se asume a cambio.** Hasta tres etiquetas en la fila el fin de semana.

### DW-38 · La pantalla Competiciones: las de una temporada, y en una ventana el nombre y los tramos

**Qué hay que decidir** (2026-12-01, rebanada 9, decisiones 1, 2 y 4 a 7 del plan R9). Qué enseña la pantalla
Competiciones (`/competiciones`) y cómo se corrige una competición y se fijan sus tramos de sanción. En el club todo
está sincronizado, así que de la competición solo se puede cambiar sin romper nada la división y el grupo (`D-151`).

**Decisión** (el desarrollador; vista sobre maquetas en HTML con las competiciones de la base de trabajo):

1. **La lista: las competiciones de una temporada, con el selector de la portada** (`/competiciones?temporada=2026-27`).
   Columnas: la competición, la modalidad, el equipo del club que juega en ella y sus tramos («5 · 10 · 13 · 16», o
   «Sin tramos» en gris).
2. **Un clic en la fila abre una ventana** encima de la lista, no una página: `/temporadas/:t/competiciones/:id` ya es
   Jornada y clasificación. En ella, **el nombre** (división y grupo, lo único que se corrige) y **los tramos**, con un
   solo «Guardar». La categoría, el género y los códigos de la federación no se enseñan.
3. **Los tramos, en un campo con los umbrales separados por comas** («5, 10, 13, 16»), que es lo que recibe el servidor
   (`D-51`). Debajo, al momento, cómo quedan: «De 0 a 5 · de 6 a 10 · …». Lo que no va de menor a mayor se avisa bajo
   el campo y no se guarda.
4. **Una frase fija avisa de que el cambio vale hacia atrás** (`D-51`): cuenta todas las amarillas de la temporada,
   también las de antes. Sin paso de confirmación.
5. **Sin tramos**: el campo vacío y «Sin sanción por acumulación de amarillas» (`D-10`). Vaciarlo borra los tramos.
6. **Quién puede cambiarlo se aplaza**, como en las otras rebanadas: aún no hay usuarios ni roles.

**Lo que se asume a cambio.** Los tramos no se notan en ninguna otra pantalla hasta la R10 (las amarillas
pendientes). Borrar una competición y corregir sus códigos pasan a la R13.

### DW-39 · La pestaña Estadísticas: goleadores, rendimiento y el desglose de goles en dibujo

**Qué hay que decidir** (2026-12-04, rebanada 10, decisiones 1 a 3 del plan R10). Qué enseña la pestaña Estadísticas
de la ficha del equipo (boceto 4), sabiendo que casi ningún gol tiene aún su desglose: en el equipo de la maqueta, 3 de
13 marcados y 3 de 37 encajados.

**Decisión** (el desarrollador; vista sobre maquetas en HTML con un equipo de la base de trabajo):

1. **Entran las seis piezas**, también el desglose: «la joya de la corona», lo único que la federación no da.
2. **El orden**: goleadores del equipo y de la liga, en dos columnas; el rendimiento; y el desglose, a lo ancho.
3. **Goleadores del equipo**: los 3 primeros, con su media entre partidos jugados. **De la liga**: los 3 primeros, y
   debajo, en ámbar, el mejor del equipo con su puesto. Sin goleadores de la federación, el recuadro no sale (`D-48`).
4. **Rendimiento**: Total, En casa y Fuera, con J, G, E, P, GF, GC, Pts y la racha de los 5 últimos, **con la misma
   pieza de la clasificación y la portada** (`StreakBoxes`, cada cuadro con su jornada); en la total, el descanso
   cuenta (`D-114`).
5. **El desglose, un bloque para los marcados y otro para los encajados**, cada uno en dos filas: el área (zona, punto
   de penalti, portería en tres, banderines de córner e iconos de jugada por lado) y la figura del jugador (parte del
   cuerpo), con sus cifras en texto a la derecha. Más goles, color más intenso; izquierda y derecha, desde el equipo
   que ataca.
6. **«Completados: 3 de 13»** en la cabecera de cada bloque: las cifras cuentan solo los goles con el dato.
7. **Los goles en propia puerta, dentro y entre paréntesis**: «(3 en propia puerta)» en la cabecera, «12 (2 pp)» en
   cada cifra que los tenga.
8. **Las zonas se leen como se dicen en España**: «Área pequeña», «Área grande», «Penalti» y «Fuera del área», también
   en la ventana del gol (R7). «Área grande» no cuenta los penaltis, que van en «Penalti», sin decirlo en el nombre.
   Los valores del catálogo (`area_chica`, `area_penalti`) no cambian: no se ven.

**Lo que se asume a cambio.** Una pestaña casi vacía hasta que el club complete los goles en el acta; la cabecera lo
dice.

### DW-40 · Los dibujos, en ficheros SVG que se cambian sin tocar el código

**Qué hay que decidir** (2026-12-04, rebanada 10, decisión 6 del plan R10). Cómo se dibujan el área, la figura y los
iconos, que son provisionales, para cambiarlos luego fácilmente.

**Decisión** (el desarrollador): **ficheros SVG aparte**, en una carpeta propia de la web con un README (qué ficheros
hay, qué nombres llevan y cómo probar el cambio). Un fichero por icono, en un solo color, dibujado del lado izquierdo:
la web lo voltea para el derecho y lo gira para el centro. El campo y la figura llevan un nombre en cada zona que se
colorea y en cada hueco donde va una cifra o un icono; la web solo busca esos nombres. Cambiar un dibujo es sustituir
su fichero; si viene de internet, con su licencia al lado.

**Lo que se asume a cambio.** Los nombres de las zonas son un contrato entre el dibujo y el código: un fichero nuevo
sin ellos no pinta las cifras.

### DW-41 · La ventana del gol: «En propia puerta» no esconde la jugada, y «Nuestro portero» en los del rival

**Qué hay que decidir** (2026-12-04, rebanada 10, decisiones 5 y 8 del plan R10). Lo que cambia en la ventana del gol
del acta (R7) con `D-152` y `D-153`.

**Decisión** (el desarrollador):

1. **«En propia puerta»** sigue siendo una casilla, pero ya no esconde «Tipo de jugada»: en un gol en propia puerta se
   apunta la jugada del rival.
2. **«Nuestro portero»**, solo en los goles del rival: un desplegable opcional, **vacío al abrir**, con todos los
   jugadores del equipo que jugaron el partido, no solo los porteros.

**Lo que se asume a cambio.** Un campo más que rellenar a mano en cada gol encajado.

### DW-42 · Las cifras de cada jugador en la Plantilla, con «Sanción a» y el ⚠ del suplente que marca

**Qué hay que decidir** (2026-12-04, rebanada 10, decisiones 4 y 5 del plan R10). Qué columnas suma la Plantilla.

**Decisión** (el desarrollador): **nueve columnas** detrás de las de hoy, solo con los partidos de este equipo:
«Jugados», «Sin min.», «Goles», «En propia», «Encajados», «Asist.», amarillas, rojas y «Sanción a».

1. **Sin minutos**: casi nadie los tiene (10 de 570 partidos). Van en la ficha.
2. **«Sanción a»**, solo cuando faltan 1 o 2 amarillas para el final del tramo («1 amarilla», en ámbar). Si no, vacía.
3. **El ⚠ junto a los goles** de quien marcó figurando «Convocado sin minutos»; al pasar el ratón, en qué partidos (fecha
   y rival de cada uno; puede ser más de uno), y que se corrijan en el acta.

**Lo que se asume a cambio.** Una tabla de 15 columnas, que en pantallas estrechas se desplaza de lado.

### DW-43 · Las cifras y los goles del jugador, en su ficha

**Qué hay que decidir** (2026-12-04, rebanada 10, decisión 7 del plan R10). Qué añade la ficha del jugador.

**Decisión** (el desarrollador), entre los datos y las ausencias:

1. **Las cifras en recuadros**: jugados, sin minutos, minutos («apuntados en 1 de 10 partidos»), goles con su media, en
   propia, encajados («—» si nunca fue portero), asistencias, amarillas, rojas y «Sanción a», con su explicación si no
   dice nada.
2. **Si jugó con más de un equipo, primero el total** y después una sección por equipo.
3. **Sus goles en tres secciones**: marcados, encajados y en propia puerta, cada una con el área y la figura de
   `DW-39`. Una sin goles dice solo «Ninguno».

**Lo que se asume a cambio.** Una ficha más larga; el total solo sale cuando hace falta.

### DW-44 · El aviso de sanción y el botón «Apuntar sanción»

**Qué hay que decidir** (2026-12-04, rebanada 10, decisiones 9 a 12 del plan R10). Cómo enseña la web los avisos de
`D-154` y `D-155`.

**Decisión** (el desarrollador):

1. **El aviso**, en el acta del partido (junto a las tarjetas) y en la ficha del jugador: «Le toca sanción: 1 partido
   (5.ª amarilla)», «… por doble amarilla», «… por roja directa». En la ficha, con su partido («· Sáb 7 nov contra
   …»): un jugador puede tener dos avisos *(añadido en R10.22)*.
2. **Al lado, «Apuntar sanción»**: abre el formulario de ausencia de `DW-30` rellenado con «Sanción», desde el día
   siguiente al partido, **1 partido** y la vuelta del calendario (`DW-28`). El club lo cambia si hace falta y guarda;
   la ausencia queda ligada a la tarjeta y el aviso desaparece.
3. **En las ausencias de la ficha**, junto a una sanción que ya no cuadra: «⚠ La tarjeta que la provocó ya no está» o
   «⚠ Con los tramos de ahora, esta tarjeta ya no lleva sanción». El club decide.
4. **Si ya tiene una sanción viva** (decisión 13 del plan R10), el formulario lo avisa («Tiene una sanción abierta
   desde el 16/11: se cerrará con vuelta real el día de este partido») y, al guardar, la web la cierra con esa vuelta
   real y crea la nueva (`D-39`: no dos sanciones vivas). Si la viva **no tiene tarjeta** (apuntada a mano; decisión 14
   del plan R10), antes pregunta «¿Es esta la sanción de esta tarjeta?»: si lo es, la liga y no la cierra. Contestar no
   guarda nada: todo se guarda junto con «Guardar», y «Cancelar» lo deja como estaba *(precisado en R10.22)*.

**Lo que se asume a cambio.** Un clic por sanción, como la convocatoria con las ausencias (`DW-29`): la web propone y el
club confirma.

---

### DW-45 · En la portada, la racha, el último partido y el próximo llevan al acta

**Qué hay que decidir** (2026-12-05, rebanada 10, decisiones 15 a 17 del plan R10). Adónde llevan los enlaces de la
portada. La decisión 6 de la R5 los mandaba a la jornada, y el último partido no llevaba a ningún sitio. Con la R10, la
web llega a lo que hace falta para ir a producción, y el entrenador trabaja en el acta: los convocados del próximo
partido, y lo que pasó en los anteriores. El acta ya lleva a su jornada y al calendario del equipo.

**Decisión** (el desarrollador):

1. **Cada cuadro de la racha, el último partido y el próximo llevan al acta de su partido.** El último y el próximo
   enteros, como el próximo hoy: su nombre es su propio texto.
2. **El descanso sigue llevando a su jornada**: el cuadro del descanso y «Descansa · jornada N». El acta del partido
   contra el equipo ficticio (`D-105`) está vacía.
3. **La racha de «Rendimiento», en la pestaña Estadísticas, igual.** La de la clasificación, sin enlaces, como decidió
   la R5: cada fila es de un equipo, casi todos rivales.
4. **El texto de cada cuadro dice adónde lleva**: «Victoria en la jornada 7 · ver el acta»; el del descanso, como
   estaba, «Descansó en la jornada 6». Contiene el número que se ve (WCAG 2.5.3, como en `R5.8`).

**Lo que se asume a cambio.** Para la racha, el servidor manda también el partido de cada cuadro: un campo más en la
racha, que comparten la portada, la clasificación y el rendimiento. Ver la jornada de un partido pasa a costar un clic
más, desde el acta.

---

### DW-46 · El directo en el móvil: las pantallas de la maqueta, sin tarjetas al cuerpo técnico

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisiones 2 y 7 del plan). Cómo es la web del directo,
sobre la maqueta del desarrollador (`spikes/maqueta-directo/`).

**Decisión** (el desarrollador):

1. **Las cinco pantallas de la maqueta**: los titulares, la principal (marcador, reloj, «Lo último» y los cuatro
   botones abajo, donde llega el pulgar), el gol, la tarjeta y los cambios. Sin desplazar la pantalla, también en el
   peor caso: Fútbol 11 con 18 convocados. Lo elegido lleva ✓, ⬇ o ⬆ y su palabra, no solo color; claro y oscuro.
2. **Solo tarjetas a jugadores del club**, como la web normal (`D-136`). Las del cuerpo técnico, después del MVP.
3. **El partido sin hora** (`D-164`): la web del directo avisa de que falta la hora y de que se pone en la web normal.

Dónde vive, por dónde se entra y qué pide al servidor, al escribir la ficha de las pantallas.

**Lo que se asume a cambio.** La tarjeta de la maqueta pierde el banquillo técnico.

### DW-47 · Sin cobertura, el directo guarda en el móvil y envía solo

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisión 3 del plan). En los campos la cobertura va y
viene.

**Decisión** (el desarrollador): **lo que se apunta queda guardado en el móvil al momento** y se envía en cuanto hay
red; el servidor no lo graba dos veces (`D-165`). En «Lo último» sale con ⏳ hasta que llega. El minuto es el del toque;
lo pendiente sobrevive al cierre del navegador; y lo que el servidor rechaza al llegar se queda con una marca de error
y el motivo.

**Lo que se asume a cambio.** La web guarda datos en el navegador del móvil, lo que hasta ahora no hacía (`DW-03`: sin
memoria entre pantallas).

**Cómo quedó** (`AD.12`, visto con el desarrollador): un almacén por partido con **la copia** (al entrar con red; sin red, la
copia), **la cola** (se envía en orden al apuntar, al volver la red, cada 15 s y al abrir la página; sin red, se para; lo
rechazado, con ⚠, y se sigue) y lo apuntado desde este móvil. Arriba, «⏳ N por enviar · sin conexión». Si se borran los
datos del navegador con algo pendiente, se pierde.

### DW-48 · «Deshacer» quita solo el último evento

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisión 6 del plan). Qué deshace el botón de «Lo
último».

**Decisión** (el desarrollador): **cada toque quita el más reciente que quede**, sin confirmación y con el aviso
«Deshecho: …». Un cambio de varios jugadores, de una vez; un gol corrige el marcador; lo pendiente (⏳) ya no se envía.
Lo de más atrás, en la oficina.

**Lo que se asume a cambio.** Para quitar un error de hace tres eventos hay que ir a la web normal.

**Cómo quedó** (`AD.12`): «lo último» es lo último **apuntado desde este móvil**, por orden de apuntado, no por minuto. Sin
enviar, se quita de la cola; enviado, se envía su borrado. **La segunda amarilla vuelve a amarilla** con su minuto de antes
(se grabó corrigiendo la primera, `D-45`). **Las marcas del reloj no se deshacen** (`D-166`).

### DW-49 · En el gol del directo, «Siguiente» ya lo graba

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisión 9 del plan). El gol va en dos pantallas: quién
y cómo. La maqueta no grababa hasta «Guardar», en la segunda.

**Decisión** (el desarrollador): **«Siguiente» graba el gol** con el equipo y el goleador; la segunda pantalla lo
completa con «Guardar», y salir con ✕ lo deja sin detalle.

**Lo que se asume a cambio.** Un gol con detalle son dos envíos al servidor: el gol, y después su corrección.

### DW-50 · En la web normal, el marcador provisional «sin confirmar»

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisión 11 del plan). El marcador del acta sale solo
del resultado oficial de la Federación: sin él, «Por jugar», aunque el directo ya tenga goles.

**Decisión** (el desarrollador): **el servidor no toca el resultado oficial**. Sin él, **la web pinta el marcador
contando los goles apuntados**, con la marca «sin confirmar»; con él, el oficial, y la marca desaparece.

**Lo que se asume a cambio.** Si en el directo se olvida un gol, el provisional sale mal hasta que llega el oficial.

**Cómo quedó** (`AD.13`): en la cabecera del acta, «Sin confirmar» en ámbar debajo del marcador, o «En juego · sin
confirmar» mientras corre el reloj del directo. Solo en el acta, donde están los goles: la portada y Resultados siguen
con el oficial.

### DW-51 · En el acta, el reloj del directo, de solo lectura

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», al diseñar `AD.2`). El servidor guarda la hora de cada
«Comienzo» y «Fin» del directo (`D-166`). ¿La ve la web normal, y se corrige?

**Decisión** (el desarrollador): **la página del acta enseña las cuatro horas, de solo lectura, diciendo que se han
tomado desde el móvil**. De momento no se corrigen: las cuentas usan el minuto de cada evento, y es el evento lo que se
corrige.

**Lo que se asume a cambio.** Un «Comienzo» pulsado tarde se ve en el acta, pero se arregla evento a evento.

### DW-52 · Los titulares del directo, ya marcados al volver, y cambiables hasta el «Comienzo»

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», al construir `AD.4a`). La maqueta de titulares empieza
siempre en blanco. ¿Y si se vuelve a abrir, por una baja en los últimos minutos antes de empezar?

**Decisión** (el desarrollador):

1. **Al abrir la pantalla de titulares, salen marcados los que ya tienen «Jugado»**, y se pueden quitar y poner.
2. **Se cambian hasta pulsar «▶ Comienzo 1ª parte»**; después, con los cambios. Antes del «Comienzo» no hay cambios
   apuntados, así que todos los «Jugado» son titulares (`D-169`).
3. **Quien ya no debe estar convocado** (una baja de última hora) se quita, o se marca «Baja médica», en la web
   normal, y deja de salir en la pantalla.

El servidor no cambia: pasar de «Jugado» a «Convocado sin minutos» y al revés ya vale (`D-134`).

**Lo que se asume a cambio.** Para quitar a un convocado hay que ir a la web normal; la del directo solo elige
titulares.

### DW-53 · La web del móvil, dentro de la misma web y sin el marco

**Qué hay que decidir** (2026-12-06, fase «Acta en directo», decisión 1 de la ficha de las pantallas del móvil).
Dónde viven las pantallas del directo.

**Decisión** (el desarrollador): **en la misma web**, con sus propias direcciones colgadas del acta
(`…/partidos/:id/directo`, `…/directo/titulares` y las hojas de gol, tarjeta y cambio). **El marco no pinta la cabecera
ni el menú lateral** en ellas: ocupan la pantalla entera del móvil, como en la maqueta. Comparten con la web normal los
tipos del catálogo, la llamada al servidor, los colores y el modo oscuro, los mensajes de error, las pruebas y la
instalación; y la autenticación, cuando llegue.

**Lo que se asume a cambio.** El móvil se descarga la web entera la primera vez; cada pantalla, solo cuando se abre.

### DW-54 · Al directo se entra desde el acta y desde la portada

**Qué hay que decidir** (2026-12-06, decisión 2 de la ficha). Cómo llega el entrenador al directo de su partido con
los mínimos toques.

**Decisión** (el desarrollador): **un botón «▶ Directo» en el acta y otro en la portada**, junto al «Próximo» de cada
equipo. Se ven desde que se abre el acta (`reportOpensAt`, `D-164`) hasta que se carga la de la Federación, y nunca en
una temporada archivada. **Lleva a los titulares si el reloj aún no ha empezado**, y a la principal si ya hay un
«Comienzo»: al recargar o volver a entrar a mitad de partido, se cae donde toca.

**Lo que se asume a cambio.** Dos botones más; la dirección se puede guardar igualmente como marcador.

**Enmienda** (2026-12-07, al pasar los escenarios de `AD.8`, el desarrollador): **solo hasta el final del día del
partido**, en Madrid. Un partido de hace un mes sin acta (la Federación tarda, o se aplazó) salía con «▶ Directo» en
la portada. Pasado su día, lo que falte se completa en el acta; el servidor sigue aceptando lo que llegue tarde sin
cobertura (`D-165`).

**Precisión** (2026-12-07, al construir `AD.9`): **la principal manda a los titulares solo si no hay ningún titular
marcado** (`D-170`), no mientras el reloj no haya empezado: «Al partido», en los titulares, lleva a la principal, donde
está «▶ Comienzo 1ª parte», y si no, volvería a los titulares.

### DW-55 · El móvil pide lo que ya hay, una vez al entrar

**Qué hay que decidir** (2026-12-06, decisión 3 de la ficha). Qué pide el directo al servidor.

**Decisión** (el desarrollador): **las operaciones que ya existen**: el detalle del partido, la convocatoria, la
plantilla, los goles, las tarjetas y los cambios. **Seis peticiones al entrar**; el móvil se guarda la copia y trabaja
con ella (`DW-47`): cada evento se añade a la copia y se envía, sin volver a pedirlo todo. Si se recarga, las vuelve a
pedir. **Sin cambios en el servidor.**

**Lo que se asume a cambio.** Seis peticiones al entrar en vez de una. Si en el campo se nota lento, una petición
única para el móvil (`D-161`) se añade después sin tocar las pantallas.

### DW-56 · El titular, en el acta y en el directo

**Qué hay que decidir** (2026-12-07, con `D-170`). Cómo ve y apunta la web el titular.

**Decisión** (el desarrollador):

1. **En el acta, la convocatoria enseña quién fue titular**, y en las filas con «Jugado» se marca o se quita a mano,
   para quien apunta sin el directo. Lo que trajo el acta de la Federación, como el estado, no se quita (enmienda de
   R7.16).
2. **Los titulares del directo guardan «Jugado» y titular a la vez**, y salen marcados al volver los que tienen el
   titular, no todos los «Jugado» (enmienda a `DW-52`).

**Lo que se asume a cambio.** Una marca más que mirar en cada fila de «Jugado».

### DW-57 · La demarcación, una columna de la convocatoria del acta

**Qué hay que decidir** (2026-12-07, al probar la pantalla de titulares, el desarrollador). La demarcación sale en la
Plantilla y en la ficha del jugador, pero no en el acta.

**Decisión** (el desarrollador): **una columna «Demarcación»** detrás de «Jugador», con el nombre completo («Portero»,
«Defensa», «Centrocampista», «Delantero») y una raya si no la tiene, también en los refuerzos. Descartado marcar solo
a los porteros con 🧤: no dice nada de los demás.

**Lo que se asume a cambio.** Una columna más en una tabla que ya tiene seis.

### DW-58 · La pantalla de Ingesta es la lista de las pasadas de una temporada

**Qué hay que decidir** (2026-12-19, plan R14, decisión 1, sobre una maqueta con tres opciones y los datos de la
base de trabajo). Cómo se llega a las pasadas de la ingesta, que el servidor daba de una competición cada vez.

| Opción | Veredicto |
|---|---|
| (a) Una pantalla: las competiciones arriba y, al elegir una, sus pasadas debajo | Descartada: elegir competición ya se hace en la portada (Equipos); aquí tiene que ser algo distinto |
| (b) Dos pantallas: la lista y las pasadas de cada competición | Descartada, por lo mismo, y con un paso más |
| **(c) Todas las pasadas de la temporada, mezcladas** | **Elegida** (el desarrollador) |

**Decisión** (el desarrollador): `/ingesta`, con el selector de temporada de la portada, y debajo **una tabla con las
pasadas de la temporada**, de todas sus competiciones.

- **Dos filtros**: **«Estado»** —«Fallidas», «Terminadas bien», «Pendientes» y «Todas»—, que **empieza en
  «Fallidas»**; y **«Competición»**, con las de la temporada y «Todas». Ese desplegable **lleva buscador** (se escribe «cadete» y
  quedan las que lo dicen) y **agrupa por equipo**: un club grande pasa de 80 competiciones. Su lista sale de una
  sola petición, la de los equipos inscritos en la temporada.
- **Una petición por página**, sea cual sea el tamaño del club: la web no pide competición a competición (`D-174`).
- **Ordenada por fecha, la más nueva primero.** Pinchando «Cuándo» se invierte, y la columna que manda el orden **lleva
  su marca** (la flecha de LLD-B §3.6). **Ordena el servidor, no la página** (`D-174`): con paginación, ordenar en la
  web solo ordenaría las 20 filas que tiene.
  **Dos diferencias con LLD-B §3.6**: ordenar **vuelve a pedir al servidor**, y solo hay dos estados (▼ y ▲), sin un
  tercer clic «al orden de siempre», porque el de siempre ya es ▼. Las demás cabeceras no se ordenan: para eso están
  los filtros.
- **Paginada**, con «página 2 de 5».
- **Todo va en la dirección** (LLD-B §2.2): `/ingesta?temporada=2026-27&estado=fallidas&competicion=…&orden=…&pagina=2`.
  Cambiar un filtro o el orden vuelve a la página 1.

**Lo que se asume a cambio.** El servidor cambia (`D-174`). Y una pasada que entra mientras se mira una página
corre las filas un puesto; recargar lo arregla.

**Ampliada por [DW-61]** (2026-12-19, decisión 4): el filtro «Estado» gana «Para revisar», que es el de entrada, y
«Con avisos».

### DW-59 · Cada pasada, en una fila corta; el detalle, al pinchar

**Qué hay que decidir** (2026-12-19, plan R14, decisión 2, sobre una maqueta con tres variantes y los datos de la base
de trabajo). Qué se enseña de cada pasada: trae su clase, cuándo empezó y acabó, cómo acabó, el motivo del fallo,
diecisiete contadores y lo que dejó señalado.

| Opción | Veredicto |
|---|---|
| (a) Lo justo: cuándo, equipo y competición, qué, cómo acabó y el motivo del fallo | Descartada: los contadores y lo señalado no se ven en ningún sitio |
| (b) Lo justo, más «Duración» y un resumen de lo hecho en la fila | Descartada: ensancha la tabla con datos que casi nunca interesan |
| **(c) Lo justo, y el detalle al pinchar la fila** | **Elegida** (el desarrollador) |

**Decisión** (el desarrollador): **(c)**.

- **La fila**: «Cuándo», «Equipo y competición» (el equipo arriba y la competición debajo, en gris), «Qué»
  (calendario, clasificación, goleadores o actas), «Cómo acabó» y «Motivo del fallo».
- **Al pinchar, se despliega debajo**: la duración, **lo que escribió** (solo los contadores que no son cero, en
  palabras: «170 goleadores actualizados») y **lo que dejó señalado** (`DW` de la decisión 4).
- Una pasada fallida no escribió nada (se escribe entera o nada): el detalle lo dice así, en vez de diecisiete ceros.
- **Un botón «Copiar el detalle»** (lo pidió el desarrollador, para que el administrador del club lo pegue en un correo
  a quien mantiene la aplicación). Copia **texto plano y entero**: el identificador de la pasada, cuándo empezó y
  acabó, el equipo, la competición, la clase, cómo acabó, el motivo con su qué hacer y el texto técnico, lo que
  escribió y **todo** lo señalado, sin el «y N más» ni lo plegado de la pantalla. Seleccionar con el ratón también
  funciona, pero se deja lo plegado y la fila de arriba.

**Lo que se asume a cambio.** Para ver lo hecho hay que pinchar; quien entra a buscar fallos no lo necesita.

### DW-60 · El motivo de un fallo: la frase y qué hacer en la fila; el texto técnico, al pinchar

**Qué hay que decidir** (2026-12-19, plan R14, decisión 3, sobre una maqueta con tres variantes y los tres errores
de la base de trabajo). Cómo se enseña el motivo de una pasada fallida, que el servidor mandaba como texto técnico.

| Opción | Veredicto |
|---|---|
| (a) El texto técnico, tal cual | Descartada: no dice qué ha pasado a quien no programa |
| (b) Una frase; el texto técnico, al pinchar | Descartada: la frase sola no dice si hay que esperar, repetir o avisar |
| **(c) Una frase y qué hacer; el texto técnico, al pinchar** | **Elegida** (el desarrollador) |

**Decisión** (el desarrollador): **(c)**. En la columna «Motivo del fallo», `errorMessage` en negrita y debajo, en
gris, `errorAdvice`. Al desplegar la fila (`DW-59`), **«El texto técnico»**, el `error` entero, para pasárselo a
quien mantiene la aplicación. **La web no traduce nada**: pinta lo que manda el servidor (`D-175`).

**Lo que se asume a cambio.** La celda ocupa dos o tres líneas en las fallidas.

**Ampliada por [DW-61]** (2026-12-19, decisión 4): la columna pasa a llamarse **«Motivo»**, sirve también para las
pasadas con avisos, y su texto va **sin color**.

### DW-61 · Los avisos: un estado propio, «Para revisar» de entrada, y el detalle agrupado en dos bloques

**Qué hay que decidir** (2026-12-19, plan R14, decisión 4, sobre una maqueta con tres variantes y los señalados de
la base de trabajo). Cómo se enseña lo que una pasada dejó señalado: en la 2026/27, el mismo club rival 30 o 34 veces
por pasada, y 26 partidos sin fecha en otra.

| Opción | Veredicto |
|---|---|
| (a) En bruto: el código y el dato, uno por línea, hasta 8 | Descartada: el mismo club 8 veces seguidas, y en código |
| (b) Agrupado por motivo, en castellano y con cuántas veces | Descartada: no separa lo que necesita a alguien |
| **(c) Agrupado, y «⚠ Para mirar» aparte de «Se arregla solo en una pasada próxima», plegado** | **Elegida** (el desarrollador) |

**Decisión** (el desarrollador):

- **El detalle** (`DW-59`): los señalados agrupados por motivo, con su frase y cuántas veces; al pinchar un grupo,
  los datos distintos con sus repeticiones («ATLETICO CHOPERA ALCOBENDAS 04 (34 veces)»). Arriba **«⚠ Para
  mirar»**; debajo, plegado, **«Se arregla solo en una pasada próxima»**.
- **El filtro «Estado»**: **Para revisar** (de entrada: fallidas y con avisos) · Fallidas · **Con avisos** (terminada
  bien, con algo para mirar) · Terminadas bien · Pendientes · Todas. Cada opción manda **un solo valor** al servidor
  (`D-176`), que es quien sabe qué junta «Para revisar»; la web no traduce. En la dirección, `estado=para-revisar`.
- **«Cómo acabó»**: «⚠ Con avisos», en ámbar, como «✕ Fallida» va en rojo. El color va **solo** en esta columna.
- **«Motivo»** (`DW-60`): en una pasada con avisos, la frase del motivo más repetido con cuántas veces, qué hacer, y
  «y N avisos más» si hay otros. **Todo el texto, sin color** (el desarrollador): el estado ya lo dice «Cómo acabó».

**Lo que se asume a cambio.** Una pasada que repite el mismo aviso cada vez (el club rival del Senior A) sale en
«Para revisar» hasta que alguien lo arregle.

### DW-62 · El estado de la ingesta de una competición lleva a sus pasadas

**Qué hay que decidir** (2026-12-19, plan R14, decisión 5). Si el estado de la ingesta de cada competición, en la
portada y en la ficha del equipo (`HealthStatus`), lleva a la pantalla de Ingesta, y adónde.

| Opción | Veredicto |
|---|---|
| (a) Solo el menú | Descartada: quien ve «Con fallos» tendría que ir al menú y buscar la competición |
| (b) Solo «Con fallos» es enlace, a «Para revisar» | Descartada: la web elegiría filtro según la palabra; y con la cola parada, «Con fallos» es de una pasada aún pendiente, y «Para revisar» saldría vacía |
| **(c) Todos los estados son enlace, a esa competición con «Todas»** | **Elegida** (el desarrollador) |

**Decisión** (el desarrollador): **(c)**. La palabra del estado, y «La anterior tuvo fallos», son un enlace a
`/ingesta?temporada=…&competicion=…&estado=todas`: la competición filtrada, «es lo intuitivo». Un solo destino, sin
regla por palabra. Lo que falló sale arriba, porque la lista va de la más nueva a la más antigua.

**Lo que se asume a cambio.** La portada **no** dice «Con avisos»: su estado lo calcula el servidor con la regla de
la R1 (`D-89`), y los avisos se miran en Ingesta.

### DW-63 · La pantalla Club: un formulario directo, con la vista previa de los nombres y el escudo también en PDF

**Qué hay que decidir** (2026-12-20, plan R14, decisión 7, sobre una maqueta con los datos del club y su escudo
original, en PDF). Cómo se corrigen el nombre, el nombre corto y el escudo (`D-177`).

| Opción | Veredicto |
|---|---|
| **(a) Formulario directo** | **Elegida** (el desarrollador) |
| (b) Ficha de lectura y «Editar» en una ventana, como la del jugador | Descartada: la pantalla solo existe para cambiar estas pocas cosas |

**Decisión** (el desarrollador): **(a)**, `/club`.

- **Escudo**: «Poner escudo» / «Cambiar escudo» y «Quitar», que **suben al elegir**, como la foto (`PhotoPicker`). Se
  enseña **dentro de dos muestras de la cabecera**, «En el modo oscuro» y «En el modo claro», con el nombre corto;
  sin damero.
- **El escudo en PDF**: la web lo pasa a PNG **en el navegador** con **pdf.js** (Mozilla), importado **solo al
  elegir un PDF**: se pinta la primera página sin fondo, se recorta el margen transparente y se reduce a 256 puntos
  en el lado largo. Al servidor llega un PNG (`D-177`). Visto con el escudo del club: 1024 × 791 a escala, 252 × 256
  tras el recorte, la transparencia intacta; la librería, pedida al elegir el fichero y no antes. *(Al construirlo,
  `R14.12`: una vez encontrado el margen, la página se vuelve a pintar ya a su tamaño, en vez de encoger lo pintado, y
  sale de 251 × 256; y la librería, con el lector entero, no son 82 KB sino medio mega largo comprimido.)*
- **Nombre y nombre corto**, en cajas siempre editables, con sus topes (120 y 40) y «Escribe el nombre» si se
  vacían. **«Guardar» y «Deshacer los cambios»**, encendidos solo con cambios; al guardar, «✓ Guardado», y **la
  cabecera y la pestaña cambian en el momento**.
- **«Así se verá»**, bajo los nombres y al teclear: cada sitio donde sale cada nombre, con lo que cambia marcado.
  **El corto**: la cabecera (con el escudo, en los dos modos), la pestaña, la ficha del jugador, los refuerzos, la
  búsqueda de jugadores de otro equipo, los avisos al sincronizar y la ficha de una temporada no jugada. **El
  largo**: donde salen los partidos y la clasificación (la pestaña Resultados, la jornada y la clasificación, el acta y sus goles, y el directo; no la portada, que enseña el del
  rival: corregido en `R14.3`). La lista sale de mirar el código de la web, y
  hay que mantenerla si un nombre aparece en un sitio nuevo.
- **De solo lectura**: la dirección, la federación y lo que publica.

**Lo que se asume a cambio.**
- **Una librería más en la web**, aunque solo se descargue al elegir un PDF.
- **Un PDF que dibuje un rectángulo blanco detrás del escudo** sale con el fondo blanco: no es transparencia.
- **En el modo oscuro, un escudo de borde negro casi no se ve** (el del club). Se mira en la web de verdad. *(Mirado en `R14.12`, 2026-12-29: se
  ofreció un recuadro claro detrás, solo en ese modo, y el desarrollador prefirió dejarlo así.)*

[D-01]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[D-26]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-01]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-14]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-10]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-17]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-26]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-27]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-28]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-29]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-30]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-31]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-32]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-33]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-34]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-35]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-36]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-37]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-38]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-39]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-40]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-41]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-42]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-43]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-44]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-45]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-46]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-47]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-48]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-49]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-50]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-51]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-52]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-53]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-54]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-55]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-56]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-57]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-58]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[D-174]: ./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-59]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-60]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-61]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-62]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
[DW-63]: ./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md
