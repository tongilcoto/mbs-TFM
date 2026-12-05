// Lo que decide la pestaña Estadísticas de la ficha del equipo sin pintar nada (plan R10, §3 y decisión 3; D-48,
// D-132, D-156, D-157). Las cuentas las hace el servidor; aquí solo se eligen, se ordenan y se dicen en español.
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import type { StreakBox } from '../../components/streak'
import { streakBoxes } from '../competition/round'

type PlayerStats = components['schemas']['TeamPlayerStatsResponse']
type Player = components['schemas']['PlayerResponse']
type LeagueScorer = components['schemas']['LeagueScorerResponse']
type Performance = components['schemas']['TeamPerformanceResponse']
type PerformanceLine = components['schemas']['PerformanceLine']

// ── El recuadro «Equipo» ──

export interface TeamScorer {
  playerId: string
  name: string
  goals: number
  // «Prom.: 0,50 goles por partido · 10 jugados». Sin partidos jugados, sin media: sus goles fueron todos figurando
  // «Convocado sin minutos» (D-132).
  average: string
}

// Los 3 que más goles han marcado con el equipo, contados de las actas; a igual número, en el orden de la plantilla,
// que es el que trae el servidor. Los que no han marcado no salen.
export function teamScorers(stats: PlayerStats[], players: Map<string, Player>): TeamScorer[] {
  return stats
    .filter((row) => row.goals > 0)
    .map((row, index) => ({ row, index }))
    .sort((a, b) => b.row.goals - a.row.goals || a.index - b.index)
    .slice(0, 3)
    .map(({ row }) => ({
      playerId: row.playerId,
      name: nameOf(players.get(row.playerId)),
      goals: row.goals,
      average: averageText(row.goals, row.played),
    }))
}

function nameOf(player: Player | undefined): string {
  return player ? shownName(player.fullName) : 'Jugador'
}

export function averageText(goals: number, played: number): string {
  const jugados = `${played} ${played === 1 ? 'jugado' : 'jugados'}`
  if (played === 0) return `Prom.: — · ${jugados}`
  const average = (goals / played).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `Prom.: ${average} goles por partido · ${jugados}`
}

// ── El recuadro «Liga» ──

export interface LeagueRow {
  // «1º»; los empatados comparten puesto (D-156). Sin puesto, una raya.
  position: string
  name: string
  team: string
  goals: number
  // Es el mejor del equipo: va en ámbar.
  own: boolean
}

export interface LeagueBox {
  top: LeagueRow[]
  // El mejor del equipo, debajo, si no está entre los de arriba (decisión 3): si no, el equipo casi nunca sale.
  below?: LeagueRow
}

// Los 3 primeros de la federación y el mejor del equipo, reconocido por su jugador (D-157). `undefined` si la
// federación no publica goleadores: el recuadro no sale (D-48).
export function leagueBox(ranking: LeagueScorer[], teamPlayerIds: Set<string>): LeagueBox | undefined {
  if (ranking.length === 0) return undefined
  const best = ranking.find((row) => row.playerId != null && teamPlayerIds.has(row.playerId))
  const line = (row: LeagueScorer): LeagueRow => ({
    position: row.rank == null ? '—' : `${row.rank}º`,
    name: shownName(row.fullName),
    team: row.teamLabel,
    goals: row.goals,
    own: row === best,
  })
  const top = ranking.slice(0, 3)
  return { top: top.map(line), below: best && !top.includes(best) ? line(best) : undefined }
}

// Si hace falta pedir otra página del ranking para encontrar al mejor del equipo.
export function needsMorePages(ranking: LeagueScorer[], total: number, teamPlayerIds: Set<string>): boolean {
  return ranking.length < total && !ranking.some((row) => row.playerId != null && teamPlayerIds.has(row.playerId))
}

// ── La tabla «Rendimiento» ──

export interface PerformanceRow {
  label: string
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
  // La racha de los 5 últimos, la misma pieza que la clasificación y la portada (decisión 3, R10.8b).
  form: StreakBox[]
}

export function performanceRows(performance: Performance): PerformanceRow[] {
  const row = (label: string, line: PerformanceLine): PerformanceRow => ({
    label,
    played: line.played,
    won: line.won,
    drawn: line.drawn,
    lost: line.lost,
    goalsFor: line.goalsFor,
    goalsAgainst: line.goalsAgainst,
    points: line.points,
    form: streakBoxes(line.form),
  })
  return [row('Total', performance.total), row('En casa', performance.home), row('Fuera', performance.away)]
}

// Sin partidos con marcador, la pestaña dice que el equipo aún no ha jugado, en vez de los bloques vacíos.
export function hasPlayed(performance: Performance): boolean {
  return performance.total.played > 0
}
