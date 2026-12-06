<!-- Un bloque del desglose de goles (plan R10, decisión 2; DW-39): «Goles marcados» o «Goles encajados», a todo el
     ancho. Arriba, cuántos están completados, con su barra; debajo, dos filas, cada una con su dibujo a la izquierda
     y sus cifras en texto a la derecha: el área (zona, jugada, lado del ataque y del remate, y la asistencia) y la
     figura del jugador (la parte del cuerpo). En pantallas estrechas, el texto va debajo del dibujo. Verde en los
     marcados y rojo en los encajados; el campo, gris oscuro, para no confundir el césped con los goles. -->
<script setup lang="ts">
import { computed } from 'vue'
import GoalFigure from './GoalFigure.vue'
import GoalPitch from './GoalPitch.vue'
import type { BreakdownView, FigureGroup } from './goalBreakdown'

const props = defineProps<{ view: BreakdownView }>()

const titleId = computed(() => `breakdown-${props.view.tone}`)
const share = (count: number, of: number) => (of > 0 ? `${Math.round((100 * count) / of)}%` : '0%')
const groups = computed<FigureGroup[]>(() => props.view.pitchGroups)
</script>

<template>
  <section
    :class="['breakdown', view.tone]"
    :aria-labelledby="titleId"
  >
    <header class="head">
      <h2
        :id="titleId"
        class="title"
      >
        {{ view.title }}
      </h2>
      <p class="heading">
        {{ view.heading }}
      </p>
      <div
        class="bar"
        aria-hidden="true"
      >
        <span :style="{ width: share(view.completed, view.total) }" />
      </div>
    </header>

    <div class="row">
      <GoalPitch
        class="picture"
        :counts="view.pitch"
      />
      <div class="figures">
        <section
          v-for="group in groups"
          :key="group.title"
          class="group"
        >
          <h3>{{ group.title }}</h3>
          <dl>
            <div
              v-for="line in group.lines"
              :key="line.label"
            >
              <dt>{{ line.label }}</dt>
              <dd>{{ line.value }}</dd>
            </div>
          </dl>
        </section>
        <section class="group">
          <h3>Con asistencia: {{ view.assisted.count }} de {{ view.assisted.of }}</h3>
          <div
            class="bar"
            aria-hidden="true"
          >
            <span :style="{ width: share(view.assisted.count, view.assisted.of) }" />
          </div>
        </section>
      </div>
    </div>

    <div class="row">
      <GoalFigure
        class="picture body"
        :counts="view.body"
      />
      <div class="figures">
        <section class="group">
          <h3>{{ view.bodyGroup.title }}</h3>
          <dl>
            <div
              v-for="line in view.bodyGroup.lines"
              :key="line.label"
            >
              <dt>{{ line.label }}</dt>
              <dd>{{ line.value }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* El gris de lo que no tiene goles y el color del bloque, que mezclan los dibujos. */
.breakdown {
  --dibujo-vacio: #4b5563;
  --dibujo-icono-vacio: #9ca3af;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0.875rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
}
.scored {
  --dibujo-tono: var(--p-estado-bien);
}
.conceded {
  --dibujo-tono: var(--p-estado-fallo);
}
.title {
  margin: 0 0 0.5rem;
  padding-bottom: 0.375rem;
  border-bottom: 1px solid var(--p-content-border-color);
  font-size: 1.125rem;
  font-weight: 700;
}
.heading {
  margin: 0 0 0.375rem;
  font-weight: 600;
}
.bar {
  height: 0.5rem;
  border-radius: 999px;
  background: var(--p-content-border-color);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--dibujo-tono);
}
/* El dibujo a la izquierda y sus cifras a la derecha; en pantallas estrechas, una debajo de otra. */
.row {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 1rem 1.5rem;
  align-items: start;
}
@media (max-width: 48rem) {
  .row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.picture {
  border-radius: 0.5rem;
  overflow: hidden;
  background: #1f2937;
}
.body {
  max-width: 14rem;
  justify-self: center;
  padding: 0.5rem;
}
.figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 0.75rem 1.25rem;
}
.group h3 {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--p-text-muted-color);
}
dl {
  margin: 0;
}
dl div {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.125rem 0;
}
dt,
dd {
  margin: 0;
}
dd {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
