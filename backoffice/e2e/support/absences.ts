// Las ausencias de los escenarios (plan R8): se apuntan por la API (`createAbsence`), como lo haría el club desde la
// ficha, salvo en los escenarios que prueban el formulario. Las fechas son días sin hora, `AAAA-MM-DD`, y se cuentan
// desde hoy en Madrid, como la web (LLD-B §9.7). Lo que se compara en los `Then` se lee de aquí.
import { expectApi } from './club-api.ts'
import type { ScenarioClub } from './clubs.ts'
import type { ScenarioPlayer } from './players.ts'

export type AbsenceType = 'lesion' | 'enfermedad' | 'sancion' | 'otro'
/** Como la escribe la web (el catálogo, `x-enum-names`). */
export const absenceNames: Record<AbsenceType, string> = {
  lesion: 'Lesión',
  enfermedad: 'Enfermedad',
  sancion: 'Sanción',
  otro: 'Otro motivo',
}

/** Una ausencia del escenario, como la guarda el servidor. */
export interface ScenarioAbsence {
  id: string
  playerId: string
  type: AbsenceType
  startDate: string
  expectedReturnDate?: string | null
  actualReturnDate?: string | null
  comment?: string | null
}

/** Lo que el escenario ha apuntado por la API o escrito en el formulario, para comparar en los `Then`. */
export interface AbsenceNotes {
  /** Las apuntadas por la API, en orden. */
  all: ScenarioAbsence[]
  /** La ausencia de la que habla el escenario («la fila de la ausencia»): la apuntada, o la escrita en el formulario. */
  absence?: Omit<ScenarioAbsence, 'id' | 'playerId'> & { id?: string }
  /** Un día puesto en un diálogo («ese día»). */
  day?: string
  /** Los días de los partidos del equipo, para los partidos de sanción. */
  ownMatchDays?: string[]
}

/** Hoy en Madrid, `2026-11-29`. */
export function today(now = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** El día que está `days` días después (o antes, con un número negativo), del texto y sin pasar por la zona horaria. */
export function plusDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10)
}

/** Apunta una ausencia por la API. */
export async function addAbsence(
  club: ScenarioClub,
  player: ScenarioPlayer,
  fields: Omit<ScenarioAbsence, 'id' | 'playerId'>,
): Promise<ScenarioAbsence> {
  const created = await expectApi<ScenarioAbsence>(club, 'POST', '/absences', { playerId: player.id, ...fields }, 201)
  return { ...fields, ...created }
}

/** Las ausencias de un jugador, como las da la API. */
export function absencesOf(club: ScenarioClub, player: ScenarioPlayer): Promise<ScenarioAbsence[]> {
  return expectApi<ScenarioAbsence[]>(club, 'GET', `/absences?playerId=${player.id}`, undefined, 200)
}

// ── Cómo lo enseña la web ────────────────────────────────────────────────────────────────────────────────────

const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

/** Un día en la tabla de la ficha: «5 dic 2026»; sin el año, «5 dic». */
export function shownDay(day: string, withYear = true): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return withYear ? `${date} ${months[month - 1]} ${year}` : `${date} ${months[month - 1]}`
}

/** Un día como se escribe en el calendario del formulario: `05/12/2026`. */
export function typedDay(day: string): string {
  const [year, month, date] = day.split('-')
  return `${date}/${month}/${year}`
}
