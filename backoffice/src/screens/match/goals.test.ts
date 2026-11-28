import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { draftOf, emptyDraft, formShape, goalBody, goalRows, playerOptions, readMatchMinute, tidy } from './goals'
import type { LineupRow } from './lineup'

// Los goles del acta (plan R7, decisiones 5d y 7; R7.3, P5 y P6; D-52, D-131, D-135, D-137; decisión 1 de R7.17).

type Match = components['schemas']['MatchResponse']
type Player = components['schemas']['PlayerResponse']
type Goal = components['schemas']['GoalResponse']

const OWN = 'own-team'
const RIVAL = 'rival-team'
const isOwn = (teamId: string) => teamId === OWN

function side(teamId: string) {
  return { teamId, displayName: teamId, shortDisplayName: teamId, nameWithLetter: `Equipo ${teamId}`, isOwn: teamId === OWN }
}

const match = { id: 'm', home: side(OWN), away: side(RIVAL) } as unknown as Match

function player(id: string, fullName: string): Player {
  return { id, profileId: id, teamId: OWN, seasonId: 's', fullName, shirtNumber: null, createdAt: 'x', updatedAt: 'x' } as Player
}

function goal(fields: Partial<Goal> = {}): Goal {
  return { id: 'g', matchId: 'm', scoringTeamId: OWN, concedingTeamId: RIVAL, assisted: false, comment: null, fromReport: false, createdAt: 'x', updatedAt: 'x', ...fields } as Goal
}

const players = new Map([
  ['p1', player('p1', 'LUIS PÉREZ')],
  ['p2', player('p2', 'ANA RUIZ')],
])

describe('la tabla de goles', () => {
  test('el del club con su goleador; el normal de la Federación, «Sin elegir» (D-131)', () => {
    const [row] = goalRows([goal({ scorerPlayerId: 'p1', minute: 23 })], match, players)
    expect(row).toMatchObject({ minute: "23'", team: 'Equipo own-team', scorer: 'Luis Pérez', playType: 'Sin elegir', breakdown: '—' })
  })

  test('el del rival, «Jugador rival»; y en propia puerta de un rival, también', () => {
    expect(goalRows([goal({ scoringTeamId: RIVAL, concedingTeamId: OWN })], match, players)[0]?.scorer).toBe('Jugador rival')
    expect(goalRows([goal({ playType: 'en_propia_puerta' })], match, players)[0]).toMatchObject({ scorer: 'Jugador rival', playType: 'En propia puerta' })
  })

  test('en propia puerta de uno del club, gol del rival a su nombre (D-52)', () => {
    const own = goal({ scoringTeamId: RIVAL, concedingTeamId: OWN, scorerPlayerId: 'p1', playType: 'en_propia_puerta' })
    expect(goalRows([own], match, players)[0]).toMatchObject({ team: 'Equipo rival-team', scorer: 'Luis Pérez' })
    expect(goalRows([{ ...own, scorerPlayerId: null }], match, players)[0]?.scorer).toBe('—')
  })

  test('el desglose: la asistencia, la zona, los dos lados y la parte del cuerpo', () => {
    const full = goal({ assisted: true, assistPlayerId: 'p2', zone: 'area_chica', attackSide: 'derecha', shotSide: 'centro', bodyPart: 'cabeza' })
    expect(goalRows([full], match, players)[0]?.breakdown).toBe(
      'Asistencia de Ana Ruiz · Área chica · Ataque por la derecha · Remate desde el centro · Cabeza',
    )
    expect(goalRows([goal({ assisted: true })], match, players)[0]?.breakdown).toBe('Con asistencia')
  })
})

describe('qué pregunta el formulario (5d)', () => {
  test('un gol nuevo empieza con el equipo de la página y nada más', () => {
    expect(emptyDraft(OWN)).toMatchObject({ scoringTeamId: OWN, ownGoal: false, scorerPlayerId: null, playType: null, comment: '' })
  })

  test('en un gol del rival, el goleador es «Jugador rival» y el asistente no se elige', () => {
    const shape = formShape({ ...emptyDraft(RIVAL), assisted: true }, isOwn)
    expect(shape.rivalScorer).toBe(true)
    expect(shape.asksAssist).toBe(true)
    expect(shape.asksAssistPlayer).toBe(false)
  })

  test('en propia puerta, el goleador cambia de lado, y no hay tipo ni asistencia (D-52)', () => {
    expect(formShape({ ...emptyDraft(OWN), ownGoal: true }, isOwn)).toMatchObject({ rivalScorer: true, asksPlayType: false, asksAssist: false })
    expect(formShape({ ...emptyDraft(RIVAL), ownGoal: true }, isOwn).rivalScorer).toBe(false)
  })

  test('en un penalti, sin «Fuera del área» y sin lado del remate; de jugada, con los dos', () => {
    const penalti = formShape({ ...emptyDraft(OWN), playType: 'penalti' }, isOwn)
    expect(penalti.zoneOptions.map((option) => option.label)).toEqual(['Área chica', 'Área de penalti'])
    expect(penalti.asksShotSide).toBe(false)
    const open = formShape({ ...emptyDraft(OWN), playType: 'juego_abierto' }, isOwn)
    expect(open.zoneOptions.map((option) => option.label)).toContain('Fuera del área')
    expect(open.asksShotSide).toBe(true)
  })

  test('el tipo ofrece los cinco, sin «En propia puerta», que es la casilla', () => {
    expect(formShape(emptyDraft(OWN), isOwn).playTypeOptions.map((option) => option.label)).toEqual([
      'De jugada',
      'Falta directa',
      'Tras una falta',
      'Tras un córner',
      'Penalti',
    ])
  })

  test('lo que deja de preguntar se vacía', () => {
    const draft = { ...emptyDraft(OWN), scorerPlayerId: 'p1', playType: 'penalti' as const, zone: 'fuera_area' as const, shotSide: 'derecha' as const }
    expect(tidy(draft, isOwn)).toMatchObject({ scorerPlayerId: 'p1', zone: null, shotSide: null })
    expect(tidy({ ...draft, ownGoal: true, assisted: true, assistPlayerId: 'p2' }, isOwn)).toMatchObject({
      scorerPlayerId: null,
      playType: null,
      assisted: false,
      assistPlayerId: null,
    })
  })
})

describe('un gol de la Federación (D-135, punto 6)', () => {
  test('fijos el equipo, el goleador, la propia puerta y el minuto; el tipo, sin «Penalti», con la nota', () => {
    const report = goal({ scorerPlayerId: 'p1', minute: 20, fromReport: true })
    const shape = formShape(draftOf(report), isOwn, report)
    expect(shape.locked).toEqual({ team: true, scorer: true, ownGoal: true, minute: true, playType: false })
    expect(shape.playTypeOptions.map((option) => option.value)).not.toContain('penalti')
    expect(shape.federationNote).toBe(true)
  })

  test('un penalti de la Federación, con el tipo fijo y sin nota', () => {
    const report = goal({ playType: 'penalti', fromReport: true })
    const shape = formShape(draftOf(report), isOwn, report)
    expect(shape.locked.playType).toBe(true)
    expect(shape.federationNote).toBe(false)
  })

  test('uno del club, nada fijo', () => {
    expect(Object.values(formShape(emptyDraft(OWN), isOwn).locked)).toEqual([false, false, false, false, false])
  })
})

describe('lo que se guarda: el gol entero (decisión 1 de R7.17)', () => {
  test('lo vacío va como `null`; la propia puerta, como tipo', () => {
    expect(goalBody({ ...emptyDraft(OWN), ownGoal: true, comment: '  ' }, null)).toEqual({
      scorerPlayerId: null,
      assistPlayerId: null,
      assisted: false,
      minute: null,
      zone: null,
      attackSide: null,
      shotSide: null,
      bodyPart: null,
      playType: 'en_propia_puerta',
      comment: null,
    })
  })

  test('un gol guardado vuelve al formulario como estaba', () => {
    const saved = goal({ scorerPlayerId: 'p1', minute: 7, playType: 'tras_corner', zone: 'area_chica', comment: 'rebote' })
    expect(goalBody(draftOf(saved), 7)).toMatchObject({ scorerPlayerId: 'p1', minute: 7, playType: 'tras_corner', zone: 'area_chica', comment: 'rebote' })
  })

  test('el minuto, vacío o de 0 a 120', () => {
    expect(readMatchMinute('')).toEqual({ ok: true, minute: null })
    expect(readMatchMinute(' 0 ')).toEqual({ ok: true, minute: 0 })
    expect(readMatchMinute('120')).toEqual({ ok: true, minute: 120 })
    for (const text of ['121', '-1', '7,5', 'diez']) expect(readMatchMinute(text)).toEqual({ ok: false, reason: 'El minuto va de 0 a 120' })
  })
})

describe('la lista del goleador (R7.3, P6)', () => {
  test('la convocatoria de la página, en su orden, con el dorsal delante si lo tiene', () => {
    const rows = [
      { playerId: 'p3', name: 'Bea Soto', shirtNumber: '1' },
      { playerId: 'p1', name: 'Luis Pérez', shirtNumber: '—' },
    ] as LineupRow[]
    expect(playerOptions(rows)).toEqual([
      { value: 'p3', label: '1 · Bea Soto' },
      { value: 'p1', label: 'Luis Pérez' },
    ])
  })
})
