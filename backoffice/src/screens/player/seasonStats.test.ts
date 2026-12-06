import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { goalSections, sanctionBox, statBoxes, statsSections } from './seasonStats'

// Las cifras y los goles del jugador en su ficha (plan R10, decisión 7; DW-43).

type PlayerStats = components['schemas']['PlayerStatsResponse']
type StatsLine = components['schemas']['PlayerStatsLine']
type GoalBreakdown = components['schemas']['GoalBreakdown']

const line = (extra: Partial<StatsLine> = {}): StatsLine => ({
  played: 6, benchOnly: 4, minutes: 160, matchesWithMinutes: 2, goals: 2, ownGoals: 0, conceded: 3,
  everGoalkeeper: true, assists: 1, yellowCards: 1, redCards: 0, ...extra,
})

const c = (goals: number, ownGoals = 0) => ({ goals, ownGoals })
const sides = (n: number, own = 0) => ({ izquierda: c(n, own), centro: c(0), derecha: c(0) })
const plays = { juegoAbierto: 0, faltaDirecta: 0, trasFalta: 0, trasCorner: 0 }
const breakdown = (total: number, own = 0): GoalBreakdown => ({
  total, completed: total, ownGoals: own,
  zone: { areaChica: c(total, own), areaPenalti: c(0), penalti: c(0), fueraArea: c(0) },
  playType: { juegoAbierto: c(total, own), faltaDirecta: c(0), trasFalta: c(0), trasCorner: c(0), penalti: c(0) },
  attackSide: sides(total, own), shotSide: sides(total, own),
  bodyPart: { pieIzquierdo: c(0), pieDerecho: c(total, own), cabeza: c(0), otro: c(0) },
  assisted: 0,
  playsBySide: { izquierda: plays, centro: plays, derecha: plays },
  zoneByShotSide: { areaChica: sides(total, own), areaPenalti: sides(0), fueraArea: sides(0) },
})

const team = (name: string, own: boolean) => ({
  team: { teamId: name, displayName: name, shortDisplayName: name, nameWithLetter: name, isOwn: true },
  isOwnTeam: own,
  stats: line(),
})

const stats = (extra: Partial<PlayerStats> = {}): PlayerStats => ({
  playerId: 'p1', total: line(), byTeam: [team('Celtic Cadete B', true)],
  sanction: { hasBrackets: true, yellowsLeft: 4 },
  scored: breakdown(2), conceded: breakdown(0), ownGoals: breakdown(0), ...extra,
})

describe('los recuadros', () => {
  test('cada cifra, con los minutos que hay apuntados y la media de goles', () => {
    expect(statBoxes(line()).map((box) => [box.label, box.value, box.note])).toEqual([
      ['Jugados', '6', undefined],
      ['Sin minutos', '4', undefined],
      ['Minutos', '160', 'apuntados en 2 de 6 partidos'],
      ['Goles', '2', '0,33 por partido'],
      ['En propia', '0', undefined],
      ['Encajados', '3', undefined],
      ['Asistencias', '1', undefined],
      ['Amarillas', '1', undefined],
      ['Rojas', '0', undefined],
    ])
  })

  test('sin minutos apuntados, una raya; sin jugar, sin media; si nunca fue portero, una raya en los encajados', () => {
    const boxes = statBoxes(line({ played: 1, matchesWithMinutes: 0, minutes: 0, everGoalkeeper: false, conceded: 0 }))
    expect(boxes.find((box) => box.label === 'Minutos')).toMatchObject({ value: '—', note: 'apuntados en 0 de 1 partido' })
    expect(boxes.find((box) => box.label === 'Encajados')?.value).toBe('—')
    expect(statBoxes(line({ played: 0 })).find((box) => box.label === 'Goles')?.note).toBeUndefined()
  })
})

describe('«Sanción a», y por qué si no dice nada', () => {
  test.each([
    [{ hasBrackets: true, yellowsLeft: 1 }, { value: '1 amarilla', tone: 'urgent' }],
    [{ hasBrackets: true, yellowsLeft: 2 }, { value: '2 amarillas' }],
    [{ hasBrackets: true, yellowsLeft: 3 }, { value: 'Le faltan 3', tone: 'muted' }],
    [{ hasBrackets: false, yellowsLeft: null }, { value: 'Su competición no tiene tramos', tone: 'muted' }],
  ])('%o', (sanction, shown) => {
    expect(sanctionBox(sanction)).toEqual({ label: 'Sanción a', ...shown })
  })
})

describe('las secciones', () => {
  test('con un equipo, una, con «Sanción a» al final', () => {
    const sections = statsSections(stats())
    expect(sections.map((section) => section.title)).toEqual(['Cifras de la temporada'])
    expect(sections[0]!.boxes.at(-1)?.label).toBe('Sanción a')
  })

  test('con más de uno, el total y una por equipo, el suyo y el de refuerzo; «Sanción a», solo en el total', () => {
    const sections = statsSections(stats({ byTeam: [team('Celtic Cadete B', true), team('Celtic Cadete A', false)] }))
    expect(sections.map((section) => section.title)).toEqual([
      'Total de la temporada',
      'Con el Celtic Cadete B (su equipo)',
      'Con el Celtic Cadete A (de refuerzo)',
    ])
    expect(sections.map((section) => section.boxes.some((box) => box.label === 'Sanción a'))).toEqual([true, false, false])
  })
})

describe('los tres bloques de goles', () => {
  test('marcados en verde, encajados y en propia puerta en rojo; uno sin goles, sin dibujo', () => {
    const sections = goalSections(stats())
    expect(sections.map((section) => [section.title, section.view?.tone])).toEqual([
      ['Goles marcados', 'scored'],
      ['Goles encajados', undefined],
      ['Goles en propia puerta', undefined],
    ])
  })

  test('en los de propia puerta, sin el «(N pp)»: todos lo son', () => {
    const own = goalSections(stats({ ownGoals: breakdown(2, 2) }))[2]!.view!
    expect(own.heading).toBe('Completados: 2 de 2')
    expect(own.pitchGroups[0]!.lines[0]).toEqual({ label: 'Área pequeña', value: '2' })
  })
})
