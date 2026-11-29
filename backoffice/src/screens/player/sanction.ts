// Los partidos de sanción (plan R8, §3; DW-28): con el número de partidos y el día de inicio, la vuelta prevista sale
// del calendario del equipo del jugador en esa temporada, de todas sus competiciones. Cuentan sus partidos desde el
// día de inicio (incluido), por fecha; no cuentan los descansos (D-105) ni los aplazados, que ese día no se juegan.
// La vuelta prevista es el día siguiente al último partido de la sanción. El número no se guarda.
import type { components } from '../../api/schema'
import { isRestFor } from '../team/matches'
import { formatAbsenceDay } from './absences'

type Match = components['schemas']['MatchResponse']

export type SanctionCount =
  // Hay partidos de sobra: los contados y la vuelta.
  | { kind: 'enough'; counted: Match[]; returnDate: string }
  // El calendario no tiene tantos: la vuelta se queda vacía.
  | { kind: 'short'; counted: Match[] }

export function countSanction(matches: Match[], teamId: string, startDate: string, games: number): SanctionCount {
  const counted = matches
    .filter((match) => match.matchDate >= startDate && match.status !== 'aplazado' && !isRestFor(match, teamId))
    .sort((a, b) => a.matchDate.localeCompare(b.matchDate) || (a.kickoffTime ?? '24:00').localeCompare(b.kickoffTime ?? '24:00'))
    .slice(0, games)
  const last = counted.at(-1)
  if (counted.length < games || !last) return { kind: 'short', counted }
  return { kind: 'enough', counted, returnDate: dayAfter(last.matchDate) }
}

// El día siguiente, del texto y sin pasar por la zona horaria (LLD-B §9.7).
export function dayAfter(day: string): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10)
}

// Lo que se dice debajo del campo: cuáles ha contado («13 dic (J14) y 20 dic (J15)»), o que no hay tantos.
export function sanctionNote(count: SanctionCount, games: number): string {
  const listed = joinWithAnd(count.counted.map((match) => `${formatAbsenceDay(match.matchDate, false)} (J${match.roundNumber})`))
  if (count.kind === 'enough') return `${games === 1 ? 'Cuenta el partido del' : 'Cuenta los partidos del'} ${listed}.`
  if (count.counted.length === 0) return 'El calendario no tiene partidos desde ese día: escribe la vuelta prevista a mano.'
  return `El calendario solo tiene ${count.counted.length === 1 ? 'un partido' : `${count.counted.length} partidos`} desde ese día (${listed}): escribe la vuelta prevista a mano.`
}

function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`
}
