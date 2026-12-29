# La pantalla Club: el nombre, el nombre corto y el escudo del club, con la vista previa de dónde sale cada nombre
# (plan R14, §3 y decisiones 6 y 7; DW-63, D-177).
# Los datos de antes de cada escenario (un nombre corto, un escudo ya puesto, un equipo con su calendario) se ponen por
# la API y por la federación falsa, nunca por la pantalla que se prueba.
#
# Vocabulario de los pasos:
# - «Club»: la pantalla `/club`.
# - «el club, leído del servidor»: lo que devuelve `getClub`.
# - «el nombre» y «el nombre corto»: los dos del club. El corto sale en la cabecera, la pestaña y los avisos con el
#   equipo («Celtic Cadete A»); el largo, en los marcadores («Celtic Castilla A 2 – 1 …»).
# - «Así se verá»: la vista previa bajo los nombres, con una fila por sitio donde sale cada uno.
# - «un escudo PNG transparente» y «un escudo PDF transparente»: dos ficheros de prueba, uno de cada clase, con el
#   fondo transparente; el PDF, con margen vacío alrededor del dibujo.
# - «las muestras del escudo»: las dos cabeceras de muestra, «En el modo oscuro» y «En el modo claro».
#
# Lo que no tiene escenario, y por qué:
# - Los topes de 120 y 40 letras y el recorte del margen del PDF: pruebas de piezas.
# - Los demás rechazos de la imagen (más de 5 MB, demasiados puntos): pruebas del servidor; los mismos que la foto
#   del jugador (R6).
# - Salir con cambios sin guardar: común a toda la web.
Feature: Los datos del club

  # ── La pantalla ──

  @e2e
  Scenario: «Club», en el menú, lleva a la pantalla Club
    Given estoy en la portada de mi club
    When pulso el enlace "Club" del menú
    Then se abre Club

  @ui
  Scenario: Club enseña los nombres del club y lo que no se cambia
    Given mi club tiene un nombre corto distinto de su nombre
    When abro Club
    Then el campo «Nombre» de Club tiene el nombre de mi club
    And el campo «Nombre corto» de Club tiene el nombre corto de mi club
    And Club dice la dirección de mi club, su federación y lo que publica

  @ui
  Scenario: Sin cambios, «Guardar» y «Deshacer los cambios» de Club están apagados
    When abro Club
    Then el botón "Guardar" de Club está apagado
    And el botón "Deshacer los cambios" de Club está apagado

  # ── Los nombres ──

  @e2e
  Scenario: Guardar un nombre corto nuevo lo pone en la cabecera
    Given en Club he escrito un nombre corto distinto del que tiene
    When pulso el botón "Guardar" de Club
    Then la cabecera dice el nombre corto nuevo
    And el club, leído del servidor, tiene el nombre corto nuevo

  @e2e
  Scenario: Guardar un nombre corto nuevo lo pone en la pestaña del navegador
    Given en Club he escrito un nombre corto distinto del que tiene
    When pulso el botón "Guardar" de Club
    Then la pestaña del navegador dice "Club" y el nombre corto nuevo

  @e2e
  Scenario: Guardar un nombre nuevo lo pone en los partidos de la pestaña Resultados
    Given en la temporada en curso de mi club juega un equipo
    And en Club he escrito un nombre distinto del que tiene
    When pulso el botón "Guardar" de Club
    Then en la pestaña Resultados de la ficha del equipo, sus partidos llevan el nombre nuevo con la letra del equipo

  @ui
  Scenario Outline: Con «<campo>» vacío, Club no guarda
    Given en Club he vaciado el campo «<campo>»
    When pulso el botón "Guardar" de Club
    Then Club avisa bajo «<campo>» de que no puede quedar vacío
    And el club, leído del servidor, tiene el <dato> que tenía

    Examples:
      | campo        | dato         |
      | Nombre       | nombre       |
      | Nombre corto | nombre corto |

  @e2e
  Scenario: «Deshacer los cambios» vuelve a los nombres que había
    Given en Club he escrito un nombre y un nombre corto distintos de los que tiene
    When pulso el botón "Deshacer los cambios" de Club
    Then el campo «Nombre» de Club tiene el nombre de mi club
    And el campo «Nombre corto» de Club tiene el nombre corto de mi club
    And el club, leído del servidor, tiene el nombre y el nombre corto que tenía

  @ui
  Scenario Outline: Escribir un <campo> nuevo lo marca en «Así se verá» solo donde sale
    Given estoy en Club
    When escribo un <campo> distinto del que tiene en el campo «<etiqueta>» de Club
    Then «Así se verá» lleva el <campo> nuevo, marcado, en <dónde>
    And las demás filas de «Así se verá» no llevan nada marcado

    Examples:
      | campo        | etiqueta     | dónde                                                                                                                                               |
      | nombre corto | Nombre corto | la cabecera, la pestaña, la ficha del jugador, los refuerzos, la búsqueda de jugadores, la ficha de un equipo que no jugó la temporada y los avisos |
      | nombre       | Nombre       | los marcadores                                                                                                                                      |

  # ── El escudo ──

  @e2e
  Scenario: Poner un escudo PNG lo pone en la cabecera
    Given mi club no tiene escudo
    And estoy en Club
    When elijo un escudo PNG transparente con «Poner escudo»
    Then la cabecera tiene el escudo nuevo

  @e2e
  Scenario: Poner un escudo PDF guarda un PNG que conserva su transparencia
    Given mi club no tiene escudo
    And estoy en Club
    When elijo un escudo PDF transparente con «Poner escudo»
    Then la cabecera tiene el escudo nuevo
    And el escudo del club, leído del servidor, es un PNG con el fondo transparente y sin el margen vacío

  @e2e
  Scenario: Quitar el escudo lo quita de la cabecera
    Given mi club tiene escudo
    And estoy en Club
    When pulso el botón "Quitar" del escudo de Club
    Then la cabecera no tiene escudo
    And el club, leído del servidor, no tiene escudo

  @ui
  Scenario: Con escudo, Club lo enseña en las muestras del modo oscuro y del modo claro
    Given mi club tiene escudo
    When abro Club
    Then la muestra "En el modo oscuro" tiene el escudo y el nombre corto de mi club
    And la muestra "En el modo claro" tiene el escudo y el nombre corto de mi club

  @ui
  Scenario: Un fichero que no es una imagen ni un PDF no se sube, y Club lo dice
    Given mi club no tiene escudo
    And estoy en Club
    When elijo con «Poner escudo» un fichero que no es una imagen ni un PDF
    Then Club avisa de que el escudo tiene que ser PNG, JPEG o PDF
    And el club, leído del servidor, no tiene escudo
