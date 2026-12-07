<!-- La hoja de la tarjeta del directo (AD.11, maqueta 3): `…/directo/tarjeta?minuto=31`. Una sola pantalla: qué tarjeta
     y a quién (los del campo; el banquillo, tras su tarjeta), y un comentario opcional. Solo jugadores del club (DW-46).
     **La segunda amarilla no se elige**: una amarilla a quien ya tiene una lo es, y corrige la primera a «roja por
     segunda amarilla» (D-45). El expulsado sale apagado. El minuto, el del reloj al tocar el botón (D-169). -->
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
import { type Tile, cardStatus, cardWrite, fieldAndBench, newId, pendingBanner, tileLabel } from './sheet'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })
const color = ref<'amarilla' | 'roja'>()
const person = ref<string>()
const onBench = ref(false)
const minute = ref(0)
const comment = ref('')
const writingComment = ref(false)
const sending = ref(false)
const failure = ref<ShownError>()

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
    state.value = { kind: 'ready', ...result.data }
    const fromQuery = Number(route.query.minuto)
    minute.value = Number.isInteger(fromQuery) && fromQuery >= 0
      ? fromQuery
      : eventMinute(result.data.match.clock, new Date(), result.data.match.matchDurationMinutes)
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const backPath = computed(() => (ready.value ? livePath(ready.value.season.label, ready.value.match.id) : '/'))
const teamId = computed(() => (ready.value ? (ready.value.match.home.isOwn ? ready.value.match.home.teamId : ready.value.match.away.teamId) : ''))
// Las rejillas, con la tarjeta que ya lleva cada uno; el expulsado (por roja), apagado. `fieldAndBench` ya deja fuera
// del campo y del banquillo a los expulsados: aquí se añaden, apagados, para que se vean.
const lists = computed(() => {
  const shown = ready.value
  if (!shown) return { field: [] as Tile[], bench: [] as Tile[] }
  const { field, bench } = fieldAndBench(shown.appearances, shown.substitutions, shown.cards, shown.players)
  const withMarks = (tiles: Tile[]) =>
    tiles.map((t): Tile => {
      const status = cardStatus(shown.cards, t.playerId)
      return status.yellow ? { ...t, mark: 'amarilla' } : t
    })
  const sentOff = fieldAndBench(
    shown.appearances.filter((row) => cardStatus(shown.cards, row.playerId).sentOff),
    [],
    [],
    shown.players,
  )
  const expelled = [...sentOff.field, ...sentOff.bench].map((t): Tile => ({ ...t, mark: 'roja', disabled: true }))
  return { field: [...withMarks(field), ...expelled], bench: withMarks(bench) }
})
const status = computed(() => (ready.value && person.value ? cardStatus(ready.value.cards, person.value) : undefined))
const secondYellow = computed(() => color.value === 'amarilla' && status.value?.yellow !== undefined)
const chosen = computed(() => [...lists.value.field, ...lists.value.bench].find((t) => t.playerId === person.value))
const cardName = computed(() => (secondYellow.value ? 'Segunda amarilla' : color.value === 'roja' ? 'Roja directa' : 'Amarilla'))
const saveLabel = computed(() => {
  if (color.value && chosen.value) return `Guardar · ${chosen.value.name}`
  if (color.value) return 'Elige a quién'
  if (chosen.value) return 'Elige la tarjeta'
  return 'Guardar'
})

function pickColor(value: 'amarilla' | 'roja') {
  color.value = color.value === value ? undefined : value
}

function pickPerson(playerId: string) {
  person.value = person.value === playerId ? undefined : playerId
}

async function save() {
  const shown = ready.value
  if (!shown || !color.value || !person.value || !status.value || sending.value) return
  sending.value = true
  failure.value = undefined
  const text = comment.value.trim()
  const write = cardWrite(color.value, status.value)
  const result = write.kind === 'secondYellow'
    ? await asResult(
        api.PUT('/cards/{cardId}', {
          params: { path: { cardId: write.cardId } },
          body: { type: 'roja', isSecondYellow: true, minute: minute.value, comment: text === '' ? (status.value.yellow?.comment ?? null) : text },
        }),
      )
    : await asResult(
        api.POST('/cards', {
          body: {
            id: newId(),
            playerId: person.value,
            matchId: shown.match.id,
            teamId: teamId.value,
            type: write.type,
            isSecondYellow: false,
            minute: minute.value,
            ...(text === '' ? {} : { comment: text }),
          },
        }),
      )
  sending.value = false
  if (!result.ok) {
    failure.value = result.error
    return
  }
  pendingBanner.value = `✓ ${cardName.value} · ${chosen.value ? tileLabel(chosen.value) : '—'} · ${minute.value}'`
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
        {{ chosen ? tileLabel(chosen) : 'Tarjeta' }}
        <small>{{ color ? cardName.toLowerCase() : 'qué tarjeta y a quién' }}</small>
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
      <main class="body">
        <div
          class="colors"
          role="group"
          aria-label="Tarjeta"
        >
          <button
            type="button"
            class="color amarilla"
            :aria-pressed="color === 'amarilla'"
            @click="pickColor('amarilla')"
          >
            <span
              class="cart amarilla"
              aria-hidden="true"
            />Amarilla
          </button>
          <button
            type="button"
            class="color roja"
            :aria-pressed="color === 'roja'"
            @click="pickColor('roja')"
          >
            <span
              class="cart roja"
              aria-hidden="true"
            />Roja
          </button>
        </div>
        <p
          v-if="secondYellow && chosen"
          class="second"
          data-testid="segunda"
        >
          Segunda amarilla: {{ chosen.name }} queda expulsado
        </p>
        <h2>{{ onBench ? 'Banquillo' : 'En el campo' }}</h2>
        <PlayerTiles
          :tiles="onBench ? lists.bench : lists.field"
          :picked="person ? [person] : []"
          :switch-label="onBench ? '↩ Campo' : '🪑 Banquillo'"
          label="A quién"
          @pick="pickPerson"
          @switch="onBench = !onBench"
        />
        <textarea
          v-if="writingComment"
          v-model="comment"
          class="comment"
          aria-label="Comentario"
          maxlength="500"
        />
      </main>

      <p
        v-if="failure"
        role="alert"
        class="failure"
      >
        {{ failure.message }}
      </p>

      <footer class="bottom">
        <button
          type="button"
          class="secondary"
          :disabled="writingComment"
          @click="writingComment = true"
        >
          💬 Comentario
        </button>
        <button
          type="button"
          class="main"
          :disabled="!color || !person || sending"
          @click="save"
        >
          {{ saveLabel }}
        </button>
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
.colors {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.625rem;
}
.color {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  min-height: 4rem;
  border: 3px solid;
  border-radius: 0.875rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  font-size: 1.25rem;
  font-weight: 800;
  cursor: pointer;
}
.color.amarilla {
  border-color: var(--p-directo-tarjeta);
}
.color.roja {
  border-color: var(--p-directo-rival);
}
.color.amarilla[aria-pressed='true'] {
  background: var(--p-directo-tarjeta);
  color: var(--p-directo-sobre-tarjeta);
}
.color.roja[aria-pressed='true'] {
  background: var(--p-directo-rival);
  color: var(--p-directo-sobre);
}
.color[aria-pressed='true']::before {
  content: '✓';
}
.cart {
  width: 1.4rem;
  height: 1.9rem;
  border-radius: 3px;
}
.cart.amarilla {
  background: var(--p-directo-tarjeta);
}
.cart.roja {
  background: var(--p-directo-rival);
}
.second {
  margin: 0;
  padding: 0.625rem 0.75rem;
  border-left: 5px solid var(--p-directo-rival);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  font-weight: 700;
}
.comment {
  min-height: 4rem;
  padding: 0.5rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
}
.failure {
  margin: 0;
  padding: 0.5rem 0.75rem;
  color: var(--p-estado-fallo);
  font-weight: 700;
}
.bottom {
  display: grid;
  grid-template-columns: 1fr 2.2fr;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem calc(0.625rem + env(safe-area-inset-bottom));
  border-top: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.bottom button {
  min-height: 3.75rem;
  border-radius: 1rem;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
.secondary {
  border: 2px dashed var(--p-content-border-color);
  background: var(--p-content-background);
  color: var(--p-text-muted-color);
}
.main {
  border: none;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  font-size: 1.1rem;
}
.main:disabled {
  background: var(--p-secundario-fondo);
  color: var(--p-text-muted-color);
  cursor: default;
}
</style>
