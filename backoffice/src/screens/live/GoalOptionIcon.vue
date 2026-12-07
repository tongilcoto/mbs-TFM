<!-- El dibujito de cada botón de la 2ª pantalla de la hoja del gol, para reconocer la opción de un vistazo. Todo en
     `currentColor`: lo pinta el botón (el tono de su sección; el texto de encima, si está elegido).
     - Tipo de jugada: los iconos del desglose de goles (goal-drawings/), y un penalti dibujado aquí.
     - Zona: el área, con la zona rellena.
     - Parte del cuerpo: el jugador de espaldas (como figura.svg), con la parte rellena.
     - Lado del ataque: una flecha que llega al área por ese lado.
     - Lado del remate: el área, con ese tercio relleno.
     Izquierda y derecha, las de quien ataca hacia arriba, como en Estadísticas. El lector de pantalla se lo salta: el
     botón ya dice su opción. -->
<script setup lang="ts">
import { computed } from 'vue'
import flagIcon from '../../components/goal-drawings/banderin.svg?raw'
import directIcon from '../../components/goal-drawings/falta-directa.svg?raw'
import playIcon from '../../components/goal-drawings/jugada.svg?raw'
import afterFoulIcon from '../../components/goal-drawings/tras-falta.svg?raw'

const props = defineProps<{ kind: 'playType' | 'zone' | 'bodyPart' | 'attackSide' | 'shotSide'; value: string }>()

// La portería, el punto y el balón: el penalti no tiene icono en goal-drawings/.
const penaltyIcon = `<svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M18 60V18H110V60" stroke-width="7" stroke="currentColor" stroke-linejoin="round"/>
<path d="M18 30H110M18 44H110M41 18V60M64 18V60M87 18V60" stroke-width="2.5" stroke="currentColor" opacity="0.5"/>
<path d="M8 60H120" stroke-width="6" stroke="currentColor" stroke-linecap="round"/>
<circle cx="64" cy="104" r="12" fill="currentColor"/>
</svg>`

const playTypeIcons: Record<string, string> = {
  juego_abierto: playIcon,
  falta_directa: directIcon,
  tras_falta: afterFoulIcon,
  tras_corner: flagIcon,
  penalti: penaltyIcon,
}

// Sin los comentarios ni los `id` del fichero: el mismo dibujo puede salir en otra pantalla a la vez.
const playTypeSvg = computed(() =>
  (playTypeIcons[props.value] ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/\sid="[^"]*"/g, ''),
)

const thirds: Record<string, number> = { izquierda: 0, centro: 1, derecha: 2 }
const third = computed(() => thirds[props.value] ?? 1)
</script>

<template>
  <span
    class="icon"
    aria-hidden="true"
  >
    <!-- Los dibujos son ficheros del proyecto, no texto de nadie: v-html sin peligro. -->
    <!-- eslint-disable vue/no-v-html -->
    <span
      v-if="kind === 'playType'"
      class="raw"
      v-html="playTypeSvg"
    />
    <!-- eslint-enable vue/no-v-html -->

    <!-- El área vista desde quien ataca: la portería arriba. -->
    <svg
      v-else-if="kind === 'zone' || kind === 'shotSide' || kind === 'attackSide'"
      viewBox="0 0 60 44"
      fill="none"
    >
      <template v-if="kind === 'zone'">
        <path
          v-if="value === 'fuera_area'"
          d="M2 4H58V42H2Z M14 4V26H46V4Z"
          fill="currentColor"
          fill-rule="evenodd"
          opacity="0.55"
        />
        <path
          v-else-if="value === 'area_penalti'"
          d="M14 4V26H46V4Z M23 4V12H37V4Z"
          fill="currentColor"
          fill-rule="evenodd"
          opacity="0.55"
        />
        <path
          v-else
          d="M23 4V12H37V4Z"
          fill="currentColor"
          opacity="0.75"
        />
      </template>
      <rect
        v-if="kind === 'shotSide'"
        :x="14 + third * (32 / 3)"
        y="4"
        :width="32 / 3"
        height="22"
        fill="currentColor"
        opacity="0.6"
      />
      <path
        d="M2 4H58M14 4V26H46V4M23 4V12H37V4"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <path
        d="M25 4V1H35V4"
        stroke="currentColor"
        stroke-width="2"
      />
      <template v-if="kind === 'attackSide'">
        <path
          v-if="value === 'izquierda'"
          d="M6 42C8 30 12 22 20 15M13 15H20V22"
          stroke="currentColor"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          v-else-if="value === 'derecha'"
          d="M54 42C52 30 48 22 40 15M47 15H40V22"
          stroke="currentColor"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          v-else
          d="M30 42V16M24 22L30 15L36 22"
          stroke="currentColor"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </template>
    </svg>

    <!-- El jugador de espaldas: su izquierda, la izquierda del dibujo. -->
    <svg
      v-else
      viewBox="30 10 140 232"
      class="figure"
    >
      <g
        fill="currentColor"
        opacity="0.3"
      >
        <path d="M60 110L40 175L54 179L72 125Z" />
        <path d="M140 110L160 175L146 179L128 125Z" />
        <path d="M78 150L72 214H92L100 165L108 214H128L122 150Z" />
      </g>
      <path
        d="M70 72H130L140 110L126 156H74L60 110Z"
        fill="currentColor"
        :opacity="value === 'otro' ? 1 : 0.3"
      />
      <circle
        cx="100"
        cy="40"
        r="26"
        fill="currentColor"
        :opacity="value === 'cabeza' ? 1 : 0.3"
      />
      <ellipse
        cx="78"
        cy="226"
        rx="22"
        ry="13"
        fill="currentColor"
        :opacity="value === 'pie_izquierdo' ? 1 : 0.3"
      />
      <ellipse
        cx="122"
        cy="226"
        rx="22"
        ry="13"
        fill="currentColor"
        :opacity="value === 'pie_derecho' ? 1 : 0.3"
      />
    </svg>
  </span>
</template>

<style scoped>
.icon {
  display: grid;
  place-items: center;
  height: 1.9rem;
}
.icon svg,
.raw :deep(svg) {
  display: block;
  height: 1.9rem;
  width: auto;
}
.raw {
  display: contents;
}
</style>
