import { describe, expect, test } from 'vitest'
import { absenceState, coversDay, formatAbsenceDay, isOpen, madridToday, sheetOrder, closingOnLeave } from './absences'

// Las reglas de fechas de las ausencias (plan R8, §3), sin pintar nada.

const TODAY = '2026-12-10'

function dates(startDate: string, actualReturnDate?: string | null) {
  return { startDate, actualReturnDate }
}

describe('el día de hoy', () => {
  test('es el de Madrid, aunque en tiempo universal aún sea el día anterior', () => {
    expect(madridToday(new Date('2026-12-09T23:30:00Z'))).toBe('2026-12-10')
  })

  test('y en verano también, con la hora de verano', () => {
    expect(madridToday(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01')
    expect(madridToday(new Date('2026-06-30T21:30:00Z'))).toBe('2026-06-30')
  })
})

describe('en curso, por empezar o cerrada', () => {
  test.each([
    ['empezó antes y no tiene vuelta', dates('2026-12-01'), 'enCurso'],
    ['empieza hoy', dates(TODAY), 'enCurso'],
    ['tiene la vuelta apuntada para mañana (D-142)', dates('2026-12-01', '2026-12-11'), 'enCurso'],
    ['vuelve hoy', dates('2026-12-01', TODAY), 'cerrada'],
    ['volvió ayer', dates('2026-12-01', '2026-12-09'), 'cerrada'],
    ['empieza mañana', dates('2026-12-11'), 'porEmpezar'],
    ['empieza mañana y ya tiene la vuelta apuntada', dates('2026-12-11', '2026-12-20'), 'porEmpezar'],
  ] as const)('%s', (_, absence, expected) => {
    expect(absenceState(absence, TODAY)).toBe(expected)
  })

  test('la vuelta prevista no cuenta', () => {
    expect(absenceState({ ...dates('2026-12-01'), expectedReturnDate: '2026-12-05' } as never, TODAY)).toBe('enCurso')
  })

  test('abiertas son las en curso y las que aún no han empezado', () => {
    expect(isOpen(dates('2026-12-01'), TODAY)).toBe(true)
    expect(isOpen(dates('2026-12-11'), TODAY)).toBe(true)
    expect(isOpen(dates('2026-12-01', TODAY), TODAY)).toBe(false)
  })
})

describe('si cubre el día de un partido', () => {
  const day = '2026-12-13'

  test.each([
    ['empieza ese día', dates(day), true],
    ['empezó antes y no tiene vuelta', dates('2026-12-01'), true],
    ['vuelve al día siguiente', dates('2026-12-01', '2026-12-14'), true],
    ['vuelve ese mismo día', dates('2026-12-01', day), false],
    ['volvió antes', dates('2026-12-01', '2026-12-05'), false],
    ['empieza al día siguiente', dates('2026-12-14'), false],
  ] as const)('%s', (_, absence, expected) => {
    expect(coversDay(absence, day)).toBe(expected)
  })
})

describe('el orden de la ficha', () => {
  test('primero las abiertas y después las cerradas, cada grupo de la más reciente a la más antigua', () => {
    const closedOld = { id: 'cerrada-vieja', ...dates('2026-09-01', '2026-09-10') }
    const closedNew = { id: 'cerrada-nueva', ...dates('2026-11-01', '2026-11-10') }
    const running = { id: 'en-curso', ...dates('2026-12-01') }
    const coming = { id: 'por-empezar', ...dates('2026-12-13') }
    const order = sheetOrder([closedOld, running, closedNew, coming], TODAY).map((a) => a.id)
    expect(order).toEqual(['por-empezar', 'en-curso', 'cerrada-nueva', 'cerrada-vieja'])
  })
})

describe('un día de una ausencia', () => {
  test('con el año, o sin él', () => {
    expect(formatAbsenceDay('2026-12-05')).toBe('5 dic 2026')
    expect(formatAbsenceDay('2027-01-13', false)).toBe('13 ene')
  })
})

describe('al dar de baja al jugador, sus abiertas se dan de alta (R8.13)', () => {
  const absence = (id: string, startDate: string, actualReturnDate?: string) =>
    ({ id, playerId: 'p', type: 'lesion', startDate, actualReturnDate, isActive: true, createdAt: 'x', updatedAt: 'x' }) as never

  test('la en curso, con hoy; la que aún no ha empezado, con su inicio; las cerradas y las de vuelta apuntada, no', () => {
    const closing = closingOnLeave(
      [absence('en-curso', '2026-12-01'), absence('por-empezar', '2026-12-13'), absence('cerrada', '2026-10-01', '2026-10-08'), absence('vuelve', '2026-12-01', '2026-12-20')],
      TODAY,
    )
    expect(closing.map((c) => [(c.absence as { id: string }).id, c.returnDate])).toEqual([
      ['en-curso', TODAY],
      ['por-empezar', '2026-12-13'],
    ])
  })
})
