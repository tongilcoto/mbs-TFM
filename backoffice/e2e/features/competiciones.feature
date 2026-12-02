# La pantalla Competiciones: las de una temporada, y en una ventana su nombre y sus tramos de sanción (plan R9, §3 y
# decisiones 1, 2 y 4 a 6; DW-38, D-10, D-51).
# Las competiciones se las inventa la federación falsa, como en la portada; sus tramos de antes de cada escenario se
# ponen por la API (`replaceSanctionBrackets`), y el nombre ya corregido de «pasa la ingesta», también
# (`updateCompetition`), nunca por la pantalla que se prueba.
#
# Vocabulario de los pasos:
# - «Competiciones»: la pantalla `/competiciones`, con el selector de temporada de la portada.
# - «la fila de la competición»: la suya en la tabla de Competiciones, con las columnas «Competición», «Modalidad»,
#   «Equipo del club» y «Tramos de sanción».
# - «el nombre de la competición»: categoría · división · grupo, como lo enseñan la portada y la columna
#   «Competición».
# - «la ventana de la competición»: la que abre un clic en su fila, con «División», «Grupo» y el campo de los tramos.
# - «los umbrales»: lo que se escribe en el campo de los tramos, números separados por comas; «de menor a mayor»,
#   enteros mayores que 0, cada uno mayor que el anterior.
# - «con tramos» / «sin tramos»: con umbrales guardados o sin ninguno.
#
# Lo que no tiene escenario, y por qué:
# - Que la ventana no enseña la categoría, el género ni los códigos, que se manda solo lo que cambió, y los umbrales
#   mal escritos en todas sus combinaciones (espacios, comas de más): pruebas de piezas.
# - La categoría que el servidor rechaza tras sincronizar (D-151): la web no la manda; pruebas del servidor.
# - Quién puede cambiar esto: aplazado (plan R9, decisión 7).
#
# Supuesto, por fijar al construir: el aviso de lo que no se puede guardar sale bajo su campo al pulsar «Guardar», y
# la ventana sigue abierta.
Feature: Las competiciones del club

  # ── La pantalla ──

  @e2e
  Scenario: «Competiciones», en el menú, lleva a la pantalla Competiciones
    Given estoy en la portada de mi club
    When pulso el enlace "Competiciones" del menú
    Then se abre Competiciones

  @ui
  Scenario: Competiciones enseña las competiciones de la temporada en curso
    Given en la temporada en curso de mi club juegan dos equipos
    And en una temporada pasada de mi club juega un equipo
    When abro Competiciones
    Then Competiciones tiene la fila de la competición de cada equipo de la temporada en curso
    And Competiciones no tiene la fila de la competición de la temporada pasada

  @ui
  Scenario: Cada fila de Competiciones tiene el nombre, la modalidad y el equipo del club
    Given en la temporada en curso de mi club juega un equipo
    When abro Competiciones
    Then la fila de la competición tiene su "nombre"
    And la fila de la competición tiene su "modalidad"
    And la fila de la competición tiene el nombre del equipo de mi club

  @e2e
  Scenario: Elegir otra temporada en Competiciones enseña sus competiciones
    Given mi club tiene la temporada en curso
    And en una temporada pasada de mi club juega un equipo
    And estoy en Competiciones
    When elijo la temporada pasada en el selector de Competiciones
    Then Competiciones tiene la fila de la competición del equipo de la temporada pasada

  @ui
  Scenario: Una temporada sin competiciones lo dice
    Given mi club tiene la temporada en curso
    When abro Competiciones
    Then Competiciones dice que no hay competiciones en la temporada en curso

  @ui
  Scenario Outline: La columna de los tramos de una competición <cuál> dice <qué>
    Given en la temporada en curso de mi club juega un equipo en una competición <cuál>
    When abro Competiciones
    Then la columna «Tramos de sanción» de la fila de la competición dice <qué>

    Examples:
      | cuál        | qué                                 |
      | sin tramos  | "Sin tramos"                        |
      | con tramos  | sus umbrales, separados por « · »   |

  # ── Corregir el nombre ──

  @e2e
  Scenario: Corregir la división y el grupo cambia el nombre en la fila de la competición
    Given en la temporada en curso de mi club juega un equipo
    And en Competiciones, en la ventana de la competición, he escrito una división y un grupo distintos de los que tiene
    When pulso el botón "Guardar" de la ventana de la competición
    Then la fila de la competición tiene el nombre con la división y el grupo nuevos

  @e2e
  Scenario: Corregir la división y el grupo cambia el nombre en la portada
    Given en la temporada en curso de mi club juega un equipo
    And en Competiciones, en la ventana de la competición, he escrito una división y un grupo distintos de los que tiene
    When pulso el botón "Guardar" de la ventana de la competición
    Then la fila del equipo en la portada tiene el nombre de la competición con la división y el grupo nuevos

  @e2e
  Scenario: El nombre corregido se mantiene después de pasar la ingesta
    Given en la temporada en curso de mi club juega un equipo en una competición con la división y el grupo corregidos
    When pasa la ingesta de la competición
    Then la fila de la competición en Competiciones tiene el nombre con la división y el grupo corregidos

  @ui
  Scenario Outline: Con <campo> vacío, la ventana de la competición no guarda
    Given en la temporada en curso de mi club juega un equipo
    And en Competiciones, en la ventana de la competición, he vaciado <campo>
    When pulso el botón "Guardar" de la ventana de la competición
    Then la ventana de la competición avisa bajo <campo> de que no puede quedar vacío
    And la ventana de la competición sigue abierta

    Examples:
      | campo         |
      | «División»    |
      | «Grupo»       |

  @e2e
  Scenario: «Cancelar» no guarda nada de lo escrito en la ventana de la competición
    Given en la temporada en curso de mi club juega un equipo en una competición sin tramos
    And en Competiciones, en la ventana de la competición, he escrito otra división y unos umbrales de menor a mayor
    When pulso el botón "Cancelar" de la ventana de la competición
    Then la fila de la competición tiene el nombre que tenía
    And la columna «Tramos de sanción» de la fila de la competición dice "Sin tramos"

  # ── Los tramos ──

  @ui
  Scenario: Al escribir los umbrales, la ventana enseña los tramos que salen
    Given en la temporada en curso de mi club juega un equipo en una competición sin tramos
    And estoy en Competiciones, en la ventana de la competición
    When escribo unos umbrales de menor a mayor en el campo de los tramos
    Then debajo del campo de los tramos dice cada tramo, «De 0 a» el primer umbral y cada uno desde el anterior más uno

  @ui
  Scenario: La ventana avisa de que los tramos cuentan todas las amarillas de la temporada
    Given en la temporada en curso de mi club juega un equipo
    When abro la ventana de la competición en Competiciones
    Then la ventana de la competición dice "Cuenta todas las amarillas de la temporada, también las de antes del cambio"

  @e2e
  Scenario Outline: Guardar unos umbrales en una competición <cuál> deja esos tramos en su fila
    Given en la temporada en curso de mi club juega un equipo en una competición <cuál>
    And en Competiciones, en la ventana de la competición, he escrito otros umbrales de menor a mayor
    When pulso el botón "Guardar" de la ventana de la competición
    Then la columna «Tramos de sanción» de la fila de la competición dice los umbrales nuevos, separados por « · »

    Examples:
      | cuál        |
      | sin tramos  |
      | con tramos  |

  @e2e
  Scenario: Vaciar los umbrales borra los tramos
    Given en la temporada en curso de mi club juega un equipo en una competición con tramos
    And en Competiciones, en la ventana de la competición, he vaciado el campo de los tramos
    When pulso el botón "Guardar" de la ventana de la competición
    Then la columna «Tramos de sanción» de la fila de la competición dice "Sin tramos"

  @ui
  Scenario: Con el campo de los tramos vacío, la ventana dice que no hay sanción por acumulación
    Given en la temporada en curso de mi club juega un equipo en una competición con tramos
    And estoy en Competiciones, en la ventana de la competición
    When vacío el campo de los tramos
    Then debajo del campo de los tramos dice "Sin sanción por acumulación de amarillas"

  @ui
  Scenario Outline: Unos umbrales <cómo> no se guardan
    Given en la temporada en curso de mi club juega un equipo
    And en Competiciones, en la ventana de la competición, he escrito unos umbrales <cómo>
    When pulso el botón "Guardar" de la ventana de la competición
    Then la ventana de la competición avisa bajo el campo de los tramos de que van de menor a mayor
    And la ventana de la competición sigue abierta

    Examples:
      | cómo                           |
      | con uno menor que el anterior  |
      | con uno repetido               |
      | con un cero                    |
      | con algo que no es un número   |
