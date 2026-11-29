import { describe, expect, test } from 'vitest'
import { countSanction, dayAfter, sanctionNote } from './sanction'

// Los partidos de sanción (plan R8, §3; DW-28), sin pintar nada.

const TEAM = 'cadete-b'

let next = 0
function match(matchDate: string, roundNumber: number, fields: Record<string, unknown> = {}) {
  next += 1
  return {
    id: `m${next}`,
    competitionId: 'liga',
    roundId: `r${roundNumber}`,
    roundNumber,
    matchDate,
    kickoffTime: '12:00',
    isKickoffConfirmed: true,
    status: 'programado',
    home: { teamId: TEAM, nameWithLetter: 'Celtic B', displayName: 'Celtic B', shortDisplayName: 'Celtic B', isOwn: true },
    away: { teamId: 'rival', nameWithLetter: 'Rival', displayName: 'Rival', shortDisplayName: 'Rival', isOwn: false },
    ...fields,
  } as never
}

const rest = (matchDate: string, roundNumber: number) =>
  match(matchDate, roundNumber, {
    away: { teamId: 'nadie', nameWithLetter: 'Equipo Fuera (No asignado)', displayName: 'x', shortDisplayName: 'x', isOwn: false },
  })

describe('qué partidos cuentan', () => {
  test('los del equipo desde el día de inicio, incluido, por fecha; la vuelta, el día siguiente al último', () => {
    const calendar = [match('2026-12-20', 15), match('2026-12-06', 13), match('2026-12-13', 14), match('2027-01-10', 16)]
    const count = countSanction(calendar, TEAM, '2026-12-13', 2)
    expect(count).toMatchObject({ kind: 'enough', returnDate: '2026-12-21' })
    expect(count.counted.map((m) => m.roundNumber)).toEqual([14, 15])
  })

  test('los descansos no son partido', () => {
    const calendar = [match('2026-12-13', 14), rest('2026-12-20', 15), match('2027-01-10', 16)]
    const count = countSanction(calendar, TEAM, '2026-12-10', 2)
    expect(count).toMatchObject({ kind: 'enough', returnDate: '2027-01-11' })
  })

  test('los aplazados tampoco: ese día no se juegan', () => {
    const calendar = [match('2026-12-13', 14, { status: 'aplazado' }), match('2026-12-20', 15)]
    expect(countSanction(calendar, TEAM, '2026-12-10', 1)).toMatchObject({ kind: 'enough', returnDate: '2026-12-21' })
  })

  test('los de todas sus competiciones; dos el mismo día, por la hora', () => {
    const liga = match('2026-12-13', 14, { kickoffTime: '18:00' })
    const copa = match('2026-12-13', 2, { competitionId: 'copa', kickoffTime: '10:00' })
    const count = countSanction([liga, copa], TEAM, '2026-12-13', 1)
    expect(count.counted).toEqual([copa])
  })

  test('el día siguiente cruza el mes y el año', () => {
    expect(dayAfter('2026-12-31')).toBe('2027-01-01')
    expect(dayAfter('2027-02-28')).toBe('2027-03-01')
  })

  test('si el calendario no tiene tantos, sin vuelta', () => {
    const count = countSanction([match('2027-05-30', 30)], TEAM, '2027-05-20', 3)
    expect(count).toEqual({ kind: 'short', counted: [expect.objectContaining({ roundNumber: 30 })] })
  })
})

describe('lo que se dice debajo del campo', () => {
  test('los contados: «13 dic (J14) y 20 dic (J15)»', () => {
    const count = countSanction([match('2026-12-13', 14), match('2026-12-20', 15), match('2027-01-10', 16)], TEAM, '2026-12-13', 3)
    expect(sanctionNote(count, 3)).toBe('Cuenta los partidos del 13 dic (J14), 20 dic (J15) y 10 ene (J16).')
  })

  test('uno solo', () => {
    const count = countSanction([match('2026-12-13', 14)], TEAM, '2026-12-13', 1)
    expect(sanctionNote(count, 1)).toBe('Cuenta el partido del 13 dic (J14).')
  })

  test('no hay tantos', () => {
    const count = countSanction([match('2027-05-30', 30)], TEAM, '2027-05-20', 3)
    expect(sanctionNote(count, 3)).toBe('El calendario solo tiene un partido desde ese día (30 may (J30)): escribe la vuelta prevista a mano.')
  })

  test('no hay ninguno', () => {
    expect(sanctionNote(countSanction([], TEAM, '2027-05-20', 1), 1)).toBe(
      'El calendario no tiene partidos desde ese día: escribe la vuelta prevista a mano.',
    )
  })
})
