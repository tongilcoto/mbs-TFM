import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { benchWarningText, playerStatsCells, sanctionText, statsByPlayer } from './playerStats'

// Las nueve columnas de cada jugador en la Plantilla (plan R10, decisiones 4 y 5; DW-42).

type PlayerStats = components['schemas']['TeamPlayerStatsResponse']

const stats = (extra: Partial<PlayerStats> = {}): PlayerStats => ({
  playerId: 'p1',
  played: 10,
  benchOnly: 5,
  goals: 2,
  ownGoals: 0,
  conceded: 0,
  assists: 1,
  yellowCards: 4,
  redCards: 0,
  sanction: { hasBrackets: true, yellowsLeft: 1 },
  benchGoalMatches: [],
  ...extra,
})

describe('las cifras de cada jugador', () => {
  test('cada columna con su cifra', () => {
    expect(playerStatsCells(stats())).toEqual({
      played: '10',
      benchOnly: '5',
      goals: '2',
      benchWarning: undefined,
      ownGoals: '0',
      conceded: '0',
      assists: '1',
      yellowCards: '4',
      redCards: '0',
      sanction: { text: '1 amarilla', urgent: true },
    })
  })

  test('por jugador, para su fila', () => {
    expect(statsByPlayer([stats(), stats({ playerId: 'p2', goals: 7 })]).get('p2')?.goals).toBe('7')
  })
})

describe('«Sanción a»: solo si le faltan 1 o 2 amarillas', () => {
  test.each([
    [1, { text: '1 amarilla', urgent: true }],
    [2, { text: '2 amarillas', urgent: false }],
    [3, undefined],
  ])('le faltan %i', (left, shown) => {
    expect(sanctionText({ hasBrackets: true, yellowsLeft: left })).toEqual(shown)
  })

  test('sin tramos, vacía', () => {
    expect(sanctionText({ hasBrackets: false, yellowsLeft: null })).toBeUndefined()
  })
})

describe('el ⚠ del que marcó figurando «Convocado sin minutos»', () => {
  test('sin partidos así, ninguno', () => {
    expect(benchWarningText([])).toBeUndefined()
  })

  test('un partido: su día y su rival, y que se corrija en el acta', () => {
    expect(benchWarningText([{ matchId: 'm1', date: '2026-10-11', opponentName: 'Rival CF' }])).toBe(
      'Marcó figurando «Convocado sin minutos» en el partido: Dom 11 oct contra Rival CF. Corrígelo en el acta.',
    )
  })

  test('varios, todos; y uno sin fecha, solo con su rival', () => {
    expect(
      benchWarningText([
        { matchId: 'm1', date: '2026-10-11', opponentName: 'Rival CF' },
        { matchId: 'm2', date: null, opponentName: 'Otro' },
      ]),
    ).toBe('Marcó figurando «Convocado sin minutos» en los partidos: Dom 11 oct contra Rival CF; contra Otro. Corrígelos en el acta.')
  })
})
