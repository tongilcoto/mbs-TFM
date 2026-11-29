# Las ausencias de un jugador, en su ficha (plan R8, §3 y decisiones 1, 2, 4, 7 y 8; D-38 con su enmienda D-142,
# D-39, D-139, D-140, D-141, DW-28 y DW-30).
# Los jugadores se inventan al azar y se dan de alta por la API (`createPlayer`); sus ausencias de antes de cada
# escenario, también por la API (`createAbsence`), nunca por la pantalla que se prueba. Las fechas se dicen respecto
# de hoy, el día de Madrid.
#
# Vocabulario de los pasos:
# - «la sección Ausencias»: la de la ficha del jugador, con el distintivo en su título y la tabla de ausencias.
# - «el formulario de la ausencia»: el diálogo que abren «+ Apuntar ausencia» y «Corregir». Empieza por el selector
#   «Baja | Sanción»; con «Baja», «Motivo» (Lesión, Enfermedad, Otro motivo); con «Sanción», «Partidos de sanción».
# - «en curso»: el inicio ya llegó, y no tiene vuelta real o aún no ha llegado. «Aún no ha empezado»: el inicio es
#   posterior a hoy. «Cerrada»: la vuelta real es hoy o antes. «Abiertas»: las en curso y las que aún no han empezado.
# - «la vuelta prevista» y «la vuelta»: la fecha estimada y la real.
# - «el estado de la fila»: la columna «Estado» de la tabla, con «EN CURSO», «EMPIEZA EL …» o «Cerrada»; la columna
#   «Vuelta» lleva solo la fecha de la vuelta, o una raya (R8.12b, enmienda a DW-30).
#
# Lo que no tiene escenario, y por qué:
# - Las reglas de fechas una a una (en curso, aún no ha empezado, cerrada, el día de la vuelta), el cálculo de
#   «Partidos de sanción» en todas sus combinaciones (varias competiciones, partidos sin fecha) y el comentario
#   cortado: pruebas de piezas; aquí, un caso de cada.
# - Lo que el servidor rechaza y la web no deja mandar (sin motivo, el jugador de otra ausencia): pruebas del servidor.
# - La temporada archivada: la web aún no la abre (lo dice la cabecera de jugador.feature).
# - La ausencia abierta cuando el jugador cambia de fila (D-140): no hay nada que ver; el club la lleva a mano.
#
# Fijado al construir (R8.10–R8.13): «+ Apuntar ausencia», «Dar de alta», «Partidos de sanción», «EN CURSO»,
# «EMPIEZA EL», «Cerrada» y el aviso de la segunda abierta del mismo motivo («Ya tiene una lesión abierta: dale de alta
# antes.»).
Feature: Las ausencias de un jugador

  # ── La sección ──

  @ui
  Scenario: La sección Ausencias de un jugador sin ausencias dice que no tiene ninguna
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador sin ausencias
    When abro la ficha del jugador, en la temporada en curso
    Then el título de la sección Ausencias dice "DISPONIBLE"
    And la sección Ausencias dice que no tiene ausencias apuntadas en esta temporada

  @ui
  Scenario Outline: Con <qué ausencias>, el título de la sección Ausencias dice «<distintivo>»
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con <qué ausencias>
    When abro la ficha del jugador, en la temporada en curso
    Then el título de la sección Ausencias dice "<distintivo>"

    Examples:
      | qué ausencias                         | distintivo     |
      | una ausencia en curso                 | NO DISPONIBLE  |
      | una ausencia que aún no ha empezado   | DISPONIBLE     |
      | solo ausencias cerradas               | DISPONIBLE     |

  @ui
  Scenario: Cada fila de la tabla de ausencias tiene el motivo, el inicio, la vuelta prevista, la vuelta y el comentario
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia cerrada, con vuelta prevista y comentario
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la ausencia tiene su "motivo"
    And la fila de la ausencia tiene su "inicio"
    And la fila de la ausencia tiene su "vuelta prevista"
    And la fila de la ausencia tiene su "vuelta"
    And la fila de la ausencia tiene su "comentario"

  @ui
  Scenario: Una ausencia sin vuelta prevista tiene una raya en la vuelta prevista
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia en curso sin vuelta prevista
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la ausencia tiene una raya en la vuelta prevista

  @ui
  Scenario Outline: El estado de una ausencia <cuál> dice <estado>, y su vuelta <vuelta>
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia <cuál>
    When abro la ficha del jugador, en la temporada en curso
    Then el estado de la fila de la ausencia dice <estado>
    And la vuelta de la fila de la ausencia <vuelta>

    Examples:
      | cuál                                    | estado                                 | vuelta                     |
      | en curso, sin vuelta                    | "EN CURSO"                             | tiene una raya             |
      | en curso, con la vuelta posterior a hoy | "EN CURSO"                             | dice la fecha de su vuelta |
      | que aún no ha empezado                  | "EMPIEZA EL" y la fecha de su inicio   | tiene una raya             |
      | cerrada                                 | "Cerrada"                              | dice la fecha de su vuelta |

  @ui
  Scenario: Las ausencias abiertas van primero, y cada grupo de la más reciente a la más antigua
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con dos ausencias abiertas y dos cerradas, una de ellas con un inicio posterior al de una abierta
    When abro la ficha del jugador, en la temporada en curso
    Then la tabla de ausencias tiene primero las abiertas, de la de inicio más reciente a la más antigua
    And la tabla de ausencias tiene después las cerradas, de la de inicio más reciente a la más antigua

  @ui
  Scenario Outline: Una ausencia <cuál> tiene las acciones <acciones>
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia <cuál>
    When abro la ficha del jugador, en la temporada en curso
    Then la fila de la ausencia tiene las acciones <acciones>
    And la fila de la ausencia <dar de alta> la acción "Dar de alta"

    Examples:
      | cuál     | acciones                | dar de alta |
      | en curso | "Corregir" y "Borrar"   | tiene       |
      | cerrada  | "Corregir" y "Borrar"   | no tiene    |

  # ── Apuntar ──

  @ui
  Scenario: El formulario de la ausencia empieza en «Baja», con el motivo
    Given estoy en la ficha de un jugador de mi club, en la temporada en curso
    When pulso "+ Apuntar ausencia" en la sección Ausencias
    Then el formulario de la ausencia tiene elegido «Baja» en el selector «Baja | Sanción»
    And el formulario de la ausencia tiene el campo "Motivo" con Lesión, Enfermedad y Otro motivo
    And el formulario de la ausencia no tiene el campo "Partidos de sanción"

  @ui
  Scenario: Elegir «Sanción» cambia el motivo por los partidos de sanción
    Given en la ficha de un jugador de mi club, en la temporada en curso, he abierto el formulario de la ausencia
    When elijo «Sanción» en el selector «Baja | Sanción»
    Then el formulario de la ausencia tiene el campo "Partidos de sanción"
    And el formulario de la ausencia no tiene el campo "Motivo"

  @e2e
  Scenario: Apuntar una baja solo con el motivo y el inicio la añade en curso
    Given en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con solo el motivo y un inicio anterior a hoy
    When pulso "Guardar" en el formulario de la ausencia
    Then la tabla de ausencias tiene una ausencia con ese motivo y ese inicio
    And la fila de la ausencia tiene una raya en la vuelta prevista
    And el estado de la fila de la ausencia dice "EN CURSO"
    And la fila de la ausencia no tiene comentario

  @e2e
  Scenario Outline: Apuntar una baja con <campo> lo guarda
    Given en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con el motivo, el inicio y <campo>
    When pulso "Guardar" en el formulario de la ausencia
    Then la fila de la ausencia tiene <campo>

    Examples:
      | campo                                    |
      | una vuelta prevista posterior al inicio  |
      | una vuelta anterior a hoy                |
      | un comentario                            |

  @e2e
  Scenario: Apuntar una sanción la añade con el motivo «Sanción»
    Given en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una sanción con un inicio y una vuelta prevista
    When pulso "Guardar" en el formulario de la ausencia
    Then la tabla de ausencias tiene una ausencia con el motivo "Sanción", ese inicio y esa vuelta prevista

  @ui
  Scenario: Los partidos de sanción rellenan la vuelta prevista con el día siguiente al último, sin contar un descanso
    Given el equipo de un jugador de mi club tiene en el calendario, desde un día posterior a hoy, un partido, una jornada en que descansa y otro partido
    And en la ficha del jugador, en la temporada en curso, he elegido «Sanción» en el formulario de la ausencia con ese día de inicio
    When escribo 2 en el campo "Partidos de sanción"
    Then la vuelta prevista del formulario de la ausencia es el día siguiente al segundo partido
    And el formulario de la ausencia dice qué dos partidos ha contado

  @ui
  Scenario: Más partidos de sanción que los que quedan en el calendario dejan la vuelta prevista vacía, y lo dice
    Given en la ficha de un jugador de mi club, en la temporada en curso, he elegido «Sanción» en el formulario de la ausencia con un inicio posterior al último partido del calendario de su equipo
    When escribo 1 en el campo "Partidos de sanción"
    Then la vuelta prevista del formulario de la ausencia está vacía
    And el formulario de la ausencia dice que el calendario no tiene tantos partidos

  @ui
  Scenario: Sin inicio, la ausencia no se guarda y el formulario dice por qué
    Given en la ficha de un jugador de mi club, en la temporada en curso, he rellenado en el formulario de la ausencia una baja sin inicio
    When pulso "Guardar" en el formulario de la ausencia
    Then el campo "Desde" del formulario de la ausencia dice que es obligatorio
    And el formulario de la ausencia sigue abierto

  @ui
  Scenario Outline: Una <fecha> anterior al inicio no se guarda, y el formulario dice por qué
    Given en la ficha de un jugador de mi club, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con una <fecha> anterior al inicio
    When pulso "Guardar" en el formulario de la ausencia
    Then el campo "<campo>" del formulario de la ausencia dice que no puede ser anterior al inicio

    Examples:
      | fecha           | campo           |
      | vuelta prevista | Vuelta prevista |
      | vuelta          | Vuelta          |

  @ui
  Scenario: Una segunda baja sin vuelta con el mismo motivo no se guarda, y dice que hay que dar de alta la otra
    Given un jugador de mi club tiene una lesión en curso sin vuelta, en la temporada en curso
    And en su ficha he rellenado en el formulario de la ausencia otra lesión sin vuelta
    When pulso "Guardar" en el formulario de la ausencia
    Then el formulario de la ausencia dice que ya tiene una lesión abierta y que hay que darle de alta antes

  @e2e
  Scenario: Una sanción se guarda aunque el jugador tenga una lesión en curso
    Given un jugador de mi club tiene una lesión en curso sin vuelta, en la temporada en curso
    And en su ficha he rellenado en el formulario de la ausencia una sanción con un inicio
    When pulso "Guardar" en el formulario de la ausencia
    Then la tabla de ausencias tiene la lesión y la sanción

  @e2e
  Scenario: Cancelar el formulario de la ausencia con datos escritos no apunta nada
    Given en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con el motivo y el inicio
    When pulso "Cancelar" en el formulario de la ausencia
    Then la sección Ausencias dice que no tiene ausencias apuntadas en esta temporada

  # ── Corregir ──

  @ui
  Scenario: «Corregir» abre el formulario de la ausencia con lo que tiene
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia cerrada, con vuelta prevista y comentario
    And estoy en la ficha del jugador, en la temporada en curso
    When pulso la acción "Corregir" de la fila de la ausencia
    Then el formulario de la ausencia tiene su motivo, su inicio, su vuelta prevista, su vuelta y su comentario

  @e2e
  Scenario: Corregir el inicio lo cambia en la tabla de ausencias
    Given en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he cambiado su inicio por otro anterior a hoy en el formulario de la ausencia
    When pulso "Guardar" en el formulario de la ausencia
    Then la fila de la ausencia tiene el inicio nuevo

  @e2e
  Scenario: Vaciar la vuelta prevista la quita
    Given en la ficha de un jugador de mi club con una ausencia en curso con vuelta prevista, en la temporada en curso, he vaciado la vuelta prevista en el formulario de la ausencia
    When pulso "Guardar" en el formulario de la ausencia
    Then la fila de la ausencia tiene una raya en la vuelta prevista

  @e2e
  Scenario: Vaciar la vuelta de una ausencia cerrada la vuelve a abrir
    Given en la ficha de un jugador de mi club con una ausencia cerrada, en la temporada en curso, he vaciado la vuelta en el formulario de la ausencia
    When pulso "Guardar" en el formulario de la ausencia
    Then el estado de la fila de la ausencia dice "EN CURSO"

  @ui
  Scenario: Reabrir una lesión cuando ya hay otra sin vuelta no se guarda
    Given un jugador de mi club tiene, en la temporada en curso, una lesión cerrada y otra en curso sin vuelta
    And en su ficha he vaciado la vuelta de la lesión cerrada en el formulario de la ausencia
    When pulso "Guardar" en el formulario de la ausencia
    Then el formulario de la ausencia dice que ya tiene una lesión abierta y que hay que darle de alta antes

  # ── Dar de alta ──

  @ui
  Scenario: «Dar de alta» propone hoy como vuelta
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia en curso
    And estoy en la ficha del jugador, en la temporada en curso
    When pulso la acción "Dar de alta" de la fila de la ausencia
    Then el diálogo de dar de alta tiene hoy en "Vuelve el"

  @e2e
  Scenario: Dar de alta con hoy cierra la ausencia
    Given en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he abierto el diálogo de dar de alta
    When pulso "Dar de alta" en el diálogo de dar de alta
    Then el estado de la fila de la ausencia dice "Cerrada"
    And la vuelta de la fila de la ausencia dice la fecha de hoy
    And el título de la sección Ausencias dice "DISPONIBLE"

  @e2e
  Scenario: Dar de alta con una vuelta posterior a hoy la deja en curso, con su vuelta
    Given en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he puesto en el diálogo de dar de alta un día posterior a hoy
    When pulso "Dar de alta" en el diálogo de dar de alta
    Then el estado de la fila de la ausencia dice "EN CURSO"
    And la vuelta de la fila de la ausencia dice ese día
    And el título de la sección Ausencias dice "NO DISPONIBLE"

  @e2e
  Scenario: Cancelar «Dar de alta» deja la ausencia en curso
    Given en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he abierto el diálogo de dar de alta
    When pulso "Cancelar" en el diálogo de dar de alta
    Then el estado de la fila de la ausencia dice "EN CURSO"

  # ── Borrar ──

  @ui
  Scenario: «Borrar» pide confirmación, y dice que es para lo apuntado por error
    Given un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia en curso
    And estoy en la ficha del jugador, en la temporada en curso
    When pulso la acción "Borrar" de la fila de la ausencia
    Then la confirmación del borrado pregunta si borrar la ausencia, con su motivo y su inicio
    And la confirmación del borrado dice que es para lo apuntado por error y que lo que ocurrió se da de alta

  @e2e
  Scenario: Confirmar el borrado quita la ausencia
    Given en la ficha de un jugador de mi club con una sola ausencia, en la temporada en curso, he pedido borrarla
    When confirmo el borrado
    Then la sección Ausencias dice que no tiene ausencias apuntadas en esta temporada

  @e2e
  Scenario: Cancelar el borrado no lo hace
    Given en la ficha de un jugador de mi club con una sola ausencia, en la temporada en curso, he pedido borrarla
    When cancelo el borrado
    Then la tabla de ausencias tiene la ausencia

  # ── Una temporada pasada ──

  @e2e
  Scenario: En una temporada pasada, se apunta una ausencia
    Given en la ficha de un jugador de mi club en una temporada pasada he rellenado en el formulario de la ausencia una baja con el motivo, un inicio de esa temporada y una vuelta
    When pulso "Guardar" en el formulario de la ausencia
    Then la tabla de ausencias tiene una ausencia con ese motivo y ese inicio
