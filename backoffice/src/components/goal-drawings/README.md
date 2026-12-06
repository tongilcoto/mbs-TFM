# Los dibujos del desglose de goles

Los dibujos de los bloques «Goles marcados» y «Goles encajados» de la pestaña Estadísticas (y, más adelante, de la
ficha del jugador): el área, la figura del jugador y los iconos. Plan R10, decisiones 2, 6 y 18; `DW-39`, `DW-40` y
`D-163`.

**Cambiar un dibujo es sustituir su fichero**, con el mismo nombre de fichero y los mismos nombres dentro. La web no
sabe cómo es cada dibujo: solo busca en él los nombres de esta página, colorea las zonas según los goles y pone las
cifras y los iconos en sus huecos. Lo que no tiene nombre (las líneas del campo, las piernas de la figura) se queda
como venga.

## Los ficheros

| Fichero | Qué es | Quién lo hizo |
|---|---|---|
| `tras-falta.svg` | Icono: el balón y un centro curvo al área | El desarrollador, con la IA de Figma (2026-12-05) |
| `falta-directa.svg` | Icono: el balón y un tiro recto a portería | El desarrollador, con la IA de Figma (2026-12-05) |
| `jugada.svg` | Icono: la conducción y la llegada al área. **Provisional**: es «jugada + centro», y va a ser «jugada + tiro» | El desarrollador, con la IA de Figma (2026-12-05) |
| `banderin.svg` | Icono: el banderín de córner. **Provisional** | Dibujado en la R10.14 |
| `campo.svg` | El área, con sus zonas y sus huecos. **Provisional** | Dibujado en la R10.14 |
| `figura.svg` | El jugador de espaldas, con sus cuatro partes. **Provisional** | Dibujado en la R10.14 |

Si un dibujo se descarga de internet, va con su licencia al lado, como los iconos de Lucide (`../AppIcon.LICENSE.txt`).

## Los iconos

- **Un solo color**: todo lo que se pinta, con `currentColor` (en `stroke` o en `fill`). La web le pone el verde o el
  rojo según los goles, o gris si no hay ninguno.
- **Sin fondo**: nada de un rectángulo detrás del dibujo, que taparía el campo.
- **Dibujado para el lado izquierdo**, con la jugada yendo de abajo a la izquierda hacia la portería, arriba. El del
  lado derecho es el mismo, volteado; y el del centro, el mismo girado 45° hacia la portería. El banderín, para la
  esquina izquierda.
- Cualquier tamaño: la web lo encaja en su hueco. Mejor cuadrado (los de ahora, `viewBox="0 0 128 128"`).

Al exportar desde Figma: quitar el rectángulo del fondo y cambiar el color de las líneas por `currentColor`.

## El campo (`campo.svg`)

El área vista desde el equipo que ataca hacia arriba: **izquierda y derecha son las de quien ataca**.

**Las zonas que se colorean** (cualquier forma: `rect`, `circle`, `path`…). Cada zona, partida en tres columnas por
el lado del remate: cuentan todos los goles menos las faltas directas y los penaltis (decisión 18). La portería y el
resto del césped no se colorean.

| Nombre (`id`) | Qué es |
|---|---|
| `area-chica-<lado>` | El área pequeña, por ese lado del remate |
| `area-grande-<lado>` | El área grande (sin los penaltis), por ese lado del remate |
| `fuera-area-<lado>` | Fuera del área, por ese lado del remate |
| `penalti` | El punto de penalti |

**Los huecos**: un punto invisible (un `circle` con `cx` y `cy`; su tamaño da igual) donde la web pone una cifra o un
icono, centrado en él.

| Nombre (`id`) | Qué pone la web ahí |
|---|---|
| `hueco-area-chica-<lado>`, `hueco-area-grande-<lado>`, `hueco-fuera-area-<lado>` | La cifra de esa casilla |
| `hueco-penalti` | La cifra del penalti |
| `hueco-icono-banderin-izquierda`, `hueco-icono-banderin-derecha` | El icono del banderín |
| `hueco-banderin-izquierda`, `hueco-banderin-derecha` | La cifra de los goles tras córner de ese lado |
| `hueco-icono-tras-falta-<lado>`, `hueco-icono-falta-directa-<lado>`, `hueco-icono-jugada-<lado>` | El icono de esa jugada en ese lado |
| `hueco-tras-falta-<lado>`, `hueco-falta-directa-<lado>`, `hueco-jugada-<lado>` | Su cifra |
| `hueco-total-<lado>` | «Total N»: los goles de ese lado del ataque |

`<lado>` es `izquierda`, `centro` o `derecha`.

## La figura (`figura.svg`)

El jugador **de espaldas**, para que su izquierda sea la izquierda del dibujo, como en el área.

| Nombre (`id`) | Qué es |
|---|---|
| `cabeza`, `pie-izquierdo`, `pie-derecho`, `otro` | Las cuatro partes que se colorean; `otro` es el tronco («Otra») |
| `hueco-cabeza`, `hueco-pie-izquierdo`, `hueco-pie-derecho`, `hueco-otro` | Dónde va la cifra de cada una |

## Cómo probar el cambio

1. Sustituir el fichero, con el mismo nombre.
2. Abrir la web con `npm run dev` y la pestaña Estadísticas de un equipo con goles: el dibujo nuevo sale al momento.
3. `npm test`: las pruebas del desglose comprueban que el dibujo tiene todas las zonas y todos los huecos de esta
   página. Si falta uno, dicen cuál.
