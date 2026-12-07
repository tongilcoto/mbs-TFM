// Lo que decide la convocatoria del acta sin pintar nada (plan R7, decisiones 3, 5a a 5c y 12; D-132, D-134).
// Cada fila es un jugador de la plantilla o un refuerzo apuntado; qué se puede hacer con ella depende de su estado y
// de si ha llegado la hora de comienzo.
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { namesOf } from '../../theme/names'

type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type AppearanceStatus = components['schemas']['AppearanceStatus']
type ReportLineupEntry = components['schemas']['ReportLineupEntry']
type PlayerPosition = components['schemas']['PlayerPosition']

// «Convocado» antes de la hora y «Convocado sin minutos» después son el mismo estado guardado (D-132); `none` es no
// tener fila, «No convocado» (D-134).
export type LineupState = 'none' | 'convocado' | 'jugado' | 'baja_medica' | 'sancionado'

// Lo que se elige en «Apuntar como» (decisión 5a).
export type ApplyAs = 'baja_medica' | 'sancionado'

export interface LineupRow {
  playerId: string
  name: string
  // El del acta o, sin acta, el de la plantilla (decisión 2); sin ninguno, una raya.
  shirtNumber: string
  state: LineupState
  label: string
  minutes?: number
  // Su fila guardada; sin ella, «No convocado».
  appearanceId?: string
  // Un jugador de otro equipo del club, con el nombre de su equipo (decisión 3).
  reinforcement?: string
  // Con el acta cargada, si ya no es como la trajo (D-134, punto 4): lo dice el servidor.
  changed: boolean
  // Cómo lo trajo el acta cargada, o nada (enmienda a D-134, R7.16): lo que no se le puede quitar.
  fromReport?: LineupState
  // La demarcación, con su nombre; sin ella, una raya (DW-57).
  position: string
  // Titular (D-170), y si lo trajo así el acta, que no se le quita (DW-56).
  starter: boolean
  reportStarter: boolean
}

const positionNames = namesOf('PlayerPosition')

const stateNames: Record<Exclude<LineupState, 'convocado'>, string> = {
  none: 'No convocado',
  jugado: 'Jugado',
  baja_medica: 'Baja médica',
  sancionado: 'Sancionado',
}

export function stateOf(status: AppearanceStatus | undefined): LineupState {
  if (status === undefined) return 'none'
  return status === 'convocado_sin_minutos' ? 'convocado' : status
}

export function stateLabel(state: LineupState, started: boolean): string {
  if (state === 'convocado') return started ? 'Convocado sin minutos' : 'Convocado'
  return stateNames[state]
}

// La plantilla entera y los refuerzos apuntados, por dorsal y, sin dorsal, por nombre (decisión 5a). Solo las filas
// del equipo de la página. `teamNames`, el nombre de cada equipo del club, para los refuerzos.
export function lineupRows(input: {
  roster: Player[]
  appearances: Appearance[]
  removedFromReport: ReportLineupEntry[]
  teamId: string
  players: Map<string, Player>
  teamNames: Map<string, string>
  started: boolean
}): LineupRow[] {
  const own = input.appearances.filter((appearance) => appearance.teamId === input.teamId)
  const byPlayer = new Map(own.map((appearance) => [appearance.playerId, appearance]))
  const removed = new Set(input.removedFromReport.filter((entry) => entry.teamId === input.teamId).map((entry) => entry.playerId))
  const inRoster = new Set(input.roster.map((player) => player.id))
  const entries = [
    ...input.roster.map((player) => ({ playerId: player.id, player, reinforcement: false })),
    ...own
      .filter((appearance) => !inRoster.has(appearance.playerId))
      .map((appearance) => ({ playerId: appearance.playerId, player: input.players.get(appearance.playerId), reinforcement: true })),
  ]
  const rows = entries.map(({ playerId, player, reinforcement }) => {
    const appearance = byPlayer.get(playerId)
    const number = appearance?.shirtNumber ?? player?.shirtNumber ?? undefined
    const state = stateOf(appearance?.status)
    return {
      number,
      row: {
        playerId,
        name: player ? shownName(player.fullName) : '—',
        shirtNumber: number == null ? '—' : String(number),
        state,
        label: stateLabel(state, input.started),
        minutes: appearance?.minutes ?? undefined,
        appearanceId: appearance?.id,
        reinforcement: reinforcement ? (player ? (input.teamNames.get(player.teamId) ?? 'Otro equipo') : 'Otro equipo') : undefined,
        changed: appearance ? appearance.changedFromReport : removed.has(playerId),
        fromReport: appearance?.reportStatus == null ? undefined : stateOf(appearance.reportStatus as AppearanceStatus),
        position: player?.position ? positionNames[player.position as PlayerPosition] : '—',
        starter: appearance?.status === 'jugado' && appearance.starter === true,
        reportStarter: appearance?.reportStarter === true,
      } satisfies LineupRow,
    }
  })
  return rows
    .sort((a, b) => (a.number ?? 1000) - (b.number ?? 1000) || a.row.name.localeCompare(b.row.name, 'es'))
    .map(({ row }) => row)
}

// ── Qué se puede hacer con cada fila (decisiones 5a y 5b) ──

export interface RowActions {
  // La casilla, para las acciones en bloque.
  check: boolean
  // «Apuntar como»: «Baja médica» y «Sancionado».
  applyAs: boolean
  played: boolean
  cancel: boolean
  // La caja de minutos.
  minutes: boolean
}

const nothing: RowActions = { check: false, applyAs: false, played: false, cancel: false, minutes: false }

// `fromReport`, cómo lo trajo el acta cargada: **lo del acta no se quita, se completa** (enmienda a D-134, R7.16).
// Sin «Anular» el que el acta trajo convocado, ni el «Jugado» que trajo el acta; el suplente del acta pasado a
// «Jugado», sí, que vuelve a como lo trajo.
export function rowActions(state: LineupState, started: boolean, editable: boolean, fromReport?: LineupState): RowActions {
  if (!editable) return nothing
  const cancel = fromReport === undefined || (state === 'jugado' && fromReport === 'convocado')
  switch (state) {
    case 'none':
      return { ...nothing, check: true, applyAs: true }
    case 'convocado':
      return started ? { ...nothing, check: true, played: true, cancel } : { ...nothing, cancel }
    case 'jugado':
      return { ...nothing, cancel, minutes: true }
    default:
      return { ...nothing, cancel }
  }
}

// Lo que guarda «Apuntar» para un marcado: lo elegido en «Apuntar como», o convocado.
export function statusToApply(choice: ApplyAs | undefined): AppearanceStatus {
  return choice ?? 'convocado_sin_minutos'
}

// A quién toca cada botón en bloque: «Apuntar», a los marcados sin convocar; «Ha jugado», a los marcados
// convocados (desde la hora).
export function bulkTargets(rows: LineupRow[], checked: Set<string>): { apply: LineupRow[]; played: LineupRow[] } {
  const marked = rows.filter((row) => checked.has(row.playerId))
  return { apply: marked.filter((row) => row.state === 'none'), played: marked.filter((row) => row.state === 'convocado') }
}

// La cabecera: «5 convocados · 2 de baja o sancionados · 11 sin convocar». Los «Jugado» cuentan como convocados.
export function lineupCounts(rows: LineupRow[]): { called: number; out: number; none: number } {
  const count = (states: LineupState[]) => rows.filter((row) => states.includes(row.state)).length
  return { called: count(['convocado', 'jugado']), out: count(['baja_medica', 'sancionado']), none: count(['none']) }
}

export function countsText(counts: { called: number; out: number; none: number }): string {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  return [
    plural(counts.called, 'convocado', 'convocados'),
    `${counts.out} de baja o ${counts.out === 1 ? 'sancionado' : 'sancionados'}`,
    `${counts.none} sin convocar`,
  ].join(' · ')
}

// ── Los minutos (decisión 5b; R7.3, P9) ──

// Lo escrito en la caja: vacío (jugó, no se sabe cuánto), un número de 1 a 120, o un error.
export function readMinutes(text: string): { ok: true; minutes?: number } | { ok: false; reason: string } {
  const value = text.trim()
  if (value === '') return { ok: true }
  if (!/^\d+$/.test(value)) return { ok: false, reason: 'Los minutos van de 1 a 120' }
  const minutes = Number(value)
  if (minutes < 1 || minutes > 120) return { ok: false, reason: 'Los minutos van de 1 a 120' }
  return { ok: true, minutes }
}

// ── El buscador de refuerzos (decisión 3) ──

// Sin tildes, diéresis ni mayúsculas, y la eñe como «n», como el buscador de perfiles (R6.7).
export function folded(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

// Cada palabra escrita, el comienzo de una palabra del nombre (R6.7). Sin nada escrito, nadie. Lo escrito se parte
// igual que el nombre, también por guiones y apóstrofos: «garcía-patiño» son «garcia» y «patino», como en el nombre.
const wordsOf = (text: string) => folded(text).split(/[\s'-]+/).filter(Boolean)

export function matchesSearch(fullName: string, typed: string): boolean {
  const words = wordsOf(typed)
  if (words.length === 0) return false
  const nameWords = wordsOf(fullName)
  return words.every((word) => nameWords.some((nameWord) => nameWord.startsWith(word)))
}
