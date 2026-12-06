<!-- Los titulares del directo (AD.8, DW-52; maqueta 0): `/temporadas/:temporada/partidos/:id/directo/titulares`.
     Los convocados, tres por fila; se tocan los titulares, tantos como juegan en la modalidad, y «Al partido» los
     guarda («Jugado») y lleva a la principal. Al volver, salen marcados los que ya tienen «Jugado», y se cambian hasta
     el «Comienzo» de la 1ª parte: después, a la principal. Sin portero titular no se bloquea, pero se avisa. -->
<script setup lang="ts">
import Button from 'primevue/button'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import LoadError from '../../components/LoadError.vue'
import NoticeBox from '../../components/NoticeBox.vue'
import { formatInstant, formatMatchDay } from '../../theme/format'
import { teamName } from '../../theme/names'
import { matchPath } from '../team/header'
import { type LiveData, fetchLive } from './fetchLive'
import { convoked, hasKickedOff, liveIsOpen, livePath, onField, startersChanges } from './live'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready'; now: Date } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })
const starters = ref(new Set<string>())
const saving = ref(false)
const saveError = ref<ShownError>()

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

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
    // Empezado en el directo: los titulares ya no se cambian (DW-52).
    if (hasKickedOff(result.data.match.clock)) {
      router.replace(livePath(result.data.season.label, result.data.match.id))
      return
    }
    state.value = { kind: 'ready', now: new Date(), ...result.data }
    starters.value = new Set(convoked(result.data.appearances, result.data.players).filter((c) => c.starter).map((c) => c.playerId))
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const list = computed(() => (ready.value ? convoked(ready.value.appearances, ready.value.players) : []))
const needed = computed(() => (ready.value ? onField(ready.value.team.modality) : 0))
const count = computed(() => starters.value.size)
const full = computed(() => count.value >= needed.value)
const open = computed(() => (ready.value ? liveIsOpen(ready.value.match, ready.value.season, ready.value.now) : false))
const noGoalkeeper = computed(() => full.value && !list.value.some((c) => c.goalkeeper && starters.value.has(c.playerId)))
const backLink = computed(() => (ready.value ? matchPath(ready.value.season.label, ready.value.match.id) : '/'))
const subtitle = computed(() => {
  const shown = ready.value
  if (!shown) return ''
  const own = shown.match.home.isOwn ? shown.match.home : shown.match.away
  const rival = own === shown.match.home ? shown.match.away : shown.match.home
  return `${teamName(shown.team.category, shown.team.letter)} · vs ${rival.shortDisplayName}`
})
// Por qué no se puede todavía, o ya no (DW-54): antes de abrirse el acta, con ella cargada o la temporada archivada.
const closedReason = computed(() => {
  const shown = ready.value
  if (!shown || open.value) return undefined
  if (shown.season.archivedAt != null) return 'Esta temporada está archivada: el directo ya no se usa.'
  if (shown.match.reportLoadedAt != null) return 'El acta de la Federación ya está cargada: el directo ya no se usa.'
  if (shown.now.getTime() >= Date.parse(shown.match.reportOpensAt))
    return `El partido fue el ${formatMatchDay(shown.match.matchDate)}: el directo ya no se usa; lo que falte, en el acta.`
  return `El acta se abre el ${formatInstant(shown.match.reportOpensAt)}: todavía no se marcan titulares.`
})

function toggle(playerId: string) {
  const next = new Set(starters.value)
  if (next.has(playerId)) next.delete(playerId)
  else if (!full.value) next.add(playerId)
  starters.value = next
}

// Solo lo que cambia, uno detrás de otro; si uno falla, se dice y no se sigue.
async function goToMatch() {
  const shown = ready.value
  if (!shown || saving.value) return
  saving.value = true
  saveError.value = undefined
  for (const change of startersChanges(list.value, starters.value)) {
    const result = await asResult(
      api.PATCH('/appearances/{appearanceId}', { params: { path: { appearanceId: change.appearanceId } }, body: { status: change.status } }),
    )
    if (!result.ok) {
      saveError.value = result.error
      saving.value = false
      return
    }
  }
  saving.value = false
  router.push(livePath(shown.season.label, shown.match.id))
}
</script>

<template>
  <div class="live">
    <header class="top">
      <RouterLink
        class="close"
        :to="backLink"
        aria-label="Volver al acta"
      >
        ✕
      </RouterLink>
      <h1>
        Titulares
        <small v-if="ready">{{ subtitle }}</small>
      </h1>
      <span
        v-if="ready && open"
        :class="['count', { done: full }]"
        :aria-label="`${count} de ${needed} titulares`"
      >{{ count }}/{{ needed }}</span>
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

    <div
      v-else-if="closedReason"
      class="body"
    >
      <NoticeBox
        kind="info"
        mark="🗓️"
        data-testid="cerrado"
      >
        <p>{{ closedReason }}</p>
      </NoticeBox>
      <p>
        <RouterLink :to="backLink">
          Volver al acta
        </RouterLink>
      </p>
    </div>

    <template v-else>
      <main class="body">
        <h2>{{ full ? 'Completo. Para cambiar a uno, quítalo primero' : `Toca a los ${needed} titulares · el resto, al banquillo` }}</h2>
        <NoticeBox
          v-if="noGoalkeeper"
          kind="warning"
          mark="🧤"
          data-testid="sin-portero"
        >
          <p>Ningún portero de titular</p>
        </NoticeBox>
        <p
          v-if="list.length === 0"
          class="empty"
        >
          No hay nadie convocado. La convocatoria se apunta en el acta.
        </p>
        <div
          v-else
          class="players"
        >
          <button
            v-for="c in list"
            :key="c.playerId"
            type="button"
            :class="['player', { goalkeeper: c.goalkeeper, starter: starters.has(c.playerId) }]"
            :aria-pressed="starters.has(c.playerId)"
            :disabled="full && !starters.has(c.playerId)"
            @click="toggle(c.playerId)"
          >
            <b>{{ c.number ?? '—' }}</b>
            <span>{{ c.goalkeeper ? '🧤 ' : '' }}{{ c.name }}</span>
            <small v-if="starters.has(c.playerId)">titular</small>
          </button>
        </div>
        <div
          v-if="saveError"
          role="alert"
          class="save-error"
        >
          {{ saveError.message }}
        </div>
      </main>
      <footer class="bottom">
        <Button
          :label="full ? 'Al partido →' : `Faltan ${needed - count}`"
          :disabled="!full || saving"
          :loading="saving"
          class="go"
          @click="goToMatch"
        />
      </footer>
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
  font-size: 1.4rem;
  text-decoration: none;
}
h1 {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.15;
}
h1 small {
  display: block;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  font-weight: 600;
}
.count {
  font-size: 1.5rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.count.done {
  color: var(--p-primary-color);
}
.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
}
h2 {
  margin: 0;
  font-size: 0.95rem;
  color: var(--p-text-muted-color);
}
/* Tres por fila, todas del mismo alto, para que quepan sin desplazar (maqueta: Fútbol 11 con 18). */
.players {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(3.5rem, 1fr);
  gap: 0.5rem;
}
.player {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.125rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  cursor: pointer;
}
.player b {
  font-size: 1.4rem;
  line-height: 1;
}
.player span {
  margin-top: 0.2rem;
  font-size: 0.85rem;
}
.player small {
  margin-top: 0.1rem;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
/* El portero, con su borde ámbar; marcado o no, se reconoce. */
.player.goalkeeper {
  border-color: var(--p-estado-aviso);
}
/* Titular: el verde del club, ✓ y la palabra: no depende solo del color. */
.player.starter {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.player.starter b::before {
  content: '✓';
  font-size: 0.85rem;
  vertical-align: top;
}
.player.starter.goalkeeper {
  box-shadow: inset 0 0 0 3px var(--p-estado-aviso);
}
.player:disabled {
  opacity: 0.4;
  cursor: default;
}
.empty {
  color: var(--p-text-muted-color);
}
.save-error {
  color: var(--p-estado-fallo);
  font-weight: 600;
}
.bottom {
  padding: 0.625rem 0.75rem calc(0.625rem + env(safe-area-inset-bottom));
  border-top: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.go {
  width: 100%;
  min-height: 3.75rem;
  font-size: 1.15rem;
  font-weight: 800;
}
</style>
