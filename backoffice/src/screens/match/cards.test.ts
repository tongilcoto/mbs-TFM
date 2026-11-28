import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { cardBody, cardDraftOf, cardName, cardProblems, cardRows, emptyCardDraft, kindOf } from './cards'

// Las tarjetas del acta (plan R7, decisión 5e; R7.3, P5; D-45, D-137; decisión 1 de R7.17).

type Player = components['schemas']['PlayerResponse']
type Card = components['schemas']['CardResponse']

function card(fields: Partial<Card> = {}): Card {
  return { id: 'c', playerId: 'p1', matchId: 'm', teamId: 't', type: 'amarilla', isSecondYellow: false, comment: null, fromReport: false, createdAt: 'x', updatedAt: 'x', ...fields } as Card
}

const players = new Map([['p1', { id: 'p1', fullName: 'LUIS PÉREZ' } as Player]])

describe('las tres tarjetas (5e)', () => {
  test('«Amarilla», «Roja directa» y «Segunda amarilla», que es una roja (D-45)', () => {
    expect(cardName({ type: 'amarilla', isSecondYellow: false })).toBe('Amarilla')
    expect(cardName({ type: 'roja', isSecondYellow: false })).toBe('Roja directa')
    expect(cardName({ type: 'roja', isSecondYellow: true })).toBe('Segunda amarilla')
    expect(kindOf({ type: 'roja', isSecondYellow: true })).toBe('segunda_amarilla')
  })

  test('la fila: el minuto, el jugador, la tarjeta y si es de la Federación', () => {
    expect(cardRows([card({ minute: 60, comment: 'protestar', fromReport: true })], players)[0]).toEqual({
      id: 'c',
      minute: "60'",
      player: 'Luis Pérez',
      kind: 'amarilla',
      card: 'Amarilla',
      comment: 'protestar',
      fromReport: true,
    })
    expect(cardRows([card()], players)[0]?.minute).toBe('—')
  })
})

describe('el formulario', () => {
  test('lo obligatorio: el jugador y la tarjeta (R7.3, P5)', () => {
    expect(cardProblems(emptyCardDraft())).toEqual({ player: 'Elige el jugador', kind: 'Elige la tarjeta' })
    expect(cardProblems({ ...emptyCardDraft(), playerId: 'p1', kind: 'amarilla' })).toEqual({})
  })

  test('la tarjeta entera: la segunda amarilla va como roja; lo vacío, `null` (R7.17)', () => {
    expect(cardBody('segunda_amarilla', '  ', null)).toEqual({ type: 'roja', isSecondYellow: true, minute: null, comment: null })
    expect(cardBody('amarilla', ' falta táctica ', 30)).toEqual({ type: 'amarilla', isSecondYellow: false, minute: 30, comment: 'falta táctica' })
  })

  test('una tarjeta guardada vuelve al formulario como estaba', () => {
    expect(cardDraftOf(card({ type: 'roja', minute: 70, comment: 'x' }))).toEqual({ playerId: 'p1', kind: 'roja_directa', minute: '70', comment: 'x' })
  })
})
