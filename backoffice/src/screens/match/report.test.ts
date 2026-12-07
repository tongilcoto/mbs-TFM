import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import {
  clockNotice,
  hasReport,
  hasStarted,
  isOpen,
  madridNow,
  matchOptions,
  missingPlayers,
  neighbours,
  ownSide,
  scoreboardOf,
  minutesNotice,
  situationNotice,
  situationOf,
  whenAndWhere,
} from './report'

// Lo que decide el acta sin pintar nada (plan R7, §3 y decisiones 5, 8 y 11).

type Match = components['schemas']['MatchResponse']
type Player = components['schemas']['PlayerResponse']
type Goal = components['schemas']['GoalResponse']
type Appearance = components['schemas']['AppearanceResponse']

const OWN = 'own-team'
const RIVAL = 'rival-team'

function side(teamId: string, fields: Record<string, unknown> = {}) {
  return { teamId, displayName: teamId, shortDisplayName: teamId, nameWithLetter: `Equipo ${teamId}`, isOwn: teamId === OWN, ...fields }
}

function match(fields: Partial<Match & { reportOpensAt: string }> = {}): Match & { reportOpensAt: string } {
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
    // A las 12:00 de Madrid (11:00 UTC): el acta se abre dos horas antes (D-164).
    reportOpensAt: '2026-11-22T09:00:00Z',
    ...fields,
  } as Match & { reportOpensAt: string }
}

const season = { id: 's', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, createdAt: 'x', updatedAt: 'x' }

function player(id: string, fullName: string, shirtNumber: number | null = null): Player {
  return { id, profileId: id, teamId: OWN, seasonId: 's', fullName, shirtNumber, createdAt: 'x', updatedAt: 'x' } as Player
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

describe('desde cuándo se apunta: lo dice el servidor (D-164, AD.7)', () => {
  test('desde `reportOpensAt`, dos horas antes de la hora; un minuto antes, no', () => {
    expect(isOpen(match(), new Date('2026-11-22T08:59:00Z'))).toBe(false)
    expect(isOpen(match(), new Date('2026-11-22T09:00:00Z'))).toBe(true)
  })

  test('abierto antes de la hora: ya se apunta, aunque el partido no haya empezado', () => {
    const window = new Date('2026-11-22T10:00:00Z')
    expect(situationOf(match(), season, window)).toBe('awaiting')
    expect(hasStarted(match(), window)).toBe(false)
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

  test('cada aviso, con su marca; el de antes, con cuándo se abre; el del acta cargada, con su fecha', () => {
    expect(situationNotice('before', { reportOpensAt: '2026-11-22T09:00:00Z' }).lines[0]).toMatch(
      /^El acta se abre el 22\/11\/2026 \d\d:00: de momento solo se apunta la convocatoria\.$/,
    )
    expect(situationNotice('awaiting').lines[0]).toBe('El acta se cargará sola en cuanto la Federación la cierre.')
    expect(situationNotice('loaded', { reportLoadedAt: '2026-11-22T22:30:00Z' }).lines[0]).toMatch(
      /^Acta cargada de la Federación el 22\/11\/2026 \d\d:30\.$/,
    )
    expect(situationNotice('archived').mark).toBe('🔒')
  })
})

// DW-35: sin línea en el fichero de duraciones, la Federación no apunta los cambios y los minutos van a mano.
describe('el aviso de los minutos (DW-35)', () => {
  const text = 'En esta categoría la Federación no apunta los cambios en el acta, así que los minutos de cada jugador no se calculan: se apuntan a mano.'

  test('si el acta no calcula los minutos (`minutesFromReport` a false), con el acta abierta: esperándola o cargada (D-160)', () => {
    expect(minutesNotice('awaiting', false)).toEqual({ mark: '⏱️', lines: [text] })
    expect(minutesNotice('loaded', false)).toEqual({ mark: '⏱️', lines: [text] })
  })

  test('si el acta los calcula, sin aviso', () => {
    expect(minutesNotice('awaiting', true)).toBeUndefined()
    expect(minutesNotice('loaded', true)).toBeUndefined()
  })

  test('antes de abrirse el acta y en una temporada archivada, sin aviso', () => {
    expect(minutesNotice('before', false)).toBeUndefined()
    expect(minutesNotice('archived', false)).toBeUndefined()
  })
})

// DW-51: el reloj del directo, en el acta, de solo lectura.
describe('el reloj del directo (DW-51)', () => {
  const empty = { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }

  test('sin ninguna marca, sin aviso', () => {
    expect(clockNotice(empty)).toBeUndefined()
  })

  test('las dos partes, con su comienzo y su fin, y que se tomó desde el móvil', () => {
    const clock = {
      firstHalfStartedAt: '2026-11-22T11:02:00Z',
      firstHalfEndedAt: '2026-11-22T11:38:00Z',
      secondHalfStartedAt: '2026-11-22T11:52:00Z',
      secondHalfEndedAt: '2026-11-22T12:29:00Z',
    }
    expect(clockNotice(clock, 'Europe/Madrid')).toEqual({
      mark: '📱',
      lines: ['Reloj del directo, tomado desde el móvil: 1ª parte de 12:02 a 12:38 · 2ª parte de 12:52 a 13:29.'],
    })
  })

  test('una parte sin terminar, «desde»', () => {
    expect(clockNotice({ ...empty, firstHalfStartedAt: '2026-11-22T11:02:00Z' }, 'Europe/Madrid')?.lines[0]).toBe(
      'Reloj del directo, tomado desde el móvil: 1ª parte desde 12:02.',
    )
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

  test('sin el oficial, el de los goles apuntados, «sin confirmar» (DW-50)', () => {
    const goals = [goal({ scoringTeamId: OWN }), goal({ id: 'g2', scoringTeamId: RIVAL }), goal({ id: 'g3', scoringTeamId: OWN })]
    expect(scoreboardOf(match(), { goals })).toEqual({ score: '2 - 1', status: 'Sin confirmar', provisional: true })
  })

  test('con el reloj del directo corriendo, «En juego · sin confirmar», aunque aún no haya goles', () => {
    const clock = { firstHalfStartedAt: '2026-11-22T11:00:00Z', firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }
    expect(scoreboardOf(match(), { goals: [], clock })).toEqual({ score: '0 - 0', status: 'En juego · sin confirmar', provisional: true })
    expect(scoreboardOf(match(), { goals: [], clock: { ...clock, secondHalfEndedAt: '2026-11-22T12:40:00Z' } }).status).toBe('Sin confirmar')
  })

  test('el oficial manda sobre lo apuntado; sin goles ni directo, «Por jugar»', () => {
    const played = match({ status: 'finalizado', home: { ...side(OWN), score: 3 }, away: { ...side(RIVAL), score: 1 } })
    expect(scoreboardOf(played, { goals: [goal()] })).toEqual({ score: '3 - 1', status: 'Finalizado' })
    expect(scoreboardOf(match(), { goals: [] })).toEqual({ status: 'Por jugar' })
  })

  test('la fecha, la hora y el campo; sin hora, «hora por fijar»', () => {
    expect(whenAndWhere(match({ venue: 'CANAL ISABEL II' }))).toBe('Dom 22 nov · 12:00 · CANAL ISABEL II')
    expect(whenAndWhere(match({ kickoffTime: null }))).toBe('Dom 22 nov · hora por fijar')
  })
})

describe('los jugadores que nombra el acta', () => {
  const scorer = player('p1', 'LUIS PÉREZ')
  const players = new Map([['p1', scorer]])

  test('los jugadores que se nombran y no están en la plantilla, una vez cada uno', () => {
    const missing = missingPlayers(players, [{ playerId: 'x' }, { playerId: 'p1' }] as Appearance[], [goal({ scorerPlayerId: 'x', assistPlayerId: 'y' })], [])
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
