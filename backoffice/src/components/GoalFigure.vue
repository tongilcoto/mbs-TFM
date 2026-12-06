<!-- La figura del jugador del desglose de goles (plan R10, decisión 2; DW-39, DW-40): la cabeza, cada pie y el tronco
     («Otra»), cada una con su cifra y más intensa con más goles. Sale de su fichero (goal-drawings/figura.svg). Lo
     mismo lo dice el texto de al lado, así que el lector de pantalla se la salta. -->
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { paint, placeText, prepareDrawing } from './drawing'
import { type BodyCounts, heat } from './goalBreakdown'
import figureDrawing from './goal-drawings/figura.svg?raw'

const props = defineProps<{ counts: BodyCounts }>()
const holder = ref<HTMLElement>()

function draw() {
  if (!holder.value) return
  const { cabeza, pieIzquierdo, pieDerecho, otro } = props.counts
  const svg = prepareDrawing(figureDrawing)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const max = Math.max(cabeza, pieIzquierdo, pieDerecho, otro)
  const parts = [
    ['cabeza', cabeza],
    ['pie-izquierdo', pieIzquierdo],
    ['pie-derecho', pieDerecho],
    ['otro', otro],
  ] as const
  for (const [name, count] of parts) {
    const share = heat(count, max)
    paint(svg, name, share === 0 ? 'var(--dibujo-vacio)' : `color-mix(in srgb, var(--dibujo-tono) ${share}%, var(--dibujo-vacio))`)
    placeText(svg, `hueco-${name}`, String(count))
  }
  holder.value.replaceChildren(svg)
}

onMounted(draw)
watch(() => props.counts, draw, { deep: true })
</script>

<template>
  <div
    ref="holder"
    class="drawing figure-drawing"
  />
</template>

<style scoped>
.drawing :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.drawing :deep(.figure) {
  fill: #fff;
  stroke: #111827;
  stroke-width: 4px;
  paint-order: stroke;
  font-size: 22px;
  font-weight: 800;
}
</style>
