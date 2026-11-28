// Los refuerzos de la plantilla (plan R7, decisión 3; D-128): los jugadores de otros equipos del club que han
// jugado con este en la temporada, según sus actas. Los cuenta el servidor (la operación 89); aquí, cómo se leen.
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { formatMatchDay } from '../../theme/format'

type Reinforcement = components['schemas']['ReinforcementResponse']

export interface ReinforcementRow {
  playerId: string
  name: string
  // El equipo de su plantilla, no este.
  team: string
  reports: number
  played: number
  withoutMinutes: number
  // «Jornada 7 · Sáb 14 nov», y su acta.
  lastMatch: string
  lastMatchId: string
}

// En el orden del servidor: por el último partido y el nombre.
export function reinforcementRows(reinforcements: Reinforcement[]): ReinforcementRow[] {
  return reinforcements.map((reinforcement) => ({
    playerId: reinforcement.playerId,
    name: shownName(reinforcement.fullName),
    team: reinforcement.team.displayName,
    reports: reinforcement.reportCount,
    played: reinforcement.playedCount,
    withoutMinutes: reinforcement.convokedWithoutMinutesCount,
    lastMatch: `Jornada ${reinforcement.lastMatch.roundNumber} · ${formatMatchDay(reinforcement.lastMatch.matchDate)}`,
    lastMatchId: reinforcement.lastMatch.matchId,
  }))
}
