<!-- «+ De otro equipo del club» (plan R7, decisión 3 y 5a; R7.3, P7): apuntar en la convocatoria a un jugador de la
     plantilla de otro equipo del club en la misma temporada. Al abrirse pide esas plantillas (unos pocos equipos) y
     busca en ellas mientras se escribe, sin preguntar más al servidor: cada palabra, el comienzo de una del nombre,
     sin tildes ni mayúsculas, como el buscador del alta (R6.7). El elegido queda «Convocado» con el equipo del
     partido (D-128): «Convocado sin minutos» desde la hora de comienzo. -->
<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import { shownName } from '../../components/playerName'
import { teamNames } from '../../theme/names'
import { matchesSearch } from './lineup'

type Team = components['schemas']['TeamResponse']
type Player = components['schemas']['PlayerResponse']

const props = defineProps<{
  matchId: string
  // El equipo del partido, con el que juega el refuerzo.
  teamId: string
  seasonId: string
  teams: Team[]
  // Los que ya están en la convocatoria: no se ofrecen.
  known: Set<string>
  started: boolean
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

// Los diez primeros que casan, como el buscador del alta.
const LIMIT = 10

type Pool = { kind: 'loading' } | { kind: 'error'; error: ShownError } | { kind: 'ready'; players: Player[] }

const pool = ref<Pool>({ kind: 'loading' })
const typed = ref('')
const chosen = ref<string>()
const saving = ref(false)
const failure = ref<ShownError>()

const leaving = new AbortController()
onBeforeUnmount(() => leaving.abort())

const others = computed(() => props.teams.filter((team) => team.isOwn && team.id !== props.teamId))
const names = computed(() => teamNames(props.teams))
const found = computed(() =>
  pool.value.kind === 'ready'
    ? pool.value.players
        .filter((player) => !props.known.has(player.id) && matchesSearch(player.fullName, typed.value))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
        .slice(0, LIMIT)
    : [],
)

async function loadPool() {
  pool.value = { kind: 'loading' }
  try {
    const answers = await Promise.all(
      others.value.map((team) =>
        asResult(api.GET('/players', { params: { query: { teamId: team.id, seasonId: props.seasonId } }, signal: leaving.signal })),
      ),
    )
    const failed = answers.find((answer) => !answer.ok)
    if (failed && !failed.ok) pool.value = { kind: 'error', error: failed.error }
    else pool.value = { kind: 'ready', players: answers.flatMap((answer) => (answer.ok ? answer.data : [])) }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}
onMounted(loadPool)

// El foco, en el buscador: al montarse y otra vez al acabar de aparecer, que la ventana lo lleva a su ✕.
async function focusSearch() {
  await nextTick()
  document.getElementById('reinforcement-search')?.focus()
}
onMounted(focusSearch)

async function save() {
  if (!chosen.value) return
  saving.value = true
  failure.value = undefined
  try {
    const created = await asResult(
      api.POST('/appearances', {
        body: { playerId: chosen.value, matchId: props.matchId, teamId: props.teamId, status: 'convocado_sin_minutos' },
      }),
    )
    if (created.ok) emit('saved')
    else failure.value = created.error
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    header="Apuntar a un jugador de otro equipo del club"
    :style="{ width: '32rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusSearch"
  >
    <div class="search">
      <LoadError
        v-if="failure"
        :message="failure.message"
        :code="failure.code"
        :retry="failure.retry"
        @retry="save"
      />
      <label for="reinforcement-search">Nombre del jugador</label>
      <InputText
        id="reinforcement-search"
        v-model="typed"
        autocomplete="off"
        aria-describedby="reinforcement-help"
      />
      <small
        id="reinforcement-help"
        class="help"
      >De la plantilla de otro equipo del club esta temporada. Quedará {{ started ? '«Convocado sin minutos»' : '«Convocado»' }}.</small>

      <p
        v-if="pool.kind === 'loading'"
        role="status"
      >
        Cargando jugadores…
      </p>
      <LoadError
        v-else-if="pool.kind === 'error'"
        :message="pool.error.message"
        :code="pool.error.code"
        :retry="pool.error.retry"
        @retry="loadPool"
      />
      <template v-else-if="typed.trim() !== ''">
        <fieldset
          v-if="found.length > 0"
          class="found"
        >
          <legend class="visually-hidden">
            Jugadores encontrados
          </legend>
          <label
            v-for="player in found"
            :key="player.id"
            class="option"
          >
            <input
              v-model="chosen"
              type="radio"
              name="reinforcement"
              :value="player.id"
            >
            <span>{{ shownName(player.fullName) }}</span>
            <span class="team">{{ names.get(player.teamId) }}</span>
          </label>
        </fieldset>
        <p
          v-else
          role="status"
          class="none"
        >
          Ningún jugador de otro equipo del club se llama así.
        </p>
      </template>
    </div>
    <template #footer>
      <Button
        label="Apuntar"
        :disabled="!chosen || !found.some((player) => player.id === chosen)"
        :loading="saving"
        @click="save"
      />
      <Button
        label="Cancelar"
        severity="secondary"
        @click="emit('close')"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.search {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.help,
.team,
.none {
  color: var(--p-text-muted-color);
}
.found {
  margin: 0;
  padding: 0;
  border: none;
  display: flex;
  flex-direction: column;
}
.option {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.25rem;
  border-bottom: 1px solid var(--p-content-border-color);
  cursor: pointer;
}
.option .team {
  margin-left: auto;
  font-size: 0.8125rem;
}
/* Lo lee el lector de pantalla y no se ve. */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
