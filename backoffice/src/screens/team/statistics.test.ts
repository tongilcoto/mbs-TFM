import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { averageText, hasPlayed, leagueBox, needsMorePages, performanceRows, teamScorers } from './statistics'

// La pestaña Estadísticas (plan R10, §3 y decisión 3; D-48, D-132, D-156, D-157).

type PlayerStats = components['schemas']['TeamPlayerStatsResponse']
type Player = components['schemas']['PlayerResponse']
type LeagueScorer = components['schemas']['LeagueScorerResponse']
type PerformanceLine = components['schemas']['PerformanceLine']

function stats(playerId: string, goals: number, played: number): PlayerStats {
  return {
    playerId,
    played,
    benchOnly: 0,
    goals,
    ownGoals: 0,
    conceded: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    sanction: {},
    benchGoalMatches: [],
  } as unknown as PlayerStats
}

function player(id: string, fullName: string): Player {
  return { id, fullName } as Player
}

function scorer(playerId: string | null, fullName: string, goals: number, rank: number | null): LeagueScorer {
  return { id: fullName, competitionId: 'c', playerId, fullName, teamLabel: 'C.D. Rival A', goals, rank, createdAt: 'x', updatedAt: 'x' }
}

const players = new Map([
  ['a', player('a', 'LUIS PÉREZ')],
  ['b', player('b', 'ANA RUIZ')],
  ['c', player('c', 'EVA GIL')],
  ['d', player('d', 'JUAN SOTO')],
])

describe('el recuadro Equipo', () => {
  test('los 3 que más goles han marcado, de más a menos; a igual número, en el orden de la plantilla', () => {
    const rows = teamScorers([stats('a', 2, 10), stats('b', 5, 9), stats('c', 2, 8), stats('d', 1, 10)], players)
    expect(rows.map((row) => [row.name, row.goals])).toEqual([
      ['Ana Ruiz', 5],
      ['Luis Pérez', 2],
      ['Eva Gil', 2],
    ])
  })

  test('los que no han marcado no salen', () => {
    expect(teamScorers([stats('a', 0, 10), stats('b', 1, 3)], players).map((row) => row.name)).toEqual(['Ana Ruiz'])
  })

  test('la media, entre los partidos jugados, con dos decimales y coma (D-132)', () => {
    expect(averageText(5, 10)).toBe('Prom.: 0,50 goles por partido · 10 jugados')
    expect(averageText(2, 3)).toBe('Prom.: 0,67 goles por partido · 3 jugados')
    expect(averageText(1, 1)).toBe('Prom.: 1,00 goles por partido · 1 jugado')
  })

  test('sin partidos jugados (sus goles, todos como «Convocado sin minutos»), sin media', () => {
    expect(averageText(1, 0)).toBe('Prom.: — · 0 jugados')
  })
})

describe('el recuadro Liga', () => {
  const ranking = [
    scorer('x1', 'PEDRO LÓPEZ', 12, 1),
    scorer('x2', 'MARIO SANZ', 9, 2),
    scorer('x3', 'IVÁN MORA', 9, 2),
    scorer('x4', 'RAÚL DÍAZ', 7, 4),
    scorer('a', 'LUIS PÉREZ', 5, 5),
  ]

  test('sin goleadores de la federación, no sale (D-48)', () => {
    expect(leagueBox([], new Set(['a']))).toBeUndefined()
  })

  test('los 3 primeros, con su puesto (los empatados, el mismo) y su equipo', () => {
    const box = leagueBox(ranking, new Set())!
    expect(box.top.map((row) => [row.position, row.name, row.team, row.goals])).toEqual([
      ['1º', 'Pedro López', 'C.D. Rival A', 12],
      ['2º', 'Mario Sanz', 'C.D. Rival A', 9],
      ['2º', 'Iván Mora', 'C.D. Rival A', 9],
    ])
    expect(box.below).toBeUndefined()
  })

  test('el mejor del equipo, debajo y en ámbar, con su puesto en la liga (D-157)', () => {
    const box = leagueBox(ranking, new Set(['a', 'b']))!
    expect(box.below).toEqual({ position: '5º', name: 'Luis Pérez', team: 'C.D. Rival A', goals: 5, own: true })
    expect(box.top.some((row) => row.own)).toBe(false)
  })

  test('si ya está entre los 3 primeros, en ámbar ahí, y no se repite debajo', () => {
    const box = leagueBox(ranking, new Set(['x2']))!
    expect(box.top.map((row) => row.own)).toEqual([false, true, false])
    expect(box.below).toBeUndefined()
  })

  test('sin puesto, una raya', () => {
    expect(leagueBox([scorer(null, 'PEDRO LÓPEZ', 3, null)], new Set())!.top[0]!.position).toBe('—')
  })

  test('otra página solo si quedan y el mejor del equipo aún no ha salido', () => {
    expect(needsMorePages(ranking, 200, new Set(['z']))).toBe(true)
    expect(needsMorePages(ranking, 200, new Set(['a']))).toBe(false)
    expect(needsMorePages(ranking, 5, new Set(['z']))).toBe(false)
  })
})

describe('la tabla Rendimiento', () => {
  const line = (played: number, form: PerformanceLine['form'] = []): PerformanceLine => ({
    played,
    won: 1,
    drawn: 2,
    lost: 3,
    goalsFor: 7,
    goalsAgainst: 8,
    points: 5,
    form,
  })

  test('Total, En casa y Fuera, con sus cifras y la racha de la clasificación', () => {
    const rows = performanceRows({
      total: line(6, [
        { roundNumber: 7, outcome: 'victoria', matchId: 'p7' },
        { roundNumber: 6, outcome: 'descanso', matchId: 'p6' },
      ]),
      home: line(3),
      away: line(3),
    })
    expect(rows.map((row) => row.label)).toEqual(['Total', 'En casa', 'Fuera'])
    expect(rows[0]).toMatchObject({ played: 6, won: 1, drawn: 2, lost: 3, goalsFor: 7, goalsAgainst: 8, points: 5 })
    expect(rows[0]!.form).toEqual([
      { round: 7, outcome: 'victoria', label: 'Victoria en la jornada 7', matchId: 'p7' },
      { round: 6, outcome: 'descanso', label: 'Descansó en la jornada 6', matchId: 'p6' },
    ])
  })

  test('sin partidos con marcador, el equipo aún no ha jugado', () => {
    expect(hasPlayed({ total: line(0), home: line(0), away: line(0) })).toBe(false)
    expect(hasPlayed({ total: line(1), home: line(1), away: line(0) })).toBe(true)
  })
})
