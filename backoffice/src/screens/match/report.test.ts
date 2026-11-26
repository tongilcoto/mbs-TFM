import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import {
  cardName,
  goalRows,
  hasReport,
  hasStarted,
  lineupRows,
  madridNow,
  matchOptions,
  missingPlayers,
  neighbours,
  ownSide,
  scoreboardOf,
  situationNotice,
  situationOf,
  statusName,
  whenAndWhere,
} from './report'

// Lo que decide el acta sin pintar nada (plan R7, §3 y decisiones 5, 8 y 11).

type Match = components['schemas']['MatchResponse']
type Player = components['schemas']['PlayerResponse']
type Appearance = components['schemas']['AppearanceResponse']
type Goal = components['schemas']['GoalResponse']

const OWN = 'own-team'
const RIVAL = 'rival-team'

function side(teamId: string, fields: Record<string, unknown> = {}) {
  return { teamId, displayName: teamId, shortDisplayName: teamId, nameWithLetter: `Equipo ${teamId}`, isOwn: teamId === OWN, ...fields }
}

function match(fields: Partial<Match> = {}): Match {
  return {
    id: 'm',
    competitionId: 'c',
    roundId: 'r',
    roundNumber: 5,
    matchDate: '2026-11-22',
    kickoffTime: '12:00',
    isKickoffConfirmed: true,
    status: 'programado',
    home: side(OWN),
    away: side(RIVAL),
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  } as Match
}

const season = { id: 's', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, createdAt: 'x', updatedAt: 'x' }

function player(id: string, fullName: string, shirtNumber: number | null = null): Player {
  return { id, profileId: id, teamId: OWN, seasonId: 's', fullName, shirtNumber, createdAt: 'x', updatedAt: 'x' } as Player
}

function appearance(playerId: string, fields: Partial<Appearance> = {}): Appearance {
  return { id: `a-${playerId}`, playerId, matchId: 'm', teamId: OWN, status: 'convocado_sin_minutos', shirtNumber: null, changedFromReport: false, createdAt: 'x', updatedAt: 'x', ...fields } as Appearance
}

function goal(fields: Partial<Goal> = {}): Goal {
  return { id: 'g', matchId: 'm', scoringTeamId: OWN, concedingTeamId: RIVAL, assisted: false, comment: null, fromReport: false, createdAt: 'x', updatedAt: 'x', ...fields } as Goal
}

describe('qué partidos tienen acta (decisión 8)', () => {
  test('el del club, sí; el lado del club es el suyo', () => {
    expect(hasReport(match())).toBe(true)
    expect(ownSide(match({ home: side(RIVAL), away: side(OWN) }))?.teamId).toBe(OWN)
  })

  test('entre dos rivales, no', () => {
    expect(hasReport(match({ home: side('a'), away: side('b') }))).toBe(false)
  })

  test('la jornada de descanso, no', () => {
    expect(hasReport(match({ away: side(RIVAL, { nameWithLetter: 'Equipo Fuera (No asignado)' }) }))).toBe(false)
  })

  test('entre dos equipos del club, el de casa', () => {
    expect(ownSide(match({ home: side('a', { isOwn: true }), away: side(OWN) }))?.teamId).toBe('a')
  })
})

describe('la hora de comienzo, en Madrid (decisión 11)', () => {
  test('la hora de Madrid, en invierno y en verano', () => {
    expect(madridNow(new Date('2026-11-22T10:59:00Z'))).toBe('2026-11-22 11:59')
    expect(madridNow(new Date('2026-05-10T10:00:00Z'))).toBe('2026-05-10 12:00')
  })

  test('a las 12:00 de Madrid empieza; un minuto antes, no', () => {
    expect(hasStarted(match(), new Date('2026-11-22T10:59:00Z'))).toBe(false)
    expect(hasStarted(match(), new Date('2026-11-22T11:00:00Z'))).toBe(true)
  })

  test('la hora con segundos cuenta igual', () => {
    expect(hasStarted(match({ kickoffTime: '12:00:00' }), new Date('2026-11-22T11:00:00Z'))).toBe(true)
  })

  test('sin hora, cuenta el final del día', () => {
    const noTime = match({ kickoffTime: null })
    expect(hasStarted(noTime, new Date('2026-11-22T22:59:00Z'))).toBe(false)
    expect(hasStarted(noTime, new Date('2026-11-22T23:00:00Z'))).toBe(true)
  })
})

describe('la situación del acta (§3)', () => {
  const before = new Date('2026-11-20T10:00:00Z')
  const after = new Date('2026-11-23T10:00:00Z')

  test('antes, jugado sin acta y cargada', () => {
    expect(situationOf(match(), season, before)).toBe('before')
    expect(situationOf(match(), season, after)).toBe('awaiting')
    expect(situationOf(match({ reportLoadedAt: '2026-11-22T22:30:00Z' }), season, after)).toBe('loaded')
  })

  test('la temporada archivada manda sobre las demás', () => {
    expect(situationOf(match({ reportLoadedAt: '2026-11-22T22:30:00Z' }), { ...season, archivedAt: 'x' }, after)).toBe('archived')
  })

  test('cada aviso, con su marca; el del acta cargada, con su fecha', () => {
    expect(situationNotice('before').lines[0]).toContain('de momento solo se apunta la convocatoria')
    expect(situationNotice('awaiting').lines[0]).toBe('El acta se cargará sola en cuanto la Federación la cierre.')
    expect(situationNotice('loaded', '2026-11-22T22:30:00Z').lines[0]).toMatch(/^Acta cargada de la Federación el 22\/11\/2026 \d\d:30\.$/)
    expect(situationNotice('archived').mark).toBe('🔒')
  })
})

describe('el marcador', () => {
  test('jugado: el resultado y «Finalizado»', () => {
    const played = match({ status: 'finalizado', home: { ...side(OWN), score: 3 }, away: { ...side(RIVAL), score: 1 } })
    expect(scoreboardOf(played)).toEqual({ score: '3 - 1', status: 'Finalizado' })
  })

  test('por jugar: «Por jugar», sin resultado', () => {
    expect(scoreboardOf(match())).toEqual({ status: 'Por jugar' })
  })

  test('la fecha, la hora y el campo; sin hora, «hora por fijar»', () => {
    expect(whenAndWhere(match({ venue: 'CANAL ISABEL II' }))).toBe('Dom 22 nov · 12:00 · CANAL ISABEL II')
    expect(whenAndWhere(match({ kickoffTime: null }))).toBe('Dom 22 nov · hora por fijar')
  })
})

describe('la convocatoria (decisión 5a)', () => {
  const roster = [player('p1', 'LUIS PÉREZ', 9), player('p2', 'ÁLVARO GIL'), player('p3', 'ANA RUIZ', 1), player('p4', 'BEA SOTO')]

  test('la plantilla entera, por dorsal y sin dorsal por nombre, y sin fila, «No convocado»', () => {
    const rows = lineupRows(roster, [appearance('p1', { status: 'jugado', minutes: 70 })], OWN, new Map(), true)
    expect(rows.map((row) => [row.shirtNumber, row.name, row.status, row.minutes])).toEqual([
      ['1', 'Ana Ruiz', 'No convocado', undefined],
      ['9', 'Luis Pérez', 'Jugado', 70],
      ['—', 'Álvaro Gil', 'No convocado', undefined],
      ['—', 'Bea Soto', 'No convocado', undefined],
    ])
  })

  test('el dorsal del acta, antes que el de la plantilla (decisión 2)', () => {
    const rows = lineupRows(roster, [appearance('p1', { shirtNumber: 14 })], OWN, new Map(), true)
    expect(rows.find((row) => row.playerId === 'p1')?.shirtNumber).toBe('14')
  })

  test('los refuerzos apuntados, con su nombre', () => {
    const other = player('x', 'JUAN DEL OTRO', 5)
    const rows = lineupRows(roster, [appearance('x')], OWN, new Map([['x', other]]), true)
    expect(rows.find((row) => row.playerId === 'x')).toMatchObject({ name: 'Juan del Otro', reinforcement: true, shirtNumber: '5' })
  })

  test('las filas del otro equipo del club no son de esta página', () => {
    const rows = lineupRows(roster, [appearance('p1', { teamId: 'otro' })], OWN, new Map(), true)
    expect(rows.find((row) => row.playerId === 'p1')?.status).toBe('No convocado')
  })

  test('«Convocado» antes de la hora y «Convocado sin minutos» desde ella (D-132)', () => {
    expect(statusName('convocado_sin_minutos', false)).toBe('Convocado')
    expect(statusName('convocado_sin_minutos', true)).toBe('Convocado sin minutos')
    expect(statusName('baja_medica', false)).toBe('Baja médica')
  })
})

describe('los goles y las tarjetas', () => {
  const scorer = player('p1', 'LUIS PÉREZ')
  const players = new Map([['p1', scorer]])

  test('el del club con su goleador; el normal de la Federación, sin tipo (D-131)', () => {
    const [row] = goalRows([goal({ scorerPlayerId: 'p1', minute: 23 })], match(), players)
    expect(row).toMatchObject({ minute: "23'", team: 'Equipo own-team', scorer: 'Luis Pérez', playType: '—' })
  })

  test('el del rival, «Jugador rival»; y en propia puerta de un rival, también', () => {
    expect(goalRows([goal({ scoringTeamId: RIVAL, concedingTeamId: OWN })], match(), players)[0]?.scorer).toBe('Jugador rival')
    expect(goalRows([goal({ playType: 'en_propia_puerta' })], match(), players)[0]).toMatchObject({
      scorer: 'Jugador rival',
      playType: 'En propia puerta',
    })
  })

  test('en propia puerta de uno del club, gol del rival a su nombre (D-52)', () => {
    const own = goal({ scoringTeamId: RIVAL, concedingTeamId: OWN, scorerPlayerId: 'p1', playType: 'en_propia_puerta' })
    expect(goalRows([own], match(), players)[0]).toMatchObject({ team: 'Equipo rival-team', scorer: 'Luis Pérez' })
  })

  test('las tres tarjetas (decisión 5e)', () => {
    expect(cardName({ type: 'amarilla', isSecondYellow: false })).toBe('Amarilla')
    expect(cardName({ type: 'roja', isSecondYellow: false })).toBe('Roja directa')
    expect(cardName({ type: 'roja', isSecondYellow: true })).toBe('Segunda amarilla')
  })

  test('los jugadores que se nombran y no están en la plantilla, una vez cada uno', () => {
    const missing = missingPlayers(players, [appearance('x'), appearance('p1')], [goal({ scorerPlayerId: 'x', assistPlayerId: 'y' })], [])
    expect(missing).toEqual(['x', 'y'])
  })
})

describe('el navegador entre partidos (decisión 5g)', () => {
  const options = [
    { value: 'j1', label: '', disabled: false },
    { value: 'j2', label: '', disabled: true },
    { value: 'j3', label: '', disabled: false },
    { value: 'j4', label: '', disabled: true },
  ]

  test('se salta las de descanso; en el primero no hay anterior, y tras el último no hay siguiente', () => {
    expect(neighbours(options, 'j1')).toEqual({ previous: undefined, next: 'j3' })
    expect(neighbours(options, 'j3')).toEqual({ previous: 'j1', next: undefined })
    expect(neighbours(options, 'otro')).toEqual({})
  })

  test('solo los de la competición del acta, por jornada', () => {
    const list = [match({ id: 'b', roundNumber: 2 }), match({ id: 'copa', competitionId: 'copa' }), match({ id: 'a', roundNumber: 1 })]
    expect(matchOptions(list, 'c', OWN).map((option) => option.value)).toEqual(['a', 'b'])
    expect(matchOptions(list, 'c', OWN)[0]?.label).toBe('Jornada 1 · 22 nov · 🏠 Equipo rival-team')
  })
})
