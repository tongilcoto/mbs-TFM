// Los datos de los escenarios del acta (plan R7): qué partido es cada uno, lo apuntado por la API, el acta que
// publica la Federación falsa y la pasada de la ingesta que la carga. Todo por los caminos de la aplicación (la skill
// de escenarios, principio 9): la convocatoria, los goles y las tarjetas de antes, por la API (`createAppearance`,
// `createGoal`, `createCard`); el acta cargada, por la ingesta de verdad.
import { callApi, expectApi } from './club-api.ts'
import type { ScenarioClub } from './clubs.ts'
import { seasonIdOf } from './club-data.ts'
import { currentRound, playedRounds, rounds } from './expected.ts'
import { fakeFederation } from './fake-federation.ts'
import {
  currentSeason,
  federationPlayerCode,
  published,
  reportCode,
  type Competition,
  type FederationPlayer,
  type Fixture,
  type InventedPerson,
  type MatchReport,
  type ReportPlayer,
  type Round,
} from './invented.ts'
import { addPlayer, newPerson, type ScenarioPlayer } from './players.ts'
import type { ScenarioWorld } from './world.ts'

// ── Los partidos ─────────────────────────────────────────────────────────────────────────────────────────────

/** Un partido del equipo del escenario: su jornada, su emparejamiento, su código de acta y su `id` en el servidor. */
export interface ActaMatch {
  round: Round
  fixture: Fixture
  /** Su lugar en la jornada: con él sale el código del acta. */
  index: number
  code: string
  id: string
  /** El lado del equipo del club. */
  side: 'home' | 'away'
}

/** Lo que el escenario prepara o lee, para comparar después. */
export interface ActaNotes {
  /** Los jugadores de la plantilla con su nombre en la Federación. */
  lineup?: ActaPlayer[]
  /** El acta que publica la Federación del partido. */
  report?: MatchReport
  /** Lo apuntado, los goles y las tarjetas antes de lo que hace el escenario (por la API). */
  appearancesBefore?: Appearance[]
  goalsBefore?: Goal[]
  cardsBefore?: Card[]
  /** El jugador del que habla el escenario, y el otro, si hay dos. */
  player?: ScenarioPlayer
  players?: ScenarioPlayer[]
  /** Un refuerzo: un jugador de otro equipo del club. */
  reinforcement?: ScenarioPlayer
  /** Un número que el escenario escribe o espera (minutos, minuto…). */
  number?: number
  /** Cuándo empezó la acción, para «con la fecha de ahora». */
  startedAt?: Date
  /** Un gol o una tarjeta concretos. */
  goalId?: string
  cardId?: string
  /** Lo que el escenario rellenó en un formulario. */
  filled?: Record<string, unknown>
  /** El marcador del acta, cuando el calendario aún no lo trae (D-143): el de sus goles, el local primero. */
  actaScore?: { home: number; away: number }
  /** El directo (directo.feature): los convocados del partido de hoy y la hora de su «Comienzo 1ª parte». */
  live?: LiveSquad
}

/** Los convocados del directo: los del campo (el portero, el primero) y los dos del banquillo. */
export interface LiveSquad {
  field: ScenarioPlayer[]
  bench: ScenarioPlayer[]
  goalkeeper: ScenarioPlayer
  /** La hora del «Comienzo 1ª parte», si el reloj está en marcha. */
  start?: Date
}

/** Un jugador de la plantilla y cómo lo publica la Federación. */
export interface ActaPlayer {
  player: ScenarioPlayer
  federation: FederationPlayer
  person: InventedPerson
}

export interface Appearance {
  id: string
  playerId: string
  teamId: string
  status: 'convocado_sin_minutos' | 'jugado' | 'baja_medica' | 'sancionado'
  shirtNumber: number | null
  minutes?: number | null
  /** Titular (D-170): el que empieza en el campo; y si lo trajo el acta de la Federación. */
  starter?: boolean
  reportStarter?: boolean
  changedFromReport: boolean
  reportStatus?: string | null
}

export interface Goal {
  id: string
  scoringTeamId: string
  concedingTeamId: string
  scorerPlayerId?: string | null
  assistPlayerId?: string | null
  assisted: boolean
  minute?: number | null
  zone?: string | null
  attackSide?: string | null
  shotSide?: string | null
  bodyPart?: string | null
  playType?: string | null
  ownGoal: boolean
  goalkeeperPlayerId?: string | null
  comment?: string | null
  fromReport: boolean
}

export interface Card {
  id: string
  playerId: string
  teamId: string
  type: 'amarilla' | 'roja'
  isSecondYellow: boolean
  minute?: number | null
  comment?: string | null
  fromReport: boolean
}

export interface ServerMatch {
  id: string
  roundNumber: number
  matchDate: string
  kickoffTime?: string | null
  venue?: string | null
  reportLoadedAt?: string | null
  competitionId: string
  home: { teamId: string; isOwn: boolean; score?: number | null; nameWithLetter: string }
  away: { teamId: string; isOwn: boolean; score?: number | null; nameWithLetter: string }
  removedFromReport?: { playerId: string; teamId: string; status: string }[]
}

/** El código del equipo del club en la competición: el primero de sus equipos. */
export const ownCode = (plays: Competition) => plays.teams[0]!.code

/** Los partidos de una jornada en los que juega el equipo del club, sin el de descanso. */
export function ownMatchIn(plays: Competition, round: Round): { fixture: Fixture; index: number } | undefined {
  const index = round.matches.findIndex((f) => !f.rest && (f.home.code === ownCode(plays) || f.away.code === ownCode(plays)))
  return index < 0 ? undefined : { fixture: round.matches[index]!, index }
}

/** Los partidos del equipo, por jornada, como los da el servidor. */
export async function serverMatches(club: ScenarioClub, plays: Competition): Promise<ServerMatch[]> {
  const page = await expectApi<{ data: ServerMatch[] }>(club, 'GET', `/matches?competitionId=${plays.id}&perPage=100&page=1`, undefined, 200)
  return page.data
}

/** El partido del equipo en esa jornada, con su `id`. */
export async function actaMatch(club: ScenarioClub, plays: Competition, round: Round): Promise<ActaMatch> {
  const own = ownMatchIn(plays, round)
  if (!own) throw new Error(`El equipo no juega en la jornada ${round.number}`)
  const found = (await serverMatches(club, plays)).find(
    (m) => m.roundNumber === round.number && (m.home.isOwn || m.away.isOwn) && !m.home.nameWithLetter.includes('No asignado') && !m.away.nameWithLetter.includes('No asignado'),
  )
  if (!found) throw new Error(`El servidor no tiene el partido del equipo de la jornada ${round.number}`)
  return {
    round,
    fixture: own.fixture,
    index: own.index,
    code: reportCode(plays, round.number, own.index),
    id: found.id,
    side: own.fixture.home.code === ownCode(plays) ? 'home' : 'away',
  }
}

/** Las jornadas jugadas en las que juega el equipo (no descansa). */
export const playedOwnRounds = (plays: Competition) => playedRounds(plays).filter((round) => ownMatchIn(plays, round))

/** El partido por jugar: el de la jornada en curso, con hora y sin jugar. */
export async function matchToPlay(club: ScenarioClub, plays: Competition): Promise<ActaMatch> {
  return actaMatch(club, plays, currentRound(plays))
}

/** Un partido jugado, al azar entre los del equipo. */
export async function playedMatch(world: ScenarioWorld, plays: Competition): Promise<ActaMatch> {
  return actaMatch(world.club, plays, world.random.pick(playedOwnRounds(plays)))
}

/** Los partidos del equipo, en orden de jornada, sin las de descanso. */
export const ownRounds = (plays: Competition) => rounds(plays).filter((round) => ownMatchIn(plays, round))

// ── Lo que se lee por la API ─────────────────────────────────────────────────────────────────────────────────

export const appearancesOf = (club: ScenarioClub, matchId: string) =>
  expectApi<Appearance[]>(club, 'GET', `/appearances?matchId=${matchId}`, undefined, 200)

export const goalsOf = async (club: ScenarioClub, matchId: string) =>
  (await expectApi<{ data: Goal[] }>(club, 'GET', `/goals?matchId=${matchId}&perPage=100`, undefined, 200)).data

export const cardsOf = (club: ScenarioClub, matchId: string) => expectApi<Card[]>(club, 'GET', `/cards?matchId=${matchId}`, undefined, 200)

export const matchOf = (club: ScenarioClub, matchId: string) => expectApi<ServerMatch>(club, 'GET', `/matches/${matchId}`, undefined, 200)

// ── Lo que se apunta por la API ──────────────────────────────────────────────────────────────────────────────

export type StoredStatus = Appearance['status']

/** Apunta a un jugador en la convocatoria del partido, con el equipo de la página. Con minutos, si es «Jugado». */
export async function convoke(
  club: ScenarioClub,
  match: ActaMatch,
  teamId: string,
  player: Pick<ScenarioPlayer, 'id'>,
  status: StoredStatus,
  minutes?: number,
): Promise<Appearance> {
  const body = { playerId: player.id, matchId: match.id, teamId, status, ...(minutes === undefined ? {} : { minutes }) }
  return expectApi<Appearance>(club, 'POST', '/appearances', body, 201)
}

export const addGoal = (club: ScenarioClub, body: Record<string, unknown>) => expectApi<Goal>(club, 'POST', '/goals', body, 201)
export const addCard = (club: ScenarioClub, body: Record<string, unknown>) => expectApi<Card>(club, 'POST', '/cards', body, 201)

// ── La plantilla con su nombre en la Federación ──────────────────────────────────────────────────────────────

/**
 * Da de alta `count` jugadores en la plantilla del equipo, cada uno con dorsal, y cómo los publica la Federación: el
 * mismo nombre y un código. El club no tiene el código: casan por el nombre (D-126) y la carga se lo guarda.
 */
export async function addLineup(world: ScenarioWorld, count: number): Promise<ActaPlayer[]> {
  const team = world.data.team!
  const lineup: ActaPlayer[] = []
  for (let i = 0; i < count; i++) {
    const person = newPerson(world.random, world.data.players)
    const player = await addPlayer(world.club, world.random, team, currentSeason(), world.data.players, {
      person,
      shirtNumber: freeShirt(world, world.data.players),
    })
    world.data.players.push(player)
    const federation = { code: federationPlayerCode(world.random, lineup.map((p) => p.federation)), published: published(person) }
    lineup.push({ player, federation, person })
  }
  world.data.acta.lineup = [...(world.data.acta.lineup ?? []), ...lineup]
  return lineup
}

/** Un dorsal de 1 a 30 que no lleva nadie en la plantilla. */
function freeShirt(world: ScenarioWorld, taken: ScenarioPlayer[]): number {
  for (;;) {
    const number = world.random.int(1, 30)
    if (!taken.some((p) => p.shirtNumber === number)) return number
  }
}

/** Un dorsal del acta distinto del de la plantilla y de los demás del acta. */
export function reportShirt(world: ScenarioWorld, of: ScenarioPlayer, used: number[]): number {
  for (;;) {
    const number = world.random.int(31, 99)
    if (number !== of.shirtNumber && !used.includes(number)) return number
  }
}

/** Una línea del acta para un jugador del club: titular, suplente que entra, o suplente sin cambio. */
export function reportLine(side: 'home' | 'away', who: ActaPlayer, shirt: number, how: 'titular' | 'entra' | 'sin cambio'): ReportPlayer {
  return { side, player: who.federation, shirt, starter: how === 'titular', ...(how === 'entra' ? { cameOn: true } : {}) }
}

/** Un jugador del rival, inventado, con su línea del acta. */
export function rivalPlayer(world: ScenarioWorld): FederationPlayer {
  const person = newPerson(world.random, world.data.players)
  return { code: federationPlayerCode(world.random), published: published(person) }
}

/**
 * El acta estándar del partido para la plantilla: la mitad titulares (y uno que entra) y el resto suplentes sin
 * cambio, cada uno con un dorsal distinto del de la plantilla; y un titular del rival. Sin goles ni tarjetas.
 */
export function standardReport(world: ScenarioWorld, match: ActaMatch, lineup: ActaPlayer[]): MatchReport {
  const used: number[] = []
  const rival = match.side === 'home' ? 'away' : 'home'
  const players = lineup.map((who, i) => {
    const shirt = reportShirt(world, who.player, used)
    used.push(shirt)
    const how = i < Math.ceil(lineup.length / 2) ? 'titular' : i === Math.ceil(lineup.length / 2) ? 'entra' : 'sin cambio'
    return reportLine(match.side, who, shirt, how)
  })
  players.push({ side: rival, player: rivalPlayer(world), shirt: 1, starter: true })
  return { closed: true, players, goals: [], cards: [] }
}

/** El estado que el acta le da a una línea del club: titular o suplente que entra, jugado; si no, sin minutos. */
export const statusFromReport = (line: ReportPlayer): StoredStatus => (line.starter || line.cameOn ? 'jugado' : 'convocado_sin_minutos')

// ── La ingesta ───────────────────────────────────────────────────────────────────────────────────────────────

interface Run {
  id: string
  kind: string
  outcome: string
  startedAt: string
}

// Paginadas desde la R14 (D-174): las 100 más recientes bastan.
const runsOf = async (club: ScenarioClub, competitionId: string) =>
  (await expectApi<{ data: Run[] }>(club, 'GET', `/ingestion-runs?competitionId=${competitionId}&perPage=100`, undefined, 200))
    .data

/**
 * Una pasada de la ingesta de la competición, como ↻: la lanza y espera a que acabe la de las actas, que es la
 * última, o a que falle. Con `wait = false` no espera (para una acta retenida).
 */
export async function passIngestion(world: ScenarioWorld, plays: Competition, wait = true): Promise<void> {
  const known = new Set((await runsOf(world.club, plays.id!)).map((r) => r.id))
  const started = callApi(world.club, 'POST', '/ingestion-runs', { competitionIds: [plays.id] })
  if (!wait) {
    // La pasada puede contestar al acabar, y el acta está retenida: no se espera la respuesta.
    world.data.ingesting.push(plays.id!)
    started.catch(() => undefined)
    return
  }
  const answer = await started
  // 202 si la deja en marcha; 200 si ya ha hecho el calendario (las actas siguen después).
  if (answer.status !== 202 && answer.status !== 200) throw new Error(`La ingesta no arrancó: ${answer.status} ${JSON.stringify(answer.body)}`)
  const until = Date.now() + 15_000
  for (;;) {
    const fresh = (await runsOf(world.club, plays.id!)).filter((r) => !known.has(r.id))
    if (fresh.some((r) => r.outcome !== 'accepted' && (r.kind === 'match_reports' || r.outcome === 'failed'))) return
    if (Date.now() > until) throw new Error('La pasada de la ingesta no acabó en 15 s')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/** Publica el acta del partido en la Federación falsa. */
export function publish(world: ScenarioWorld, match: ActaMatch, report: MatchReport): void {
  world.data.acta.report = report
  fakeFederation().publishReport(match.code, report)
}

/** El `id` de la temporada en curso del club. */
export const currentSeasonId = (club: ScenarioClub) => seasonIdOf(club, currentSeason())
