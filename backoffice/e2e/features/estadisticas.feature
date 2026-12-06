# La pestaña Estadísticas de la ficha del equipo (plan R10, §3 y decisiones 1 a 3 y 6; D-48, D-132, D-152, D-156,
# DW-39 y DW-40).
# Los partidos, sus resultados, sus convocatorias y sus goles de antes de cada escenario se apuntan por la API
# (`createAppearance`, `createGoal`), y los goleadores de la liga, con la ingesta de la federación falsa. Los jugadores
# y los datos de cada gol, al azar dentro de lo que dice el escenario.
#
# Lo que no tiene escenario, y por qué:
# - Los colores, su intensidad, el volteo de los iconos y los lados vistos desde el equipo que ataca: pruebas de piezas.
# - Cambiar un dibujo SVG: lo explica el README de su carpeta.
# - Cada cifra del desglose una a una (lado del ataque, lado del remate, parte del cuerpo, jugada, asistencia): las
#   cuentas, pruebas del servidor; aquí, la zona, que tiene la regla de los penaltis, y la propia puerta.
# - Una federación que no publica goleadores, con su ingesta: la federación falsa es la RFFM; se prueba con una
#   competición cuyos goleadores están vacíos.
#
# Vocabulario de los pasos:
# - «la pestaña Estadísticas»: la de la ficha del equipo, entre «Resultados» y «Plantilla».
# - «el recuadro Equipo», «el recuadro Liga» y «la tabla Rendimiento»: los tres primeros bloques de la pestaña.
# - «el bloque de goles marcados» y «el bloque de goles encajados»: los dos del desglose, cada uno con su cabecera
#   («Completados: N de M»), el dibujo del área con sus cifras y la figura del jugador con las suyas.
# - «un gol completado»: uno con el dato que se cuenta (para la zona, con zona). «Partidos jugados»: los de «Jugado»
#   en la convocatoria; los de «Convocado sin minutos» no cuentan (D-132).
# - Las zonas: «Área pequeña», «Área grande», «Penalti» y «Fuera del área» (DW-39). Un penalti cuenta solo en
#   «Penalti», no en «Área grande».
# - «pp»: en propia puerta. Un gol en propia puerta del rival cuenta en los marcados; uno nuestro, en los encajados.
Feature: Las estadísticas de un equipo

  # ── Entrar ──

  @e2e
  Scenario: La pestaña Estadísticas de la ficha enseña las estadísticas del equipo
    Given un equipo de mi club ha jugado partidos en la temporada en curso
    And estoy en la ficha del equipo, en la temporada en curso
    When pulso la pestaña "Estadísticas" de la ficha
    Then la pestaña Estadísticas tiene el recuadro Equipo, el recuadro Liga y la tabla Rendimiento
    And la pestaña Estadísticas tiene el bloque de goles marcados y el bloque de goles encajados

  @ui
  Scenario: Un equipo sin partidos jugados lo dice, en vez de las estadísticas
    Given un equipo de mi club no ha jugado ningún partido en la temporada en curso
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la pestaña Estadísticas dice que el equipo aún no ha jugado
    And la pestaña Estadísticas no tiene el bloque de goles marcados

  # ── Los goleadores ──

  @ui
  Scenario: El recuadro Equipo tiene a los 3 que más goles han marcado, con su media por partido jugado
    Given un equipo de mi club tiene 4 goleadores con distinto número de goles en la temporada en curso
    And uno de los 3 primeros goleadores ha estado convocado sin minutos en algún partido
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then el recuadro Equipo tiene a los 3 primeros goleadores, de más a menos goles
    And cada goleador del recuadro Equipo tiene sus goles y su media entre sus partidos jugados

  @ui
  Scenario: El recuadro Liga tiene a los 3 primeros de la federación, y los empatados comparten puesto
    Given la federación publica en la competición del equipo goleadores con dos empatados en el segundo puesto
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then el recuadro Liga tiene a los 3 primeros goleadores de la federación, con su equipo y sus goles
    And los dos empatados del recuadro Liga tienen el mismo puesto

  @ui
  Scenario: El recuadro Liga tiene debajo al mejor goleador del equipo, con su puesto en la liga
    Given la federación publica en la competición del equipo goleadores, y el mejor del equipo no está entre los 3 primeros
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then el recuadro Liga tiene debajo, resaltado, al mejor goleador del equipo
    And el mejor goleador del equipo tiene en el recuadro Liga su puesto en la liga

  @ui
  Scenario: Sin goleadores de la federación, la pestaña no tiene el recuadro Liga
    Given la competición del equipo no tiene goleadores de la federación
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la pestaña Estadísticas no tiene el recuadro Liga
    And la pestaña Estadísticas tiene el recuadro Equipo

  # ── El rendimiento ──

  @ui
  Scenario: La tabla Rendimiento cuenta los partidos en total, en casa y fuera
    Given un equipo de mi club ha ganado, empatado y perdido partidos en casa y fuera en la temporada en curso
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la fila "Total" de la tabla Rendimiento tiene los partidos jugados, ganados, empatados, perdidos, los goles a favor, en contra y los puntos
    And la fila "En casa" de la tabla Rendimiento tiene lo mismo, de los partidos en casa
    And la fila "Fuera" de la tabla Rendimiento tiene lo mismo, de los partidos fuera

  @ui
  Scenario: La racha tiene los 5 últimos resultados, el más reciente a la izquierda
    Given un equipo de mi club ha jugado más de 5 partidos en la temporada en curso, sin el mismo resultado en todos
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la racha de la fila "Total" de la tabla Rendimiento tiene los resultados de los 5 últimos partidos, el más reciente a la izquierda

  # ── El desglose de goles ──

  @ui
  Scenario: La cabecera de cada bloque de goles dice cuántos están completados
    Given un equipo de mi club ha marcado y encajado goles en la temporada en curso, unos completados y otros no
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la cabecera del bloque de goles marcados dice "Completados:" con los completados y el total de marcados
    And la cabecera del bloque de goles encajados dice "Completados:" con los completados y el total de encajados

  @ui
  Scenario Outline: Un gol marcado <dónde> cuenta en «<zona>»
    Given un equipo de mi club ha marcado en la temporada en curso un solo gol completado, <dónde>
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la cifra "<zona>" del bloque de goles marcados es 1
    And las demás zonas del bloque de goles marcados son 0

    Examples:
      | dónde                                  | zona          |
      | en el área pequeña                     | Área pequeña  |
      | en el área grande, de jugada           | Área grande   |
      | de penalti                             | Penalti       |
      | fuera del área                         | Fuera del área |

  @ui
  Scenario: Un gol en propia puerta del rival cuenta en los marcados, entre paréntesis
    Given un equipo de mi club ha marcado en la temporada en curso goles completados en el área grande, uno de ellos en propia puerta del rival
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la cabecera del bloque de goles marcados dice "(1 en propia puerta)"
    And la cifra "Área grande" del bloque de goles marcados cuenta todos, con "(1 pp)"

  @ui
  Scenario: Sin goles en propia puerta, el bloque no tiene paréntesis
    Given un equipo de mi club ha marcado en la temporada en curso goles completados en el área grande, ninguno en propia puerta
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then la cabecera del bloque de goles marcados no dice "en propia puerta"
    And la cifra "Área grande" del bloque de goles marcados no tiene "pp"

  @ui
  Scenario: Un gol sin lado del ataque no se pinta en el área, pero cuenta en sus cifras
    Given un equipo de mi club ha marcado en la temporada en curso un solo gol, tras falta y sin lado del ataque
    When abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso
    Then el dibujo del área del bloque de goles marcados no tiene ningún gol tras falta en ningún lado
    And la cifra "Tras una falta" del bloque de goles marcados es 1
