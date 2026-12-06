<!-- Las cifras y los goles del jugador en su ficha (plan R10, decisión 7; DW-43), entre sus datos y sus ausencias. Las
     cifras, en recuadros: una sección, o, si jugó con más de un equipo, el total y una por equipo. Debajo, sus goles
     en tres bloques (marcados, encajados y en propia puerta), con el área y la figura de la pestaña Estadísticas
     (GoalBreakdownBlock); uno sin goles, solo su título y «Ninguno». Los pide ella: si fallan, el error va aquí y la
     ficha se queda. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import GoalBreakdownBlock from '../../components/GoalBreakdownBlock.vue'
import LoadError from '../../components/LoadError.vue'
import { goalSections, statsSections } from './seasonStats'

type PlayerStats = components['schemas']['PlayerStatsResponse']

const props = defineProps<{ playerId: string }>()

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | { kind: 'ready'; stats: PlayerStats }
const state = ref<State>({ kind: 'loading' })
const sections = computed(() => (state.value.kind === 'ready' ? statsSections(state.value.stats) : []))
const goals = computed(() => (state.value.kind === 'ready' ? goalSections(state.value.stats) : []))

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  state.value = { kind: 'loading' }
  try {
    const found = await asResult(
      api.GET('/players/{playerId}/stats', { params: { path: { playerId: props.playerId } }, signal: leaving.signal }),
    )
    state.value = found.ok ? { kind: 'ready', stats: found.data } : { kind: 'error', error: found.error }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch(() => props.playerId, load, { immediate: true })
</script>

<template>
  <p
    v-if="state.kind === 'loading'"
    role="status"
  >
    Cargando sus cifras…
  </p>
  <LoadError
    v-else-if="state.kind === 'error'"
    :message="`No se han podido pedir sus cifras. ${state.error.message}`"
    :code="state.error.code"
    :retry="state.error.retry"
    @retry="load()"
  />
  <template v-else>
    <section
      v-for="section in sections"
      :key="section.title"
      class="stats"
      :aria-label="section.title"
    >
      <h2>{{ section.title }}</h2>
      <dl class="boxes">
        <div
          v-for="box in section.boxes"
          :key="box.label"
          :class="['box', box.tone]"
        >
          <dt>{{ box.label }}</dt>
          <dd class="value">
            {{ box.value }}
          </dd>
          <dd
            v-if="box.note"
            class="note"
          >
            {{ box.note }}
          </dd>
        </div>
      </dl>
    </section>

    <div class="goals">
      <template
        v-for="section in goals"
        :key="section.title"
      >
        <GoalBreakdownBlock
          v-if="section.view"
          :view="section.view"
        />
        <section
          v-else
          class="none"
          :aria-label="section.title"
        >
          <h2>{{ section.title }}</h2>
          <p>Ninguno</p>
        </section>
      </template>
    </div>
  </template>
</template>

<style scoped>
.stats {
  margin: 1.25rem 0;
}
h2 {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
  font-weight: 700;
}
/* Los recuadros, tantos por fila como quepan. */
.boxes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.5rem;
  margin: 0;
}
.box {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
}
.box dt {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
}
.box dd {
  margin: 0;
}
.value {
  font-size: 1.375rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.note {
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
}
/* «Sanción a»: con 1 amarilla, en ámbar; su explicación, en gris y más pequeña. */
.urgent .value {
  color: var(--p-estado-aviso);
}
.muted .value {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
}
.goals {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 1.25rem 0;
}
.none {
  padding: 0.875rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
}
.none p {
  margin: 0;
  color: var(--p-text-muted-color);
}
</style>
