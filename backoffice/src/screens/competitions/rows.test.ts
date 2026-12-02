import { describe, expect, test } from 'vitest'
import { competitionRows, thresholdsText } from './rows'

// Las filas de Competiciones (plan R9, §3): una por competición, en el orden del servidor.

function competition(id: string, displayName: string, modality = 'futbol_11') {
  return { id, displayName, modality } as Parameters<typeof competitionRows>[0][number]
}

function registration(teamId: string, letter: string | null, competitionIds: string[]) {
  return {
    seasonId: 's',
    team: { id: teamId, category: 'cadete', letter, gender: 'masculino', modality: 'futbol_11' },
    competitions: competitionIds.map((competitionId) => ({ competitionId })),
  } as unknown as Parameters<typeof competitionRows>[1][number]
}

function bracket(yellowTo: number) {
  return { yellowTo } as Parameters<typeof thresholdsText>[0][number]
}

describe('thresholdsText', () => {
  test('los umbrales son el final de cada tramo, separados por « · »', () => {
    expect(thresholdsText([bracket(5), bracket(10), bracket(13), bracket(16)])).toBe('5 · 10 · 13 · 16')
  })

  test('sin tramos, nada: la tabla pone «Sin tramos»', () => {
    expect(thresholdsText([])).toBeUndefined()
  })
})

describe('competitionRows', () => {
  test('cada competición con su nombre, su modalidad, el equipo del club y sus tramos, en el orden del servidor', () => {
    const rows = competitionRows(
      [competition('b', 'Cadete · Primera · Grupo 2', 'futbol_7'), competition('a', 'Cadete · Segunda · Grupo 1')],
      [registration('t1', 'A', ['a']), registration('t2', 'B', ['b'])],
      new Map([['a', [bracket(5), bracket(10)]]]),
    )
    expect(rows).toEqual([
      { id: 'b', name: 'Cadete · Primera · Grupo 2', modality: 'Fútbol 7', team: 'Cadete B', thresholds: undefined },
      { id: 'a', name: 'Cadete · Segunda · Grupo 1', modality: 'Fútbol 11', team: 'Cadete A', thresholds: '5 · 10' },
    ])
  })

  test('sin equipo del club en ella, el equipo va vacío; con dos, los dos', () => {
    const rows = competitionRows(
      [competition('a', 'A'), competition('b', 'B')],
      [registration('t1', 'A', ['b']), registration('t2', 'B', ['b'])],
      new Map(),
    )
    expect(rows.map((row) => row.team)).toEqual(['', 'Cadete A, Cadete B'])
  })
})
