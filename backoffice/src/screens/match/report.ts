// Lo que decide la pantalla del acta sin pintar nada (plan R7, §3 y decisiones 5, 8 y 11).
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { formatInstant, formatKickoff, formatMatchDay } from '../../theme/format'
import { namesOf } from '../../theme/names'
import type { Season } from '../home/seasons'
import { isRestFor, ownMatchLabel, restDayName } from '../team/matches'

type Match = components['schemas']['MatchResponse']
type MatchTeam = components['schemas']['MatchTeam']
type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type AppearanceStatus = components['schemas']['AppearanceStatus']
type Goal = components['schemas']['GoalResponse']
type Card = components['schemas']['CardResponse']

const statusNames = namesOf('AppearanceStatus')
const playTypeNames = namesOf('GoalPlayType')

// ── Si el partido tiene acta, y de qué equipo del club ──

// El lado del club. En un partido entre dos equipos del club, el de casa (los dos tienen la misma acta).
export function ownSide(match: Match): MatchTeam | undefined {
  return match.home.isOwn ? match.home : match.away.isOwn ? match.away : undefined
}

// Entre dos rivales, o en la jornada de descanso, no hay acta (decisión 8): la página dice que no lo encuentra. El
// servidor ya responde 404 al de dos rivales (D-130); la jornada de descanso la reconoce la web por el nombre del
// equipo ficticio, como en Resultados (D-105).
export function hasReport(match: Match): boolean {
  const own = ownSide(match)
  if (!own) return false
  const other = own === match.home ? match.away : match.home
  return !other.nameWithLetter.includes(restDayName)
}

// ── En qué situación está ──

// La fecha y la hora de ahora en Madrid, «2026-11-26 22:45», para comparar como texto con la del partido, que la
// Federación da en hora de Madrid. La misma regla que el servidor (D-133): la del partido, en Madrid, sea cual sea
// la zona de quien mira.
export function madridNow(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`
}

// Si ha llegado la hora de comienzo (decisión 11). Sin hora, cuenta el final del día: hasta entonces, solo la
// convocatoria.
export function hasStarted(match: Pick<Match, 'matchDate' | 'kickoffTime'>, now: Date): boolean {
  const kickoff = match.kickoffTime ? formatKickoff(match.kickoffTime) : '24:00'
  return madridNow(now) >= `${match.matchDate} ${kickoff}`
}

// Las cuatro situaciones del acta (§3): la temporada archivada manda sobre las demás.
export type Situation = 'before' | 'awaiting' | 'loaded' | 'archived'

export function situationOf(match: Match, season: Season, now: Date): Situation {
  if (season.archivedAt != null) return 'archived'
  if (match.reportLoadedAt != null) return 'loaded'
  return hasStarted(match, now) ? 'awaiting' : 'before'
}

// El aviso de cada situación, en una o dos frases.
export function situationNotice(situation: Situation, reportLoadedAt?: string | null): { mark: string; lines: string[] } {
  switch (situation) {
    case 'before':
      return { mark: '🗓️', lines: ['El partido aún no ha empezado: de momento solo se apunta la convocatoria.'] }
    case 'awaiting':
      return {
        mark: '⏳',
        lines: [
          'El acta se cargará sola en cuanto la Federación la cierre.',
          'Mientras, se pueden apuntar la convocatoria, los goles y las tarjetas.',
        ],
      }
    case 'loaded':
      return {
        mark: 'ℹ️',
        lines: [
          `Acta cargada de la Federación el ${reportLoadedAt ? formatInstant(reportLoadedAt) : '—'}.`,
          'Lo que trae no se cambia. Queda por completar lo que la Federación no publica: el tipo de cada gol, la asistencia, la zona, los lados, la parte del cuerpo y los comentarios.',
        ],
      }
    case 'archived':
      return { mark: '🔒', lines: ['Esta temporada está archivada: el acta se ve, pero no se cambia.'] }
  }
}

// ── La cabecera ──

// Lo que dice el marcador según el estado del partido: el resultado y «Finalizado», o «Por jugar».
export function scoreboardOf(match: Match): { score?: string; status: string } {
  const home = match.home.score
  const away = match.away.score
  const score = home == null || away == null ? undefined : `${home} - ${away}`
  switch (match.status) {
    case 'finalizado':
      return score ? { score, status: 'Finalizado' } : { status: 'Por jugar' }
    case 'aplazado':
      return { status: 'Aplazado' }
    case 'suspendido':
      return { score, status: 'Suspendido' }
    default:
      return { status: 'Por jugar' }
  }
}

// Debajo del marcador: «Dom 1 mar · 12:00 · CANAL ISABEL II». Sin hora, «hora por fijar»; sin campo, nada.
export function whenAndWhere(match: Match): string {
  const time = match.kickoffTime ? formatKickoff(match.kickoffTime) : 'hora por fijar'
  return [formatMatchDay(match.matchDate), time, ...(match.venue ? [match.venue] : [])].join(' · ')
}

// ── La convocatoria (decisión 5a) ──

export interface LineupRow {
  playerId: string
  name: string
  // El del acta o, sin acta, el de la plantilla (decisión 2); sin ninguno, una raya.
  shirtNumber: string
  // Sin fila, «No convocado» (D-134).
  status: string
  minutes?: number
  // Un jugador de otro equipo del club (decisión 3).
  reinforcement: boolean
}

// «Convocado» antes de la hora de comienzo y «Convocado sin minutos» desde ella: el mismo estado guardado (D-132).
export function statusName(status: AppearanceStatus | undefined, started: boolean): string {
  if (status === undefined) return 'No convocado'
  if (status === 'convocado_sin_minutos' && !started) return 'Convocado'
  return statusNames[status]
}

// La plantilla entera y los refuerzos apuntados, por dorsal y, sin dorsal, por nombre (decisión 5a). Solo las filas
// del equipo de la página: en un partido entre dos equipos del club, el otro tiene las suyas.
export function lineupRows(
  roster: Player[],
  appearances: Appearance[],
  teamId: string,
  players: Map<string, Player>,
  started: boolean,
): LineupRow[] {
  const own = appearances.filter((appearance) => appearance.teamId === teamId)
  const byPlayer = new Map(own.map((appearance) => [appearance.playerId, appearance]))
  const inRoster = new Set(roster.map((player) => player.id))
  const reinforcements = own.filter((appearance) => !inRoster.has(appearance.playerId))
  const entries: { playerId: string; player?: Player; appearance?: Appearance; reinforcement: boolean }[] = [
    ...roster.map((player) => ({ playerId: player.id, player, appearance: byPlayer.get(player.id), reinforcement: false })),
    ...reinforcements.map((appearance) => ({
      playerId: appearance.playerId,
      player: players.get(appearance.playerId),
      appearance,
      reinforcement: true,
    })),
  ]
  const numberOf = (entry: (typeof entries)[number]) => entry.appearance?.shirtNumber ?? entry.player?.shirtNumber ?? undefined
  const nameOf = (entry: (typeof entries)[number]) => (entry.player ? shownName(entry.player.fullName) : '—')
  return entries
    .sort((a, b) => (numberOf(a) ?? 1000) - (numberOf(b) ?? 1000) || nameOf(a).localeCompare(nameOf(b), 'es'))
    .map((entry) => {
      const number = numberOf(entry)
      return {
        playerId: entry.playerId,
        name: nameOf(entry),
        shirtNumber: number == null ? '—' : String(number),
        status: statusName(entry.appearance?.status, started),
        minutes: entry.appearance?.minutes ?? undefined,
        reinforcement: entry.reinforcement,
      }
    })
}

// ── Los goles y las tarjetas (decisiones 5d y 5e) ──

export interface GoalRow {
  id: string
  minute: string
  // El nombre del equipo que marca.
  team: string
  // El goleador, o una raya si no se apuntó; «Jugador rival» si lo metió uno del rival. En propia puerta, el que la
  // mete (D-52).
  scorer: string
  // El tipo, o una raya: el gol normal de la Federación llega sin tipo (D-131).
  playType: string
  comment?: string
}

export function goalRows(goals: Goal[], match: Match, players: Map<string, Player>): GoalRow[] {
  const nameOf = (teamId: string) => (match.home.teamId === teamId ? match.home : match.away).nameWithLetter
  return goals.map((goal) => {
    const scorer = goal.scorerPlayerId ? players.get(goal.scorerPlayerId) : undefined
    const rival = !(match.home.teamId === goal.scoringTeamId ? match.home : match.away).isOwn
    return {
      id: goal.id,
      minute: goal.minute == null ? '—' : `${goal.minute}'`,
      team: nameOf(goal.scoringTeamId),
      // Sin goleador: en un gol del rival, o en uno en propia puerta de un rival, el que lo mete es del rival (D-52).
      scorer: scorer ? shownName(scorer.fullName) : rival || goal.playType === 'en_propia_puerta' ? 'Jugador rival' : '—',
      playType: goal.playType ? playTypeNames[goal.playType] : '—',
      comment: goal.comment ?? undefined,
    }
  })
}

export interface CardRow {
  id: string
  minute: string
  player: string
  // «Amarilla», «Roja directa» o «Segunda amarilla» (decisión 5e).
  card: string
  comment?: string
}

export function cardName(card: Pick<Card, 'type' | 'isSecondYellow'>): string {
  if (card.type === 'amarilla') return 'Amarilla'
  return card.isSecondYellow ? 'Segunda amarilla' : 'Roja directa'
}

export function cardRows(cards: Card[], players: Map<string, Player>): CardRow[] {
  return cards.map((card) => {
    const player = players.get(card.playerId)
    return {
      id: card.id,
      minute: card.minute == null ? '—' : `${card.minute}'`,
      player: player ? shownName(player.fullName) : '—',
      card: cardName(card),
      comment: card.comment ?? undefined,
    }
  })
}

// Los jugadores que nombran la convocatoria, los goles y las tarjetas y no están en la plantilla: los refuerzos,
// o uno que marcó sin estar convocado (D-46). Se piden uno a uno.
export function missingPlayers(known: Map<string, Player>, appearances: Appearance[], goals: Goal[], cards: Card[]): string[] {
  const ids = [
    ...appearances.map((appearance) => appearance.playerId),
    ...goals.flatMap((goal) => [goal.scorerPlayerId, goal.assistPlayerId]),
    ...cards.map((card) => card.playerId),
  ].filter((id): id is string => typeof id === 'string' && !known.has(id))
  return [...new Set(ids)]
}

// ── El navegador entre partidos (decisión 5g) ──

export interface MatchOption {
  value: string
  label: string
  // La jornada de descanso sale, en gris, y no se elige: no tiene acta (decisión 8).
  disabled: boolean
}

// Los partidos del equipo en la competición del acta, por jornada.
export function matchOptions(matches: Match[], competitionId: string, teamId: string): MatchOption[] {
  return matches
    .filter((match) => match.competitionId === competitionId)
    .sort((a, b) => a.roundNumber - b.roundNumber || a.matchDate.localeCompare(b.matchDate))
    .map((match) => ({ value: match.id, label: ownMatchLabel(match, teamId), disabled: isRestFor(match, teamId) }))
}

// «‹ Anterior» y «Siguiente ›»: el partido de antes y el de después, saltándose la jornada de descanso. Nada en el
// primero y en el último.
export function neighbours(options: MatchOption[], currentId: string): { previous?: string; next?: string } {
  const at = options.findIndex((option) => option.value === currentId)
  if (at === -1) return {}
  const previous = options.slice(0, at).reverse().find((option) => !option.disabled)
  const next = options.slice(at + 1).find((option) => !option.disabled)
  return { previous: previous?.value, next: next?.value }
}
