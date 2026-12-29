// Las pasadas de la ingesta que hace cada escenario de Ingesta (plan R14): las lanza una detrás de otra contra la
// federación falsa, y apunta cómo tiene que haber acabado cada una según lo que le ha pedido a la federación. Así sabe
// qué tiene que enseñar la pantalla sin preguntárselo a la operación que la pantalla usa: el registro se lee de la base,
// y nunca se escribe en ella.
import { callApi, expectApi } from './club-api.ts'
import { addPlayingTeam, linkTeam, seasonIdOf, sql, type PlayingTeam } from './club-data.ts'
import { ownMatchIn, playedOwnRounds } from './acta.ts'
import { config } from './config.ts'
import { rounds } from './expected.ts'
import { fakeFederation } from './fake-federation.ts'
import { currentSeason, reportCode, type Competition, type Season, type Team } from './invented.ts'
import { withDatabase } from './test-database.ts'
import type { ScenarioWorld } from './world.ts'

export type RunKind = 'calendar' | 'standings' | 'scorers' | 'match_reports'
/** Cómo acabó, con las palabras de los escenarios. */
export type RunClass = 'fallida' | 'con avisos' | 'terminada bien' | 'que solo dejó partidos sin fecha' | 'pendiente'

export interface TrackedRun {
  id: string
  kind: RunKind
  outcome: string
  class: RunClass
  /** Las claves de sus frases en la tabla de mensajes: la del error, o la del aviso. */
  messageKey?: string
  startedAt: Date
  finishedAt: Date | null
  error: string | null
  playing: PlayingTeam
}

export interface IngestaNotes {
  /** Todas las del escenario, en el orden en que se hicieron: la primera, la más antigua. */
  runs: TrackedRun[]
  /** Los equipos con su competición; uno puede salir dos veces, con dos competiciones. */
  playing: PlayingTeam[]
  /** «La pasada» de la que habla el escenario. */
  run?: TrackedRun
  /** Los códigos de las actas que la federación no deja leer. */
  unreadable: string[]
  /** Cuántos partidos ha dejado la federación sin fecha. */
  undated: number
  /** La competición elegida en el filtro. */
  chosen?: Competition
}

export function ingesta(world: ScenarioWorld): IngestaNotes {
  world.data.ingesta ??= { runs: [], playing: [], unreadable: [], undated: 0 }
  return world.data.ingesta
}

export function theRun(world: ScenarioWorld): TrackedRun {
  const run = ingesta(world).run
  if (!run) throw new Error('El escenario no ha dicho de qué pasada habla')
  return run
}

export const runsThatAre = (world: ScenarioWorld, ...classes: RunClass[]) =>
  ingesta(world).runs.filter((run) => classes.includes(run.class))

// ── El registro ──────────────────────────────────────────────────────────────────────────────────────────────

interface StoredRun {
  id: string
  kind: RunKind
  outcome: string
  startedAt: Date
  finishedAt: Date | null
  error: string | null
}

/** Las pasadas de una competición, por orden de cuándo empezaron: dentro de una vuelta, van una detrás de otra. */
function storedRuns(world: ScenarioWorld, plays: Competition): Promise<StoredRun[]> {
  return sql(world.club, async (query) => {
    const rows = await query(
      `SELECT id, kind, outcome, error, started_at AS "startedAt", finished_at AS "finishedAt"
       FROM $schema.ingestion_runs WHERE competition_id = $1 ORDER BY started_at, id`,
      [plays.id],
    )
    return rows as unknown as StoredRun[]
  })
}

/** Espera a que la vuelta deje la pasada que la acaba, y devuelve las nuevas. */
async function newRuns(world: ScenarioWorld, plays: Competition, ended: (run: StoredRun) => boolean): Promise<StoredRun[]> {
  const known = new Set(ingesta(world).runs.map((run) => run.id))
  const until = Date.now() + 10_000
  for (;;) {
    const fresh = (await storedRuns(world, plays)).filter((run) => !known.has(run.id))
    if (fresh.some(ended)) return fresh
    if (Date.now() > until) throw new Error('La vuelta de la ingesta no acabó en 10 s')
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

const isLast = (run: StoredRun) => run.outcome === 'failed' || (run.kind === 'match_reports' && run.outcome !== 'accepted')

/** Apunta las pasadas nuevas; `mark` dice cómo tiene que haber acabado la suya. Las demás, bien. */
function track(world: ScenarioWorld, playing: PlayingTeam, fresh: StoredRun[], mark?: { kind: RunKind; class: RunClass; messageKey?: string }) {
  const tracked = fresh.map((run): TrackedRun => ({
    ...run,
    playing,
    ...(mark?.kind === run.kind ? { class: mark.class, messageKey: mark.messageKey } : { class: 'terminada bien' }),
  }))
  ingesta(world).runs.push(...tracked)
  const marked = tracked.find((run) => run.class === mark?.class)
  if (mark && !marked) throw new Error(`La vuelta no ha dejado ninguna pasada de ${mark.kind}`)
  return marked
}

// ── Las competiciones ────────────────────────────────────────────────────────────────────────────────────────

/** Un equipo nuevo con su competición, y las pasadas de su primera ingesta. Con `played`, con jornadas jugadas. */
export async function addIngested(
  world: ScenarioWorld,
  { season = currentSeason(), played = false, accept }: { season?: Season; played?: boolean; accept?: (t: Team) => boolean } = {},
): Promise<PlayingTeam> {
  const playing = await addPlayingTeam(world.club, world.random, season, world.data.teams, played, accept)
  world.data.teams.push(playing.team)
  world.data.team = playing.team
  world.data.competition = playing.competition
  world.note(`${playing.team.name} (${playing.team.gender}, ${playing.team.modality}) juega ${playing.competition.displayName} en ${season.label}`)
  await trackFirst(world, playing)
  return playing
}

/** Otra competición del mismo equipo. */
export async function addSecondCompetition(world: ScenarioWorld, of: PlayingTeam, plays: Competition): Promise<PlayingTeam> {
  await linkTeam(world.club, of.team, plays)
  const playing = { team: of.team, competition: plays }
  world.note(`${of.team.name} juega también ${plays.displayName}`)
  await trackFirst(world, playing)
  return playing
}

async function trackFirst(world: ScenarioWorld, playing: PlayingTeam) {
  ingesta(world).playing.push(playing)
  track(world, playing, await newRuns(world, playing.competition, isLast))
}

// ── Las vueltas ──────────────────────────────────────────────────────────────────────────────────────────────

async function pass(world: ScenarioWorld, playing: PlayingTeam): Promise<StoredRun[]> {
  // Contesta 502 si falla, que aquí es lo que se busca a veces: lo que vale es lo que queda en el registro.
  await callApi(world.club, 'POST', '/ingestion-runs', { competitionIds: [playing.competition.id] })
  return newRuns(world, playing.competition, isLast)
}

/** Una vuelta entera, sin nada raro. */
export async function goodPass(world: ScenarioWorld, playing: PlayingTeam) {
  track(world, playing, await pass(world, playing))
}

/**
 * Una vuelta que falla, y la federación vuelve a contestar bien. Falla el calendario (contesta con un error), y es la
 * única pasada de la vuelta; o los goleadores (no los encuentra), con las de antes terminadas bien.
 */
export async function failedPass(world: ScenarioWorld, playing: PlayingTeam, what: 'calendar' | 'scorers') {
  const federation = fakeFederation()
  const plays = playing.competition
  if (what === 'calendar') federation.failCalendar(plays)
  else federation.failScorers(plays)
  const fresh = await pass(world, playing)
  federation.answerCalendar(plays)
  federation.answerScorers(plays)
  const messageKey = what === 'calendar' ? 'FederationError\\.unexpectedStatus' : 'FederationError\\.coordinateNotFound'
  return track(world, playing, fresh, { kind: what, class: 'fallida', messageKey })!
}

/** Una vuelta en la que la federación no deja leer algunas actas. La competición tiene que tener jornadas jugadas. */
export async function warningPass(world: ScenarioWorld, playing: PlayingTeam, reports: number) {
  const plays = playing.competition
  const played = playedOwnRounds(plays)
  if (played.length < reports) throw new Error(`El equipo solo ha jugado ${played.length} partidos`)
  const codes = played.slice(0, reports).map((round) => reportCode(plays, round.number, ownMatchIn(plays, round)!.index))
  for (const code of codes) fakeFederation().failReport(code)
  const fresh = await pass(world, playing)
  for (const code of codes) fakeFederation().answerReport(code)
  ingesta(world).unreadable = codes
  world.note(`actas que no se pueden leer: ${codes.join(', ')}`)
  return track(world, playing, fresh, { kind: 'match_reports', class: 'con avisos', messageKey: 'unreadable_match_report' })!
}

/** Una vuelta en la que la federación publica algunos partidos, de los que faltan por jugar, sin fecha. */
export async function undatedPass(world: ScenarioWorld, playing: PlayingTeam, matches: number) {
  const last = rounds(playing.competition).at(-1)!
  const chosen = last.matches.slice(0, matches)
  for (const match of chosen) match.undated = true
  const fresh = await pass(world, playing)
  ingesta(world).undated = chosen.length
  world.note(`${chosen.length} partidos sin fecha en la jornada ${last.number}`)
  return track(world, playing, fresh, {
    kind: 'calendar', class: 'que solo dejó partidos sin fecha', messageKey: 'missing_match_date',
  })!
}

/**
 * Una vuelta pedida y sin acabar: la federación retiene su calendario hasta el final del escenario. Se pide por la
 * temporada, que contesta 202 y la apunta en el registro al aceptarla (D-96).
 */
export async function pendingPass(world: ScenarioWorld, playing: PlayingTeam) {
  const plays = playing.competition
  fakeFederation().hold(plays)
  world.data.ingesting.push(plays.id!)
  await expectApi(world.club, 'POST', '/ingestion-runs', { seasonId: await seasonIdOf(world.club, plays.season) }, 202)
  await fakeFederation().heldArrived(plays)
  const fresh = await newRuns(world, plays, (run) => run.outcome === 'accepted')
  return track(world, playing, fresh, { kind: 'calendar', class: 'pendiente' })!
}

// ── La tabla de mensajes ─────────────────────────────────────────────────────────────────────────────────────

/** La frase y el qué hacer de esa pasada, leídos de la tabla de mensajes (D-175, D-176). */
export async function messageOf(run: TrackedRun): Promise<{ message: string; advice: string }> {
  const rows = await withDatabase(config.database.name, async (db) =>
    (await db.query('SELECT message, advice FROM public.ingestion_messages WHERE key = $1', [run.messageKey])).rows)
  if (rows.length !== 1) throw new Error(`La tabla de mensajes tiene ${rows.length} filas de ${run.messageKey}`)
  return rows[0]
}
