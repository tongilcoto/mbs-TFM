<!-- Competiciones: las de una temporada, con su modalidad, el equipo del club y sus tramos de sanción (plan R9, §3;
     DW-38). Pide la lista de temporadas una vez; con la elegida, sus equipos y sus competiciones a la vez, y después
     los tramos de cada competición, también a la vez (plan R9, §5: la lista no los trae). Un clic en una fila abre la
     ventana «Competición», y lo que guarda se pinta en la fila sin volver a pedir nada. -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import ScrollBox from '../../components/ScrollBox.vue'
import SeasonPicker from '../../components/SeasonPicker.vue'
import { chooseSeason, newestFirst, type Season, type SeasonChoice, todayHere, toAddress } from '../home/seasons'
import CompetitionDialog from './CompetitionDialog.vue'
import { type CompetitionRow, competitionRows } from './rows'

type Competition = components['schemas']['CompetitionResponse']
type Registration = components['schemas']['TeamRegistrationResponse']
type Bracket = components['schemas']['SanctionBracketResponse']

// Los estados de toda pantalla (LLD-B §3.1), como en la portada.
type State =
  | { kind: 'loading' }
  | { kind: 'error'; error: ShownError }
  | { kind: 'unknownSeason'; asked: string }
  | { kind: 'noSeasons' }
  | { kind: 'noCompetitions' }
  | { kind: 'competitions'; rows: CompetitionRow[] }

// Lo que llegó del servidor, para rehacer las filas cuando la ventana guarda algo.
interface Loaded {
  competitions: Competition[]
  registrations: Registration[]
  brackets: Map<string, Bracket[]>
}

const route = useRoute()
const router = useRouter()

const state = ref<State>({ kind: 'loading' })
const seasons = ref<Season[]>()
const choice = ref<SeasonChoice>()
// Vigilado: la ventana abierta sale de aquí.
const loaded = shallowRef<Loaded>()
// La competición cuya ventana está abierta.
const editing = ref<string>()

// Cada carga cancela la anterior, y salir de la pantalla cancela la que quede (LLD-B §3.2).
let pending: AbortController | undefined

const chosen = computed(() => (choice.value?.kind === 'chosen' ? choice.value : undefined))
const pickerLabels = computed(() => newestFirst(seasons.value ?? []).map((s) => s.label))

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  editing.value = undefined
  state.value = { kind: 'loading' }

  try {
    if (!seasons.value) {
      const result = await asResult(api.GET('/seasons', { signal: leaving.signal }))
      if (!result.ok) {
        state.value = { kind: 'error', error: result.error }
        return
      }
      seasons.value = result.data
    }

    // Sin `?temporada=`, la misma que elige la portada.
    const asked = typeof route.query.temporada === 'string' ? route.query.temporada : undefined
    choice.value = chooseSeason(seasons.value, asked, todayHere())
    if (choice.value.kind === 'none') {
      state.value = { kind: 'noSeasons' }
      return
    }
    if (choice.value.kind === 'unknown') {
      state.value = { kind: 'unknownSeason', asked: choice.value.asked }
      return
    }

    const seasonId = choice.value.season.id
    const [registered, answered] = await Promise.all([
      asResult(api.GET('/seasons/{seasonId}/registrations', { params: { path: { seasonId } }, signal: leaving.signal })),
      asResult(api.GET('/competitions', { params: { query: { seasonId } }, signal: leaving.signal })),
    ])
    if (!registered.ok) {
      state.value = { kind: 'error', error: registered.error }
      return
    }
    if (!answered.ok) {
      state.value = { kind: 'error', error: answered.error }
      return
    }
    if (answered.data.length === 0) {
      state.value = { kind: 'noCompetitions' }
      return
    }

    // Los tramos de cada competición, todos a la vez. Si falla uno, la pantalla entera da el error: una columna a
    // medias diría «Sin tramos» de una competición que sí los tiene.
    const brackets = await Promise.all(
      answered.data.map((competition) =>
        asResult(
          api.GET('/sanction-brackets', { params: { query: { competitionId: competition.id } }, signal: leaving.signal }),
        ),
      ),
    )
    const failed = brackets.find((result) => !result.ok)
    if (failed && !failed.ok) {
      state.value = { kind: 'error', error: failed.error }
      return
    }
    const byCompetition = new Map(
      answered.data.map((competition, index) => {
        const result = brackets[index]!
        return [competition.id, result.ok ? result.data : []]
      }),
    )
    loaded.value = { competitions: answered.data, registrations: registered.data, brackets: byCompetition }
    paint()
  } catch (error) {
    // Cancelada por otra carga o por salir de la pantalla: no hay nada que enseñar.
    if (leaving.signal.aborted) return
    throw error
  }
}

function paint() {
  const data = loaded.value
  if (!data) return
  state.value = { kind: 'competitions', rows: competitionRows(data.competitions, data.registrations, data.brackets) }
}

const editedCompetition = computed(() => loaded.value?.competitions.find((c) => c.id === editing.value))

// Lo que la ventana ha guardado, en la fila: el nombre que devuelve el servidor, o los tramos nuevos.
function saved(part: { competition: Competition } | { brackets: Bracket[] }) {
  const data = loaded.value
  if (!data || !editing.value) return
  loaded.value =
    'competition' in part
      ? { ...data, competitions: data.competitions.map((c) => (c.id === part.competition.id ? part.competition : c)) }
      : { ...data, brackets: new Map(data.brackets).set(editing.value, part.brackets) }
  paint()
}

// Al cerrar la ventana, el foco vuelve a la fila de la que salió (LLD-B §10.3).
async function closeDialog() {
  const id = editing.value
  editing.value = undefined
  await nextTick()
  document.querySelector<HTMLElement>(`[data-competition="${id}"]`)?.focus()
}

// Al abrir, y cada vez que cambia la temporada de la dirección (el selector, o «Atrás»).
watch(() => route.query.temporada, load, { immediate: true })
onBeforeUnmount(() => pending?.abort())

// El selector cambia la dirección, como en la portada: «Atrás» vuelve a la anterior y el enlace se puede compartir.
function pickSeason(label: string) {
  router.push({ query: { ...route.query, temporada: toAddress(label) } })
}

const caption = computed(() => `Competiciones de la temporada ${chosen.value?.season.label ?? ''}`)
</script>

<template>
  <div class="heading">
    <h1>Competiciones</h1>
    <SeasonPicker
      v-if="seasons && seasons.length > 0"
      :labels="pickerLabels"
      :model-value="chosen?.season.label ?? ''"
      @update:model-value="pickSeason"
    />
  </div>
  <p
    v-if="chosen?.note"
    class="note"
  >
    Temporada {{ chosen.season.label }} · {{ chosen.note }}
  </p>

  <!-- Se lee en voz alta sin mover el foco (LLD-B §10.3). -->
  <p
    v-if="state.kind === 'loading'"
    role="status"
  >
    Cargando competiciones…
  </p>
  <LoadError
    v-else-if="state.kind === 'error'"
    :message="state.error.message"
    :code="state.error.code"
    :retry="state.error.retry"
    @retry="load"
  />
  <LoadError
    v-else-if="state.kind === 'unknownSeason'"
    :message="`No hay ninguna temporada ${state.asked}`"
    :retry="false"
  >
    <p>
      <RouterLink to="/competiciones">
        Ir a la temporada en curso
      </RouterLink>
    </p>
  </LoadError>
  <p v-else-if="state.kind === 'noSeasons'">
    Todavía no hay ninguna temporada.
  </p>
  <p v-else-if="state.kind === 'noCompetitions'">
    No hay competiciones en la temporada {{ chosen?.season.label }}.
  </p>
  <ScrollBox
    v-else
    :label="caption"
  >
    <table class="competitions">
      <caption class="visually-hidden">
        {{ caption }}
      </caption>
      <thead>
        <tr>
          <th scope="col">
            Competición
          </th>
          <th scope="col">
            Modalidad
          </th>
          <th scope="col">
            Equipo del club
          </th>
          <th scope="col">
            Tramos de sanción
          </th>
        </tr>
      </thead>
      <tbody>
        <!-- Toda la fila abre la ventana; con el teclado, el botón del nombre (LLD-B §10.1). -->
        <tr
          v-for="row in state.rows"
          :key="row.id"
          class="clickable"
          @click="editing = row.id"
        >
          <th scope="row">
            <button
              type="button"
              class="open"
              :data-competition="row.id"
              @click.stop="editing = row.id"
            >
              {{ row.name }}
            </button>
          </th>
          <td>{{ row.modality }}</td>
          <td>{{ row.team }}</td>
          <td>
            <span v-if="row.thresholds">{{ row.thresholds }}</span>
            <span
              v-else
              class="muted"
            >Sin tramos</span>
          </td>
        </tr>
      </tbody>
    </table>
  </ScrollBox>

  <CompetitionDialog
    v-if="editedCompetition"
    :key="editedCompetition.id"
    :competition="editedCompetition"
    :brackets="loaded?.brackets.get(editedCompetition.id) ?? []"
    @saved="saved"
    @close="closeDialog"
  />
</template>

<style scoped>
.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.note {
  margin-top: 0;
  color: var(--p-text-muted-color);
}
.competitions {
  width: 100%;
  border-collapse: collapse;
  background: var(--p-content-background);
}
th,
td {
  padding: 0.625rem 0.75rem;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--p-content-border-color);
}
thead th {
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
tbody th {
  font-weight: 400;
}
.clickable {
  cursor: pointer;
}
/* Con el ratón encima, el fondo se oscurece y el gris de siempre deja de leerse (4,34; WCAG pide 4,5): los textos en
   gris de la fila pasan al gris que el tema tiene para esto. */
.clickable:hover {
  background: var(--p-content-hover-background);
  --p-text-muted-color: var(--p-text-hover-muted-color);
}
/* El nombre es un botón, pero se lee como el texto de la fila. */
.open {
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.open:hover {
  text-decoration: underline;
}
.muted {
  color: var(--p-text-muted-color);
}
/* El título de la tabla: lo lee el lector, no se ve (LLD-B §10.1). */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
