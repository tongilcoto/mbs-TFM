// Lo que deciden los goles del acta sin pintar nada (plan R7, decisiones 5d y 7; R7.3, P5 y P6; D-52, D-131,
// D-135, D-137). La tabla, y el formulario del gol: qué pregunta según lo elegido, qué queda fijo en un gol de la
// Federación y el gol entero que se manda al guardar (decisión 1 de R7.17).
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { namesOf, optionsOf } from '../../theme/names'
import type { LineupRow } from './lineup'

type Match = components['schemas']['MatchResponse']
type Player = components['schemas']['PlayerResponse']
type Goal = components['schemas']['GoalResponse']
type PlayType = components['schemas']['GoalPlayType']
type Zone = components['schemas']['GoalZone']
type Side = components['schemas']['GoalSide']
type BodyPart = components['schemas']['GoalBodyPart']
export type GoalBody = components['schemas']['UpdateGoalRequest']

const playTypeNames = namesOf('GoalPlayType')
const zoneNames = namesOf('GoalZone')
const sideNames = namesOf('GoalSide')
const bodyPartNames = namesOf('GoalBodyPart')

// ── La tabla ──

export interface GoalRow {
  id: string
  minute: string
  // El nombre del equipo que marca.
  team: string
  // El goleador, o una raya si no se apuntó; «Jugador rival» si lo metió uno del rival. En propia puerta, el que la
  // mete (D-52).
  scorer: string
  // El tipo, o «Sin elegir»: el gol normal de la Federación llega sin tipo (D-131).
  playType: string
  // La asistencia, la zona, los dos lados y la parte del cuerpo, o una raya.
  breakdown: string
  comment?: string
  // Uno de la Federación no se borra (D-137).
  fromReport: boolean
}

export function goalRows(goals: Goal[], match: Match, players: Map<string, Player>): GoalRow[] {
  const sideOf = (teamId: string) => (match.home.teamId === teamId ? match.home : match.away)
  const nameOf = (id: string | null | undefined) => {
    const player = id ? players.get(id) : undefined
    return player ? shownName(player.fullName) : undefined
  }
  return goals.map((goal) => {
    const club = scorerIsClub(
      { scoringTeamId: goal.scoringTeamId, ownGoal: goal.playType === 'en_propia_puerta' },
      (teamId) => sideOf(teamId).isOwn,
    )
    return {
      id: goal.id,
      minute: goal.minute == null ? '—' : `${goal.minute}'`,
      team: sideOf(goal.scoringTeamId).nameWithLetter,
      // Sin goleador: si el que lo mete es del rival (su gol, o uno en propia puerta de un rival), «Jugador rival»;
      // si es del club (también el que se mete en propia puerta), una raya (D-52).
      scorer: nameOf(goal.scorerPlayerId) ?? (club ? '—' : 'Jugador rival'),
      playType: goal.playType ? playTypeNames[goal.playType] : 'Sin elegir',
      breakdown: breakdownOf(goal, nameOf(goal.assistPlayerId)) || '—',
      comment: goal.comment ?? undefined,
      fromReport: goal.fromReport,
    }
  })
}

// «Asistencia de Luis Pérez · Área pequeña · Ataque por la derecha · Remate desde el centro · Cabeza».
function breakdownOf(goal: Goal, assist: string | undefined): string {
  const side = (value: Side | null | undefined, words: string) => (value ? `${words} ${sideNames[value].toLowerCase()}` : undefined)
  const sideWord = (value: Side | null | undefined) => (value === 'centro' ? 'el' : 'la')
  return [
    goal.assisted ? (assist ? `Asistencia de ${assist}` : 'Con asistencia') : undefined,
    goal.zone ? zoneNames[goal.zone] : undefined,
    side(goal.attackSide, `Ataque por ${sideWord(goal.attackSide)}`),
    side(goal.shotSide, `Remate desde ${sideWord(goal.shotSide)}`),
    goal.bodyPart ? bodyPartNames[goal.bodyPart] : undefined,
  ]
    .filter(Boolean)
    .join(' · ')
}

// ── El formulario ──

// Lo que hay en el formulario. El tipo nunca es «en propia puerta»: eso lo dice la casilla, a la izquierda del
// goleador, porque cambia de qué equipo es (decisión 5d).
export interface GoalDraft {
  scoringTeamId: string
  ownGoal: boolean
  scorerPlayerId: string | null
  minute: string
  playType: Exclude<PlayType, 'en_propia_puerta'> | null
  assisted: boolean
  assistPlayerId: string | null
  zone: Zone | null
  attackSide: Side | null
  shotSide: Side | null
  bodyPart: BodyPart | null
  comment: string
}

// Un gol nuevo: lo único obligatorio es el equipo que marca, que empieza siendo el de la página (R7.3, P5).
export function emptyDraft(teamId: string): GoalDraft {
  return {
    scoringTeamId: teamId,
    ownGoal: false,
    scorerPlayerId: null,
    minute: '',
    playType: null,
    assisted: false,
    assistPlayerId: null,
    zone: null,
    attackSide: null,
    shotSide: null,
    bodyPart: null,
    comment: '',
  }
}

export function draftOf(goal: Goal): GoalDraft {
  const ownGoal = goal.playType === 'en_propia_puerta'
  return {
    scoringTeamId: goal.scoringTeamId,
    ownGoal,
    scorerPlayerId: goal.scorerPlayerId ?? null,
    minute: goal.minute == null ? '' : String(goal.minute),
    playType: ownGoal || goal.playType == null ? null : (goal.playType as GoalDraft['playType']),
    assisted: goal.assisted,
    assistPlayerId: goal.assistPlayerId ?? null,
    zone: goal.zone ?? null,
    attackSide: goal.attackSide ?? null,
    shotSide: goal.shotSide ?? null,
    bodyPart: goal.bodyPart ?? null,
    comment: goal.comment ?? '',
  }
}

// El goleador es del club si marca el club, o si mete en propia puerta uno del club un gol del rival (D-52).
export function scorerIsClub(draft: Pick<GoalDraft, 'scoringTeamId' | 'ownGoal'>, isOwnTeam: (teamId: string) => boolean): boolean {
  return isOwnTeam(draft.scoringTeamId) !== draft.ownGoal
}

// Qué pregunta el formulario y qué queda fijo. `fromReport`, el gol que se completa si es de la Federación: de él
// queda fijo el equipo, el goleador, la propia puerta, el minuto y si fue penalti (5d; D-135, punto 6).
export interface GoalFormShape {
  // Sin goleador que elegir: lo mete uno del rival y el campo dice «Jugador rival».
  rivalScorer: boolean
  asksPlayType: boolean
  // El tipo, sin «Penalti» si la Federación dice que no lo fue; o fijo en «Penalti» si lo fue.
  playTypeOptions: { value: Exclude<PlayType, 'en_propia_puerta'>; label: string }[]
  // «La Federación solo dice que no fue penalti: elige cuál de los otros».
  federationNote: boolean
  asksAssist: boolean
  // De quién, solo en los goles del club: el asistente de un gol del rival es del rival.
  asksAssistPlayer: boolean
  // En un penalti, sin «Fuera del área» y sin lado del remate (D-135, punto 5).
  zoneOptions: { value: Zone; label: string }[]
  asksShotSide: boolean
  locked: { team: boolean; scorer: boolean; ownGoal: boolean; minute: boolean; playType: boolean }
}

const allPlayTypes = optionsOf('GoalPlayType').filter((option) => option.value !== 'en_propia_puerta') as GoalFormShape['playTypeOptions']
const allZones = optionsOf('GoalZone')

export function formShape(draft: GoalDraft, isOwnTeam: (teamId: string) => boolean, fromReport?: Goal): GoalFormShape {
  const penalti = draft.playType === 'penalti'
  const reportPenalti = fromReport?.playType === 'penalti'
  return {
    rivalScorer: !scorerIsClub(draft, isOwnTeam),
    asksPlayType: !draft.ownGoal,
    playTypeOptions: fromReport && !reportPenalti ? allPlayTypes.filter((option) => option.value !== 'penalti') : allPlayTypes,
    federationNote: fromReport !== undefined && !reportPenalti && !draft.ownGoal,
    asksAssist: !draft.ownGoal,
    asksAssistPlayer: !draft.ownGoal && draft.assisted && isOwnTeam(draft.scoringTeamId),
    zoneOptions: penalti ? allZones.filter((option) => option.value !== 'fuera_area') : allZones,
    asksShotSide: !penalti,
    locked: {
      team: fromReport !== undefined,
      scorer: fromReport !== undefined,
      ownGoal: fromReport !== undefined,
      minute: fromReport !== undefined,
      playType: reportPenalti,
    },
  }
}

// Lo que el formulario deja de preguntar, vacío: así no se guarda lo que ya no se ve.
export function tidy(draft: GoalDraft, isOwnTeam: (teamId: string) => boolean): GoalDraft {
  const shape = formShape(draft, isOwnTeam)
  return {
    ...draft,
    scorerPlayerId: shape.rivalScorer ? null : draft.scorerPlayerId,
    playType: shape.asksPlayType ? draft.playType : null,
    assisted: shape.asksAssist && draft.assisted,
    assistPlayerId: shape.asksAssistPlayer ? draft.assistPlayerId : null,
    zone: draft.zone && shape.zoneOptions.some((option) => option.value === draft.zone) ? draft.zone : null,
    shotSide: shape.asksShotSide ? draft.shotSide : null,
  }
}

// El minuto de un gol o de una tarjeta: vacío (no se apuntó) o de 0 a 120, que cubre la prórroga.
export function readMatchMinute(text: string): { ok: true; minute: number | null } | { ok: false; reason: string } {
  const value = text.trim()
  if (value === '') return { ok: true, minute: null }
  const minute = Number(value)
  if (!/^\d+$/.test(value) || minute > 120) return { ok: false, reason: 'El minuto va de 0 a 120' }
  return { ok: true, minute }
}

// El gol entero (decisión 1 de R7.17): lo que no se ve o está vacío, `null`.
export function goalBody(draft: GoalDraft, minute: number | null): GoalBody {
  const comment = draft.comment.trim()
  return {
    scorerPlayerId: draft.scorerPlayerId,
    assistPlayerId: draft.assistPlayerId,
    assisted: draft.assisted,
    minute,
    zone: draft.zone,
    attackSide: draft.attackSide,
    shotSide: draft.shotSide,
    bodyPart: draft.bodyPart,
    playType: draft.ownGoal ? 'en_propia_puerta' : draft.playType,
    comment: comment === '' ? null : comment,
  }
}

// En el alta, sin los vacíos: el gol nuevo no tiene nada que quitar, y el alta no admite `null` en el desglose.
export function creation(body: GoalBody): Omit<components['schemas']['CreateGoalRequest'], 'matchId' | 'scoringTeamId'> {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== null)) as Omit<
    components['schemas']['CreateGoalRequest'],
    'matchId' | 'scoringTeamId'
  >
}

// La lista del goleador y del asistente: la convocatoria de la página entera, en su orden, también los no
// convocados (R7.3, P6). Con el dorsal delante, si lo tiene.
export function playerOptions(rows: LineupRow[]): { value: string; label: string }[] {
  return rows.map((row) => ({ value: row.playerId, label: row.shirtNumber === '—' ? row.name : `${row.shirtNumber} · ${row.name}` }))
}
