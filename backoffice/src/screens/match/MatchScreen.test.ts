import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import MatchScreen from './MatchScreen.vue'
import { madridNow } from './report'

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
    // Un cadete: su duración, y el acta no calcula los minutos (D-160, DW-35).
    matchDurationMinutes: 80,
    minutesFromReport: false,
    // Se abre dos horas antes de las 12:00 de Madrid (D-164); sin reloj del directo (DW-51).
    reportOpensAt: '2020-11-22T09:00:00Z',
    clock: { firstHalfStartedAt: null, firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null },
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  }
}

const notPlayed = {
  matchDate: '2099-11-22',
  reportOpensAt: '2099-11-22T09:00:00Z',
  status: 'programado',
  home: side(TEAM, 'Celtic A', true),
  away: side(RIVAL, 'C.D. Los Almendros B', false),
}

const competition = { id: COMPETITION, seasonId: 'id-2026', divisionLabel: 'PRIMERA CADETE', groupLabel: 'Grupo 4', displayName: 'x', createdAt: 'x', updatedAt: 'x' }
const team = { id: TEAM, category: 'cadete', letter: 'A', gender: 'masculino', modality: 'futbol_11', isOwn: true, clubName: 'Celtic', displayName: 'Celtic Cadete A', createdAt: 'x', updatedAt: 'x' }
const TEAM_B = '66666666-6666-4666-8666-666666666666'
const teamB = { ...team, id: TEAM_B, letter: 'B', displayName: 'Celtic Cadete B' }
const player = (id: string, fullName: string, shirtNumber: number | null, teamId = TEAM) => ({ id, profileId: id, teamId, seasonId: 'id-2026', fullName, shirtNumber, createdAt: 'x', updatedAt: 'x' })
const problem = (status: number, code: string) => Response.json({ type: 'about:blank', title: 'x', status, code }, { status })

interface Fake {
  match?: Record<string, unknown> | Response
  appearances?: unknown[]
  goals?: unknown[]
  cards?: unknown[]
  // Los partidos del equipo en la temporada, para el navegador.
  calendar?: unknown[]
  // La temporada 2026/27, archivada (5f).
  archived?: boolean
  // Las ausencias de la plantilla (plan R8, DW-29), o una respuesta de error.
  absences?: unknown[] | Response
  // Los avisos de sanción del partido (plan R10, DW-44): por omisión, ninguno.
  notices?: unknown[] | Response
}

// Lo que la pantalla ha escrito, en orden, y la convocatoria guardada, que cambia con lo escrito.
let writes: { method: string; path: string; body?: Record<string, unknown> }[] = []
let stored: Record<string, unknown>[] = []
let storedGoals: Record<string, unknown>[] = []
let storedCards: Record<string, unknown>[] = []
// Lo que responde el servidor al apuntar una tarjeta, si no la guarda.
let cardRefusal: Response | undefined

function fakeServer(fake: Fake = {}) {
  const asked: string[] = []
  writes = []
  stored = (fake.appearances ?? []) as Record<string, unknown>[]
  storedGoals = (fake.goals ?? []) as Record<string, unknown>[]
  storedCards = (fake.cards ?? []) as Record<string, unknown>[]
  cardRefusal = undefined
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    if (request.method !== 'GET') {
      const body = request.method === 'DELETE' ? undefined : ((await request.json()) as Record<string, unknown>)
      writes.push({ method: request.method, path, body })
      const id = path.split('/')[2]
      if (path.startsWith('/goals')) return goalWrite(request.method, id, body)
      if (path.startsWith('/cards')) return cardWrite(request.method, id, body)
      if (request.method === 'POST') {
        const created = appearance(String(body!.playerId), { ...body, id: `a-${String(body!.playerId)}` })
        stored = [...stored, created]
        return Response.json(created, { status: 201 })
      }
      if (request.method === 'DELETE') {
        stored = stored.filter((row) => row.id !== id)
        return new Response(null, { status: 204 })
      }
      const minutes = body!.status === 'convocado_sin_minutos' ? { minutes: null } : {}
      stored = stored.map((row) => (row.id === id ? { ...row, ...body, ...minutes } : row))
      return Response.json(stored.find((row) => row.id === id))
    }
    asked.push(`${path}${url.search}`)
    if (path === `/matches/${MATCH}`) return fake.match instanceof Response ? fake.match : Response.json(match(fake.match))
    if (path === '/seasons')
      return Response.json([{ ...season('2026/27'), archivedAt: fake.archived ? '2027-08-01T00:00:00Z' : null }, season('2025/26')])
    if (path === '/competitions') return Response.json(url.searchParams.get('seasonId') === 'id-2026' ? [competition] : [])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/seasons/id-2026/registrations')
      return Response.json([team, teamB].map((registered) => ({ team: registered, seasonId: 'id-2026', competitions: [] })))
    if (path === '/players' && url.searchParams.get('teamId') === TEAM_B)
      return Response.json([player('x', 'JUAN DEL OTRO', null, TEAM_B), player('b2', 'LUISA OTERO', 4, TEAM_B)])
    if (path === '/players') return Response.json([player('p1', 'LUIS PÉREZ', 9), player('p2', 'ANA RUIZ', 1)])
    if (path === '/players/x') return Response.json(player('x', 'JUAN DEL OTRO', null, TEAM_B))
    if (path === '/appearances') return Response.json(stored)
    if (path === '/goals') return Response.json({ data: storedGoals, total: storedGoals.length, page: 1, perPage: 100 })
    if (path === '/cards') return Response.json(storedCards)
    if (path === '/sanction-notices') return fake.notices instanceof Response ? fake.notices : Response.json(fake.notices ?? [])
    if (path === '/absences') return fake.absences instanceof Response ? fake.absences : Response.json(fake.absences ?? [])
    if (path === '/matches') {
      const data = fake.calendar ?? [match(fake.match instanceof Response ? {} : fake.match)]
      return Response.json({ data, total: data.length, page: 1, perPage: 100 })
    }
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
  return asked
}

// Los goles guardados cambian con lo escrito: el alta, el gol entero al corregir y el borrado.
function goalWrite(method: string, id: string | undefined, body: Record<string, unknown> | undefined) {
  if (method === 'POST') {
    const created = goal('g-new', { ...body, concedingTeamId: body!.scoringTeamId === TEAM ? RIVAL : TEAM })
    storedGoals = [...storedGoals, created]
    return Response.json(created, { status: 201 })
  }
  if (method === 'DELETE') {
    storedGoals = storedGoals.filter((row) => row.id !== id)
    return new Response(null, { status: 204 })
  }
  storedGoals = storedGoals.map((row) => (row.id === id ? { ...row, ...body } : row))
  return Response.json(storedGoals.find((row) => row.id === id))
}

// Las tarjetas, igual: el alta (o lo que responda el servidor si no la guarda), la tarjeta entera y el borrado.
function cardWrite(method: string, id: string | undefined, body: Record<string, unknown> | undefined) {
  if (method === 'POST') {
    if (cardRefusal) return cardRefusal
    const created = card('c-new', body)
    storedCards = [...storedCards, created]
    return Response.json(created, { status: 201 })
  }
  if (method === 'DELETE') {
    storedCards = storedCards.filter((row) => row.id !== id)
    return new Response(null, { status: 204 })
  }
  storedCards = storedCards.map((row) => (row.id === id ? { ...row, ...body } : row))
  return Response.json(storedCards.find((row) => row.id === id))
}

const card = (id: string, fields: Record<string, unknown> = {}) => ({
  id,
  playerId: 'p1',
  matchId: MATCH,
  teamId: TEAM,
  type: 'amarilla',
  isSecondYellow: false,
  comment: null,
  fromReport: false,
  createdAt: 'x',
  updatedAt: 'x',
  ...fields,
})

const goal = (id: string, fields: Record<string, unknown> = {}) => ({
  id,
  matchId: MATCH,
  scoringTeamId: TEAM,
  concedingTeamId: RIVAL,
  assisted: false,
  ownGoal: false,
  comment: null,
  fromReport: false,
  createdAt: 'x',
  updatedAt: 'x',
  ...fields,
})

const landing = (title: string) => defineComponent({ setup: () => () => h('h1', title) })

async function openReport(address = `/temporadas/2026-27/partidos/${MATCH}`) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: landing('Equipos') },
      { path: '/temporadas/:temporada/equipos/:id/resultados', component: landing('Resultados') },
      { path: '/temporadas/:temporada/competiciones/:id', component: landing('Competición') },
      { path: '/temporadas/:temporada/partidos/:id', component: MatchScreen },
      { path: '/temporadas/:temporada/partidos/:id/directo', component: landing('Directo') },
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
  reportStatus: null,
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

  test('abierta antes de la hora (D-164): goles y tarjetas, y la convocatoria aún «Convocado»', async () => {
    // Abierta desde hace mucho, aunque el partido es dentro de muchos años: lo que manda es `reportOpensAt` (AD.7).
    fakeServer({ match: { ...notPlayed, reportOpensAt: '2020-01-01T00:00:00Z' }, appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
    await openReport()
    await title()

    expect(screen.getByTestId('situacion')).toHaveTextContent('El acta se cargará sola en cuanto la Federación la cierre.')
    expect(screen.getByRole('heading', { level: 2, name: 'Goles' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Tarjetas' })).toBeInTheDocument()
    expect(screen.getAllByText('Convocado').length).toBeGreaterThan(0)
    expect(screen.queryByText('Convocado sin minutos')).not.toBeInTheDocument()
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

describe('el aviso de los minutos (DW-35)', () => {
  test('jugado, en una categoría sin duración: los minutos se apuntan a mano', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.getByTestId('minutos')).toHaveTextContent('los minutos de cada jugador no se calculan: se apuntan a mano.')
  })

  test('con el acta cargada, también', async () => {
    fakeServer({ match: { reportLoadedAt: '2020-11-22T22:30:00Z' } })
    await openReport()
    await title()

    expect(screen.getByTestId('minutos')).toBeInTheDocument()
  })

  test('en una categoría en la que el acta calcula los minutos, sin aviso (D-160)', async () => {
    fakeServer({ match: { matchDurationMinutes: 90, minutesFromReport: true } })
    await openReport()
    await title()

    expect(screen.queryByTestId('minutos')).not.toBeInTheDocument()
  })

  test('antes del partido, sin aviso', async () => {
    fakeServer({ match: notPlayed })
    await openReport()
    await title()

    expect(screen.queryByTestId('minutos')).not.toBeInTheDocument()
  })
})

describe('el titular y la demarcación en la convocatoria (DW-56, DW-57)', () => {
  test('la columna «Demarcación»; sin ella, una raya', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.getByRole('columnheader', { name: 'Demarcación' })).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Luis Pérez/ })
    expect(within(row).getByRole('cell', { name: '—' })).toBeInTheDocument()
  })

  test('en un «Jugado», «Titular» se marca y se guarda', async () => {
    fakeServer({ appearances: [appearance('p1', { starter: false })] })
    await openReport()
    await title()

    const toggle = screen.getByRole('button', { name: 'Titular, Luis Pérez' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await fireEvent.click(toggle)
    await waitFor(() => expect(writes).toContainEqual({ method: 'PATCH', path: '/appearances/a-p1', body: { starter: true } }))
  })

  test('el titular que trajo el acta no se quita: el botón, marcado y bloqueado', async () => {
    fakeServer({ match: { reportLoadedAt: '2020-11-22T22:30:00Z' }, appearances: [appearance('p1', { starter: true, reportStarter: true, reportStatus: 'jugado' })] })
    await openReport()
    await title()

    const toggle = screen.getByRole('button', { name: 'Titular, Luis Pérez' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toBeDisabled()
  })

  test('en una temporada archivada, solo el texto «Titular»', async () => {
    fakeServer({ archived: true, appearances: [appearance('p1', { starter: true })] })
    await openReport()
    await title()

    expect(screen.queryByRole('button', { name: 'Titular, Luis Pérez' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Luis Pérez/ })).getByText('Titular')).toBeInTheDocument()
  })
})

describe('el marcador provisional (DW-50)', () => {
  test('sin el resultado oficial, el de los goles apuntados, «Sin confirmar»', async () => {
    fakeServer({ match: { status: 'programado', home: side(TEAM, 'Celtic A', true), away: side(RIVAL, 'C.D. Los Almendros B', false) }, goals: [goal('g1'), goal('g2', { scoringTeamId: RIVAL, concedingTeamId: TEAM }), goal('g3')] })
    await openReport()
    await title()

    const board = within(screen.getByRole('region', { name: 'Marcador' }))
    expect(board.getByText('2 - 1')).toBeInTheDocument()
    expect(screen.getByTestId('estado-marcador')).toHaveTextContent('Sin confirmar')
  })

  test('con el oficial, el oficial', async () => {
    fakeServer({ goals: [goal('g1')] })
    await openReport()
    await title()

    expect(within(screen.getByRole('region', { name: 'Marcador' })).getByText('3 - 1')).toBeInTheDocument()
    expect(screen.getByTestId('estado-marcador')).toHaveTextContent('Finalizado')
  })
})

describe('«▶ Directo» (DW-54)', () => {
  // El de hoy, con el acta ya abierta: el directo solo se ve el día del partido.
  const today = { matchDate: madridNow(new Date()).slice(0, 10), reportOpensAt: '2020-01-01T00:00:00Z', kickoffTime: '23:59' }

  test('el día del partido, con el acta abierta y sin cargar, lleva al directo', async () => {
    fakeServer({ match: today })
    const router = await openReport()
    await title()

    await fireEvent.click(screen.getByRole('link', { name: '▶ Directo' }))
    await waitFor(() => expect(router.currentRoute.value.path).toBe(`/temporadas/2026-27/partidos/${MATCH}/directo`))
  })

  test('antes de abrirse el acta, con ella cargada, en una temporada archivada o pasado el día, no sale', async () => {
    for (const fake of [
      { match: notPlayed },
      { match: { ...today, reportLoadedAt: '2020-11-22T22:30:00Z' } },
      { match: today, archived: true },
      // Pasado el día del partido (DW-54).
      {},
    ]) {
      fakeServer(fake)
      await openReport()
      await title()
      expect(screen.queryByRole('link', { name: '▶ Directo' })).not.toBeInTheDocument()
      cleanup()
    }
  })
})

describe('el reloj del directo (DW-51)', () => {
  test('con marcas, de solo lectura y diciendo que se tomó desde el móvil', async () => {
    fakeServer({
      match: {
        clock: { firstHalfStartedAt: '2020-11-22T11:02:00Z', firstHalfEndedAt: null, secondHalfStartedAt: null, secondHalfEndedAt: null },
      },
    })
    await openReport()
    await title()

    expect(screen.getByTestId('reloj')).toHaveTextContent(/^.*Reloj del directo, tomado desde el móvil: 1ª parte desde \d\d:02\.$/)
  })

  test('sin marcas, sin aviso', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.queryByTestId('reloj')).not.toBeInTheDocument()
  })
})

describe('lo apuntado', () => {
  test('la convocatoria: la plantilla entera por dorsal, con los refuerzos y el nombre de su equipo', async () => {
    fakeServer({ appearances: [appearance('p1', { minutes: 70 }), appearance('x', { status: 'convocado_sin_minutos' })] })
    await openReport()
    await title()

    const names = within(screen.getByRole('table', { name: 'Convocatoria del Cadete A' }))
      .getAllByRole('row')
      .slice(1)
      .map((row) => [row.querySelector('.name')?.textContent?.replace(/\s+/g, ' ').trim(), row.querySelector('.state')?.textContent])
    expect(names).toEqual([
      ['Ana Ruiz', 'No convocado'],
      ['Luis Pérez', 'Jugado'],
      ['Juan del Otro, Cadete B', 'Convocado sin minutos'],
    ])
  })

  test('los goles y las tarjetas, con sus nombres', async () => {
    fakeServer({
      goals: [
        { id: 'g1', matchId: MATCH, scoringTeamId: TEAM, concedingTeamId: RIVAL, scorerPlayerId: 'p1', minute: 23, assisted: false, ownGoal: false, comment: 'De cabeza tras rechace', fromReport: true, createdAt: 'x', updatedAt: 'x' },
        { id: 'g2', matchId: MATCH, scoringTeamId: RIVAL, concedingTeamId: TEAM, minute: 80, assisted: false, ownGoal: false, comment: null, fromReport: true, createdAt: 'x', updatedAt: 'x' },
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

describe('apuntar la convocatoria (R7.16)', () => {
  const rowOf = (name: string) => screen.getByText(name).closest('tr') as HTMLElement
  const stateIn = (name: string) => rowOf(name).querySelector('.state')?.textContent
  const button = (name: string | RegExp) => screen.getByRole('button', { name })

  describe('antes de la hora de comienzo', () => {
    test('la cabecera cuenta los de cada estado', async () => {
      fakeServer({ match: notPlayed, appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
      await openReport()
      await title()
      expect(screen.getByTestId('cuenta-convocatoria')).toHaveTextContent('1 convocado · 0 de baja o sancionados · 1 sin convocar')
    })

    test('sin nadie marcado, «Apuntar» bloqueado; marcar a dos y «Apuntar» los deja «Convocado»', async () => {
      fakeServer({ match: notPlayed })
      await openReport()
      await title()
      expect(button('Apuntar (0)')).toBeDisabled()

      await fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' }))
      await fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar a Ana Ruiz' }))
      await fireEvent.click(button('Apuntar (2)'))

      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Convocado'))
      expect(stateIn('Ana Ruiz')).toBe('Convocado')
      expect(writes.map((write) => [write.method, write.body?.playerId, write.body?.status, write.body?.teamId])).toEqual([
        ['POST', 'p2', 'convocado_sin_minutos', TEAM],
        ['POST', 'p1', 'convocado_sin_minutos', TEAM],
      ])
    })

    test('elegir «Baja médica» marca la casilla y apunta con ese estado; pulsarlo otra vez lo quita', async () => {
      fakeServer({ match: notPlayed })
      await openReport()
      await title()
      const sick = within(rowOf('Luis Pérez')).getByRole('button', { name: 'Baja médica' })

      await fireEvent.click(sick)
      expect(sick).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' })).toBeChecked()
      await fireEvent.click(sick)
      expect(sick).toHaveAttribute('aria-pressed', 'false')

      await fireEvent.click(within(rowOf('Luis Pérez')).getByRole('button', { name: 'Sancionado' }))
      await fireEvent.click(button('Apuntar (1)'))
      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Sancionado'))
      expect(writes[0]?.body?.status).toBe('sancionado')
    })

    test('un convocado solo tiene «Anular», que lo deja sin convocar', async () => {
      fakeServer({ match: notPlayed, appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
      await openReport()
      await title()
      expect(screen.queryByRole('checkbox', { name: 'Marcar a Luis Pérez' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Ha jugado, Luis Pérez' })).not.toBeInTheDocument()

      await fireEvent.click(button('Anular, Luis Pérez'))
      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('No convocado'))
      expect(writes).toEqual([{ method: 'DELETE', path: '/appearances/a-p1', body: undefined }])
    })

    test('sin «Ha jugado» en bloque ni caja de minutos', async () => {
      fakeServer({ match: notPlayed })
      await openReport()
      await title()
      expect(screen.queryByRole('button', { name: /^Ha jugado/ })).not.toBeInTheDocument()
    })
  })

  describe('desde la hora de comienzo', () => {
    test('«Ha jugado» y «Apuntar» cuentan cada uno a los marcados que les tocan', async () => {
      fakeServer({ appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
      await openReport()
      await title()
      await fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' }))
      await fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar a Ana Ruiz' }))
      expect(button('Ha jugado (1)')).toBeEnabled()
      expect(button('Apuntar (1)')).toBeEnabled()

      await fireEvent.click(button('Ha jugado (1)'))
      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Jugado'))
      expect(writes).toEqual([{ method: 'PATCH', path: '/appearances/a-p1', body: { status: 'jugado' } }])
    })

    test('el icono «Ha jugado» de una fila; y «Anular» a un «Jugado» lo vuelve a «Convocado sin minutos»', async () => {
      fakeServer({ appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
      await openReport()
      await title()

      await fireEvent.click(button('Ha jugado, Luis Pérez'))
      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Jugado'))
      await fireEvent.click(button('Anular, Luis Pérez'))
      await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Convocado sin minutos'))
      expect(writes.map((write) => write.body)).toEqual([{ status: 'jugado' }, { status: 'convocado_sin_minutos' }])
    })

    test('solo los «Jugado» tienen caja de minutos; lo escrito se guarda al salir de ella', async () => {
      fakeServer({ appearances: [appearance('p1')] })
      await openReport()
      await title()
      expect(screen.queryByRole('textbox', { name: 'Minutos de Ana Ruiz' })).not.toBeInTheDocument()

      const box = screen.getByRole('textbox', { name: 'Minutos de Luis Pérez' })
      await fireEvent.update(box, '70')
      await fireEvent.change(box)
      await waitFor(() => expect(writes).toEqual([{ method: 'PATCH', path: '/appearances/a-p1', body: { minutes: 70 } }]))
    })

    test('unos minutos de más de 120 no se guardan, y la caja dice por qué', async () => {
      fakeServer({ appearances: [appearance('p1')] })
      await openReport()
      await title()

      const box = screen.getByRole('textbox', { name: 'Minutos de Luis Pérez' })
      await fireEvent.update(box, '121')
      await fireEvent.change(box)
      expect(box).toHaveAttribute('aria-invalid', 'true')
      expect(box).toHaveAccessibleDescription('Los minutos van de 1 a 120')
      expect(writes).toEqual([])
    })

    test('vaciar la caja deja al jugador «Jugado» sin minutos, en dos pasos (decisión 1 de R7.16)', async () => {
      fakeServer({ appearances: [appearance('p1', { minutes: 70 })] })
      await openReport()
      await title()

      const box = screen.getByRole('textbox', { name: 'Minutos de Luis Pérez' })
      await fireEvent.update(box, '')
      await fireEvent.change(box)
      await waitFor(() => expect(writes).toHaveLength(2))
      expect(writes.map((write) => write.body)).toEqual([{ status: 'convocado_sin_minutos' }, { status: 'jugado' }])
      await waitFor(() => expect(screen.getByRole('textbox', { name: 'Minutos de Luis Pérez' })).toHaveValue(''))
      expect(stateIn('Luis Pérez')).toBe('Jugado')
    })

    test('si el servidor no guarda, lo dice encima de la tabla', async () => {
      fakeServer({ appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
      await openReport()
      await title()
      vi.stubGlobal('fetch', async () => problem(422, 'STATUS_CHANGE_NOT_ALLOWED'))

      await fireEvent.click(button('Ha jugado, Luis Pérez'))
      expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar: Ese cambio no se puede hacer')
    })
  })

  describe('con el acta cargada (5c)', () => {
    test('el recuadro que dice que es la del acta y se puede corregir, y la marca en lo cambiado', async () => {
      fakeServer({
        match: { reportLoadedAt: '2020-11-22T22:30:00Z', removedFromReport: [{ playerId: 'p2', teamId: TEAM, status: 'jugado' }] },
        appearances: [appearance('p1', { changedFromReport: true })],
      })
      await openReport()
      await title()

      expect(screen.getByTestId('recuadro-acta')).toHaveTextContent('Es la convocatoria del acta de la Federación. Se puede corregir')
      expect(within(rowOf('Luis Pérez')).getByText('Cambiado por el club')).toBeInTheDocument()
      expect(within(rowOf('Ana Ruiz')).getByText('Cambiado por el club')).toBeInTheDocument()
    })

    test('lo que trajo el acta no se quita: sin «Anular» en su «Jugado» ni en su suplente, que sí sube a «Jugado»', async () => {
      fakeServer({
        match: { reportLoadedAt: '2020-11-22T22:30:00Z' },
        appearances: [
          appearance('p1', { reportStatus: 'jugado' }),
          appearance('p2', { status: 'convocado_sin_minutos', reportStatus: 'convocado_sin_minutos' }),
        ],
      })
      await openReport()
      await title()

      expect(screen.queryByRole('button', { name: 'Anular, Luis Pérez' })).not.toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Minutos de Luis Pérez' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Anular, Ana Ruiz' })).not.toBeInTheDocument()

      await fireEvent.click(button('Ha jugado, Ana Ruiz'))
      await waitFor(() => expect(stateIn('Ana Ruiz')).toBe('Jugado'))
      // Pasado a «Jugado» por el club, vuelve a como lo trajo el acta.
      expect(button('Anular, Ana Ruiz')).toBeInTheDocument()
    })

    test('sin el acta cargada, ni recuadro ni marca', async () => {
      fakeServer({ appearances: [appearance('p1')] })
      await openReport()
      await title()
      expect(screen.queryByTestId('recuadro-acta')).not.toBeInTheDocument()
      expect(screen.queryByText('Cambiado por el club')).not.toBeInTheDocument()
    })
  })

  describe('«+ De otro equipo del club» (decisión 3)', () => {
    test('busca solo en las plantillas de otros equipos del club, y «Apuntar» lo deja convocado con el equipo del partido', async () => {
      fakeServer({ match: notPlayed })
      await openReport()
      await title()

      await fireEvent.click(button('+ De otro equipo del club'))
      const search = await screen.findByRole('textbox', { name: 'Nombre del jugador' })
      await fireEvent.update(search, 'lu')
      // «Luis Pérez» es de este equipo: no sale. «Luisa Otero», del Cadete B, sí.
      const found = await screen.findAllByRole('radio')
      expect(found).toHaveLength(1)
      expect(found[0]!.closest('label')).toHaveTextContent('Luisa Otero')
      expect(found[0]!.closest('label')).toHaveTextContent('Cadete B')

      await fireEvent.click(found[0]!)
      await fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
      await waitFor(() => expect(writes).toHaveLength(1))
      expect(writes[0]).toMatchObject({ method: 'POST', body: { playerId: 'b2', teamId: TEAM, status: 'convocado_sin_minutos' } })
    })
  })
})

describe('el aviso de las ausencias en la convocatoria (plan R8, DW-29)', () => {
  const rowOf = (name: string) => screen.getByText(name).closest('tr') as HTMLElement
  const stateIn = (name: string) => rowOf(name).querySelector('.state')?.textContent
  const pressed = (name: string, choice: string) => within(rowOf(name)).getByRole('button', { name: choice })
  // El partido, el 22 de noviembre de 2099.
  const absence = (playerId: string, fields: Record<string, unknown> = {}) => ({
    id: `${playerId}-${String(fields.type ?? 'lesion')}`,
    playerId,
    type: 'lesion',
    startDate: '2099-11-15',
    isActive: true,
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  })

  test('una sola petición más, las ausencias de la plantilla', async () => {
    const asked = fakeServer({ match: notPlayed })
    await openReport()
    await title()
    expect(asked.filter((a) => a.startsWith('/absences'))).toEqual([`/absences?teamId=${TEAM}&seasonId=id-2026`])
  })

  test('una lesión que cubre el día: el aviso junto al nombre, la casilla marcada y «Baja médica» elegido; nada se apunta todavía', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1')] })
    await openReport()
    await title()

    expect(within(rowOf('Luis Pérez')).getByText('Lesión desde 15 nov')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' })).toBeChecked()
    expect(pressed('Luis Pérez', 'Baja médica')).toHaveAttribute('aria-pressed', 'true')
    expect(writes).toEqual([])

    await fireEvent.click(screen.getByRole('button', { name: 'Apuntar (1)' }))
    await waitFor(() => expect(stateIn('Luis Pérez')).toBe('Baja médica'))
    expect(writes.map((write) => [write.method, write.body?.playerId, write.body?.status])).toEqual([['POST', 'p1', 'baja_medica']])
  })

  test('una sanción: «Sancionado»; con lesión y sanción a la vez, gana la sanción', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1'), absence('p1', { type: 'sancion', startDate: '2099-11-20' }), absence('p2', { type: 'sancion' })] })
    await openReport()
    await title()

    expect(pressed('Luis Pérez', 'Sancionado')).toHaveAttribute('aria-pressed', 'true')
    expect(within(rowOf('Luis Pérez')).getByText('Lesión desde 15 nov · Sanción desde 20 nov')).toBeInTheDocument()
    expect(pressed('Ana Ruiz', 'Sancionado')).toHaveAttribute('aria-pressed', 'true')
  })

  test('«Otro motivo», solo el aviso', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1', { type: 'otro' })] })
    await openReport()
    await title()

    expect(within(rowOf('Luis Pérez')).getByText('Otro motivo desde 15 nov')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' })).not.toBeChecked()
  })

  test('la que no cubre el día no avisa', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1', { actualReturnDate: '2099-11-22' }), absence('p2', { startDate: '2099-11-23' })] })
    await openReport()
    await title()

    expect(screen.queryByText(/desde/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apuntar (0)' })).toBeDisabled()
  })

  test('ya apuntado, solo el aviso: lo apuntado manda', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1')], appearances: [appearance('p1', { status: 'convocado_sin_minutos' })] })
    await openReport()
    await title()

    expect(within(rowOf('Luis Pérez')).getByText('Lesión desde 15 nov')).toBeInTheDocument()
    expect(stateIn('Luis Pérez')).toBe('Convocado')
    expect(screen.getByRole('button', { name: 'Apuntar (0)' })).toBeDisabled()
  })

  test('desmarcar se respeta al guardar a otro, sin recargar', async () => {
    fakeServer({ match: notPlayed, absences: [absence('p1'), absence('p2', { type: 'sancion' })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' }))
    await fireEvent.click(screen.getByRole('button', { name: 'Apuntar (1)' }))
    await waitFor(() => expect(stateIn('Ana Ruiz')).toBe('Sancionado'))

    expect(screen.getByRole('checkbox', { name: 'Marcar a Luis Pérez' })).not.toBeChecked()
    expect(pressed('Luis Pérez', 'Baja médica')).toHaveAttribute('aria-pressed', 'false')
  })

  test('si la petición falla, el acta se ve sin avisos', async () => {
    fakeServer({ match: notPlayed, absences: Response.json({ code: 'DATABASE_UNAVAILABLE', status: 503, title: 'x', type: 'x' }, { status: 503 }) })
    await openReport()
    await title()

    expect(stateIn('Luis Pérez')).toBe('No convocado')
    expect(screen.queryByText(/desde/)).not.toBeInTheDocument()
  })
})

describe('los goles (R7.17)', () => {
  const form = () => within(screen.getByRole('dialog'))
  const goalWrites = () => writes.filter((write) => write.path.startsWith('/goals'))

  test('«+ Añadir gol» con solo el equipo que marca guarda eso y nada más', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir gol' }))
    expect(form().getByRole('radio', { name: 'Celtic A' })).toBeChecked()
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(goalWrites()).toEqual([{ method: 'POST', path: '/goals', body: { matchId: MATCH, scoringTeamId: TEAM, assisted: false, ownGoal: false } }]))
    const row = within(await screen.findByRole('table', { name: 'Goles' })).getAllByRole('row')[1]!
    expect(row).toHaveTextContent('Sin elegir')
  })

  test('en un gol del rival, el goleador es «Jugador rival» y está bloqueado', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir gol' }))
    await fireEvent.click(form().getByRole('radio', { name: 'C.D. Los Almendros B' }))
    const scorer = form().getByRole('textbox', { name: 'Goleador' })
    expect(scorer).toHaveValue('Jugador rival')
    expect(scorer).toBeDisabled()
  })

  test('en propia puerta, sigue preguntando el tipo y no la asistencia; y se guarda en su marca (D-152)', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir gol' }))
    await fireEvent.click(form().getByRole('checkbox', { name: 'En propia puerta' }))
    expect(form().getByText('Tipo de jugada')).toBeInTheDocument()
    expect(form().queryByRole('checkbox', { name: 'Con asistencia' })).not.toBeInTheDocument()
    await fireEvent.click(form().getByRole('combobox', { name: 'Tipo de jugada' }))
    await fireEvent.mouseDown(await screen.findByRole('option', { name: 'Tras un córner' }))
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(goalWrites()[0]?.body).toMatchObject({ ownGoal: true, playType: 'tras_corner' }))
  })

  test('«Nuestro portero», solo en un gol del rival, vacío y con los que jugaron; se guarda (D-153)', async () => {
    fakeServer({ appearances: [appearance('p1'), appearance('p2', { status: 'convocado_sin_minutos' })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir gol' }))
    expect(form().queryByRole('combobox', { name: 'Nuestro portero' })).not.toBeInTheDocument()
    await fireEvent.click(form().getByRole('radio', { name: 'C.D. Los Almendros B' }))
    const goalkeeper = form().getByRole('combobox', { name: 'Nuestro portero' })
    expect(goalkeeper).toHaveTextContent('Sin elegir')
    await fireEvent.click(goalkeeper)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['9 · Luis Pérez'])
    await fireEvent.mouseDown(screen.getByRole('option', { name: '9 · Luis Pérez' }))
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(goalWrites()[0]?.body).toMatchObject({ ownGoal: false, goalkeeperPlayerId: 'p1' }))
  })

  test('un minuto de más de 120 no se guarda, y el campo dice por qué', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir gol' }))
    await fireEvent.update(form().getByRole('textbox', { name: 'Minuto' }), '121')
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    expect(await form().findByText('El minuto va de 0 a 120')).toBeInTheDocument()
    expect(goalWrites()).toEqual([])
  })

  test('«Completar» abre el gol con lo que tiene; quitar la zona manda el gol entero con ella vacía (R7.17)', async () => {
    fakeServer({ goals: [goal('g1', { scorerPlayerId: 'p1', minute: 23, zone: 'area_chica', playType: 'tras_corner', comment: 'rebote' })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: "Completar, el gol de Luis Pérez en el 23'" }))
    expect(form().getByRole('textbox', { name: 'Minuto' })).toHaveValue('23')
    const zone = form().getByRole('combobox', { name: 'Zona' })
    await fireEvent.click(zone.parentElement!.querySelector('.p-select-clear-icon')!)
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(goalWrites()).toEqual([
        {
          method: 'PUT',
          path: '/goals/g1',
          body: {
            scorerPlayerId: 'p1',
            assistPlayerId: null,
            assisted: false,
            minute: 23,
            zone: null,
            attackSide: null,
            shotSide: null,
            bodyPart: null,
            playType: 'tras_corner',
            ownGoal: false,
            goalkeeperPlayerId: null,
            comment: 'rebote',
          },
        },
      ]),
    )
  })

  test('«Borrar» quita un gol del club', async () => {
    fakeServer({ goals: [goal('g1', { scorerPlayerId: 'p1', minute: 23 }), goal('g2', { minute: 50 })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: "Borrar, el gol de goleador sin elegir en el 50'" }))
    await waitFor(() => expect(goalWrites()).toEqual([{ method: 'DELETE', path: '/goals/g2', body: undefined }]))
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Goles' })).getAllByRole('row')).toHaveLength(2))
  })

  describe('con el acta cargada', () => {
    const loaded = { reportLoadedAt: '2020-11-23T09:00:00Z' }

    test('sin «+ Añadir gol» ni «Borrar» en los de la Federación; el que apuntó el club, sí', async () => {
      fakeServer({ match: loaded, goals: [goal('g1', { scorerPlayerId: 'p1', minute: 23, fromReport: true }), goal('g2', { minute: 50 })] })
      await openReport()
      await title()

      expect(screen.queryByRole('button', { name: '+ Añadir gol' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Borrar, el gol de Luis Pérez/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Borrar, el gol de goleador sin elegir/ })).toBeInTheDocument()
    })

    test('en uno de la Federación, fijos el equipo, el goleador, la propia puerta y el minuto; el tipo, sin «Penalti»', async () => {
      fakeServer({ match: loaded, goals: [goal('g1', { scorerPlayerId: 'p1', minute: 23, fromReport: true })] })
      await openReport()
      await title()

      await fireEvent.click(screen.getByRole('button', { name: "Completar, el gol de Luis Pérez en el 23'" }))
      expect(form().getByRole('radio', { name: 'Celtic A' })).toBeDisabled()
      expect(form().getByRole('checkbox', { name: 'En propia puerta' })).toBeDisabled()
      expect(form().getByRole('textbox', { name: 'Minuto' })).toBeDisabled()
      expect(form().getByText('La Federación solo dice que no fue penalti: elige cuál de los otros')).toBeInTheDocument()
      await fireEvent.click(form().getByRole('combobox', { name: 'Tipo de jugada' }))
      expect(screen.queryByRole('option', { name: 'Penalti' })).not.toBeInTheDocument()
      expect(screen.getByRole('option', { name: 'Falta directa' })).toBeInTheDocument()
    })
  })
})

describe('las tarjetas (R7.18)', () => {
  const form = () => within(screen.getByRole('dialog'))
  const cardWrites = () => writes.filter((write) => write.path.startsWith('/cards'))

  async function choosePlayer(name: string) {
    await fireEvent.click(form().getByRole('combobox', { name: /^Jugador/ }))
    await fireEvent.mouseDown(await screen.findByRole('option', { name }))
  }

  test('cada tarjeta con su icono: una cartulina amarilla, una roja, o dos amarillas', async () => {
    fakeServer({
      cards: [
        card('c1', { minute: 10 }),
        card('c2', { playerId: 'p2', type: 'roja', minute: 30 }),
        card('c3', { type: 'roja', isSecondYellow: true, minute: 60 }),
      ],
    })
    await openReport()
    await title()

    const rows = within(screen.getByRole('table', { name: 'Tarjetas' })).getAllByRole('row').slice(1)
    const marks = rows.map((row) => [...row.querySelectorAll('.cartulina')].map((mark) => (mark.classList.contains('roja') ? 'roja' : 'amarilla')))
    const cells = (row: HTMLElement) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent?.trim())
    expect(rows.map((row) => cells(row).join(' '))).toEqual([
      "10' Luis Pérez Amarilla",
      "30' Ana Ruiz Roja directa",
      "60' Luis Pérez Segunda amarilla",
    ])
    expect(marks).toEqual([['amarilla'], ['roja'], ['amarilla', 'amarilla']])
  })

  test('sin jugador ni tarjeta no se guarda, y el formulario dice qué falta', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir tarjeta' }))
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    expect(await form().findByText('Elige el jugador')).toBeInTheDocument()
    expect(form().getByText('Elige la tarjeta')).toBeInTheDocument()
    expect(cardWrites()).toEqual([])
    await fireEvent.click(form().getByRole('radio', { name: 'Amarilla' }))
    expect(form().queryByText('Elige la tarjeta')).not.toBeInTheDocument()
    expect(form().getByText('Elige el jugador')).toBeInTheDocument()
  })

  test('con el jugador y la tarjeta se guarda, con el equipo de la página y sin minuto', async () => {
    fakeServer()
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir tarjeta' }))
    await choosePlayer('9 · Luis Pérez')
    await fireEvent.click(form().getByRole('radio', { name: 'Segunda amarilla' }))
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(cardWrites()).toEqual([
        {
          method: 'POST',
          path: '/cards',
          body: { type: 'roja', isSecondYellow: true, minute: null, comment: null, playerId: 'p1', matchId: MATCH, teamId: TEAM },
        },
      ]),
    )
    expect(within(await screen.findByRole('table', { name: 'Tarjetas' })).getByText('Segunda amarilla')).toBeInTheDocument()
  })

  test('si el servidor no la guarda, el formulario dice por qué', async () => {
    fakeServer({ cards: [card('c1')] })
    await openReport()
    await title()
    cardRefusal = problem(422, 'LOOSE_YELLOW_EXISTS')

    await fireEvent.click(screen.getByRole('button', { name: '+ Añadir tarjeta' }))
    await choosePlayer('9 · Luis Pérez')
    await fireEvent.click(form().getByRole('radio', { name: 'Segunda amarilla' }))
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    expect(
      await form().findByText('Ese jugador tiene una amarilla suelta en este partido: bórrala antes, que queda dentro de la roja por segunda amarilla.'),
    ).toBeInTheDocument()
  })

  test('«Corregir» abre la tarjeta con lo que tiene; quitar el minuto manda la tarjeta entera sin él (R7.17)', async () => {
    fakeServer({ cards: [card('c1', { minute: 30, comment: 'protestar' })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: "Corregir, la amarilla de Luis Pérez en el 30'" }))
    expect(form().getByRole('radio', { name: 'Amarilla' })).toBeChecked()
    await fireEvent.update(form().getByRole('textbox', { name: 'Minuto' }), '')
    await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
    await waitFor(() =>
      expect(cardWrites()).toEqual([
        { method: 'PUT', path: '/cards/c1', body: { type: 'amarilla', isSecondYellow: false, minute: null, comment: 'protestar' } },
      ]),
    )
  })

  test('«Borrar» quita una tarjeta del club', async () => {
    fakeServer({ cards: [card('c1', { minute: 10 }), card('c2', { playerId: 'p2', minute: 20 })] })
    await openReport()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: "Borrar, la amarilla de Ana Ruiz en el 20'" }))
    await waitFor(() => expect(cardWrites()).toEqual([{ method: 'DELETE', path: '/cards/c2', body: undefined }]))
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Tarjetas' })).getAllByRole('row')).toHaveLength(2))
  })

  describe('con el acta cargada', () => {
    const loaded = { reportLoadedAt: '2020-11-23T09:00:00Z' }

    test('sin «+ Añadir tarjeta» ni «Borrar» en las de la Federación; la que apuntó el club, sí', async () => {
      fakeServer({ match: loaded, cards: [card('c1', { minute: 10, fromReport: true }), card('c2', { playerId: 'p2', minute: 20 })] })
      await openReport()
      await title()

      expect(screen.queryByRole('button', { name: '+ Añadir tarjeta' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Borrar, la amarilla de Luis Pérez/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Borrar, la amarilla de Ana Ruiz/ })).toBeInTheDocument()
    })

    test('en una de la Federación, fijos el jugador, el minuto y la tarjeta; el comentario se escribe', async () => {
      fakeServer({ match: loaded, cards: [card('c1', { minute: 10, fromReport: true })] })
      await openReport()
      await title()

      await fireEvent.click(screen.getByRole('button', { name: "Corregir, la amarilla de Luis Pérez en el 10'" }))
      expect(form().getByRole('combobox', { name: /^Jugador/ })).toHaveAttribute('aria-disabled', 'true')
      expect(form().getByRole('textbox', { name: 'Minuto' })).toBeDisabled()
      for (const name of ['Amarilla', 'Roja directa', 'Segunda amarilla']) expect(form().getByRole('radio', { name })).toBeDisabled()
      await fireEvent.update(form().getByRole('textbox', { name: 'Comentarios' }), 'protestar')
      await fireEvent.click(form().getByRole('button', { name: 'Guardar' }))
      await waitFor(() =>
        expect(cardWrites()).toEqual([
          { method: 'PUT', path: '/cards/c1', body: { type: 'amarilla', isSecondYellow: false, minute: 10, comment: 'protestar' } },
        ]),
      )
    })
  })
})

describe('los avisos de sanción, junto a las tarjetas (plan R10, DW-44)', () => {
  const redNotice = {
    cardId: 'c2', playerId: 'p2', matchId: MATCH, matchDate: '2026-11-07', opponentName: 'Rival',
    reason: 'roja_directa', yellowNumber: null, proposedMatches: 1,
  }

  test('cada aviso con el nombre del jugador y «Apuntar sanción», que abre el formulario rellenado', async () => {
    const asked = fakeServer({ cards: [card("c2", { playerId: "p2", type: "roja", minute: 30 })], notices: [redNotice] })
    await openReport()
    await title()

    const notices = await screen.findByRole('list', { name: 'Avisos de sanción' })
    expect(notices).toHaveTextContent('Ana Ruiz: le toca sanción por roja directa')
    expect(asked).toContain(`/sanction-notices?matchId=${MATCH}`)
    await fireEvent.click(within(notices).getByRole('button', { name: /Apuntar sanción/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Apuntar sanción' })
    expect(within(dialog).getByLabelText('Sanción')).toBeChecked()
    expect(within(dialog).getByLabelText(/^Desde/)).toHaveValue('08/11/2026')
  })

  test('sin avisos, nada', async () => {
    fakeServer({ cards: [card('c1', { minute: 10 })] })
    await openReport()
    await title()

    await screen.findByRole('table', { name: 'Tarjetas' })
    expect(screen.queryByRole('list', { name: 'Avisos de sanción' })).not.toBeInTheDocument()
  })
})

describe('una temporada archivada (5f, DW-26)', () => {
  test('en tono de archivo, con el sello junto al título, y sin nada que cambiar', async () => {
    fakeServer({
      archived: true,
      appearances: [appearance('p1')],
      goals: [goal('g1', { minute: 10 })],
      cards: [card('c1', { minute: 20 })],
    })
    await openReport()
    await title()

    expect(screen.getByTestId('sello-archivo')).toHaveTextContent('Temporada 2026-27 · archivada')
    expect(document.documentElement).toHaveAttribute('data-archivo')
    expect(screen.queryAllByRole('checkbox')).toEqual([])
    for (const name of ['+ Añadir gol', '+ Añadir tarjeta', '+ De otro equipo del club'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Completar|Corregir|Borrar|Anular|Ha jugado),/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /^Minutos de/ })).not.toBeInTheDocument()
  })

  test('sin archivar, ni tono de archivo ni sello', async () => {
    fakeServer()
    await openReport()
    await title()

    expect(screen.queryByTestId('sello-archivo')).not.toBeInTheDocument()
    expect(document.documentElement).not.toHaveAttribute('data-archivo')
  })
})
