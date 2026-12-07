// Lo que enseña la principal del directo de lo apuntado, sin pintar nada (AD.9; maqueta 1): el marcador, «Lo último»
// y cuántos hay en el campo y en el banquillo.
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { namesOf } from '../../theme/names'

type Goal = components['schemas']['GoalResponse']
type Card = components['schemas']['CardResponse']
type Substitution = components['schemas']['SubstitutionResponse']
type Appearance = components['schemas']['AppearanceResponse']
type Player = components['schemas']['PlayerResponse']
type PlayType = components['schemas']['GoalPlayType']

const playTypeNames = namesOf('GoalPlayType')

// El marcador, de los goles apuntados: los de cada lado.
export function scoreOf(goals: Goal[], homeTeamId: string): { home: number; away: number } {
  const home = goals.filter((goal) => goal.scoringTeamId === homeTeamId).length
  return { home, away: goals.length - home }
}

// «9 · Pablo Gil»: el dorsal del acta, o el de la plantilla; sin jugador, una raya.
export function personLabel(playerId: string | null | undefined, appearances: Appearance[], players: Map<string, Player>): string {
  if (!playerId) return '—'
  const player = players.get(playerId)
  const number = appearances.find((row) => row.playerId === playerId)?.shirtNumber ?? player?.shirtNumber
  const name = player ? shownName(player.fullName) : '—'
  return number == null ? name : `${number} · ${name}`
}

export interface LastEvent {
  id: string
  minute?: number
  kind: 'goal-own' | 'goal-rival' | 'yellow' | 'red' | 'sub'
  title: string
  detail: string
}

// «Lo último»: goles, tarjetas y cambios, del minuto más alto al más bajo; los que no tienen minuto, al final. A igual
// minuto, el último apuntado primero.
export function lastEvents(
  input: { goals: Goal[]; cards: Card[]; substitutions: Substitution[]; ownTeamId: string; appearances: Appearance[]; players: Map<string, Player> },
): LastEvent[] {
  const who = (id: string | null | undefined) => personLabel(id, input.appearances, input.players)
  const goals = input.goals.map((goal): LastEvent & { at: string } => {
    const own = goal.scoringTeamId === input.ownTeamId
    const parts = own
      ? [who(goal.scorerPlayerId), goal.ownGoal ? 'en propia puerta' : playTypeLabel(goal.playType), goal.assistPlayerId ? `asistencia de ${who(goal.assistPlayerId)}` : undefined]
      : [goal.ownGoal ? `en propia puerta de ${who(goal.scorerPlayerId)}` : undefined, goal.goalkeeperPlayerId ? `encaja ${who(goal.goalkeeperPlayerId)}` : undefined]
    return {
      id: goal.id,
      minute: goal.minute ?? undefined,
      kind: own ? 'goal-own' : 'goal-rival',
      title: own ? 'Gol nuestro' : 'Gol rival',
      detail: parts.filter(Boolean).join(' · ') || '—',
      at: goal.createdAt,
    }
  })
  const cards = input.cards.map((card): LastEvent & { at: string } => ({
    id: card.id,
    minute: card.minute ?? undefined,
    kind: card.type === 'roja' ? 'red' : 'yellow',
    title: card.isSecondYellow ? 'Segunda amarilla' : card.type === 'roja' ? 'Roja' : 'Amarilla',
    detail: who(card.playerId),
    at: card.createdAt,
  }))
  const subs = input.substitutions.map((change): LastEvent & { at: string } => ({
    id: change.id,
    minute: change.minute,
    kind: 'sub',
    title: 'Cambio',
    detail: `Entra ${change.playersIn.map(who).join(', ')} — sale ${change.playersOut.map(who).join(', ')}`,
    at: change.createdAt,
  }))
  return [...goals, ...cards, ...subs]
    .sort((a, b) => (b.minute ?? -1) - (a.minute ?? -1) || b.at.localeCompare(a.at))
    .map((event) => ({ id: event.id, minute: event.minute, kind: event.kind, title: event.title, detail: event.detail }))
}

function playTypeLabel(type: PlayType | null | undefined): string | undefined {
  return type ? playTypeNames[type].toLowerCase() : undefined
}

// Cuántos hay en el campo y en el banquillo ahora: los titulares (D-170), con los cambios y sin los expulsados.
// Banquillo, el resto de los convocados que no han sido expulsados.
export function fieldCounts(appearances: Appearance[], substitutions: Substitution[], cards: Card[]): { field: number; bench: number } {
  const field = new Set(appearances.filter((row) => row.status === 'jugado' && row.starter).map((row) => row.playerId))
  const ordered = [...substitutions].sort((a, b) => a.minute - b.minute || a.createdAt.localeCompare(b.createdAt))
  for (const change of ordered) {
    change.playersOut.forEach((id) => field.delete(id))
    change.playersIn.forEach((id) => field.add(id))
  }
  const sentOff = new Set(cards.filter((card) => card.type === 'roja').map((card) => card.playerId))
  sentOff.forEach((id) => field.delete(id))
  const called = appearances.filter((row) => row.status === 'jugado' || row.status === 'convocado_sin_minutos')
  const bench = called.filter((row) => !field.has(row.playerId) && !sentOff.has(row.playerId)).length
  return { field: field.size, bench }
}
