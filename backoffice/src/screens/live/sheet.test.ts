import { describe, expect, test } from 'vitest'
import { cardStatus, cardWrite, fieldAndBench, goalkeeperOf, newId, tileLabel } from './sheet'

// Lo que comparten las hojas del directo (AD.10).

const player = (id: string, fullName: string, shirtNumber: number, position: string | null = null) => ({ id, fullName, shirtNumber, position }) as never
const players = new Map([
  ['p1', player('p1', 'MARCOS RUIZ', 1, 'portero')],
  ['p9', player('p9', 'PABLO GIL', 9)],
  ['p4', player('p4', 'HUGO SANZ', 4)],
  ['p12', player('p12', 'LEO RUIZ', 12)],
  ['p13', player('p13', 'SAÚL GIL', 13, 'portero')],
])
const row = (playerId: string, status: string, starter = false) => ({ playerId, status, starter, shirtNumber: null }) as never
const appearances = [row('p9', 'jugado', true), row('p1', 'jugado', true), row('p4', 'jugado', true), row('p12', 'convocado_sin_minutos'), row('p13', 'convocado_sin_minutos'), row('px', 'baja_medica')]
const sub = (minute: number, out: string[], into: string[]) => ({ minute, playersOut: out, playersIn: into, createdAt: 'x' }) as never

describe('en el campo y en el banquillo', () => {
  test('los titulares en el campo y el resto de convocados en el banquillo, por dorsal; las bajas, en ninguno', () => {
    const { field, bench } = fieldAndBench(appearances, [], [], players)
    expect(field.map(tileLabel)).toEqual(['1 · Marcos Ruiz', '4 · Hugo Sanz', '9 · Pablo Gil'])
    expect(bench.map((t) => t.playerId)).toEqual(['p12', 'p13'])
  })

  test('con los cambios, y sin el expulsado', () => {
    const { field, bench } = fieldAndBench(appearances, [sub(27, ['p4'], ['p12'])], [{ playerId: 'p9', type: 'roja' } as never], players)
    expect(field.map((t) => t.playerId)).toEqual(['p1', 'p12'])
    expect(bench.map((t) => t.playerId)).toEqual(['p4', 'p13'])
  })
})

describe('el portero que encaja (D-153)', () => {
  test('el portero del campo; con dos o ninguno, nadie', () => {
    const { field } = fieldAndBench(appearances, [], [], players)
    expect(goalkeeperOf(field)).toBe('p1')
    expect(goalkeeperOf(field.filter((t) => !t.goalkeeper))).toBeNull()
    expect(goalkeeperOf([...field, { playerId: 'p13', name: 'x', goalkeeper: true }])).toBeNull()
  })
})

describe('el identificador del móvil (D-165)', () => {
  test('un UUID, distinto cada vez', () => {
    const a = newId()
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(newId()).not.toBe(a)
  })
})

describe('las tarjetas que ya lleva (maqueta 3; D-45)', () => {
  const yellow = { id: 'c1', playerId: 'p9', type: 'amarilla' } as never
  const red = { id: 'c2', playerId: 'p4', type: 'roja' } as never

  test('la amarilla suelta y si está expulsado', () => {
    expect(cardStatus([yellow, red], 'p9')).toEqual({ yellow, sentOff: false })
    expect(cardStatus([yellow, red], 'p4')).toEqual({ sentOff: true })
    expect(cardStatus([], 'p1')).toEqual({ sentOff: false })
  })

  test('una amarilla a quien ya tiene una es la segunda: se corrige la primera; una roja directa, aparte', () => {
    expect(cardWrite('amarilla', { sentOff: false })).toEqual({ kind: 'create', type: 'amarilla', isSecondYellow: false })
    expect(cardWrite('amarilla', { yellow, sentOff: false })).toEqual({ kind: 'secondYellow', cardId: 'c1' })
    expect(cardWrite('roja', { yellow, sentOff: false })).toEqual({ kind: 'create', type: 'roja', isSecondYellow: false })
  })
})

describe('el último movimiento de cada uno (maqueta 4)', () => {
  test("«salió en el 27'» y «entró en el 27'»", () => {
    const { field, bench } = fieldAndBench(appearances, [sub(27, ['p4'], ['p12'])], [], players)
    expect(field.find((t) => t.playerId === 'p12')?.note).toBe("entró en el 27'")
    expect(bench.find((t) => t.playerId === 'p4')?.note).toBe("salió en el 27'")
    expect(field.find((t) => t.playerId === 'p9')?.note).toBeUndefined()
  })
})
