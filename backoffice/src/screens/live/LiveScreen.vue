<!-- La principal del directo (AD.9, maqueta 1): `/temporadas/:temporada/partidos/:id/directo`. Arriba, el marcador y el
     reloj con su botón, siempre a la vista; en medio, «Lo último»; abajo, donde llega el pulgar, los cuatro botones. Sin
     ningún titular marcado, a los titulares (DW-54, precisado en AD.9). El reloj sale de la hora real de cada
     «Comienzo» (D-166): aguanta que se bloquee el móvil o se recargue la página. Terminar una parte pide un segundo
     toque en 3 s. Las hojas de gol, tarjeta y cambio llegan en AD.10 y AD.11. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import LoadError from '../../components/LoadError.vue'
import { namesOf, teamName } from '../../theme/names'
import { matchPath } from '../team/header'
import { type ClockMark, clockButton, clockReading, eventMinute, markBanner, phaseOf, withMark } from './clock'
import { lastEvents, fieldCounts, scoreOf } from './events'
import { type LiveData, fetchLive } from './fetchLive'
import { livePath, startersPath } from './live'
import { pendingBanner } from './sheet'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })
const now = ref(new Date())
const confirming = ref(false)
const sending = ref(false)
const banner = ref<string>()
const failure = ref<ShownError>()
const modalityNames = namesOf('Modality')

let pending: AbortController | undefined
let tick: ReturnType<typeof setInterval> | undefined
let confirmTimer: ReturnType<typeof setTimeout> | undefined
let bannerTimer: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  tick = setInterval(() => (now.value = new Date()), 1000)
  // Lo que se acaba de grabar en una hoja: la franja arriba, una vez (maqueta).
  if (pendingBanner.value) {
    showBanner(pendingBanner.value)
    pendingBanner.value = undefined
  }
})
onBeforeUnmount(() => {
  pending?.abort()
  clearInterval(tick)
  clearTimeout(confirmTimer)
  clearTimeout(bannerTimer)
})

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  state.value = { kind: 'loading' }
  try {
    const result = await fetchLive(String(route.params.temporada), String(route.params.id), leaving.signal)
    if (!result.ok) {
      state.value = { kind: 'error', error: result.error }
      return
    }
    // Sin «Comienzo» y sin ningún titular marcado: primero, los titulares (DW-54).
    const noStarters = !result.data.appearances.some((row) => row.status === 'jugado' && row.starter)
    if (!result.data.match.clock.firstHalfStartedAt && noStarters) {
      router.replace(startersPath(result.data.season.label, result.data.match.id))
      return
    }
    state.value = { kind: 'ready', ...result.data }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const backLink = computed(() => (ready.value ? matchPath(ready.value.season.label, ready.value.match.id) : '/'))
const heading = computed(() => {
  const shown = ready.value
  return shown ? `${teamName(shown.team.category, shown.team.letter)} · ${modalityNames[shown.team.modality]}` : ''
})
const score = computed(() => (ready.value ? scoreOf(ready.value.goals, ready.value.match.home.teamId) : { home: 0, away: 0 }))
const reading = computed(() => (ready.value ? clockReading(ready.value.match.clock, now.value, ready.value.match.matchDurationMinutes) : undefined))
const phase = computed(() => (ready.value ? phaseOf(ready.value.match.clock) : 'before'))
const button = computed(() => clockButton(phase.value))
const ownTeamId = computed(() => (ready.value ? (ready.value.match.home.isOwn ? ready.value.match.home.teamId : ready.value.match.away.teamId) : ''))
const events = computed(() =>
  ready.value
    ? lastEvents({
        goals: ready.value.goals,
        cards: ready.value.cards,
        substitutions: ready.value.substitutions,
        ownTeamId: ownTeamId.value,
        appearances: ready.value.appearances,
        players: ready.value.players,
      })
    : [],
)
const counts = computed(() => (ready.value ? fieldCounts(ready.value.appearances, ready.value.substitutions, ready.value.cards) : undefined))

function showBanner(text: string) {
  banner.value = text
  clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => (banner.value = undefined), 4000)
}

// Terminar una parte pide un segundo toque en 3 s, sin ventana encima; empezar, no.
async function pressClock() {
  const shown = ready.value
  const mark = button.value.mark
  if (!shown || !mark || sending.value) return
  if (button.value.kind === 'end' && !confirming.value) {
    confirming.value = true
    clearTimeout(confirmTimer)
    confirmTimer = setTimeout(() => (confirming.value = false), 3000)
    return
  }
  clearTimeout(confirmTimer)
  confirming.value = false
  await record(shown, mark)
}

// La hora del toque, la del móvil (D-166); vale la primera (D-168).
async function record(shown: LiveData, mark: ClockMark) {
  const at = new Date().toISOString()
  sending.value = true
  failure.value = undefined
  const result = await asResult(
    api.PUT('/matches/{matchId}/clock/{mark}', { params: { path: { matchId: shown.match.id, mark } }, body: { at } }),
  )
  sending.value = false
  if (!result.ok) {
    failure.value = result.error
    return
  }
  if (state.value.kind === 'ready') state.value.match = { ...state.value.match, clock: withMark(result.data, mark, at) }
  showBanner(markBanner[mark])
}

// Cada hoja, con el minuto del reloj en el momento del toque (D-169).
function openSheet(sheet: 'gol' | 'tarjeta' | 'cambio', team?: 'club' | 'rival') {
  const shown = ready.value
  if (!shown) return
  const minute = String(eventMinute(shown.match.clock, new Date(), shown.match.matchDurationMinutes))
  router.push({ path: `${livePath(shown.season.label, shown.match.id)}/${sheet}`, query: team ? { equipo: team, minuto: minute } : { minuto: minute } })
}
</script>

<template>
  <div class="live">
    <p
      v-if="state.kind === 'loading'"
      role="status"
      class="pad"
    >
      Cargando…
    </p>
    <div
      v-else-if="state.kind === 'error'"
      class="pad"
    >
      <LoadError
        :message="state.error.message"
        :code="state.error.code"
        :retry="state.error.retry"
        @retry="load"
      />
    </div>
    <template v-else>
      <header class="top">
        <div class="line">
          <RouterLink
            class="close"
            :to="backLink"
            aria-label="Volver al acta"
          >
            ✕
          </RouterLink>
          <h1>{{ heading }}</h1>
          <span>Jornada {{ state.match.roundNumber }}</span>
        </div>
        <div
          class="board"
          :aria-label="`Marcador: ${state.match.home.nameWithLetter} ${score.home}, ${state.match.away.nameWithLetter} ${score.away}`"
        >
          <span :class="['team', { own: state.match.home.isOwn }]">{{ state.match.home.nameWithLetter }}</span>
          <span class="goals">{{ score.home }} – {{ score.away }}</span>
          <span :class="['team', 'away', { own: state.match.away.isOwn }]">{{ state.match.away.nameWithLetter }}</span>
        </div>
        <div class="clock">
          <p
            class="minute"
            data-testid="minuto"
          >
            <span :class="{ overtime: reading?.overtime }">{{ reading?.big }}</span>
            <small>{{ reading?.small }}</small>
          </p>
          <button
            type="button"
            :class="['clock-button', confirming ? 'confirm' : button.kind]"
            :disabled="button.kind === 'none' || sending"
            @click="pressClock"
          >
            {{ confirming ? '¿Seguro? Toca otra vez' : button.label }}
          </button>
        </div>
      </header>

      <!-- Lo que se acaba de hacer: franja arriba, sin tapar nada; se va sola. -->
      <p
        v-if="banner"
        role="status"
        class="banner"
      >
        {{ banner }}
      </p>
      <p
        v-if="failure"
        role="alert"
        class="failure"
      >
        {{ failure.message }}
      </p>

      <main class="middle">
        <h2>Lo último</h2>
        <ol
          v-if="events.length"
          class="events"
        >
          <li
            v-for="event in events"
            :key="event.id"
            :class="['event', event.kind]"
          >
            <span class="event-minute">{{ event.minute == null ? '—' : `${event.minute}'` }}</span>
            <span
              class="event-mark"
              aria-hidden="true"
            >{{ event.kind === 'sub' ? '🔁' : event.kind === 'yellow' || event.kind === 'red' ? '' : '⚽' }}</span>
            <span>
              <span class="what">{{ event.title }}</span>
              <span class="detail">{{ event.detail }}</span>
            </span>
          </li>
        </ol>
        <p
          v-else
          class="empty"
        >
          Aún no hay nada apuntado.
        </p>
        <p
          v-if="counts"
          class="counts"
        >
          En el campo {{ counts.field }} · En el banquillo {{ counts.bench }}
        </p>
      </main>

      <nav
        class="buttons"
        aria-label="Apuntar"
      >
        <button
          type="button"
          class="big own"
          @click="openSheet('gol', 'club')"
        >
          <span aria-hidden="true">⚽</span>Gol nuestro
        </button>
        <button
          type="button"
          class="big rival"
          @click="openSheet('gol', 'rival')"
        >
          <span aria-hidden="true">⚽</span>Gol rival
        </button>
        <button
          type="button"
          class="big card"
          @click="openSheet('tarjeta')"
        >
          <span
            aria-hidden="true"
            class="cards"
          ><span class="yellow" /><span class="red" /></span>Tarjeta
        </button>
        <button
          type="button"
          class="big sub"
          @click="openSheet('cambio')"
        >
          <span aria-hidden="true">🔁</span>Cambio
        </button>
      </nav>
    </template>
  </div>
</template>

<style scoped>
/* En el ordenador, el ancho de un móvil; en el móvil, la pantalla entera (maqueta). */
.live {
  max-width: 26rem;
  min-height: 100dvh;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--p-fondo);
}
.pad {
  padding: 0.75rem;
}
.top {
  padding: 0.5rem 1rem 0.75rem;
  border-bottom: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.line {
  display: grid;
  grid-template-columns: 2.5rem 1fr auto;
  align-items: center;
  gap: 0.5rem;
  color: var(--p-text-muted-color);
  font-size: 0.9rem;
  font-weight: 600;
}
.close {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  color: var(--p-text-color);
  text-decoration: none;
}
h1 {
  margin: 0;
  font-size: 0.95rem;
  color: var(--p-text-muted-color);
}
.board {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.375rem;
}
.team {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.15;
  text-transform: uppercase;
}
.team.away {
  text-align: right;
}
.team.own {
  color: var(--p-primary-color);
}
.goals {
  font-size: 3rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.clock {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
.minute {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.minute small {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
}
.overtime {
  color: var(--p-estado-fallo);
}
/* El botón del reloj cambia con la fase: empezar, relleno; terminar, con borde; confirmar, en rojo; terminado, apagado. */
.clock-button {
  flex: 1;
  max-width: 14rem;
  min-height: 3.25rem;
  padding: 0 0.75rem;
  border: 2px solid var(--p-text-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  font-size: 1.05rem;
  font-weight: 800;
  cursor: pointer;
}
.clock-button.start {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.clock-button.confirm {
  border-color: var(--p-directo-rival);
  background: var(--p-directo-rival);
  color: var(--p-directo-sobre);
}
.clock-button:disabled {
  border-color: var(--p-content-border-color);
  color: var(--p-text-muted-color);
  cursor: default;
}
.banner {
  margin: 0;
  padding: 0.75rem 1rem;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  font-size: 1.1rem;
  font-weight: 800;
  text-align: center;
}
.failure {
  margin: 0;
  padding: 0.75rem 1rem;
  color: var(--p-estado-fallo);
  font-weight: 700;
}
.middle {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem 1rem;
}
h2 {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}
.events {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.event {
  display: grid;
  grid-template-columns: 2.75rem 2.25rem 1fr;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
}
.event-minute {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.event-mark {
  font-size: 1.3rem;
}
.event.yellow .event-mark::before,
.event.red .event-mark::before {
  content: '';
  display: inline-block;
  width: 1.1rem;
  height: 1.6rem;
  border-radius: 3px;
  background: var(--p-directo-tarjeta);
}
.event.red .event-mark::before {
  background: var(--p-directo-rival);
}
.what {
  font-weight: 700;
}
.detail {
  display: block;
  color: var(--p-text-muted-color);
  font-size: 0.9rem;
}
.empty,
.counts {
  color: var(--p-text-muted-color);
}
.counts {
  margin-top: 0.875rem;
  text-align: center;
}
/* Abajo, donde llega el pulgar: los cuatro botones. */
.buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.625rem;
  padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  border-top: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.big {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-height: 6rem;
  border: none;
  border-radius: 1rem;
  font: inherit;
  font-size: 1.3rem;
  font-weight: 800;
  cursor: pointer;
}
.big:active {
  transform: scale(0.97);
}
.big > span:first-child {
  font-size: 1.8rem;
}
.big.own {
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.big.rival {
  background: var(--p-directo-rival);
  color: var(--p-directo-sobre);
}
.big.card {
  background: var(--p-directo-tarjeta);
  color: var(--p-directo-sobre-tarjeta);
}
.big.sub {
  background: var(--p-directo-cambio);
  color: var(--p-directo-sobre);
}
.cards {
  display: flex;
  gap: 0.25rem;
}
.cards span {
  width: 1.1rem;
  height: 1.6rem;
  border: 1.5px solid rgb(0 0 0 / 35%);
  border-radius: 3px;
}
.cards .yellow {
  background: var(--p-directo-tarjeta);
}
.cards .red {
  background: var(--p-directo-rival);
}
</style>
