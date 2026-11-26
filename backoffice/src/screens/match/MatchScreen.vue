<!-- El acta de un partido (plan R7, §3 y decisiones 4, 5, 8 y 11): `/temporadas/:temporada/partidos/:id`. Arriba, el
     enlace de vuelta a Resultados del equipo, la competición y el enlace a su jornada; el marcador, que es de la
     Federación y no se toca; el aviso de en qué situación está el acta; y la convocatoria, los goles y las tarjetas,
     que apunta el club. Antes de la hora de comienzo, solo la convocatoria. De momento, todo de solo lectura (R7.14):
     apuntar llega con R7.16 a R7.18.
     Si la temporada del camino no es la del partido, si es entre dos rivales o es la jornada de descanso, «No se ha
     encontrado el partido». -->
<script setup lang="ts">
import Button from 'primevue/button'
import Select from 'primevue/select'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import NoticeBox from '../../components/NoticeBox.vue'
import ScrollBox from '../../components/ScrollBox.vue'
import { competitionLabel, teamName } from '../../theme/names'
import { type Season, toAddress } from '../home/seasons'
import { isTeamCode } from '../sync-team/link'
import { competitionPath, matchPath, tabPath } from '../team/header'
import { fetchAllMatches } from '../team/matches'
import {
  cardRows,
  goalRows,
  hasReport,
  hasStarted,
  lineupRows,
  matchOptions,
  missingPlayers,
  neighbours,
  ownSide,
  scoreboardOf,
  situationNotice,
  situationOf,
  whenAndWhere,
} from './report'

type Match = components['schemas']['MatchDetailResponse']
type ListedMatch = components['schemas']['MatchResponse']
type Competition = components['schemas']['CompetitionResponse']
type Team = components['schemas']['TeamResponse']
type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type Goal = components['schemas']['GoalResponse']
type Card = components['schemas']['CardResponse']

// El que no existe, el de otra temporada, el de dos rivales y el descanso: sin código en pequeño, como la
// competición, salvo si lo dijo el servidor.
const matchNotFound: ShownError = { message: 'No se ha encontrado el partido', retry: false }

type State =
  | { kind: 'loading' }
  | { kind: 'error'; error: ShownError; notFound: boolean }
  | {
      kind: 'ready'
      match: Match
      season: Season
      competition: Competition
      team: Team
      roster: Player[]
      appearances: Appearance[]
      goals: Goal[]
      cards: Card[]
      players: Map<string, Player>
      // Los partidos del equipo en la temporada, para el navegador; sin ellos, no sale.
      teamMatches: ListedMatch[]
      now: Date
    }

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
const teamTitle = computed(() => (ready.value ? teamName(ready.value.team.category, ready.value.team.letter) : ''))
const started = computed(() => (ready.value ? hasStarted(ready.value.match, ready.value.now) : false))
const notice = computed(() => {
  const shown = ready.value
  return shown && situationNotice(situationOf(shown.match, shown.season, shown.now), shown.match.reportLoadedAt)
})
const scoreboard = computed(() => ready.value && scoreboardOf(ready.value.match))
const lineup = computed(() => {
  const shown = ready.value
  return shown ? lineupRows(shown.roster, shown.appearances, shown.team.id, shown.players, started.value) : []
})
const goals = computed(() => (ready.value ? goalRows(ready.value.goals, ready.value.match, ready.value.players) : []))
const cards = computed(() => (ready.value ? cardRows(ready.value.cards, ready.value.players) : []))
const resultsLink = computed(() => (ready.value ? tabPath('resultados', ready.value.season.label, ready.value.team.id) : '/'))
const roundLink = computed(() =>
  ready.value
    ? {
        path: competitionPath(ready.value.season.label, ready.value.competition.id),
        query: { jornada: String(ready.value.match.roundNumber) },
      }
    : '/',
)

// El navegador entre partidos del equipo en esta competición (decisión 5g).
const options = computed(() => (ready.value ? matchOptions(ready.value.teamMatches, ready.value.competition.id, ready.value.team.id) : []))
const around = computed(() => (ready.value ? neighbours(options.value, ready.value.match.id) : {}))

// Moverse a otro partido cambia la dirección: recargar deja en el mismo, y «Atrás» vuelve al anterior.
function goTo(matchId: string | undefined) {
  if (!matchId || !ready.value || matchId === ready.value.match.id) return
  router.push(matchPath(ready.value.season.label, matchId))
}

function failed(error: ShownError, notFound = false) {
  state.value = { kind: 'error', error, notFound }
}

// El partido y las temporadas a la vez; con ellos, la competición (que dice si la temporada es la suya), el equipo,
// su plantilla y lo apuntado en el acta; y al final, los jugadores que el acta nombra y no están en la plantilla.
async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  const signal = leaving.signal
  state.value = { kind: 'loading' }
  const id = String(route.params.id)
  if (!isTeamCode(id)) return failed(matchNotFound, true)
  try {
    const [found, seasons] = await Promise.all([
      asResult(api.GET('/matches/{matchId}', { params: { path: { matchId: id } }, signal })),
      asResult(api.GET('/seasons', { signal })),
    ])
    if (!found.ok) return failed(found.error, found.error.code === 'MATCH_NOT_FOUND')
    if (!seasons.ok) return failed(seasons.error)
    const match = found.data
    const own = ownSide(match)
    const season = seasons.data.find((s) => toAddress(s.label) === route.params.temporada)
    if (!season || !own || !hasReport(match)) return failed(matchNotFound, true)

    const [competitions, team, roster, appearances, goals, cards, teamMatches] = await Promise.all([
      asResult(api.GET('/competitions', { params: { query: { seasonId: season.id } }, signal })),
      asResult(api.GET('/teams/{teamId}', { params: { path: { teamId: own.teamId } }, signal })),
      asResult(api.GET('/players', { params: { query: { teamId: own.teamId, seasonId: season.id } }, signal })),
      asResult(api.GET('/appearances', { params: { query: { matchId: id, teamId: own.teamId } }, signal })),
      asResult(api.GET('/goals', { params: { query: { matchId: id, perPage: 100 } }, signal })),
      asResult(api.GET('/cards', { params: { query: { matchId: id } }, signal })),
      fetchAllMatches({ teamId: own.teamId, seasonId: season.id }, signal),
    ])
    if (!competitions.ok) return failed(competitions.error)
    // La temporada del camino tiene que ser la del partido (decisión 4): su competición está entre las de esa.
    const competition = competitions.data.find((c) => c.id === match.competitionId)
    if (!competition) return failed(matchNotFound, true)
    for (const answer of [team, roster, appearances, goals, cards]) if (!answer.ok) return failed(answer.error)
    if (!team.ok || !roster.ok || !appearances.ok || !goals.ok || !cards.ok) return

    const players = new Map(roster.data.map((player) => [player.id, player]))
    const missing = missingPlayers(players, appearances.data, goals.data.data, cards.data)
    const extra = await Promise.all(
      missing.map((playerId) => asResult(api.GET('/players/{playerId}', { params: { path: { playerId } }, signal }))),
    )
    // Uno que ya no se encuentra no impide ver el acta: sale con una raya.
    for (const answer of extra) if (answer.ok) players.set(answer.data.id, answer.data)

    state.value = {
      kind: 'ready',
      match,
      season,
      competition,
      team: team.data,
      roster: roster.data,
      appearances: appearances.data,
      goals: goals.data.data,
      cards: cards.data,
      players,
      // Si fallan, el acta se ve igual, sin el navegador.
      teamMatches: teamMatches.ok ? teamMatches.data : [],
      now: new Date(),
    }
  } catch (error) {
    if (signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], () => load(), { immediate: true })
</script>

<template>
  <p
    v-if="ready"
    class="back"
  >
    <RouterLink :to="resultsLink">
      ← Resultados de {{ teamTitle }}
    </RouterLink>
  </p>
  <h1>{{ ready ? competitionLabel(ready.competition) : 'Acta del partido' }}</h1>

  <!-- Se lee en voz alta sin mover el foco (LLD-B §10.3). -->
  <p
    v-if="state.kind === 'loading'"
    role="status"
  >
    Cargando acta…
  </p>
  <LoadError
    v-else-if="state.kind === 'error'"
    :message="state.error.message"
    :code="state.error.code"
    :retry="state.error.retry"
    @retry="load()"
  >
    <p v-if="state.notFound">
      <RouterLink to="/">
        Ir a la portada
      </RouterLink>
    </p>
  </LoadError>

  <template v-else>
    <p class="subtitle">
      Jornada {{ state.match.roundNumber }} · {{ state.season.label }} ·
      <RouterLink :to="roundLink">
        Ver la jornada y la clasificación
      </RouterLink>
    </p>

    <!-- Moverse entre los partidos del equipo en la competición (decisión 5g). -->
    <div
      v-if="options.length > 1"
      class="matches-nav"
    >
      <!-- En el móvil, solo la flecha (decisión 5h); el lector oye siempre «Anterior». -->
      <Button
        severity="secondary"
        aria-label="Anterior"
        :disabled="!around.previous"
        @click="goTo(around.previous)"
      >
        ‹<span class="long">&nbsp;Anterior</span>
      </Button>
      <label
        id="match-picker-label"
        for="match-picker"
        class="visually-hidden"
      >Partido</label>
      <!-- Con el gris secundario, como los botones de al lado, igual que el selector de jornada. -->
      <Select
        class="selector-secundario picker"
        label-id="match-picker"
        aria-labelledby="match-picker-label"
        :options="options"
        option-label="label"
        option-value="value"
        option-disabled="disabled"
        :model-value="state.match.id"
        @update:model-value="goTo"
      />
      <!-- En el móvil, solo la flecha (decisión 5h); el lector oye siempre «Siguiente». -->
      <Button
        severity="secondary"
        aria-label="Siguiente"
        :disabled="!around.next"
        @click="goTo(around.next)"
      >
        <span class="long">Siguiente&nbsp;</span>›
      </Button>
    </div>

    <!-- El partido es de la Federación: no se toca (LLD-B §6). -->
    <section
      class="scoreboard"
      aria-label="Marcador"
    >
      <div class="teams">
        <span :class="['team', 'home', { own: state.match.home.isOwn }]">{{ state.match.home.nameWithLetter }}</span>
        <span :class="['score', { pending: !scoreboard?.score }]">{{ scoreboard?.score ?? scoreboard?.status }}</span>
        <span :class="['team', 'away', { own: state.match.away.isOwn }]">{{ state.match.away.nameWithLetter }}</span>
      </div>
      <p
        v-if="scoreboard?.score"
        class="status"
      >
        {{ scoreboard.status }}
      </p>
      <p class="when">
        {{ whenAndWhere(state.match) }}
      </p>
    </section>

    <NoticeBox
      v-if="notice"
      kind="info"
      :mark="notice.mark"
      class="situation"
      data-testid="situacion"
    >
      <p
        v-for="line in notice.lines"
        :key="line"
      >
        {{ line }}
      </p>
    </NoticeBox>

    <section aria-labelledby="lineup-title">
      <h2 id="lineup-title">
        Convocatoria
      </h2>
      <ScrollBox
        v-if="lineup.length > 0"
        label="Convocatoria"
      >
        <table class="report-table">
          <caption class="visually-hidden">
            Convocatoria del {{ teamTitle }}
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                class="number"
              >
                Dorsal
              </th>
              <th scope="col">
                Jugador
              </th>
              <th scope="col">
                Estado
              </th>
              <th
                scope="col"
                class="number"
              >
                Minutos
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in lineup"
              :key="row.playerId"
              :class="{ absent: row.status === 'No convocado' }"
            >
              <td class="number">
                {{ row.shirtNumber }}
              </td>
              <td>
                {{ row.name }}
                <span
                  v-if="row.reinforcement"
                  class="tag"
                >De otro equipo</span>
              </td>
              <td>{{ row.status }}</td>
              <td class="number">
                {{ row.minutes ?? '' }}
              </td>
            </tr>
          </tbody>
        </table>
      </ScrollBox>
      <p
        v-else
        class="empty"
      >
        El {{ teamTitle }} no tiene jugadores en la plantilla de esta temporada.
      </p>
    </section>

    <template v-if="started">
      <section aria-labelledby="goals-title">
        <h2 id="goals-title">
          Goles
        </h2>
        <ScrollBox
          v-if="goals.length > 0"
          label="Goles"
        >
          <table class="report-table">
            <caption class="visually-hidden">
              Goles
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  class="number"
                >
                  Minuto
                </th>
                <th scope="col">
                  Equipo
                </th>
                <th scope="col">
                  Goleador
                </th>
                <th scope="col">
                  Tipo
                </th>
                <th scope="col">
                  Comentarios
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in goals"
                :key="row.id"
              >
                <td class="number">
                  {{ row.minute }}
                </td>
                <td>{{ row.team }}</td>
                <td>{{ row.scorer }}</td>
                <td>{{ row.playType }}</td>
                <td
                  class="comment"
                  :title="row.comment"
                >
                  {{ row.comment ?? '' }}
                </td>
              </tr>
            </tbody>
          </table>
        </ScrollBox>
        <p
          v-else
          class="empty"
        >
          No hay goles apuntados.
        </p>
      </section>

      <section aria-labelledby="cards-title">
        <h2 id="cards-title">
          Tarjetas
        </h2>
        <ScrollBox
          v-if="cards.length > 0"
          label="Tarjetas"
        >
          <table class="report-table">
            <caption class="visually-hidden">
              Tarjetas
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  class="number"
                >
                  Minuto
                </th>
                <th scope="col">
                  Jugador
                </th>
                <th scope="col">
                  Tarjeta
                </th>
                <th scope="col">
                  Comentarios
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in cards"
                :key="row.id"
              >
                <td class="number">
                  {{ row.minute }}
                </td>
                <td>{{ row.player }}</td>
                <td>{{ row.card }}</td>
                <td
                  class="comment"
                  :title="row.comment"
                >
                  {{ row.comment ?? '' }}
                </td>
              </tr>
            </tbody>
          </table>
        </ScrollBox>
        <p
          v-else
          class="empty"
        >
          No hay tarjetas apuntadas.
        </p>
      </section>
    </template>
  </template>
</template>

<style scoped>
.back {
  margin: 0 0 0.5rem;
}
h1 {
  margin-bottom: 0;
}
.subtitle {
  margin-top: 0.25rem;
  color: var(--p-text-muted-color);
}
h2 {
  margin: 1.5rem 0 0.5rem;
  font-size: 1.125rem;
}
.matches-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}
/* En el móvil, el navegador en un renglón: las flechas solas y el selector en medio (decisión 5h). */
@media (max-width: 40rem) {
  .matches-nav {
    flex-wrap: nowrap;
  }
  .long {
    display: none;
  }
  .picker {
    flex: 1;
  }
}
/* El selector, lo que quepa: en el móvil la etiqueta entera no cabe y se corta. */
.picker {
  min-width: 0;
  max-width: 100%;
}
.scoreboard {
  margin: 1rem 0;
  padding: 1rem;
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  text-align: center;
}
/* Los dos equipos a los lados del marcador; en el móvil, si no caben, cada nombre parte en dos líneas. */
.teams {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 1rem;
  align-items: center;
}
.team.home {
  text-align: right;
}
.team.away {
  text-align: left;
}
.own {
  font-weight: 700;
}
.score {
  font-size: 1.75rem;
  font-weight: 800;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* Sin resultado, el estado en su sitio, más pequeño: «Por jugar» no es un número. */
.score.pending {
  font-size: 1.125rem;
  font-weight: 700;
}
.status,
.when {
  margin: 0.375rem 0 0;
  color: var(--p-text-muted-color);
}
.situation {
  margin: 1rem 0;
}
.report-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--p-content-background);
  font-size: 0.9375rem;
}
th,
td {
  padding: 0.375rem 0.5rem;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--p-content-border-color);
}
thead th {
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
  white-space: nowrap;
}
.number {
  width: 1px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* Los no convocados, apagados: la lista es la plantilla entera (decisión 5a). */
.absent td {
  color: var(--p-text-muted-color);
}
.tag {
  margin-left: 0.375rem;
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
}
/* El comentario, cortado en la tabla; entero al pasar el ratón (decisión 5d). */
.comment {
  max-width: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empty {
  color: var(--p-text-muted-color);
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
