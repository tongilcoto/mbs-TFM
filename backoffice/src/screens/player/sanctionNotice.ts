// El aviso de sanción y lo que rellena «Apuntar sanción» (plan R10, decisiones 9 a 14; DW-44), sin pintar nada. Los
// avisos los calcula el servidor (`listSanctionNotices`, D-154, D-155); la web los dice y abre el formulario de
// ausencia (R8) con lo que traen.
import type { components } from '../../api/schema'
import type { AbsenceDraft } from './absenceForm'
import type { Absence } from './absences'
import { formatMatchDay } from '../../theme/format'
import { dayAfter } from './sanction'

export type SanctionNotice = components['schemas']['SanctionNoticeResponse']
type CardCheck = NonNullable<Absence['cardCheck']>

// «Le toca sanción: 1 partido (5.ª amarilla)», «… por doble amarilla», «… por roja directa».
export function noticeText(notice: SanctionNotice): string {
  if (notice.reason === 'doble_amarilla') return 'Le toca sanción por doble amarilla'
  if (notice.reason === 'roja_directa') return 'Le toca sanción por roja directa'
  const games = notice.proposedMatches === 1 ? '1 partido' : `${notice.proposedMatches} partidos`
  return notice.yellowNumber == null ? `Le toca sanción: ${games}` : `Le toca sanción: ${games} (${notice.yellowNumber}.ª amarilla)`
}

// En la ficha, de qué partido es: «Sáb 7 nov contra E.F. TRES CANTOS A»; sin fecha, solo el rival (decidido en
// R10.22: un jugador puede tener dos avisos). En el acta no hace falta, ya se está en ese partido.
export function noticeMatchText(notice: SanctionNotice): string {
  return notice.matchDate == null ? `contra ${notice.opponentName}` : `${formatMatchDay(notice.matchDate)} contra ${notice.opponentName}`
}

// El formulario, ya rellenado: «Sanción», desde el día siguiente al partido y ligado a la tarjeta. Los partidos
// (`proposedMatches`) van aparte: rellenan la vuelta prevista con el calendario (DW-28).
export function sanctionDraftOf(notice: SanctionNotice): AbsenceDraft {
  return {
    group: 'sancion',
    startDate: notice.matchDate == null ? undefined : dayAfter(notice.matchDate),
    comment: '',
    cardId: notice.cardId,
  }
}

// La sanción abierta del jugador (sin alta real, D-39), si la tiene: con ella no se puede abrir otra.
export function openSanctionOf(absences: Absence[]): Absence | undefined {
  return absences.find((absence) => absence.type === 'sancion' && absence.actualReturnDate == null)
}

// «16/11».
export function shortDay(day: string): string {
  const [, month, date] = day.split('-').map(Number) as [number, number, number]
  return `${date}/${month}`
}

// Decisión 13: la abierta se cierra con vuelta real el día del partido de la tarjeta nueva (jugó ese día).
export function closingText(open: Absence): string {
  return `Tiene una sanción abierta desde el ${shortDay(open.startDate)}: se cerrará con vuelta real el día de este partido.`
}

// Decisión 14: una abierta sin tarjeta (apuntada a mano) puede ser la de esta tarjeta.
export function askLinks(open: Absence | undefined): boolean {
  return open !== undefined && open.cardId == null
}

// El ⚠ de una sanción ligada que ya no cuadra (decisión 10): el club decide si la borra o la cambia.
export function cardCheckText(check: CardCheck | undefined): string | undefined {
  if (check === 'tarjeta_borrada') return 'La tarjeta que la provocó ya no está'
  if (check === 'ya_no_sanciona') return 'Con los tramos de ahora, esta tarjeta ya no lleva sanción'
  return undefined
}
