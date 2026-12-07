import { describe, expect, test } from 'vitest'
import { fieldCounts, lastEvents, personLabel, scoreOf } from './events'

// Lo apuntado, en la principal del directo (AD.9; maqueta 1).

const OWN = 'own'
const RIVAL = 'rival'
const player = (id: string, fullName: string, shirtNumber: number | null = null) => ({ id, fullName, shirtNumber }) as never
const players = new Map([['p9', player('p9', 'PABLO GIL', 9)], ['p1', player('p1', 'MARCOS RUIZ', 1)], ['p12', player('p12', 'LEO SANZ', 12)], ['p7', player('p7', 'DANI ROS', 7)]])
const row = (playerId: string, status: string, starter = false, shirtNumber: number | null = null) =>
  ({ playerId, status, starter, shirtNumber }) as never
const goal = (id: string, fields: Record<string, unknown>) =>
  ({ id, scoringTeamId: OWN, scorerPlayerId: null, assistPlayerId: null, goalkeeperPlayerId: null, ownGoal: false, playType: null, minute: null, createdAt: '2026-12-13T10:00:00Z', ...fields }) as never
const card = (id: string, fields: Record<string, unknown>) =>
  ({ id, playerId: 'p9', type: 'amarilla', isSecondYellow: false, minute: null, createdAt: '2026-12-13T10:00:00Z', ...fields }) as never
const sub = (id: string, minute: number, out: string[], into: string[]) =>
  ({ id, minute, playersOut: out, playersIn: into, createdAt: '2026-12-13T10:00:00Z' }) as never

describe('el marcador', () => {
  test('los goles de cada lado', () => {
    expect(scoreOf([goal('a', {}), goal('b', { scoringTeamId: RIVAL }), goal('c', {})], OWN)).toEqual({ home: 2, away: 1 })
  })
})

describe('«Lo último»', () => {
  test('el dorsal del acta antes que el de la plantilla', () => {
    expect(personLabel('p9', [row('p9', 'jugado', true, 14)], players)).toBe('14 · Pablo Gil')
    expect(personLabel('p9', [], players)).toBe('9 · Pablo Gil')
    expect(personLabel(null, [], players)).toBe('—')
  })

  test('del minuto más alto al más bajo, sin minuto al final; cada uno con lo suyo', () => {
    const list = lastEvents({
      goals: [
        goal('g1', { minute: 34, scorerPlayerId: 'p9', playType: 'juego_abierto' }),
        goal('g2', { minute: 18, scoringTeamId: RIVAL, goalkeeperPlayerId: 'p1' }),
        goal('g3', { minute: null }),
      ],
      cards: [card('c1', { minute: 31 })],
      substitutions: [sub('s1', 27, ['p7'], ['p12'])],
      ownTeamId: OWN,
      appearances: [],
      players,
    })
    expect(list.map((e) => [e.minute, e.title, e.detail])).toEqual([
      [34, 'Gol nuestro', '9 · Pablo Gil · de jugada'],
      [31, 'Amarilla', '9 · Pablo Gil'],
      [27, 'Cambio', 'Entra 12 · Leo Sanz — sale 7 · Dani Ros'],
      [18, 'Gol rival', 'encaja 1 · Marcos Ruiz'],
      [undefined, 'Gol nuestro', '—'],
    ])
  })

  test('la propia puerta, la segunda amarilla y la roja', () => {
    const list = lastEvents({
      goals: [goal('g', { minute: 5, scoringTeamId: RIVAL, ownGoal: true, scorerPlayerId: 'p9' })],
      cards: [card('a', { minute: 4, type: 'roja', isSecondYellow: true }), card('b', { minute: 3, type: 'roja' })],
      substitutions: [],
      ownTeamId: OWN,
      appearances: [],
      players,
    })
    expect(list.map((e) => [e.title, e.detail, e.kind])).toEqual([
      ['Gol rival', 'en propia puerta de 9 · Pablo Gil', 'goal-rival'],
      ['Segunda amarilla', '9 · Pablo Gil', 'red'],
      ['Roja', '9 · Pablo Gil', 'red'],
    ])
  })
})

describe('en el campo y en el banquillo', () => {
  const appearances = [row('p9', 'jugado', true), row('p7', 'jugado', true), row('p1', 'jugado', true), row('p12', 'convocado_sin_minutos')]

  test('los titulares, con los cambios', () => {
    expect(fieldCounts(appearances, [], [])).toEqual({ field: 3, bench: 1 })
    expect(fieldCounts(appearances, [sub('s', 27, ['p7'], ['p12'])], [])).toEqual({ field: 3, bench: 1 })
  })

  test('el expulsado no está ni en el campo ni en el banquillo', () => {
    expect(fieldCounts(appearances, [], [card('r', { playerId: 'p9', type: 'roja' })])).toEqual({ field: 2, bench: 1 })
  })
})
