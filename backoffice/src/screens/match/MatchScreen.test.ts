import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import MatchScreen from './MatchScreen.vue'

// La pantalla del acta, de solo lectura (plan R7, §3 y decisiones 4, 5, 8 y 11; R7.14).

const MATCH = '44444444-4444-4444-8444-444444444444'
const TEAM = '11111111-1111-4111-8111-111111111111'
const RIVAL = '22222222-2222-4222-8222-222222222222'
const COMPETITION = '55555555-5555-4555-8555-555555555555'

function season(label: string) {
  const year = Number(label.slice(0, 4))
  return { id: `id-${year}`, label, startDate: `${year}-07-01`, endDate: `${year + 1}-06-30`, isCurrent: year === 2026, createdAt: 'x', updatedAt: 'x' }
}

const side = (teamId: string, name: string, isOwn: boolean, score?: number) => ({
  teamId,
  displayName: name,
  shortDisplayName: name,
  nameWithLetter: name,
  isOwn,
  score,
})

// Un partido jugado hace años, o uno por jugar dentro de muchos: así la hora de hoy no cambia la situación.
function match(fields: Record<string, unknown> = {}) {
  return {
    id: MATCH,
    competitionId: COMPETITION,
    roundId: 'r',
    roundNumber: 7,
    matchDate: '2020-11-22',
    kickoffTime: '12:00',
    isKickoffConfirmed: true,
    status: 'finalizado',
    venue: 'CANAL ISABEL II',
    home: side(TEAM, 'Celtic A', true, 3),
    away: side(RIVAL, 'C.D. Los Almendros B', false, 1),
    reportLoadedAt: null,
    removedFromReport: [],
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  }
}

const notPlayed = { matchDate: '2099-11-22', status: 'programado', home: side(TEAM, 'Celtic A', true), away: side(RIVAL, 'C.D. Los Almendros B', false) }

const competition = { id: COMPETITION, seasonId: 'id-2026', divisionLabel: 'PRIMERA CADETE', groupLabel: 'Grupo 4', displayName: 'x', createdAt: 'x', updatedAt: 'x' }
const team = { id: TEAM, category: 'cadete', letter: 'A', gender: 'masculino', modality: 'futbol_11', isOwn: true, clubName: 'Celtic', displayName: 'Celtic Cadete A', createdAt: 'x', updatedAt: 'x' }
const player = (id: string, fullName: string, shirtNumber: number | null) => ({ id, profileId: id, teamId: TEAM, seasonId: 'id-2026', fullName, shirtNumber, createdAt: 'x', updatedAt: 'x' })
const problem = (status: number, code: string) => Response.json({ type: 'about:blank', title: 'x', status, code }, { status })

interface Fake {
  match?: Record<string, unknown> | Response
  appearances?: unknown[]
  goals?: unknown[]
  cards?: unknown[]
  // Los partidos del equipo en la temporada, para el navegador.
  calendar?: unknown[]
}

function fakeServer(fake: Fake = {}) {
  const asked: string[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    asked.push(`${path}${url.search}`)
    if (path === `/matches/${MATCH}`) return fake.match instanceof Response ? fake.match : Response.json(match(fake.match))
    if (path === '/seasons') return Response.json([season('2026/27'), season('2025/26')])
    if (path === '/competitions') return Response.json(url.searchParams.get('seasonId') === 'id-2026' ? [competition] : [])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/players') return Response.json([player('p1', 'LUIS PÉREZ', 9), player('p2', 'ANA RUIZ', 1)])
    if (path === '/players/x') return Response.json(player('x', 'JUAN DEL OTRO', null))
    if (path === '/appearances') return Response.json(fake.appearances ?? [])
    if (path === '/goals') return Response.json({ data: fake.goals ?? [], total: (fake.goals ?? []).length, page: 1, perPage: 100 })
    if (path === '/cards') return Response.json(fake.cards ?? [])
    if (path === '/matches') {
      const data = fake.calendar ?? [match(fake.match instanceof Response ? {} : fake.match)]
      return Response.json({ data, total: data.length, page: 1, perPage: 100 })
    }
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
  return asked
}

const landing = (title: string) => defineComponent({ setup: () => () => h('h1', title) })

async function openReport(address = `/temporadas/2026-27/partidos/${MATCH}`) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: landing('Equipos') },
      { path: '/temporadas/:temporada/equipos/:id/resultados', component: landing('Resultados') },
      { path: '/temporadas/:temporada/competiciones/:id', component: landing('Competición') },
      { path: '/temporadas/:temporada/partidos/:id', component: MatchScreen },
    ],
  })
  await router.push(address)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  return router
}

const title = () => screen.findByRole('heading', { level: 1, name: 'PRIMERA CADETE · Grupo 4' })
const appearance = (playerId: string, fields: Record<string, unknown> = {}) => ({
  id: `a-${playerId}`,
  playerId,
  matchId: MATCH,
  teamId: TEAM,
  status: 'jugado',
  shirtNumber: null,
  changedFromReport: false,
  createdAt: 'x',
  updatedAt: 'x',
  ...fields,
})

afterEach(() => vi.unstubAllGlobals())

describe('la cabecera', () => {
  test('la competición, la vuelta a Resultados y el enlace a la jornada', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.getByRole('link', { name: '← Resultados de Cadete A' })).toHaveAttribute('href', `/temporadas/2026-27/equipos/${TEAM}/resultados`)
    expect(screen.getByRole('link', { name: 'Ver la jornada y la clasificación' })).toHaveAttribute(
      'href',
      `/temporadas/2026-27/competiciones/${COMPETITION}?jornada=7`,
    )
  })

  test('el marcador: los dos equipos, el resultado, «Finalizado», y la fecha, la hora y el campo', async () => {
    fakeServer()
    await openReport()
    await title()

    const board = within(screen.getByRole('region', { name: 'Marcador' }))
    expect(board.getByText('Celtic A')).toBeInTheDocument()
    expect(board.getByText('C.D. Los Almendros B')).toBeInTheDocument()
    expect(board.getByText('3 - 1')).toBeInTheDocument()
    expect(board.getByText('Finalizado')).toBeInTheDocument()
    expect(board.getByText('Dom 22 nov · 12:00 · CANAL ISABEL II')).toBeInTheDocument()
  })

  test('por jugar: «Por jugar» en el sitio del resultado', async () => {
    fakeServer({ match: notPlayed })
    await openReport()
    await title()

    const board = within(screen.getByRole('region', { name: 'Marcador' }))
    expect(board.getByText('Por jugar')).toBeInTheDocument()
    expect(board.queryByText('Finalizado')).not.toBeInTheDocument()
  })
})

describe('la situación del acta', () => {
  test('antes del partido: solo la convocatoria, sin goles ni tarjetas', async () => {
    const asked = fakeServer({ match: notPlayed })
    await openReport()
    await title()

    expect(screen.getByTestId('situacion')).toHaveTextContent('de momento solo se apunta la convocatoria')
    expect(screen.getByRole('heading', { level: 2, name: 'Convocatoria' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Goles' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Tarjetas' })).not.toBeInTheDocument()
    expect(asked).toContain(`/appearances?matchId=${MATCH}&teamId=${TEAM}`)
  })

  test('jugado sin acta: que se cargará sola, y con goles y tarjetas', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.getByTestId('situacion')).toHaveTextContent('El acta se cargará sola en cuanto la Federación la cierre.')
    expect(screen.getByRole('heading', { level: 2, name: 'Goles' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Tarjetas' })).toBeInTheDocument()
    expect(screen.getByText('No hay goles apuntados.')).toBeInTheDocument()
  })

  test('con el acta cargada: de dónde viene, con su fecha', async () => {
    fakeServer({ match: { reportLoadedAt: '2020-11-22T22:30:00Z' } })
    await openReport()
    await title()

    expect(screen.getByTestId('situacion')).toHaveTextContent(/Acta cargada de la Federación el 22\/11\/2020 \d\d:30\./)
  })
})

describe('lo apuntado, de solo lectura', () => {
  test('la convocatoria: la plantilla entera por dorsal, con los refuerzos', async () => {
    fakeServer({ appearances: [appearance('p1', { minutes: 70 }), appearance('x', { status: 'convocado_sin_minutos' })] })
    await openReport()
    await title()

    const table = within(screen.getByRole('table', { name: 'Convocatoria del Cadete A' }))
    const rows = table
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim()))
    expect(rows).toEqual([
      ['1', 'Ana Ruiz', 'No convocado', ''],
      ['9', 'Luis Pérez', 'Jugado', '70'],
      ['—', 'Juan del Otro De otro equipo', 'Convocado sin minutos', ''],
    ])
  })

  test('los goles y las tarjetas, con sus nombres', async () => {
    fakeServer({
      goals: [
        { id: 'g1', matchId: MATCH, scoringTeamId: TEAM, concedingTeamId: RIVAL, scorerPlayerId: 'p1', minute: 23, assisted: false, comment: 'De cabeza tras rechace', fromReport: true, createdAt: 'x', updatedAt: 'x' },
        { id: 'g2', matchId: MATCH, scoringTeamId: RIVAL, concedingTeamId: TEAM, minute: 80, assisted: false, comment: null, fromReport: true, createdAt: 'x', updatedAt: 'x' },
      ],
      cards: [{ id: 'c1', playerId: 'p2', matchId: MATCH, teamId: TEAM, type: 'roja', isSecondYellow: true, minute: 60, comment: null, fromReport: true, createdAt: 'x', updatedAt: 'x' }],
    })
    await openReport()
    await title()

    const goals = within(screen.getByRole('table', { name: 'Goles' }))
    expect(goals.getByText('Luis Pérez')).toBeInTheDocument()
    expect(goals.getByText('Jugador rival')).toBeInTheDocument()
    expect(goals.getByText('De cabeza tras rechace')).toHaveAttribute('title', 'De cabeza tras rechace')
    const cards = within(screen.getByRole('table', { name: 'Tarjetas' }))
    expect(cards.getByText('Ana Ruiz')).toBeInTheDocument()
    expect(cards.getByText('Segunda amarilla')).toBeInTheDocument()
  })
})

describe('«No se ha encontrado el partido»', () => {
  const notFound = () => screen.findByText('No se ha encontrado el partido')

  test('con otra temporada en la dirección', async () => {
    fakeServer()
    await openReport(`/temporadas/2025-26/partidos/${MATCH}`)
    await notFound()
    expect(screen.getByRole('link', { name: 'Ir a la portada' })).toBeInTheDocument()
  })

  test('entre dos rivales: lo dice el servidor', async () => {
    fakeServer({ match: problem(404, 'MATCH_NOT_FOUND') })
    await openReport()
    await notFound()
    expect(screen.getByText('MATCH_NOT_FOUND', { exact: false })).toBeInTheDocument()
  })

  test('la jornada de descanso', async () => {
    fakeServer({ match: { away: side(RIVAL, 'Equipo Fuera (No asignado)', false) } })
    await openReport()
    await notFound()
  })

  test('un código que no es de partido, sin preguntar al servidor', async () => {
    const asked = fakeServer()
    await openReport('/temporadas/2026-27/partidos/no-es-un-codigo')
    await notFound()
    expect(asked).toEqual([])
  })
})

describe('el navegador entre partidos (decisión 5g)', () => {
  // Las jornadas 6 a 9 del equipo en la liga; la 8, de descanso; y uno de la copa, que no sale.
  const other = (round: number, fields: Record<string, unknown> = {}) =>
    match({ id: `m-${round}`, roundNumber: round, matchDate: `2020-11-${String(round).padStart(2, '0')}`, ...fields })
  const calendar = [
    other(9, { home: side(RIVAL, 'RAYO D', false), away: side(TEAM, 'Celtic A', true) }),
    other(6),
    match(),
    other(8, { away: side('x', 'Equipo Fuera (No asignado)', false) }),
    other(9, { id: 'copa', competitionId: 'copa' }),
  ]
  const picker = () => screen.getByRole('combobox', { name: 'Partido' })

  test('cada opción, con la jornada, la fecha, en casa o fuera y el rival; la de descanso, bloqueada', async () => {
    fakeServer({ calendar })
    await openReport()
    await title()

    expect(picker()).toHaveTextContent('Jornada 7 · 22 nov · 🏠 C.D. Los Almendros B')
    await fireEvent.click(picker())
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Jornada 6 · 6 nov · 🏠 C.D. Los Almendros B',
      'Jornada 7 · 22 nov · 🏠 C.D. Los Almendros B',
      'Jornada 8 · 8 nov · Descansa',
      'Jornada 9 · 9 nov · ✈️ RAYO D',
    ])
    expect(options[2]).toHaveAttribute('aria-disabled', 'true')
  })

  test('«Siguiente» se salta la de descanso, y «Anterior» va al de antes', async () => {
    fakeServer({ calendar })
    const router = await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/temporadas/2026-27/partidos/m-9'))
    await router.push(`/temporadas/2026-27/partidos/${MATCH}`)
    await title()
    await fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/temporadas/2026-27/partidos/m-6'))
  })

  test('elegir otro partido en el selector abre su acta', async () => {
    fakeServer({ calendar })
    const router = await openReport()
    await title()

    await fireEvent.click(picker())
    await fireEvent.mouseDown(await screen.findByRole('option', { name: 'Jornada 6 · 6 nov · 🏠 C.D. Los Almendros B' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe('/temporadas/2026-27/partidos/m-6'))
  })

  test('en el primero, «Anterior» bloqueado; en el último, «Siguiente»', async () => {
    fakeServer({ calendar: [match(), other(9)] })
    await openReport()
    await title()

    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled()
  })

  test('con un solo partido, el acta se ve sin navegador', async () => {
    fakeServer({ calendar: [match()] })
    await openReport()
    await title()

    expect(screen.queryByRole('combobox', { name: 'Partido' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Marcador' })).toBeInTheDocument()
  })
})
