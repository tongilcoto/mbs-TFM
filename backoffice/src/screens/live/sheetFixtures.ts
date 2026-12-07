// Lo que comparten las pruebas de las hojas del directo: un Fútbol 7 con el reloj en marcha, cuatro titulares y dos
// en el banquillo, y un servidor falso que apunta lo que se escribe.
import { render, screen } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { vi } from 'vitest'
import { type Component, defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'

export const MATCH = '44444444-4444-4444-8444-444444444444'
export const TEAM = '11111111-1111-4111-8111-111111111111'
const RIVAL = '22222222-2222-4222-8222-222222222222'
export const LIVE = `/temporadas/2026-27/partidos/${MATCH}/directo`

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
const roster = [player('p1', 'MARCOS RUIZ', 1, 'portero'), player('p9', 'PABLO GIL', 9), player('p4', 'HUGO SANZ', 4), player('p7', 'DANI ROS', 7), player('p12', 'LEO RUIZ', 12), player('p13', 'SAÚL GIL', 13)]
const row = (playerId: string, status: string, starter: boolean) => ({ id: `a-${playerId}`, playerId, matchId: MATCH, teamId: TEAM, status, shirtNumber: null, starter, reportStarter: false, changedFromReport: false, reportStatus: null, createdAt: 'x', updatedAt: 'x' })
const lineup = [row('p1', 'jugado', true), row('p9', 'jugado', true), row('p4', 'jugado', true), row('p7', 'jugado', true), row('p12', 'convocado_sin_minutos', false), row('p13', 'convocado_sin_minutos', false)]

export const card = (id: string, playerId: string, type: string) => ({ id, playerId, matchId: MATCH, teamId: TEAM, type, isSecondYellow: false, minute: 10, comment: null, fromReport: false, createdAt: 'x', updatedAt: 'x' })

export let writes: { method: string; path: string; body: Record<string, unknown> }[] = []

export function fakeServer(fields: { cards?: unknown[] } = {}) {
  writes = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    if (request.method === 'POST' || request.method === 'PUT') {
      const body = (await request.json()) as Record<string, unknown>
      writes.push({ method: request.method, path, body })
      return Response.json({ id: body.id ?? path.split('/')[2], ...body }, { status: request.method === 'POST' ? 201 : 200 })
    }
    if (request.method === 'DELETE') {
      writes.push({ method: 'DELETE', path, body: {} })
      return new Response(null, { status: 204 })
    }
    if (path === `/matches/${MATCH}`) return Response.json(match)
    if (path === '/seasons') return Response.json([{ id: 'id-2026', label: '2026/27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true, archivedAt: null, createdAt: 'x', updatedAt: 'x' }])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/players') return Response.json(roster)
    if (path === '/appearances') return Response.json(lineup)
    if (path === '/goals') return Response.json({ data: [], total: 0, page: 1, perPage: 100 })
    if (path === '/cards') return Response.json(fields.cards ?? [])
    if (path === '/substitutions') return Response.json([])
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
}

export async function openSheet(sheet: string, component: Component, query: string, ready: RegExp) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/temporadas/:temporada/partidos/:id/directo', component: defineComponent({ setup: () => () => h('h1', 'Principal') }) },
      { path: `/temporadas/:temporada/partidos/:id/directo/${sheet}`, component },
    ],
  })
  await router.push(`${LIVE}/${sheet}?${query}`)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  await screen.findByRole('button', { name: ready })
  return router
}
