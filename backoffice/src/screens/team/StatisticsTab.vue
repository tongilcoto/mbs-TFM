<!-- La pestaña Estadísticas de la ficha del equipo (plan R10, §3 y decisión 3), entre Resultados y Plantilla. De
     arriba abajo: los goleadores del equipo y los de la liga, en dos columnas (una en pantallas estrechas); y el
     rendimiento en total, en casa y fuera, con la racha; y el desglose de los goles marcados y los encajados, cada
     uno a todo el ancho, en dibujo (decisión 2; GoalBreakdownBlock.vue). Todo de la temporada;
     los goleadores de la liga, de la competición que se ve en la cabecera. Las cuentas las hace el servidor
     (`getTeamPerformance`, `getTeamGoalBreakdown`, `listTeamPlayerStats`, `listLeagueScorers`); esta pestaña las pide y las pinta
     (statistics.ts). Sin partidos jugados, un texto en vez de los bloques vacíos. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult, type Result } from '../../api/result'
import type { components } from '../../api/schema'
import GoalBreakdownBlock from '../../components/GoalBreakdownBlock.vue'
import LoadError from '../../components/LoadError.vue'
import StreakBoxes from '../../components/StreakBoxes.vue'
import { reportTarget, type StreakBox, type StreakTarget } from '../../components/streak'
import type { Season } from '../home/seasons'
import { breakdownView } from './breakdown'
import { competitionPath, matchPath, playerPath } from './header'
import { hasPlayed, leagueBox, needsMorePages, performanceRows, teamScorers } from './statistics'

type Performance = components['schemas']['TeamPerformanceResponse']
type Breakdown = components['schemas']['TeamGoalBreakdownResponse']
type PlayerStats = components['schemas']['TeamPlayerStatsResponse']
type Player = components['schemas']['PlayerResponse']
type LeagueScorer = components['schemas']['LeagueScorerResponse']

const props = defineProps<{
  teamId: string
  season: Season
  // La competición que se ve en la cabecera: la de los goleadores de la liga. Sin ella, no hay recuadro Liga.
  competitionId?: string
  // La ficha lo sube cada vez que se refresca sola o tras ↻: se vuelve a pedir todo, sin «Cargando…».
  refreshCount: number
}>()

type Data = { performance: Performance; breakdown: Breakdown; stats: PlayerStats[]; players: Player[]; ranking: LeagueScorer[] }
type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & Data)

const state = ref<State>({ kind: 'loading' })

// Cada carga cancela la anterior, y salir cancela la que quede (LLD-B §3.2).
let pending: AbortController | undefined

const played = computed(() => state.value.kind === 'ready' && hasPlayed(state.value.performance))
const scorers = computed(() =>
  state.value.kind === 'ready' ? teamScorers(state.value.stats, new Map(state.value.players.map((p) => [p.id, p]))) : [],
)
const league = computed(() =>
  state.value.kind === 'ready' ? leagueBox(state.value.ranking, new Set(state.value.stats.map((row) => row.playerId))) : undefined,
)
const performance = computed(() => (state.value.kind === 'ready' ? performanceRows(state.value.performance) : []))
const breakdowns = computed(() =>
  state.value.kind === 'ready'
    ? [breakdownView(state.value.breakdown.scored, 'Goles marcados', 'scored'), breakdownView(state.value.breakdown.conceded, 'Goles encajados', 'conceded')]
    : [],
)
// Cada cuadro de la racha lleva a su acta; el descanso, a su jornada de la competición que se ve (DW-45).
const streakLink = computed(() => {
  const competitionId = props.competitionId
  if (competitionId === undefined) return undefined
  const label = props.season.label
  return (box: StreakBox): StreakTarget =>
    reportTarget(box, (id) => matchPath(label, id), (round) => `${competitionPath(label, competitionId)}?jornada=${round}`)
})

// El ranking de la liga: la primera página (100, el máximo) trae los 3 primeros; si el mejor del equipo no está en
// ella, las siguientes, hasta encontrarlo o acabar (D-157).
async function fetchRanking(teamPlayerIds: Set<string>, signal: AbortSignal): Promise<Result<LeagueScorer[]>> {
  if (props.competitionId === undefined) return { ok: true, data: [] }
  const all: LeagueScorer[] = []
  for (let page = 1; ; page++) {
    const answer = await asResult(
      api.GET('/league-scorers', { params: { query: { competitionId: props.competitionId, page, perPage: 100 } }, signal }),
    )
    if (!answer.ok) return answer
    all.push(...answer.data.data)
    if (answer.data.data.length === 0 || !needsMorePages(all, answer.data.total, teamPlayerIds)) return { ok: true, data: all }
  }
}

async function fetchAll(signal: AbortSignal): Promise<Result<Data>> {
  const path = { teamId: props.teamId, seasonId: props.season.id }
  const [performance, breakdown, stats, players] = await Promise.all([
    asResult(api.GET('/teams/{teamId}/registrations/{seasonId}/performance', { params: { path }, signal })),
    asResult(api.GET('/teams/{teamId}/registrations/{seasonId}/goal-breakdown', { params: { path }, signal })),
    asResult(api.GET('/teams/{teamId}/registrations/{seasonId}/player-stats', { params: { path }, signal })),
    asResult(api.GET('/players', { params: { query: { teamId: props.teamId, seasonId: props.season.id } }, signal })),
  ])
  if (!performance.ok) return performance
  if (!breakdown.ok) return breakdown
  if (!stats.ok) return stats
  if (!players.ok) return players
  const ranking = await fetchRanking(new Set(stats.data.map((row) => row.playerId)), signal)
  if (!ranking.ok) return ranking
  return { ok: true, data: { performance: performance.data, breakdown: breakdown.data, stats: stats.data, players: players.data, ranking: ranking.data } }
}

// Al abrir y con *Reintentar*, con «Cargando estadísticas…»; en el refresco (`quiet`), sin él, y si falla se deja
// como estaba.
async function load(quiet = false) {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  if (!quiet) state.value = { kind: 'loading' }
  try {
    const found = await fetchAll(leaving.signal)
    if (found.ok) state.value = { kind: 'ready', ...found.data }
    else if (!quiet) state.value = { kind: 'error', error: found.error }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => props.teamId, () => props.season.id, () => props.competitionId], () => load(), { immediate: true })
watch(() => props.refreshCount, () => load(true))
onBeforeUnmount(() => pending?.abort())
</script>

<template>
  <section
    aria-label="Estadísticas"
    class="statistics"
  >
    <p
      v-if="state.kind === 'loading'"
      role="status"
    >
      Cargando estadísticas…
    </p>
    <LoadError
      v-else-if="state.kind === 'error'"
      :message="state.error.message"
      :code="state.error.code"
      :retry="state.error.retry"
      @retry="load()"
    />
    <p
      v-else-if="!played"
      class="empty"
    >
      El equipo aún no ha jugado ningún partido esta temporada.
    </p>
    <template v-else>
      <div class="columns">
        <section
          class="box"
          aria-labelledby="scorers-team-title"
        >
          <h2
            id="scorers-team-title"
            class="box-title"
          >
            Equipo
          </h2>
          <ol
            v-if="scorers.length > 0"
            class="scorers"
          >
            <li
              v-for="scorer in scorers"
              :key="scorer.playerId"
            >
              <div class="scorer-line">
                <RouterLink :to="playerPath(season.label, scorer.playerId)">
                  {{ scorer.name }}
                </RouterLink>
                <span class="goals">{{ scorer.goals }} {{ scorer.goals === 1 ? 'gol' : 'goles' }}</span>
              </div>
              <p class="detail">
                {{ scorer.average }}
              </p>
            </li>
          </ol>
          <p
            v-else
            class="detail"
          >
            Aún no ha marcado nadie.
          </p>
        </section>

        <!-- Sin goleadores de la federación, no sale (D-48). -->
        <section
          v-if="league"
          class="box"
          aria-labelledby="scorers-league-title"
        >
          <h2
            id="scorers-league-title"
            class="box-title"
          >
            Liga
          </h2>
          <ol class="scorers">
            <li
              v-for="row in league.top"
              :key="`${row.position}-${row.name}`"
              :class="{ own: row.own }"
            >
              <div class="scorer-line">
                <span><span class="position">{{ row.position }}</span> {{ row.name }}</span>
                <span class="goals">{{ row.goals }} {{ row.goals === 1 ? 'gol' : 'goles' }}</span>
              </div>
              <p class="detail">
                {{ row.team }}
              </p>
            </li>
          </ol>
          <div
            v-if="league.below"
            class="own below"
          >
            <p class="note">
              El mejor del equipo
            </p>
            <div class="scorer-line">
              <span><span class="position">{{ league.below.position }}</span> {{ league.below.name }}</span>
              <span class="goals">{{ league.below.goals }} {{ league.below.goals === 1 ? 'gol' : 'goles' }}</span>
            </div>
          </div>
        </section>
      </div>

      <section
        class="box"
        aria-labelledby="performance-title"
      >
        <h2
          id="performance-title"
          class="box-title"
        >
          Rendimiento
        </h2>
        <div class="scroll">
          <table aria-labelledby="performance-title">
            <thead>
              <tr>
                <th scope="col">
                  <span class="visually-hidden">Dónde</span>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Jugados">J</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Ganados">G</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Empatados">E</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Perdidos">P</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Goles a favor">GF</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Goles en contra">GC</abbr>
                </th>
                <th
                  scope="col"
                  class="number"
                >
                  <abbr title="Puntos">Pts</abbr>
                </th>
                <th scope="col">
                  Racha
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in performance"
                :key="row.label"
              >
                <th scope="row">
                  {{ row.label }}
                </th>
                <td class="number">
                  {{ row.played }}
                </td>
                <td class="number">
                  {{ row.won }}
                </td>
                <td class="number">
                  {{ row.drawn }}
                </td>
                <td class="number">
                  {{ row.lost }}
                </td>
                <td class="number">
                  {{ row.goalsFor }}
                </td>
                <td class="number">
                  {{ row.goalsAgainst }}
                </td>
                <td class="number points">
                  {{ row.points }}
                </td>
                <td>
                  <StreakBoxes
                    :boxes="row.form"
                    :link="streakLink"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <GoalBreakdownBlock
        v-for="view in breakdowns"
        :key="view.tone"
        :view="view"
      />
    </template>
  </section>
</template>

<style scoped>
.statistics {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.empty {
  margin: 0;
}
/* Los dos recuadros de goleadores, lado a lado; en una pantalla estrecha, uno debajo de otro. */
.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}
.box {
  padding: 0.875rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
}
/* El título de cada bloque es de sección, no de columna: más grande que los nombres de debajo, en el color del
   texto y separado por una raya. */
.box-title {
  margin: 0 0 0.75rem;
  padding-bottom: 0.375rem;
  border-bottom: 1px solid var(--p-content-border-color);
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--p-text-color);
}
.scorers {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.scorer-line {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-weight: 600;
}
.goals {
  white-space: nowrap;
}
.position {
  display: inline-block;
  min-width: 2rem;
  color: var(--p-text-muted-color);
}
.detail {
  margin: 0.125rem 0 0;
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
/* El mejor del equipo, en ámbar (decisión 3): el borde a la izquierda y el texto del color del aviso, no solo el
   fondo (LLD-B §9.4). */
.own {
  padding-left: 0.5rem;
  border-left: 3px solid var(--p-estado-aviso);
}
.own .scorer-line {
  color: var(--p-estado-aviso);
}
.below {
  margin-top: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--p-content-border-color);
}
.note {
  margin: 0 0 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--p-estado-aviso);
}
/* La tabla se desplaza de lado si no cabe. */
.scroll {
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  padding: 0.375rem 0.5rem;
  text-align: left;
  white-space: nowrap;
}
thead th {
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
tbody tr + tr {
  border-top: 1px solid var(--p-content-border-color);
}
.number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.points {
  font-weight: 700;
}
abbr {
  text-decoration: none;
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
