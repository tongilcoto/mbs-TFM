import { describe, expect, test } from 'vitest'
import { clockButton, clockReading, eventMinute, phaseOf, withMark } from './clock'

// El reloj del directo (AD.9; D-161, D-166): un partido de 60 minutos, partes de 30.

const empty = { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }
const start = '2026-12-13T10:00:00Z'
const at = (minutes: number, from = start) => new Date(Date.parse(from) + minutes * 60000)
const first = { ...empty, firstHalfStartedAt: start }
const pause = { ...first, firstHalfEndedAt: at(32).toISOString() }
const second = { ...pause, secondHalfStartedAt: at(45).toISOString() }
const ended = { ...second, secondHalfEndedAt: at(78).toISOString() }

describe('las fases', () => {
  test('antes, 1ª parte, descanso, 2ª parte y final', () => {
    expect([empty, first, pause, second, ended].map(phaseOf)).toEqual(['before', 'first', 'break', 'second', 'end'])
  })
})

describe('lo que dice el reloj', () => {
  test('sin empezar', () => {
    expect(clockReading(empty, at(0), 60)).toEqual({ big: '—', small: 'sin empezar', overtime: false })
  })

  test('en la 1ª parte, el minuto en curso: el primero es el 1', () => {
    expect(clockReading(first, at(0), 60).big).toBe("1'")
    expect(clockReading(first, at(26.5), 60).big).toBe("27'")
  })

  test('pasado el tiempo de la parte, el descuento, en rojo', () => {
    expect(clockReading(first, at(31), 60)).toEqual({ big: "30+2'", small: '1ª parte', overtime: true })
  })

  test('en el descanso, cuánto duró la 1ª', () => {
    expect(clockReading(pause, at(40), 60)).toEqual({ big: 'Descanso', small: "1ª parte: 30+2'", overtime: false })
  })

  test('la 2ª parte sigue la cuenta, y su descuento', () => {
    expect(clockReading(second, at(45), 60).big).toBe("31'")
    expect(clockReading(second, at(45 + 30), 60)).toEqual({ big: "60+1'", small: '2ª parte', overtime: true })
  })

  test('terminado', () => {
    expect(clockReading(ended, at(90), 60).big).toBe('Final')
  })

  test('sin duración, el minuto sin descuento', () => {
    expect(clockReading(first, at(40), null).big).toBe("41'")
  })
})

describe('el minuto que se guarda con un evento (D-169)', () => {
  test('el del reloj; el descuento, como el último minuto de la parte', () => {
    expect(eventMinute(first, at(26.5), 60)).toBe(27)
    expect(eventMinute(first, at(31), 60)).toBe(30)
    expect(eventMinute(second, at(45 + 5), 60)).toBe(36)
    expect(eventMinute(second, at(45 + 32), 60)).toBe(60)
  })

  test('antes, 0; en el descanso, el final de la 1ª; terminado, el final', () => {
    expect(eventMinute(empty, at(0), 60)).toBe(0)
    expect(eventMinute(pause, at(40), 60)).toBe(30)
    expect(eventMinute(ended, at(90), 60)).toBe(60)
  })
})

describe('el botón del reloj', () => {
  test('cada fase, su marca; terminar, con la otra forma; terminado, nada', () => {
    expect(clockButton('before')).toEqual({ label: '▶ Comienzo 1ª parte', mark: 'first_half_start', kind: 'start' })
    expect(clockButton('first')).toMatchObject({ mark: 'first_half_end', kind: 'end' })
    expect(clockButton('break')).toMatchObject({ mark: 'second_half_start', kind: 'start' })
    expect(clockButton('second')).toMatchObject({ label: '⏹ Fin partido', mark: 'second_half_end', kind: 'end' })
    expect(clockButton('end')).toEqual({ label: 'Partido terminado', kind: 'none' })
  })

  test('la marca nueva se guarda en la copia; una que ya estaba, no se pisa (D-168)', () => {
    expect(withMark(empty, 'first_half_start', start).firstHalfStartedAt).toBe(start)
    expect(withMark(first, 'first_half_start', 'otra').firstHalfStartedAt).toBe(start)
  })
})
