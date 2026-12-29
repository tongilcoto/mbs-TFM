# Plan de desarrollo R14 · Ingesta y club

> Rebanada 14 del [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md) (§4). Como las
> anteriores, toca la web y, si hace falta, el servidor; lo que se haga en el servidor se apunta **solo aquí**.
>
> **Se adelanta a las rebanadas 11, 12 y 13** (el desarrollador, 2026-12-19): no depende de ninguna de ellas. Lo único
> que la cruza es la R13, que es donde se **arregla** una competición que nunca llegó a sincronizar (corregir sus
> códigos o borrarla); esta pantalla solo la **enseña**.
>
> Parte de: el [LLD del backoffice](./Backoffice%20LLD-001.md) (§3.7, §6, §8) y su
> [anexo de decisiones](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md); el
> [LLD del backend](./API_y_BBDD%20LLD-001.md) y su [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md)
> (`D-83`, `D-85`, `D-89`, `D-96`); y la ronda de arreglos de la auditoría 003, cerrada el 2026-12-08: **1611 tests** en
> el backend y, en la web, al cierre de «Acta en directo», **1090 pruebas de piezas y 642 escenarios**.
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: fase A cerrada** (`R14.1` a `R14.3`, 2026-12-21): las decisiones, los documentos y los
> escenarios, en `feature/r14-ingesta-club-1`. **Fase B cerrada** (`R14.4` a `R14.8b`, 2026-12-29): el servidor, en
> `feature/r14-ingesta-club-1-server`. **Fase C cerrada** (`R14.9` a `R14.12`, 2026-12-29): la web, en
> `feature/r14-ingesta-club-backoffice-1`. **Fase D cerrada** (`R14.13` a `R14.15`, 2026-12-29): los escenarios,
> en `feature/r14-ingesta-club-tests-1`. **La rebanada 14, cerrada**, a falta de fusionar esta última rama.

---

## 1. Objetivo

**Ver qué ha fallado en la ingesta, y qué hay que mirar.** Hoy la portada y la ficha del equipo dicen «Con fallos» en la celda
de la ingesta, pero no por qué: el plan de la R1 lo dejó para esta pantalla («es de la pantalla de Ingesta, en la
rebanada 14»), y la R4 igual. En la base de trabajo hay **47 pasadas fallidas** de 557, casi todas porque la RFFM
tardó o no contestó (las noches de los fines de semana). Y hay pasadas que terminan bien pero dejan algo para mirar
(un club rival con el nombre de otro, un equipo sin código), que hoy no se ven en ningún sitio.

**Y corregir los datos del club**: su nombre, su nombre corto y su escudo, que se ven en la cabecera, en los
marcadores y en varios avisos de la web.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| **La pantalla Ingesta** (`/ingesta`), con su entrada en el menú: las pasadas de la temporada, con filtros y paginada, cada motivo en castellano y con qué hacer, y el detalle para copiar | §3 · decisiones 1 a 4 |
| **El estado de la ingesta, enlace**: en la portada y en la ficha del equipo, lleva a las pasadas de su competición | decisión 5 |
| **La pantalla Club** (`/club`), con su entrada en el menú: los dos nombres con su vista previa, y el escudo, también en PDF | §3 · decisiones 6 y 7 |
| En el servidor, **la lista de pasadas por temporada**, filtrada y paginada (`D-174`); **la tabla de mensajes** de errores y avisos (`D-175`, `D-176`); y **el escudo del club** (`D-177`) | §5 |

**Lo que no trae** (llega después): **arreglar** una competición que nunca llegó a sincronizar —corregir sus códigos
o borrarla— (R13); **reintentar solo** cuando la RFFM tarda, y por qué tarda los fines de semana (pendiente aparte,
con el reintento de la ingesta).

---

## 3. La ficha de las pantallas

*(Escrita en `R14.2`, con las decisiones de §4, `DW-58` a `DW-63`. Las palabras de la pantalla, entre comillas, son
las de las maquetas: se fijan al construir.)*

### Ingesta (`/ingesta?temporada=2026-27&estado=para-revisar`)

- **En el menú**, «Ingesta», debajo de «Competiciones».
- **La cabecera**, como la portada: el título «Ingesta» y el selector «Temporada». Sin `?temporada=`, la misma
  temporada que elige la portada.
- **Dos filtros**, encima de la tabla:
  - **«Estado»**: «Para revisar» (**de entrada**: fallidas y con avisos), «Fallidas», «Con avisos», «Terminadas bien»,
    «Pendientes» y «Todas». Cada uno, un solo valor para el servidor (`?outcome=`, `D-176`).
  - **«Competición»**: «Todas» y las de la temporada, **agrupadas por equipo** y **con buscador** («cadete» deja las
    que lo dicen).
- **La tabla**, 20 pasadas por página, **de la más nueva a la más antigua**, ordenadas por el servidor (`D-174`):

| Columna | Qué dice | Ejemplo |
|---|---|---|
| (sin título) | ▸ o ▾, si la fila está plegada o desplegada | ▸ |
| Cuándo ▼ | Cuándo empezó. **Pinchándola, al revés** (▲), y vuelve a pedir al servidor; es la única que se ordena | «14/12/2026 08:12» |
| Equipo y competición | El equipo arriba y la competición debajo, en gris | «Cadete A» / «Cadete · PREFERENTE CADETE · Grupo 2» |
| Qué | La clase | «Calendario», «Clasificación», «Goleadores», «Actas» |
| Cómo acabó | Con su color e icono: el único sitio con color | «✕ Fallida», «⚠ Con avisos», «✓ Terminada bien», «… Pendiente» |
| Motivo | En una fallida o con avisos, **la frase** (con cuántas veces, en los avisos) y debajo, en gris, **qué hacer**, tal cual las manda el servidor; si hay más avisos, «y N avisos más». Vacía en las demás | «La federación no contestó a tiempo» / «Suele ser pasajero: la próxima pasada lo reintenta, o lánzala ahora con ↻.» |

- **Debajo**: «57 pasadas · página 1 de 3» y los botones de página, recortados si son muchos («1 2 3 … 23»), con
  «Anterior» y «Siguiente».
- **Al pinchar una fila, se despliega debajo** (`DW-59`):
  - **«Copiar el detalle»**, que copia en texto plano todo lo de la pasada: su identificador, cuándo empezó y acabó,
    el equipo, la competición, la clase, cómo acabó, el motivo con su qué hacer y el texto técnico, lo que escribió y
    todo lo señalado, sin recortes.
  - **«El texto técnico»**, si falló: el `error` entero.
  - **«Duración»**: «40 min 4 s (acabó 14/12/2026, 08:52)».
  - **«Qué escribió»**: los contadores que no son cero, en palabras («170 goleadores actualizados»); «Nada: una pasada
    que falla no deja nada a medias», o «Sin cambios».
  - **«Lo que dejó señalado (34)»**: agrupado por motivo, con su frase y cuántas veces. Arriba, **«⚠ Para mirar»**;
    debajo, plegado, **«Se arregla solo en una pasada próxima»**. Cada grupo, al pincharlo, enseña los datos
    distintos con sus repeticiones: «ATLETICO CHOPERA ALCOBENDAS 04 (34 veces)». «Nada», si no hay.
- **Todo va en la dirección**: `?temporada=2026-27&estado=para-revisar&competicion=<id>&orden=cuando&pagina=2`.
  Cambiar un filtro o el orden vuelve a la página 1.
- **Que solo guarda las últimas 5 semanas** (`D-178`), dicho en la pantalla: una temporada pasada sale vacía, y sin
  decirlo parecería que nunca se ingirió.
- **Sin pasadas que enseñar**: un texto que lo dice, con el estado y la competición elegidos («No hay pasadas para
  revisar en esta temporada»).
- **Desde la portada y la ficha del equipo** (`DW-62`): la palabra del estado de la ingesta de cada competición, y
  «La anterior tuvo fallos», son un enlace a `/ingesta?temporada=…&competicion=…&estado=todas`.

### Club (`/club`)

- **En el menú**, «Club», debajo de «Ingesta».
- **El título** «Club», y una sola ficha con tres partes:
- **«Escudo»** (`D-177`, `DW-63`):
  - **Dos muestras de la cabecera**, «En el modo oscuro» y «En el modo claro», con el escudo y el nombre corto; sin
    escudo, un hueco.
  - **«Poner escudo»** o **«Cambiar escudo»**, y **«Quitar»** si lo hay. **Se sube al elegirlo**, como la foto del
    jugador, y la cabecera cambia en el momento.
  - La ayuda: «PNG, JPEG o PDF, hasta 5 MB. Mejor con el fondo transparente; se reduce a 256 puntos.»
  - **Un PDF se convierte en el navegador** antes de subirlo: la primera página, sin fondo, sin el margen vacío y a
    256 puntos en el lado largo. El lector de PDF se descarga solo entonces.
- **«Nombre»**:
  - **«Nombre»** (hasta 120) y **«Nombre corto»** (hasta 40), cada uno con su ayuda («El completo», «El de la
    cabecera y la pestaña del navegador»). Vacío, «Escribe el nombre» o «Escribe el nombre corto», y no se guarda.
  - **«Así se verá»**, mientras se escribe, con lo que cambia marcado: el corto en la cabecera (con el escudo, en los
    dos modos), la pestaña («Club · Celtic»), la ficha del jugador («Con el Celtic Cadete A (su equipo)»), los
    refuerzos, la búsqueda de jugadores de otro equipo, los avisos al sincronizar y la ficha de una temporada no
    jugada; el largo, donde salen los partidos y la clasificación: la pestaña Resultados, la jornada y la clasificación, el acta y sus goles, y el directo («Celtic Castilla A»).
  - **«Guardar»** y **«Deshacer los cambios»**, encendidos solo si se ha tocado algo. Guardar manda solo lo que cambió
    (`updateClub`); al terminar, «✓ Guardado», y la cabecera y la pestaña cambian en el momento.
- **«De solo lectura»**: «Dirección» (la palabra del club en la dirección), «Federación» («Real Federación de Fútbol
  de Madrid (RFFM)») y «La federación publica» («clasificación por jornada, goleadores, plantillas»).

---

## 4. Decisiones antes de construir

*Revisadas una a una con el desarrollador (`R14.1`, del 2026-12-19 al 20), cada una sobre una maqueta en HTML
(fuera del repositorio) con los datos de la base de trabajo.* Lo que estaba decidido antes y se daba por bueno salvo
que una decisión lo cambiara (lo cambiaron la 1, la 4 y la 6): las pasadas se piden **de una competición cada vez**, de
la más reciente a la más antigua, 20 por defecto y como mucho 100 (`listIngestionRuns`, §5.3); **una pasada no se
corrige ni se borra**, solo se mira (`D-85`); un disparo deja **una fila por clase** —calendario, clasificación,
goleadores y actas— (`IngestionKind`); el estado de la competición («Al día», «Con fallos»…) lo calcula el servidor
y es **el peor de sus clases** (`D-89`); lo que la pasada dejó señalado (`skipped`) **no la hace fallida** (`D-83`);
y del club solo se cambian el nombre y el nombre corto, nunca su dirección ni su federación (`updateClub`).

### Decisión 1 · Todas las pasadas de la temporada, filtradas y paginadas (`D-174`, enmienda a `D-89`; `DW-58`)

**Qué hay que decidir.** El servidor daba las pasadas de una competición cada vez. En la base de trabajo hay 7
competiciones, 5 de la 2026/27 con entre 5 y 15 fallidas cada una, y 2 de la 2025/26 sin ninguna. Vista sobre una
maqueta en HTML (fuera del repositorio) con esos datos y las tres opciones.

| Opción | Veredicto |
|---|---|
| (a) Una pantalla: las competiciones arriba y, al elegir una, sus pasadas debajo | Descartada: elegir competición ya se hace en Equipos, y esta pantalla tiene que ser algo distinto |
| (b) Dos pantallas: la lista y las pasadas de cada competición | Descartada, por lo mismo |
| **(c) Todas las pasadas de la temporada, mezcladas** | **Elegida** (el desarrollador) |

**Decisión: (c)**, con lo que el desarrollador añadió al elegirla:

- **Filtro por estado**: «Fallidas» (**por defecto**), «Terminadas bien», «Pendientes» y «Todas». *La decisión 4 lo
  amplía: «Para revisar» (de entrada), «Con avisos».* Y **filtro por
  competición**, con las de la temporada y «Todas», con buscador y agrupadas por equipo: un club grande pasa de 80.
- **De la más nueva a la más antigua**, y pinchando «Cuándo», al revés; **la columna que manda el orden, marcada**.
- **Paginada**, por número de página. Se acepta que una pasada que entra mientras se mira la página 2 corra las filas
  un puesto: la ingesta corre tres noches por semana.
- **El orden lo pone el servidor, antes de paginar**, con un desempate fijo; la web nunca reordena una página suelta.

**Lo que cambia en el servidor** (`D-174`): `listIngestionRuns` pide la competición **o** la temporada, filtra por
desenlace, pagina con `page` y `perPage`, ordena por fecha con `?order=` y responde con el sobre `{ data, page,
perPage, total }`. Así la web hace **una petición por página**, sea cual sea el club: pedir competición a
competición no escala, porque las competiciones crecen con el tamaño del club. Por eso la rebanada tiene fase B (§5).

### Decisión 2 · Una fila corta, y el detalle al pinchar (`DW-59`)

**Qué hay que decidir.** Cada pasada trae su clase, cuándo empezó y acabó, cómo acabó, el motivo del fallo,
diecisiete contadores y lo que dejó señalado. No todo cabe ni todo interesa. Vista sobre la maqueta, con lo de la
decisión 1 ya puesto.

| Opción | Veredicto |
|---|---|
| (a) Lo justo: cuándo, equipo y competición, qué, cómo acabó y el motivo del fallo | Descartada: los contadores y lo señalado no se ven en ningún sitio |
| (b) Lo justo, más «Duración» y un resumen de lo hecho en la fila | Descartada: ensancha la tabla con datos que casi nunca interesan |
| **(c) Lo justo, y el detalle al pinchar la fila** | **Elegida** (el desarrollador) |

**Decisión: (c).** La fila lleva «Cuándo», «Equipo y competición» (el equipo arriba, la competición debajo en gris),
«Qué», «Cómo acabó» y «Motivo del fallo». Al pincharla se despliega la duración, lo que escribió (solo lo que no es
cero, en palabras) y lo que dejó señalado (decisión 4). Una pasada fallida no escribió nada, y el detalle lo dice así.

**Añadido por el desarrollador: «Copiar el detalle».** Un botón en el detalle que copia, en texto plano, todo lo de la
pasada (con su identificador, el texto técnico y todo lo señalado, sin recortes), para pegarlo en un correo.

### Decisión 3 · El motivo, en una frase y con qué hacer, sacado de una tabla (`D-175`; `DW-60`)

**Qué hay que decidir.** El servidor manda el motivo **como texto técnico**, pensado para quien programa:
`Application.FederationError.transportFailure(url: "https://www.rffm.es/competicion/calendario?…", reason: …)`. En la
base de trabajo hay tres clases: la federación no contesta a tiempo (28), no encuentra la competición (8) y un fallo
al guardar (3). Vista sobre la maqueta, que ya recortaba la paginación («1 2 3 … 23»).

| Opción | Veredicto |
|---|---|
| (a) El texto técnico, tal cual | Descartada: no dice qué ha pasado a quien no programa |
| (b) Una frase; el texto técnico, al pinchar | Descartada: cada clase pide algo distinto (esperar, repetir, avisar), y la frase sola no lo dice |
| **(c) Una frase y qué hacer; el texto técnico, al pinchar** | **Elegida** (el desarrollador) |

**Decisión: (c)**, y el desarrollador añadió **quién la escribe**:

- **La frase y el qué hacer los da el servidor, ya escritos**, no un código que la web traduzca: `errorMessage` y
  `errorAdvice` junto al `error` de siempre.
- **Salen de una tabla de patrones**: federación (o ninguna, para los fallos nuestros), una expresión regular sobre el
  texto técnico, la frase, el qué hacer y el orden en que se prueban. La rellena Claude con los casos de hoy y los
  que se ven en el código; no se esperan muchos más.
- **En la parte común de la base**, una para todos los clubs: los errores de la RFFM son los mismos para cualquiera.
- **Se busca al leer**, no al fallar: corregir una frase o añadir un patrón vale también para las pasadas antiguas.
- **Si nada encaja**, una frase genérica que pide pasar el texto técnico a quien mantiene la aplicación (y avisa de
  que falta una fila).
- *Ampliada por la decisión 4*: la columna pasa a llamarse «Motivo» y sirve también para los avisos, con el texto sin
  color.

### Decisión 4 · Los avisos: agrupados, separados de lo que se arregla solo, y un estado propio (`D-176`; `DW-61`)

**Qué hay que decidir.** Cómo se enseñan los trece motivos de `skipped` (un club con el nombre de otro, un partido
sin fecha, un acta que no se leyó…), que no son fallos pero sí cosas que mirar. En la base de trabajo salen cuatro, y
muy repetidos: el mismo club rival 30 o 34 veces en cada calendario del Senior A y del Cadete A; 26 partidos sin fecha
en uno del Infantil B. Vista sobre la maqueta.

| Opción | Veredicto |
|---|---|
| (a) En bruto: el código y el dato, uno por línea, hasta 8 | Descartada: el mismo club 8 veces seguidas, y en código |
| (b) Agrupado por motivo, en castellano y con cuántas veces; los datos distintos al pincharlo | Descartada: no separa lo que necesita a alguien de lo que no |
| **(c) Agrupado, y «⚠ Para mirar» aparte de «Se arregla solo en una pasada próxima» (plegado)** | **Elegida** (el desarrollador) |

**Decisión: (c)**, y lo que el desarrollador añadió al verla:

- **Un estado más, «Con avisos»**: terminada bien, pero con algo para mirar. Sin él, esas pasadas quedaban entre las
  396 «Terminadas bien» y había que abrirlas una a una. Las que solo traen «se arregla solo» siguen siendo
  «Terminadas bien». En la 2026/27: 18 con avisos (15 de ellas, el club repetido del Senior A y del Cadete A).
- **«Para revisar», de entrada**: fallidas y con avisos juntas (57). El filtro queda en **Para revisar · Fallidas ·
  Con avisos · Terminadas bien · Pendientes · Todas**.
- **Cada opción, un solo valor** en `?outcome=` (`review`, `failed`, `warning`, `succeeded`, `accepted`; sin nada,
  todas): que «Para revisar» son dos estados **solo lo sabe el servidor**; la web no traduce nada (el desarrollador).
- **La columna se llama «Motivo»** y en una pasada con avisos dice lo mismo que en una fallida: la frase, cuántas
  veces y qué hacer; si hay más de un motivo, el más repetido y «y N avisos más». **Su texto, sin color**: el color
  queda en «Cómo acabó» (el desarrollador).
- **Una sola tabla de mensajes para errores y avisos** (amplía `D-175`): la frase, el qué hacer y, en los avisos, el
  bloque. Las de la maqueta son borradores; se escriben en la fase B.

### Decisión 5 · Cada estado de la ingesta lleva a las pasadas de su competición (`DW-62`)

**Qué hay que decidir.** La portada y la ficha del equipo dicen, por competición, cómo va la ingesta («✓ Al día»,
«✕ Con fallos», «◷ Desactualizada», «○ Sin datos todavía», «↻ En marcha», y debajo «La anterior tuvo fallos»), y hoy
esa palabra no lleva a ningún sitio.

| Opción | Veredicto |
|---|---|
| (a) Solo el menú | Descartada: quien ve «Con fallos» tendría que ir al menú y buscar la competición |
| (b) Solo «Con fallos» es enlace, a «Para revisar» | Descartada: la web elegiría filtro según la palabra, y con la cola parada («Con fallos» de una pasada aún pendiente) la lista saldría vacía |
| **(c) Todas son enlace, a esa competición con «Todas»** | **Elegida** (el desarrollador: «con filtro por competición, es lo intuitivo») |

**Decisión: (c).** Cualquier estado, y «La anterior tuvo fallos», lleva a
`/ingesta?temporada=…&competicion=…&estado=todas`: siempre el mismo destino. Lo que falló sale arriba, porque «Con
fallos» quiere decir que la última pasada de alguna clase falló. **La portada no dice «Con avisos»**: su estado sigue
como en la R1 (`D-89`), y los avisos se miran en Ingesta.

### Decisión 6 · El nombre, el nombre corto y el escudo, este con lo de las fotos (`D-177`)

**Qué hay que decidir.** El servidor deja corregir el nombre (hasta 120) y el nombre corto (hasta 40), que es el de la
cabecera y la pestaña. **El escudo no**: tiene su columna (`crest_key`), pero no hay forma de subirlo y el servidor
devuelve su enlace vacío. La cabecera ya sabe pintarlo.

| Opción | Veredicto |
|---|---|
| (a) Nombre y nombre corto | Descartada: el escudo se puede hacer con lo que ya hay |
| **(b) Además, el escudo** | **Elegida** (el desarrollador), al recordar que **las fotos de los jugadores ya tienen su almacén** (`D-115`, con Supabase en la R16), su saneado (`D-116`) y su enlace firmado (`D-117`) |
| (c) Además, el escudo como una dirección de internet pegada | Descartada: la imagen viviría fuera, como el `photo_url` que descartó `D-35` |

**Decisión: (b)**, con lo de las fotos:

- **`PUT /club/crest` y `DELETE /club/crest`**, como los de la foto; `getClub` devuelve `crestUrl` firmado.
- **El mismo almacén**, en su carpeta: se muda a Supabase con las fotos.
- **El mismo saneado, con dos diferencias**: **se guarda como PNG** (un escudo suele tener el fondo transparente, y en
  JPEG saldría un recuadro sobre la cabecera) y **se reduce a 256 puntos** en el lado largo (sale pequeño en cada
  pantalla).
- Los escudos de los rivales, que trae la federación (`D-19`), quedan fuera.

### Decisión 7 · Un formulario directo, con la vista previa de los nombres y el escudo en PDF (`DW-63`)

**Qué hay que decidir.** Una pantalla con su formulario o una ventana, qué datos se enseñan de solo lectura y cómo se
refresca la cabecera al guardar. Vista sobre una maqueta con los datos del club y el escudo de verdad, en PDF.

| Opción | Veredicto |
|---|---|
| **(a) Formulario directo**: los dos nombres en cajas editables, «Guardar» y «Deshacer los cambios» encendidos solo si se ha tocado algo | **Elegida** (el desarrollador) |
| (b) Ficha y «Editar» en una ventana, como la del jugador | Descartada: la pantalla solo sirve para cambiar estas pocas cosas; la ventana añade un clic |

**Decisión: (a)**, con lo que el desarrollador añadió al verla:

- **El escudo, arriba**, se sube al elegirlo, como la foto del jugador («Poner escudo», «Cambiar escudo», «Quitar»).
  Se enseña **como quedará en la cabecera, en el modo oscuro y en el claro**, con su rótulo; sin el damero de la
  transparencia, que a un administrador de club le dice poco.
- **Admite PDF** (el escudo original suele serlo, y en Windows no hay forma fácil de pasarlo a PNG sin perder la
  transparencia): **la web lo convierte a PNG en el navegador** con pdf.js, que **solo se descarga al elegir un
  PDF**, sin fondo y **quitando el margen vacío** de la página. Probado con el escudo del club: 252 × 256 puntos, la
  transparencia intacta. El servidor sigue recibiendo PNG o JPEG (`D-177`).
- **«Así se verá»**: bajo los nombres, cada sitio donde sale cada uno, con lo que cambia marcado, antes de guardar.
  El corto: la cabecera (con el escudo, en los dos modos), la pestaña, la ficha del jugador («Con el Celtic Cadete
  A»), los refuerzos, la búsqueda de jugadores de otro equipo, los avisos al sincronizar y la ficha de una temporada
  que el equipo no jugó. El largo: donde salen los partidos y la clasificación, la pestaña Resultados, la jornada y la clasificación, el acta y sus goles, y el directo («Celtic
  Castilla A 2 – 1 …»). *(Corregido en `R14.3`: la maqueta decía también la portada, que enseña el del rival.)*
- **De solo lectura**: la dirección, la federación y lo que publica.
- **Al guardar**, la cabecera y la pestaña cambian en el momento.

---

## 5. Lo que le falta al servidor

**`updateClub` ya está servida** (desde F0); el escudo no (decisión 6). **`listIngestionRuns` también, pero solo por competición**, sin filtros ni
paginación; la decisión 1 la amplía (`D-174`):

| Qué | Operación | Paso |
|---|---|---|
| **La lista de pasadas por temporada**: la competición o la temporada, el filtro por desenlace, el orden por fecha con su desempate, la paginación y el sobre; y el índice por `started_at` que lo sirve sin competición | `listIngestionRuns` ⚠️ | por concretar |
| **El motivo en castellano** (`D-175`, `D-176`): una tabla de mensajes en la parte común, para errores (por patrón) y avisos (por motivo, con su bloque), rellena con los casos conocidos; `message` y `advice` en cada pasada y en cada señalado, buscados al leer | `listIngestionRuns` ⚠️ | por concretar |
| **El escudo del club** (`D-177`): `PUT` y `DELETE /club/crest`, el saneado a PNG de 256 puntos, su carpeta en el almacén de las fotos y `crestUrl` firmado en `getClub` | `uploadClubCrest`, `deleteClubCrest` 🆕; `getClub` ⚠️ | por concretar |
| **Los estados «Con avisos» y «Para revisar»** (`D-176`): `status` en cada pasada, y `?outcome=review\|failed\|warning\|succeeded\|accepted` filtrando en el servidor antes de paginar | `listIngestionRuns` ⚠️ | por concretar |

*El reparto en pasos, al cerrar `R14.3`, como en las rebanadas anteriores.*

---

## 6. Los escenarios

*(Escritos en `R14.3`, con la* skill *de escenarios, sobre la lista de casos que aprobó el desarrollador. Sus pasos
se definen con la web y se ponen en verde en la fase D.)*

| Fichero | Escenarios | Qué cubre |
|---|---|---|
| `ingesta.feature` (nuevo) | 25 (33 con los ejemplos) | La entrada del menú; abrir en «Para revisar»; otra temporada; sin pasadas que revisar. Los filtros: cada estado, una competición, sus grupos por equipo y su buscador. **El orden y las páginas, sobre el orden de toda la temporada** (más de 20 pasadas de dos competiciones intercaladas): la página 1 con ▼ y con ▲, la página 2, volver a la 1 al cambiar un filtro, y la dirección. La fila: sus columnas, «Cómo acabó» de cada clase (también la que solo dejó partidos sin fecha), el motivo de una fallida, el de una con avisos y el vacío. El detalle: de una fallida, de una terminada bien, los avisos bajo «⚠ Para mirar», lo que se arregla solo, aparte, y «Copiar el detalle». Los enlaces desde la portada y la ficha del equipo |
| `club.feature` (nuevo) | 14 (16 con los ejemplos) | La entrada del menú; lo que enseña y lo de solo lectura; los botones apagados sin cambios. Guardar el nombre corto (cabecera y pestaña) y el nombre (pestaña Resultados); los campos vacíos; «Deshacer los cambios»; «Así se verá», que marca cada nombre solo donde sale. El escudo: PNG, PDF (guardado como PNG transparente y sin margen), quitarlo, sus muestras y un fichero que no vale |

**El orden, a petición del desarrollador**: los escenarios comprueban el orden de **todas** las pasadas de la
temporada, no solo el de la página que se ve: con ▲, la página 1 tiene que traer las más antiguas, que con ▼ estaban
en la página 2. Así falla una web que ordene solo lo que ha recibido.

**Lo que no tiene escenario:** el filtro, el orden y la paginación del servidor en todas sus combinaciones, qué error
casa con qué frase, la frase genérica y que «Para revisar» junte dos estados (pruebas del servidor); los enlaces de
todos los estados de la ingesta, los contadores en palabras, los topes de los nombres y el recorte del PDF (pruebas de
piezas); los demás rechazos de la imagen (los de la foto, R6). **Supuestos, por fijar al construir:** las frases de
la tabla de mensajes se escriben en la fase B, así que los pasos las leen de la tabla; el portapapeles lo lee el
navegador de las pruebas con su permiso; y **la federación falsa aprende a publicar un partido sin fecha** (fase D),
para el aviso que se arregla solo.

---

## 7. Los pasos

*(Las fases B a D, apuntadas el 2026-12-21 al cerrar `R14.3`; se ajustan al abrir cada una. Una rama por fase, como
en la R9.)*

### A · Las decisiones y los escenarios

| Paso | Qué |
|---|---|
| `R14.1` | La revisión de las decisiones con el desarrollador, una a una |
| `R14.2` | Los documentos de lo decidido: la ficha de §3; en el LLD-B, la tabla que ordena el servidor (§3.6), el mapa (§6.1) y el escudo en la cabecera (§8.1); en el LLD del backend, el escudo y las pasadas por temporada (§5.1, §5.3) y la tabla de mensajes en la parte común (§6.3) |
| `R14.3` | Los escenarios |

### B · El servidor (`feature/r14-ingesta-club-1-server`)

*(Cada operación, a la tabla del README del backend en su paso. La rama, con el nombre que le dio el desarrollador
al abrirla.)*

| Paso | Qué |
|---|---|
| `R14.4` | **El catálogo del escudo**, solo documentos: `uploadClubCrest` y `deleteClubCrest` en `/club/crest`, con los códigos de la foto; `getClubCrestFile` en `/club-crests/{crestKey}`, el que sirve el fichero con la carpeta del disco; y `crestUrl` firmado en el club. **El de las pasadas va en `R14.6`** (cambiado al hacerlo): `listIngestionRuns` ya se genera, y cambiar su forma en el catálogo rompería el servidor hasta implementarla. El servidor compila y el censo sigue igual |
| `R14.5` | **La tabla de mensajes**, en ciclos TDD: la migración común de `public.ingestion_messages`, rellena con los errores conocidos (por patrón) y los 13 avisos (por motivo, con su bloque), probada contra Postgres; y la regla que busca la frase: el primer patrón que casa por orden, la federación o ninguna, y la frase genérica si no casa nada |
| `R14.6` | **Las pasadas por temporada**: primero **el catálogo** —`listIngestionRuns` con `seasonId`, `outcome` (`review`, `failed`, `warning`, `succeeded`, `accepted`), `order`, `page` y `perPage`, sin `limit`, y el sobre; `status`, `message` y `advice` en la pasada, y `message` y el bloque en cada señalado—; después, en ciclos TDD con pruebas de la API: el ámbito por competición o temporada, el filtro con `warning` y `review` (los avisos «para mirar», según la tabla), el orden por `startedAt` con el `id` de desempate y `?order=asc`, la paginación, el índice por `started_at`; `status`, `message` y `advice` buscados al leer. Se adaptan al sobre las pruebas del servidor y las dos ayudas de los escenarios (`club-data.ts`, `acta.ts`) |
| `R14.7` | **El escudo**, en ciclos TDD: el saneado a PNG de 256 puntos (escribir PNG, por primera vez), su carpeta en el almacén de las fotos, `PUT` y `DELETE /v1/club/crest`, el camino que lo sirve en local y `crestUrl` firmado en `getClub` y `updateClub` |
| `R14.8` | **El cierre de la fase B**: tests, mutación (su catálogo en `Tools/Mutate/Catalogs/R14-8.json`), censo en verde |
| `R14.8b` | **Borrar las pasadas de más de 5 semanas** (`D-178`), al terminar la ingesta de cada club |

### C · La web (`feature/r14-ingesta-club-backoffice-1`)

*(Cada paso se ve en el navegador antes del siguiente; sus escenarios siguen sin definir hasta la fase D.)*

| Paso | Qué |
|---|---|
| `R14.9` | **Ingesta, la tabla**: los tipos sacados otra vez del catálogo; «Ingesta» en el menú; `/ingesta` con el selector de temporada, los dos filtros (el de competición agrupado y con buscador), las seis columnas, «Cuándo» que pide el orden al servidor, la paginación recortada y todo en la dirección |
| `R14.10` | **Ingesta, el detalle y los enlaces**: desplegar la fila, lo escrito en palabras, los avisos agrupados en sus dos bloques, «Copiar el detalle»; y el estado de la ingesta como enlace en la portada y en la ficha del equipo |
| `R14.11` | **Club, los nombres**: «Club» en el menú; el formulario, «Así se verá», «Guardar» y «Deshacer los cambios», y la cabecera y la pestaña que cambian al guardar; de paso, el comentario de `App.vue` que pone mal el ejemplo de la pestaña |
| `R14.12` | **Club, el escudo**: subir y quitar, como la foto; las dos muestras; el PDF con pdf.js (`pdfjs-dist`, importado solo al elegir uno), sin fondo, sin margen y a 256 puntos |

### D · Los escenarios en verde y el cierre (`feature/r14-ingesta-club-tests-1`)

| Paso | Qué |
|---|---|
| `R14.13` | **`ingesta.feature` en verde**, con axe en los dos modos. La federación falsa aprende a publicar un partido sin fecha; el permiso del portapapeles. Un desajuste entre los escenarios y la web que salga al definir los pasos, se plantea aquí |
| `R14.14` | **`club.feature` en verde**, con axe en los dos modos; los dos escudos de prueba, PNG y PDF |
| `R14.15` | **El cierre**: la pasada entera, en segundo plano; el mapa de pantallas de 🚧 R14 a ✅ R14; la fila de la R14 en el plan del backoffice; `AGENTS.md`; el estado de este plan; y la descripción del PR |

---

## 8. Estado

| Paso | Estado | Lo que se hizo |
|---|---|---|
| **R14.1** | ✅ 2026-12-20 | Rama `feature/r14-ingesta-club-1` abierta y este plan en borrador. En el plan del backoffice, el mapa en ámbar con 🚧 R14. **Decisión 1**, sobre una maqueta con las tres opciones: todas las pasadas de la temporada, con filtros por estado («Fallidas» por defecto) y competición, ordenadas en el servidor y paginadas (`D-174`, enmienda a `D-89`; `DW-58`); una petición por página y el filtro de competición con buscador, porque un club grande pasa de 80 competiciones. **Decisión 2**: una fila corta y el detalle al pinchar (`DW-59`). **Decisión 3**: el motivo en una frase y con qué hacer, que el servidor saca de una tabla de patrones común a todos los clubs, buscada al leer (`D-175`; `DW-60`). **Decisión 4**: los avisos agrupados y separados de lo que se arregla solo; los estados «Con avisos» y «Para revisar» (de entrada), cada uno un solo valor que solo traduce el servidor; la columna «Motivo» también para los avisos, sin color; una tabla de mensajes para errores y avisos (`D-176`; `DW-61`). **Decisión 5**: cada estado de la ingesta, en la portada y en la ficha del equipo, lleva a Ingesta filtrada por su competición y con «Todas» (`DW-62`). **Decisión 6**: nombre, nombre corto y escudo; el escudo, con el almacén, el saneado y el enlace de las fotos, guardado en PNG de 256 puntos (`D-177`). **Decisión 7**: formulario directo con «Así se verá» para los dos nombres; el escudo, enseñado como en la cabecera en los dos modos, y admitiendo PDF, que la web pasa a PNG con pdf.js cargado solo al elegirlo (`DW-63`). **Las siete decisiones, cerradas** |
| **R14.2** | ✅ 2026-12-20 | **La ficha de §3**: Ingesta (filtros, tabla con sus seis columnas, paginación, el detalle desplegado con «Copiar el detalle», la dirección y los enlaces desde la portada) y Club (escudo con sus dos muestras y el PDF, los nombres con «Así se verá», lo de solo lectura). **LLD-B**: §3.6, la tabla paginada la ordena el servidor, con dos estados; §6.1, `/ingesta` y `/club` decididos; §8.1, la cabecera cambia al guardar en Club. **LLD del backend**: §5.1, `PUT` y `DELETE /v1/club/crest` y el `GET` de las pasadas por temporada, filtrado, paginado y con `status`, `message` y `advice`; §5.3, `IngestionRun` pasa a paginarse; §6.3, `public.ingestion_messages`, la segunda tabla común, con su copia en el tier dedicado |
| **R14.3** | ✅ 2026-12-21 | La lista de casos, aprobada, con un añadido del desarrollador: **el orden se comprueba sobre todas las pasadas de la temporada**, no sobre la página que se ve. `ingesta.feature`: 25 escenarios, 33 con los ejemplos; `club.feature`: 14, 16 con los ejemplos. Con `--dry-run`, **691 escenarios** (642 + 49 sin definir). Al escribirlos, **una corrección**: el nombre largo no sale en la portada (que enseña el del rival), sino en Resultados, la jornada y la clasificación, el acta y el directo; corregido en §3, la decisión 7 y `DW-63`. Las fases B a D, repartidas en §7 |
| **R14.4** | ✅ 2026-12-21 | En `feature/r14-ingesta-club-1-server`. **El catálogo del escudo** en `openapi.yaml`: `uploadClubCrest` y `deleteClubCrest` en `/club/crest` (los topes y los códigos de la foto: `NOT_AN_IMAGE`, `IMAGE_TOO_LARGE`, `UNSUPPORTED_IMAGE_TYPE`; guardado en PNG de 256 puntos, clave nueva en cada subida), y `getClubCrestFile` en `/club-crests/{crestKey}`, hermana de la de la foto; `crestUrl` dice que va firmado, y el `PATCH` de `/club` ya no deja el escudo «pendiente». **Cambio de reparto**: el catálogo de `listIngestionRuns` pasa a `R14.6`, con su implementación, porque ya se genera y cambiar su forma rompería el compilado. Ninguna operación nueva entra todavía en el filtro del generador: el servidor compila y el censo sigue en verde (los huecos, los sabidos) |
| **R14.5** | ✅ 2026-12-21 | **La regla, en el Dominio** (`IngestionMessageBook`): un error toma la fila de error de su federación o de ninguna cuyo patrón aparece en su texto técnico, manda la de orden más bajo, y un patrón mal escrito se salta; un aviso, la fila de su motivo (con el nombre del contrato, derivado: `duplicate_club_name`), la de su federación antes que la de todas; lo que no tiene fila, la frase genérica, y un aviso así va a «para mirar». Los patrones se guardan como texto ya comprobado: `Regex` no se puede compartir entre hilos. **La tabla**, `public.ingestion_messages`, en la migración común (`migrate`, detrás de `CreateTenants`), con sus `CHECK` derivados de los `enum`, el bloque solo en los avisos y una fila por clase, federación y clave; nace con **6 errores** (no contesta a tiempo, no se pudo hablar, contestó con un error, no encuentra la competición, mandó algo que no se entiende, fallo al guardar) y **los 13 avisos** (tres se arreglan solos), sin federación: `FederationError` es el mismo para todas. Su repositorio la lee por la base del plano de control. Tests: 10 de la regla, con **rojo visto** en 8 sobre un esqueleto que siempre daba la genérica; 5 contra Postgres (una fila por motivo, los bloques, los patrones válidos, cada error conocido con su frase, los `CHECK`), con **rojo visto** en 4 sobre una tabla vacía. **1611 → 1626**, todos en verde; censo en verde. README del backend: `migrate` crea ahora también la tabla de mensajes. **Al fusionar, `swift run Run migrate --yes`** en la base de trabajo |
| **R14.6** | ✅ 2026-12-21 | **El catálogo**: `listIngestionRuns` por `competitionId` o `seasonId`, con `outcome`, `order`, `page` y `perPage`, sin `limit`, y el sobre; `status`, `message` y `advice` en la pasada, y `message` y `block` en cada señalado; tres listas nuevas en el generador (`IngestionRunStatus`, `IngestionRunFilter`, `IngestionSkipBlock`). Fuera `INVALID_LIMIT`, que se quedó sin uso (del catálogo, del censo y de los mensajes de la web); la página fuera de rango es `BAD_REQUEST`, como en `listGoals`. **El Dominio**: el estado de una pasada (`warning` si algo de lo señalado es «para mirar»; un motivo sin fila también lo es), el motivo de la fila (el del error, o el del aviso «para mirar» más repetido) y qué deja pasar cada opción del filtro. **La consulta**, en el repositorio (`page`): el ámbito, el filtro (lo «para mirar» se busca dentro del documento `skipped`, con los motivos que pasa el caso de uso), **el orden por `started_at` y el `id` en los dos sentidos antes de cortar**, y `total` de la misma consulta; y su índice, `idx_ingestion_runs_started (started_at, id)`, en la migración 36ª. **El caso de uso** comprueba el ámbito (404 de la competición, o `unknownSeason`, el de la temporada que pone quien llama), lee la tabla común y la federación del club y pide la página; el handler, con la tabla común inyectada, valida página, UUID y ámbito (`MISSING_SCOPE`). El `POST` de una competición también devuelve el estado y las frases. Tests: 8 del estado en el Dominio, con **rojo visto** en 7; 5 de la página contra Postgres (9 casos), con **rojo visto** en las 5 —el primer rojo salió al montar los datos, por una pasada de clasificación sin jornada, y se rehízo—; 3 del caso de uso; y por HTTP, 6 nuevos y 9 adaptados al sobre, con **rojo visto** en los 16 sobre un handler que daba página vacía. **1626 → 1645**, todos en verde; censo en verde. Las dos ayudas de los escenarios leen el sobre (`perPage=100`); comprobado con un escenario de cada una. En la web, tipos, linter y 1090 pruebas de piezas en verde. README del backend: la fila de la operación y su ejemplo. **Al fusionar**: `swift run Run migrate --yes`, `swift run Run migrate-tenants` y relanzar el servidor |
| **R14.7** | ✅ 2026-12-21 | **El saneado del escudo** (`sanitizeCrest`, junto al de la foto): los mismos dos rechazos, y después a 256 puntos y en **PNG con su transparencia**; al reducir, la media de cada punto se pesa por su opacidad, para que el borde no salga con un cerco oscuro; un JPEG sale opaco. **La clave del fichero sabe de qué es** (`PhotoKey.Kind`): la foto, `<club>/<código>.jpg`; el escudo, `<club>/crests/<código>.png`; una que mezcla las dos formas no se lee, y el enlace va a `/v1/player-photos/` o a `/v1/club-crests/`, con la firma de la clave entera. **Los casos de uso** `UploadClubCrest` (sanea y guarda fuera de la transacción, apunta la clave, y borra el fichero de antes, o el nuevo si apuntar falla), `DeleteClubCrest` (idempotente) y `GetClubCrestFile`; `ClubRepository.saveCrest`, aparte del `save` del `PATCH`. **Por HTTP**, las tres operaciones en el filtro del generador, el 415 con su código como el de la foto, y `crestUrl` firmado en `getClub` y `updateClub`. Tests: 6 del saneado, 4 de la clave y el enlace, 5 de los casos de uso y 5 por HTTP, con **rojo visto** en todos sobre esqueletos (salvo, como se esperaba, el de las claves mezcladas, que pasa con un esqueleto que no lee ninguna). **1645 → 1665**, todos en verde; censo en verde. README del backend: la fila de las tres operaciones. **Al fusionar, relanzar el servidor**: los escudos van a la carpeta de las fotos, en `<club>/crests/` |
| **R14.8** | ✅ 2026-12-22 | **El cierre de la fase B.** Mutación **49/49** (`Tools/Mutate/Catalogs/R14-8.json`), en dos pasadas: en la primera, 40 cazadas de 48 y **8 supervivientes, los ocho por falta de prueba y ninguno por un fallo del código**; con las pruebas arregladas, se repitieron esos ocho, los otros tres del saneado y uno nuevo, y cayeron los 12. **Lo que faltaba**: el empate entre dos avisos igual de repetidos; el `id` de desempate en el orden ascendente (la prueba no llegaba a las dos pasadas de la misma hora); el fichero nuevo que se borra si apuntar la clave falla; `crestUrl` en la respuesta del `PATCH`; y **la prueba del cerco oscuro no probaba nada**: la línea entre lo transparente y lo opaco caía justo entre dos filas y ninguna se mezclaba. Ahora el corte cae en una fila impar, y lo transparente guarda por dentro negro o azul. **Las restricciones de la tabla de mensajes** se prueban ahora sobre una tabla recién creada por la migración, en una transacción que siempre se deshace: la de la base de pruebas se creó una vez, y un cambio en la migración no se notaba. Aparte, el comentario del orden de `list` vuelve a su función. **1665 → 1667**, todos en verde; censo en verde. README del backend al día |
| **R14.8b** | ✅ 2026-12-29 | **Fuera de lo planeado, a propuesta del desarrollador: las pasadas de más de 5 semanas se borran** (`D-178`). El registro crece en cada disparo (679 filas en 12 semanas en la base de trabajo) y no sirve para nada pasadas unas semanas. `DeleteOldIngestionRuns` borra las que empezaron hace más de 35 días, sin excepciones, también las pendientes; lo llama el comando `ingest` al terminar cada club, y si falla queda un aviso en el log sin estropear la ingesta. Tests: uno del plazo, uno del borrado contra Postgres y uno del comando, con **rojo visto** en los tres; mutación **6/6** (`Tools/Mutate/Catalogs/R14-8b.json`). **1667 → 1670**, todos en verde; censo en verde. **Para la fase C**: la pantalla dice que solo guarda las últimas 5 semanas, porque una temporada pasada sale vacía |
| **R14.9** | ✅ 2026-12-29 | En `feature/r14-ingesta-club-backoffice-1`. Antes, en su propio commit, fuera los tres `import` públicos de más que avisaba el compilador del servidor. **La pantalla** `/ingesta` (`screens/ingestion/`) y su entrada en el menú: el selector de temporada, «Estado» (los nombres, del catálogo) y «Competición» (agrupado por equipo, con un buscador que mira también el equipo), la tabla, «Cuándo» con sus dos sentidos pedidos al servidor, la paginación recortada, y todo en la dirección. Al abrir, los equipos, las competiciones y la primera página, a la vez; al cambiar un filtro, el orden o la página, solo las pasadas, con la tabla de antes a la vista para no perder el foco. **Dice que solo guarda las últimas 5 semanas** (`D-178`). **Decidido al hacerlo**: cambiar de temporada suelta la competición elegida; una página que ya no existe lleva a la última que hay; una competición de otra temporada se dice, con un enlace a todas; «y N avisos más» cuenta solo los «para mirar»; y la fecha va sin coma, como en el resto de la web. **La columna ▸ pasa a R14.10**, con el detalle que abre. **Lo que salió en el navegador**: el buscador no recibía el foco al abrir el desplegable; el campo se quedaba en blanco mientras se buscaba; y en una pantalla estrecha el motivo se aplastaba. Tests: 49 nuevos de la pantalla y uno de la ruta, escritos después del código, así que el **rojo** se comprobó estropeándolo a mano: 19 roturas, 17 cazadas a la primera; de las otras dos, una prueba miraba demasiado pronto (arreglada) y la otra señaló una comprobación que sobraba (quitada). **1140** pruebas de piezas, tipos y linter en verde. Visto en el navegador con la base de trabajo (619 pasadas), en claro, en oscuro y estrecho |
| **R14.10** | ✅ 2026-12-29 | **El detalle** (`detail.ts`, `RunDetail.vue`): se abre pinchando la fila o, con el teclado, el botón ▸; pueden estar varias abiertas. El texto técnico, la duración, lo escrito en palabras (los 17 contadores, con uno y con varios), y lo señalado en sus dos bloques, cada motivo con sus datos distintos y cuántas veces. **«Copiar el detalle»** copia el texto entero y dice «✓ Copiado», o que el navegador no lo permite y que se seleccione con el ratón. **Los enlaces** (`DW-62`): la palabra del estado y «La anterior tuvo fallos», en la portada y en la ficha del equipo, llevan a Ingesta con su competición y «Todas». **Decidido al hacerlo**: una pendiente dice «Todavía no ha acabado» y «Todavía nada: no ha acabado»; una de menos de un segundo, «Menos de 1 s». Tests primero: 25 nuevos y uno ampliado, con **rojo visto** en los 26 sobre un esqueleto vacío. **1165** pruebas de piezas, tipos y linter en verde; y los 57 escenarios de la portada, la tabla, el refresco, las acciones, la ficha y el marco, con axe, también. Visto en el navegador en claro y en oscuro; ahí salió que la flecha era diminuta |
| **R14.11** | ✅ 2026-12-29 | **Club, los nombres** (`screens/club/`): «Club» en el menú; los dos nombres en campos siempre editables, con su ayuda y su asterisco; «Guardar», que manda solo lo que cambió, y «Deshacer los cambios», apagados si no hay nada que guardar; **«Así se verá»**, siete sitios con el nombre corto y una fila con el largo, con lo que cambia marcado; y lo de solo lectura. Al guardar, el club nuevo queda en el sitio común de la web (`club.ts`), y la cabecera y la pestaña cambian solas. **Decidido al hacerlo**: los espacios de los lados no cuentan como cambio; un nombre vacío se ve como «…» en las muestras; al apagarse los botones, el foco va al primer campo; las muestras de la cabecera usan los colores de cada modo, se esté en el que se esté; y preguntar al salir con cambios pasa a una pieza común (`leaving.ts`), que de momento usa solo Club. De paso, corregido el comentario de `App.vue`. Tests primero: 25 nuevos y uno ampliado, con **rojo visto** en 24 sobre un esqueleto vacío; los otros dos ya pasaban, por lo que el marco hacía antes y porque sin cambios no hay nada que mandar. **1190** pruebas de piezas, tipos y linter en verde; y los 37 escenarios del marco, el club que falla, el humo y Competiciones, con axe. Aparte, con dos escenarios de usar y tirar: guardar de verdad contra el servidor de pruebas y recargar, y la pantalla con un campo vacío y marcas, con axe en los dos modos |
| **R14.12** | ✅ 2026-12-29 | **Club, el escudo** (`ClubCrest.vue`, `crest.ts`, `pdfCrest.ts`), arriba del todo: las dos muestras de la cabecera, con un hueco si no hay escudo; «Poner escudo» o «Cambiar escudo», que guarda al elegir, y «Quitar»; la cabecera cambia en el momento. **El PDF** se convierte con pdf.js (`pdfjs-dist`, en su versión para navegadores que no son de este año), que se descarga solo al elegir uno: se busca el dibujo en la primera página, y se vuelve a pintar solo ese trozo ya a 256 puntos, para que salga nítido. **Los motivos** cuando no se puede: no es PNG, JPEG o PDF; pesa más de 5 MB; el PDF no se puede leer, tiene contraseña o su primera página está en blanco; el lector no se ha podido descargar; y los del servidor, como en la foto. **Decidido al hacerlo**: los 5 MB valen también para el PDF, aunque al servidor le llegue ya convertido; mientras se guarda, «Guardando el escudo…»; al quitarlo, el foco pasa a «Poner escudo». Tests primero: 32 nuevos, con **rojo visto** en 29 sobre esqueletos; los otros tres ya pasaban, porque el esqueleto entregaba la imagen tal cual y no encontraba dibujo. **1222** pruebas de piezas, tipos y linter en verde; y los 37 escenarios del marco, el club que falla, el humo y Competiciones, con axe. Aparte, con dos escenarios de usar y tirar contra el servidor de pruebas: el escudo del club, en PDF, guardado como PNG de 251 × 256, transparente y sin margen, puesto, quitado y vuelto a poner; y cuatro ficheros que no valen. **Visto**: en modo oscuro el escudo del club se lee mal, porque su blanco es transparente (lo que asumía `DW-63`) |
| **R14.13** | ✅ 2026-12-29 | En `feature/r14-ingesta-club-tests-1`. **`ingesta.feature` en verde**: 33 escenarios con sus ejemplos, con axe en los dos modos (`steps/ingesta.steps.ts`, `support/ingesta.ts`). Las pasadas las hace cada escenario con la ingesta de verdad y las apunta en el orden en que las lanza; con eso se compara el orden de toda la temporada, sin preguntárselo a la operación que usa la pantalla. De la base solo se lee: el registro y la tabla de mensajes. **La federación falsa** sabe publicar un partido sin fecha (`undated`), y el permiso del portapapeles se da en el paso que pulsa «Copiar el detalle». **Los escenarios y la web casan**: ningún paso ha cambiado de texto. **Dos fallos de contraste de la web, destapados por axe**, en su propio commit: con el ratón encima de una fila de Ingesta o de Competiciones, el gris (4,34) y el rojo (4,41) no llegaban al 4,5; y la opción elegida de las listas desplegables, en claro, se quedaba en 3,98 (ahora, el 800 del verde, 5,9). **Decidido al hacerlo**: los dos escenarios de la lista del filtro la cierran al acabar, porque PrimeVue pone en la lista abierta dos marcas invisibles que axe da por fallo; con la lista abierta, eso era lo único que quedaba. **Comprobado que los escenarios fallan** con cuatro averías a propósito en la web (ordenar solo la página, no mandar la competición, otro «qué hacer» y copiar sin los datos de los avisos): cinco rojos, los que tocaban. En verde, 132 escenarios (Ingesta y las seis pantallas que comparten lo tocado) y **1224** pruebas de piezas, tipos y linter |
| **R14.14** | ✅ 2026-12-29 | **`club.feature` en verde**: 16 escenarios con sus ejemplos, con axe en los dos modos (`steps/datos-club.steps.ts`, `support/crests.ts`; `club.steps.ts` ya era el del club que falla). **Los dos escudos de prueba**, `escudo.png` y `escudo.pdf`: un rombo de un color, distinto en cada uno, sobre fondo transparente; el del PDF, pequeño en una página con mucho margen. El escudo guardado se mira por dentro: que sea un PNG, el color del centro, las esquinas transparentes y sin margen. **Un desajuste entre el escenario y la web**: «Así se verá» marca siete sitios del nombre corto y el escenario nombraba seis; faltaba la ficha de un equipo en una temporada que no jugó, y se ha añadido a su lista. **Comprobado que los escenarios fallan** con seis averías a propósito en la web: siete rojos, los que tocaban. **Encontrado al pasar los de alrededor**, en su propio commit: el escenario del alta con un nombre de más de 120 letras fallaba siempre, y no por esta rama; desde la auditoría (`0459026`, 2026-12-08) el servidor rechaza también esa búsqueda, y el paso esperaba una lista que ya no se abre. La web lo hace bien; se ha corregido el paso. En verde, los escenarios de Club y los de otras seis pantallas (101 en total, con ese ya corregido y pasado aparte), **1224** pruebas de piezas, tipos y linter |
| **R14.15** | ✅ 2026-12-29 | **El cierre.** **La pasada entera**: 691 escenarios en 27 minutos, 690 en verde y uno en rojo, que no era de esta rebanada: la hoja del gol del directo cambió su botón «＋ Comentario» por «💬 Comentario» (`ada0e5f`, 2026-12-07) y el paso buscaba el texto de antes. Corregido el paso, en su propio commit, y `directo.feature` repetido entero, 20 en verde; la pasada entera no se ha repetido después. **Los documentos**: Ingesta y Club, en verde en el mapa de pantallas, y la fila de la R14 en el plan del backoffice; `AGENTS.md`. **Al cierre**: 1670 tests en el servidor, 1224 pruebas de piezas y 691 escenarios |
