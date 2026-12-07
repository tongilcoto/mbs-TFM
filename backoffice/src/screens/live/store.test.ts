import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { fakeServer, MATCH, TEAM, writes } from './sheetFixtures'
import { flush, forgetLives, type NewOp, openLive, record, undo } from './store'

// El almacén del directo (AD.12; DW-47, DW-48): la copia en el móvil, la cola y «Deshacer».

const SEASON = '2026-27'
const signal = () => new AbortController().signal
const goalOp = (id: string): NewOp => ({ kind: 'goalCreate', eventId: id, body: { id, matchId: MATCH, scoringTeamId: TEAM, scorerPlayerId: 'p9', assisted: false, minute: 34, ownGoal: false } })

// Sin red: cualquier petición falla como un `fetch` sin conexión.
function offline() {
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('Failed to fetch')
  })
}

beforeEach(() => {
  localStorage.clear()
  forgetLives()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('la copia en el móvil', () => {
  test('con red, del servidor, y se guarda; sin red, la copia guardada (DW-47)', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    expect(live.fromCopy).toBe(false)
    expect(live.data?.appearances).toHaveLength(6)

    forgetLives()
    offline()
    const again = await openLive(SEASON, MATCH, signal())
    expect(again.fromCopy).toBe(true)
    expect(again.data?.players.get('p9')?.fullName).toBe('PABLO GIL')
  })

  test('sin red y sin copia, el error de siempre', async () => {
    offline()
    const live = await openLive(SEASON, MATCH, signal())
    expect(live.data).toBeUndefined()
    expect(live.error?.message).toBe('No se ha podido conectar con el servidor')
  })
})

describe('la cola', () => {
  test('lo apuntado se ve al momento y se envía; al llegar, sale de la cola', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })

    expect(live.data?.goals.map((g) => g.id)).toEqual(['g1'])
    await vi.waitFor(() => expect(live.queue).toHaveLength(0))
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/goals', body: { id: 'g1' } })
  })

  test('sin red se queda en la cola, guardada, y se envía al volver; con la página cerrada entretanto', async () => {
    fakeServer()
    let live = await openLive(SEASON, MATCH, signal())
    offline()
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })
    await vi.waitFor(() => expect(live.online).toBe(false))
    expect(live.queue).toHaveLength(1)

    forgetLives()
    fakeServer()
    live = await openLive(SEASON, MATCH, signal())
    expect(live.data?.goals.map((g) => g.id)).toEqual(['g1'])
    await vi.waitFor(() => expect(live.queue).toHaveLength(0))
    expect(writes.map((w) => w.path)).toEqual(['/goals'])
  })

  test('lo que el servidor rechaza se queda con su motivo, y la cola sigue', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    vi.stubGlobal('fetch', async (request: Request) => {
      const body = (await request.json()) as { id: string }
      return body.id === 'g1'
        ? Response.json({ type: 'x', title: 'x', status: 422, code: 'MATCH_REPORT_LOADED' }, { status: 422 })
        : Response.json({ ...body }, { status: 201 })
    })
    record(MATCH, goalOp('g1'))
    record(MATCH, goalOp('g2'))

    await vi.waitFor(() => expect(live.queue.filter((op) => op.status === 'pending')).toHaveLength(0))
    expect(live.queue).toHaveLength(1)
    expect(live.queue[0]).toMatchObject({ eventId: 'g1', status: 'failed' })
    expect(live.queue[0]!.error).toBeTruthy()
  })

  test('la marca del reloj, también por la cola', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    record(MATCH, { kind: 'clock', eventId: `clock:${MATCH}:first_half_end`, mark: 'first_half_end' })

    expect(live.data?.match.clock.firstHalfEndedAt).toBeTruthy()
    await vi.waitFor(() => expect(writes[0]?.path).toBe(`/matches/${MATCH}/clock/first_half_end`))
  })

  test('la hora de la marca va en segundos, sin milésimas, como la acepta el servidor', async () => {
    fakeServer()
    await openLive(SEASON, MATCH, signal())
    record(MATCH, { kind: 'clock', eventId: `clock:${MATCH}:first_half_end`, mark: 'first_half_end' })

    await vi.waitFor(() => expect(writes[0]?.body).toMatchObject({ at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/) }))
  })
})

describe('«Deshacer» (DW-48)', () => {
  test('lo último aún sin enviar: se quita de la cola, sin pedir nada al servidor', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    offline()
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })
    await vi.waitFor(() => expect(live.online).toBe(false))

    expect(undo(MATCH)).toBe('Gol nuestro')
    expect(live.queue).toHaveLength(0)
    expect(live.data?.goals).toHaveLength(0)
  })

  test('lo último ya enviado: se envía el borrado; y otra vez, lo anterior', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })
    record(MATCH, { kind: 'subCreate', eventId: 's1', body: { id: 's1', matchId: MATCH, teamId: TEAM, minute: 27, playersOut: ['p9'], playersIn: ['p12'] } }, { eventId: 's1', kind: 'sub', title: 'Cambio' })
    await vi.waitFor(() => expect(live.queue).toHaveLength(0))
    expect(live.data?.appearances.find((a) => a.playerId === 'p12')?.status).toBe('jugado')

    expect(undo(MATCH)).toBe('Cambio')
    expect(live.data?.appearances.find((a) => a.playerId === 'p12')?.status).toBe('convocado_sin_minutos')
    expect(undo(MATCH)).toBe('Gol nuestro')
    await vi.waitFor(() => expect(writes.filter((w) => w.method === 'DELETE').map((w) => w.path)).toEqual(['/substitutions/s1', '/goals/g1']))
    expect(undo(MATCH)).toBeUndefined()
  })

  test('la segunda amarilla vuelve a amarilla, con su minuto de antes', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    record(MATCH, { kind: 'cardUpdate', eventId: 'c1', body: { type: 'roja', isSecondYellow: true, minute: 60, comment: null } },
      { eventId: 'c1', kind: 'secondYellow', title: 'Segunda amarilla', previous: { minute: 20, comment: null } })
    live.data!.cards.push({ id: 'c1', playerId: 'p9', type: 'roja', isSecondYellow: true, minute: 60 } as never)
    await vi.waitFor(() => expect(live.queue).toHaveLength(0))

    expect(undo(MATCH)).toBe('Segunda amarilla')
    await vi.waitFor(() => expect(writes.at(-1)).toMatchObject({ method: 'PUT', path: '/cards/c1', body: { type: 'amarilla', isSecondYellow: false, minute: 20 } }))
  })

  test('un borrado de algo que ya no está (404) también vale: ya estaba hecho (D-165)', async () => {
    fakeServer()
    const live = await openLive(SEASON, MATCH, signal())
    vi.stubGlobal('fetch', async () => Response.json({ type: 'x', title: 'x', status: 404, code: 'GOAL_NOT_FOUND' }, { status: 404 }))
    record(MATCH, { kind: 'goalDelete', eventId: 'g9' })
    await flush(MATCH)
    await vi.waitFor(() => expect(live.queue).toHaveLength(0))
  })
})
