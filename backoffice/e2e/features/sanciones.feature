# El aviso de sanción y «Apuntar sanción», en el acta y en la ficha del jugador (plan R10, §3 y decisiones 9 a 14;
# D-10, D-45, D-51, D-154, D-155, DW-28 y DW-44).
# Las tarjetas de antes de cada escenario se apuntan por la API (`createCard`), los tramos de la competición también
# (`replaceSanctionBrackets`), y las sanciones ya apuntadas, también (`createAbsence`). Los jugadores, al azar. Las
# fechas se dicen respecto del partido de la tarjeta.
#
# Lo que no tiene escenario, y por qué:
# - Lo que el servidor rechaza (una tarjeta de otro jugador en la sanción, la tarjeta en una baja): pruebas del
#   servidor.
# - La vuelta prevista en todas sus combinaciones (varias competiciones, partidos sin fecha): pruebas de piezas, como
#   en ausencias.feature; aquí, que llega calculada.
# - Las cuentas de la sanción por amarillas una a una (cada tramo, varios tramos seguidos): pruebas del servidor; aquí,
#   el primer umbral, el que hay pasado el último tramo y la doble amarilla que no suma.
#
# Vocabulario de los pasos:
# - «el aviso de sanción»: el que sale en la sección Tarjetas del acta, junto a la tarjeta, y arriba de las cifras de
#   la ficha del jugador, con el botón «Apuntar sanción».
# - «la tarjeta del umbral»: la amarilla con la que el jugador llega al final de un tramo de su competición.
# - «el formulario de la ausencia»: el de ausencias.feature, aquí abierto desde «Apuntar sanción».
# - «una sanción abierta»: una ausencia «Sanción» en curso o que aún no ha empezado; «ligada a una tarjeta», la que se
#   guardó desde el aviso de esa tarjeta, leída por la API (`listAbsences`).
# - «con tramos»: la competición del equipo tiene tramos de sanción.
Feature: El aviso de sanción

  # ── Cuándo sale el aviso ──

  @ui
  Scenario: La tarjeta del umbral tiene en el acta el aviso de sanción por amarillas
    Given la competición del equipo tiene tramos de sanción
    And un jugador del equipo ha visto en un partido jugado la tarjeta del umbral, sin sanción apuntada
    When abro el acta de ese partido
    Then el aviso de sanción del jugador dice "Le toca sanción: 1 partido" y con qué amarilla llega al umbral
    And el aviso de sanción del jugador tiene el botón "Apuntar sanción"

  @ui
  Scenario Outline: Una <tarjeta> tiene en el acta el aviso de sanción, aunque la competición no tenga tramos
    Given la competición del equipo no tiene tramos de sanción
    And un jugador del equipo ha visto en un partido jugado una <tarjeta>, sin sanción apuntada
    When abro el acta de ese partido
    Then el aviso de sanción del jugador dice "Le toca sanción" por <tarjeta>

    Examples:
      | tarjeta          |
      | roja directa     |
      | doble amarilla   |

  @ui
  Scenario: Sin tramos, una amarilla no tiene aviso de sanción
    Given la competición del equipo no tiene tramos de sanción
    And un jugador del equipo ha visto amarillas en partidos jugados, la última en un partido sin otras tarjetas suyas
    When abro el acta del partido de su última amarilla
    Then la sección Tarjetas no tiene el aviso de sanción

  @ui
  Scenario: Una amarilla que no llega al final del tramo no tiene aviso de sanción
    Given la competición del equipo tiene tramos de sanción
    And un jugador del equipo ha visto en un partido jugado una amarilla con la que le falta 1 para el final del tramo
    When abro el acta de ese partido
    Then la sección Tarjetas no tiene el aviso de sanción

  @ui
  # Con números pequeños (decidido en R10.22): el servidor no deja dos amarillas a un jugador en un partido, y el
  # equipo juega 10. Con números grandes, pruebas del servidor.
  Scenario: Pasado el último tramo, se repite su anchura: la 6.ª amarilla tiene aviso
    Given la competición del equipo tiene tramos de sanción, el último de ellos de 3 a 4
    And un jugador del equipo ha visto 6 amarillas en partidos jugados, sin sanción apuntada por la 6.ª
    When abro el acta del partido de la 6.ª amarilla
    Then el aviso de sanción del jugador dice "Le toca sanción: 1 partido" y que es por la 6.ª amarilla

  @ui
  Scenario: Las amarillas de una doble amarilla no suman para el umbral
    Given la competición del equipo tiene tramos de sanción
    And un jugador del equipo, al que le faltaba 1 amarilla para el final del tramo, ha visto una doble amarilla en un partido jugado
    When abro el acta de ese partido
    Then el aviso de sanción del jugador es por doble amarilla, no por amarillas

  @ui
  Scenario: El aviso de sanción sale también en la ficha del jugador
    Given un jugador del equipo ha visto una roja directa en un partido jugado, sin sanción apuntada
    When abro la ficha del jugador, en la temporada en curso
    Then la ficha del jugador tiene el aviso de sanción por roja directa, con la fecha y el rival del partido
    And el aviso de sanción de la ficha tiene el botón "Apuntar sanción"

  # ── Apuntar la sanción ──

  @ui
  Scenario: «Apuntar sanción» abre el formulario de la ausencia ya rellenado
    Given un jugador del equipo ha visto una roja directa en un partido jugado, sin sanción apuntada
    And estoy en el acta de ese partido
    When pulso "Apuntar sanción" en el aviso de sanción del jugador
    Then el formulario de la ausencia tiene elegido «Sanción» en el selector «Baja | Sanción»
    And el formulario de la ausencia tiene de inicio el día siguiente al partido
    And el campo "Partidos de sanción" del formulario de la ausencia tiene 1
    And el formulario de la ausencia tiene la vuelta prevista calculada del calendario

  @e2e
  Scenario: Guardar la sanción desde el aviso la apunta, ligada a su tarjeta
    Given un jugador del equipo ha visto una roja directa en un partido jugado, sin sanción apuntada
    And en el acta de ese partido he pulsado "Apuntar sanción" en el aviso de sanción del jugador
    When pulso "Guardar" en el formulario de la ausencia
    Then la sección Tarjetas no tiene el aviso de sanción
    And las ausencias del jugador tienen una sanción que empieza el día siguiente al partido, ligada a la roja

  @e2e
  Scenario: Los partidos de sanción cambiados antes de guardar se guardan
    Given un jugador del equipo ha visto una roja directa en un partido jugado, sin sanción apuntada
    And en el acta de ese partido he pulsado "Apuntar sanción" y he escrito 3 en el campo "Partidos de sanción"
    When pulso "Guardar" en el formulario de la ausencia
    Then las ausencias del jugador tienen una sanción con la vuelta prevista del día siguiente al tercer partido

  # ── Una sanción abierta (decisiones 13 y 14) ──

  @ui
  Scenario: Con una sanción abierta ligada a otra tarjeta, el formulario avisa de que la cerrará
    Given un jugador del equipo tiene una sanción abierta ligada a una tarjeta, y ha visto otra roja directa en un partido jugado después
    And estoy en el acta del partido de la segunda roja
    When pulso "Apuntar sanción" en el aviso de sanción del jugador
    Then el formulario de la ausencia dice que tiene una sanción abierta, desde cuándo, y que se cerrará con vuelta el día de este partido

  @e2e
  Scenario: Guardar con una sanción abierta la cierra el día del partido y apunta la nueva
    Given un jugador del equipo tiene una sanción abierta ligada a una tarjeta, y ha visto otra roja directa en un partido jugado después
    And en el acta del partido de la segunda roja he pulsado "Apuntar sanción" en el aviso de sanción del jugador
    When pulso "Guardar" en el formulario de la ausencia
    Then las ausencias del jugador tienen la primera sanción con la vuelta el día del partido de la segunda roja
    And las ausencias del jugador tienen una sanción nueva, ligada a la segunda roja

  @ui
  Scenario: Con una sanción abierta sin tarjeta, el formulario pregunta si es la de esta tarjeta
    Given un jugador del equipo tiene una sanción abierta apuntada a mano, y ha visto una roja directa en un partido jugado
    And estoy en el acta de ese partido
    When pulso "Apuntar sanción" en el aviso de sanción del jugador
    Then el formulario de la ausencia pregunta "¿Es esta la sanción de esta tarjeta?"

  @e2e
  # Contestar no guarda nada: todo se guarda junto al pulsar «Guardar», y «Cancelar» lo deja como estaba (decidido en
  # R10.22).
  Scenario Outline: Contestar «<respuesta>» a si la sanción abierta es la de esta tarjeta y guardar <qué hace>
    Given un jugador del equipo tiene una sanción abierta apuntada a mano, y ha visto una roja directa en un partido jugado
    And en el acta de ese partido he pulsado "Apuntar sanción" en el aviso de sanción del jugador
    And he contestado "<respuesta>" a "¿Es esta la sanción de esta tarjeta?"
    When pulso "Guardar" en el formulario de la ausencia
    Then las ausencias del jugador tienen <qué tienen>

    Examples:
      | respuesta | qué hace                          | qué tienen                                                                     |
      | Sí        | la liga a la tarjeta              | solo la sanción abierta, sin cerrar y ligada a la roja                         |
      | No        | la cierra y apunta la nueva       | la sanción abierta con la vuelta el día del partido, y una nueva ligada a la roja |

  # ── Una sanción que ya no cuadra ──

  @ui
  Scenario: Una sanción cuya tarjeta se ha borrado lo dice en las ausencias de la ficha
    Given un jugador del equipo tiene una sanción ligada a una roja directa que después se ha borrado del acta
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la sanción en la tabla de ausencias dice "⚠ La tarjeta que la provocó ya no está"

  @ui
  Scenario: Una sanción por amarillas que con los tramos de ahora ya no toca lo dice en las ausencias de la ficha
    Given un jugador del equipo tiene una sanción ligada a la tarjeta del umbral, y después se han cambiado los tramos de su competición para que esa amarilla ya no llegue a uno
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la sanción en la tabla de ausencias dice "⚠ Con los tramos de ahora, esta tarjeta ya no lleva sanción"

  @ui
  Scenario: Una sanción ligada a una tarjeta que sigue igual no tiene ⚠
    Given un jugador del equipo tiene una sanción ligada a una roja directa que sigue en el acta
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la sanción en la tabla de ausencias no tiene ⚠
