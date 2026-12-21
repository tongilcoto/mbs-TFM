# La pantalla Ingesta: las pasadas de la ingesta de una temporada, filtradas, ordenadas y paginadas en el servidor, con
# su motivo en castellano y su detalle para copiar (plan R14, §3 y decisiones 1 a 5; DW-58 a DW-62, D-174 a D-176).
# Las competiciones se las inventa la federación falsa, como en la portada, y las pasadas las deja la ingesta de
# verdad al pasar contra ella: nunca se escriben en la base.
#
# Vocabulario de los pasos:
# - «Ingesta»: la pantalla `/ingesta`, con el selector de temporada de la portada.
# - «una pasada»: una fila del registro de la ingesta. Cada vez que pasa la ingesta de una competición deja una por
#   clase: calendario, clasificación, goleadores y actas.
# - «fallida»: la ingesta pasó y la Federación falló: el calendario contesta con un error o los goleadores llegan
#   vacíos.
# - «con avisos»: terminó bien, pero dejó algo para mirar; aquí, un acta que la Federación no deja leer.
# - «que solo dejó partidos sin fecha»: terminó bien, y lo único que dejó señalado es un partido que la Federación
#   publica sin fecha, que se arregla solo en una pasada próxima.
# - «pendiente»: pedida y todavía sin acabar, porque la Federación retiene su calendario.
# - «terminada bien»: sin nada que mirar.
# - «la fila de la pasada»: la suya en la tabla de Ingesta, con «Cuándo», «Equipo y competición», «Qué», «Cómo
#   acabó» y «Motivo».
# - «el detalle de la pasada»: lo que se despliega bajo su fila al pincharla.
# - «el orden de toda la temporada»: el de todas las pasadas de la temporada por cuándo empezaron, las de todas las
#   páginas. El escenario lo sabe porque pasa la ingesta él, una vez detrás de otra; no se lo pregunta a Ingesta.
#
# Lo que no tiene escenario, y por qué:
# - El filtro, el orden y la paginación del servidor en todas sus combinaciones, qué error casa con qué frase de la
#   tabla de mensajes, la frase de lo que no casa con ninguna y que «Para revisar» junte dos estados: pruebas del
#   servidor.
# - Que todos los estados de la ingesta, y «La anterior tuvo fallos», sean enlace; los contadores en palabras;
#   plegar el detalle: pruebas de piezas.
# - Cargar, los errores del servidor y axe en los dos modos: comunes a toda la web.
#
# Supuestos, por fijar al construir: la frase y el qué hacer de cada error y aviso se escriben en la fase B, así que
# los pasos no los citan: los leen de la tabla de mensajes. El portapapeles lo lee el navegador de las pruebas con su
# permiso.
Feature: Las pasadas de la ingesta

  # ── La pantalla ──

  @e2e
  Scenario: «Ingesta», en el menú, lleva a la pantalla Ingesta
    Given estoy en la portada de mi club
    When pulso el enlace "Ingesta" del menú
    Then se abre Ingesta

  @ui
  Scenario: Ingesta abre en «Para revisar», con las pasadas fallidas y las que tienen avisos
    Given en la temporada en curso de mi club hay una pasada fallida, una con avisos y una terminada bien
    When abro Ingesta
    Then el filtro «Estado» de Ingesta dice "Para revisar"
    And Ingesta tiene la fila de la pasada fallida y la de la pasada con avisos
    And Ingesta no tiene la fila de la pasada terminada bien

  @e2e
  Scenario: Elegir otra temporada en Ingesta enseña sus pasadas
    Given mi club tiene la temporada en curso
    And en una temporada pasada de mi club hay una pasada fallida
    And estoy en Ingesta
    When elijo la temporada pasada en el selector de Ingesta
    Then Ingesta tiene la fila de la pasada fallida de la temporada pasada

  @ui
  Scenario: Sin pasadas para revisar, Ingesta lo dice
    Given en la temporada en curso de mi club solo hay pasadas terminadas bien
    When abro Ingesta
    Then Ingesta dice que no hay pasadas para revisar en esta temporada

  # ── Los filtros ──

  @e2e
  Scenario Outline: Elegir el estado «<estado>» deja en Ingesta solo las pasadas <cuáles>
    Given en la temporada en curso de mi club hay una pasada fallida, una con avisos, una terminada bien y una pendiente
    And estoy en Ingesta
    When elijo "<estado>" en el filtro «Estado» de Ingesta
    Then Ingesta tiene solo las filas de las pasadas <cuáles>

    Examples:
      | estado          | cuáles                                         |
      | Fallidas        | fallidas                                       |
      | Con avisos      | con avisos                                     |
      | Terminadas bien | terminadas bien                                |
      | Pendientes      | pendientes                                     |
      | Todas           | fallidas, con avisos, terminadas bien y pendientes |

  @e2e
  Scenario: Elegir una competición en Ingesta deja solo sus pasadas
    Given en la temporada en curso de mi club hay pasadas fallidas de dos competiciones
    And estoy en Ingesta
    When elijo una de las dos competiciones en el filtro «Competición» de Ingesta
    Then Ingesta tiene solo las filas de las pasadas de esa competición

  @ui
  Scenario: El filtro «Competición» ofrece las competiciones de la temporada, agrupadas por equipo
    Given en la temporada en curso de mi club juegan dos equipos, uno de ellos en dos competiciones
    And estoy en Ingesta
    When abro el filtro «Competición» de Ingesta
    Then el filtro «Competición» ofrece "Todas" y las competiciones de la temporada en curso
    And en el filtro «Competición» cada competición va bajo el nombre de su equipo

  @ui
  Scenario: Escribir en el buscador del filtro «Competición» deja las competiciones que lo dicen
    Given en la temporada en curso de mi club juegan dos equipos de categorías distintas
    And en Ingesta he abierto el filtro «Competición»
    When escribo en su buscador la categoría de uno de los dos equipos
    Then el filtro «Competición» ofrece solo la competición de ese equipo

  # ── El orden y las páginas ──
  # Más de 20 pasadas, de dos competiciones intercaladas en el tiempo: lo que ordene solo la página que tiene no
  # coincide con el orden de toda la temporada.

  @ui
  Scenario: Con «Todas», la página 1 de Ingesta tiene las 20 pasadas más nuevas de toda la temporada
    Given en la temporada en curso de mi club hay más de 20 pasadas, de dos competiciones intercaladas en el tiempo
    When abro Ingesta con el estado "Todas"
    Then la página 1 de Ingesta tiene las 20 primeras pasadas del orden de toda la temporada, de la más nueva a la más antigua
    And la cabecera «Cuándo» de Ingesta lleva la flecha "▼"
    And las demás cabeceras de Ingesta no son botones de ordenar
    And Ingesta dice cuántas pasadas hay y que está en la página 1 de 2

  @e2e
  Scenario: Pinchar «Cuándo» pone en la página 1 de Ingesta las 20 pasadas más antiguas de toda la temporada
    Given en la temporada en curso de mi club hay más de 20 pasadas, de dos competiciones intercaladas en el tiempo
    And estoy en Ingesta con el estado "Todas"
    When pulso la cabecera «Cuándo» de Ingesta
    Then la página 1 de Ingesta tiene las 20 últimas pasadas del orden de toda la temporada, de la más antigua a la más nueva
    And la cabecera «Cuándo» de Ingesta lleva la flecha "▲"

  @e2e
  Scenario: La página 2 de Ingesta tiene las pasadas que siguen a las de la página 1 en el orden de toda la temporada
    Given en la temporada en curso de mi club hay más de 20 pasadas, de dos competiciones intercaladas en el tiempo
    And estoy en Ingesta con el estado "Todas"
    When pulso el botón "2" de las páginas de Ingesta
    Then la página 2 de Ingesta tiene las pasadas que siguen a las 20 primeras del orden de toda la temporada, de la más nueva a la más antigua

  @e2e
  Scenario: Cambiar el estado desde la página 2 de Ingesta vuelve a la página 1
    Given en la temporada en curso de mi club hay más de 20 pasadas fallidas
    And estoy en la página 2 de Ingesta con el estado "Todas"
    When elijo "Fallidas" en el filtro «Estado» de Ingesta
    Then Ingesta está en la página 1

  @ui
  Scenario: Una dirección de Ingesta con estado, competición, orden y página los enseña elegidos
    Given en la temporada en curso de mi club hay más de 20 pasadas fallidas de una competición
    When abro la dirección de Ingesta con el estado "fallidas", esa competición, el orden al revés y la página 2
    Then el filtro «Estado» de Ingesta dice "Fallidas"
    And el filtro «Competición» de Ingesta dice el nombre de esa competición
    And la cabecera «Cuándo» de Ingesta lleva la flecha "▲"
    And Ingesta está en la página 2

  # ── La fila ──

  @ui
  Scenario: La fila de una pasada tiene cuándo empezó, el equipo, la competición y la clase
    Given en la temporada en curso de mi club hay una pasada fallida
    When abro Ingesta
    Then la fila de la pasada tiene en «Cuándo» el día y la hora en que empezó, en hora de Madrid
    And la fila de la pasada tiene en «Equipo y competición» el nombre del equipo y el de la competición
    And la fila de la pasada tiene en «Qué» su clase

  @ui
  Scenario Outline: Una pasada <cuál> dice «<cómo>» en «Cómo acabó»
    Given en la temporada en curso de mi club hay una pasada <cuál>
    When abro Ingesta con el estado "Todas"
    Then la fila de la pasada dice "<cómo>" en «Cómo acabó»

    Examples:
      | cuál                              | cómo              |
      | fallida                           | ✕ Fallida         |
      | con avisos                        | ⚠ Con avisos      |
      | terminada bien                    | ✓ Terminada bien  |
      | que solo dejó partidos sin fecha  | ✓ Terminada bien  |
      | pendiente                         | … Pendiente       |

  @ui
  Scenario: El motivo de una pasada fallida dice qué pasó y qué hacer
    Given en la temporada en curso de mi club hay una pasada fallida
    When abro Ingesta
    Then la fila de la pasada tiene en «Motivo» la frase de su error en la tabla de mensajes
    And la fila de la pasada tiene en «Motivo» el qué hacer de su error en la tabla de mensajes

  @ui
  Scenario: El motivo de una pasada con avisos dice el aviso, cuántas veces sale y qué hacer
    Given en la temporada en curso de mi club hay una pasada con avisos, de dos actas que la Federación no deja leer
    When abro Ingesta
    Then la fila de la pasada tiene en «Motivo» la frase de su aviso en la tabla de mensajes, con "2"
    And la fila de la pasada tiene en «Motivo» el qué hacer de su aviso en la tabla de mensajes

  @ui
  Scenario: Una pasada terminada bien no tiene motivo
    Given en la temporada en curso de mi club hay una pasada terminada bien
    When abro Ingesta con el estado "Todas"
    Then la fila de la pasada tiene «Motivo» vacío

  # ── El detalle ──

  @ui
  Scenario: El detalle de una pasada fallida tiene el texto técnico, la duración y que no escribió nada
    Given en la temporada en curso de mi club hay una pasada fallida
    And estoy en Ingesta
    When pincho la fila de la pasada
    Then el detalle de la pasada tiene «El texto técnico» con el error que guardó la ingesta
    And el detalle de la pasada tiene «Duración» con lo que tardó y cuándo acabó
    And el detalle de la pasada dice en «Qué escribió» que no escribió nada

  @ui
  Scenario: El detalle de una pasada terminada bien dice en palabras lo que escribió
    Given en la temporada en curso de mi club hay una pasada de calendario terminada bien, la primera de su competición
    And estoy en Ingesta con el estado "Todas"
    When pincho la fila de la pasada
    Then el detalle de la pasada dice en «Qué escribió» cuántas jornadas, partidos, equipos y clubes rivales dio de alta

  @ui
  Scenario: El detalle de una pasada con avisos los agrupa bajo «⚠ Para mirar», con cuántas veces y cada dato
    Given en la temporada en curso de mi club hay una pasada con avisos, de dos actas que la Federación no deja leer
    And estoy en Ingesta
    When pincho la fila de la pasada
    Then el detalle de la pasada tiene bajo "⚠ Para mirar" la frase de su aviso en la tabla de mensajes, con "2"
    And el grupo del aviso, desplegado, tiene el código de cada una de las dos actas

  @ui
  Scenario: El detalle pone los partidos sin fecha aparte, plegados bajo «Se arregla solo en una pasada próxima»
    Given en la temporada en curso de mi club hay una pasada que solo dejó partidos sin fecha
    And estoy en Ingesta con el estado "Todas"
    When pincho la fila de la pasada
    Then el detalle de la pasada no tiene "⚠ Para mirar"
    And el detalle de la pasada tiene plegado "Se arregla solo en una pasada próxima", con cuántos partidos sin fecha

  @ui
  Scenario: «Copiar el detalle» deja en el portapapeles la pasada entera, en texto
    Given en la temporada en curso de mi club hay una pasada con avisos, de dos actas que la Federación no deja leer
    And en Ingesta he pinchado la fila de la pasada
    When pulso el botón "Copiar el detalle" del detalle de la pasada
    Then el portapapeles tiene el identificador de la pasada, su equipo, su competición y su clase
    And el portapapeles tiene la frase del aviso y el código de cada una de las dos actas

  # ── Desde la portada y la ficha del equipo ──

  @e2e
  Scenario: El estado «Con fallos» de la portada lleva a Ingesta, con su competición y todas sus pasadas
    Given en la temporada en curso de mi club juega un equipo
    And la ingesta de la competición del equipo está "Con fallos"
    And estoy en la portada de mi club
    When pulso "Con fallos" en la fila del equipo en la portada
    Then se abre Ingesta con el estado "Todas" y la competición del equipo elegida

  @e2e
  Scenario: El estado de la ingesta en la ficha del equipo lleva a Ingesta, con su competición y todas sus pasadas
    Given en la temporada en curso de mi club juega un equipo
    And la ingesta de la competición del equipo está "Al día"
    And estoy en la ficha del equipo, en la temporada en curso
    When pulso "Al día" en la ficha del equipo
    Then se abre Ingesta con el estado "Todas" y la competición del equipo elegida
