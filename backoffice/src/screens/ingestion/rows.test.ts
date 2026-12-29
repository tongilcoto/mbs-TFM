import { describe, expect, test } from 'vitest'
import { formatInstant } from '../../theme/format'
import { competitionChoices, competitionGroups, type Run, runRows } from './rows'

// Las filas de Ingesta y las opciones de su filtro «Competición» (plan R14, §3; DW-58, DW-61).

type Competitions = Parameters<typeof competitionChoices>[0]
type Registrations = Parameters<typeof competitionChoices>[1]

const competitions = [
  { id: 'c1', displayName: 'Alevín · Primera · Grupo 1' },
  { id: 'c2', displayName: 'Cadete · Segunda · Grupo 2' },
  { id: 'c3', displayName: 'Cadete · Copa · Grupo 1' },
  { id: 'c4', displayName: 'Infantil · Primera · Grupo 5' },
] as Competitions

function registration(category: string, competitionIds: string[]) {
  return {
    team: { id: category, category, letter: 'A', gender: 'masculino', modality: 'futbol_11' },
    competitions: competitionIds.map((competitionId) => ({ competitionId })),
  } as unknown as Registrations[number]
}
const registrations = [registration('cadete', ['c2', 'c3']), registration('alevin', ['c1'])]
const choices = competitionChoices(competitions, registrations)

describe('el filtro «Competición»', () => {
  test('«Todas» primero; después, cada competición bajo su equipo, en el orden de los equipos; sin equipo, al final', () => {
    const groups = competitionGroups(choices, registrations)
    expect(groups.map((group) => [group.team, ...group.items.map((item) => item.label)])).toEqual([
      ['Toda la temporada', 'Todas'],
      ['Cadete A', 'Cadete · Segunda · Grupo 2', 'Cadete · Copa · Grupo 1'],
      ['Alevín A', 'Alevín · Primera · Grupo 1'],
      ['Sin equipo del club', 'Infantil · Primera · Grupo 5'],
    ])
  })

  test('con dos equipos del club en la misma competición, sale una vez, con los dos', () => {
    const both = [registration('cadete', ['c1']), registration('alevin', ['c1'])]
    const groups = competitionGroups(competitionChoices([competitions[0]!], both), both)
    expect(groups.slice(1)).toEqual([
      { team: 'Cadete A, Alevín A', items: [{ value: 'c1', label: 'Alevín · Primera · Grupo 1', team: 'Cadete A, Alevín A' }] },
    ])
  })
})

function run(fields: Partial<Run>): Run {
  return {
    id: 'r1',
    competitionId: 'c2',
    kind: 'scorers',
    startedAt: '2026-12-14T07:12:00Z',
    status: 'succeeded',
    message: null,
    advice: null,
    skipped: [],
    ...fields,
  } as Run
}
const skip = (message: string, block = 'needs_attention') => ({ reason: 'x', message, block, detail: 'd' }) as unknown as Run['skipped'][number]

describe('runRows', () => {
  test('cada pasada, con cuándo empezó, el equipo, la competición, la clase y cómo acabó, en el orden del servidor', () => {
    const rows = runRows([run({ id: 'b' }), run({ id: 'a', kind: 'match_reports', status: 'accepted', competitionId: 'c1' })], choices)
    expect(rows).toEqual([
      {
        id: 'b', when: formatInstant('2026-12-14T07:12:00Z'), team: 'Cadete A', competition: 'Cadete · Segunda · Grupo 2',
        kind: 'Goleadores', status: 'succeeded', statusName: 'Terminada bien', reason: undefined,
      },
      {
        id: 'a', when: formatInstant('2026-12-14T07:12:00Z'), team: 'Alevín A', competition: 'Alevín · Primera · Grupo 1',
        kind: 'Actas', status: 'accepted', statusName: 'Pendiente', reason: undefined,
      },
    ])
  })

  test('el motivo de una fallida es la frase y el qué hacer del servidor', () => {
    const [row] = runRows([run({ status: 'failed', message: 'No contestó', advice: 'Espera' })], choices)
    expect(row!.reason).toEqual({ message: 'No contestó', advice: 'Espera', times: 0, others: 0 })
  })

  test('el de una con avisos cuenta las veces que sale y los demás «para mirar», no los que se arreglan solos', () => {
    const [row] = runRows(
      [
        run({
          status: 'warning',
          message: 'Un acta ilegible',
          advice: 'Mírala',
          skipped: [
            skip('Un acta ilegible'), skip('Sin fecha', 'fixes_itself'), skip('Un acta ilegible'),
            skip('Club repetido'), skip('Sin fecha', 'fixes_itself'),
          ],
        }),
      ],
      choices,
    )
    expect(row!.reason).toEqual({ message: 'Un acta ilegible', advice: 'Mírala', times: 2, others: 1 })
  })
})
