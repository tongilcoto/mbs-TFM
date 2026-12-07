# Plan de desarrollo R10 · Estadísticas

> Rebanada 10 del [plan de desarrollo del backoffice](./Plan%20de%20desarrollo%20backoffice-001.md) (§4). Como las
> rebanadas [1](./Plan%20de%20desarrollo%20R1%20Portada%20base-001.md) a
> [9](./Plan%20de%20desarrollo%20R9%20Competiciones-001.md), toca la web y el servidor, y lo que se haga en el
> servidor se apunta **solo aquí**.
>
> Parte de: el [LLD del backoffice](./Backoffice%20LLD-001.md) y su
> [anexo de decisiones](./Backoffice%20LLD-Anexo-Decisiones-Disenho-001.md) (`DW-28`, la sanción en partidos y la
> vuelta que saca la web del calendario); el [LLD del backend](./API_y_BBDD%20LLD-001.md) y su
> [bitácora de decisiones](./API_y_BBDD%20LLD-Anexo-Decisiones-Disenho-001.md) (`D-10`, los tramos y el reinicio del
> ciclo; `D-11`, la zona del gol; `D-45`, la segunda amarilla; `D-48`, los goleadores de la liga; `D-51`, los tramos
> valen hacia atrás); el boceto 4 (`docs/design-assets/mobile/4-Team-Statistics.png`); y la
> [R9](./Plan%20de%20desarrollo%20R9%20Competiciones-001.md), cerrada el 2026-12-03: **1413 tests** en el backend y,
> en la web, **887 pruebas de piezas y 551 escenarios**.
>
> **Convención de remisiones**, la de siempre: `LLD-B §x` y `DW-nn` son el LLD de la web y su anexo; `LLD §x` y
> `D-nn`, el LLD del backend y su bitácora.
>
> **Este fichero es plan y registro a la vez.** Un paso sin su renglón de estado no está hecho.
>
> **Estado del documento: CERRADA el 2026-12-06.** Fases A y B (`R10.1` a `R10.11`, 2026-12-05) en
> `feature/r10-estadisticas-backend-1`; la web, fase C (`R10.12` a `R10.17`, con la subfase `R10.13b`–`d` y
> `R10.14b`), en `feature/r10-estadisticas-backoffice-1` (PR #68); y los escenarios en verde, fase D (`R10.18` a
> `R10.23`), en `feature/r10-estadisticas-tests-1`. Al cerrar: **984 pruebas de piezas y 612 escenarios** en la web.
> Queda la fase E, la web de la mini-fase [Duraciones del partido](./Plan%20de%20desarrollo%20Duraciones%20del%20partido-001.md).

---

## 1. Objetivo

**Dos cosas, que comparten la misma cuenta de tarjetas:**

1. **Las cifras.** La pestaña Estadísticas de la ficha del equipo (boceto 4), y las cifras de cada jugador en la
   Plantilla y en su ficha: goles, tarjetas, minutos y amarillas pendientes de sanción.
2. **La sanción automática a partir de las tarjetas del acta** (pedida en `R9.5`, commit `c9076f7`): al cargar un
   acta o apuntar una tarjeta, si el jugador llega a un umbral de los tramos de su competición (R9) o ve una roja, la
   web avisa y el club la apunta con un clic (decisión 9). Hoy se apunta a mano (R8).

**Qué valor le ve el desarrollador a cada parte** se pregunta lo primero (decisión 1): en la R9, recortar al ver
la decisión 2 dejó la rebanada en tres días.

---

## 2. Qué se tiene al terminar

| Qué | Dónde se describe |
|---|---|
| **La pestaña Estadísticas** de la ficha del equipo: goleadores del equipo y de la liga, rendimiento y el desglose de goles marcados y encajados, en dibujo | §3 · decisiones 1 a 3 |
| **Las cifras de cada jugador en la Plantilla**: nueve columnas nuevas, con «Sanción a» y el ⚠ del suplente que marca | §3 · decisión 4 |
| **Las cifras y los goles del jugador en su ficha**: el total y por equipo, y tres secciones de goles | §3 · decisión 7 |
| **En la ventana del gol del acta**: «Nuestro portero» en los goles del rival, y «En propia puerta» aparte del tipo de jugada | §3 · decisiones 5 y 8 |
| **El aviso de sanción y el botón «Apuntar sanción»**, en el acta y en la ficha del jugador, y las marcas ⚠ de una sanción que ya no cuadra | §3 · decisiones 9 a 12 |
| **Los dibujos en ficheros SVG**, en su carpeta y con su README | decisión 6 |
| En el servidor, **seis operaciones nuevas o por servir** y tres cambios en el gol y la ausencia | §5 |

**Lo que no trae:**

- **Los minutos ni el cambio del suplente**: la carga del acta sigue sin calcularlos (`D-132`); la R10 solo avisa con
  el ⚠.
- **El portero sacado del acta**: el dato está en la RFFM, pero la carga deja «Nuestro portero» vacío (decisión 5).
- **Una sanción que se apunte sola**: siempre con el clic del club (decisión 9).
- **Los dibujos definitivos**: los de la R10 son provisionales y se cambian sustituyendo su fichero (decisión 6).

---

## 3. La ficha de las pantallas

*(Escrita al cerrar `R10.1`, con las decisiones de §4; en `R10.2` se repasa con los documentos. Las palabras de la
pantalla, entre comillas, son las de las maquetas: se fijan al construir.)*

### Estadísticas (`/temporadas/:temporada/equipos/:id/estadisticas`)

Una pestaña más de la ficha del equipo, entre «Resultados» y «Plantilla». Todo es de la temporada y de la competición
del equipo. De arriba abajo:

- **Dos columnas** (una sola en pantallas estrechas):
  - **«Equipo»**: los 3 goleadores del equipo, contados de las actas, con sus goles y «Prom.: 0,50 goles por partido ·
    10 jugados» (solo los partidos con «Jugado», `D-132`).
  - **«Liga»**: los 3 primeros de la federación, con el puesto (los empates lo comparten), el nombre y el equipo; y,
    en ámbar, el mejor goleador del equipo con su puesto en la liga. Si la federación no publica goleadores, el
    recuadro no sale (`D-48`).
- **«Rendimiento»**: una tabla con Total, En casa y Fuera; las columnas J, G, E, P, GF, GC y Pts; y la racha de los 5
  últimos, en círculos (G verde, E gris, P rojo), el más reciente a la izquierda.
- **«Goles marcados»** y **«Goles encajados»**, cada uno a todo el ancho (decisión 2):
  - La cabecera, con «Completados: 3 de 13» y su barra; si hay goles en propia puerta, «(3 en propia puerta)».
  - **Fila 1**: el dibujo del área, con las cifras por zona, el punto de penalti, la portería partida en tres, los
    banderines de córner y los tres iconos por lado (tras falta, falta directa, jugada); a su derecha, las cifras en
    texto (zona, jugada, lado del ataque, lado del remate y «Con asistencia: 2 de 3»), con «(N pp)» donde haya goles
    en propia puerta.
  - **Fila 2**: la figura del jugador (cabeza, pies, «Otra»); a su derecha, la parte del cuerpo en texto.
  - Más goles, color más intenso (verde en los marcados, rojo en los encajados; gris sin goles). Izquierda y derecha,
    vistas desde el equipo que ataca.
- **Sin partidos jugados**: un texto que lo dice, en vez de los bloques vacíos.

### Plantilla: las cifras de cada jugador

Nueve columnas detrás de las de hoy, solo con los partidos de este equipo (los refuerzos siguen en su sección, R7):

| Columna | Qué dice | Ejemplo |
|---|---|---|
| Jugados | Partidos con «Jugado» | «10» |
| Sin min. | Partidos con «Convocado sin minutos», en gris | «5» |
| Goles | Sus goles, sin los de propia puerta; con ⚠ si alguno fue en un partido «Sin min.» | «2 ⚠» |
| En propia | Sus goles en propia puerta | «0» |
| Encajados | Los goles del rival en los que fue «Nuestro portero» (también los de propia puerta) | «0» |
| Asist. | Sus asistencias | «1» |
| Amarillas (icono) | Sus amarillas en la competición (las de una doble amarilla no cuentan, `D-45`) | «4» |
| Rojas (icono) | Rojas directas y dobles amarillas | «0» |
| Sanción a | Las amarillas que le faltan para el final del tramo, solo si son 1 o 2 | «1 amarilla», en ámbar |

- **El ⚠, al pasar el ratón**: en qué partidos (fecha y rival de cada uno; puede ser más de uno) marcó figurando
  «Convocado sin minutos», y que se corrijan en el acta.
- La tabla se desplaza de lado en pantallas estrechas.

### Ficha del jugador: sus cifras

Entre los datos y las ausencias:

- **«Total de la temporada»** solo si jugó con más de un equipo; debajo, una sección por equipo («Con el Cadete B (su
  equipo)», «Con el Cadete A (de refuerzo)»). Con uno solo, una sección.
- **Cada sección, en recuadros**: jugados, sin minutos, minutos («apuntados en 1 de 10 partidos»), goles (con su
  media), en propia, encajados («—» si nunca fue portero), asistencias, amarillas, rojas y «Sanción a» (si no dice
  nada, por qué: «su competición no tiene tramos», «le faltan 3»).
- **Sus goles, en tres secciones**: «Goles marcados», «Goles encajados» y «Goles en propia puerta», cada una con el área,
  la figura y sus cifras, como en la pestaña Estadísticas, y con los goles de todos sus equipos. Una sección sin goles
  dice solo «Ninguno».
- **El aviso de sanción**, arriba de las cifras, si le toca (ver más abajo).
- **En sus ausencias**, junto a una sanción ligada a una tarjeta: «⚠ La tarjeta que la provocó ya no está» o «⚠ Con
  los tramos de ahora, esta tarjeta ya no lleva sanción», si es el caso.

### Acta del partido: el gol y el aviso de sanción

- **En la ventana del gol**:
  - **«En propia puerta»**, una casilla aparte: marcarla ya no esconde «Tipo de jugada», que se apunta siempre (la
    jugada del rival, en un gol en propia puerta).
  - **«Nuestro portero»**, solo en los goles del rival: un desplegable, opcional y vacío al abrir, con todos los
    jugadores del equipo que jugaron el partido.
- **El aviso de sanción**, en la parte de las tarjetas, por cada jugador al que le toca y aún no la tiene apuntada:
  - «Le toca sanción: 1 partido (5.ª amarilla)», «Le toca sanción por doble amarilla» o «Le toca sanción por roja
    directa».
  - Al lado, **«Apuntar sanción»**: abre el formulario de ausencia (R8) rellenado con el tipo «Sanción», desde el día
    siguiente al partido, **1 partido** y la vuelta sacada del calendario (`DW-28`). El club lo cambia si hace falta
    (con una roja directa, lo que diga el comité) y guarda. La ausencia queda ligada a la tarjeta y el aviso
    desaparece.
  - Las amarillas se cuentan en toda la temporada y la competición, con los tramos de hoy (`D-51`); pasado el último
    tramo, se repite su anchura (decisión 12). Sin tramos, no hay aviso por amarillas; por rojas, siempre.

---

## 4. Decisiones antes de construir

*Se revisan una a una con el desarrollador (`R10.1`), cada una con lo que haga falta para verla.* Lo que ya está
decidido y se da por bueno salvo que una decisión lo cambie: los tramos son por competición, y una competición sin
tramos no sanciona por acumulación; la sanción llega al alcanzar el final de un tramo, y las amarillas pendientes son
lo que falta para el siguiente (`D-10`); las rojas sancionan directamente (`D-10`), y la segunda amarilla del partido
es una roja (`D-45`); cambiar los tramos vale hacia atrás, para toda la temporada (`D-51`); la sanción se apunta en
partidos y la web saca la vuelta del calendario (`DW-28`); la zona del gol es una de tres, o ninguna (`D-11`); y si la
federación no publica goleadores, esa sección no sale (`D-48`).

### Decisión 1 · Qué entra en la rebanada

**Qué hay que decidir.** La fila 10 del plan del backoffice junta seis piezas. Cuáles valen la pena ahora, y cuáles
se recortan o se van a otra rebanada.

**Lo que dice la base de trabajo** (2026-12-03): 759 partidos jugados; 206 goles, todos del acta, 88 de jugadores del
club; **solo 6 con la zona, la parte del cuerpo y el lado, y 2 con asistencia** (el acta de la RFFM no los trae: son
los que se completaron a mano); 73 tarjetas del club (65 amarillas, 5 rojas directas, 3 por segunda amarilla), todas
del acta; el que más amarillas lleva, 5; 1018 filas de goleadores de la liga; y tramos puestos en una competición.

Las seis piezas: **A**, los goleadores del equipo; **B**, los goleadores de la liga; **C**, el rendimiento total, en
casa y fuera; **D**, el desglose de goles marcados y recibidos; **E**, las cifras de cada jugador en la Plantilla y en
su ficha; y **F**, la sanción automática.

**La propuesta** era recortar la **D**: con 6 de 206 goles completados, saldría llena de ceros.

**Decidido: entran las seis.** El desarrollador: la D «es la joya de la corona»; lo demás ya lo da la RFFM, y lo que
solo tiene el club es cómo fue cada gol. Que hoy esté casi vacía no la quita: la pantalla tiene que decir cuántos goles
están completados (decisión 2), y lo que la llena es apuntarlos en el acta (R7).

### Decisión 2 · El desglose de goles, en dibujo y a lo ancho

**Qué había que decidir.** De cada gol, el acta guarda seis cosas (R7): la zona (`D-11`), la parte del cuerpo, el
tipo de jugada, el lado del ataque, el lado del disparo y si hubo asistencia. El boceto enseña siete cifras sueltas
que mezclan algunas (pie, cabeza, penalti, área pequeña, fuera del área, con asistencia), y la mayoría de los goles no
tienen ninguna: en el equipo de la maqueta, 3 de 13 marcados y 3 de 37 recibidos.

**Opciones vistas** (maquetas en HTML, fuera del repositorio, con ese equipo): **A**, como el boceto, siete cifras;
**B**, por apartados, una lista con todo. El desarrollador eligió la **A**, pero **a lo ancho y en dibujo**: «es de
visualización».

**Decidido.** Un bloque para los **goles marcados** y otro para los **goles encajados**, cada uno a todo el ancho, en
dos filas, con el dibujo a la izquierda y sus cifras en texto a la derecha. *(Primero se vieron siete casillas y unas
flechas debajo del área; el desarrollador pidió el dibujo y el texto lado a lado, y los iconos de cada jugada.)*

- **Arriba, cuántos están completados**: «Completados: 3 de 13», con su barra. Todas las cifras del bloque cuentan
  solo los completados.
- **Fila 1 · el área.** El dibujo: la cifra dentro del área pequeña, del área grande, en el punto de penalti y fuera
  del área (los penaltis, solo en el punto: la cifra del área grande los deja fuera, y así nada se cuenta dos
  veces; *añadido al ver la maqueta*); la portería, partida en tres (izquierda, centro, derecha), con el lado del remate; en cada esquina de arriba, un
  banderín con los goles tras córner de ese lado; y a cada lado (izquierda, centro y derecha, según el lado del
  ataque), tres iconos con su cifra: **tras falta** (el punto de la falta y un centro curvo al área), **falta
  directa** (el punto y un tiro recto a portería) y **jugada** (un regate y la flecha a portería). Debajo, el total
  por lado del ataque. Un gol sin lado del ataque no se pinta en el área: sale en las cifras. Las cifras: zona («Área pequeña», «Área grande», «Penalti», «Fuera del área»; el
  área grande, sin los penaltis, aunque no lo diga), jugada (las seis: juego abierto, falta directa, tras falta, tras córner, penalti, en propia puerta), lado del ataque, lado
  del remate, y la barra «Con asistencia: 2 de 3».
- **Fila 2 · el jugador.** Una figura con la cabeza, cada pie y el tronco («Otra»); sus cifras, la parte del cuerpo.
- **Más goles, color más intenso**: verde en los marcados y rojo en los encajados; sin goles, gris. El campo, gris
  oscuro, para no confundir el verde del césped con el de los goles; las cifras, en blanco con borde oscuro.
- **Izquierda y derecha, siempre vistas desde el equipo que ataca**, también en los encajados.
- **Los goles en propia puerta, dentro, y entre paréntesis si los hay**: los nuestros van en los encajados y los del
  rival en los marcados, contados como los demás; el título lo dice («Completados: 30 de 37 (3 en propia puerta)»), y
  cada cifra de la derecha que los tenga, también («Área grande: 12 (2 pp)»). *(Idea del desarrollador al ver la
  decisión 7, en vez de una nota aparte o de tres números por cifra.)* Por eso «En propia puerta» deja de ser una de
  las jugadas de la lista (decisión 8).
- **Las zonas, con los nombres que se usan en España** *(pedido por el desarrollador al revisar los casos de `R10.3`)*:
  «Área pequeña» y «Área grande», en vez de «Área chica» y «Área de penalti», también en la ventana del gol (R7), en
  un commit aparte en la fase C. «Área grande», sin «(sin penaltis)». Los valores del catálogo no cambian.
- **Los iconos de la maqueta son provisionales**: se mejorarán, y por eso se dibujan de forma que se puedan cambiar
  sin tocar el código (decisión 6).

### Decisión 3 · El resto de la pestaña: goleadores y rendimiento

**Qué había que decidir.** Los otros tres bloques del boceto 4, y su orden. Vistos en una maqueta de la pestaña
entera, con el mismo equipo (10 partidos jugados; sus goles en las actas, 13, los mismos que publica la RFFM).

**Decidido**, como se propuso:

- **El orden**: los goleadores del equipo y los de la liga, en dos columnas; el rendimiento; y el desglose
  (decisión 2), a lo ancho.
- **Goleadores del equipo**: los 3 primeros, contados de las actas, con su media: goles entre partidos jugados (los
  del acta en que consta «Jugado»; los de «Convocado sin minutos» no cuentan, `D-132`).
- **Goleadores de la liga**: los 3 primeros de la federación, con el puesto (los empates lo comparten) y el equipo; y
  debajo, en ámbar, **el mejor goleador del equipo con su puesto en la liga**, que el boceto no trae (si no, el equipo
  casi nunca sale). Si la federación no publica goleadores, el recuadro no sale (`D-48`). *(Al preparar `R10.7`:
  el mejor del equipo se reconoce en el ranking por un puerto del conector de cada federación, que sabe identificar al
  jugador; la RFFM, por su código. `D-157`, pedido por el desarrollador.)*
- **Rendimiento**: Total, En casa y Fuera, con J, G, E, P, GF, GC y Pts, y la racha de los 5 últimos (G, E, P en
  círculos de color, el más reciente a la izquierda), sacado de los resultados. *(Al revisar `R10.8`, el
  desarrollador: la racha ya existe en otras pantallas, así que **el mismo modelo y la misma pieza** que la
  clasificación y la portada, cada cuadro con su jornada; aquí, además, en casa y fuera. En la total, el descanso
  cuenta como una jornada más, `D-114`.)*

### Decisión 4 · Las cifras de cada jugador en la Plantilla

**Qué había que decidir.** Qué columnas suma la tabla de la Plantilla (hoy: foto, dorsal, nombre, demarcación,
disponibilidad y año de nacimiento). Encontrado al prepararla, en la base de trabajo: **de 570 partidos con «Jugado»,
solo 10 tienen los minutos** (la carga del acta no los calcula, `D-132`); y **18 de los 88 goles del club los marcó un
jugador que en ese partido figura como «Convocado sin minutos»**: salió del banquillo, pero el acta no trae el cambio.

**Decidido** (con la decisión 5, que añadió dos columnas):

- **Nueve columnas nuevas**, detrás de las que hay: «Jugados» y «Sin min.» (los partidos con «Jugado» y los de
  «Convocado sin minutos», aparte, como anunciaba `D-132`), «Goles», «En propia», «Encajados», «Asist.», amarillas,
  rojas y «Sanción a». **Solo los partidos con este equipo**: los refuerzos ya tienen su sección (R7).
- **Los minutos no van en la Plantilla**: casi nadie los tiene. Van en la ficha del jugador (por decidir).
- **«Sanción a»**: las amarillas que le faltan para acabar el tramo, **solo cuando son 1 o 2** («1 amarilla», en ámbar;
  «2 amarillas»). Si faltan más, o la competición no tiene tramos, vacía. *(Se propuso «Sanción», con «Sin tramos» en
  gris; el desarrollador la acortó a 1 y 2.)*
- **El suplente que marca sigue como «Convocado sin minutos»**: la carga del acta no lo cambia, y no cuenta en
  «Jugados». Junto a sus goles, un **⚠**, y al pasar el ratón, **en qué partidos** (la fecha y el rival de cada uno; puede ser más
  de uno) y que se corrijan en el acta. *(Se propuso también que la carga le pusiera «Jugado»; el desarrollador prefirió el aviso.)*
- La tabla queda ancha (15 columnas): en pantallas estrechas se desplaza de lado.

### Decisión 5 · Nuestro portero en cada gol encajado

**Qué había que decidir.** *(Planteada por el desarrollador al ver la decisión 4: «un agujero».)* Para dar a cada
jugador sus goles encajados, el gol del rival tiene que decir quién estaba en nuestra portería, y hoy no lo dice.
Encontrado al prepararla: los datos del acta de la RFFM marcan a cada portero de la convocatoria (`"portero": "1"`,
junto a titular o suplente), aunque la página no lo enseña; visto en 3 actas (el ejemplo de `docs/Federation APIs
examples/` y dos de las pruebas del servidor), con un portero titular por equipo. La ingesta no lo guarda. En la
base de trabajo, solo 2 de 132 jugadores tienen «Portero» como demarcación.

**Decidido:**

- **En la ventana del gol, solo si es del rival**, un desplegable «Nuestro portero», opcional, con **todos los
  jugadores del equipo que jugaron ese partido**, no solo los porteros: con los cambios agotados, un jugador de campo
  se pone de portero si el portero se lesiona o lo expulsan.
- **La carga del acta lo deja vacío**: lo apunta el club. *(Se propuso rellenarlo con el portero titular del acta; el
  desarrollador lo descartó.)*
- **Un gol en propia puerta también es encajado** para quien estaba en la portería.
- **Tres cifras para todos los jugadores**, no solo para los porteros: los goles (un portero puede rematar un córner al
  final), los goles en propia puerta (`D-52`: se guarda su autor y no le suma) y los encajados.
- La R10 toca también la pantalla del acta (R7): en el mapa, 🚧 R10.

### Decisión 6 · Los dibujos, en ficheros SVG que se cambian sin tocar el código

**Qué había que decidir.** Cómo se dibujan el área, la figura y los iconos, para poder cambiarlos luego por otros
mejores fácilmente: los de la maqueta son provisionales. Opciones vistas: una imagen PNG (la web no puede colorear sus
zonas según los goles, y al agrandarla se ve borrosa); el dibujo escrito en el código, como en la maqueta (cambiarlo es
programar); o un fichero SVG aparte (un dibujo de formas, nítido a cualquier tamaño, que se hace con un programa de
dibujo o se descarga).

**Decidido: ficheros SVG aparte**, en una carpeta propia de la web, con un README que diga qué ficheros hay, qué
nombres tiene que llevar cada uno y cómo probar el cambio:

- **Un fichero por icono** (tras falta, falta directa, jugada, banderín de córner), en un solo color: la web le pone
  el que toque. **Se dibuja uno, el del lado izquierdo**: el del derecho es el mismo, volteado por la web; y el del
  centro, el mismo girado hacia la portería (si girado no queda bien, se admite un fichero aparte para el centro).
- **Un fichero para el campo y otro para la figura**, con un nombre en cada zona que se colorea («area-chica»,
  «pie-derecho»…) y en cada hueco donde va un icono o una cifra (un punto invisible, «hueco-falta-directa-izquierda»):
  la web solo busca esos nombres.
- **Cambiar un dibujo es sustituir su fichero**, con los mismos nombres. Si se descarga de internet, con su licencia
  al lado, como los iconos de Lucide (`AppIcon.vue`).

### Decisión 7 · Las cifras y los goles del jugador, en su ficha

**Qué había que decidir.** Qué añade la ficha del jugador (hoy: datos y foto, R6; ausencias, R8). En la base de
trabajo no hay ningún partido de refuerzo vigente (el único, borrado): el caso de varios equipos se vio con datos
inventados.

**Decidido**, entre los datos y las ausencias:

- **Las cifras de la temporada**, en recuadros: jugados, sin minutos, minutos (con «apuntados en 1 de 10 partidos»,
  porque casi nunca se apuntan), goles (con su media), en propia, encajados («—» si nunca fue portero), asistencias,
  amarillas, rojas y «Sanción a» (aquí, con su explicación si no dice nada: «su competición no tiene tramos»).
- **Si jugó con más de un equipo, primero «Total de la temporada»**, y debajo, una sección por equipo («Con el Cadete
  B (su equipo)», «Con el Cadete A (de refuerzo)»). *(Pedido por el desarrollador.)* Con uno solo, una sección.
- **Sus goles, en tres secciones**, cada una con el área y la figura de la decisión 2 y sus cifras: **goles
  marcados**, **goles encajados** (en los que fue «Nuestro portero», decisión 5) y **goles en propia puerta**, que
  llevan la jugada del rival que los provocó, como los encajados (decisión 8). *(Pedido por el desarrollador.)* Una
  sección sin goles enseña solo su título y «Ninguno», sin el dibujo vacío.
- **Los dibujos, con los goles de todos sus equipos.**

### Decisión 8 · «En propia puerta», aparte del tipo de jugada (enmienda a `D-52`)

**Qué había que decidir.** *(Salió de la decisión 7: el desarrollador quiere que el gol en propia puerta lleve la
jugada del rival, como un encajado.)* Hoy «en propia puerta» es uno de los tipos de jugada (`D-52`): un gol es «tras
córner» **o** «en propia puerta», y la ventana del gol esconde «Tipo de jugada» al marcar la casilla «En propia
puerta». Así no se puede apuntar que el rival sacó un córner y nuestro defensa la metió en su portería.

**Decidido: separarlos.**

- **«En propia puerta» pasa a ser una marca aparte** del gol (sí o no), y deja de ser un tipo de jugada.
- **El tipo de jugada se puede apuntar siempre**, también en un gol en propia puerta: la jugada del rival que lo
  provocó. En la ventana del gol, «Tipo de jugada» ya no se esconde con la casilla marcada.
- **Los goles en propia puerta que ya hay** pasan a la marca nueva, con el tipo de jugada vacío, para que el club lo
  complete. La carga del acta (código `102`) pone la marca.
- **Lo demás de `D-52` sigue**: se guarda su autor, que es del equipo que encaja; no le suma como goleador; y no
  admite asistencia.
- Cambia el catálogo (el gol lleva la marca; el tipo de jugada pierde un valor): se apunta en la bitácora del backend
  como enmienda a `D-52`.

### Decisión 9 · Quién apunta la sanción: un aviso y un clic

**Qué había que decidir.** Cuando un jugador llega a un umbral de amarillas o ve una roja, si la sanción la apunta el
servidor solo o la web avisa y el club la confirma. En la base de trabajo, las 73 tarjetas del club vienen de la carga
del acta, y hay sanciones que nadie ha apuntado (un jugador con 5 amarillas, 5 rojas directas y 3 dobles amarillas;
solo una ausencia «Sanción» viva). Solo PRIMERA ALEVIN tiene tramos.

**Decidido: un aviso y un clic.**

- **La web avisa**: en el acta del partido y en la ficha del jugador, «Le toca sanción: N partidos (5.ª amarilla)»;
  con una roja, «Le toca sanción por roja».
- **Al lado, el botón «Apuntar sanción»** abre el formulario de ausencia que ya existe (R8), ya rellenado: tipo
  «Sanción», desde el día siguiente al partido, los partidos y la vuelta sacada del calendario (`DW-28`). El club lo
  revisa y guarda.
- **El servidor no crea sanciones solo.** No hay nada guardado que haya que deshacer si luego cambia una tarjeta o los
  tramos: el aviso se calcula cada vez. Es la misma idea que la convocatoria con las ausencias (`DW-29`).
- Con esto, la pregunta de si se crea una ausencia «Sanción» con su vuelta queda respondida: sí, la crea el club con
  ese clic, y la vuelta la sigue sacando la web.

### Decisión 10 · La sanción, ligada a la tarjeta que la provocó

**Qué había que decidir.** Cómo sabe el aviso que la sanción ya está apuntada, y qué pasa con ella si luego se corrige
o se borra la tarjeta, o cambian los tramos (`D-51`, hacia atrás). Hoy una ausencia guarda jugador, tipo, fechas y
comentario, pero no de qué partido ni de qué tarjeta viene.

**Decidido: ligada a la tarjeta.**

- **La ausencia guarda, además, la tarjeta que la provocó** (un dato nuevo, que puede ir vacío). Lo pone el botón
  «Apuntar sanción»; el club no lo escribe.
- **El aviso desaparece** cuando ya hay una sanción ligada a esa tarjeta, en curso o ya cumplida. *(Precisado en
  `R10.10`: una sanción cumplida no vuelve a avisar.)*
- **Si la tarjeta se borra o se corrige, o cambian los tramos**, la sanción no se toca: la web la marca («⚠ La tarjeta
  que la provocó ya no está», «⚠ Con los tramos de ahora, esta tarjeta ya no lleva sanción») y el club decide si la borra o la cambia. *(Se
  escribió «serían N partidos»; corregido en `R10.3`: cada umbral es 1 partido, así que la tarjeta solo puede dejar de
  llevar sanción.)*
- **Las sanciones apuntadas a mano**, sin el botón, siguen igual, sin liga.
- Cambia el catálogo y la base (la ausencia lleva la tarjeta): se apunta en la bitácora del backend.

### Decisión 11 · Cuántos partidos propone el botón

**Qué había que decidir.** Los tramos guardan dónde empieza y acaba cada uno, no cuántos partidos se cumplen; y `D-10`
solo dice que las rojas «provocan sanción directa». Con una roja directa, el número lo pone el comité días después.

**Decidido:**

- **Por amarillas**, al llegar al final de un tramo: **1 partido**.
- **Por doble amarilla**: **1 partido**.
- **Por roja directa**: **1 partido**, y el club lo cambia si el comité dice otra cosa. Así la sanción queda apuntada
  enseguida.
- En los tres casos el número sale en el formulario y el club lo puede cambiar antes de guardar.

### Decisión 12 · El ciclo de amarillas y más allá del último tramo

**Qué había que decidir.** El «reinicio de ciclo tras cumplir» de `D-10`, y qué pasa pasado el último tramo.

**Decidido:**

- **El reinicio sale solo**: la web cuenta las amarillas de la temporada en esa competición y las compara con los
  tramos. Tras la sanción del final de un tramo, la cuenta sigue hacia el final del siguiente. No se guarda nada
  nuevo.
- **Pasado el último tramo, se repite su anchura**: si el último es 16–20 (5 amarillas), hay sanción a la 25.ª, a la
  30.ª…; si es 14–16, cada 3.
- Hoy nadie se acerca: el jugador con más amarillas lleva 5.

### Decisión 13 · Una tarjeta con una sanción viva: se cierra la viva y se abre otra

**Qué había que decidir.** *(Encontrado al escribir `R10.2`.)* `D-39` no deja dos ausencias vivas del mismo tipo, y el
botón «Apuntar sanción» podría pedir una segunda sanción mientras la primera sigue viva.

**Decidido** (el desarrollador): **si está de sanción no puede ver otra tarjeta**, porque no juega. Si aun así la ve
(la sanción viva se apuntó mal, o ya la había cumplido), **se cierra la viva y se abre otra**:

- El formulario que abre «Apuntar sanción» lo avisa: «Tiene una sanción abierta desde el 16/11: se cerrará con vuelta
  real el día de este partido».
- Al guardar, la web pone a la sanción viva la vuelta real en la fecha del partido de la tarjeta nueva (jugó ese día,
  así que ya había vuelto) y crea la nueva, ligada a su tarjeta.
- `D-39` no cambia.

### Decisión 14 · Una sanción abierta sin tarjeta: se pregunta si es la de esta tarjeta

**Qué había que decidir.** *(Encontrado al preparar `R10.3`.)* Una sanción apuntada a mano, sin el botón, no queda
ligada a ninguna tarjeta, así que el aviso seguiría saliendo; y si el club pulsara «Apuntar sanción», la decisión 13
la cerraría y abriría otra igual.

**Decidido** (el desarrollador, como se propuso): si el jugador tiene una sanción abierta **sin tarjeta**, el
formulario pregunta **«¿Es esta la sanción de esta tarjeta?»**:

- **Sí**: se liga a la tarjeta, no se cierra, y el aviso desaparece.
- **No**: se sigue la decisión 13 (se cierra la abierta y se abre la nueva).

Con una sanción abierta **ligada a otra tarjeta**, no se pregunta: decisión 13.

### Subfase `R10.13b`–`R10.13d` · Los enlaces de la portada llevan al acta

*(Pedida por el desarrollador el 2026-12-05, al ver la `R10.13`: con la R10 la web llega a lo que hace falta para ir
a producción, y el entrenador trabaja en el acta: los convocados del próximo partido, lo que pasó en los anteriores. El
acta ya enlaza a su jornada y al calendario del equipo.)* Hoy cada cuadro de la racha y el próximo partido llevan a su
jornada (decisión 6 de la R5), y el último partido no lleva a ningún sitio. El último y el próximo traen su partido;
**la racha no**: cada cuadro solo sabe su jornada y su resultado, así que el servidor tiene que mandar también el
partido.

**Decisión 15 · El descanso sigue llevando a su jornada.** El cuadro del descanso de la racha, y el próximo cuando dice
«Descansa · jornada N», llevan a la jornada, como hoy: el acta del partido contra el equipo ficticio (`D-105`) está
vacía, y en la jornada se ve cómo quedó la clasificación. *(Se vieron también: sin enlace, o al acta vacía.)*

**Decisión 16 · La racha de la pestaña Estadísticas también lleva al acta.** Las tres rachas de «Rendimiento» (Total,
En casa, Fuera), como en la portada, y el descanso a su jornada: es el mismo equipo y el mismo entrenador. La racha de
la clasificación sigue sin enlaces (decisión 6 de la R5): cada fila es de un equipo, casi todos rivales. *(Se vio
también dejarla sin enlace.)*

**Decisión 17 · Cada cuadro dice adónde lleva.** «Victoria en la jornada 7 · ver el acta», al pasar el ratón y para el
lector de pantalla; el descanso, «Descansó en la jornada 6», como estaba. El último y el próximo, enteros como enlace,
con su propio texto por nombre. *(Se vio también dejar el texto de hoy.)*

Las tres, en `DW-45`.

### Decisión 18 · El área, en nueve casillas por el lado del remate (enmienda a la decisión 2)

*(Pedida por el desarrollador el 2026-12-06, al ver la `R10.14`.)* El icono de jugada iba a ser «jugada + tiro fuera
del área», pero un gol de jugada puede acabar en el área pequeña, en la grande o fuera; y la portería partida en tres
no dice desde dónde se remató, que es lo que sirve al entrenador.

**Decidido.**

- **La portería, sin cifras**: dónde entra el balón en la portería es para estadísticas avanzadas del jugador. Queda
  solo dibujada.
- **Cada zona, partida en tres columnas por el lado del remate**: nueve casillas (área pequeña, área grande y fuera
  del área, por izquierda, centro y derecha), cada una con su cifra y su color. El penalti, aparte, en su punto.
- **Un solo icono de jugada** por lado del ataque, como estaba, y es el que ya hay («jugada + centro»): con las
  casillas, no hace falta otro de «jugada + tiro». Los iconos dicen por dónde se atacó; las casillas,
  desde dónde se remató. Un gol de jugada que ataca por la derecha y remata por la izquierda desde fuera del área
  suma en el icono de la derecha y en la casilla «izquierda, fuera del área».
- **Las casillas cuentan todos los goles con zona y lado del remate, menos las faltas directas** (su icono ya lo dice
  todo: no hay más remate) **y los penaltis** (su punto). Tras un córner, el lado del ataque es el del córner y el
  remate se cuenta; tras una falta, igual, desde donde se saca. *(Se vieron también: todos los goles, o solo los de
  jugada.)*
- **El texto de la derecha no cambia**: «Zona» sigue contando todos los goles, con el penalti aparte.

En el servidor, `D-163`.

### Ya decidido antes: la doble amarilla no suma para el ciclo

La pregunta de si la primera amarilla de una doble amarilla suma para el ciclo la respondió `D-45`: la doble amarilla
se guarda como **una** roja (con la marca de segunda amarilla), y las amarillas que la causaron no se guardan ni
suman. En la base de trabajo, las 3 dobles amarillas del club no tienen ninguna amarilla suelta en su partido. No
cambia nada.

---

## 5. Lo que le falta al servidor

**De partida:** `listLeagueScorers` está en el catálogo, pero no pasa aún por el generador de código; las demás
operaciones de la fila 10 (🆕) **no están en el catálogo**. El servidor sirve **53 de las 89**. En la base, el puesto
de cada goleador de la liga llega vacío: se saca de sus goles, y los empates lo comparten.

**Las cuentas las hace el servidor**, como pide el LLD (§4.5, los modelos de lectura: «rendimiento de equipo, desglose
de goles, stats de jugador, amarillas pendientes, racha»), y la web solo las pinta. Los nombres de las operaciones
nuevas son provisionales: se fijan en el paso del catálogo.

| Qué | Operaciones | Paso |
|---|---|---|
| **El catálogo al día**: las operaciones nuevas, el gol con «en propia puerta» y «nuestro portero», y la ausencia con su tarjeta | — | `R10.4` |
| **El gol**: la marca «en propia puerta» aparte del tipo de jugada (enmienda a `D-52`), con los que hay pasados a ella y la carga del acta (código `102`) poniéndola; y «nuestro portero», solo en los del rival | `createGoal`, `updateGoal`, `listGoals`, `getGoal` (cambian) | `R10.5` |
| **La ausencia ligada a su tarjeta** (decisión 10) | `createAbsence`, `updateAbsence`, `listAbsences`, `getAbsence` (cambian) | `R10.6` |
| **Los goleadores de la liga**, con su puesto | `listLeagueScorers` | `R10.7` |
| **El equipo**: rendimiento con racha, y el desglose de goles marcados y encajados | 🆕 `getTeamPerformance`, 🆕 `getTeamGoalBreakdown` | `R10.8` |
| **Los jugadores**: las cifras de la Plantilla (con los partidos del ⚠ y «Sanción a») y las de la ficha (total, por equipo y sus tres desgloses) | 🆕 `listTeamPlayerStats`, 🆕 `getPlayerStats` | `R10.9` |
| **Los avisos de sanción**, por partido o por jugador: qué tarjeta, por qué, cuántos partidos propone, si ya está apuntada y si una apuntada ya no cuadra | 🆕 `listSanctionNotices` | `R10.10` |

Con todo, el catálogo pasa de 89 a **94 operaciones** y el servidor serviría **59**. Los pasos de la fase B se
confirman al cerrar `R10.3` (§7).

---

## 6. Los escenarios

*(Escritos en `R10.3`, con la* skill *de escenarios, sobre la lista de casos que aprobó el desarrollador. Sus pasos
se definen con la web y se ponen en verde en la fase D.)*

| Fichero | Escenarios | Qué cubre |
|---|---|---|
| `estadisticas.feature` (nuevo) | 13 (16 con los ejemplos) | Entrar en la pestaña y el equipo sin partidos; el recuadro Equipo (media entre jugados), el recuadro Liga (empates, el mejor del equipo con su puesto, sin goleadores); el rendimiento y la racha; el desglose: los completados, cada zona (el penalti, solo en «Penalti»), la propia puerta entre paréntesis y sin ella, y el gol sin lado del ataque |
| `plantilla.feature` (amplía) | 8 (10) | Las cifras de la fila; la propia puerta aparte; los encajados; «Sanción a» con 1 y 2, y vacía con 3 y sin tramos; el ⚠ con varios partidos, y sin él; los partidos de refuerzo, fuera |
| `jugador.feature` (amplía) | 7 (8) | Las cifras de la ficha; los minutos apuntados en N de M; la raya en los encajados; «Sanción a» vacía con su porqué; el total y una sección por equipo, o una sola; la sección de goles sin goles |
| `acta-goles.feature` (cambia 1, añade 5) | 6 (7) | En propia puerta, el tipo de jugada se sigue preguntando (cambia) y se guarda la jugada del rival; «Nuestro portero»: solo en los goles del rival, vacío y con todos los que jugaron, se guarda, también en un gol de la Federación |
| `sanciones.feature` (nuevo) | 17 (19) | Cuándo sale el aviso: el umbral, la roja directa y la doble amarilla, sin tramos, la amarilla que no llega, pasado el último tramo, la doble amarilla que no suma, y en la ficha; apuntar: el formulario rellenado, guardar, cambiar los partidos; con una sanción abierta, ligada o a mano (decisiones 13 y 14); y la sanción que ya no cuadra, y la que sí |

**Lo que no tiene escenario:** los colores, el volteo de los iconos y los lados vistos desde el equipo que ataca
(pruebas de piezas); cambiar un dibujo SVG (su README); cada cifra del desglose y cada tramo, una a una (pruebas del
servidor); lo que el servidor rechaza (pruebas del servidor); que la tabla se desplace de lado.

---

## 7. Los pasos

### A · Las decisiones y los escenarios

| Paso | Qué |
|---|---|
| `R10.1` | La revisión de las decisiones con el desarrollador, una a una |
| `R10.2` | Los documentos de lo decidido: la bitácora del backend (`D-nn`), el LLD-B y su anexo si hace falta (`DW-nn`), y la ficha de §3 al día |
| `R10.3` | Los escenarios |

### B · El servidor (`feature/r10-estadisticas-backend-1`)

*(Apuntados el 2026-12-04, al cerrar `R10.3`. En `feature/r10-estadisticas-backend-1`. Cada operación, a la tabla del
README del backend en su paso.)*

| Paso | Qué |
|---|---|
| `R10.4` | **El catálogo**, solo documentos: en `openapi.yaml`, las cinco operaciones nuevas, con sus respuestas y sus códigos de error, bajo la etiqueta `Statistics`; el puesto de los goleadores de la liga, siempre presente (`D-156`); y las zonas, «Área pequeña» y «Área grande». Las operaciones entran en el filtro del generador en su paso. **El gol y la ausencia cambian en el catálogo en su paso** (`R10.5`, `R10.6`): sus campos nuevos son obligatorios en lo que ya sirve el servidor, que dejaría de compilar |
| `R10.5` | **El gol**, en ciclos TDD, con su catálogo (`ownGoal`, `goalkeeperPlayerId`, `GoalPlayType` sin `en_propia_puerta`): la marca `own_goal` (migración nueva que pasa a ella los goles en propia puerta que hay, con el tipo de jugada vacío), sus reglas (el goleador del equipo que encaja, sin asistencia) y la carga del acta que la pone (código `102`); y `goalkeeper_player_id`, solo en los goles que encaja el equipo propio |
| `R10.6` | **La ausencia ligada a su tarjeta**, con su catálogo (`cardId`): `card_id`, solo en una sanción y del mismo jugador (migración nueva) |
| `R10.7` | **Los goleadores de la liga**: `listLeagueScorers`, con el puesto sacado de los goles y los empates compartidos, y `playerId` por un puerto nuevo de `FederationClient`, que la RFFM implementa casando solo por el código (`D-157`) |
| `R10.8` | **El equipo**: `getTeamPerformance` (total, en casa, fuera y la racha) y `getTeamGoalBreakdown` (marcados y encajados, completados de cuántos, la propia puerta aparte) |
| `R10.9` | **Los jugadores**: `listTeamPlayerStats` (la Plantilla, con los partidos del ⚠ y «Sanción a») y `getPlayerStats` (la ficha: total, por equipo y sus tres desgloses) |
| `R10.10` | **Los avisos de sanción**: `listSanctionNotices`, por partido o por jugador (`D-155`: el umbral, las rojas, pasado el último tramo, la doble amarilla que no suma; si ya está apuntada; si una apuntada ya no cuadra, que necesita la cuenta de los tramos y por eso va aquí y no en `R10.6`) |
| `R10.11` | **El cierre de la fase B**: tests, mutación (su catálogo en `Tools/Mutate/Catalogs/R10-11.json`), censo en verde. El servidor sirve **59 de las 94** |

### C · La web (`feature/r10-estadisticas-backoffice-1`)

*(Apuntados el 2026-12-05, al abrir la fase C.)* Cada paso se ve en el navegador antes del siguiente; sus escenarios
siguen sin definir hasta la fase D. El aviso de minutos de `DW-35` sigue sin salir en alevín, infantil y cadete hasta
la fase E de la mini-fase [Duraciones del partido](./Plan%20de%20desarrollo%20Duraciones%20del%20partido-001.md), tras la
fase D.

| Paso | Qué |
|---|---|
| `R10.12` | **Quitar el bloqueo**: los tipos de datos sacados otra vez del catálogo (el gol y la ausencia cambiaron en `R10.5` y `R10.6`); en la ventana del gol, «En propia puerta» como casilla aparte, «Tipo de jugada» siempre a la vista, y «Nuestro portero» en los goles del rival (decisiones 5 y 8). Con eso, juntos: `migrate-tenants` (migraciones 30 y 31), reinstalar la ingesta (`install.sh main`) y relanzar el servidor |
| `R10.12b` | **«Área pequeña» y «Área grande»** en la ventana del gol, en un commit aparte (decisión 2) |
| `R10.13` | **La pestaña Estadísticas, sin el desglose**: la pestaña entre «Resultados» y «Plantilla», con su ruta; los recuadros «Equipo» y «Liga» (el mejor del equipo, en ámbar); «Rendimiento», con la pieza de la racha de la clasificación; y el texto sin partidos jugados |
| `R10.13b` | **Las decisiones de los enlaces de la portada** (15 a 17, en §4), pedidas al ver la `R10.13`: `DW-45` |
| `R10.13c` | **El servidor**: cada cuadro de la racha lleva su partido (`FormEntry.matchId`), en la portada, la clasificación y el rendimiento; en el catálogo y en la bitácora del backend. Hay que relanzar el servidor |
| `R10.13d` | **La web**: en la portada, cada cuadro de la racha, el último y el próximo llevan al acta, y el descanso a su jornada; la racha de «Rendimiento», igual; el texto «· ver el acta». Las pruebas y los pasos de los escenarios de la portada que esperaban la jornada, al día |
| `R10.14` | **Los dibujos y el desglose**: la carpeta de los SVG con su README (decisión 6), con los iconos del desarrollador; y el bloque de goles marcados y encajados (decisión 2): el área, la figura, los iconos, los colores y las cifras en texto |
| `R10.15` | **La Plantilla**: las nueve columnas, el ⚠ con sus partidos al pasar el ratón, y la tabla que se desplaza de lado (decisión 4) |
| `R10.16` | **La ficha del jugador**: sus cifras, el «Total de la temporada» y una sección por equipo, y sus tres secciones de goles con la pieza del desglose (decisión 7) |
| `R10.17` | **Las sanciones**: el aviso y «Apuntar sanción» en el acta y en la ficha, el formulario rellenado, la sanción abierta que se cierra o se liga (decisiones 13 y 14), y las marcas ⚠ en las ausencias (decisiones 9 a 12) |

### D · Los escenarios en verde y el cierre (`feature/r10-estadisticas-tests-1`)

*(Apuntados el 2026-12-06, al cerrar la fase C, que se fusionó en el PR #68.)* Faltan por definir 161 pasos de 59
escenarios (con los ejemplos). Uno por fichero, de menos a más. Los datos de antes de cada escenario, por la API; lo
que la API no deja, por los comandos; SQL, lo último. Un desajuste entre los escenarios y la web que salga al definir
los pasos, se plantea en su paso.

| Paso | Qué |
|---|---|
| `R10.18` | **`acta-goles.feature` en verde**: los 6 que faltan, «En propia puerta» con su jugada y «Nuestro portero» |
| `R10.19` | **`estadisticas.feature` en verde** (16 con los ejemplos), con axe en los dos modos. «Tras falta» pasa a «Tras una falta», el nombre del catálogo; y lo que el área haya cambiado con la decisión 18 (la portería sin cifras, las nueve casillas) |
| `R10.20` | **`plantilla.feature` en verde**: los 10 de las cifras, el ⚠ y «Sanción a» |
| `R10.21` | **`jugador.feature` en verde**: los 8 de las cifras y los goles de la ficha |
| `R10.22` | **`sanciones.feature` en verde** (19 con los ejemplos), con axe en los dos modos: los avisos, «Apuntar sanción», la sanción abierta (decisiones 13 y 14) y el ⚠ de las ausencias |
| `R10.23` | **El cierre**: la pasada entera, en segundo plano; el mapa de pantallas de 🚧 R10 a ✅ R10; la fila de la R10 en el plan del backoffice; `AGENTS.md`; el estado de este plan; y la descripción del PR |

---

## 8. Estado

| Paso | Hecho | Lo que se comprobó |
|---|---|---|
| **R10.1** | ✅ 2026-12-04 | Las doce decisiones, una a una, sobre maquetas en HTML (fuera del repositorio) con el Cadete B de la base de trabajo (nombres cambiados) y datos inventados donde la base no llega. Entraron las seis piezas (la D, «la joya de la corona»). Salieron al verlas, pedidas por el desarrollador: «Nuestro portero» en el gol del rival (decisión 5), los totales y las tres secciones de goles en la ficha (decisión 7) y «en propia puerta» aparte del tipo de jugada, que enmienda `D-52` (decisión 8). La sanción, con aviso y un clic, ligada a su tarjeta (decisiones 9 a 12); la doble amarilla ya la resolvía `D-45` |
| **R10.2** | ✅ 2026-12-04 | En la bitácora del backend, `D-152` (en propia puerta, aparte; enmienda a `D-52` y `D-135`), `D-153` (nuestro portero), `D-154` (aviso y un clic, la ausencia con su tarjeta), `D-155` (cuándo hay aviso y cuántos partidos) y `D-156` (qué cuenta cada cifra), con sus notas en `D-10`, `D-52` y `D-135`; el LLD del backend al día (el gol, la ausencia, los tipos de jugada y los modelos de lectura). En el anexo de la web, `DW-39` a `DW-44`. Encontrado al escribirlas: `D-39` no deja dos ausencias vivas del mismo tipo; resuelto en la decisión 13 (se cierra la viva y se abre otra), apuntado en `D-154` y `DW-44` |
| **R10.3** | ✅ 2026-12-04 | La lista de casos, aprobada (42, más el de la decisión 14); al revisarla, el desarrollador pidió «Área pequeña» y «Área grande», y que el ⚠ diga varios partidos (commit aparte, con la decisión 14). Escritos: `estadisticas.feature` y `sanciones.feature`, nuevos; `plantilla.feature`, `jugador.feature` y `acta-goles.feature`, ampliados (uno cambiado: en propia puerta se sigue preguntando el tipo de jugada). 51 escenarios, 60 con los ejemplos. Con `--dry-run`, **610 escenarios** (551 + 59 sin definir; el cambiado sigue definido) |
| **R10.4** | ✅ 2026-12-04 | En el catálogo, **94 operaciones**: `getTeamPerformance`, `getTeamGoalBreakdown` y `listTeamPlayerStats` (bajo la inscripción del equipo), `getPlayerStats` y `listSanctionNotices`, con sus esquemas (`GoalBreakdown`, con cada cifra y sus goles en propia puerta; `SanctionCountdown`; `SanctionNoticeResponse`), bajo la etiqueta `Statistics`; `SanctionReason`, la lista nueva con nombres, en el filtro de esquemas del generador (`D-109`). El puesto de `LeagueScorerResponse` pasa a obligatorio. «Área pequeña» y «Área grande» en `x-enum-names`: la web las toma al regenerar `schemas.json` en la fase C, donde cambian también sus pruebas. Cambio del plan: el gol y la ausencia, a `R10.5` y `R10.6`, porque romperían lo que ya sirve el servidor. El servidor compila y el censo sale en `0` |
| **R10.4b** | ✅ 2026-12-04 | Al preguntar cómo encontrar al mejor del equipo en la liga, el desarrollador señaló que cada fila del ranking trae el código del jugador (`codigo_jugador` en la RFFM), y que casar va por un puerto que implementa el conector de cada federación: `D-157`, enmienda a `D-09`; `LeagueScorerResponse.playerId` en el catálogo |
| **R10.5** | ✅ 2026-12-04 | El gol, en sus capas: en el catálogo, `ownGoal` y `goalkeeperPlayerId` (en `UpdateGoalRequest`, obligatorios: el gol entero) y `GoalPlayType` con cinco tipos; en el dominio, la marca y sus reglas (el goleador del que encaja, sin asistencia; en uno del acta, la marca no cambia y se elige la jugada del rival); «nuestro portero», solo en un gol que encaja el club y del club en la temporada (`D-153`), también en los del acta; el lector de la RFFM y la carga del acta ponen la marca (`102`); **la migración 30ª** (`MarkOwnGoalsAndGoalkeeper`): las dos columnas, los goles en propia puerta que hay pasados a la marca con el tipo vacío, y los dos `CHECK` rehechos, probada con un club vivo. **1424 tests** (1421 + 3 omitidos), censo en `0`. **La web de hoy no manda `ownGoal` al corregir un gol**: hasta la fase C, no relanzar el servidor ni pasar `migrate-tenants` |
| **R10.6** | ✅ 2026-12-04 | La ausencia guarda la tarjeta que provocó la sanción (`D-154`): `cardId` en el catálogo (opcional al corregir: la que no llega queda vacía, y la web de hoy sigue funcionando); solo en una sanción (dominio y `CHECK`), de una tarjeta que existe y del mismo jugador; **la que ya tenía no se vuelve a comprobar**, porque la tarjeta puede haberse borrado. **La migración 31ª** (`AddCardToAbsences`), con su FK a `cards`. La marca de la sanción que ya no cuadra pasa a `R10.10`, con la cuenta de los tramos. **1428 tests** (1425 + 3 omitidos), censo en `0` |
| **R10.7** | ✅ 2026-12-04 | `listLeagueScorers` servido (**54 de las 94**): el puesto, el de la federación o sacado de los goles con los empates compartidos y contando todo el ranking, no solo la página (`LeagueScorer.positions`, `D-156`); y `playerId`, por **el puerto nuevo `matchLeagueScorers`** de `FederationClient`, que la RFFM implementa con la regla nueva `byCodeOnly` (`D-157`), contra los perfiles del club, y luego su fila de la temporada. Las dos fechas del ranking, a la lista de huecos sabidos del censo, como las de las demás respuestas. **1436 tests** (1433 + 3 omitidos), censo en `0` |
| **R10.8** | ✅ 2026-12-04 | `getTeamPerformance` y `getTeamGoalBreakdown` servidos (**56 de las 94**). Las cuentas, en el dominio (`TeamPerformance.of`, `GoalBreakdown.of`): el rendimiento cuenta los partidos con marcador de las competiciones de la inscripción, con 3, 1 y 0 puntos y la racha de los 5 últimos sin descansos; el desglose cuenta cada cifra con su dato y sus goles en propia puerta, el penalti aparte del área grande, y el dibujo por lado del ataque (un gol sin lado no se pinta). Los goles se leen enteros, sin página. **1448 tests** (1445 + 3 omitidos), censo en `0` |
| **R10.8b** | ✅ 2026-12-04 | Pedido por el desarrollador al revisar `R10.8`: la racha del rendimiento, **la misma de la clasificación y la portada** (`FormEntry`, con el número de cada jornada; `Form.of`), para que la web use la misma pieza; en la total, el descanso cuenta (`D-114`); en casa y fuera, solo sus partidos |
| **R10.9** | ✅ 2026-12-05 | `listTeamPlayerStats` y `getPlayerStats` servidos (**58 de las 94**). En el dominio, `YellowCycle` (lo que falta para el final del tramo; pasado el último, su anchura, `D-155`) y `PlayerEvents` (las cifras de un jugador, en total o con un equipo: el gol en propia puerta, del equipo que encaja; los partidos del ⚠, sin repetir). Las amarillas de «Sanción a», en toda la competición de la inscripción. El filtro de goles por «nuestro portero», solo para el servidor. El rival del ⚠, con el nombre del club y la letra (`D-111`). **1460 tests** (1457 + 3 omitidos), censo en `0` |
| **R10.10** | ✅ 2026-12-05 | `listSanctionNotices` servido (**59 de las 94**). En el dominio, `SanctionNotices`: cada roja directa y cada doble amarilla, y la amarilla que llega al final de un tramo, contando las de la competición en el orden en que las vio (día, minuto, alta), sin las de una doble (`D-45`); y cómo está una sanción ligada (`vigente`, `tarjeta_borrada`, `ya_no_sanciona`), que va en cada ausencia como `cardCheck`, calculado al leer. **Precisado al escribirlo**: el aviso se apaga con una sanción ligada en curso **o ya cumplida** (`D-154` decía «viva»). **1473 tests** (1470 + 3 omitidos), censo en `0`. Una prueba de la R6 falla de vez en cuando por azar (la firma de la foto que ya empieza por «A»), sin relación con la rebanada: anotada para arreglarla aparte |
| **R10.11** | ✅ 2026-12-05 | El cierre de la fase B. **Mutación 37/37** (`Tools/Mutate/Catalogs/R10-11.json`, sobre el código final): en la primera pasada sobrevivieron dos (la marca y el portero sin guardar), porque el alta del gol responde con lo que tiene en memoria; la prueba ahora lo vuelve a leer. **1473 tests** (1470 + 3 omitidos), censo en `0`, **59 de las 94**. Aparte (`84531f8`), la prueba de la firma de la foto que fallaba al azar. `AGENTS.md`, con la R10. **Hasta la fase C, no relanzar el servidor ni pasar `migrate-tenants`**: la web de hoy no manda `ownGoal` al corregir un gol |
| **R10.12b** | ✅ 2026-12-05 | «Área pequeña» y «Área grande» (`9719460`): los nombres llegan del catálogo; cambian las pruebas de piezas y los pasos de los escenarios que los nombraban |
| **R10.12** | ✅ 2026-12-05 | Los tipos de la web, otra vez del catálogo. En la ventana del gol, «En propia puerta» ya no esconde «Tipo de jugada» (la jugada del rival, `D-152`) y se manda en `ownGoal`; «Nuestro portero», solo si marca el rival (también en propia puerta de uno del club), vacío y con los de «Jugado» en la convocatoria, refuerzo incluido (`D-153`). En la tabla, «En propia puerta · Tras un córner» y «Nuestro portero: …» al final del desglose. **Encontrado al hacerlo**: corregir una sanción o darla de alta sin mandar `cardId` la desligaba de su tarjeta; ahora la web la devuelve, y la quita si deja de ser sanción. **893 pruebas de piezas**. El desarrollador migró (30 y 31), reinstaló la ingesta (`install.sh main`), relanzó el servidor y lo vio en el navegador |
| **R10.13** | ✅ 2026-12-05 | La pestaña Estadísticas, entre Resultados y Plantilla (`…/estadisticas`), sin el desglose: «Equipo», los 3 goleadores de las actas con enlace a su ficha y su media («Prom.: — » sin jugados); «Liga», los 3 primeros con el puesto compartido y, en ámbar, el mejor del equipo (en su fila si ya está arriba; si no, debajo, buscándolo en las páginas siguientes del ranking); «Rendimiento», con `StreakBoxes`; y el texto sin partidos jugados. Al verlo, el desarrollador pidió títulos de sección más grandes que los nombres. Los nombres de la liga, como los publica la federación («Apellidos, Nombre»). **911 pruebas de piezas** |
| **R10.13b** | ✅ 2026-12-05 | Pedida por el desarrollador al ver la `R10.13`: la portada lleva al acta, que es donde trabaja el entrenador y lo que hace falta para ir a producción. Tres decisiones, una a una (15 a 17 en §4): el descanso, a su jornada; la racha de Estadísticas, también al acta; y «· ver el acta» en el texto de cada cuadro. En `DW-45`. Encontrado al mirarlo: el último y el próximo ya traen su partido, la racha no; de ahí la `R10.13c` en el servidor |
| **R10.13c** | ✅ 2026-12-05 | Cada cuadro de la racha lleva su partido (`D-162`): `matchId` en `FormEntry`, obligatorio, en el dominio (`Form.of`, también el descanso) y en el catálogo; las tres respuestas que la llevan (clasificación, portada y rendimiento), con un solo mapeo. Las pruebas que cuentan jornadas y resultados los comparan sin el partido (`Streak`, en las pruebas); una nueva comprueba el partido de cada cuadro, y la del rendimiento por HTTP, el del suyo. **1475 tests**, censo en `0`. En la web, el typecheck falla hasta la `R10.13d` (pruebas que construyen rachas sin el partido). **Hay que relanzar el servidor** |
| **R10.13d** | ✅ 2026-12-06 | En la portada, cada cuadro de la racha, el último partido (entero, con su texto por nombre) y el próximo llevan al acta; el descanso, de la racha o «Descansa · jornada N», a su jornada (`DW-45`). La racha de «Rendimiento», igual. `StreakBoxes` recibe adónde lleva cada cuadro y qué dice (`reportTarget`, en `components/streak.ts`): «Victoria en la jornada 7 · ver el acta». La clasificación, sin enlaces. En `portada-resumen.feature`, «abre su jornada» pasa a «abre su acta» (la racha y el próximo) y se añaden el último y el cuadro del descanso. **911 pruebas de piezas**; los escenarios de la portada (34) y de la ficha y la jornada (36), en verde. Visto en el navegador con los datos del desarrollador. Encontrado al pasarlos: `npm run e2e -- <fichero>` **suma** el fichero a todos los de la configuración, no los sustituye (aviso de Cucumber); para pasar unos pocos, una configuración aparte con `-c` |
| **R10.14** | ✅ 2026-12-06 | Los dibujos y el desglose. En `components/goal-drawings/`, con su README (los ficheros, los nombres que busca la web y cómo probar un cambio): **tres iconos del desarrollador**, hechos con la IA de Figma (tras falta, falta directa y jugada), sin su fondo y con `currentColor`; y provisionales, dibujados aquí, el banderín, el campo y la figura (de espaldas, para que su izquierda sea la del dibujo). **Al ver los iconos, el desarrollador pensó en un cuarto, «jugada + tiro», aparte de «jugada + centro»**; se vio que distinguirlos pedía la asistencia o un tipo de jugada nuevo, y se quedó en tres; con la decisión 18 (abajo), el de jugada se queda como está, «jugada + centro», y no habrá otro. La web lee cada dibujo, pasa sus `id` a `data-name` (el mismo dibujo sale dos veces), colorea las zonas (más goles, más intenso; sin goles, gris) y pone cifras e iconos en sus huecos (`drawing.ts`); el bloque (`GoalBreakdownBlock.vue`) con la cabecera, el área y la figura, cada uno con sus cifras en texto, que es lo que lee el lector. Al verlo: los iconos sin goles, en un gris más claro que el campo, y el punto de penalti con borde. Los nombres de las jugadas, los del catálogo («Tras una falta»). **Al ver el área, la decisión 18** (`D-163`): la portería sin cifras y cada zona en tres casillas por el lado del remate, sin faltas directas ni penaltis; en el servidor, `zoneByShotSide` en el desglose, con su prueba de dominio (el ejemplo del desarrollador) y la de HTTP; en el dibujo, las nueve casillas a trazos, y en cada lado la falta directa, la última de los tres iconos. **933 pruebas de piezas**, entre ellas que los ficheros tienen todos los nombres del README. **Hay que relanzar el servidor** |
| **R10.14b** | ✅ 2026-12-06 | *Fuera del plan, visto por el desarrollador*: la racha de «Rendimiento» del alevín A (fútbol 11) empezaba por «Descansó en la jornada 21», un descanso de abril. La racha del rendimiento contaba hasta el final (`upTo: Int.max`), y el descanso no tiene marcador que diga si ya pasó. Ahora llega hasta la última jornada con marcador del equipo o la de un descanso cuya fecha ya llegó (el reloj, en `GetTeamPerformance`). Prueba nueva de dominio con un descanso pasado y uno por venir. **Hay que relanzar el servidor** |
| **R10.15** | ✅ 2026-12-06 | La Plantilla (decisión 4, `DW-42`): las nueve columnas detrás de las de antes, con su propia petición (`listTeamPlayerStats`; si falla, vacías y un aviso, como la disponibilidad). «Sin min.», en gris; amarillas y rojas, con el icono de la cartulina del acta y su nombre para el lector; «Sanción a», solo con 1 o 2 amarillas, la de 1 en ámbar; el ⚠ junto a los goles, al pasar el ratón (y para el lector), con el día y el rival de cada partido y que se corrija en el acta (`playerStats.ts`). La tabla ya se desplazaba de lado (`ScrollBox`). Con los datos del Cadete B, dos ⚠. **946 pruebas de piezas** |
| **R10.16** | ✅ 2026-12-06 | La ficha del jugador (decisión 7, `DW-43`), entre sus datos y sus ausencias, con su propia petición (`getPlayerStats`; si falla, la ficha se queda y un aviso lo dice). Las cifras en recuadros: «Cifras de la temporada» con un equipo; con más, «Total de la temporada» y una por equipo («Con el Celtic Cadete B (su equipo)», con el nombre que da el servidor). Los minutos, con «apuntados en 1 de 2 partidos»; los goles, con su media («0,33 por partido»); los encajados, «—» si nunca fue portero; «Sanción a», solo en la primera sección (es del jugador): «1 amarilla» en ámbar, «2 amarillas», o por qué no dice nada («Le faltan 3», «Su competición no tiene tramos»). Sus goles en tres bloques con la pieza de la `R10.14` (marcados en verde; encajados y en propia puerta en rojo, este sin el «(N pp)», que lo son todos); uno sin goles, solo su título y «Ninguno». Cada bloque, con su propio `id` de título (`useId`): hay dos en rojo. **960 pruebas de piezas** |
| **R10.17** | ✅ 2026-12-06 | Las sanciones (decisiones 9 a 14, `DW-44`). **El aviso** (`SanctionNotices.vue`, de `listSanctionNotices`): en el acta, debajo de las tarjetas, con el nombre («Ana Ruiz: le toca sanción por roja directa»), y se vuelve a pedir al cambiar una tarjeta; en la ficha, arriba de las cifras. Al lado, **«Apuntar sanción»** (no en una temporada archivada): el formulario de ausencia de la R8 rellenado con «Sanción», desde el día siguiente al partido, los partidos que propone y la vuelta del calendario, y ligado a la tarjeta (`sanctionNotice.ts`). **Con una sanción abierta** (sin vuelta real, `D-39`): si es de otra tarjeta, el formulario avisa y al guardar la cierra con vuelta real el día del partido y crea la nueva (decisión 13); si no tiene tarjeta, pregunta «¿Es esta la sanción de esta tarjeta?», y con «Sí, es esta» solo la liga (decisión 14). **En las ausencias**, el ⚠ de una sanción cuya tarjeta se borró o ya no sanciona (`cardCheck`). Visto con un acta del Cadete A (una doble amarilla y una roja directa sin apuntar), sin guardar. **983 pruebas de piezas** |
| **R10.18** | ✅ 2026-12-06 | `acta-goles.feature` en verde: **38 escenarios**, los 6 que faltaban entre ellos («En propia puerta» con la jugada del rival; «Nuestro portero» solo en los goles del rival, vacío al abrir, con todos los que jugaron, porteros o no, y guardado también en un gol de la Federación). Los que jugaron, convocados con «Jugado» por la API. Al pasarlo, el paso «la fila del gol dice que fue en propia puerta» leía la fila antes de que saliera: ahora la espera |
| **R10.19** | ✅ 2026-12-06 | `estadisticas.feature` en verde: **16 escenarios** (`estadisticas.steps.ts`). Los partidos y resultados, de la competición inventada; los goles y las convocatorias, por la API; **los goleadores de la liga, publicados por la federación falsa** (`publishScorers`, nuevo) y traídos con una pasada de la ingesta; el del equipo, reconocido por su código de la federación, que se le guarda sincronizando la plantilla. Lo esperado, calculado aquí (la tabla Rendimiento y la racha, de los marcadores inventados). «Tras falta» pasa a «Tras una falta» en el escenario. La decisión 18 no cambia ninguno: las cifras de zona se leen del texto, que cuenta todos los goles. Para leer el dibujo, cada cifra dice de qué hueco es (`data-hueco`, en `drawing.ts`). El paso «pulso la pestaña … de la ficha» esperaba siempre a la Plantilla: ahora, con Estadísticas, a la suya |
| **R10.20** | ✅ 2026-12-06 | `plantilla.feature` en verde: **39 escenarios**, los 10 de las cifras entre ellos (`plantilla-cifras.steps.ts`). Un jugador nuevo de un equipo con todas sus jornadas jugadas; sus convocatorias, goles, asistencias, tarjetas y goles como «Nuestro portero», por la API; los tramos, también, y las amarillas, las justas para quedarse a 1, 2 o 3 del final del primero. Cada columna se lee por su título (el de las tarjetas, por su nombre escondido), sin el ⚠. El refuerzo: otro equipo del club que también ha jugado, en cuyos partidos el jugador juega y marca. Los escenarios de antes de la R10, también en verde con el paso de las pestañas de la `R10.19` |
| **R10.21** | ✅ 2026-12-06 | `jugador.feature` en verde: **33 escenarios**, los 8 de las cifras y los goles de la ficha entre ellos (`jugador-cifras.steps.ts`, con los datos como en la Plantilla). Los minutos, corrigiendo la convocatoria de un partido (`updateAppearance`). «Sanción a»: el escenario cita en minúscula lo que la ficha escribe como un recuadro («Su competición no tiene tramos»), y se compara sin mayúsculas. De paso, en `estadisticas.steps.ts`, la corrección de una convocatoria iba por `PUT` y es `PATCH` (en un caso que no se había dado) |
| **R10.22** | ✅ 2026-12-06 | `sanciones.feature` en verde: **19 escenarios** (`sanciones.steps.ts`). Las tarjetas, los tramos y las sanciones ya apuntadas, por la API; lo guardado, leído por la API. **Tres desajustes, decididos por el desarrollador**: (1) contestar «¿Es esta la sanción de esta tarjeta?» no guarda nada, todo se guarda con «Guardar» y «Cancelar» lo deja como estaba: los dos escenarios pasan a «he contestado… y pulso Guardar», sin tocar la web; (2) **el aviso de la ficha dice de qué partido es** («Le toca sanción por roja directa · Sáb 7 nov contra …»; en el acta no, ya se está en él), un cambio en la web; (3) la sanción pasado el último tramo, con números pequeños (tramos 0-2 y 3-4, aviso a la 6.ª amarilla), porque el servidor no deja dos amarillas a un jugador en un partido y el equipo juega 10. «estoy en el acta de ese partido» abre el acta si no se está en ella, como el de la ficha del equipo. **984 pruebas de piezas** |
| **R10.23** | ✅ 2026-12-06 | El cierre. **La pasada entera: 612 escenarios en verde** (5728 pasos), a la segunda. En la primera fallaron tres: dos goleadores empatados que el servidor ordena a su manera (el paso los busca por su nombre), un escenario del acta que pasa solo (los tiempos de la pasada entera) y **`R10.23b`, fuera del plan**: el paso del gol en propia puerta cargado del acta seguía buscando el tipo de jugada «en propia puerta», que la fase B hizo una marca aparte (`D-152`), en su propio commit. El mapa de pantallas: Estadísticas, Plantilla, Acta del partido y Ficha del jugador, ✅ R10, ya hechas; la fila de la R10 en el plan del backoffice; `AGENTS.md`; y este estado. **984 pruebas de piezas** |

---

## 9. Lo aprendido

*(Escrito el 2026-12-07, tras cerrar la fase «Acta en directo»: al cerrar la rebanada se quedó sin escribir.)*

- **Una prueba tiene que volver a leer lo guardado, no fiarse de la respuesta.** En la mutación de la fase B
  (`R10.11`) sobrevivieron dos cambios: el alta del gol contesta con lo que tiene en memoria, así que la prueba pasaba
  aunque la marca y el portero no se guardaran. Ahora las pruebas leen el gol otra vez.
- **Un campo nuevo pide revisar cada sitio que corrige ese registro.** Al corregir una sanción, la web no mandaba
  `cardId`, y el servidor la dejaba sin su tarjeta (`R10.12`). Al añadir un campo, buscar en la web todas las
  correcciones de ese registro, no solo la pantalla nueva.
- **Si el servidor cambia algo que la web ya manda, se dice y se ordena.** El gol con `ownGoal` habría roto la web de
  entonces: por eso el gol y la ausencia pasaron a sus propios pasos (`R10.5`, `R10.6`), y hasta la fase C no se podía
  relanzar el servidor ni migrar. Avisarlo en cada paso evitó probar con una mezcla rota.
- **Enseñar cada pieza en el navegador, con los datos del desarrollador.** Al verlas salieron la portada que lleva al
  acta (`R10.13b`), el área en nueve casillas (decisión 18) y la racha que empezaba por un descanso de abril
  (`R10.14b`). Con datos inventados no se habrían visto.
- **El calendario tiene fechas que todavía no han llegado.** Un descanso no tiene marcador que diga si ya pasó: la
  racha contaba hasta el final de la temporada. Lo que se lea del calendario, mirarlo contra la fecha de hoy.
- **Cucumber suma ficheros, no los sustituye.** `npm run e2e -- <fichero>` pasa ese fichero y todos los demás; para
  pasar unos pocos, una configuración aparte con `-c` (`R10.13d`). Y la pasada entera saca lo que una parcial no ve:
  en `R10.23`, el paso del gol en propia puerta que seguía con la regla de antes (`R10.23b`).
