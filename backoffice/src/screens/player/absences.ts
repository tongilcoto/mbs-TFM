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

const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

// Un día de una ausencia: «5 dic 2026». Del texto, sin pasar por la zona horaria. `withYear: false`, «5 dic».
export function formatAbsenceDay(date: string, withYear = true): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return withYear ? `${day} ${months[month - 1]} ${year}` : `${day} ${months[month - 1]}`
}

// Al dar de baja a un jugador de la plantilla, sus ausencias abiertas se dan de alta: sin ficha (R6), no tendrían por
// dónde cerrarse (decisión de R8.13). Con hoy; la que aún no ha empezado, con su día de inicio, que no se puede volver
// antes de empezar. Una que ya tiene la vuelta apuntada para más adelante (D-142) se queda con la suya.
export function closingOnLeave(absences: Absence[], today: string): { absence: Absence; returnDate: string }[] {
  return absences
    .filter((absence) => isOpen(absence, today) && !absence.actualReturnDate)
    .map((absence) => ({ absence, returnDate: absence.startDate > today ? absence.startDate : today }))
}

// ── La columna «Disponibilidad» de la Plantilla (plan R8, §3; DW-31, DW-32) ──

// Un bloque de la celda: su rótulo y una línea por ausencia. «NO DISPONIBLE» (rojo) con las en curso; «A PARTIR DEL 13
// DIC» (ámbar) con cada una que aún no ha empezado. Disponible y sin nada por venir, ninguno: la celda, vacía.
export interface AvailabilityBlock {
  tone: 'fallo' | 'aviso'
  label: string
  lines: { text: string; comment?: string }[]
}

// «Lesión · desde 5 dic · vuelve 6 ene», o «· sin fecha de vuelta». La vuelta real si está apuntada (D-142); si no, la
// prevista. El comentario, aparte, al final (D-141).
export function availabilityLine(absence: Absence): { text: string; comment?: string } {
  const back = absence.actualReturnDate ?? absence.expectedReturnDate
  const text = `${absenceNames[absence.type]} · desde ${formatAbsenceDay(absence.startDate, false)} · ${
    back ? `vuelve ${formatAbsenceDay(back, false)}` : 'sin fecha de vuelta'
  }`
  return absence.comment ? { text, comment: absence.comment } : { text }
}

export function availabilityOf(absences: Absence[], today: string): AvailabilityBlock[] {
  const byStart = [...absences].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const running = byStart.filter((absence) => absenceState(absence, today) === 'enCurso')
  const coming = byStart.filter((absence) => absenceState(absence, today) === 'porEmpezar')
  return [
    ...(running.length > 0 ? [{ tone: 'fallo' as const, label: 'NO DISPONIBLE', lines: running.map(availabilityLine) }] : []),
    ...coming.map((absence) => ({
      tone: 'aviso' as const,
      label: `A PARTIR DEL ${formatAbsenceDay(absence.startDate, false).toUpperCase()}`,
      lines: [availabilityLine(absence)],
    })),
  ]
}

// Las ausencias de una plantilla, repartidas por jugador.
export function absencesByPlayer(absences: Absence[]): Map<string, Absence[]> {
  const byPlayer = new Map<string, Absence[]>()
  for (const absence of absences) byPlayer.set(absence.playerId, [...(byPlayer.get(absence.playerId) ?? []), absence])
  return byPlayer
}

// ── El aviso en la convocatoria del acta (plan R8, §3; DW-29) ──

// Lo que lleva junto al nombre un jugador con una ausencia que cubre el día del partido: «Lesión desde 5 dic» (con dos,
// las dos), y lo que se deja elegido en «Apuntar como»: lesión o enfermedad, «Baja médica»; sanción, «Sancionado»;
// con dos, gana la sanción; «Otro motivo», nada.
export interface MatchNotice {
  text: string
  applyAs?: 'baja_medica' | 'sancionado'
}

export function matchNotices(absences: Absence[], matchDate: string): Map<string, MatchNotice> {
  const covering = [...absences]
    .filter((absence) => coversDay(absence, matchDate))
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
  const notices = new Map<string, MatchNotice>()
  for (const [playerId, own] of absencesByPlayer(covering)) {
    const text = own.map((absence) => `${absenceNames[absence.type]} desde ${formatAbsenceDay(absence.startDate, false)}`).join(' · ')
    const applyAs = own.some((absence) => absence.type === 'sancion')
      ? 'sancionado'
      : own.some((absence) => absence.type === 'lesion' || absence.type === 'enfermedad')
        ? 'baja_medica'
        : undefined
    notices.set(playerId, applyAs ? { text, applyAs } : { text })
  }
  return notices
}
