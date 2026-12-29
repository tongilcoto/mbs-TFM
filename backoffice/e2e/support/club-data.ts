// Los datos que necesita cada escenario, dados de alta en su club por los caminos de la aplicación (la skill de
// escenarios, principio 9), en este orden de preferencia:
//
//   1. Los endpoints de la API, como lo haría un usuario: la temporada (`POST /seasons`), el equipo
//      (`POST /teams`), el enganche (`POST /teams/{id}/federation-link`), la ingesta (`POST /ingestion-runs`) y
//      el nombre del club (`PATCH /club`). Nunca el que prueba el escenario.
//   2. Los comandos del servidor, donde la API todavía no llega. Desde la rebanada 2 (R2.15), ninguno: `seed-team`
//      y `seed-competition` los sustituyen `POST /teams` y `POST /seasons`.
//   3. La base de datos, solo para lo que ninguno de los dos produce. Cada caso dice por qué.
//
// Las competiciones las inventa el escenario (invented.ts) y las sirve la federación falsa, así que el servidor
// las da de alta y las sincroniza como haría con las de la RFFM.
import { expectApi } from './club-api.ts'
import type { ScenarioClub } from './clubs.ts'
import { config } from './config.ts'
import { fakeFederation } from './fake-federation.ts'
import { competition, playedCompetition, team, type Competition, type PlayedOptions, type Season, type Team } from './invented.ts'
import type { Random } from './random.ts'
import { withDatabase } from './test-database.ts'

/** Un equipo del club que juega una competición en una temporada. */
export interface PlayingTeam {
  team: Team
  competition: Competition
}

/** Cómo va la ingesta de una competición: las palabras de la pantalla (plan R1, decisión 2). */
export type HealthWords = 'Al día' | 'Con fallos' | 'En marcha' | 'Sin datos todavía' | 'Desactualizada'

// ── 1 y 2: por la aplicación ────────────────────────────────────────────────────────────────────────────────

/** Le pone al club su nombre corto, el de la cabecera. */
export async function setShortName(club: ScenarioClub, shortName: string): Promise<void> {
  await expectApi(club, 'PATCH', '/club', { shortName }, 200)
}

/**
 * Da de alta la temporada, sin equipos y sin código de la federación, como «Crear nueva temporada» (`D-106`).
 * Devuelve su `id`.
 */
export async function addSeason(club: ScenarioClub, season: Season): Promise<string> {
  const created = await expectApi<{ id: string }>(club, 'POST', '/seasons', { label: season.label }, 201)
  return created.id
}

/** El `id` de la temporada; si el club no la tiene, la da de alta. */
export async function seasonIdOf(club: ScenarioClub, season: Season): Promise<string> {
  const seasons = await expectApi<{ id: string; label: string }[]>(club, 'GET', '/seasons?includeArchived=true', undefined, 200)
  return seasons.find((s) => s.label === season.label)?.id ?? (await addSeason(club, season))
}

/**
 * Da de alta un equipo del club en la temporada, que no choque con los de `taken`, como el formulario: queda
 * inscrito sin competición, la fila de junio (`D-68`). Devuelve el equipo con su `id`.
 */
async function createTeam(club: ScenarioClub, random: Random, season: Season, taken: Team[], accept?: (t: Team) => boolean): Promise<Team> {
  return addTeam(club, season, team(random, taken, accept))
}

/** Da de alta en la temporada el equipo que se le pasa, como el formulario. Devuelve el equipo con su `id`. */
export async function addTeam(club: ScenarioClub, season: Season, created: Team): Promise<Team> {
  const seasonId = await seasonIdOf(club, season)
  const { category, letter, gender, modality } = created
  const body = { category, gender, modality, seasonId, ...(letter ? { letter } : {}) }
  const { id } = await expectApi<{ id: string }>(club, 'POST', '/teams', body, 201)
  return { ...created, id }
}

/**
 * Un equipo nuevo del club, enganchado a una competición de la temporada. Como lo haría el club: da de alta el
 * equipo en la temporada (y la temporada, si no estaba), y después lo engancha. El enganche encuentra la temporada
 * por su etiqueta y le pone el código de la federación (`D-106`), crea la competición, llena la inscripción y
 * lanza la primera ingesta. Vuelve cuando la ingesta ha acabado: la competición queda «Al día». Con `played`, la
 * competición tiene jornadas jugadas (`playedCompetition`, plan R4), y la ingesta trae también su clasificación; y
 * con opciones, lo que pide un escenario de la R5 (el descanso del club, todas jugadas, la jornada en curso sin hora).
 */
export async function addPlayingTeam(
  club: ScenarioClub,
  random: Random,
  season: Season,
  taken: Team[] = [],
  played: boolean | PlayedOptions = false,
  accept?: (t: Team) => boolean,
): Promise<PlayingTeam> {
  const created = await createTeam(club, random, season, taken, accept)
  const plays = played
    ? playedCompetition(random, season, created, new Date(), played === true ? {} : played)
    : competition(random, season, created)
  fakeFederation().invent(plays)
  const linked = await expectApi<{ competitionId: string }>(
    club,
    'POST',
    `/teams/${created.id}/federation-link`,
    { federationCalendarUrl: plays.calendarUrl, ownTeamFederationId: plays.teams[0]!.code, gender: created.gender },
    202,
  )
  plays.id = linked.competitionId
  await ingestionFinished(club, plays.id)
  return { team: created, competition: plays }
}

/**
 * Engancha un equipo que ya existe a una competición inventada, con el código que se diga del grupo (por defecto,
 * el primero, el del club). Vuelve cuando acaba la primera ingesta, con el `id` de la competición.
 */
export async function linkTeam(club: ScenarioClub, linked: Team, plays: Competition, ownCode = plays.teams[0]!.code): Promise<string> {
  fakeFederation().invent(plays)
  const { competitionId } = await expectApi<{ competitionId: string }>(
    club,
    'POST',
    `/teams/${linked.id}/federation-link`,
    { federationCalendarUrl: plays.calendarUrl, ownTeamFederationId: ownCode, gender: linked.gender },
    202,
  )
  plays.id = competitionId
  await ingestionFinished(club, competitionId)
  return competitionId
}

/** El `id` de la competición del club con ese grupo de la federación, en la temporada de la etiqueta; o nada. */
export async function competitionIdByGroup(club: ScenarioClub, seasonLabel: string, federationGroupId: string): Promise<string | undefined> {
  const seasons = await expectApi<{ id: string; label: string }[]>(club, 'GET', '/seasons?includeArchived=true', undefined, 200)
  const season = seasons.find((s) => s.label === seasonLabel)
  if (!season) return undefined
  const competitions = await expectApi<{ id: string; federationGroupId: string }[]>(
    club, 'GET', `/competitions?seasonId=${season.id}`, undefined, 200,
  )
  return competitions.find((c) => c.federationGroupId === federationGroupId)?.id
}

/** Un equipo nuevo del club, inscrito en la temporada sin competición (el estado de junio), por el alta. */
export function addTeamWithoutCompetition(club: ScenarioClub, random: Random, season: Season, taken: Team[] = []): Promise<Team> {
  return createTeam(club, random, season, taken)
}

interface IngestionRun {
  id: string
  kind: 'calendar' | 'standings' | 'scorers' | 'match_reports'
  outcome: 'accepted' | 'succeeded' | 'failed'
  startedAt: string
}

// Llegan paginadas desde la R14 (D-174): las 100 más recientes, que es la página más grande, bastan para ver la
// última vuelta de la ingesta.
const runsOf = async (club: ScenarioClub, competitionId: string) =>
  (
    await expectApi<{ data: IngestionRun[] }>(
      club, 'GET', `/ingestion-runs?competitionId=${competitionId}&perPage=100`, undefined, 200)
  ).data

/**
 * Que la ingesta de la competición ha acabado: nada en marcha y, desde su último calendario, la pasada de actas, que
 * es la última (plan R7, R7.13), o una fallida, tras la que no sigue (backend, `IngestClubCalendars`). Sin lo
 * segundo, entre una pasada y la siguiente la ingesta parecía acabada sin estarlo, y faltaban las últimas tablas (plan
 * R4, R4.3).
 */
function finished(runs: IngestionRun[]): boolean {
  if (runs.some((r) => r.outcome === 'accepted')) return false
  const calendars = runs.filter((r) => r.kind === 'calendar').map((r) => r.startedAt).sort()
  const lastCalendar = calendars[calendars.length - 1]
  if (!lastCalendar) return false
  const since = runs.filter((r) => r.startedAt >= lastCalendar)
  return since.some((r) => r.kind === 'match_reports' || r.outcome === 'failed')
}

/** Espera a que acabe la ingesta de la competición (`finished`). */
export async function ingestionFinished(club: ScenarioClub, competitionId: string, timeoutMs = 10_000): Promise<void> {
  const until = Date.now() + timeoutMs
  for (;;) {
    const runs = await runsOf(club, competitionId)
    if (finished(runs)) return
    if (Date.now() > until) throw new Error(`La ingesta de la competición ${competitionId} no acabó en ${timeoutMs} ms`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/**
 * Cuándo se sincronizó bien la competición por última vez: cuando empezó su última pasada buena del calendario.
 * Se pregunta al registro de pasadas, y no a `/competitions`, que es lo que la portada pide y lo que se prueba.
 */
export async function lastSynced(club: ScenarioClub, competitionId: string): Promise<Date> {
  const runs = await runsOf(club, competitionId)
  const good = runs.find((r) => r.kind === 'calendar' && r.outcome === 'succeeded')
  if (!good) throw new Error(`La competición ${competitionId} no tiene ninguna pasada buena del calendario`)
  return new Date(good.startedAt)
}

/**
 * Deja la ingesta de la competición en un estado. Parte de «Al día», que es como la deja el enganche.
 *
 * - «Con fallos»: la federación contesta mal a los goleadores, y se lanza una pasada (falla de verdad). Después
 *   vuelve a contestar bien: el estado es que la última falló, no que la Federación siga fallando (plan R4: volver a
 *   traer los datos la deja «Al día»).
 * - «En marcha»: se lanza una pasada, y la federación retiene su calendario hasta que acaba el escenario.
 * - «Sin datos todavía» y «Desactualizada»: por la base de datos (abajo).
 */
export async function setIngestion(
  club: ScenarioClub,
  playing: PlayingTeam,
  state: HealthWords | 'En marcha, y la anterior falló',
): Promise<void> {
  const { competition: plays } = playing
  const id = plays.id!
  switch (state) {
    case 'Al día':
      return
    case 'Con fallos':
      fakeFederation().failScorers(plays)
      await expectApi(club, 'POST', '/ingestion-runs', { competitionIds: [id] }, 502)
      fakeFederation().answerScorers(plays)
      return
    case 'En marcha': {
      fakeFederation().hold(plays)
      // Por la temporada, y no por la competición: así contesta 202 y la pasada sigue sola (README del backend §4.2).
      const seasons = await expectApi<{ id: string; label: string }[]>(club, 'GET', '/seasons?includeArchived=true', undefined, 200)
      const seasonId = seasons.find((s) => s.label === plays.season.label)!.id
      await expectApi(club, 'POST', '/ingestion-runs', { seasonId }, 202)
      await fakeFederation().heldArrived(plays)
      return
    }
    case 'En marcha, y la anterior falló':
      await setIngestion(club, playing, 'Con fallos')
      await setIngestion(club, playing, 'En marcha')
      return
    case 'Sin datos todavía':
      return forgetIngestions(club, id)
    case 'Desactualizada':
      return ageIngestions(club, id, 10)
    default:
      throw new Error(`«${String(state)}» no es un estado de la ingesta`)
  }
}

// ── 3: por la base de datos ─────────────────────────────────────────────────────────────────────────────────

// Una consulta en el *schema* del club: `$schema` se cambia por su nombre. Devuelve las filas.
type Query = (text: string, values?: unknown[]) => Promise<Record<string, string>[]>

export function sql<T>(club: ScenarioClub, work: (query: Query) => Promise<T>): Promise<T> {
  return withDatabase(config.database.name, (db) =>
    work(async (text, values) => (await db.query(text.replaceAll('$schema', `"${club.schema}"`), values)).rows),
  )
}

/**
 * «Sin datos todavía»: la competición sin ninguna pasada. Por la API no se llega: el enganche siempre lanza la
 * primera. Se borran las pasadas que dejó, y su última sincronización.
 */
async function forgetIngestions(club: ScenarioClub, competitionId: string): Promise<void> {
  await sql(club, async (query) => {
    await query('DELETE FROM $schema.ingestion_runs WHERE competition_id = $1', [competitionId])
    await query('UPDATE $schema.competitions SET last_synced_at = NULL WHERE id = $1', [competitionId])
  })
}

/**
 * «Desactualizada»: la última sincronización buena, de hace más de una semana. Por la API no se llega sin esperar
 * la semana: se echan atrás `days` días las pasadas que dejó el enganche, y su última sincronización.
 */
async function ageIngestions(club: ScenarioClub, competitionId: string, days: number): Promise<void> {
  await sql(club, async (query) => {
    await query(
      `UPDATE $schema.ingestion_runs SET started_at = started_at - make_interval(days => $2),
         finished_at = finished_at - make_interval(days => $2), created_at = created_at - make_interval(days => $2)
       WHERE competition_id = $1`,
      [competitionId, days],
    )
    await query(
      'UPDATE $schema.competitions SET last_synced_at = last_synced_at - make_interval(days => $2) WHERE id = $1',
      [competitionId, days],
    )
  })
}


/**
 * Una temporada archivada: no sale en las listas, pero su etiqueta sigue ocupada (plan R2, decisión 6). Se da de
 * alta por la API y se archiva por la base: archivar (`archiveSeason`) no llega a la API hasta la rebanada 11.
 */
export async function addArchivedSeason(club: ScenarioClub, season: Season): Promise<void> {
  const id = await addSeason(club, season)
  await sql(club, (query) => query('UPDATE $schema.seasons SET archived_at = now() WHERE id = $1', [id]))
}

/**
 * Pasa la fila de un jugador a una temporada que ya terminó (plan R6, decisión 1 de R6.18). Por la API no se llega:
 * desde R6.17 el servidor no deja escribir en una temporada terminada (`SEASON_ENDED`). Así que el jugador se da
 * de alta por la API en la temporada en curso, con su perfil y su foto, y aquí solo cambia de qué temporada es su
 * fila. El equipo tiene que estar inscrito en las dos.
 */
export async function moveRowToSeason(club: ScenarioClub, playerId: string, season: Season): Promise<void> {
  const seasonId = await seasonIdOf(club, season)
  await sql(club, (query) => query('UPDATE $schema.players SET season_id = $1 WHERE id = $2', [seasonId, playerId]))
}

/**
 * Deja el club a medias: existe y tiene sus tablas, pero no su fila en `clubs`. Es lo que el servidor llama
 * «sin aprovisionar» (`TENANT_NOT_PROVISIONED`, GetClub.swift): un estado roto, que ningún camino de la
 * aplicación produce. Sin el *schema* entero, el servidor da un 500 genérico, no este código (hallazgo de R1.17).
 */
export async function leaveClubHalfProvisioned(club: ScenarioClub): Promise<void> {
  await sql(club, (query) => query('DELETE FROM $schema.clubs'))
}

/**
 * Lo que un escenario puede haber dejado a medias en el servidor: suelta lo retenido y espera a que acabe.
 *
 * Se espera a una pasada **nueva**: la retenida no se apunta en el registro hasta que acaba su calendario, así que
 * justo al soltarla el registro solo tiene las viejas (la ingesta del alta), y con ellas la ingesta parecía acabada.
 * Se borraba el club mientras la soltada escribía clasificaciones y goleadores, y Postgres paraba una de las dos
 * (`deadlock detected`, visto en R4.15).
 */
export async function settleIngestions(club: ScenarioClub, competitionIds: string[]): Promise<void> {
  const known = new Map<string, Set<string>>()
  for (const id of competitionIds) known.set(id, new Set((await runsOf(club, id)).map((r) => r.id)))
  fakeFederation().releaseAll()
  for (const id of competitionIds) {
    // Si el escenario paró el servidor con una pasada en marcha, o no llegó a lanzar la retenida, no acabará
    // nunca: no se espera más.
    await newIngestionFinished(club, id, known.get(id)!, 5_000).catch(() => undefined)
  }
}

/** Que acabe una pasada que no estaba entre las `known`: la de actas, que es la última, o una fallida. */
async function newIngestionFinished(club: ScenarioClub, competitionId: string, known: Set<string>, timeoutMs: number) {
  const until = Date.now() + timeoutMs
  for (;;) {
    const fresh = (await runsOf(club, competitionId)).filter((r) => !known.has(r.id))
    if (fresh.some((r) => r.outcome !== 'accepted' && (r.kind === 'match_reports' || r.outcome === 'failed'))) return
    if (Date.now() > until) throw new Error(`La ingesta de la competición ${competitionId} no acabó en ${timeoutMs} ms`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/**
 * El `id` del rival que la ingesta escribió con ese código. Ninguna operación de la API lista los rivales (la
 * pantalla que los enseña es de la rebanada 7), así que se busca en la base.
 */
export function rivalTeamId(club: ScenarioClub, federationTeamId: string): Promise<string> {
  return sql(club, async (query) => {
    const rows = await query(
      'select id from $schema.teams where federation_team_id = $1 and opponent_club_id is not null',
      [federationTeamId],
    )
    if (!rows[0]) throw new Error(`No hay ningún rival con el código ${federationTeamId}`)
    return rows[0].id!
  })
}

