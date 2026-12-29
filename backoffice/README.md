# Backoffice · la web del club

La web con la que el club gestiona sus equipos. Se construye pantalla a pantalla siguiendo su
[plan](../docs/Plan%20de%20desarrollo%20backoffice-001.md); cómo está hecha por dentro, en el
[LLD del backoffice](../docs/Backoffice%20LLD-001.md).

Hecha con Vue y TypeScript, con las piezas de PrimeVue. Los datos se los pide al servidor del backend
(`backend/`), y las descripciones de esos datos se fabrican solas del catálogo
`backend/Sources/APIContract/openapi.yaml`.

**Lo que enseña hoy** (rebanadas 1 a 5, cerradas el 2026-10-20, el 2026-10-24, el 2026-10-27, el 2026-11-13 y el
2026-11-14):

- **La portada**, con los equipos del club en una temporada: la competición en la que juega cada uno (sin la
  categoría delante, «PRIMERA CADETE · Grupo 4»), cómo va su ingesta y cuándo se sincronizó por última vez, en tu
  hora. Si dos equipos se llamarían igual, cada uno lleva lo que lo distingue («Alevín A · Fútbol 7»). La temporada
  se elige arriba a la derecha y queda en la dirección (`/?temporada=2025-26`).
- **Cómo le va a cada equipo**, en la misma tabla: su **posición**, su **racha** (las últimas cinco jornadas, con
  el número de cada una sobre el color del resultado; la de descanso, un cuadro vacío), el **último partido** (la
  letra V, E o D, en casa o fuera, el marcador con el local primero y el rival con el puesto con el que llegó) y el
  **próximo** (el día y la hora, o «hora por fijar», en casa o fuera y el rival con su puesto de hoy; o «Descansa ·
  jornada N»). Cada cuadro de la racha y el próximo partido llevan a su jornada, con su clasificación.
- **La tabla se ordena** pinchando la cabecera de cada columna: la primera vez en su orden, la segunda al revés y
  la tercera vuelve al de siempre. El orden también queda en la dirección (`/?orden=ingesta`). Por posición, el
  mejor clasificado primero y al final los que no tienen puesto.
- **El alta de equipo**: «Dar de alta un equipo», junto al selector de temporada y debajo del mensaje cuando no hay
  temporadas o la elegida no tiene equipos. El formulario (`/equipos/nuevo`) comprueba todos los campos a la vez
  antes de enviar y avisa si se sale con cambios sin guardar; al lado de su selector, «Crear nueva temporada» la
  crea en ese momento, solo con su etiqueta (`2027/28`). Al guardar, vuelve a la portada en la temporada del
  equipo, con el aviso «Guardado».
- **Sincronizar con la Federación**: cada fila de la portada tiene al final un icono de enlace, cuyo texto sale al
  pasar el ratón o al llegar con el tabulador («Sincronizar con la Federación», o «Sincronizar otra competición»
  si ya juega alguna); en la fila sin competición, además, el enlace con su texto. Lleva a
  `/equipos/:id/federacion`, en dos pasos: **1**, pegar la dirección del calendario del grupo, copiada de la web
  de la Federación, y «Comprobar en la Federación»; **2**, ver lo que hay en ella (competición, temporada,
  jornadas, si no cuadra con el equipo), **elegir el equipo del club** entre los del grupo y «Sincronizar». Vuelve
  a la portada en la temporada del calendario, con el aviso «Sincronizado. La primera ingesta está en marcha.».
- **La portada se refresca sola** cada 10 s mientras alguna ingesta esté «En marcha», sin recargar, con el resumen
  de cada equipo.
- **Volver a traer los datos de la Federación**: el icono ↻ junto al estado de la ingesta, en la portada y en la
  ficha del equipo, lanza otra vez la ingesta de esa competición sin esperar a la de cada noche.
- **La ficha del equipo**: el nombre de cada equipo en la portada lleva a ella
  (`/temporadas/2026-27/equipos/:id/resultados`). Arriba, tres cajas: la temporada, la competición con su
  ingesta y ↻, y la posición («13º, de 16 · tras la jornada 7»). Debajo, la pestaña **Resultados**: los partidos
  de la temporada por jornada, con el marcador o la hora, el puesto con el que llega cada equipo, victoria, empate
  o derrota, y la línea del equipo tras cada jornada. ☰ en cada fila lleva a esa jornada.
- **Jornada y clasificación** (`/temporadas/2026-27/competiciones/:id?jornada=5`): los partidos de una jornada,
  «‹ Anterior», el selector y «Siguiente ›», y la clasificación tras ella, con el puesto anterior y la racha.
  Sin jornada en la dirección, abre la de la última clasificación. El nombre de la competición en la ficha lleva
  aquí.
- **Ingesta** (`/ingesta`): cada vez que se han traído los datos de la Federación en las últimas 5 semanas, con qué
  se trajo, cómo acabó y, si falló o dejó avisos, por qué y qué hacer. Empieza por las que hay que revisar; se
  filtra por estado y por competición, y pinchando «Cuándo» se ve primero la más antigua. Pinchando una fila se abre
  su detalle, con «Copiar el detalle» para pegarlo en un correo. El estado de la ingesta, en la portada y en la ficha
  del equipo, lleva a las de su competición.
- **Club** (`/club`): el escudo, en PNG, JPEG o PDF, que se guarda al elegirlo y se ve como quedará en la cabecera, en
  modo oscuro y en claro; y el nombre y el nombre corto del club, que se cambian ahí mismo. Mientras se escribe, «Así se verá»
  enseña cada sitio de la web donde sale cada uno, con lo que cambia marcado. Al guardar, la cabecera y la pestaña del
  navegador cambian en el momento. Debajo, lo que no se cambia: la dirección, la federación y lo que esta publica.
- **Con el zoom al 200 %**, las tablas anchas (también la de la portada) se desplazan a los lados dentro de su
  recuadro, y la página no.
- Alrededor, la cabecera con el club, el menú («Equipos», «Competiciones», «Ingesta» y «Club») y el botón de modo claro u oscuro.

**Ojo: guardar da de alta el equipo de verdad en tu club, «Crear» crea la temporada de verdad, y «Sincronizar»
engancha el equipo y lanza su primera ingesta contra la Federación de verdad.** Borrar un equipo o deshacer un
enganche no se podrá hasta la rebanada 13, ni borrar una temporada hasta la 11. «Comprobar en la Federación» no
guarda nada. **↻ también va a la Federación de verdad**, y escribe lo que traiga.

## Antes de empezar

- **Node 22.** La versión está fijada en `.nvmrc`; con nvm, basta con `nvm use` dentro de esta carpeta.
- **Las herramientas instaladas**, una vez y cada vez que cambie `package.json`:

  ```sh
  cd backoffice
  npm install
  ```

Todas las órdenes de abajo se escriben **dentro de `backoffice/`**.

## Las órdenes del día a día

| Para qué | Orden | Qué hace |
|---|---|---|
| **Arrancar** la web | `npm run dev` | La sirve en **`http://celtic-castilla.localhost:5173`**. Se recarga sola al guardar un cambio. `Ctrl+C` la para |
| **Probar** las piezas | `npm test` | Pasa todas las pruebas de Vitest una vez y dice cuántas pasan y cuáles fallan |
| Probar mientras se escribe | `npm run test:watch` | Igual, pero se queda atento y repite las pruebas al guardar. `q` lo para |
| **Probar los escenarios** de punta a punta | `npm run e2e` | Compila el servidor, arranca su propia copia de todo y pasa los escenarios en Chromium. Ver [abajo](#los-escenarios-de-punta-a-punta) |
| **Comprobar los tipos** | `npm run typecheck` | Comprueba que cada petición y cada dato encajan con el catálogo. No ejecuta nada |
| **Revisar** el código | `npm run lint` | El revisor de código: avisa si una pieza de `components/` usa `api/` y de los fallos de accesibilidad que se ven sin ejecutar (imagen sin texto alternativo, campo sin etiqueta…) |
| **Fabricar** la web para publicarla | `npm run build` | Comprueba los tipos y deja la web lista en `dist/` |

**Los tipos y las reglas del catálogo se fabrican solos** antes de `dev`, `test`, `typecheck` y `build`, con
`npm run gen:api`, en dos ficheros:

| Fichero | Qué tiene | Para qué |
|---|---|---|
| `src/api/schema.d.ts` | La forma de cada dato | Que cada petición encaje con el catálogo al compilar |
| `src/api/schemas.json` | Las reglas de cada dato (obligatorio, formato, lista cerrada…) y el nombre en español de cada valor de las listas cerradas («Alevín», «Fútbol 7») | Que los formularios las comprueben antes de enviar, con Ajv; y que la web enseñe los valores con su nombre y en el orden del catálogo |

**Si a una lista del catálogo le falta el nombre de algún valor, o le sobra uno, `gen:api` se para y dice
cuál**: los nombres se escriben en el catálogo, junto a la lista (`x-enum-names`), no en la web.

Ninguno de los dos se toca a mano ni se guarda en git: si el catálogo cambia, la próxima orden los vuelve a
fabricar, y los dos salen siempre del mismo catálogo a la vez. Para fabricarlos, `npm run gen:api` lee
`../backend/`: la web se compila con el repositorio entero a la vista, no solo con esta carpeta.

Lo que se ha añadido para eso: **`ajv`** (el comprobador de reglas) y **`ajv-formats`** (los formatos, como el
de los identificadores), que viajan con la web; y **`yaml`**, que solo usa `gen:api` para leer el catálogo.

Dos cosas a tener en cuenta el día que se publique (están en los pendientes de la rebanada 16 del
[plan](../docs/Plan%20de%20desarrollo%20backoffice-001.md)): Ajv fabrica sus comprobadores en el navegador, así que una
política de seguridad estricta en la página tendría que permitirlo; y `schemas.json` lleva también las
descripciones del catálogo, unos 157 KB, que se pueden quitar si el tamaño importa.

## Los escenarios de punta a punta

`npm run e2e` pasa los escenarios de `e2e/features/` en un navegador de verdad (Chromium), contra un servidor y
una base de verdad. **Arranca su propia copia de todo** y la para al terminar; lo tuyo no se toca:

| Pieza | Dónde | La tuya, que no se toca |
|---|---|---|
| El servidor de pruebas | puerto **8081**, base `tfm_test` | el 8080 y la base `tfm` |
| La web de pruebas | puerto **5174** | el 5173 |
| La federación falsa, con respuestas grabadas y competiciones inventadas | puerto **8090**, en el lugar de rffm.es | — |

- **Antes, una vez:** `npx playwright install chromium`, que descarga el navegador de los escenarios. Docker
  tiene que estar en marcha, porque la base de pruebas vive en el mismo Postgres.
- **Si una pieza no arranca, la pasada falla enseguida diciendo cuál**, por ejemplo si el 8081 está ocupado.
  Lo que escribe cada pieza queda en `e2e-results/` (`servidor.log`, `web.log`).
- **Al final de cada escenario, axe revisa la accesibilidad** de la pantalla en modo claro y en oscuro (WCAG 2.2
  AA). Un fallo hace fallar el escenario y dice en qué modo, qué regla y dónde.
- **Cada escenario tiene su propio club**, `bo-…`, que se borra al acabar. Para conservarlos y mirarlos en
  TablePlus (base `tfm_test`): `KEEP_TEST_DATA=1 npm run e2e`. La pasada siguiente los barre.
- **Los datos de cada escenario se eligen al azar** (equipos, competiciones, temporadas, nombre del club), así que
  cada pasada prueba con otros. Al empezar, la pasada escribe su semilla; **para repetir los mismos datos**:
  `SEMILLA=255079 npm run e2e`. Si un escenario falla, el informe dice qué datos le tocaron. La semilla y esos
  datos quedan también en `e2e-results/datos.log`, que se rehace en cada pasada.
- **Cada escenario es `@e2e` o `@ui`** (la *skill* de escenarios, principio 8): los `@e2e` comprueban el flujo y
  adónde lleva, y los `@ui`, lo que se ve (textos, avisos, orden, foco). Para pasar solo unos:
  `npm run e2e -- --tags @e2e`. Para pasar uno por su nombre: `npm run e2e -- --name "Escape cierra"`.
- **Compila el servidor antes de empezar** (`swift build`): los escenarios usan el programa ya compilado, y uno
  viejo probaría código que ya no es el tuyo.

## Para ver datos, el servidor tiene que estar en marcha

La web pide los datos en `/api/v1/…`, y Vite se los pasa al servidor quitándoles el `/api` (LLD-B §1.3). Sin
el servidor, la web arranca igual, pero no tiene datos que enseñar. Para arrancarlo, en otra terminal:

```sh
cd backend
swift run Run serve
```

**El puerto del servidor se elige en un fichero, `backend/.env.development`**, y lo leen los dos: el servidor al
arrancar y la web para saber adónde mandar las peticiones. Así no hay que acordarse de ponerlo en dos sitios.
Es de cada Mac (git no lo guarda) y basta con una línea:

```sh
echo "API_PORT=8765" > backend/.env.development
```

Sin el fichero, los dos usan el **8080**. Si cambias el puerto con la web ya arrancada, Vite se reinicia solo al
cambiar su configuración, pero no al cambiar ese fichero: para la web con `Ctrl+C` y vuelve a lanzar
`npm run dev`. Los escenarios no lo leen: usan siempre su propio servidor del 8081.

**Para que la portada tenga equipos**, se dan de alta con «Dar de alta un equipo»: salen con «Sin competición»
hasta que se sincronizan con su federación, desde el icono de su fila. También se puede desde el servidor:
[README del backend, §4.1](../backend/README.md#enganche).

Una forma rápida de ver que los dos se hablan:

```sh
curl -s http://celtic-castilla.localhost:5173/api/v1/club    # el club, pasando por Vite
```

Si en vez del club sale la página HTML, la web que está en marcha no tiene el recepcionista activo: párala y
vuelve a arrancarla.

## La dirección lleva el nombre del club

El club se saca de la dirección: `celtic-castilla.localhost` es el club `celtic-castilla`. Chrome y Safari
abren las direcciones `*.localhost` sin tocar nada.
