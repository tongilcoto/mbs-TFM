// Las nueve columnas de cada jugador en la Plantilla (plan R10, decisiones 4 y 5; DW-42), dichas como las pinta la
// tabla: las cifras de `listTeamPlayerStats` (D-156), solo con este equipo.
import type { components } from '../../api/schema'
import { formatMatchDay } from '../../theme/format'

type PlayerStats = components['schemas']['TeamPlayerStatsResponse']
type BenchGoalMatch = components['schemas']['BenchGoalMatch']

export interface PlayerStatsCells {
  played: string
  benchOnly: string
  goals: string
  // El ⚠ junto a los goles: en qué partidos marcó figurando «Convocado sin minutos», y que se corrijan en el acta.
  benchWarning?: string
  ownGoals: string
  conceded: string
  assists: string
  yellowCards: string
  redCards: string
  // «1 amarilla» (en ámbar) o «2 amarillas»; nada si faltan más o la competición no tiene tramos.
  sanction?: { text: string; urgent: boolean }
}

// «Dom 11 oct contra Rival CF»; sin fecha, solo el rival.
function matchText(match: BenchGoalMatch): string {
  return match.date == null ? `contra ${match.opponentName}` : `${formatMatchDay(match.date)} contra ${match.opponentName}`
}

export function benchWarningText(matches: BenchGoalMatch[]): string | undefined {
  if (matches.length === 0) return undefined
  const where = matches.map(matchText).join('; ')
  const one = matches.length === 1
  return `Marcó figurando «Convocado sin minutos» en ${one ? 'el partido' : 'los partidos'}: ${where}. ${one ? 'Corrígelo' : 'Corrígelos'} en el acta.`
}

// Solo cuando le faltan 1 o 2 amarillas para acabar el tramo (decisión 4).
export function sanctionText(sanction: PlayerStats['sanction']): PlayerStatsCells['sanction'] {
  const left = sanction.yellowsLeft
  if (!sanction.hasBrackets || left == null || left > 2) return undefined
  return { text: left === 1 ? '1 amarilla' : '2 amarillas', urgent: left === 1 }
}

export function playerStatsCells(stats: PlayerStats): PlayerStatsCells {
  return {
    played: String(stats.played),
    benchOnly: String(stats.benchOnly),
    goals: String(stats.goals),
    benchWarning: benchWarningText(stats.benchGoalMatches),
    ownGoals: String(stats.ownGoals),
    conceded: String(stats.conceded),
    assists: String(stats.assists),
    yellowCards: String(stats.yellowCards),
    redCards: String(stats.redCards),
    sanction: sanctionText(stats.sanction),
  }
}

// Por jugador, para la fila de la tabla. Un jugador sin cifras (recién dado de alta) no tiene fila aquí.
export function statsByPlayer(list: PlayerStats[]): Map<string, PlayerStatsCells> {
  return new Map(list.map((stats) => [stats.playerId, playerStatsCells(stats)]))
}
