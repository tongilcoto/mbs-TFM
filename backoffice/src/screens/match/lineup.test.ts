import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { bulkTargets, countsText, lineupCounts, lineupRows, matchesSearch, readMinutes, rowActions, stateLabel, statusToApply } from './lineup'

// Las reglas de la convocatoria del acta (plan R7, decisiones 3, 5a a 5c y 12).

type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']

const OWN = 'own-team'

function player(id: string, fullName: string, shirtNumber: number | null = null, teamId = OWN): Player {
  return { id, profileId: id, teamId, seasonId: 's', fullName, shirtNumber, createdAt: 'x', updatedAt: 'x' } as Player
}

function appearance(playerId: string, fields: Partial<Appearance> = {}): Appearance {
  return {
    id: `a-${playerId}`,
    playerId,
    matchId: 'm',
    teamId: OWN,
    status: 'convocado_sin_minutos',
    shirtNumber: null,
    changedFromReport: false,
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  } as Appearance
}

const roster = [player('p1', 'LUIS PÉREZ', 9), player('p2', 'ÁLVARO GIL'), player('p3', 'ANA RUIZ', 1), player('p4', 'BEA SOTO')]

function rows(appearances: Appearance[], fields: Partial<Parameters<typeof lineupRows>[0]> = {}) {
  return lineupRows({ roster, appearances, removedFromReport: [], teamId: OWN, players: new Map(), teamNames: new Map(), started: true, ...fields })
}

describe('las filas (decisión 5a)', () => {
  test('la plantilla entera, por dorsal y sin dorsal por nombre, y sin fila, «No convocado»', () => {
    const shown = rows([appearance('p1', { status: 'jugado', minutes: 70 })])
    expect(shown.map((row) => [row.shirtNumber, row.name, row.label, row.minutes])).toEqual([
      ['1', 'Ana Ruiz', 'No convocado', undefined],
      ['9', 'Luis Pérez', 'Jugado', 70],
      ['—', 'Álvaro Gil', 'No convocado', undefined],
      ['—', 'Bea Soto', 'No convocado', undefined],
    ])
  })

  test('la demarcación, con su nombre; sin ella, una raya (DW-57)', () => {
    const keeper = { ...player('p3', 'ANA RUIZ', 1), position: 'portero' } as Player
    const shown = rows([], { roster: [keeper, player('p2', 'ÁLVARO GIL')] })
    expect(shown.map((row) => row.position)).toEqual(['Portero', '—'])
  })

  test('el titular, solo con «Jugado»; y si lo trajo el acta (D-170, DW-56)', () => {
    const shown = rows([
      appearance('p1', { status: 'jugado', starter: true, reportStarter: true }),
      appearance('p2', { status: 'jugado', starter: false }),
      appearance('p3', { status: 'convocado_sin_minutos', starter: false }),
    ])
    const of = (id: string) => shown.find((row) => row.playerId === id)!
    expect(of('p1')).toMatchObject({ starter: true, reportStarter: true })
    expect(of('p2')).toMatchObject({ starter: false, reportStarter: false })
    expect(of('p3').starter).toBe(false)
  })

  test('el dorsal del acta, antes que el de la plantilla (decisión 2)', () => {
    expect(rows([appearance('p1', { shirtNumber: 14 })]).find((row) => row.playerId === 'p1')?.shirtNumber).toBe('14')
  })

  test('un refuerzo apuntado, con el nombre de su equipo (decisión 3)', () => {
    const other = player('x', 'JUAN DEL OTRO', 5, 'cadete-b')
    const shown = rows([appearance('x')], { players: new Map([['x', other]]), teamNames: new Map([['cadete-b', 'Cadete B']]) })
    expect(shown.find((row) => row.playerId === 'x')).toMatchObject({ name: 'Juan del Otro', reinforcement: 'Cadete B', shirtNumber: '5' })
    expect(shown.find((row) => row.playerId === 'p1')?.reinforcement).toBeUndefined()
  })

  test('las filas del otro equipo del club no son de esta página', () => {
    expect(rows([appearance('p1', { teamId: 'otro' })]).find((row) => row.playerId === 'p1')?.state).toBe('none')
  })

  test('«Cambiado por el club»: lo dice el servidor en cada fila, y en los que el club quitó del acta (D-134)', () => {
    const shown = rows([appearance('p1', { changedFromReport: true }), appearance('p3')], {
      removedFromReport: [{ playerId: 'p2', teamId: OWN, status: 'jugado' }],
    })
    const changed = (id: string) => shown.find((row) => row.playerId === id)?.changed
    expect([changed('p1'), changed('p2'), changed('p3'), changed('p4')]).toEqual([true, true, false, false])
  })

  test('«Convocado» antes de la hora y «Convocado sin minutos» desde ella (D-132)', () => {
    expect(stateLabel('convocado', false)).toBe('Convocado')
    expect(stateLabel('convocado', true)).toBe('Convocado sin minutos')
    expect(stateLabel('baja_medica', false)).toBe('Baja médica')
  })
})

describe('qué se puede hacer con cada fila (decisiones 5a y 5b)', () => {
  const what = (actions: ReturnType<typeof rowActions>) =>
    Object.entries(actions)
      .filter(([, on]) => on)
      .map(([name]) => name)

  test('antes de la hora: sin convocar, la casilla y «Apuntar como»; apuntado, solo «Anular»', () => {
    expect(what(rowActions('none', false, true))).toEqual(['check', 'applyAs'])
    expect(what(rowActions('convocado', false, true))).toEqual(['cancel'])
    expect(what(rowActions('baja_medica', false, true))).toEqual(['cancel'])
    expect(what(rowActions('sancionado', false, true))).toEqual(['cancel'])
  })

  test('desde la hora: convocado, la casilla, «Ha jugado» y «Anular»; jugado, «Anular» y los minutos', () => {
    expect(what(rowActions('convocado', true, true))).toEqual(['check', 'played', 'cancel'])
    expect(what(rowActions('jugado', true, true))).toEqual(['cancel', 'minutes'])
    expect(what(rowActions('none', true, true))).toEqual(['check', 'applyAs'])
  })

  test('lo que trajo el acta no se quita (enmienda a D-134): sin «Anular»; el suplente del acta sube y vuelve', () => {
    expect(what(rowActions('jugado', true, true, 'jugado'))).toEqual(['minutes'])
    expect(what(rowActions('convocado', true, true, 'convocado'))).toEqual(['check', 'played'])
    expect(what(rowActions('jugado', true, true, 'convocado'))).toEqual(['cancel', 'minutes'])
  })

  test('cada fila sabe cómo la trajo el acta', () => {
    const shown = rows([appearance('p1', { reportStatus: 'convocado_sin_minutos' }), appearance('p3', { reportStatus: null })])
    expect(shown.find((row) => row.playerId === 'p1')?.fromReport).toBe('convocado')
    expect(shown.find((row) => row.playerId === 'p3')?.fromReport).toBeUndefined()
  })

  test('en una temporada archivada, nada (5f)', () => {
    expect(what(rowActions('convocado', true, false))).toEqual([])
    expect(what(rowActions('none', false, false))).toEqual([])
  })

  test('«Apuntar» guarda lo elegido en «Apuntar como», o convocado', () => {
    expect(statusToApply(undefined)).toBe('convocado_sin_minutos')
    expect(statusToApply('sancionado')).toBe('sancionado')
  })

  test('cada botón en bloque cuenta a los marcados que le tocan', () => {
    const shown = rows([appearance('p1'), appearance('p3'), appearance('p2', { status: 'jugado' })])
    const targets = bulkTargets(shown, new Set(['p1', 'p3', 'p4', 'p2']))
    expect(targets.played.map((row) => row.playerId)).toEqual(['p3', 'p1'])
    expect(targets.apply.map((row) => row.playerId)).toEqual(['p4'])
  })

  test('la cabecera cuenta los convocados (con los jugados), los de baja o sancionados y los sin convocar', () => {
    const shown = rows([appearance('p1'), appearance('p2', { status: 'jugado' }), appearance('p3', { status: 'sancionado' })])
    expect(lineupCounts(shown)).toEqual({ called: 2, out: 1, none: 1 })
    expect(countsText(lineupCounts(shown))).toBe('2 convocados · 1 de baja o sancionado · 1 sin convocar')
  })
})

describe('los minutos (R7.3, P9)', () => {
  test('de 1 a 120; vacío es «jugó, no sé cuánto»', () => {
    expect(readMinutes('1')).toEqual({ ok: true, minutes: 1 })
    expect(readMinutes(' 120 ')).toEqual({ ok: true, minutes: 120 })
    expect(readMinutes('')).toEqual({ ok: true })
  })

  test('cero, más de 120 o lo que no es un número, no', () => {
    for (const text of ['0', '121', '7,5', 'diez', '-3']) expect(readMinutes(text)).toEqual({ ok: false, reason: 'Los minutos van de 1 a 120' })
  })
})

describe('el buscador de refuerzos', () => {
  test('cada palabra, el comienzo de una del nombre, sin tildes ni mayúsculas', () => {
    expect(matchesSearch('ÁLVARO GARCÍA DE LA FUENTE', 'alv gar')).toBe(true)
    expect(matchesSearch('ÁLVARO GARCÍA DE LA FUENTE', 'fuen')).toBe(true)
    expect(matchesSearch('ÁLVARO GARCÍA DE LA FUENTE', 'arcia')).toBe(false)
    expect(matchesSearch('ÍÑIGO MARTÍN-PEÑA', 'pena')).toBe(true)
  })

  test('el nombre escrito entero, con su guion o su apóstrofo, también lo encuentra', () => {
    expect(matchesSearch('ÁLVARO GARCÍA-PATIÑO DEL RÍO', 'álvaro garcía-patiño del río')).toBe(true)
    expect(matchesSearch('ÍÑIGO MARTÍN-PEÑA', 'martin-pe')).toBe(true)
    expect(matchesSearch("SEAN O'DONNELL", "o'donnell")).toBe(true)
    expect(matchesSearch('ÍÑIGO MARTÍN-PEÑA', 'martin-gar')).toBe(false)
  })

  test('sin nada escrito, nadie', () => {
    expect(matchesSearch('LUIS PÉREZ', '  ')).toBe(false)
  })
})
