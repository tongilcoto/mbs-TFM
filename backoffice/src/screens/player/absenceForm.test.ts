import { describe, expect, test } from 'vitest'
import {
  absenceBody,
  absenceDraftOf,
  absenceProblems,
  alreadyOpenMessage,
  dateOf,
  dayOf,
  emptyAbsenceDraft,
  typeOf,
} from './absenceForm'

// El formulario de apuntar y corregir una ausencia (plan R8, §3 y decisión 4f), sin pintar nada.

const SEASON = { startDate: '2026-07-01', endDate: '2027-06-30', label: '2026/27' }

function absence(fields: Record<string, unknown> = {}) {
  return { id: 'a', playerId: 'p', type: 'lesion', startDate: '2026-12-01', isActive: true, createdAt: 'x', updatedAt: 'x', ...fields } as never
}

describe('«Baja | Sanción» y el motivo', () => {
  test('con «Baja», el tipo es el motivo; con «Sanción», la sanción', () => {
    expect(typeOf({ group: 'baja', reason: 'enfermedad', comment: '' })).toBe('enfermedad')
    expect(typeOf({ group: 'sancion', reason: 'lesion', comment: '' })).toBe('sancion')
    expect(typeOf({ group: 'baja', comment: '' })).toBeUndefined()
  })

  test('corregir abre con lo que tiene: una lesión es una baja por lesión', () => {
    expect(absenceDraftOf(absence({ expectedReturnDate: '2027-01-06', comment: 'Tobillo' }))).toEqual({
      group: 'baja',
      reason: 'lesion',
      startDate: '2026-12-01',
      expectedReturnDate: '2027-01-06',
      actualReturnDate: undefined,
      comment: 'Tobillo',
      cardId: undefined,
    })
  })

  test('y una sanción, sin motivo', () => {
    const draft = absenceDraftOf(absence({ type: 'sancion' }))
    expect(draft.group).toBe('sancion')
    expect(draft.reason).toBeUndefined()
  })
})

describe('lo que falla antes de enviar', () => {
  test('empieza en «Baja»: sin tocar nada, falta el motivo y «Desde»', () => {
    expect(emptyAbsenceDraft().group).toBe('baja')
    expect(absenceProblems(emptyAbsenceDraft(), SEASON)).toEqual({
      reason: 'Elige el motivo',
      startDate: 'Este campo es obligatorio',
    })
  })

  test('sin baja ni sanción, lo dice', () => {
    expect(absenceProblems({ comment: '' }, SEASON).group).toBe('Elige baja o sanción')
  })

  test('una baja sin motivo', () => {
    expect(absenceProblems({ group: 'baja', startDate: '2026-12-01', comment: '' }, SEASON)).toEqual({ reason: 'Elige el motivo' })
  })

  test('«Desde» fuera de la temporada de la ficha (D-140, punto 4); sus dos extremos valen', () => {
    const at = (startDate: string) => absenceProblems({ group: 'sancion', startDate, comment: '' }, SEASON)
    expect(at('2026-06-30').startDate).toBe('Tiene que ser de la temporada 2026/27')
    expect(at('2027-07-01').startDate).toBe('Tiene que ser de la temporada 2026/27')
    expect(at('2026-07-01')).toEqual({})
    expect(at('2027-06-30')).toEqual({})
  })

  test('las vueltas, no antes de «Desde»; el mismo día, sí; y pueden caer en la temporada siguiente', () => {
    const draft = { group: 'sancion' as const, startDate: '2026-12-10', comment: '' }
    expect(absenceProblems({ ...draft, expectedReturnDate: '2026-12-09', actualReturnDate: '2026-12-09' }, SEASON)).toEqual({
      expectedReturnDate: 'No puede ser antes de «Desde»',
      actualReturnDate: 'No puede ser antes de «Desde»',
    })
    expect(absenceProblems({ ...draft, expectedReturnDate: '2026-12-10', actualReturnDate: '2027-08-01' }, SEASON)).toEqual({})
  })
})

describe('lo que se manda: la ausencia entera (D-139)', () => {
  test('lo vacío, vacío; el comentario sin espacios por los lados', () => {
    expect(absenceBody({ group: 'baja', reason: 'lesion', startDate: '2026-12-01', comment: '  Tobillo ' })).toEqual({
      type: 'lesion',
      startDate: '2026-12-01',
      expectedReturnDate: null,
      actualReturnDate: null,
      comment: 'Tobillo',
      cardId: null,
    })
  })

  test('la tarjeta de una sanción se conserva al corregirla; si deja de ser sanción, se va (D-154)', () => {
    const draft = absenceDraftOf(absence({ type: 'sancion', cardId: 'c1' }))
    expect(absenceBody(draft)?.cardId).toBe('c1')
    expect(absenceBody({ ...draft, group: 'baja', reason: 'lesion' })?.cardId).toBeNull()
  })

  test('un comentario de solo espacios se manda vacío', () => {
    expect(absenceBody({ group: 'sancion', startDate: '2026-12-01', comment: '   ' })?.comment).toBeNull()
  })

  test('sin tipo o sin «Desde», nada', () => {
    expect(absenceBody({ group: 'baja', startDate: '2026-12-01', comment: '' })).toBeUndefined()
    expect(absenceBody({ group: 'sancion', comment: '' })).toBeUndefined()
  })
})

test('la segunda abierta del mismo tipo se dice con su tipo (D-39)', () => {
  expect(alreadyOpenMessage('lesion')).toBe('Ya tiene una lesión abierta: dale de alta antes.')
  expect(alreadyOpenMessage('otro')).toBe('Ya tiene una ausencia abierta por otro motivo: dale de alta antes.')
})

test('el día del calendario es el que se guarda, y vuelta', () => {
  expect(dayOf(new Date(2027, 0, 5))).toBe('2027-01-05')
  expect(dayOf(dateOf('2026-12-31'))).toBe('2026-12-31')
})
