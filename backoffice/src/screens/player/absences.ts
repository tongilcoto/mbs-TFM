// Las reglas de fechas de las ausencias (plan R8, §3), para la ficha del jugador, la Plantilla y el acta. Las fechas
// son días sin hora, `AAAA-MM-DD`, y se comparan como texto; «hoy» es el día de Madrid, sea cual sea la zona de quien
// mira (LLD-B §9.7).
import type { components } from '../../api/schema'
import { namesOf } from '../../theme/names'

export type Absence = components['schemas']['AbsenceResponse']
export type AbsenceType = components['schemas']['AbsenceType']

export const absenceNames = namesOf('AbsenceType')

// El día de hoy en Madrid, «2026-11-29». `now`, para las pruebas.
export function madridToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

type Dates = Pick<Absence, 'startDate' | 'actualReturnDate'>

// En curso, si su inicio ya llegó y no tiene vuelta, o la tiene y aún no ha llegado (D-38, D-142); por empezar, si
// su inicio es posterior a hoy; cerrada, si su vuelta es hoy o antes. La vuelta prevista no cuenta.
export type AbsenceState = 'enCurso' | 'porEmpezar' | 'cerrada'

export function absenceState(absence: Dates, today: string): AbsenceState {
  if (absence.actualReturnDate && absence.actualReturnDate <= today) return 'cerrada'
  if (absence.startDate > today) return 'porEmpezar'
  return 'enCurso'
}

// Abiertas son las en curso y las que aún no han empezado: las que se pueden dar de alta.
export function isOpen(absence: Dates, today: string): boolean {
  return absenceState(absence, today) !== 'cerrada'
}

// Si cubre el día de un partido: empieza ese día o antes, y su vuelta, si la tiene, es posterior a ese día. La vuelta
// prevista no cuenta: quien vuelve antes se da de alta.
export function coversDay(absence: Dates, day: string): boolean {
  if (absence.startDate > day) return false
  return !absence.actualReturnDate || absence.actualReturnDate > day
}

// El orden de la ficha: primero las abiertas, después las cerradas; dentro de cada grupo, de la más reciente a la más
// antigua por su inicio.
export function sheetOrder<T extends Dates>(absences: T[], today: string): T[] {
  const open = (a: T) => (isOpen(a, today) ? 0 : 1)
  return [...absences].sort((a, b) => open(a) - open(b) || b.startDate.localeCompare(a.startDate))
}

// Lo que pone en la columna «Vuelta» de la ficha: «EN CURSO» (y debajo la vuelta si ya está apuntada), «EMPIEZA EL
// 13 DIC», o la fecha de la vuelta.
export type ReturnCell =
  | { kind: 'enCurso'; returnDate?: string }
  | { kind: 'porEmpezar'; startDate: string }
  | { kind: 'cerrada'; returnDate: string }

export function returnCell(absence: Dates, today: string): ReturnCell {
  const state = absenceState(absence, today)
  if (state === 'cerrada') return { kind: 'cerrada', returnDate: absence.actualReturnDate! }
  if (state === 'porEmpezar') return { kind: 'porEmpezar', startDate: absence.startDate }
  return absence.actualReturnDate ? { kind: 'enCurso', returnDate: absence.actualReturnDate } : { kind: 'enCurso' }
}

const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

// Un día de una ausencia: «5 dic 2026». Del texto, sin pasar por la zona horaria. `withYear: false`, «5 dic».
export function formatAbsenceDay(date: string, withYear = true): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return withYear ? `${day} ${months[month - 1]} ${year}` : `${day} ${months[month - 1]}`
}
