# El directo: la web del móvil para apuntar el partido mientras se juega (plan Acta en directo, §6 y §7; D-164 a
# D-170, DW-46 a DW-57). Las pantallas: la de los titulares, la principal (el reloj, el marcador, «Lo último» y los
# cuatro botones) y las hojas del gol, de la tarjeta y del cambio.
# Lo de antes de cada escenario (la convocatoria, los titulares, el reloj, las tarjetas y los cambios) se apunta por la
# API, como lo dejaría el móvil; lo que se comprueba se lee por la API (`listGoals`, `listCards`,
# `listSubstitutions`, `listAppearances` y el reloj del partido). Los jugadores, al azar.
#
# Lo que no tiene escenario, y por qué:
# - El minuto en el descuento (30+2'), la 2ª parte que sigue la cuenta y el minuto en el descanso: pruebas de piezas
#   del reloj (`clock.test.ts`); aquí, el minuto de la 1ª parte.
# - Lo que dicen las hojas de cada caso (la asistencia, el gol en propia puerta, la roja directa, el expulsado que no
#   puede volver, el cambio con un expulsado…): pruebas de piezas de cada hoja. Las reglas del gol, las mismas que en
#   el acta (acta-goles.feature).
# - El reenvío de un evento que ya llegó (D-165) y la marca del reloj que ya estaba (D-168): pruebas del servidor.
# - Deshacer un cambio o una tarjeta nueva: las mismas cuentas que el gol y la segunda amarilla, en pruebas de piezas
#   del almacén del directo (`store.test.ts`).
# - Recargar la página con cosas por enviar: pruebas de piezas del almacén (la copia, la cola y lo mío se guardan en
#   el navegador).
# - Dos móviles a la vez: no se controla (D-168).
# - El móvil de verdad: lo mira axe en los dos modos y la revisión a mano.
#
# Vocabulario de los pasos (además del de acta.feature):
# - «el partido de hoy»: el del equipo en la jornada en curso, que la Federación falsa mueve a hoy con la hora de
#   comienzo dentro de una hora (las 23:59 si la hora ya es de mañana), y que trae la ingesta. Su acta está abierta:
#   se abre dos horas antes de la hora (D-164).
# - «con convocados»: en la convocatoria del partido de hoy, con «Convocado sin minutos», los que juegan en el campo
#   en la modalidad del equipo (11, 7 o 5) y dos más. Uno de ellos es portero, y el único portero.
# - «con titulares»: los mismos convocados, pero los del campo con «Jugado» y titulares (DW-52), el portero entre
#   ellos; los dos de más, en el banquillo, con «Convocado sin minutos».
# - «en juego»: el reloj del directo con «Comienzo 1ª parte» de hace diez minutos y medio; el minuto del reloj es el
#   11. «En la 2ª parte»: también con «Fin 1ª parte» y «Comienzo 2ª parte».
# - «el directo»: la web del móvil (`/temporadas/:temporada/partidos/:id/directo`); «la principal», su pantalla
#   principal; «los titulares», su pantalla de titulares (`…/directo/titulares`).
# - «la hoja del gol nuestro», «la del gol rival», «la de la tarjeta» y «la del cambio»: las que abren los cuatro
#   botones de la principal.
# - «un jugador del campo» y «uno del banquillo»: un titular que no es el portero, y uno de los dos de más.
# - «sin conexión»: el navegador sin red, como en el campo sin cobertura.
# - «lo apuntado del partido»: lo guardado en el servidor, leído por la API.
Feature: El directo

  # ── Entrar ──

  @e2e
  Scenario: «▶ Directo», junto al «Próximo» de la portada, lleva a los titulares del partido de hoy
    Given el equipo tiene el partido de hoy con convocados
    And estoy en la portada de mi club
    When pulso "▶ Directo" en la fila del equipo de la portada
    Then estoy en los titulares del partido de hoy

  @ui
  Scenario: El acta del partido de hoy tiene «▶ Directo»
    Given el equipo tiene el partido de hoy
    When abro el acta del partido de hoy
    Then el acta tiene el enlace "▶ Directo"

  @ui
  Scenario Outline: El acta de <un partido> no tiene «▶ Directo»
    Given el equipo tiene <un partido>
    When abro el acta del <partido>
    Then el acta no tiene el enlace "▶ Directo"

    Examples:
      | un partido                     | partido                     |
      | un partido por jugar           | partido por jugar           |
      | un partido jugado sin acta     | partido jugado sin acta     |
      | un partido con el acta cargada | partido con el acta cargada |

  # ── Los titulares ──

  @e2e
  Scenario: «Al partido» deja con «Jugado» y titulares a los que he tocado, y lleva a la principal
    Given el equipo tiene el partido de hoy con convocados
    And en los titulares del partido de hoy he tocado a los que juegan en el campo
    When pulso "Al partido →" en los titulares
    Then en lo apuntado del partido, los que he tocado tienen «Jugado» y son titulares
    And en lo apuntado del partido, los otros dos siguen con «Convocado sin minutos»
    And estoy en la principal del partido de hoy

  @ui
  Scenario: Los titulares del partido salen ya marcados al volver a su pantalla
    Given el equipo tiene el partido de hoy con titulares
    When abro los titulares del partido de hoy
    Then en los titulares están marcados los titulares del partido, y solo ellos
    And los titulares dicen que están todos

  # ── El reloj ──

  @e2e
  Scenario: «▶ Comienzo 1ª parte» pone el reloj en marcha en el minuto 1
    Given el equipo tiene el partido de hoy con titulares
    And he abierto la principal del partido de hoy
    When pulso "▶ Comienzo 1ª parte" en la principal
    Then el reloj de la principal dice "1'" y "1ª parte"
    And el reloj del partido tiene apuntado el comienzo de la 1ª parte

  @ui
  Scenario: Terminar la 1ª parte pide un segundo toque; con uno, no se apunta nada
    Given el equipo tiene el partido de hoy con titulares, en juego
    And he abierto la principal del partido de hoy
    When pulso "⏹ Fin 1ª parte" en la principal
    Then el botón del reloj de la principal dice "¿Seguro? Toca otra vez"
    And el reloj del partido no tiene apuntado el fin de la 1ª parte

  @e2e
  Scenario: «⏹ Fin partido» calcula los minutos de cada jugador, con un cambio
    Given el equipo tiene el partido de hoy con titulares, en la 2ª parte
    And en el minuto "30" del partido de hoy un jugador del campo ha salido por uno del banquillo
    And en la principal del partido de hoy he pulsado una vez "⏹ Fin partido"
    When pulso "¿Seguro? Toca otra vez" en la principal
    Then en lo apuntado del partido, los titulares que no han salido tienen jugada la duración del partido
    And en lo apuntado del partido, el que ha salido tiene jugados "30" minutos
    And en lo apuntado del partido, el que ha entrado tiene jugado lo que quedaba desde el minuto "30"

  # ── El gol ──

  @e2e
  Scenario: «Siguiente» ya apunta el gol nuestro con su goleador y el minuto del reloj
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la hoja del gol nuestro he tocado a un jugador del campo
    When pulso "Siguiente" en la hoja del gol
    Then lo apuntado del partido tiene un gol del equipo, de ese jugador, en el minuto del reloj

  @e2e
  Scenario: «Guardar» completa el gol con su zona, su parte del cuerpo y su comentario
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la hoja del gol nuestro he pulsado "Siguiente" con un jugador del campo
    And en la 2ª pantalla de la hoja del gol he elegido una zona, una parte del cuerpo y he escrito un comentario
    When pulso "Guardar" en la hoja del gol
    Then lo apuntado del partido tiene ese gol con esa zona, esa parte del cuerpo y ese comentario

  @e2e
  Scenario: En un gol del rival encaja el portero que está en el campo
    Given el equipo tiene el partido de hoy con titulares, en juego
    And he abierto la hoja del gol rival desde la principal
    When pulso "Siguiente" en la hoja del gol
    Then lo apuntado del partido tiene un gol del rival en el minuto del reloj, encajado por el portero titular

  # ── La tarjeta ──

  @e2e
  Scenario: Una amarilla se apunta con el minuto del reloj
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la hoja de la tarjeta he elegido "Amarilla" y a un jugador del campo
    When pulso "Guardar" en la hoja de la tarjeta
    Then lo apuntado del partido tiene una amarilla de ese jugador en el minuto del reloj

  @e2e
  Scenario: La segunda amarilla convierte la primera en roja por segunda amarilla
    Given el equipo tiene el partido de hoy con titulares, en juego
    And un jugador del campo tiene una amarilla en el minuto "5"
    And en la hoja de la tarjeta he elegido "Amarilla" y a ese jugador
    When pulso "Guardar" en la hoja de la tarjeta
    Then lo apuntado del partido tiene de ese jugador una sola tarjeta, roja por segunda amarilla, en el minuto del reloj

  # ── El cambio ──

  @e2e
  Scenario: Un cambio de dos por dos queda apuntado con los que salen y los que entran
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la hoja del cambio he tocado a dos jugadores del campo y, tras "Sustituidos por →", a los dos del banquillo
    When pulso "Guardar 2 cambios" en la hoja del cambio
    Then lo apuntado del partido tiene un cambio en el minuto del reloj, con esos que salen y esos que entran
    And en lo apuntado del partido, los dos que entran tienen «Jugado»

  # ── Sin cobertura ──

  @ui
  Scenario: Sin conexión, la principal dice cuántos faltan por enviar
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la hoja del gol nuestro he pulsado "Siguiente" sin conexión con un jugador del campo
    When pulso "✕ Volver sin detalle" en la hoja del gol
    Then la principal dice "⏳ 1 por enviar · sin conexión"

  @e2e
  Scenario: Un gol apuntado sin conexión se envía al volver la conexión
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la principal del partido de hoy he apuntado sin conexión un gol nuestro de un jugador del campo
    When vuelve la conexión
    Then lo apuntado del partido tiene un gol del equipo, de ese jugador, en el minuto del reloj

  # ── Deshacer ──

  @e2e
  Scenario: «Deshacer» quita el último gol apuntado
    Given el equipo tiene el partido de hoy con titulares, en juego
    And en la principal del partido de hoy he apuntado un gol nuestro de un jugador del campo
    When pulso "↶ Deshacer" en la principal
    Then lo apuntado del partido no tiene goles

  @e2e
  Scenario: «Deshacer» devuelve a amarilla una segunda amarilla
    Given el equipo tiene el partido de hoy con titulares, en juego
    And un jugador del campo tiene una amarilla en el minuto "5"
    And en la principal del partido de hoy le he puesto la segunda amarilla a ese jugador
    When pulso "↶ Deshacer" en la principal
    Then lo apuntado del partido tiene de ese jugador una sola tarjeta, amarilla, en el minuto "5"
