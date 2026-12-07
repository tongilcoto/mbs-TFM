import { describe, expect, test } from 'vitest'
import { convoked, liveIsOpen, livePath, onField, startersChanges, startersPath, hasKickedOff } from './live'

// Las reglas del directo en el móvil (plan Acta en directo, AD.8; DW-52 a DW-54).

const player = (id: string, fullName: string, shirtNumber: number | null, position: string | null = null) =>
  ({ id, fullName, shirtNumber, position }) as never
const row = (playerId: string, status: string, shirtNumber: number | null = null, starter = status === 'jugado') =>
  ({ id: `a-${playerId}`, playerId, status, shirtNumber, starter }) as never

describe('cuándo se ve «▶ Directo» (DW-54)', () => {
  const match = { matchDate: '2026-12-13', reportOpensAt: '2026-12-13T09:00:00Z', reportLoadedAt: null }
  const season = { archivedAt: null }

  test('desde que se abre el acta; un minuto antes, no', () => {
    expect(liveIsOpen(match, season, new Date('2026-12-13T08:59:00Z'))).toBe(false)
    expect(liveIsOpen(match, season, new Date('2026-12-13T09:00:00Z'))).toBe(true)
  })

  test('hasta el final del día del partido, en Madrid; al día siguiente, no', () => {
    expect(liveIsOpen(match, season, new Date('2026-12-13T22:59:00Z'))).toBe(true) // 23:59 en Madrid
    expect(liveIsOpen(match, season, new Date('2026-12-13T23:00:00Z'))).toBe(false) // las 00:00 del 14
  })

  test('con el acta de la Federación cargada, o en una temporada archivada, no', () => {
    const later = new Date('2026-12-13T19:00:00Z')
    expect(liveIsOpen({ ...match, reportLoadedAt: '2026-12-13T22:00:00Z' }, season, later)).toBe(false)
    expect(liveIsOpen(match, { archivedAt: 'x' }, later)).toBe(false)
  })

  test('sin temporada que mirar (la portada), solo la apertura y el acta', () => {
    expect(liveIsOpen(match, undefined, new Date('2026-12-13T10:00:00Z'))).toBe(true)
  })
})

describe('las direcciones y adónde lleva (DW-53, DW-54)', () => {
  test('cuelgan del acta, con la temporada en el camino', () => {
    expect(livePath('2026/27', 'm1')).toBe('/temporadas/2026-27/partidos/m1/directo')
    expect(startersPath('2026/27', 'm1')).toBe('/temporadas/2026-27/partidos/m1/directo/titulares')
  })

  test('el partido ha empezado en el directo con el «Comienzo» de la 1ª parte', () => {
    const empty = { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }
    expect(hasKickedOff(empty)).toBe(false)
    expect(hasKickedOff({ ...empty, firstHalfStartedAt: '2026-12-13T11:02:00Z' })).toBe(true)
  })
})

describe('los convocados y los titulares (DW-52)', () => {
  const roster = new Map([
    ['p1', player('p1', 'MARCOS RUIZ', 1, 'portero')],
    ['p9', player('p9', 'PABLO GIL', 9)],
    ['p4', player('p4', 'HUGO SANZ', 4)],
    ['px', player('px', 'BAJA LARGA', 7)],
  ])
  const rows = [row('p9', 'jugado'), row('p1', 'convocado_sin_minutos'), row('p4', 'jugado', 14), row('px', 'baja_medica')]

  test('solo los convocados («Convocado» o «Jugado»), por dorsal; el del acta manda sobre el de la plantilla; el portero, marcado', () => {
    const list = convoked(rows, roster)
    expect(list.map((c) => c.playerId)).toEqual(['p1', 'p9', 'p4'])
    expect(list.map((c) => c.number)).toEqual([1, 9, 14])
    expect(list[0]).toMatchObject({ name: 'Marcos Ruiz', goalkeeper: true, starter: false })
    expect(list[1]).toMatchObject({ starter: true, goalkeeper: false })
  })

  test('titular es el marcado (D-170): un «Jugado» sin la marca no sale de titular', () => {
    const list = convoked([row('p9', 'jugado', null, false)], roster)
    expect(list[0]).toMatchObject({ starter: false })
  })

  test('al guardar, solo lo que cambia: el nuevo, «Jugado» y titular; el que deja de serlo, «Convocado sin minutos»', () => {
    const list = convoked(rows, roster)
    expect(startersChanges(list, new Set(['p1', 'p9']))).toEqual([
      { appearanceId: 'a-p1', body: { status: 'jugado', starter: true } },
      { appearanceId: 'a-p4', body: { status: 'convocado_sin_minutos' } },
    ])
    expect(startersChanges(list, new Set(['p9', 'p4']))).toEqual([])
  })

  test('cuántos juegan, por la modalidad', () => {
    expect(onField('futbol_11')).toBe(11)
    expect(onField('futbol_7')).toBe(7)
    expect(onField('futbol_sala')).toBe(5)
  })
})
