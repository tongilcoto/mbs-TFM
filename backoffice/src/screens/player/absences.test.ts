import { describe, expect, test } from 'vitest'
import { absenceState, coversDay, formatAbsenceDay, isOpen, madridToday, sheetOrder, closingOnLeave, availabilityOf, absencesByPlayer, matchNotices } from './absences'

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

describe('la columna «Disponibilidad» de la Plantilla (DW-31, DW-32)', () => {
  const absence = (fields: Record<string, unknown>) =>
    ({ id: 'a', playerId: 'p', type: 'lesion', startDate: '2026-12-05', isActive: true, createdAt: 'x', updatedAt: 'x', ...fields }) as never

  test('disponible y sin nada por venir: vacía', () => {
    expect(availabilityOf([], TODAY)).toEqual([])
    expect(availabilityOf([absence({ actualReturnDate: '2026-12-08' })], TODAY)).toEqual([])
  })

  test('una en curso: «NO DISPONIBLE» y su línea, con la vuelta prevista', () => {
    expect(availabilityOf([absence({ expectedReturnDate: '2027-01-06' })], TODAY)).toEqual([
      { tone: 'fallo', label: 'NO DISPONIBLE', lines: [{ text: 'Lesión · desde 5 dic · vuelve 6 ene' }] },
    ])
  })

  test('sin fecha de vuelta, lo dice; con la vuelta real futura apuntada, esa manda (D-142)', () => {
    expect(availabilityOf([absence({})], TODAY)[0]?.lines).toEqual([{ text: 'Lesión · desde 5 dic · sin fecha de vuelta' }])
    expect(availabilityOf([absence({ expectedReturnDate: '2027-01-06', actualReturnDate: '2026-12-15' })], TODAY)[0]?.lines).toEqual([
      { text: 'Lesión · desde 5 dic · vuelve 15 dic' },
    ])
  })

  test('una que aún no ha empezado: «A PARTIR DEL 13 DIC» en ámbar, sin «NO DISPONIBLE»', () => {
    expect(availabilityOf([absence({ type: 'sancion', startDate: '2026-12-13', expectedReturnDate: '2026-12-21', comment: '2 partidos' })], TODAY)).toEqual([
      { tone: 'aviso', label: 'A PARTIR DEL 13 DIC', lines: [{ text: 'Sanción · desde 13 dic · vuelve 21 dic', comment: '2 partidos' }] },
    ])
  })

  test('dos en curso, dos líneas; y con una por venir, primero la de rojo', () => {
    const blocks = availabilityOf(
      [
        absence({ id: 's', type: 'sancion', startDate: '2026-12-13' }),
        absence({ id: 'e', type: 'enfermedad', startDate: '2026-12-08' }),
        absence({ id: 'l', startDate: '2026-12-01' }),
      ],
      TODAY,
    )
    expect(blocks.map((b) => [b.label, b.lines.length])).toEqual([
      ['NO DISPONIBLE', 2],
      ['A PARTIR DEL 13 DIC', 1],
    ])
    expect(blocks[0]?.lines[0]?.text).toMatch(/^Lesión/)
  })

  test('repartidas por jugador', () => {
    const byPlayer = absencesByPlayer([absence({ id: '1', playerId: 'x' }), absence({ id: '2', playerId: 'y' }), absence({ id: '3', playerId: 'x' })])
    expect(byPlayer.get('x')).toHaveLength(2)
    expect(byPlayer.get('y')).toHaveLength(1)
  })
})

describe('el aviso en la convocatoria del acta (DW-29)', () => {
  const absence = (fields: Record<string, unknown>) =>
    ({ id: String(fields.id ?? 'a'), playerId: 'p', type: 'lesion', startDate: '2026-12-05', isActive: true, createdAt: 'x', updatedAt: 'x', ...fields }) as never
  const DAY = '2026-12-13'

  test('lesión o enfermedad: el aviso y «Baja médica»', () => {
    expect(matchNotices([absence({})], DAY).get('p')).toEqual({ text: 'Lesión desde 5 dic', applyAs: 'baja_medica' })
    expect(matchNotices([absence({ type: 'enfermedad' })], DAY).get('p')).toEqual({ text: 'Enfermedad desde 5 dic', applyAs: 'baja_medica' })
  })

  test('sanción: «Sancionado»; «Otro motivo», solo el aviso', () => {
    expect(matchNotices([absence({ type: 'sancion' })], DAY).get('p')?.applyAs).toBe('sancionado')
    expect(matchNotices([absence({ type: 'otro' })], DAY).get('p')).toEqual({ text: 'Otro motivo desde 5 dic' })
  })

  test('con lesión y sanción a la vez, las dos en el aviso y gana la sanción', () => {
    const notice = matchNotices([absence({ id: '1' }), absence({ id: '2', type: 'sancion', startDate: '2026-12-12' })], DAY).get('p')
    expect(notice).toEqual({ text: 'Lesión desde 5 dic · Sanción desde 12 dic', applyAs: 'sancionado' })
  })

  test('la que no cubre el día no avisa: vuelve ese día, o empieza después', () => {
    expect(matchNotices([absence({ actualReturnDate: DAY }), absence({ id: 'b', startDate: '2026-12-14' })], DAY).size).toBe(0)
  })

  test('la vuelta prevista no cuenta', () => {
    expect(matchNotices([absence({ expectedReturnDate: '2026-12-10' })], DAY).has('p')).toBe(true)
  })
})
