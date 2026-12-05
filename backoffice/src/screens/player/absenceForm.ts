// Lo que decide el formulario de apuntar y corregir una ausencia, sin pintar nada (plan R8, §3 y decisión 4f, DW-30).
// Arriba, «Baja | Sanción»; con «Baja», el motivo. Las fechas, como texto `AAAA-MM-DD` (LLD-B §9.7).
import type { components } from '../../api/schema'
import type { Absence, AbsenceType } from './absences'

type Season = components['schemas']['SeasonResponse']
export type AbsenceBody = components['schemas']['UpdateAbsenceRequest']

export type AbsenceGroup = 'baja' | 'sancion'
export type LeaveReason = Exclude<AbsenceType, 'sancion'>

export interface AbsenceDraft {
  group?: AbsenceGroup
  // Solo con «Baja».
  reason?: LeaveReason
  startDate?: string
  expectedReturnDate?: string
  actualReturnDate?: string
  comment: string
  // La tarjeta que provocó la sanción (D-154): la pone «Apuntar sanción», el club no la escribe. Corregir la
  // ausencia la conserva; si deja de ser una sanción, se va.
  cardId?: string
}

export type AbsenceField = 'group' | 'reason' | 'startDate' | 'expectedReturnDate' | 'actualReturnDate'
export type AbsenceProblems = Partial<Record<AbsenceField, string>>

// Los campos del formulario, con los nombres del servidor: un `INVALID_VALUE` de uno de ellos sale junto a él.
export const absenceFormFields: readonly string[] = ['type', 'startDate', 'expectedReturnDate', 'actualReturnDate', 'comment']

// Empieza en «Baja», con el motivo a la vista (decisión 4f; escenario de R8.3).
export function emptyAbsenceDraft(): AbsenceDraft {
  return { group: 'baja', comment: '' }
}

// Corregir abre el formulario con lo que tiene (§3).
export function absenceDraftOf(absence: Absence): AbsenceDraft {
  return {
    ...(absence.type === 'sancion' ? { group: 'sancion' } : { group: 'baja', reason: absence.type }),
    startDate: absence.startDate,
    expectedReturnDate: absence.expectedReturnDate ?? undefined,
    actualReturnDate: absence.actualReturnDate ?? undefined,
    comment: absence.comment ?? '',
    cardId: absence.cardId ?? undefined,
  }
}

// El tipo que se guarda: la sanción, o el motivo de la baja.
export function typeOf(draft: AbsenceDraft): AbsenceType | undefined {
  return draft.group === 'sancion' ? 'sancion' : draft.group === 'baja' ? draft.reason : undefined
}

// Lo que falla antes de enviar: lo obligatorio, «Desde» dentro de la temporada de la ficha (D-140, punto 4) y las
// vueltas no antes del inicio. Las vueltas pueden caer en la temporada siguiente.
export function absenceProblems(draft: AbsenceDraft, season: Pick<Season, 'startDate' | 'endDate' | 'label'>): AbsenceProblems {
  const problems: AbsenceProblems = {}
  if (!draft.group) problems.group = 'Elige baja o sanción'
  else if (draft.group === 'baja' && !draft.reason) problems.reason = 'Elige el motivo'
  const start = draft.startDate
  if (!start) problems.startDate = 'Este campo es obligatorio'
  else if (start < season.startDate || start > season.endDate) problems.startDate = `Tiene que ser de la temporada ${season.label}`
  if (start && draft.expectedReturnDate && draft.expectedReturnDate < start) {
    problems.expectedReturnDate = 'No puede ser antes de «Desde»'
  }
  if (start && draft.actualReturnDate && draft.actualReturnDate < start) {
    problems.actualReturnDate = 'No puede ser antes de «Desde»'
  }
  return problems
}

// La ausencia entera (D-139): lo que está vacío se manda vacío; también la tarjeta, que sin mandarla se pierde. El comentario, sin espacios por los lados.
export function absenceBody(draft: AbsenceDraft): AbsenceBody | undefined {
  const type = typeOf(draft)
  if (!type || !draft.startDate) return undefined
  const comment = draft.comment.trim()
  return {
    type,
    startDate: draft.startDate,
    expectedReturnDate: draft.expectedReturnDate ?? null,
    actualReturnDate: draft.actualReturnDate ?? null,
    comment: comment === '' ? null : comment,
    cardId: type === 'sancion' ? (draft.cardId ?? null) : null,
  }
}

// La segunda abierta del mismo tipo (D-39), dicha con su tipo.
const openNames: Record<AbsenceType, string> = {
  lesion: 'una lesión abierta',
  enfermedad: 'una enfermedad abierta',
  sancion: 'una sanción abierta',
  otro: 'una ausencia abierta por otro motivo',
}

export function alreadyOpenMessage(type: AbsenceType): string {
  return `Ya tiene ${openNames[type]}: dale de alta antes.`
}

// Un día del calendario y su texto, sin pasar por la zona horaria: el día que se ve es el que se guarda.
export function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function dateOf(day: string): Date {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, date)
}
