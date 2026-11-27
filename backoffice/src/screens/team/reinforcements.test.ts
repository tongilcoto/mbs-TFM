import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { reinforcementRows } from './reinforcements'

// Los refuerzos de la plantilla (plan R7, decisión 3).

type Reinforcement = components['schemas']['ReinforcementResponse']

describe('los refuerzos', () => {
  test('su nombre, su equipo, lo que cuentan sus actas y el último partido', () => {
    const reinforcement = {
      playerId: 'p',
      fullName: 'JUAN DEL OTRO',
      team: { teamId: 't', displayName: 'Celtic Cadete B', shortDisplayName: 'Celtic B', nameWithLetter: 'Celtic B', isOwn: true },
      reportCount: 5,
      playedCount: 3,
      convokedWithoutMinutesCount: 1,
      lastMatch: { matchId: 'm', roundNumber: 7, matchDate: '2026-11-14' },
    } as Reinforcement
    expect(reinforcementRows([reinforcement])).toEqual([
      {
        playerId: 'p',
        name: 'Juan del Otro',
        team: 'Celtic Cadete B',
        reports: 5,
        played: 3,
        withoutMinutes: 1,
        lastMatch: 'Jornada 7 · Sáb 14 nov',
        lastMatchId: 'm',
      },
    ])
  })
})
