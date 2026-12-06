import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { notice } from '../../notice'
import { primeVueOptions } from '../../theme/primevue'
import PlayerScreen from './PlayerScreen.vue'

// La ficha de un jugador en una temporada (plan R6, §3 y decisiones 6 y 7).

const PLAYER = '33333333-3333-4333-8333-333333333333'
const TEAM = '11111111-1111-4111-8111-111111111111'

function season(label: string, fields: Record<string, unknown> = {}) {
  const year = Number(label.slice(0, 4))
  return { id: `id-${year}`, label, startDate: `${year}-07-01`, endDate: `${year + 1}-06-30`, isCurrent: year === 2026, createdAt: 'x', updatedAt: 'x', ...fields }
}

function player(fields: Record<string, unknown> = {}) {
  return {
    id: PLAYER,
    profileId: 'perfil',
    teamId: TEAM,
    seasonId: 'id-2026',
    fullName: 'JUAN CARLOS GARCÍA DE LA FUENTE',
    birthYear: 2011,
    shirtNumber: 7,
    position: 'delantero',
    federated: null,
    lastListedAt: null,
    photoUrl: null,
    createdAt: 'x',
    updatedAt: 'x',
    ...fields,
  }
}

const team = { id: TEAM, category: 'cadete', letter: 'A', gender: 'masculino', modality: 'futbol_11', isOwn: true, clubName: 'Celtic', displayName: 'Celtic Cadete A', createdAt: 'x', updatedAt: 'x' }
// Sus cifras de la temporada (plan R10, decisión 7): por omisión, con un equipo, 2 goles marcados y ninguno encajado
// ni en propia puerta.
const count = (goals: number) => ({ goals, ownGoals: 0 })
const threeSides = (n: number) => ({ izquierda: count(n), centro: count(0), derecha: count(0) })
const noPlays = { juegoAbierto: 0, faltaDirecta: 0, trasFalta: 0, trasCorner: 0 }
function goalBreakdown(total: number) {
  return {
    total, completed: total, ownGoals: 0,
    zone: { areaChica: count(total), areaPenalti: count(0), penalti: count(0), fueraArea: count(0) },
    playType: { juegoAbierto: count(total), faltaDirecta: count(0), trasFalta: count(0), trasCorner: count(0), penalti: count(0) },
    attackSide: threeSides(total), shotSide: threeSides(total),
    bodyPart: { pieIzquierdo: count(0), pieDerecho: count(total), cabeza: count(0), otro: count(0) },
    assisted: 0,
    playsBySide: { izquierda: noPlays, centro: noPlays, derecha: noPlays },
    zoneByShotSide: { areaChica: threeSides(total), areaPenalti: threeSides(0), fueraArea: threeSides(0) },
  }
}
const statsLine = { played: 6, benchOnly: 4, minutes: 160, matchesWithMinutes: 2, goals: 2, ownGoals: 0, conceded: 0, everGoalkeeper: false, assists: 1, yellowCards: 1, redCards: 0 }
const teamRef = (name: string) => ({ teamId: name, displayName: name, shortDisplayName: name, nameWithLetter: name, isOwn: true })
function playerStats(fields: Record<string, unknown> = {}) {
  return {
    playerId: PLAYER, total: statsLine, byTeam: [{ team: teamRef('Celtic Cadete A'), isOwnTeam: true, stats: statsLine }],
    sanction: { hasBrackets: true, yellowsLeft: 1 },
    scored: goalBreakdown(2), conceded: goalBreakdown(0), ownGoals: goalBreakdown(0), ...fields,
  }
}

const problem = (status: number, code: string) => Response.json({ type: 'about:blank', title: 'x', status, code }, { status })

function fakeServer(
  fields: { player?: Record<string, unknown>; seasons?: unknown[]; photo?: () => Response; absences?: (request: Request) => Response | Promise<Response>; matches?: unknown[]; matchesFail?: boolean; stats?: Response; notices?: unknown[] } = {},
) {
  const server = { asked: [] as string[], player: player(fields.player) as Record<string, unknown> }
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const path = url.pathname.replace('/api/v1', '')
    server.asked.push(`${request.method} ${path}`)
    if (path === '/seasons') return Response.json(fields.seasons ?? [season('2026/27'), season('2025/26')])
    if (path === `/players/${PLAYER}/photo`) {
      if (fields.photo) return fields.photo()
      server.player = { ...server.player, photoUrl: request.method === 'PUT' ? '/api/v1/player-photos/nueva.jpg' : null }
      return new Response(null, { status: 204 })
    }
    if (path === '/sanction-notices') return Response.json(fields.notices ?? [])
    if (path === `/players/${PLAYER}/stats`) return fields.stats ?? Response.json(playerStats())
    if (path === `/players/${PLAYER}` && request.method === 'DELETE') return new Response(null, { status: 204 })
    if (path === `/players/${PLAYER}`) return Response.json(server.player)
    if (path.startsWith('/players/')) return problem(404, 'PLAYER_NOT_FOUND')
    if (path === '/players') return Response.json([server.player])
    if (path === `/teams/${TEAM}`) return Response.json(team)
    if (path === '/matches') {
      if (fields.matchesFail) return problem(500, 'INTERNAL')
      const data = fields.matches ?? []
      return Response.json({ data, page: 1, perPage: 100, total: data.length })
    }
    if (path.startsWith('/absences')) return fields.absences ? fields.absences(request) : Response.json([])
    throw new Error(`Petición no esperada: ${request.method} ${path}`)
  })
  return server
}

// Las pantallas a las que se va, solo con su título.
const landing = (title: string) => defineComponent({ setup: () => () => h('h1', title) })

let router: ReturnType<typeof createRouter>
async function openSheet(address = `/temporadas/2026-27/jugadores/${PLAYER}`) {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: landing('Equipos') },
      { path: '/temporadas/:temporada/equipos/:id/plantilla', component: landing('Plantilla') },
      { path: '/temporadas/:temporada/jugadores/:id', component: PlayerScreen },
    ],
  })
  await router.push(address)
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
}

const title = () => screen.findByRole('heading', { level: 1, name: 'Juan Carlos García de la Fuente' })

afterEach(() => vi.unstubAllGlobals())

describe('la ficha', () => {
  test('el nombre de su perfil, su equipo y la temporada, y el dorsal, la demarcación y el año', async () => {
    fakeServer()
    await openSheet()

    await title()
    expect(screen.getByText('Cadete A · 2026/27')).toBeInTheDocument()
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Dorsal', 'Demarcación', 'Año de nacimiento'])
    const facts = screen.getAllByRole('definition').map((d) => d.textContent)
    expect(facts).toEqual(['7', 'Delantero', '2011'])
  })

  test('sin dorsal, sin demarcación y sin año: la raya y «Sin año»', async () => {
    fakeServer({ player: { shirtNumber: null, position: null, birthYear: null } })
    await openSheet()
    await title()

    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['—', '—', 'Sin año'])
  })

  test('un jugador federado dice «Federación» con la última vez que lo publicó (R6.16)', async () => {
    fakeServer({ player: { federated: true, lastListedAt: '2026-11-17T17:30:00Z' } })
    await openSheet()
    await title()

    expect(screen.getAllByRole('term').map((t) => t.textContent)).toContain('Federación')
    expect(screen.getAllByRole('definition').at(-1)).toHaveTextContent(/^Federado · publicado el 17\/11\/2026 \d\d:30$/)
  })

  test('un jugador de una plantilla que nunca se ha sincronizado no tiene «Federación»', async () => {
    fakeServer()
    await openSheet()
    await title()

    expect(screen.getAllByRole('term').map((t) => t.textContent)).not.toContain('Federación')
  })

  test('encima, el enlace de vuelta a la plantilla de su equipo', async () => {
    fakeServer()
    await openSheet()

    expect(await screen.findByRole('link', { name: '← Plantilla del Cadete A' })).toHaveAttribute(
      'href',
      `/temporadas/2026-27/equipos/${TEAM}/plantilla`,
    )
  })

  test('con otra temporada en el camino, «No se ha encontrado el jugador» y el enlace a la portada', async () => {
    fakeServer()
    await openSheet(`/temporadas/2025-26/jugadores/${PLAYER}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha encontrado el jugador')
    expect(screen.getByRole('link', { name: 'Ir a la portada' })).toHaveAttribute('href', '/')
  })

  test('un jugador que no existe, igual', async () => {
    fakeServer()
    await openSheet('/temporadas/2026-27/jugadores/44444444-4444-4444-8444-444444444444')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha encontrado el jugador')
  })
})

describe('sus cifras y sus goles (plan R10, decisión 7; DW-43)', () => {
  const boxValue = (section: HTMLElement, label: string) => within(section).getByText(label).parentElement!.querySelector('.value')!.textContent?.trim()

  test('con un equipo, una sección en recuadros, con «Sanción a» en ámbar', async () => {
    fakeServer()
    await openSheet()

    const section = await screen.findByRole('region', { name: 'Cifras de la temporada' })
    expect(boxValue(section, 'Jugados')).toBe('6')
    expect(within(section).getByText('apuntados en 2 de 6 partidos')).toBeInTheDocument()
    expect(within(section).getByText('0,33 por partido')).toBeInTheDocument()
    expect(boxValue(section, 'Encajados')).toBe('—')
    expect(within(section).getByText('1 amarilla').closest('.box')).toHaveClass('urgent')
  })

  test('con más de un equipo, el total y una por equipo', async () => {
    fakeServer({
      stats: Response.json(playerStats({
        byTeam: [
          { team: teamRef('Celtic Cadete A'), isOwnTeam: true, stats: statsLine },
          { team: teamRef('Celtic Juvenil A'), isOwnTeam: false, stats: { ...statsLine, played: 1 } },
        ],
      })),
    })
    await openSheet()

    expect(await screen.findByRole('region', { name: 'Total de la temporada' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Con el Celtic Cadete A (su equipo)' })).toBeInTheDocument()
    expect(boxValue(screen.getByRole('region', { name: 'Con el Celtic Juvenil A (de refuerzo)' }), 'Jugados')).toBe('1')
  })

  test('sus goles en tres bloques; uno sin goles dice solo «Ninguno»', async () => {
    fakeServer()
    await openSheet()

    const scored = await screen.findByRole('region', { name: 'Goles marcados' })
    expect(scored).toHaveTextContent('Completados: 2 de 2')
    expect(scored.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
    for (const name of ['Goles encajados', 'Goles en propia puerta']) {
      const empty = screen.getByRole('region', { name })
      expect(empty).toHaveTextContent('Ninguno')
      expect(empty.querySelector('svg')).toBeNull()
    }
  })

  test('si no se pueden pedir, la ficha se queda y un aviso lo dice', async () => {
    fakeServer({ stats: problem(503, 'DATABASE_UNAVAILABLE') })
    await openSheet()

    expect(await screen.findByText(/No se han podido pedir sus cifras/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Juan Carlos García de la Fuente' })).toBeInTheDocument()
  })
})

describe('la foto', () => {
  test('sin foto, sus iniciales y «Poner foto»; elegida, se guarda ya y se ve', async () => {
    const server = fakeServer()
    await openSheet()
    await title()
    expect(screen.getByText('JC')).toBeInTheDocument()

    await fireEvent.change(document.getElementById('sheet-photo')!, { target: { files: [new File(['x'], 'j.jpg', { type: 'image/jpeg' })] } })

    expect(await screen.findByRole('img', { name: 'Juan Carlos García de la Fuente' })).toHaveAttribute('src', '/api/v1/player-photos/nueva.jpg')
    expect(server.asked).toContain(`PUT /players/${PLAYER}/photo`)
    expect(screen.getByRole('button', { name: 'Cambiar foto' })).toBeInTheDocument()
  })

  test('«Quitar foto» la quita y deja sus iniciales', async () => {
    fakeServer({ player: { photoUrl: '/api/v1/player-photos/j.jpg' } })
    await openSheet()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: 'Quitar foto' }))

    expect(await screen.findByText('JC')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitar foto' })).not.toBeInTheDocument()
  })

  test('una foto que no vale lo dice, y la de antes se queda', async () => {
    fakeServer({ photo: () => problem(415, 'UNSUPPORTED_IMAGE_TYPE') })
    await openSheet()
    await title()

    await fireEvent.change(document.getElementById('sheet-photo')!, { target: { files: [new File(['x'], 'j.gif', { type: 'image/gif' })] } })

    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido poner la foto: solo JPEG o PNG.')
    expect(screen.getByText('JC')).toBeInTheDocument()
  })
})

describe('corregir y dar de baja desde la ficha', () => {
  test('«Corregir» abre el mismo diálogo, con sus datos', async () => {
    fakeServer()
    await openSheet()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: 'Corregir' }))

    const dialog = await screen.findByRole('dialog', { name: 'Corregir a Juan Carlos García de la Fuente' })
    expect(within(dialog).getByRole('textbox', { name: 'Dorsal' })).toHaveValue('7')
  })

  test('confirmar la baja vuelve a la plantilla de su equipo, con el aviso', async () => {
    const server = fakeServer()
    await openSheet()
    await title()

    await fireEvent.click(screen.getByRole('button', { name: 'Dar de baja' }))
    await fireEvent.click(within(await screen.findByRole('dialog', { name: 'Dar de baja' })).getByRole('button', { name: 'Dar de baja' }))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(`/temporadas/2026-27/equipos/${TEAM}/plantilla`))
    expect(server.asked).toContain(`DELETE /players/${PLAYER}`)
    expect(notice.value).toBe('Dado de baja')
  })

  test('en una temporada archivada, ni corregir, ni dar de baja, ni la foto', async () => {
    fakeServer({ seasons: [season('2026/27', { archivedAt: '2027-08-01T00:00:00Z' })] })
    await openSheet()
    await title()

    expect(screen.queryByRole('button', { name: 'Corregir' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Poner foto' })).not.toBeInTheDocument()
  })

  test('en una temporada archivada, el tono de archivo y el sello junto al nombre (DW-26); al salir, se quita', async () => {
    fakeServer({ seasons: [season('2026/27', { archivedAt: '2027-08-01T00:00:00Z' })] })
    await openSheet()
    await title()

    expect(screen.getByTestId('sello-archivo')).toHaveTextContent('Temporada 2026-27 · archivada')
    expect(document.documentElement).toHaveAttribute('data-archivo')
    await router.push('/')
    await screen.findByRole('heading', { name: 'Equipos' })
    expect(document.documentElement).not.toHaveAttribute('data-archivo')
  })

  test('en una temporada sin archivar, ni tono de archivo ni sello', async () => {
    fakeServer()
    await openSheet()
    await title()

    expect(screen.queryByTestId('sello-archivo')).not.toBeInTheDocument()
    expect(document.documentElement).not.toHaveAttribute('data-archivo')
  })

  // Pasada, sin archivar: se ve pero no se cambia, como la archivada (decisión 4 de R6.14).
  test('en una temporada pasada sin archivar, ni corregir, ni dar de baja, ni la foto', async () => {
    fakeServer({ player: { seasonId: 'id-2025' } })
    await openSheet(`/temporadas/2025-26/jugadores/${PLAYER}`)
    await title()

    expect(screen.queryByRole('button', { name: 'Corregir' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Poner foto' })).not.toBeInTheDocument()
  })

  test('en una temporada futura, sí se corrige', async () => {
    fakeServer({ seasons: [season('2026/27'), season('2040/41')], player: { seasonId: 'id-2040' } })
    await openSheet(`/temporadas/2040-41/jugadores/${PLAYER}`)
    await title()

    expect(screen.getByRole('button', { name: 'Corregir' })).toBeInTheDocument()
  })
})

describe('las ausencias (plan R8, DW-30)', () => {
  // Hoy, 10 de diciembre en Madrid.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  // Lo que se ve en una celda en el ordenador: sin la etiqueta que solo sale en el móvil («Desde »).
  function shownText(cell: HTMLElement) {
    const copy = cell.cloneNode(true) as HTMLElement
    copy.querySelectorAll('.label').forEach((label) => label.remove())
    return copy.textContent?.trim()
  }

  function absence(fields: Record<string, unknown>) {
    return { id: String(fields.id ?? 'a'), playerId: PLAYER, type: 'lesion', startDate: '2026-12-01', isActive: true, createdAt: 'x', updatedAt: 'x', ...fields }
  }

  test('sin ausencias, «DISPONIBLE» y la frase; pide las del jugador', async () => {
    const server = fakeServer()
    await openSheet()

    const section = await screen.findByRole('region', { name: /Ausencias/ })
    expect(await within(section).findByText('No tiene ausencias apuntadas en esta temporada.')).toBeInTheDocument()
    expect(within(section).getByText('DISPONIBLE')).toBeInTheDocument()
    expect(server.asked).toContain('GET /absences')
  })

  test('con una en curso, «NO DISPONIBLE», y las abiertas arriba', async () => {
    fakeServer({
      absences: () =>
        Response.json([
          absence({ id: 'vieja', type: 'enfermedad', startDate: '2026-10-01', actualReturnDate: '2026-10-08' }),
          absence({ id: 'lesion', expectedReturnDate: '2027-01-06', comment: 'Esguince de tobillo' }),
          absence({ id: 'sancion', type: 'sancion', startDate: '2026-12-13' }),
        ]),
    })
    await openSheet()

    const section = await screen.findByRole('region', { name: /Ausencias/ })
    await within(section).findByText('NO DISPONIBLE')
    const rows = within(section).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getByRole('rowheader').textContent?.trim())).toEqual(['Sanción', 'Lesión', 'Enfermedad'])
    // Motivo, Estado, Desde, Vuelta prevista y Vuelta: el estado en su columna, y la vuelta solo con su fecha.
    const cells = (row: HTMLElement) => within(row).getAllByRole('cell').slice(0, 4).map(shownText)
    expect(cells(rows[0]!)).toEqual(['EMPIEZA EL 13 DIC', '13 dic 2026', '—', '—'])
    expect(cells(rows[1]!)).toEqual(['EN CURSO', '1 dic 2026', '6 ene 2027', '—'])
    expect(cells(rows[2]!)).toEqual(['Cerrada', '1 oct 2026', '—', '8 oct 2026'])
    expect(within(rows[1]!).getByText('Esguince de tobillo')).toHaveAttribute('title', 'Esguince de tobillo')
  })

  test('solo una que aún no ha empezado: sigue «DISPONIBLE»', async () => {
    fakeServer({ absences: () => Response.json([absence({ type: 'sancion', startDate: '2026-12-13' })]) })
    await openSheet()

    const section = await screen.findByRole('region', { name: /Ausencias/ })
    expect(await within(section).findByText('EMPIEZA EL 13 DIC')).toBeInTheDocument()
    expect(within(section).getByText('DISPONIBLE')).toBeInTheDocument()
  })

  test('con la vuelta apuntada para un día que aún no ha llegado, «EN CURSO» y la vuelta en su columna (D-142)', async () => {
    fakeServer({ absences: () => Response.json([absence({ actualReturnDate: '2026-12-15' })]) })
    await openSheet()

    const section = await screen.findByRole('region', { name: /Ausencias/ })
    const row = (await within(section).findAllByRole('row'))[1]!
    const cells = within(row).getAllByRole('cell').map(shownText)
    expect(cells.slice(0, 4)).toEqual(['EN CURSO', '1 dic 2026', '—', '15 dic 2026'])
  })

  test('si la petición falla, la sección lo dice y la ficha se ve igual', async () => {
    fakeServer({ absences: () => problem(500, 'INTERNAL_ERROR') })
    await openSheet()

    const section = await screen.findByRole('region', { name: /Ausencias/ })
    expect(await within(section).findByText(/No se han podido pedir las ausencias/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Juan Carlos/i)
  })
})

describe('apuntar y corregir una ausencia (plan R8, decisión 4f)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  const lesion = { id: 'lesion', playerId: PLAYER, type: 'lesion', startDate: '2026-12-01', expectedReturnDate: '2027-01-06', comment: 'Tobillo', isActive: true, createdAt: 'x', updatedAt: 'x' }

  // Un servidor de ausencias que apunta lo que le llega y contesta lo que se le diga.
  function absencesServer(answer?: (request: Request) => Response | undefined) {
    const sent: { method: string; path: string; body: unknown }[] = []
    const stored: unknown[] = []
    fakeServer({
      absences: async (request) => {
        if (request.method === 'GET') return Response.json(stored)
        const body: unknown = await request.json()
        sent.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body })
        const answered = answer?.(request)
        if (answered) return answered
        stored.push({ ...lesion, ...(body as object), id: 'nueva' })
        return Response.json({ ...lesion, ...(body as object) }, { status: request.method === 'POST' ? 201 : 200 })
      },
    })
    return { sent, stored }
  }

  async function typeDay(label: string, day: string) {
    const input = screen.getByLabelText(new RegExp(`^${label}`))
    await fireEvent.update(input, day)
    await fireEvent.blur(input)
  }

  async function openForm() {
    await openSheet()
    await fireEvent.click(await screen.findByRole('button', { name: '+ Apuntar ausencia' }))
    return screen.findByRole('dialog', { name: /^Apuntar/ })
  }

  test('una baja por lesión: «Baja», el motivo y «Desde»; se manda entera y sale «Guardado»', async () => {
    const server = absencesServer()
    const dialog = await openForm()

    await fireEvent.click(within(dialog).getByLabelText('Baja'))
    await fireEvent.click(await within(dialog).findByLabelText('Lesión'))
    await typeDay('Desde', '05/12/2026')
    await fireEvent.update(within(dialog).getByLabelText('Comentario'), '  Esguince  ')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(notice.value).toBe('Guardado'))
    expect(server.sent).toEqual([
      {
        method: 'POST',
        path: '/absences',
        body: { playerId: PLAYER, type: 'lesion', startDate: '2026-12-05', expectedReturnDate: null, actualReturnDate: null, comment: 'Esguince', cardId: null },
      },
    ])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('Lesión')).toBeInTheDocument()
  })

  test('empieza en «Baja», con el motivo a la vista', async () => {
    absencesServer()
    const dialog = await openForm()

    expect(dialog).toHaveAccessibleName('Apuntar baja')
    expect(within(dialog).getByLabelText('Baja')).toBeChecked()
    expect(within(dialog).getByLabelText('Lesión')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Partidos de sanción')).not.toBeInTheDocument()
  })

  test('con «Sanción» no hay motivo', async () => {
    absencesServer()
    const dialog = await openForm()

    await fireEvent.click(within(dialog).getByLabelText('Sanción'))
    expect(within(dialog).queryByText('Motivo')).not.toBeInTheDocument()
  })

  test('sin rellenar, lo que falta se dice junto a su campo y no se manda nada', async () => {
    const server = absencesServer()
    const dialog = await openForm()

    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await within(dialog).findByText('Elige el motivo')).toBeInTheDocument()
    expect(within(dialog).getByText('Este campo es obligatorio')).toBeInTheDocument()
    expect(server.sent).toEqual([])
  })

  test('una vuelta prevista antes de «Desde» se dice junto a ella, antes de enviar', async () => {
    const server = absencesServer()
    const dialog = await openForm()

    await fireEvent.click(within(dialog).getByLabelText('Sanción'))
    await typeDay('Desde', '10/12/2026')
    // El calendario no deja elegir un día anterior: se apunta antes la vuelta y después se adelanta «Desde».
    await typeDay('Desde', '10/12/2026')
    await typeDay('Vuelta prevista', '12/12/2026')
    await typeDay('Desde', '15/12/2026')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await within(dialog).findByText('No puede ser antes de «Desde»')).toBeInTheDocument()
    expect(server.sent).toEqual([])
  })

  test('la segunda lesión abierta: el servidor la rechaza y el formulario lo dice arriba, con su tipo (D-39)', async () => {
    absencesServer(() => problem(409, 'ABSENCE_ALREADY_OPEN'))
    const dialog = await openForm()

    await fireEvent.click(within(dialog).getByLabelText('Baja'))
    await fireEvent.click(await within(dialog).findByLabelText('Lesión'))
    await typeDay('Desde', '05/12/2026')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await within(dialog).findByText('Ya tiene una lesión abierta: dale de alta antes.')).toBeInTheDocument()
  })

  test('«Corregir» abre con lo que tiene, y vaciar el comentario lo manda vacío (D-139)', async () => {
    const sent: unknown[] = []
    fakeServer({
      absences: async (request) => {
        if (request.method === 'GET') return Response.json([lesion])
        sent.push(await request.json())
        return Response.json(lesion)
      },
    })
    await openSheet()

    await fireEvent.click(await screen.findByRole('button', { name: 'Corregir, Lesión desde 1 dic 2026' }))
    const dialog = await screen.findByRole('dialog', { name: 'Corregir baja' })
    expect(within(dialog).getByLabelText('Baja')).toBeChecked()
    expect(within(dialog).getByLabelText('Lesión')).toBeChecked()
    expect(within(dialog).getByLabelText(/^Desde/)).toHaveValue('01/12/2026')
    expect(within(dialog).getByLabelText('Comentario')).toHaveValue('Tobillo')

    await fireEvent.update(within(dialog).getByLabelText('Comentario'), '')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(sent).toEqual([{ type: 'lesion', startDate: '2026-12-01', expectedReturnDate: '2027-01-06', actualReturnDate: null, comment: null, cardId: null }]))
  })

  test('en una temporada pasada sin archivar, sí se apunta y se corrige (D-140)', async () => {
    fakeServer({
      player: { seasonId: 'id-2025' },
      seasons: [season('2026/27'), season('2025/26')],
      absences: () => Response.json([{ ...lesion, startDate: '2026-03-01', expectedReturnDate: null }]),
    })
    await openSheet(`/temporadas/2025-26/jugadores/${PLAYER}`)

    expect(await screen.findByRole('button', { name: '+ Apuntar ausencia' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Corregir, Lesión/ })).toBeInTheDocument()
  })

  test('en una temporada archivada, ni apuntar ni corregir', async () => {
    fakeServer({
      seasons: [season('2026/27', { archivedAt: '2027-08-01T00:00:00Z' })],
      absences: () => Response.json([lesion]),
    })
    await openSheet()

    await screen.findByText('Lesión')
    expect(screen.queryByRole('button', { name: '+ Apuntar ausencia' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Corregir, / })).not.toBeInTheDocument()
  })
})

describe('los partidos de sanción (plan R8, DW-28)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  function game(matchDate: string, roundNumber: number) {
    return {
      id: `m${roundNumber}`,
      competitionId: 'liga',
      roundId: `r${roundNumber}`,
      roundNumber,
      matchDate,
      kickoffTime: '12:00',
      isKickoffConfirmed: true,
      status: 'programado',
      home: { teamId: TEAM, nameWithLetter: 'Celtic A', displayName: 'Celtic A', shortDisplayName: 'Celtic A', isOwn: true },
      away: { teamId: 'rival', nameWithLetter: 'Rival', displayName: 'Rival', shortDisplayName: 'Rival', isOwn: false },
    }
  }
  const calendar = [game('2026-12-13', 14), game('2026-12-20', 15), game('2027-01-10', 16)]

  async function typeDay(label: string, day: string) {
    const input = screen.getByLabelText(new RegExp(`^${label}`))
    await fireEvent.update(input, day)
    await fireEvent.blur(input)
  }

  async function sanctionForm(server: ReturnType<typeof fakeServer>) {
    await openSheet()
    await fireEvent.click(await screen.findByRole('button', { name: '+ Apuntar ausencia' }))
    const dialog = await screen.findByRole('dialog', { name: /^Apuntar/ })
    await fireEvent.click(within(dialog).getByLabelText('Sanción'))
    await waitFor(() => expect(server.asked).toContain('GET /matches'))
    return screen.findByRole('dialog', { name: 'Apuntar sanción' })
  }

  async function typeGames(dialog: HTMLElement, games: string) {
    const input = within(dialog).getByLabelText('Partidos de sanción')
    await fireEvent.update(input, games)
    await fireEvent.blur(input)
  }

  test('dos partidos desde el 10 de diciembre: la vuelta prevista, el 21, y debajo cuáles ha contado', async () => {
    const server = fakeServer({ matches: calendar })
    const dialog = await sanctionForm(server)

    await typeDay('Desde', '10/12/2026')
    await typeGames(dialog, '2')

    expect(await within(dialog).findByText('Cuenta los partidos del 13 dic (J14) y 20 dic (J15).')).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('21/12/2026')
  })

  test('cambiar «Desde» la vuelve a calcular', async () => {
    const server = fakeServer({ matches: calendar })
    const dialog = await sanctionForm(server)

    await typeDay('Desde', '10/12/2026')
    await typeGames(dialog, '1')
    await waitFor(() => expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('14/12/2026'))
    await typeDay('Desde', '15/12/2026')

    await waitFor(() => expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('21/12/2026'))
  })

  test('si el calendario no tiene tantos, la vuelta prevista se queda vacía y lo dice', async () => {
    const server = fakeServer({ matches: calendar })
    const dialog = await sanctionForm(server)

    await typeDay('Desde', '10/12/2026')
    await typeGames(dialog, '5')

    expect(await within(dialog).findByText(/El calendario solo tiene 3 partidos desde ese día/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('')
  })

  test('escrita a mano después, se queda la escrita', async () => {
    const server = fakeServer({ matches: calendar })
    const dialog = await sanctionForm(server)

    await typeDay('Desde', '10/12/2026')
    await typeGames(dialog, '2')
    await waitFor(() => expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('21/12/2026'))
    await typeDay('Vuelta prevista', '28/12/2026')

    expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('28/12/2026')
  })

  test('si no se puede pedir el calendario, lo dice y la vuelta se escribe a mano', async () => {
    const server = fakeServer({ matchesFail: true })
    const dialog = await sanctionForm(server)

    expect(await within(dialog).findByText('No se ha podido pedir el calendario: escribe la vuelta prevista a mano.')).toBeInTheDocument()
  })
})

describe('dar de alta y borrar (plan R8, decisiones 4c a 4e)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  const lesion = { id: 'lesion', playerId: PLAYER, type: 'lesion', startDate: '2026-12-01', expectedReturnDate: '2027-01-06', comment: 'Tobillo', isActive: true, createdAt: 'x', updatedAt: 'x' }
  const closed = { ...lesion, id: 'vieja', type: 'enfermedad', startDate: '2026-10-01', expectedReturnDate: null, actualReturnDate: '2026-10-08', comment: null }

  function server() {
    const sent: { method: string; path: string; body?: unknown }[] = []
    fakeServer({
      absences: async (request) => {
        if (request.method === 'GET') return Response.json([lesion, closed])
        const path = new URL(request.url).pathname.replace('/api/v1', '')
        if (request.method === 'DELETE') {
          sent.push({ method: 'DELETE', path })
          return new Response(null, { status: 204 })
        }
        sent.push({ method: request.method, path, body: await request.json() })
        return Response.json(lesion)
      },
    })
    return sent
  }

  test('«Dar de alta» solo en las abiertas; «Corregir» y «Borrar», en todas', async () => {
    server()
    await openSheet()

    await screen.findByRole('button', { name: 'Dar de alta, Lesión desde 1 dic 2026' })
    expect(screen.queryByRole('button', { name: /^Dar de alta, Enfermedad/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Borrar, Enfermedad desde 1 oct 2026' })).toBeInTheDocument()
  })

  test('dar de alta con hoy, si no se cambia: la ausencia entera con la vuelta, y «Dado de alta»', async () => {
    const sent = server()
    await openSheet()

    await fireEvent.click(await screen.findByRole('button', { name: 'Dar de alta, Lesión desde 1 dic 2026' }))
    const dialog = await screen.findByRole('dialog', { name: 'Dar de alta' })
    expect(within(dialog).getByLabelText(/^Vuelve el/)).toHaveValue('10/12/2026')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Dar de alta' }))

    await waitFor(() => expect(notice.value).toBe('Dado de alta'))
    expect(sent).toEqual([
      {
        method: 'PUT',
        path: '/absences/lesion',
        body: { type: 'lesion', startDate: '2026-12-01', expectedReturnDate: '2027-01-06', actualReturnDate: '2026-12-10', comment: 'Tobillo', cardId: null },
      },
    ])
  })

  test('con un día que aún no ha llegado (D-142)', async () => {
    const sent = server()
    await openSheet()

    await fireEvent.click(await screen.findByRole('button', { name: 'Dar de alta, Lesión desde 1 dic 2026' }))
    const dialog = await screen.findByRole('dialog', { name: 'Dar de alta' })
    const input = within(dialog).getByLabelText(/^Vuelve el/)
    await fireEvent.update(input, '15/12/2026')
    await fireEvent.blur(input)
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Dar de alta' }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toMatchObject({ actualReturnDate: '2026-12-15' })
  })

  test('«Borrar» pide confirmación y dice que es para lo apuntado por error; «Cancelar» no borra', async () => {
    const sent = server()
    await openSheet()

    await fireEvent.click(await screen.findByRole('button', { name: 'Borrar, Lesión desde 1 dic 2026' }))
    const dialog = await screen.findByRole('dialog', { name: 'Borrar la ausencia' })
    expect(dialog).toHaveTextContent('Es para lo apuntado por error')
    expect(dialog).toHaveTextContent('dale de alta')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sent).toEqual([])
  })

  test('confirmado, la borra y sale «Borrada»', async () => {
    const sent = server()
    await openSheet()

    await fireEvent.click(await screen.findByRole('button', { name: 'Borrar, Lesión desde 1 dic 2026' }))
    const dialog = await screen.findByRole('dialog', { name: 'Borrar la ausencia' })
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }))

    await waitFor(() => expect(notice.value).toBe('Borrada'))
    expect(sent).toEqual([{ method: 'DELETE', path: '/absences/lesion' }])
  })
})

describe('los avisos de sanción y «Apuntar sanción» (plan R10, decisiones 9 a 14; DW-44)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  // La 5.ª amarilla, el sábado 6/12; el siguiente partido del equipo, el 13/12.
  const yellowNotice = {
    cardId: 'tarjeta', playerId: PLAYER, matchId: 'm13', matchDate: '2026-12-06', opponentName: 'Rival',
    reason: 'acumulacion_amarillas', yellowNumber: 5, proposedMatches: 1,
  }
  const game = (matchDate: string, roundNumber: number) => ({
    id: `m${roundNumber}`, competitionId: 'liga', roundId: `r${roundNumber}`, roundNumber, matchDate, kickoffTime: '12:00',
    isKickoffConfirmed: true, status: 'programado',
    home: { teamId: TEAM, nameWithLetter: 'Celtic A', displayName: 'Celtic A', shortDisplayName: 'Celtic A', isOwn: true },
    away: { teamId: 'rival', nameWithLetter: 'Rival', displayName: 'Rival', shortDisplayName: 'Rival', isOwn: false },
  })
  const calendar = [game('2026-12-06', 13), game('2026-12-13', 14), game('2026-12-20', 15)]
  const sanction = (fields: Record<string, unknown>) => ({
    id: 'abierta', playerId: PLAYER, type: 'sancion', startDate: '2026-11-16', expectedReturnDate: null, actualReturnDate: null,
    comment: null, cardId: null, isActive: true, createdAt: 'x', updatedAt: 'x', ...fields,
  })

  // Un servidor de ausencias con las que ya tiene; apunta lo que se escribe.
  function server(existing: unknown[] = [], notices: unknown[] = [yellowNotice]) {
    const sent: { method: string; path: string; body: unknown }[] = []
    fakeServer({
      notices,
      matches: calendar,
      absences: async (request) => {
        if (request.method === 'GET') return Response.json(existing)
        const body: unknown = await request.json()
        sent.push({ method: request.method, path: new URL(request.url).pathname.replace('/api/v1', ''), body })
        return Response.json({ ...sanction({}), ...(body as object) }, { status: request.method === 'POST' ? 201 : 200 })
      },
    })
    return sent
  }

  async function openNotice() {
    await openSheet()
    const notices = await screen.findByRole('list', { name: 'Avisos de sanción' })
    await fireEvent.click(within(notices).getByRole('button', { name: /Apuntar sanción/ }))
    return screen.findByRole('dialog', { name: 'Apuntar sanción' })
  }

  test('el aviso, arriba de las cifras, con «Apuntar sanción»', async () => {
    server()
    await openSheet()

    const notices = await screen.findByRole('list', { name: 'Avisos de sanción' })
    expect(notices).toHaveTextContent('Le toca sanción: 1 partido (5.ª amarilla) · Dom 6 dic contra Rival')
    expect(within(notices).getByRole('button', { name: 'Apuntar sanción: Le toca sanción: 1 partido (5.ª amarilla) · Dom 6 dic contra Rival' })).toBeInTheDocument()
  })

  test('el formulario, rellenado: «Sanción», desde el día siguiente, 1 partido y la vuelta del calendario; se guarda ligada a la tarjeta', async () => {
    const sent = server()
    const dialog = await openNotice()

    expect(within(dialog).getByLabelText('Sanción')).toBeChecked()
    expect(within(dialog).getByLabelText(/^Desde/)).toHaveValue('07/12/2026')
    expect(within(dialog).getByLabelText('Partidos de sanción')).toHaveValue('1')
    await waitFor(() => expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('14/12/2026'))
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(notice.value).toBe('Sanción apuntada'))
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/absences',
        body: { playerId: PLAYER, type: 'sancion', startDate: '2026-12-07', expectedReturnDate: '2026-12-14', actualReturnDate: null, comment: null, cardId: 'tarjeta' },
      },
    ])
  })

  test('con una sanción abierta de otra tarjeta, lo avisa; al guardar la cierra el día del partido y abre la nueva', async () => {
    const sent = server([sanction({ cardId: 'otra' })])
    const dialog = await openNotice()

    expect(await within(dialog).findByText('Tiene una sanción abierta desde el 16/11: se cerrará con vuelta real el día de este partido.')).toBeInTheDocument()
    expect(within(dialog).queryByText('¿Es esta la sanción de esta tarjeta?')).not.toBeInTheDocument()
    await waitFor(() => expect(within(dialog).getByLabelText(/^Vuelta prevista/)).toHaveValue('14/12/2026'))
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[0]).toMatchObject({ method: 'PUT', path: '/absences/abierta', body: { type: 'sancion', startDate: '2026-11-16', actualReturnDate: '2026-12-06', cardId: 'otra' } })
    expect(sent[1]).toMatchObject({ method: 'POST', path: '/absences', body: { startDate: '2026-12-07', cardId: 'tarjeta' } })
  })

  test('con una abierta sin tarjeta, pregunta; «Sí, es esta» solo la liga, sin cerrarla', async () => {
    const sent = server([sanction({ comment: 'Apuntada a mano' })])
    const dialog = await openNotice()

    await fireEvent.click(await within(dialog).findByLabelText('Sí, es esta'))
    expect(within(dialog).getByText('Se liga a esta tarjeta tal como está: no se cierra ni se abre otra.')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText(/^Desde/)).not.toBeInTheDocument()
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent).toEqual([
      {
        method: 'PUT',
        path: '/absences/abierta',
        body: { type: 'sancion', startDate: '2026-11-16', expectedReturnDate: null, actualReturnDate: null, comment: 'Apuntada a mano', cardId: 'tarjeta' },
      },
    ])
  })

  test('con una abierta sin tarjeta, sin contestar no se guarda; «No, es otra» la cierra y abre la nueva', async () => {
    const sent = server([sanction({})])
    const dialog = await openNotice()

    await within(dialog).findByText('¿Es esta la sanción de esta tarjeta?')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    expect(await within(dialog).findByText('Contesta si es esta')).toBeInTheDocument()
    expect(sent).toEqual([])

    await fireEvent.click(within(dialog).getByLabelText('No, es otra'))
    expect(within(dialog).getByText(/se cerrará con vuelta real el día de este partido/)).toBeInTheDocument()
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(sent.map((write) => `${write.method} ${write.path}`)).toEqual(['PUT /absences/abierta', 'POST /absences']))
  })

  test('sin avisos, nada', async () => {
    server([], [])
    await openSheet()
    await screen.findByRole('region', { name: 'Cifras de la temporada' })
    expect(screen.queryByRole('list', { name: 'Avisos de sanción' })).not.toBeInTheDocument()
  })

  test.each([
    ['tarjeta_borrada', 'La tarjeta que la provocó ya no está'],
    ['ya_no_sanciona', 'Con los tramos de ahora, esta tarjeta ya no lleva sanción'],
  ])('en sus ausencias, una sanción cuya tarjeta %s lleva su ⚠', async (cardCheck, text) => {
    server([sanction({ cardId: 'tarjeta', cardCheck })], [])
    await openSheet()

    expect(await screen.findByText(text)).toBeInTheDocument()
  })
})
