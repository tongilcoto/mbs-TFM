// Lo que decide la pantalla del acta sin pintar nada (plan R7, §3 y decisiones 5, 8 y 11).
import type { components } from '../../api/schema'
import { formatClockTime, formatInstant, formatKickoff, formatMatchDay } from '../../theme/format'
import type { Season } from '../home/seasons'
import { isRestFor, ownMatchLabel, restDayName } from '../team/matches'

type Match = components['schemas']['MatchResponse']
type MatchClock = components['schemas']['MatchClock']
type MatchTeam = components['schemas']['MatchTeam']
type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type Goal = components['schemas']['GoalResponse']
type Card = components['schemas']['CardResponse']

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

// **Si ya se puede apuntar el partido** (D-164): desde el instante que dice el servidor, `reportOpensAt` (dos horas
// antes de la hora de comienzo; sin hora, el final del día). La web no repite la regla (AD.7). `hasStarted` sigue
// diciendo si ha empezado de verdad: lo que cambia el rótulo «Convocado» por «Convocado sin minutos» (D-134).
export function isOpen(match: { reportOpensAt: string }, now: Date): boolean {
  return now.getTime() >= Date.parse(match.reportOpensAt)
}

// Las cuatro situaciones del acta (§3): la temporada archivada manda sobre las demás. «Antes» es antes de abrirse el
// acta (D-164).
export type Situation = 'before' | 'awaiting' | 'loaded' | 'archived'

export function situationOf(
  match: Pick<Match, 'reportLoadedAt'> & { reportOpensAt: string },
  season: Season,
  now: Date,
): Situation {
  if (season.archivedAt != null) return 'archived'
  if (match.reportLoadedAt != null) return 'loaded'
  return isOpen(match, now) ? 'awaiting' : 'before'
}

// El aviso de cada situación, en una o dos frases: antes, cuándo se abre el acta; cargada, cuándo se cargó.
export function situationNotice(
  situation: Situation,
  when: { reportOpensAt?: string; reportLoadedAt?: string | null } = {},
): { mark: string; lines: string[] } {
  const { reportOpensAt, reportLoadedAt } = when
  switch (situation) {
    case 'before':
      return {
        mark: '🗓️',
        lines: [`El acta se abre el ${reportOpensAt ? formatInstant(reportOpensAt) : '—'}: de momento solo se apunta la convocatoria.`],
      }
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

// DW-35: si el acta no calcula los minutos (`minutesFromReport` a false, D-160: la Federación no apunta los cambios en
// esa categoría), los minutos van a mano, o los pone el directo. Con el acta abierta: antes no hay minutos, y lo
// archivado no se cambia.
export function minutesNotice(situation: Situation, minutesFromReport: boolean): { mark: string; lines: string[] } | undefined {
  if (minutesFromReport || (situation !== 'awaiting' && situation !== 'loaded')) return undefined
  return {
    mark: '⏱️',
    lines: ['En esta categoría la Federación no apunta los cambios en el acta, así que los minutos de cada jugador no se calculan: se apuntan a mano.'],
  }
}

// DW-51: el reloj del directo, de solo lectura, diciendo que se tomó desde el móvil. Sin ninguna marca, nada. Cada
// parte, «de … a …», o «desde …» si aún no ha terminado. `timeZone` es para las pruebas.
export function clockNotice(clock: MatchClock, timeZone?: string): { mark: string; lines: string[] } | undefined {
  const time = (instant: string) => formatClockTime(instant, timeZone)
  const half = (name: string, start?: string | null, end?: string | null) =>
    start ? (end ? `${name} de ${time(start)} a ${time(end)}` : `${name} desde ${time(start)}`) : undefined
  const halves = [
    half('1ª parte', clock.firstHalfStartedAt, clock.firstHalfEndedAt),
    half('2ª parte', clock.secondHalfStartedAt, clock.secondHalfEndedAt),
  ].filter((text): text is string => text !== undefined)
  if (halves.length === 0) return undefined
  return { mark: '📱', lines: [`Reloj del directo, tomado desde el móvil: ${halves.join(' · ')}.`] }
}

// ── La cabecera ──

// Lo que dice el marcador según el estado del partido: el resultado y «Finalizado», o «Por jugar».
//
// DW-50: **sin el resultado oficial, el de los goles apuntados, «sin confirmar»**, si hay alguno o el directo ya
// empezó; mientras el reloj del directo corre, «En juego · sin confirmar». El oficial, cuando llega, manda.
export function scoreboardOf(
  match: Match,
  live?: { goals: Goal[]; clock?: MatchClock | null },
): { score?: string; status: string; provisional?: boolean } {
  const home = match.home.score
  const away = match.away.score
  const score = home == null || away == null ? undefined : `${home} - ${away}`
  if (match.status === 'aplazado') return { status: 'Aplazado' }
  if (match.status === 'suspendido') return { score, status: 'Suspendido' }
  if (match.status === 'finalizado' && score) return { score, status: 'Finalizado' }
  const started = live?.clock?.firstHalfStartedAt != null
  if (live && (live.goals.length > 0 || started)) {
    const ours = live.goals.filter((goal) => goal.scoringTeamId === match.home.teamId).length
    const playing = started && live.clock?.secondHalfEndedAt == null
    return { score: `${ours} - ${live.goals.length - ours}`, status: playing ? 'En juego · sin confirmar' : 'Sin confirmar', provisional: true }
  }
  return { status: 'Por jugar' }
}

// Debajo del marcador: «Dom 1 mar · 12:00 · CANAL ISABEL II». Sin hora, «hora por fijar»; sin campo, nada.
export function whenAndWhere(match: Match): string {
  const time = match.kickoffTime ? formatKickoff(match.kickoffTime) : 'hora por fijar'
  return [formatMatchDay(match.matchDate), time, ...(match.venue ? [match.venue] : [])].join(' · ')
}

// ── Los goles y las tarjetas (decisiones 5d y 5e) ──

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
