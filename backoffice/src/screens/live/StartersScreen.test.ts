import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import { madridNow } from '../match/report'
import StartersScreen from './StartersScreen.vue'

// La pantalla de titulares del directo (AD.8, DW-52; maqueta 0), con un Fútbol 7.

const MATCH = '44444444-4444-4444-8444-444444444444'
const TEAM = '11111111-1111-4111-8111-111111111111'
const RIVAL = '22222222-2222-4222-8222-222222222222'
const ADDRESS = `/temporadas/2026-27/partidos/${MATCH}/directo/titulares`

const side = (teamId: string, name: string, isOwn: boolean) => ({ teamId, displayName: name, shortDisplayName: name, nameWithLetter: name, isOwn })
// El partido es hoy, y su acta se abrió a medianoche: el directo está abierto (DW-54).
const TODAY = madridNow(new Date()).slice(0, 10)
const emptyClock = { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null }

function match(fields: Record<string, unknown> = {}) {
  return {
    id: MATCH,
    competitionId: 'c',
    roundId: 'r',
    roundNumber: 7,
    matchDate: TODAY,
    kickoffTime: '23:59',
    isKickoffConfirmed: true,
    status: 'programado',
    home: side(TEAM, 'Celtic A', true),
    away: side(RIVAL, 'CD Rival', false),
    reportLoadedAt: null,
    reportOpensAt: '2020-01-01T00:00:00Z',
    removedFromReport: [],
    matchDurationMinutes: 60,
    minutesFromReport: false,
    clock: emptyClock,
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  }
}

const team = { id: TEAM, category: 'alevin', letter: 'A', gender: 'masculino', modality: 'futbol_7', isOwn: true, clubName: 'Celtic', displayName: 'Celtic Alevín A', createdAt: 'x', updatedAt: 'x' }
const player = (id: string, fullName: string, shirtNumber: number, position: string | null = null) =>
  ({ id, profileId: id, teamId: TEAM, seasonId: 'id-2026', fullName, shirtNumber, position, createdAt: 'x', updatedAt: 'x' })
const roster = [
  player('p1', 'MARCOS RUIZ', 1, 'portero'),
  ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => player(`p${n}`, `JUGADOR ${n}`, n)),
]
const row = (playerId: string, status: string) => ({ id: `a-${playerId}`, playerId, matchId: MATCH, teamId: TEAM, status, shirtNumber: null, starter: status === 'jugado', reportStarter: false, changedFromReport: false, reportStatus: null, createdAt: 'x', updatedAt: 'x' })

let writes: { path: string; body: Record<string, unknown> }[] = []

function fakeServer(fields: Record<string, unknown> = {}, appearances = roster.map((p) => row(p.id, 'convocado_sin_minutos'))) {
  writes = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    if (request.method === 'PATCH') {
      const body = (await request.json()) as Record<string, unknown>
      writes.push({ path, body })
      return Response.json({ ...appearances.find((a) => `/appearances/${a.id}` === path), ...body })
    }
    if (path === `/matches/${MATCH}`) return Response.json(match(fields))
    if (path === '/seasons') return Response.json([{ id: 'id-2026', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, archivedAt: null, createdAt: 'x', updatedAt: 'x' }])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/players') return Response.json(roster)
    if (path === '/appearances') return Response.json(appearances)
    if (path === '/goals') return Response.json({ data: [], total: 0, page: 1, perPage: 100 })
    if (path === '/cards' || path === '/substitutions') return Response.json([])
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
}

afterEach(() => vi.unstubAllGlobals())

const landing = (title: string) => defineComponent({ setup: () => () => h('h1', title) })

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/temporadas/:temporada/partidos/:id', component: landing('Acta') },
      { path: '/temporadas/:temporada/partidos/:id/directo', component: landing('Directo') },
      { path: '/temporadas/:temporada/partidos/:id/directo/titulares', component: StartersScreen },
    ],
  })
  await router.push(ADDRESS)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  return router
}

const tile = (name: RegExp) => screen.getByRole('button', { name })

describe('los titulares (DW-52)', () => {
  test('los convocados, con el portero marcado; sin titulares, «Faltan 7»', async () => {
    fakeServer()
    await open()
    await screen.findByText('0/7')

    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(9)
    expect(tile(/Marcos Ruiz/)).toHaveTextContent('🧤')
    expect(screen.getByText('0/7')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Faltan 7' })).toBeDisabled()
  })

  test('al volver, los titulares salen marcados (DW-52, DW-56)', async () => {
    fakeServer({}, [row('p1', 'jugado'), row('p2', 'jugado'), row('p3', 'convocado_sin_minutos')])
    await open()
    await screen.findByText('2/7')

    expect(tile(/Marcos Ruiz/)).toHaveAttribute('aria-pressed', 'true')
    expect(tile(/Jugador 3/)).toHaveAttribute('aria-pressed', 'false')
  })

  test('con los siete, el resto se apaga, y «Al partido» guarda solo lo que cambia y lleva a la principal', async () => {
    fakeServer({}, [row('p1', 'jugado'), ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => row(`p${n}`, n === 9 ? 'jugado' : 'convocado_sin_minutos'))])
    const router = await open()
    await screen.findByText('2/7')

    await fireEvent.click(tile(/Jugador 9/)) // quitado
    for (const n of [2, 3, 4, 5, 6, 7]) await fireEvent.click(tile(new RegExp(`Jugador ${n}$`)))
    expect(screen.getByText('7/7')).toBeInTheDocument()
    expect(tile(/Jugador 8/)).toBeDisabled()

    await fireEvent.click(screen.getByRole('button', { name: 'Al partido →' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(`/temporadas/2026-27/partidos/${MATCH}/directo`))
    expect(writes).toEqual([
      ...[2, 3, 4, 5, 6, 7].map((n) => ({ path: `/appearances/a-p${n}`, body: { status: 'jugado', starter: true } })),
      { path: '/appearances/a-p9', body: { status: 'convocado_sin_minutos' } },
    ])
  })

  test('completo sin portero: se avisa, sin bloquear', async () => {
    fakeServer()
    await open()
    await screen.findByText('0/7')
    for (const n of [2, 3, 4, 5, 6, 7, 8]) await fireEvent.click(tile(new RegExp(`Jugador ${n}$`)))

    expect(screen.getByTestId('sin-portero')).toHaveTextContent('Ningún portero de titular')
    expect(screen.getByRole('button', { name: 'Al partido →' })).toBeEnabled()
  })

  test('con el «Comienzo» ya pulsado, los titulares no se cambian: a la principal', async () => {
    fakeServer({ clock: { ...emptyClock, firstHalfStartedAt: '2020-01-01T11:02:00Z' } })
    const router = await open()

    await waitFor(() => expect(router.currentRoute.value.path).toBe(`/temporadas/2026-27/partidos/${MATCH}/directo`))
  })

  test('antes de abrirse el acta, dice cuándo se abre, sin convocados que tocar', async () => {
    fakeServer({ matchDate: '2099-11-22', reportOpensAt: '2099-11-22T09:00:00Z' })
    await open()

    expect(await screen.findByTestId('cerrado')).toHaveTextContent(/El acta se abre el 22\/11\/2099 \d\d:00/)
    expect(screen.queryByRole('button', { name: /Jugador/ })).not.toBeInTheDocument()
  })

  test('pasado el día del partido, el directo ya no se usa', async () => {
    fakeServer({ matchDate: '2020-11-22' })
    await open()

    expect(await screen.findByTestId('cerrado')).toHaveTextContent('El partido fue el Dom 22 nov: el directo ya no se usa')
  })

  test('✕ vuelve al acta', async () => {
    fakeServer()
    await open()

    await screen.findByText('0/7')
    expect(screen.getByRole('link', { name: 'Volver al acta' })).toHaveAttribute('href', `/temporadas/2026-27/partidos/${MATCH}`)
  })
})
