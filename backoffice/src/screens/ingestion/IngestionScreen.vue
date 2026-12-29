<!-- Ingesta: las pasadas de la ingesta de una temporada, de todas sus competiciones (plan R14, §3; DW-58 a DW-61).
     Pide la lista de temporadas una vez; con la elegida, sus equipos, sus competiciones y la primera página de pasadas
     a la vez; y al cambiar un filtro, el orden o la página, solo las pasadas. Filtra, ordena y pagina el servidor
     (D-174): aquí no se reordena nada, porque solo se tienen las de una página. -->
<script setup lang="ts">
import Select from 'primevue/select'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import ScrollBox from '../../components/ScrollBox.vue'
import SeasonPicker from '../../components/SeasonPicker.vue'
import SortableHeader from '../../components/SortableHeader.vue'
import { chooseSeason, newestFirst, type Season, type SeasonChoice, todayHere, toAddress } from '../home/seasons'
import { type RunsView, statusOptions, type StatusChoice, viewFromAddress, viewToAddress } from './address'
import { timesText } from './detail'
import { lastPage, pageButtons } from './pages'
import { ALL_COMPETITIONS, type CompetitionChoice, competitionChoices, competitionGroups, type Run, runRows, type RunStatus } from './rows'
import RunDetail from './RunDetail.vue'

const PER_PAGE = 20

type Registration = components['schemas']['TeamRegistrationResponse']

// Los estados de toda pantalla (LLD-B §3.1), como en la portada.
type State =
  | { kind: 'loading' }
  | { kind: 'error'; error: ShownError }
  | { kind: 'unknownSeason'; asked: string }
  | { kind: 'unknownCompetition' }
  | { kind: 'noSeasons' }
  // `view` es con qué se pidieron: mientras llega otra página, la tabla sigue diciendo la verdad de la que enseña.
  | { kind: 'runs'; runs: Run[]; total: number; view: RunsView }

const route = useRoute()
const router = useRouter()

const state = ref<State>({ kind: 'loading' })
// Pidiendo otra página, otro orden u otro filtro, con la tabla de antes a la vista.
const reloading = ref(false)
const seasons = ref<Season[]>()
const choice = ref<SeasonChoice>()
// Las competiciones de la temporada que se ve, con su equipo.
const loaded = ref<{ seasonId: string; choices: CompetitionChoice[]; registrations: Registration[] }>()

// Cada carga cancela la anterior, y salir de la pantalla cancela la que quede (LLD-B §3.2).
let pending: AbortController | undefined

const chosen = computed(() => (choice.value?.kind === 'chosen' ? choice.value : undefined))
const pickerLabels = computed(() => newestFirst(seasons.value ?? []).map((s) => s.label))
const view = computed(() => viewFromAddress(route.query))

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  const { signal } = leaving
  const asking = view.value

  try {
    if (!seasons.value) {
      state.value = { kind: 'loading' }
      const result = await asResult(api.GET('/seasons', { signal }))
      if (!result.ok) {
        fail(result.error)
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
    if (loaded.value?.seasonId !== seasonId) {
      loaded.value = undefined
      state.value = { kind: 'loading' }
    }
    // Con la tabla a la vista, se queda hasta que llega la nueva: así el foco no se pierde en la cabecera o en el
    // botón de página que se acaba de pulsar.
    if (state.value.kind === 'runs') reloading.value = true
    else state.value = { kind: 'loading' }

    const askRuns = asResult(
      api.GET('/ingestion-runs', {
        params: {
          query: {
            seasonId,
            competitionId: asking.competition,
            outcome: asking.status === 'all' ? undefined : asking.status,
            order: asking.oldestFirst ? 'asc' : undefined,
            page: asking.page,
            perPage: PER_PAGE,
          },
        },
        signal,
      }),
    )
    if (!loaded.value) {
      const [registered, answered] = await Promise.all([
        asResult(api.GET('/seasons/{seasonId}/registrations', { params: { path: { seasonId } }, signal })),
        asResult(api.GET('/competitions', { params: { query: { seasonId } }, signal })),
        // Se espera con ellas para que, si se cancela, nadie se quede sin recoger.
        askRuns,
      ])
      if (!registered.ok) {
        fail(registered.error)
        return
      }
      if (!answered.ok) {
        fail(answered.error)
        return
      }
      loaded.value = {
        seasonId,
        choices: competitionChoices(answered.data, registered.data),
        registrations: registered.data,
      }
    }
    // Una competición de la dirección que no es de esta temporada: se dice, en vez de una tabla vacía.
    if (asking.competition && !loaded.value.choices.some((c) => c.value === asking.competition)) {
      askRuns.catch(() => {}) // su respuesta ya no interesa, ni que se cancele
      reloading.value = false
      state.value = { kind: 'unknownCompetition' }
      return
    }

    const result = await askRuns
    if (signal.aborted) return
    if (!result.ok) {
      fail(result.error)
      return
    }
    // Una página de más (una dirección vieja: las pasadas se borran a las 5 semanas) lleva a la última que hay.
    const last = lastPage(result.data.total, PER_PAGE)
    if (asking.page > last) {
      router.replace(addressOf({ ...asking, page: last }))
      return
    }
    reloading.value = false
    state.value = { kind: 'runs', runs: result.data.data, total: result.data.total, view: asking }
  } catch (error) {
    // Cancelada por otra carga o por salir de la pantalla: no hay nada que enseñar.
    if (signal.aborted) return
    throw error
  }
}

function fail(error: ShownError) {
  reloading.value = false
  state.value = { kind: 'error', error }
}

// Al abrir, y cada vez que cambia la dirección (los filtros, el orden, las páginas, o «Atrás»).
watch(() => route.query, load, { immediate: true })
onBeforeUnmount(() => pending?.abort())

function addressOf(next: RunsView) {
  return { query: { temporada: route.query.temporada, ...viewToAddress(next) } }
}

// Cambiar un filtro o el orden vuelve a la página 1.
function pickStatus(status: StatusChoice) {
  router.push(addressOf({ ...view.value, status, page: 1 }))
}
function pickCompetition(competition: string) {
  router.push(addressOf({ ...view.value, competition: competition === ALL_COMPETITIONS ? undefined : competition, page: 1 }))
}
function turnOrder() {
  router.push(addressOf({ ...view.value, oldestFirst: !view.value.oldestFirst, page: 1 }))
}
function goToPage(page: number) {
  if (page < 1 || page > pageCount.value || page === view.value.page) return
  router.push(addressOf({ ...view.value, page }))
}
// Otra temporada tiene otras competiciones, así que la elegida se suelta; el estado y el orden se quedan.
function pickSeason(label: string) {
  router.push({
    query: { ...viewToAddress({ ...view.value, competition: undefined, page: 1 }), temporada: toAddress(label) },
  })
}

// Las filas desplegadas, por el `id` de su pasada: pueden ser varias, para compararlas.
const opened = ref(new Set<string>())
function toggle(id: string) {
  if (!opened.value.delete(id)) opened.value.add(id)
}

const groups = computed(() => (loaded.value ? competitionGroups(loaded.value.choices, loaded.value.registrations) : []))
const rows = computed(() => (state.value.kind === 'runs' ? runRows(state.value.runs, loaded.value?.choices ?? []) : []))
const pageCount = computed(() => (state.value.kind === 'runs' ? lastPage(state.value.total, PER_PAGE) : 1))
const caption = computed(() => `Pasadas de la ingesta de la temporada ${chosen.value?.season.label ?? ''}`)

const summary = computed(() => {
  if (state.value.kind !== 'runs') return ''
  const { total, view: shown } = state.value
  const count = total === 1 ? '1 pasada' : `${total} pasadas`
  return pageCount.value === 1 ? count : `${count} · página ${shown.page} de ${pageCount.value}`
})

const competitionName = (id: string | undefined) => loaded.value?.choices.find((c) => c.value === id)?.label

// «No hay pasadas para revisar de Cadete · Primera · Grupo 2 en esta temporada».
const nothing: Record<StatusChoice, string> = {
  review: 'No hay pasadas para revisar',
  failed: 'No hay pasadas fallidas',
  warning: 'No hay pasadas con avisos',
  succeeded: 'No hay pasadas terminadas bien',
  accepted: 'No hay pasadas pendientes',
  all: 'No hay pasadas',
}
const emptyText = computed(() => {
  if (state.value.kind !== 'runs') return ''
  const { status, competition } = state.value.view
  const name = competitionName(competition)
  return `${nothing[status]}${name ? ` de ${name}` : ''} en esta temporada.`
})

const icons: Record<RunStatus, string> = { failed: '✕', warning: '⚠', succeeded: '✓', accepted: '…' }
</script>

<template>
  <div class="heading">
    <h1>Ingesta</h1>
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
  <!-- Una temporada pasada sale vacía, y sin decirlo parecería que nunca se ingirió (D-178). -->
  <p
    v-if="chosen"
    class="note"
  >
    Cada vez que se traen los datos de la Federación queda aquí una pasada. Se guardan las de las últimas 5 semanas.
  </p>

  <div
    v-if="loaded"
    class="filters"
  >
    <div class="filter">
      <label
        id="run-status-label"
        for="run-status"
      >Estado</label>
      <Select
        label-id="run-status"
        :options="statusOptions"
        option-label="label"
        option-value="value"
        :model-value="view.status"
        aria-labelledby="run-status-label"
        scroll-height="20rem"
        @update:model-value="pickStatus"
      />
    </div>
    <div class="filter">
      <label
        id="run-competition-label"
        for="run-competition"
      >Competición</label>
      <!-- Con buscador, por la competición o por el equipo: un club grande pasa de 80 competiciones (DW-58). -->
      <Select
        class="competition"
        label-id="run-competition"
        :options="groups"
        option-group-label="team"
        option-group-children="items"
        option-label="label"
        option-value="value"
        filter
        auto-filter-focus
        scroll-height="20rem"
        :filter-fields="['label', 'team']"
        reset-filter-on-hide
        empty-filter-message="Ninguna competición lo dice"
        :pt="{ pcFilter: { root: { 'aria-label': 'Buscar una competición' } } }"
        :model-value="view.competition ?? ALL_COMPETITIONS"
        aria-labelledby="run-competition-label"
        @update:model-value="pickCompetition"
      >
        <!-- El nombre de la elegida lo pone la pantalla: PrimeVue lo busca en la lista ya filtrada, y el campo se
             quedaría en blanco mientras se busca otra. -->
        <template #value>
          {{ competitionName(view.competition) ?? 'Todas' }}
        </template>
      </Select>
    </div>
  </div>

  <!-- Se lee en voz alta sin mover el foco (LLD-B §10.3). -->
  <p
    v-if="state.kind === 'loading'"
    role="status"
  >
    Cargando pasadas…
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
      <RouterLink to="/ingesta">
        Ir a la temporada en curso
      </RouterLink>
    </p>
  </LoadError>
  <LoadError
    v-else-if="state.kind === 'unknownCompetition'"
    message="Esa competición no es de esta temporada"
    :retry="false"
  >
    <p>
      <RouterLink :to="addressOf({ ...view, competition: undefined, page: 1 })">
        Ver las pasadas de todas las competiciones
      </RouterLink>
    </p>
  </LoadError>
  <p v-else-if="state.kind === 'noSeasons'">
    Todavía no hay ninguna temporada.
  </p>
  <template v-else>
    <p v-if="state.total === 0">
      {{ emptyText }}
    </p>
    <ScrollBox
      v-else
      :label="caption"
    >
      <table
        class="runs"
        :class="{ reloading }"
        :aria-busy="reloading"
      >
        <caption class="visually-hidden">
          {{ caption }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span class="visually-hidden">Detalle</span>
            </th>
            <!-- La única que se ordena: la que el servidor sabe ordenar (LLD-B §3.6). -->
            <SortableHeader
              label="Cuándo"
              :sort="state.view.oldestFirst ? 'ascending' : 'descending'"
              @sort="turnOrder"
            />
            <th scope="col">
              Equipo y competición
            </th>
            <th scope="col">
              Qué
            </th>
            <th scope="col">
              Cómo acabó
            </th>
            <th scope="col">
              Motivo
            </th>
          </tr>
        </thead>
        <tbody>
          <template
            v-for="(row, index) in rows"
            :key="row.id"
          >
            <!-- Toda la fila despliega su detalle; con el teclado, el botón de la flecha (LLD-B §10.1). -->
            <tr
              :data-run="row.id"
              class="clickable"
              @click="toggle(row.id)"
            >
              <td class="toggle">
                <button
                  type="button"
                  :aria-label="`Detalle de ${row.team}, ${row.kind}, ${row.when}`"
                  :aria-expanded="opened.has(row.id)"
                  @click.stop="toggle(row.id)"
                >
                  {{ opened.has(row.id) ? '▾' : '▸' }}
                </button>
              </td>
              <th
                scope="row"
                class="when"
              >
                {{ row.when }}
              </th>
              <td>
                {{ row.team }}
                <span class="second">{{ row.competition }}</span>
              </td>
              <td>{{ row.kind }}</td>
              <!-- El único sitio con color, y nunca solo: con su palabra (LLD-B §9.4). -->
              <td class="status">
                <span
                  aria-hidden="true"
                  :class="['icon', row.status]"
                >{{ icons[row.status] }}</span> <span :class="row.status">{{ row.statusName }}</span>
              </td>
              <td class="reason">
                <template v-if="row.reason">
                  {{ row.reason.message }}{{ timesText(row.reason.times) }}
                  <span
                    v-if="row.reason.others > 0"
                    class="second"
                  >y {{ row.reason.others }} {{ row.reason.others === 1 ? 'aviso más' : 'avisos más' }}</span>
                  <span
                    v-if="row.reason.advice"
                    class="second"
                  >{{ row.reason.advice }}</span>
                </template>
              </td>
            </tr>
            <tr v-if="opened.has(row.id)">
              <td />
              <td
                colspan="5"
                class="detail"
              >
                <RunDetail
                  :run="state.runs[index]!"
                  :row="row"
                />
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </ScrollBox>

    <div
      v-if="state.total > 0"
      class="foot"
    >
      <!-- Al cambiar de página, de orden o de filtro, el lector dice cuántas hay y en cuál está (LLD-B §10.3). -->
      <p
        role="status"
        class="summary"
      >
        {{ summary }}
      </p>
      <!-- «Anterior» y «Siguiente» no se apagan con `disabled`: el foco se perdería al llegar a la última. -->
      <nav
        v-if="pageCount > 1"
        class="pages"
        aria-label="Páginas"
      >
        <button
          type="button"
          :aria-disabled="state.view.page === 1"
          @click="goToPage(state.view.page - 1)"
        >
          Anterior
        </button>
        <template
          v-for="(button, index) in pageButtons(state.view.page, pageCount)"
          :key="button === 'gap' ? `gap-${index}` : button"
        >
          <span
            v-if="button === 'gap'"
            aria-hidden="true"
          >…</span>
          <button
            v-else
            type="button"
            :aria-label="`Página ${button}`"
            :aria-current="button === state.view.page ? 'page' : undefined"
            @click="goToPage(button)"
          >
            {{ button }}
          </button>
        </template>
        <button
          type="button"
          :aria-disabled="state.view.page === pageCount"
          @click="goToPage(state.view.page + 1)"
        >
          Siguiente
        </button>
      </nav>
    </div>
  </template>
</template>

<style scoped>
.heading,
.foot {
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
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.5rem;
  margin-bottom: 1rem;
}
.filter {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
/* El nombre más largo no ensancha el campo al elegirlo, ni se sale en una pantalla estrecha. */
.competition {
  width: 24rem;
  min-width: 0;
}
.runs {
  width: 100%;
  border-collapse: collapse;
  background: var(--p-content-background);
}
.runs.reloading {
  opacity: 0.6;
}
th,
td {
  padding: 0.625rem 0.75rem;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--p-content-border-color);
}
thead th {
  vertical-align: middle;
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
.toggle {
  padding-right: 0;
}
.toggle button {
  min-width: 1.5rem;
  min-height: 1.5rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--p-text-muted-color);
  font: inherit;
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
}
.when,
.status {
  white-space: nowrap;
}
/* En una pantalla estrecha se desplaza la tabla, en vez de aplastarse el motivo en una columna de una palabra. */
.reason {
  min-width: 18rem;
}
.second {
  display: block;
  margin-top: 0.125rem;
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
.icon {
  display: inline-block;
  width: 1.25em;
  font-weight: 700;
}
.failed {
  color: var(--p-estado-fallo);
}
/* Lo mismo con el rojo (4,41): se acerca un poco al color del texto. */
.clickable:hover .failed {
  color: color-mix(in srgb, var(--p-estado-fallo) 80%, var(--p-text-color));
}
.warning {
  color: var(--p-estado-aviso);
}
.succeeded {
  color: var(--p-estado-bien);
}
.accepted {
  color: var(--p-estado-en-marcha);
}
.summary {
  color: var(--p-text-muted-color);
}
.pages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}
.pages button {
  min-width: 2.25rem;
  min-height: 2.25rem;
  padding: 0.25rem 0.625rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 0.375rem;
  background: var(--p-content-background);
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.pages button:hover {
  background: var(--p-content-hover-background);
}
.pages button:focus-visible {
  outline: 2px solid var(--p-primary-color);
  outline-offset: 2px;
}
/* La que se ve: en otro color y en negrita, para no depender solo del color (LLD-B §9.4). */
.pages button[aria-current='page'] {
  border-color: var(--p-primary-color);
  color: var(--p-primary-color);
  font-weight: 700;
}
.pages button[aria-disabled='true'] {
  background: none;
  color: var(--p-text-muted-color);
  cursor: default;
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
