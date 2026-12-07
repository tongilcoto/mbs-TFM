import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import GoalSheet from './GoalSheet.vue'
import { pendingBanner } from './sheet'
import { forgetLives } from './store'

// La hoja del gol del directo (AD.10, maqueta 2; DW-49).

const MATCH = '44444444-4444-4444-8444-444444444444'
const TEAM = '11111111-1111-4111-8111-111111111111'
const RIVAL = '22222222-2222-4222-8222-222222222222'
const LIVE = `/temporadas/2026-27/partidos/${MATCH}/directo`

const side = (teamId: string, name: string, isOwn: boolean) => ({ teamId, displayName: name, shortDisplayName: name, nameWithLetter: name, isOwn })
const match = {
  id: MATCH, competitionId: 'c', roundId: 'r', roundNumber: 9, matchDate: '2020-11-22', kickoffTime: '12:00',
  isKickoffConfirmed: true, status: 'programado', home: side(TEAM, 'Celtic A', true), away: side(RIVAL, 'CD Rival', false),
  reportLoadedAt: null, reportOpensAt: '2020-01-01T00:00:00Z', removedFromReport: [], matchDurationMinutes: 60, minutesFromReport: false,
  clock: { firstHalfStartedAt: '2020-11-22T11:00:00Z', firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null },
  createdAt: 'x', updatedAt: 'x',
}
const team = { id: TEAM, category: 'infantil', letter: 'A', gender: 'masculino', modality: 'futbol_7', isOwn: true, clubName: 'x', displayName: 'x', createdAt: 'x', updatedAt: 'x' }
const player = (id: string, fullName: string, shirtNumber: number, position: string | null = null) => ({ id, profileId: id, teamId: TEAM, seasonId: 'id-2026', fullName, shirtNumber, position, createdAt: 'x', updatedAt: 'x' })
const roster = [player('p1', 'MARCOS RUIZ', 1, 'portero'), player('p9', 'PABLO GIL', 9), player('p4', 'HUGO SANZ', 4), player('p12', 'LEO RUIZ', 12)]
const row = (playerId: string, status: string, starter: boolean) => ({ id: `a-${playerId}`, playerId, matchId: MATCH, teamId: TEAM, status, shirtNumber: null, starter, reportStarter: false, changedFromReport: false, reportStatus: null, createdAt: 'x', updatedAt: 'x' })
const lineup = [row('p1', 'jugado', true), row('p9', 'jugado', true), row('p4', 'jugado', true), row('p12', 'convocado_sin_minutos', false)]

let writes: { method: string; path: string; body: Record<string, unknown> }[] = []

function fakeServer() {
  writes = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    if (request.method === 'POST' || request.method === 'PUT') {
      const body = (await request.json()) as Record<string, unknown>
      writes.push({ method: request.method, path, body })
      const id = request.method === 'POST' ? String(body.id) : path.split('/')[2]
      return Response.json({ id, matchId: MATCH, ...body }, { status: request.method === 'POST' ? 201 : 200 })
    }
    if (path === `/matches/${MATCH}`) return Response.json(match)
    if (path === '/seasons') return Response.json([{ id: 'id-2026', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, archivedAt: null, createdAt: 'x', updatedAt: 'x' }])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/players') return Response.json(roster)
    if (path === '/appearances') return Response.json(lineup)
    if (path === '/goals') return Response.json({ data: [], total: 0, page: 1, perPage: 100 })
    if (path === '/cards' || path === '/substitutions') return Response.json([])
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
}

// Cada prueba, con el almacén vacío: ni copia, ni cola, ni nada en memoria (AD.12).
beforeEach(() => {
  localStorage.clear()
  forgetLives()
})

afterEach(() => {
  vi.unstubAllGlobals()
  pendingBanner.value = undefined
})

async function open(query: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/temporadas/:temporada/partidos/:id/directo', component: defineComponent({ setup: () => () => h('h1', 'Principal') }) },
      { path: '/temporadas/:temporada/partidos/:id/directo/gol', component: GoalSheet },
    ],
  })
  await router.push(`${LIVE}/gol?${query}`)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  await screen.findByRole('button', { name: /En propia puerta/ })
  return router
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('la hoja del gol', () => {
  test('gol nuestro: el goleador de los del campo, y «Siguiente» ya lo graba con el id del móvil y el minuto (DW-49)', async () => {
    fakeServer()
    await open('equipo=club&minuto=34')

    expect(button('Celtic A')).toHaveAttribute('aria-pressed', 'true')
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button('Siguiente · 9 · Pablo Gil →'))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/goals', body: { matchId: MATCH, scoringTeamId: TEAM, scorerPlayerId: 'p9', minute: 34, ownGoal: false } })
    expect(String(writes[0]!.body.id)).toMatch(/^[0-9a-f-]{36}$/)
    expect(await screen.findByText('2 de 2 · cómo (opcional)')).toBeInTheDocument()
  })

  test('«Guardar» completa el gol y vuelve a la principal, que dirá lo grabado', async () => {
    fakeServer()
    const router = await open('equipo=club&minuto=34')
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button(/Siguiente/))
    await screen.findByText('2 de 2 · cómo (opcional)')

    await fireEvent.click(button('De jugada'))
    await fireEvent.click(button('Área pequeña'))
    await fireEvent.click(button('Guardar'))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(LIVE))
    // Por la cola, en orden: el alta y después la corrección (DW-47).
    await waitFor(() => expect(writes.map((w) => w.method)).toEqual(['POST', 'PUT']))
    const put = writes.find((w) => w.method === 'PUT')!
    expect(put.path).toBe(`/goals/${String(writes[0]!.body.id)}`)
    expect(put.body).toMatchObject({ scorerPlayerId: 'p9', minute: 34, playType: 'juego_abierto', zone: 'area_chica' })
    expect(pendingBanner.value).toBe("✓ Gol nuestro · 9 · Pablo Gil · 34'")
  })

  test('con asistencia, de quién, de la misma rejilla', async () => {
    fakeServer()
    await open('equipo=club&minuto=34')
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button(/Siguiente/))
    await screen.findByText('2 de 2 · cómo (opcional)')

    await fireEvent.click(button(/Con asistencia/))
    await fireEvent.click(await screen.findByRole('button', { name: /Hugo Sanz/ }))
    expect(button(/Asistencia de 4 · Hugo Sanz/)).toBeInTheDocument()
    await fireEvent.click(button('Guardar'))
    await waitFor(() => expect(writes.find((w) => w.method === 'PUT')?.body).toMatchObject({ assisted: true, assistPlayerId: 'p4' }))
  })

  test('gol rival: «Jugador rival», y encaja el portero del campo (D-153)', async () => {
    fakeServer()
    await open('equipo=rival&minuto=12')

    expect(screen.getByText('Jugador rival', { selector: 'p' })).toBeInTheDocument()
    await fireEvent.click(button('Siguiente →'))
    await waitFor(() => expect(writes[0]?.body).toMatchObject({ scoringTeamId: RIVAL, goalkeeperPlayerId: 'p1', minute: 12 }))
    expect(writes[0]!.body.scorerPlayerId).toBeUndefined()
  })

  test('gol rival en propia puerta: el nuestro que la mete', async () => {
    fakeServer()
    await open('equipo=rival&minuto=12')
    await fireEvent.click(button(/En propia puerta/))

    expect(screen.getByRole('heading', { name: 'Goleador · el nuestro que la mete' })).toBeInTheDocument()
    await fireEvent.click(button(/Hugo Sanz/))
    await fireEvent.click(button(/Siguiente/))
    await waitFor(() => expect(writes[0]?.body).toMatchObject({ scoringTeamId: RIVAL, ownGoal: true, scorerPlayerId: 'p4' }))
  })

  test('el banquillo, tras su tarjeta', async () => {
    fakeServer()
    await open('equipo=club&minuto=34')
    expect(screen.queryByRole('button', { name: /Leo Ruiz/ })).not.toBeInTheDocument()

    await fireEvent.click(button('🪑 Banquillo'))
    expect(button(/Leo Ruiz/)).toBeInTheDocument()
  })

  test('✕ antes de «Siguiente» no graba nada; después, el gol se queda sin detalle', async () => {
    fakeServer()
    const router = await open('equipo=club&minuto=34')
    await fireEvent.click(button('Cancelar'))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(LIVE))
    expect(writes).toHaveLength(0)

    await router.push(`${LIVE}/gol?equipo=club&minuto=34`)
    await screen.findByRole('button', { name: /En propia puerta/ })
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button(/Siguiente/))
    await screen.findByText('2 de 2 · cómo (opcional)')
    await fireEvent.click(button('Volver sin detalle'))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(LIVE))
    expect(pendingBanner.value).toBe("✓ Gol nuestro · 9 · Pablo Gil · 34' · sin detalle")
  })
})
