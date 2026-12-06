// Las cifras y los goles del jugador en su ficha (plan R10, decisión 7; DW-43), dichas como las pinta la ficha: los
// recuadros de cada sección y los tres bloques de goles. De `getPlayerStats` (D-156).
import type { components } from '../../api/schema'
import type { BreakdownView, Tone } from '../../components/goalBreakdown'
import { breakdownView } from '../team/breakdown'

type PlayerStats = components['schemas']['PlayerStatsResponse']
type StatsLine = components['schemas']['PlayerStatsLine']
type Sanction = components['schemas']['SanctionCountdown']

// Un recuadro: «Goles», «2», y debajo, en pequeño, «0,33 por partido».
export interface StatBox {
  label: string
  value: string
  note?: string
  // «Sanción a» con 1 amarilla, en ámbar; su explicación, en gris.
  tone?: 'urgent' | 'muted'
}

export interface StatsSection {
  title: string
  boxes: StatBox[]
}

// «0,33»: con coma y dos decimales, sin ceros de más («1», «0,5»).
function decimal(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',')
}

// «Sanción a» (decisión 7): las amarillas que le faltan si son 1 o 2; si no, por qué no dice nada.
export function sanctionBox(sanction: Sanction): StatBox {
  const left = sanction.yellowsLeft
  if (!sanction.hasBrackets || left == null) return { label: 'Sanción a', value: 'Su competición no tiene tramos', tone: 'muted' }
  if (left === 1) return { label: 'Sanción a', value: '1 amarilla', tone: 'urgent' }
  if (left === 2) return { label: 'Sanción a', value: '2 amarillas' }
  return { label: 'Sanción a', value: `Le faltan ${left}`, tone: 'muted' }
}

export function statBoxes(line: StatsLine): StatBox[] {
  const ofPlayed = line.played === 1 ? '1 partido' : `${line.played} partidos`
  return [
    { label: 'Jugados', value: String(line.played) },
    { label: 'Sin minutos', value: String(line.benchOnly) },
    // Casi nunca se apuntan (D-132): por eso dice en cuántos están.
    {
      label: 'Minutos',
      value: line.matchesWithMinutes === 0 ? '—' : String(line.minutes),
      note: `apuntados en ${line.matchesWithMinutes} de ${ofPlayed}`,
    },
    { label: 'Goles', value: String(line.goals), note: line.played > 0 ? `${decimal(line.goals / line.played)} por partido` : undefined },
    { label: 'En propia', value: String(line.ownGoals) },
    // Una raya si nunca fue «Nuestro portero»: un cero diría que no le marcaron.
    { label: 'Encajados', value: line.everGoalkeeper ? String(line.conceded) : '—' },
    { label: 'Asistencias', value: String(line.assists) },
    { label: 'Amarillas', value: String(line.yellowCards) },
    { label: 'Rojas', value: String(line.redCards) },
  ]
}

// Con un equipo, una sección; con más, primero el total y luego una por equipo, el suyo primero. «Sanción a» es del
// jugador, no de un equipo: va en la primera.
export function statsSections(stats: PlayerStats): StatsSection[] {
  const sanction = sanctionBox(stats.sanction)
  if (stats.byTeam.length <= 1) return [{ title: 'Cifras de la temporada', boxes: [...statBoxes(stats.total), sanction] }]
  return [
    { title: 'Total de la temporada', boxes: [...statBoxes(stats.total), sanction] },
    ...stats.byTeam.map((entry) => ({
      title: `Con el ${entry.team.displayName} (${entry.isOwnTeam ? 'su equipo' : 'de refuerzo'})`,
      boxes: statBoxes(entry.stats),
    })),
  ]
}

// Los tres bloques de goles, con los de todos sus equipos. Uno sin goles, solo su título y «Ninguno».
export type GoalSection = { title: string; view?: BreakdownView }

// En la sección de los de propia puerta, todos lo son: sin el «(N pp)» en cada cifra ni en la cabecera.
function withoutOwnGoalMarks<T>(value: T): T {
  if (Array.isArray(value) || value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, key === 'ownGoals' && typeof inner === 'number' ? 0 : withoutOwnGoalMarks(inner)]),
  ) as T
}

export function goalSections(stats: PlayerStats): GoalSection[] {
  const sections: [string, PlayerStats['scored'], Tone][] = [
    ['Goles marcados', stats.scored, 'scored'],
    ['Goles encajados', stats.conceded, 'conceded'],
    ['Goles en propia puerta', withoutOwnGoalMarks(stats.ownGoals), 'conceded'],
  ]
  return sections.map(([title, breakdown, tone]) => ({
    title,
    view: breakdown.total === 0 ? undefined : breakdownView(breakdown, title, tone),
  }))
}
