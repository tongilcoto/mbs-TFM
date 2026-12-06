import { describe, expect, test } from 'vitest'
import type { Absence } from './absences'
import { askLinks, cardCheckText, closingText, noticeMatchText, noticeText, openSanctionOf, type SanctionNotice, sanctionDraftOf } from './sanctionNotice'

// El aviso de sanción y lo que rellena «Apuntar sanción» (plan R10, decisiones 9 a 14; DW-44).

const notice = (fields: Partial<SanctionNotice> = {}): SanctionNotice => ({
  cardId: 'tarjeta', playerId: 'p1', matchId: 'm1', matchDate: '2026-12-06', opponentName: 'Rival',
  reason: 'acumulacion_amarillas', yellowNumber: 5, proposedMatches: 1, ...fields,
})
const absence = (fields: Partial<Absence>): Absence => ({
  id: 'a', playerId: 'p1', type: 'sancion', startDate: '2026-11-16', expectedReturnDate: null, actualReturnDate: null,
  comment: null, cardId: null, isActive: true, createdAt: 'x', updatedAt: 'x', ...fields,
})

describe('lo que dice el aviso', () => {
  test.each([
    [notice(), 'Le toca sanción: 1 partido (5.ª amarilla)'],
    [notice({ yellowNumber: 25, proposedMatches: 2 }), 'Le toca sanción: 2 partidos (25.ª amarilla)'],
    [notice({ reason: 'doble_amarilla', yellowNumber: null }), 'Le toca sanción por doble amarilla'],
    [notice({ reason: 'roja_directa', yellowNumber: null }), 'Le toca sanción por roja directa'],
  ])('%#: %s', (given, text) => {
    expect(noticeText(given)).toBe(text)
  })
})

describe('de qué partido es, en la ficha', () => {
  test('su día y su rival; sin día, solo el rival', () => {
    expect(noticeMatchText(notice({ matchDate: '2026-11-07' }))).toBe('Sáb 7 nov contra Rival')
    expect(noticeMatchText(notice({ matchDate: null }))).toBe('contra Rival')
  })
})

describe('el formulario rellenado', () => {
  test('«Sanción», desde el día siguiente al partido, ligada a la tarjeta', () => {
    expect(sanctionDraftOf(notice({ matchDate: '2026-12-31' }))).toEqual({ group: 'sancion', startDate: '2027-01-01', comment: '', cardId: 'tarjeta' })
  })

  test('sin el día del partido, «Desde» vacía', () => {
    expect(sanctionDraftOf(notice({ matchDate: null })).startDate).toBeUndefined()
  })
})

describe('la sanción abierta (decisiones 13 y 14)', () => {
  test('la que no tiene vuelta real; las bajas y las cerradas no cuentan', () => {
    const open = absence({ id: 'abierta' })
    expect(openSanctionOf([absence({ type: 'lesion' }), absence({ actualReturnDate: '2026-11-30' }), open])).toBe(open)
    expect(openSanctionOf([absence({ type: 'lesion' })])).toBeUndefined()
  })

  test('se pregunta solo si no tiene tarjeta', () => {
    expect(askLinks(absence({}))).toBe(true)
    expect(askLinks(absence({ cardId: 'otra' }))).toBe(false)
    expect(askLinks(undefined)).toBe(false)
  })

  test('el aviso de que se cerrará', () => {
    expect(closingText(absence({}))).toBe('Tiene una sanción abierta desde el 16/11: se cerrará con vuelta real el día de este partido.')
  })
})

describe('el ⚠ de una sanción que ya no cuadra (decisión 10)', () => {
  test.each([
    ['vigente', undefined],
    [undefined, undefined],
    ['tarjeta_borrada', 'La tarjeta que la provocó ya no está'],
    ['ya_no_sanciona', 'Con los tramos de ahora, esta tarjeta ya no lleva sanción'],
  ] as const)('%s', (check, text) => {
    expect(cardCheckText(check)).toBe(text)
  })
})
