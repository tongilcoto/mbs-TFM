<!-- El acta de un partido (plan R7, §3 y decisiones 4, 5, 8 y 11): `/temporadas/:temporada/partidos/:id`. Arriba, el
     enlace de vuelta a Resultados del equipo, la competición y el enlace a su jornada; el marcador, que es de la
     Federación y no se toca; el aviso de en qué situación está el acta; y la convocatoria, los goles y las tarjetas,
     que apunta el club. Antes de la hora de comienzo, solo la convocatoria. La convocatoria se apunta aquí (R7.16); los
     goles y las tarjetas, de momento, de solo lectura (llegan con R7.17 y R7.18).
     Si la temporada del camino no es la del partido, si es entre dos rivales o es la jornada de descanso, «No se ha
     encontrado el partido». -->
<script setup lang="ts">
import Button from 'primevue/button'
import Select from 'primevue/select'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api/client'
import ArchiveStamp from '../../components/ArchiveStamp.vue'
import { useArchiveTone } from '../../theme/archive'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import NoticeBox from '../../components/NoticeBox.vue'
import { competitionLabel, teamName, teamNames } from '../../theme/names'
import { type Season, toAddress } from '../home/seasons'
import { isTeamCode } from '../sync-team/link'
import { competitionPath, matchPath, tabPath } from '../team/header'
import { fetchAllMatches } from '../team/matches'
import {
  hasReport,
  clockNotice,
  hasStarted,
  isOpen,
  matchOptions,
  missingPlayers,
  neighbours,
  ownSide,
  scoreboardOf,
  minutesNotice,
  situationNotice,
  situationOf,
  whenAndWhere,
} from './report'
import CardsSection from './CardsSection.vue'
import SanctionNotices from '../player/SanctionNotices.vue'
import GoalsSection from './GoalsSection.vue'
import LineupSection from './LineupSection.vue'
import { lineupRows } from './lineup'
import { shownName } from '../../components/playerName'
import { type Absence, matchNotices } from '../player/absences'
import { liveIsOpen, livePath } from '../live/live'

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
      // Los equipos del club en la temporada: el nombre del equipo de cada refuerzo, y el buscador de refuerzos.
      clubTeams: Team[]
      // Las ausencias de la plantilla, para el aviso de la convocatoria (plan R8, DW-29); si fallan, ninguna.
      absences: Absence[]
      now: Date
    }

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

const ready = computed(() => (state.value.kind === 'ready' ? state.value : undefined))
// Una temporada archivada, en tono de archivo y con su sello junto al título (DW-26).
const archivedLabel = computed(() => {
  const shown = ready.value?.season
  return shown?.archivedAt ? shown.label : undefined
})
useArchiveTone(() => archivedLabel.value !== undefined)
const teamTitle = computed(() => (ready.value ? teamName(ready.value.team.category, ready.value.team.letter) : ''))
// Si ha empezado de verdad: solo el rótulo «Convocado» o «Convocado sin minutos» (D-134).
const started = computed(() => (ready.value ? hasStarted(ready.value.match, ready.value.now) : false))
// Si ya se puede apuntar: desde lo que dice el servidor, dos horas antes (D-164). Abre «Jugado», los goles y las
// tarjetas (AD.7).
const open = computed(() => (ready.value ? isOpen(ready.value.match, ready.value.now) : false))
const notice = computed(() => {
  const shown = ready.value
  return shown && situationNotice(situationOf(shown.match, shown.season, shown.now), shown.match)
})
const minutes = computed(() => {
  const shown = ready.value
  return shown && minutesNotice(situationOf(shown.match, shown.season, shown.now), shown.match.minutesFromReport)
})
const clock = computed(() => ready.value && clockNotice(ready.value.match.clock))
// «▶ Directo» (DW-54): desde que se abre el acta hasta que se carga la de la Federación, y no en una archivada.
const liveLink = computed(() => {
  const shown = ready.value
  return shown && liveIsOpen(shown.match, shown.season, shown.now) ? livePath(shown.season.label, shown.match.id) : undefined
})
// DW-50: sin el oficial, el de los goles apuntados, «sin confirmar».
const scoreboard = computed(() => ready.value && scoreboardOf(ready.value.match, { goals: ready.value.goals, clock: ready.value.match.clock }))
const lineup = computed(() => {
  const shown = ready.value
  return shown
    ? lineupRows({
        roster: shown.roster,
        appearances: shown.appearances,
        removedFromReport: shown.match.removedFromReport,
        teamId: shown.team.id,
        players: shown.players,
        teamNames: teamNames(shown.clubTeams),
        started: started.value,
      })
    : []
})
// Quién tiene una ausencia que cubre el día del partido (DW-29).
// Los avisos de sanción: el nombre del jugador y su equipo (el calendario de la sanción); si no está en la
// plantilla, el del acta. Se vuelven a pedir cuando cambia alguna tarjeta.
function noticePlayer(playerId: string): { name?: string; teamId: string } {
  const player = ready.value?.players.get(playerId)
  return { name: player ? shownName(player.fullName) : 'Jugador', teamId: player?.teamId ?? ready.value?.team.id ?? '' }
}
const cardsVersion = computed(() => (ready.value ? ready.value.cards.map((card) => `${card.id}:${card.updatedAt}`).join() : ''))
const absenceNotices = computed(() => (ready.value ? matchNotices(ready.value.absences, ready.value.match.matchDate) : new Map()))
// En una temporada archivada, nada se cambia (5f). La pasada sí: el club la puede completar (decisión 8).
const editable = computed(() => ready.value !== undefined && ready.value.season.archivedAt == null)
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

// El partido y las temporadas a la vez; con ellos, la competición (que dice si la temporada es la suya), el equipo,
// su plantilla y lo apuntado en el acta; y al final, los jugadores que el acta nombra y no están en la plantilla.
// `quiet`, tras guardar: lo que se ve se queda mientras llega lo nuevo, y si falla, se deja como estaba.
async function load(quiet = false) {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  const signal = leaving.signal
  if (!quiet) state.value = { kind: 'loading' }
  const failed = (error: ShownError, notFound = false) => {
    if (!quiet) state.value = { kind: 'error', error, notFound }
  }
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

    const [competitions, team, roster, appearances, goals, cards, teamMatches, clubTeams, absences] = await Promise.all([
      asResult(api.GET('/competitions', { params: { query: { seasonId: season.id } }, signal })),
      asResult(api.GET('/teams/{teamId}', { params: { path: { teamId: own.teamId } }, signal })),
      asResult(api.GET('/players', { params: { query: { teamId: own.teamId, seasonId: season.id } }, signal })),
      asResult(api.GET('/appearances', { params: { query: { matchId: id, teamId: own.teamId } }, signal })),
      asResult(api.GET('/goals', { params: { query: { matchId: id, perPage: 100 } }, signal })),
      asResult(api.GET('/cards', { params: { query: { matchId: id } }, signal })),
      fetchAllMatches({ teamId: own.teamId, seasonId: season.id }, signal),
      // Los equipos inscritos esa temporada, los mismos que la portada (`GET /teams` aún no lo sirve el servidor).
      asResult(api.GET('/seasons/{seasonId}/registrations', { params: { path: { seasonId: season.id } }, signal })),
      // Una petición más: las ausencias de la plantilla (DW-29).
      asResult(api.GET('/absences', { params: { query: { teamId: own.teamId, seasonId: season.id } }, signal })),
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
      // Si fallan, los refuerzos salen como «Otro equipo» y el buscador no tiene en qué buscar.
      clubTeams: clubTeams.ok ? clubTeams.data.map((registration) => registration.team) : [],
      // Si fallan, el acta se ve sin avisos.
      absences: absences.ok ? absences.data : [],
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
  <div class="title-line">
    <h1>{{ ready ? competitionLabel(ready.competition) : 'Acta del partido' }}</h1>
    <ArchiveStamp
      v-if="archivedLabel"
      :season-label="archivedLabel"
    />
  </div>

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
        :class="['status', { provisional: scoreboard.provisional }]"
        data-testid="estado-marcador"
      >
        {{ scoreboard.status }}
      </p>
      <p class="when">
        {{ whenAndWhere(state.match) }}
      </p>
    </section>

    <RouterLink
      v-if="liveLink"
      :to="liveLink"
      class="live-link"
    >
      ▶ Directo
    </RouterLink>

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

    <NoticeBox
      v-if="minutes"
      kind="info"
      :mark="minutes.mark"
      class="situation"
      data-testid="minutos"
    >
      <p
        v-for="line in minutes.lines"
        :key="line"
      >
        {{ line }}
      </p>
    </NoticeBox>

    <NoticeBox
      v-if="clock"
      kind="info"
      :mark="clock.mark"
      class="situation"
      data-testid="reloj"
    >
      <p
        v-for="line in clock.lines"
        :key="line"
      >
        {{ line }}
      </p>
    </NoticeBox>

    <LineupSection
      :rows="lineup"
      :match-id="state.match.id"
      :team-id="state.team.id"
      :team-title="teamTitle"
      :season-id="state.season.id"
      :teams="state.clubTeams"
      :started="open"
      :report-loaded="state.match.reportLoadedAt != null"
      :editable="editable"
      :absence-notices="absenceNotices"
      @changed="load(true)"
    />

    <template v-if="open">
      <GoalsSection
        :goals="state.goals"
        :match="state.match"
        :team-id="state.team.id"
        :lineup="lineup"
        :players="state.players"
        :report-loaded="state.match.reportLoadedAt != null"
        :editable="editable"
        @changed="load(true)"
      />

      <CardsSection
        :cards="state.cards"
        :match-id="state.match.id"
        :team-id="state.team.id"
        :lineup="lineup"
        :players="state.players"
        :report-loaded="state.match.reportLoadedAt != null"
        :editable="editable"
        @changed="load(true)"
      />
      <!-- Los avisos de sanción del partido, junto a las tarjetas (plan R10, DW-44): se vuelven a pedir al cambiar
           una tarjeta; al apuntar una sanción, el acta vuelve a pedir las ausencias. -->
      <SanctionNotices
        :key="cardsVersion"
        :scope="{ matchId: state.match.id }"
        :season="state.season"
        :editable="editable"
        :player-of="noticePlayer"
        @saved="load(true)"
      />
    </template>
  </template>
</template>

<style scoped>
/* El título y, en una temporada archivada, su sello al lado (DW-26). */
.title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
}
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
/* El provisional (DW-50), en ámbar y con su palabra: no es el resultado oficial. */
.status.provisional {
  color: var(--p-estado-aviso);
  font-weight: 700;
}
.situation {
  margin: 1rem 0;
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
/* «▶ Directo» (DW-54): un botón grande, para tocarlo en el móvil. */
.live-link {
  display: inline-block;
  margin: 0.5rem 0;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  font-size: 1.1rem;
  font-weight: 800;
  text-decoration: none;
}
</style>
