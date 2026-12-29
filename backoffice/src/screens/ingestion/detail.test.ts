import { describe, expect, test } from 'vitest'
import { formatInstant } from '../../theme/format'
import { detailText, durationText, skipGroups, writtenText } from './detail'
import { competitionChoices, type Run, runRows } from './rows'

// El detalle de una pasada (plan R14, §3; DW-59 a DW-61): lo que se despliega bajo su fila, y el texto que se copia.

// Los diecisiete contadores, a cero.
const zeros = Object.fromEntries(
  [
    'opponentClubsCreated', 'opponentClubsUpdated', 'teamsCreated', 'teamsUpdated', 'roundsCreated', 'roundsUpdated',
    'matchesCreated', 'matchesUpdated', 'standingRowsCreated', 'standingRowsUpdated', 'leagueScorersCreated',
    'leagueScorersUpdated', 'leagueScorersRetired', 'matchReportsLoaded', 'matchReportsNotClosed', 'matchReportsFailed',
    'matchReportPlayersAdded',
  ].map((name) => [name, 0]),
) as unknown as Run['counters']

function run(fields: Partial<Run> = {}, counters: Partial<Run['counters']> = {}): Run {
  return {
    id: 'pasada-1', competitionId: 'c1', kind: 'calendar', outcome: 'succeeded', status: 'succeeded',
    startedAt: '2026-12-14T07:12:00Z', finishedAt: '2026-12-14T07:52:04Z', error: null, message: null, advice: null,
    skipped: [], counters: { ...zeros, ...counters }, ...fields,
  } as Run
}

function skip(message: string, detail: string, block = 'needs_attention') {
  return { reason: message, message, detail, block } as unknown as Run['skipped'][number]
}

describe('«Duración»', () => {
  const end = (finishedAt: string) => durationText(run({ finishedAt }))
  const at = (instant: string) => `(acabó ${formatInstant(instant)})`

  test.each([
    ['2026-12-14T07:52:04Z', '40 min 4 s'],
    ['2026-12-14T07:12:09Z', '9 s'],
    ['2026-12-14T07:14:00Z', '2 min'],
    ['2026-12-14T09:13:05Z', '2 h 1 min 5 s'],
    // El servidor manda segundos enteros: empezar y acabar en el mismo no es no tardar nada.
    ['2026-12-14T07:12:00Z', 'Menos de 1 s'],
  ])('acabada a las %s, «%s» y cuándo acabó', (finishedAt, text) => {
    expect(end(finishedAt)).toBe(`${text} ${at(finishedAt)}`)
  })

  test('una pendiente todavía no ha acabado', () => {
    expect(durationText(run({ status: 'accepted', finishedAt: null }))).toBe('Todavía no ha acabado')
  })
})

describe('«Qué escribió»', () => {
  test('solo los contadores que no son cero, en palabras', () => {
    expect(writtenText(run({}, { leagueScorersUpdated: 170, leagueScorersCreated: 2 }))).toEqual([
      '2 goleadores dados de alta',
      '170 goleadores actualizados',
    ])
  })

  test('cada contador tiene sus palabras, y uno solo va en singular', () => {
    const all = (n: number) => writtenText(run({}, Object.fromEntries(Object.keys(zeros).map((name) => [name, n]))))
    expect(all(1)).toEqual([
      '1 club rival dado de alta', '1 club rival actualizado',
      '1 equipo dado de alta', '1 equipo actualizado',
      '1 jornada dada de alta', '1 jornada actualizada',
      '1 partido dado de alta', '1 partido actualizado',
      '1 puesto de la clasificación dado de alta', '1 puesto de la clasificación actualizado',
      '1 goleador dado de alta', '1 goleador actualizado', '1 goleador retirado',
      '1 acta cargada', '1 acta todavía sin cerrar', '1 acta que no se pudo cargar',
      '1 jugador dado de alta en una plantilla',
    ])
    expect(all(3)).toEqual([
      '3 clubes rivales dados de alta', '3 clubes rivales actualizados',
      '3 equipos dados de alta', '3 equipos actualizados',
      '3 jornadas dadas de alta', '3 jornadas actualizadas',
      '3 partidos dados de alta', '3 partidos actualizados',
      '3 puestos de la clasificación dados de alta', '3 puestos de la clasificación actualizados',
      '3 goleadores dados de alta', '3 goleadores actualizados', '3 goleadores retirados',
      '3 actas cargadas', '3 actas todavía sin cerrar', '3 actas que no se pudieron cargar',
      '3 jugadores dados de alta en una plantilla',
    ])
  })

  test.each([
    ['succeeded', 'Sin cambios'],
    ['warning', 'Sin cambios'],
    ['failed', 'Nada: una pasada que falla no deja nada a medias'],
    ['accepted', 'Todavía nada: no ha acabado'],
  ] as const)('%s, con todo a cero: «%s»', (status, text) => {
    expect(writtenText(run({ status }))).toEqual([text])
  })
})

describe('«Lo que dejó señalado»', () => {
  test('en dos bloques, por motivo, del más repetido al menos, y dentro cada dato distinto con sus veces', () => {
    const groups = skipGroups(
      run({
        skipped: [
          skip('Acta ilegible', '111'),
          skip('Club repetido', 'SOTO'),
          skip('Sin fecha', 'A - B', 'fixes_itself'),
          skip('Club repetido', 'CHOPERA'),
          skip('Club repetido', 'CHOPERA'),
        ],
      }),
    )
    expect(groups).toEqual({
      attention: [
        { message: 'Club repetido', times: 3, details: [{ text: 'CHOPERA', times: 2 }, { text: 'SOTO', times: 1 }] },
        { message: 'Acta ilegible', times: 1, details: [{ text: '111', times: 1 }] },
      ],
      fixesItself: [{ message: 'Sin fecha', times: 1, details: [{ text: 'A - B', times: 1 }] }],
    })
  })
})

describe('el texto que se copia', () => {
  const choices = competitionChoices(
    [{ id: 'c1', displayName: 'Cadete · Primera · Grupo 2' }] as Parameters<typeof competitionChoices>[0],
    [],
  ).map((choice) => ({ ...choice, team: 'Cadete A' }))
  const text = (it: Run) => detailText(it, runRows([it], choices)[0]!)
  const started = formatInstant('2026-12-14T07:12:00Z')
  const finished = formatInstant('2026-12-14T07:52:04Z')

  test('una fallida: quién es, cuándo, el motivo, qué hacer y el error entero', () => {
    expect(text(run({ status: 'failed', message: 'No contestó', advice: 'Espera', error: 'timeout(url: "x")' }))).toBe(
      [
        'Pasada de la ingesta pasada-1',
        `Empezó: ${started}`,
        `Duración: 40 min 4 s (acabó ${finished})`,
        'Equipo: Cadete A',
        'Competición: Cadete · Primera · Grupo 2',
        'Qué: Calendario',
        'Cómo acabó: Fallida',
        'Motivo: No contestó',
        'Qué hacer: Espera',
        'El texto técnico: timeout(url: "x")',
        'Qué escribió: Nada: una pasada que falla no deja nada a medias',
        'Lo que dejó señalado: nada',
      ].join('\n'),
    )
  })

  test('una con avisos: todo lo señalado, también lo que la pantalla tiene plegado', () => {
    const it = run(
      {
        status: 'warning', message: 'Club repetido', advice: 'Avisa',
        skipped: [
          skip('Club repetido', 'CHOPERA'), skip('Club repetido', 'CHOPERA'), skip('Acta ilegible', '111'),
          skip('Sin fecha', 'A - B', 'fixes_itself'),
        ],
      },
      { matchesUpdated: 2, roundsUpdated: 1 },
    )
    expect(text(it).split('\n').slice(6)).toEqual([
      'Cómo acabó: Con avisos',
      'Motivo: Club repetido (2 veces)',
      'Qué hacer: Avisa',
      'Qué escribió: 1 jornada actualizada, 2 partidos actualizados',
      'Lo que dejó señalado (4):',
      'Para mirar (3):',
      '- Club repetido (2 veces)',
      '  · CHOPERA (2 veces)',
      '- Acta ilegible',
      '  · 111',
      'Se arregla solo en una pasada próxima (1):',
      '- Sin fecha',
      '  · A - B',
    ])
  })
})
