// El resumen de un equipo en una competición, ya en español, para las cuatro columnas de la portada (plan R5, §3;
// decisiones 3 a 5). Lo manda el servidor en la lista de equipos de la temporada (D-113).
import type { components } from '../../api/schema'
import type { LastMatchCell, NextMatchCell, SummaryCell } from '../../components/teamRow'
import { formatKickoff, formatMatchDay } from '../../theme/format'
import { streakBoxes } from '../competition/round'
import { liveIsOpen } from '../live/live'
import { restDayName } from '../team/matches'

type Summary = components['schemas']['TeamCompetitionSummary']
type Match = components['schemas']['MatchResponse']

// `teamId`, el equipo de la fila: dice de qué lado del partido está.
// `now`, para «▶ Directo» en el próximo (DW-54); las pruebas lo fijan.
export function summaryCell(summary: Summary, teamId: string, now = new Date()): SummaryCell {
  return {
    position: summary.position ?? undefined,
    positionRound: lagging(summary),
    streak: streakBoxes(summary.form),
    last: summary.lastMatch ? lastCell(summary.lastMatch, teamId, summary.positionRoundNumber) : undefined,
    next: summary.nextMatch ? nextCell(summary.nextMatch, teamId, now, summary.nextOpponentPosition, lagging(summary)) : undefined,
  }
}

// DW-34: la jornada del puesto, si es anterior a la más reciente de la racha; si no, nada que rotular (DW-25).
function lagging(summary: Summary): number | undefined {
  const round = summary.positionRoundNumber
  const latest = summary.form[0]?.roundNumber
  return summary.position != null && round != null && latest != null && round < latest ? round : undefined
}

function sides(match: Match, teamId: string) {
  const atHome = match.home.teamId === teamId
  return { atHome, own: atHome ? match.home : match.away, other: atHome ? match.away : match.home }
}

// El servidor no manda como último un partido sin marcador (es el jugado); si faltara, no se inventa la letra.
// D-149: si la última clasificación es anterior a la jornada del partido, la fila del rival es de ella, y su puesto
// (`position`) es el puesto con el que llegó; se rotula con su jornada (DW-37). Si no, el `previousPosition` de la
// fila de su jornada (D-112).
function lastCell(match: Match, teamId: string, tableRound?: number | null): LastMatchCell | undefined {
  const { atHome, own, other } = sides(match, teamId)
  if (own.score == null || other.score == null) return undefined
  const behind = tableRound != null && tableRound < match.roundNumber
  return {
    matchId: match.id,
    outcome: own.score > other.score ? 'V' : own.score < other.score ? 'D' : 'E',
    atHome,
    score: `${match.home.score} - ${match.away.score}`,
    opponent: other.nameWithLetter,
    opponentPosition: (behind ? other.standing?.position : other.standing?.previousPosition) ?? undefined,
    ...(behind && other.standing ? { opponentPositionRound: tableRound } : {}),
  }
}

// El descanso (D-105) es el partido contra el equipo ficticio, que la web reconoce por el nombre, como en Resultados.
// El puesto del rival es de la última clasificación; si va por detrás de la racha, con su jornada (DW-37).
// DW-54: con el acta ya abierta, «▶ Directo» al lado. El próximo es de la temporada que se ve, y aún sin acta cargada.
function nextCell(match: Match, teamId: string, now: Date, opponentPosition?: number | null, round?: number): NextMatchCell {
  const { atHome, other } = sides(match, teamId)
  if (other.nameWithLetter.includes(restDayName)) return { kind: 'rest', round: match.roundNumber }
  return {
    kind: 'match',
    matchId: match.id,
    round: match.roundNumber,
    date: formatMatchDay(match.matchDate),
    time: match.kickoffTime ? formatKickoff(match.kickoffTime) : undefined,
    atHome,
    opponent: other.nameWithLetter,
    opponentPosition: opponentPosition ?? undefined,
    ...(round !== undefined && opponentPosition != null ? { opponentPositionRound: round } : {}),
    ...(liveIsOpen(match, undefined, now) ? { live: true } : {}),
  }
}
