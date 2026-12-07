import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import LiveScreen from './LiveScreen.vue'
import { pendingBanner } from './sheet'
import { forgetLives, record } from './store'

// La principal del directo (AD.9, maqueta 1), con un Fútbol 7 de 60 minutos.

const MATCH = '44444444-4444-4444-8444-444444444444'
const TEAM = '11111111-1111-4111-8111-111111111111'
const RIVAL = '22222222-2222-4222-8222-222222222222'
const ADDRESS = `/temporadas/2026-27/partidos/${MATCH}/directo`

const side = (teamId: string, name: string, isOwn: boolean) => ({ teamId, displayName: name, shortDisplayName: name, nameWithLetter: name, isOwn })
const emptyClock = { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()

function match(clock: Record<string, unknown> = emptyClock) {
  return {
    id: MATCH, competitionId: 'c', roundId: 'r', roundNumber: 9, matchDate: '2020-11-22', kickoffTime: '12:00',
    isKickoffConfirmed: true, status: 'programado', home: side(TEAM, 'Celtic A', true), away: side(RIVAL, 'CD Rival', false),
    reportLoadedAt: null, reportOpensAt: '2020-01-01T00:00:00Z', removedFromReport: [], matchDurationMinutes: 60,
    minutesFromReport: false, clock, createdAt: 'x', updatedAt: 'x',
  }
}

const team = { id: TEAM, category: 'infantil', letter: 'A', gender: 'masculino', modality: 'futbol_7', isOwn: true, clubName: 'Celtic', displayName: 'x', createdAt: 'x', updatedAt: 'x' }
const player = (id: string, fullName: string, shirtNumber: number) => ({ id, profileId: id, teamId: TEAM, seasonId: 'id-2026', fullName, shirtNumber, position: null, createdAt: 'x', updatedAt: 'x' })
const roster = [player('p9', 'PABLO GIL', 9), player('p4', 'HUGO SANZ', 4), player('p12', 'LEO RUIZ', 12)]
const row = (playerId: string, status: string, starter: boolean) => ({ id: `a-${playerId}`, playerId, matchId: MATCH, teamId: TEAM, status, shirtNumber: null, starter, reportStarter: false, changedFromReport: false, reportStatus: null, createdAt: 'x', updatedAt: 'x' })
const lineup = [row('p9', 'jugado', true), row('p4', 'jugado', true), row('p12', 'convocado_sin_minutos', false)]
const goal = { id: 'g1', matchId: MATCH, scoringTeamId: TEAM, concedingTeamId: RIVAL, scorerPlayerId: 'p9', assistPlayerId: null, assisted: false, minute: 12, goalkeeperPlayerId: null, ownGoal: false, playType: null, comment: null, fromReport: false, createdAt: 'x', updatedAt: 'x' }

let puts: { path: string; body: Record<string, unknown> }[] = []

function fakeServer(fields: { clock?: Record<string, unknown>; appearances?: unknown[]; goals?: unknown[] } = {}) {
  puts = []
  let clock = fields.clock ?? emptyClock
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    if (request.method === 'PUT') {
      const body = (await request.json()) as Record<string, unknown>
      puts.push({ path, body })
      const key = { first_half_start: 'firstHalfStartedAt', first_half_end: 'firstHalfEndedAt', second_half_start: 'secondHalfStartedAt', second_half_end: 'secondHalfEndedAt' }[path.split('/').pop()!]!
      clock = { ...clock, [key]: body.at }
      return Response.json(clock)
    }
    if (path === `/matches/${MATCH}`) return Response.json(match(clock))
    if (path === '/seasons') return Response.json([{ id: 'id-2026', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, archivedAt: null, createdAt: 'x', updatedAt: 'x' }])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/players') return Response.json(roster)
    if (path === '/appearances') return Response.json(fields.appearances ?? lineup)
    if (path === '/goals') return Response.json({ data: fields.goals ?? [], total: 0, page: 1, perPage: 100 })
    if (path === '/cards') return Response.json([])
    if (path === '/substitutions') return Response.json([])
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
}

// Cada prueba, con el almacén vacío: ni copia, ni cola, ni nada en memoria (AD.12).
beforeEach(() => {
  localStorage.clear()
  forgetLives()
})

afterEach(() => vi.unstubAllGlobals())

const landing = (title: string) => defineComponent({ setup: () => () => h('h1', title) })

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/temporadas/:temporada/partidos/:id', component: landing('Acta') },
      { path: '/temporadas/:temporada/partidos/:id/directo', component: LiveScreen },
      { path: '/temporadas/:temporada/partidos/:id/directo/titulares', component: landing('Titulares') },
      { path: '/temporadas/:temporada/partidos/:id/directo/gol', component: landing('Gol') },
    ],
  })
  await router.push(ADDRESS)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  return router
}

const clockButton = () => screen.getByRole('button', { name: /Comienzo|Fin|Seguro|terminado/ })

describe('la principal del directo', () => {
  test('sin ningún titular ni «Comienzo», a los titulares (DW-54)', async () => {
    fakeServer({ appearances: [row('p12', 'convocado_sin_minutos', false)] })
    const router = await open()

    await waitFor(() => expect(router.currentRoute.value.path).toBe(`${ADDRESS}/titulares`))
  })

  test('el marcador de los goles apuntados, «Lo último» y cuántos hay en el campo', async () => {
    fakeServer({ goals: [goal] })
    await open()

    expect(await screen.findByLabelText('Marcador: Celtic A 1, CD Rival 0')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Infantil A · Fútbol 7' })).toBeInTheDocument()
    const event = within(screen.getByRole('list')).getByRole('listitem')
    expect(event).toHaveTextContent("12'")
    expect(event).toHaveTextContent('Gol nuestro9 · Pablo Gil')
    expect(screen.getByText('En el campo 2 · En el banquillo 1')).toBeInTheDocument()
  })

  test('sin empezar, «▶ Comienzo 1ª parte» apunta la marca con la hora del móvil, y lo dice arriba', async () => {
    fakeServer()
    await open()
    await screen.findByText('sin empezar')

    await fireEvent.click(clockButton())
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]!.path).toBe(`/matches/${MATCH}/clock/first_half_start`)
    expect(Date.parse(String(puts[0]!.body.at))).toBeGreaterThan(Date.now() - 60000)
    expect(await screen.findByRole('status')).toHaveTextContent('▶ Empieza la 1ª parte')
    expect(clockButton()).toHaveTextContent('⏹ Fin 1ª parte')
  })

  test('en la 1ª parte, el minuto en curso; terminarla pide un segundo toque', async () => {
    fakeServer({ clock: { ...emptyClock, firstHalfStartedAt: minutesAgo(26.5) } })
    await open()

    expect(await screen.findByTestId('minuto')).toHaveTextContent("27'1ª parte")
    await fireEvent.click(clockButton())
    expect(clockButton()).toHaveTextContent('¿Seguro? Toca otra vez')
    expect(puts).toHaveLength(0)
    await fireEvent.click(clockButton())
    await waitFor(() => expect(puts.map((p) => p.path)).toEqual([`/matches/${MATCH}/clock/first_half_end`]))
  })

  test('«Gol nuestro» y «Gol rival» abren la hoja del gol con el minuto del reloj (D-169)', async () => {
    fakeServer({ clock: { ...emptyClock, firstHalfStartedAt: minutesAgo(26.5) } })
    const router = await open()
    await screen.findByTestId('minuto')

    await fireEvent.click(screen.getByRole('button', { name: 'Gol rival' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(`${ADDRESS}/gol`))
    expect(router.currentRoute.value.query).toEqual({ equipo: 'rival', minuto: '27' })
  })

  test('al volver de una hoja, la franja con lo grabado, una vez', async () => {
    pendingBanner.value = "✓ Gol nuestro · 9 · Pablo Gil · 34'"
    fakeServer()
    await open()

    expect(await screen.findByText("✓ Gol nuestro · 9 · Pablo Gil · 34'")).toHaveAttribute('role', 'status')
    expect(pendingBanner.value).toBeUndefined()
  })

  test("en el descuento, «30+2'»", async () => {
    fakeServer({ clock: { ...emptyClock, firstHalfStartedAt: minutesAgo(31.5) } })
    await open()

    expect(await screen.findByTestId('minuto')).toHaveTextContent("30+2'")
  })

  test('terminado, «Partido terminado», sin poder pulsarlo', async () => {
    fakeServer({ clock: { firstHalfStartedAt: minutesAgo(90), firstHalfEndedAt: minutesAgo(58), secondHalfStartedAt: minutesAgo(45), secondHalfEndedAt: minutesAgo(10) } })
    await open()

    expect(await screen.findByRole('button', { name: 'Partido terminado' })).toBeDisabled()
    expect(screen.getByTestId('minuto')).toHaveTextContent('Final')
  })
})

describe('sin cobertura y «Deshacer» (AD.12; DW-47, DW-48)', () => {
  const goalOp = (id: string) => ({
    kind: 'goalCreate' as const,
    eventId: id,
    body: { id, matchId: MATCH, scoringTeamId: TEAM, scorerPlayerId: 'p9', assisted: false, minute: 34, ownGoal: false },
  })
  const offline = () =>
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })

  test('sin red, lo apuntado sale al momento con ⏳, y arriba lo que falta por enviar', async () => {
    fakeServer()
    await open()
    await screen.findByTestId('minuto')
    offline()
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })

    expect(await screen.findByText('⏳ 1 por enviar · sin conexión')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getByRole('listitem')).toHaveTextContent('Gol nuestro ⏳')
    expect(screen.getByLabelText('Marcador: Celtic A 1, CD Rival 0')).toBeInTheDocument()
  })

  test('«Deshacer» quita lo último y lo dice; sin nada apuntado desde este móvil, no se puede', async () => {
    fakeServer()
    await open()
    await screen.findByTestId('minuto')
    expect(screen.getByRole('button', { name: '↶ Deshacer' })).toBeDisabled()
    offline()
    record(MATCH, goalOp('g1'), { eventId: 'g1', kind: 'goal', title: 'Gol nuestro' })

    await fireEvent.click(await screen.findByRole('button', { name: '↶ Deshacer' }))
    expect(await screen.findByText('Deshecho: Gol nuestro')).toBeInTheDocument()
    expect(screen.getByText('Aún no hay nada apuntado.')).toBeInTheDocument()
  })

  test('lo que el servidor rechaza, con ⚠ y su motivo', async () => {
    fakeServer()
    await open()
    await screen.findByTestId('minuto')
    vi.stubGlobal('fetch', async () => Response.json({ type: 'x', title: 'x', status: 422, code: 'MATCH_REPORT_LOADED' }, { status: 422 }))
    record(MATCH, goalOp('g1'))

    expect(await screen.findByText(/⚠ no se ha guardado/)).toBeInTheDocument()
  })
})
