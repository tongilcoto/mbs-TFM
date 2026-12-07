// Lo que piden las pantallas del directo al entrar (DW-55): las operaciones que ya hay, sin tocar el servidor.
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import { type Season, toAddress } from '../home/seasons'
import { hasReport, ownSide } from '../match/report'
import { isTeamCode } from '../sync-team/link'

type Match = components['schemas']['MatchDetailResponse']
type Team = components['schemas']['TeamResponse']
type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type Goal = components['schemas']['GoalResponse']
type Card = components['schemas']['CardResponse']
type Substitution = components['schemas']['SubstitutionResponse']

export interface LiveData {
  match: Match
  season: Season
  team: Team
  players: Map<string, Player>
  appearances: Appearance[]
  goals: Goal[]
  cards: Card[]
  substitutions: Substitution[]
}

// Como en el acta: el de otra temporada, el de dos rivales y el descanso, «No se ha encontrado el partido».
export const matchNotFound: ShownError = { message: 'No se ha encontrado el partido', retry: false }

export type LiveResult = { ok: true; data: LiveData } | { ok: false; error: ShownError }

// El partido y la temporada; con ellos, el equipo del club, su plantilla y su convocatoria; y los jugadores de la
// convocatoria que no están en la plantilla (los refuerzos).
export async function fetchLive(seasonAddress: string, matchId: string, signal: AbortSignal): Promise<LiveResult> {
  if (!isTeamCode(matchId)) return { ok: false, error: matchNotFound }
  const [found, seasons] = await Promise.all([
    asResult(api.GET('/matches/{matchId}', { params: { path: { matchId } }, signal })),
    asResult(api.GET('/seasons', { signal })),
  ])
  if (!found.ok) return { ok: false, error: found.error.code === 'MATCH_NOT_FOUND' ? matchNotFound : found.error }
  if (!seasons.ok) return { ok: false, error: seasons.error }
  const match = found.data
  const own = ownSide(match)
  const season = seasons.data.find((s) => toAddress(s.label) === seasonAddress)
  if (!season || !own || !hasReport(match)) return { ok: false, error: matchNotFound }

  const [team, roster, appearances, goals, cards, substitutions] = await Promise.all([
    asResult(api.GET('/teams/{teamId}', { params: { path: { teamId: own.teamId } }, signal })),
    asResult(api.GET('/players', { params: { query: { teamId: own.teamId, seasonId: season.id } }, signal })),
    asResult(api.GET('/appearances', { params: { query: { matchId, teamId: own.teamId } }, signal })),
    asResult(api.GET('/goals', { params: { query: { matchId, perPage: 100 } }, signal })),
    asResult(api.GET('/cards', { params: { query: { matchId, teamId: own.teamId } }, signal })),
    asResult(api.GET('/substitutions', { params: { query: { matchId } }, signal })),
  ])
  if (!team.ok) return { ok: false, error: team.error }
  if (!roster.ok) return { ok: false, error: roster.error }
  if (!appearances.ok) return { ok: false, error: appearances.error }
  if (!goals.ok) return { ok: false, error: goals.error }
  if (!cards.ok) return { ok: false, error: cards.error }
  if (!substitutions.ok) return { ok: false, error: substitutions.error }

  const players = new Map(roster.data.map((player) => [player.id, player]))
  const missing = appearances.data.map((row) => row.playerId).filter((id) => !players.has(id))
  const extra = await Promise.all(
    missing.map((playerId) => asResult(api.GET('/players/{playerId}', { params: { path: { playerId } }, signal }))),
  )
  for (const answer of extra) if (answer.ok) players.set(answer.data.id, answer.data)
  return {
    ok: true,
    data: {
      match,
      season,
      team: team.data,
      players,
      appearances: appearances.data,
      goals: goals.data.data,
      cards: cards.data,
      // Los del equipo de la página: en un derbi, cada uno los suyos.
      substitutions: substitutions.data.filter((change) => change.teamId === own.teamId),
    },
  }
}
