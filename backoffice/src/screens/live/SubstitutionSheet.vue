<!-- La hoja del cambio del directo (AD.11, maqueta 4): `…/directo/cambio?minuto=27`. Varios a la vez y **sin emparejar**
     (D-169). 1ª pantalla: se tocan todos los que salen (los del campo) y «Sustituidos por». 2ª: se tocan los que entran
     (los del banquillo, también el que salió antes y vuelve); «Guardar», con tantos como salen, graba el cambio con el
     id del móvil (D-165) y vuelve a la principal. El minuto, el del reloj al tocar el botón (D-169). -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import LoadError from '../../components/LoadError.vue'
import { eventMinute } from './clock'
import { type LiveData, fetchLive } from './fetchLive'
import { livePath } from './live'
import PlayerTiles from './PlayerTiles.vue'
import { fieldAndBench, newId, pendingBanner } from './sheet'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })
const step = ref<1 | 2>(1)
const leaving = ref<string[]>([])
const entering = ref<string[]>([])
const minute = ref(0)
const sending = ref(false)
const failure = ref<ShownError>()

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const controller = new AbortController()
  pending = controller
  state.value = { kind: 'loading' }
  try {
    const result = await fetchLive(String(route.params.temporada), String(route.params.id), controller.signal)
    if (!result.ok) {
      state.value = { kind: 'error', error: result.error }
      return
    }
    state.value = { kind: 'ready', ...result.data }
    const fromQuery = Number(route.query.minuto)
    minute.value = Number.isInteger(fromQuery) && fromQuery >= 0
      ? fromQuery
      : eventMinute(result.data.match.clock, new Date(), result.data.match.matchDurationMinutes)
  } catch (error) {
    if (controller.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const backPath = computed(() => (ready.value ? livePath(ready.value.season.label, ready.value.match.id) : '/'))
const teamId = computed(() => (ready.value ? (ready.value.match.home.isOwn ? ready.value.match.home.teamId : ready.value.match.away.teamId) : ''))
const lists = computed(() =>
  ready.value ? fieldAndBench(ready.value.appearances, ready.value.substitutions, ready.value.cards, ready.value.players) : { field: [], bench: [] },
)
const nameOf = (id: string) => [...lists.value.field, ...lists.value.bench].find((t) => t.playerId === id)?.name ?? '—'
const out = computed(() => leaving.value.length)
const into = computed(() => entering.value.length)
const subtitle = computed(() => {
  if (step.value === 1) return out.value ? leaving.value.map(nameOf).join(', ') : 'quién sale'
  if (into.value === out.value) return 'listo para guardar'
  if (into.value < out.value) return `falta${out.value - into.value === 1 ? '' : 'n'} ${out.value - into.value}`
  return `entran ${into.value - out.value} más de los que salen`
})

const toggled = (list: string[], playerId: string) => (list.includes(playerId) ? list.filter((id) => id !== playerId) : [...list, playerId])

function toggleOut(playerId: string) {
  leaving.value = toggled(leaving.value, playerId)
}

function toggleIn(playerId: string) {
  entering.value = toggled(entering.value, playerId)
}

async function save() {
  const shown = ready.value
  if (!shown || into.value !== out.value || out.value === 0 || sending.value) return
  sending.value = true
  failure.value = undefined
  const result = await asResult(
    api.POST('/substitutions', {
      body: { id: newId(), matchId: shown.match.id, teamId: teamId.value, minute: minute.value, playersOut: leaving.value, playersIn: entering.value },
    }),
  )
  sending.value = false
  if (!result.ok) {
    failure.value = result.error
    return
  }
  pendingBanner.value = `✓ Salen ${leaving.value.map(nameOf).join(', ')} · entran ${entering.value.map(nameOf).join(', ')} · ${minute.value}'`
  router.push(backPath.value)
}
</script>

<template>
  <div class="sheet">
    <header class="top">
      <RouterLink
        class="close"
        :to="backPath"
        aria-label="Cancelar"
      >
        ✕
      </RouterLink>
      <h1>
        🔁 {{ step === 1 ? (out ? `Salen ${out}` : 'Cambios') : `Salen ${out} · entran ${into}` }}
        <small>{{ subtitle }}</small>
      </h1>
      <span class="minute">{{ minute }}'</span>
    </header>

    <p
      v-if="state.kind === 'loading'"
      role="status"
      class="body"
    >
      Cargando…
    </p>
    <div
      v-else-if="state.kind === 'error'"
      class="body"
    >
      <LoadError
        :message="state.error.message"
        :code="state.error.code"
        :retry="state.error.retry"
        @retry="load"
      />
    </div>

    <template v-else>
      <main
        v-if="step === 1"
        class="body"
      >
        <h2>Toca a todos los que salen</h2>
        <PlayerTiles
          :tiles="lists.field"
          :picked="leaving"
          label="Salen"
          @pick="toggleOut"
        />
      </main>
      <main
        v-else
        class="body"
      >
        <button
          type="button"
          class="leaving"
          @click="step = 1"
        >
          <small>⬇ Salen {{ out }}</small>{{ leaving.map(nameOf).join(', ') }}
        </button>
        <h2>Toca a los que entran · {{ into }} de {{ out }}</h2>
        <PlayerTiles
          :tiles="lists.bench"
          :picked="entering"
          label="Entran"
          @pick="toggleIn"
        />
      </main>

      <p
        v-if="failure"
        role="alert"
        class="failure"
      >
        {{ failure.message }}
      </p>

      <footer :class="['bottom', { two: step === 2 }]">
        <button
          v-if="step === 1"
          type="button"
          class="main"
          :disabled="out === 0"
          @click="step = 2"
        >
          {{ out === 1 ? 'Sustituido por →' : 'Sustituidos por →' }}
        </button>
        <template v-else>
          <button
            type="button"
            class="secondary"
            @click="step = 1"
          >
            ← Atrás
          </button>
          <button
            type="button"
            class="main"
            :disabled="into !== out || sending"
            @click="save"
          >
            {{ out === 1 ? 'Guardar' : `Guardar ${out} cambios` }}
          </button>
        </template>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.sheet {
  max-width: 26rem;
  min-height: 100dvh;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--p-fondo);
}
.top {
  display: grid;
  grid-template-columns: 3rem 1fr auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.close {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  color: var(--p-text-color);
  font-size: 1.3rem;
  text-decoration: none;
}
h1 {
  margin: 0;
  font-size: 1.2rem;
}
h1 small {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
}
.minute {
  font-size: 1.4rem;
  font-weight: 800;
}
.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem;
}
h2 {
  margin: 0;
  font-size: 0.95rem;
  color: var(--p-text-muted-color);
}
.leaving {
  padding: 0.625rem 0.75rem;
  border: 2px solid var(--p-estado-aviso);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
}
.leaving small {
  display: block;
  color: var(--p-estado-aviso);
  font-size: 0.75rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
.failure {
  margin: 0;
  padding: 0.5rem 0.75rem;
  color: var(--p-estado-fallo);
  font-weight: 700;
}
.bottom {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem calc(0.625rem + env(safe-area-inset-bottom));
  border-top: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.bottom.two {
  grid-template-columns: 1fr 1.8fr;
}
.bottom button {
  min-height: 3.75rem;
  border-radius: 1rem;
  font: inherit;
  font-size: 1.1rem;
  font-weight: 800;
  cursor: pointer;
}
.main {
  border: none;
  background: var(--p-directo-cambio);
  color: var(--p-directo-sobre);
}
.main:disabled {
  background: var(--p-secundario-fondo);
  color: var(--p-text-muted-color);
  cursor: default;
}
.secondary {
  border: 2px solid var(--p-text-color);
  background: var(--p-content-background);
  color: var(--p-text-color);
}
</style>
