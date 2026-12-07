<!-- La hoja del gol del directo (AD.10, maqueta 2): `…/directo/gol?equipo=club|rival&minuto=34`. Dos pantallas; la 2ª
     se desplaza si no cabe, con «Guardar» siempre abajo. La 1ª, quién: el equipo, «En propia puerta» y el goleador (los
     del campo; el banquillo, tras su tarjeta); en un gol del rival, «Jugador rival». **«Siguiente» ya graba el gol**
     (DW-49), con el id que pone el móvil (D-165). La 2ª, cómo (opcional): el tipo, la asistencia (de quién, en un gol
     nuestro), la zona, la parte del cuerpo, los lados y un comentario; cada sección con su color y cada opción con su
     dibujo (GoalOptionIcon). «Guardar» lo completa. Salir con ✕ tras «Siguiente» deja el gol sin detalle. Las reglas,
     las del formulario del acta (goals.ts). El minuto, el del reloj al tocar el botón (D-169). -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { ShownError } from '../../api/errors'
import LoadError from '../../components/LoadError.vue'
import { optionsOf } from '../../theme/names'
import { type GoalDraft, creation, emptyDraft, formShape, goalBody, tidy } from '../match/goals'
import { eventMinute } from './clock'
import { type LiveData, matchNotFound } from './fetchLive'
import { livePath } from './live'
import { openLive, record } from './store'
import GoalOptionIcon from './GoalOptionIcon.vue'
import PlayerTiles from './PlayerTiles.vue'
import { fieldAndBench, goalkeeperOf, newId, pendingBanner, returningFromSheet, tileLabel } from './sheet'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })
const draft = ref<GoalDraft>(emptyDraft(''))
const minute = ref(0)
const step = ref<1 | 2>(1)
const onBench = ref(false)
const choosingAssist = ref(false)
const assistOnBench = ref(false)
const writingComment = ref(false)
const recordedId = ref<string>()

const sideOrder = ['izquierda', 'centro', 'derecha']
const bodyParts = optionsOf('GoalBodyPart')
// De izquierda a derecha, como se ven en el campo.
const sides = optionsOf('GoalSide').sort((a, b) => sideOrder.indexOf(a.value) - sideOrder.indexOf(b.value))

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  state.value = { kind: 'loading' }
  try {
    // La copia del almacén, la misma que la principal: sin red, también (DW-47).
    const live = await openLive(String(route.params.temporada), String(route.params.id), leaving.signal)
    if (!live.data) {
      state.value = { kind: 'error', error: live.error ?? matchNotFound }
      return
    }
    const result = { data: live.data }
    const data = result.data
    state.value = { kind: 'ready', ...data }
    const own = data.match.home.isOwn ? data.match.home : data.match.away
    const rival = own === data.match.home ? data.match.away : data.match.home
    const fromQuery = Number(route.query.minuto)
    minute.value = Number.isInteger(fromQuery) && fromQuery >= 0 ? fromQuery : eventMinute(data.match.clock, new Date(), data.match.matchDurationMinutes)
    draft.value = emptyDraft(route.query.equipo === 'rival' ? rival.teamId : own.teamId)
    if (route.query.equipo === 'rival') draft.value.goalkeeperPlayerId = goalkeeperOf(lists.value.field)
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const isOwnTeam = (teamId: string) => {
  const shown = ready.value
  return shown !== undefined && [shown.match.home, shown.match.away].some((side) => side.teamId === teamId && side.isOwn)
}
const teams = computed(() => (ready.value ? [ready.value.match.home, ready.value.match.away].sort((a, b) => Number(b.isOwn) - Number(a.isOwn)) : []))
const lists = computed(() =>
  ready.value ? fieldAndBench(ready.value.appearances, ready.value.substitutions, ready.value.cards, ready.value.players) : { field: [], bench: [] },
)
const shape = computed(() => formShape(draft.value, isOwnTeam))
const ourGoal = computed(() => isOwnTeam(draft.value.scoringTeamId))
const allTiles = computed(() => [...lists.value.field, ...lists.value.bench])
const scorerLabel = computed(() => {
  const t = allTiles.value.find((tile) => tile.playerId === draft.value.scorerPlayerId)
  return t ? tileLabel(t) : undefined
})
const assistLabel = computed(() => {
  const t = allTiles.value.find((tile) => tile.playerId === draft.value.assistPlayerId)
  return t ? tileLabel(t) : undefined
})
const backPath = computed(() => (ready.value ? livePath(ready.value.season.label, ready.value.match.id) : '/'))

function setTeam(teamId: string) {
  draft.value = { ...draft.value, scoringTeamId: teamId }
  draft.value.goalkeeperPlayerId = !isOwnTeam(teamId) ? (draft.value.goalkeeperPlayerId ?? goalkeeperOf(lists.value.field)) : null
  draft.value = tidy(draft.value, isOwnTeam)
}

function toggleOwnGoal() {
  draft.value = tidy({ ...draft.value, ownGoal: !draft.value.ownGoal }, isOwnTeam)
}

function pickScorer(playerId: string) {
  draft.value = { ...draft.value, scorerPlayerId: draft.value.scorerPlayerId === playerId ? null : playerId }
}

// Un botón de opción: tocar el elegido lo quita.
function choose<K extends 'playType' | 'zone' | 'bodyPart' | 'attackSide' | 'shotSide'>(key: K, value: GoalDraft[K]) {
  draft.value = tidy({ ...draft.value, [key]: draft.value[key] === value ? null : value }, isOwnTeam)
}

function toggleAssist() {
  const assisted = !draft.value.assisted
  draft.value = tidy({ ...draft.value, assisted, assistPlayerId: assisted ? draft.value.assistPlayerId : null }, isOwnTeam)
  // En un gol nuestro, al decir que hubo asistencia se pregunta de quién.
  choosingAssist.value = assisted && shape.value.asksAssistPlayer
}

function pickAssist(playerId: string) {
  draft.value = { ...draft.value, assistPlayerId: draft.value.assistPlayerId === playerId ? null : playerId }
  if (draft.value.assistPlayerId) choosingAssist.value = false
}

// «Siguiente» graba (DW-49): la primera vez, el alta con el id del móvil; si se vuelve atrás y se cambia, se corrige.
function next() {
  const shown = ready.value
  if (!shown) return
  send(shown)
  step.value = 2
}

// A la copia y a la cola, sin esperar al servidor (DW-47): la primera vez, el alta con el id del móvil; después, la
// corrección.
function send(shown: LiveData) {
  const body = goalBody(tidy(draft.value, isOwnTeam), minute.value)
  if (recordedId.value) {
    record(shown.match.id, { kind: 'goalUpdate', eventId: recordedId.value, body })
    return
  }
  const id = newId()
  recordedId.value = id
  record(
    shown.match.id,
    { kind: 'goalCreate', eventId: id, body: { id, matchId: shown.match.id, scoringTeamId: draft.value.scoringTeamId, ...creation(body) } },
    { eventId: id, kind: 'goal', title: ourGoal.value ? 'Gol nuestro' : 'Gol rival' },
  )
}

function summary(detail: boolean): string {
  const who = ourGoal.value ? (draft.value.ownGoal ? 'Gol nuestro (en propia puerta del rival)' : 'Gol nuestro') : 'Gol rival'
  const scorer = scorerLabel.value ? ` · ${scorerLabel.value}` : ''
  return `✓ ${who}${scorer} · ${minute.value}'${detail ? '' : ' · sin detalle'}`
}

function save() {
  const shown = ready.value
  if (!shown) return
  send(shown)
  pendingBanner.value = summary(true)
  returningFromSheet.value = true
  router.push(backPath.value)
}

// ✕: antes de «Siguiente», nada grabado; después, el gol se queda sin detalle (DW-49).
function close() {
  if (recordedId.value) pendingBanner.value = summary(false)
  returningFromSheet.value = true
  router.push(backPath.value)
}
</script>

<template>
  <div class="sheet">
    <header class="top">
      <button
        type="button"
        class="close"
        :aria-label="recordedId ? 'Volver sin detalle' : 'Cancelar'"
        @click="close"
      >
        ✕
      </button>
      <h1>
        ⚽ {{ scorerLabel ?? (ready && !shape.rivalScorer ? 'Gol' : 'Jugador rival') }}
        <small>{{ step === 1 ? '1 de 2 · quién' : '2 de 2 · cómo (opcional)' }}</small>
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
      <!-- 1 · Quién -->
      <main
        v-if="step === 1"
        class="body"
      >
        <div
          class="row two"
          role="group"
          aria-label="Equipo"
        >
          <button
            v-for="side in teams"
            :key="side.teamId"
            type="button"
            :class="['option', 'team', side.isOwn ? 'own' : 'rival']"
            :aria-pressed="draft.scoringTeamId === side.teamId"
            @click="setTeam(side.teamId)"
          >
            {{ side.nameWithLetter }}
          </button>
        </div>
        <button
          type="button"
          class="option switch"
          :aria-pressed="draft.ownGoal"
          @click="toggleOwnGoal"
        >
          <span>En propia puerta</span><span class="yes-no">{{ draft.ownGoal ? 'Sí' : 'No' }}</span>
        </button>
        <h2>{{ shape.rivalScorer ? 'Goleador' : draft.ownGoal ? 'Goleador · el nuestro que la mete' : onBench ? 'Goleador · banquillo' : 'Goleador · en el campo' }}</h2>
        <p
          v-if="shape.rivalScorer"
          class="fixed"
        >
          Jugador rival
        </p>
        <PlayerTiles
          v-else
          :tiles="onBench ? lists.bench : lists.field"
          :picked="draft.scorerPlayerId ? [draft.scorerPlayerId] : []"
          :switch-label="onBench ? '↩ Campo' : '🪑 Banquillo'"
          label="Goleador"
          @pick="pickScorer"
          @switch="onBench = !onBench"
        />
      </main>

      <!-- 2 · Cómo -->
      <main
        v-else
        class="body"
      >
        <section class="part jugada">
          <h2>Tipo de jugada</h2>
          <div class="row three">
            <button
              v-for="option in shape.playTypeOptions"
              :key="option.value"
              type="button"
              class="option pictured"
              :aria-pressed="draft.playType === option.value"
              @click="choose('playType', option.value)"
            >
              <GoalOptionIcon
                kind="playType"
                :value="option.value"
              />
              {{ option.label }}
            </button>
          </div>
        </section>
        <button
          v-if="shape.asksAssist"
          type="button"
          class="option switch assist"
          :aria-pressed="draft.assisted"
          @click="toggleAssist"
        >
          <span><span aria-hidden="true">🤝 </span>{{ assistLabel ? `Asistencia de ${assistLabel}` : 'Con asistencia' }}</span><span class="yes-no">{{ draft.assisted ? 'Sí' : 'No' }}</span>
        </button>
        <section class="part zona">
          <h2>Zona</h2>
          <div class="row three">
            <button
              v-for="option in shape.zoneOptions"
              :key="option.value"
              type="button"
              class="option pictured"
              :aria-pressed="draft.zone === option.value"
              @click="choose('zone', option.value)"
            >
              <GoalOptionIcon
                kind="zone"
                :value="option.value"
              />
              {{ option.label }}
            </button>
          </div>
        </section>
        <section class="part cuerpo">
          <h2>Parte del cuerpo</h2>
          <div class="row four">
            <button
              v-for="option in bodyParts"
              :key="option.value"
              type="button"
              class="option pictured"
              :aria-pressed="draft.bodyPart === option.value"
              @click="choose('bodyPart', option.value)"
            >
              <GoalOptionIcon
                kind="bodyPart"
                :value="option.value"
              />
              {{ option.label }}
            </button>
          </div>
        </section>
        <section class="part lado">
          <h2>Lado del ataque · por dónde viene</h2>
          <div class="row three">
            <button
              v-for="option in sides"
              :key="option.value"
              type="button"
              class="option pictured"
              :aria-pressed="draft.attackSide === option.value"
              @click="choose('attackSide', option.value)"
            >
              <GoalOptionIcon
                kind="attackSide"
                :value="option.value"
              />
              {{ option.label }}
            </button>
          </div>
        </section>
        <section
          v-if="shape.asksShotSide"
          class="part lado"
        >
          <h2>Lado del remate · desde dónde</h2>
          <div class="row three">
            <button
              v-for="option in sides"
              :key="option.value"
              type="button"
              class="option pictured"
              :aria-pressed="draft.shotSide === option.value"
              @click="choose('shotSide', option.value)"
            >
              <GoalOptionIcon
                kind="shotSide"
                :value="option.value"
              />
              {{ option.label }}
            </button>
          </div>
        </section>
        <textarea
          v-if="writingComment"
          v-model="draft.comment"
          class="comment"
          aria-label="Comentario"
          maxlength="500"
        />
        <button
          v-else
          type="button"
          class="option add-comment"
          @click="writingComment = true"
        >
          💬 Comentario
        </button>
      </main>


      <footer :class="['bottom', { two: step === 2 }]">
        <button
          v-if="step === 1"
          type="button"
          :class="['main', ourGoal ? 'own' : 'rival']"
          @click="next"
        >
          {{ scorerLabel ? `Siguiente · ${scorerLabel} →` : 'Siguiente →' }}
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
            :class="['main', ourGoal ? 'own' : 'rival']"
            @click="save"
          >
            Guardar
          </button>
        </template>
      </footer>

      <!-- De quién es la asistencia: encima de la 2ª pantalla, con la misma rejilla. -->
      <div
        v-if="choosingAssist"
        class="layer"
      >
        <header class="top">
          <button
            type="button"
            class="close"
            aria-label="Volver"
            @click="choosingAssist = false"
          >
            ←
          </button>
          <h1>Asistencia <small>¿de quién?</small></h1>
          <span />
        </header>
        <main class="body">
          <PlayerTiles
            :tiles="assistOnBench ? lists.bench : lists.field"
            :picked="draft.assistPlayerId ? [draft.assistPlayerId] : []"
            :switch-label="assistOnBench ? '↩ Campo' : '🪑 Banquillo'"
            label="Asistente"
            @pick="pickAssist"
            @switch="assistOnBench = !assistOnBench"
          />
        </main>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Justo el alto de la pantalla: si el detalle no cabe, se desplaza por dentro y «Guardar» no se va hacia abajo. */
.sheet {
  position: relative;
  max-width: 26rem;
  height: 100dvh;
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
  width: 3rem;
  height: 3rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font-size: 1.3rem;
  cursor: pointer;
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
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem;
}
h2 {
  margin: 0 0 0.375rem;
  font-size: 0.95rem;
  color: var(--p-text-muted-color);
}
.row {
  display: grid;
  gap: 0.5rem;
}
.row.two {
  grid-template-columns: 1fr 1fr;
}
.row.three {
  grid-template-columns: repeat(3, 1fr);
}
.row.four {
  grid-template-columns: repeat(4, 1fr);
}
.option {
  min-height: 3rem;
  padding: 0 0.375rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  font-weight: 600;
  line-height: 1.1;
  cursor: pointer;
}
.option[aria-pressed='true'] {
  border-color: var(--p-text-color);
  background: var(--p-text-color);
  color: var(--p-content-background);
}
.option[aria-pressed='true']::before {
  content: '✓ ';
}
.option.team {
  min-height: 3.4rem;
  font-weight: 800;
}
.option.team.own[aria-pressed='true'] {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.option.team.rival[aria-pressed='true'] {
  border-color: var(--p-directo-rival);
  background: var(--p-directo-rival);
  color: var(--p-directo-sobre);
}
.option.switch {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 0.875rem;
}
.option.switch[aria-pressed='true']::before {
  content: none;
}
.yes-no {
  padding: 0.25rem 0.625rem;
  border-radius: 999px;
  background: var(--p-secundario-fondo);
  color: var(--p-text-color);
  font-size: 0.85rem;
}
.fixed {
  flex: 1;
  max-height: 5rem;
  display: grid;
  place-items: center;
  margin: 0;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  color: var(--p-text-muted-color);
  font-size: 1.2rem;
  font-weight: 700;
}
/* El detalle del gol: cada sección, con su tono (--p-directo-jugada…), en el título, el borde y los dibujos; la opción
   elegida, rellena de ese tono. */
.part {
  padding: 0.5rem 0.5rem 0.5rem 0.625rem;
  border-left: 5px solid var(--tono);
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--tono) 7%, var(--p-content-background));
}
.part.jugada {
  --tono: var(--p-directo-jugada);
}
.part.zona {
  --tono: var(--p-directo-zona);
}
.part.cuerpo {
  --tono: var(--p-directo-cuerpo);
}
.part.lado {
  --tono: var(--p-directo-lado);
}
.part h2 {
  color: var(--tono);
  font-weight: 800;
}
.option.pictured {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  min-height: 4rem;
  padding: 0.375rem 0.25rem;
  border-color: color-mix(in srgb, var(--tono) 40%, var(--p-content-border-color));
  font-size: 0.85rem;
}
.option.pictured :deep(.icon) {
  color: var(--tono);
}
.option.pictured[aria-pressed='true'] {
  border-color: var(--tono);
  background: var(--tono);
  color: var(--p-directo-sobre);
}
.option.pictured[aria-pressed='true'] :deep(.icon) {
  color: var(--p-directo-sobre);
}
.option.pictured[aria-pressed='true']::before {
  content: '✓';
  position: absolute;
  top: 0.125rem;
  right: 0.375rem;
  font-weight: 800;
}
.option.assist[aria-pressed='true'] {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.add-comment {
  border-style: dashed;
  color: var(--p-text-muted-color);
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
  grid-template-columns: 1fr;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem calc(0.625rem + env(safe-area-inset-bottom));
  border-top: 2px solid var(--p-content-border-color);
  background: var(--p-content-background);
}
.bottom.two {
  grid-template-columns: 1fr 1fr;
}
.bottom button {
  min-height: 3.75rem;
  border-radius: 1rem;
  font: inherit;
  font-size: 1.15rem;
  font-weight: 800;
  cursor: pointer;
}
.main {
  border: none;
}
.main.own {
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.main.rival {
  background: var(--p-directo-rival);
  color: var(--p-directo-sobre);
}
.secondary {
  border: 2px solid var(--p-text-color);
  background: var(--p-content-background);
  color: var(--p-text-color);
}
.layer {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--p-fondo);
}
</style>
