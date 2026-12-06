<!-- El dibujo del área del desglose de goles (plan R10, decisiones 2 y 18; DW-39, DW-40; D-163): las nueve casillas
     (cada zona por el lado del remate, sin penaltis ni faltas directas), el punto de penalti, los banderines y, a cada lado del ataque, los tres iconos con su cifra y
     el total de ese lado. Más goles, color más intenso. El dibujo y los iconos salen de sus ficheros
     (goal-drawings/): aquí solo se colorean y se rellenan. Lo mismo lo dice el texto de al lado, así que el lector
     de pantalla se lo salta. -->
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { type IconPose, paint, placeIcon, placeText, prepareDrawing } from './drawing'
import { heat, type PitchCounts, type PitchZone, type Side } from './goalBreakdown'
import flagIcon from './goal-drawings/banderin.svg?raw'
import pitchDrawing from './goal-drawings/campo.svg?raw'
import directIcon from './goal-drawings/falta-directa.svg?raw'
import playIcon from './goal-drawings/jugada.svg?raw'
import afterFoulIcon from './goal-drawings/tras-falta.svg?raw'

const props = defineProps<{ counts: PitchCounts }>()
const holder = ref<HTMLElement>()

const sides: Side[] = ['izquierda', 'centro', 'derecha']
const zones: [PitchZone, string][] = [
  ['areaChica', 'area-chica'],
  ['areaGrande', 'area-grande'],
  ['fueraArea', 'fuera-area'],
]
const icons = [
  { key: 'trasFalta', name: 'tras-falta', raw: afterFoulIcon },
  { key: 'faltaDirecta', name: 'falta-directa', raw: directIcon },
  { key: 'juegoAbierto', name: 'jugada', raw: playIcon },
] as const

// El color de una zona: el del bloque (verde o rojo), más o menos mezclado con el gris del dibujo.
function color(count: number, max: number): string {
  const share = heat(count, max)
  return share === 0 ? 'var(--dibujo-vacio)' : `color-mix(in srgb, var(--dibujo-tono) ${share}%, var(--dibujo-vacio))`
}

// El de un icono: sin goles, un gris más claro que el campo, para que se vea qué jugada es.
function iconColor(count: number, max: number): string {
  const share = heat(count, max)
  return share === 0 ? 'var(--dibujo-icono-vacio)' : `color-mix(in srgb, var(--dibujo-tono) ${share}%, var(--dibujo-icono-vacio))`
}

function draw() {
  if (!holder.value) return
  const { cells, penalti, plays, corners, sideTotals } = props.counts
  const svg = prepareDrawing(pitchDrawing)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  const zoneMax = Math.max(penalti, ...zones.flatMap(([key]) => sides.map((side) => cells[key][side])))
  for (const [key, name] of zones) {
    for (const side of sides) {
      paint(svg, `${name}-${side}`, color(cells[key][side], zoneMax))
      placeText(svg, `hueco-${name}-${side}`, String(cells[key][side]))
    }
  }
  paint(svg, 'penalti', color(penalti, zoneMax))
  placeText(svg, 'hueco-penalti', String(penalti))

  const iconMax = Math.max(corners.izquierda, corners.derecha, ...sides.flatMap((side) => icons.map((icon) => plays[side][icon.key])))
  for (const side of ['izquierda', 'derecha'] as const) {
    placeIcon(svg, `hueco-icono-banderin-${side}`, flagIcon, side as IconPose, iconColor(corners[side], iconMax), 34)
    placeText(svg, `hueco-banderin-${side}`, String(corners[side]))
  }
  for (const side of sides) {
    for (const icon of icons) {
      const count = plays[side][icon.key]
      placeIcon(svg, `hueco-icono-${icon.name}-${side}`, icon.raw, side, iconColor(count, iconMax), 48)
      placeText(svg, `hueco-${icon.name}-${side}`, String(count))
    }
    placeText(svg, `hueco-total-${side}`, `Total ${sideTotals[side]}`, 'figure total')
  }
  holder.value.replaceChildren(svg)
}

onMounted(draw)
watch(() => props.counts, draw, { deep: true })
</script>

<template>
  <div
    ref="holder"
    class="drawing pitch"
  />
</template>

<style scoped>
.drawing :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
/* Las cifras, en blanco con borde oscuro: se leen sobre el gris y sobre el color más intenso. */
.drawing :deep(.figure) {
  fill: #fff;
  stroke: #111827;
  stroke-width: 4px;
  paint-order: stroke;
  font-size: 20px;
  font-weight: 800;
}
.drawing :deep(.total) {
  font-size: 15px;
  font-weight: 700;
}
</style>
