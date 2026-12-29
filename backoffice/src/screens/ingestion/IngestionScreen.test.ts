import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { primeVueOptions } from '../../theme/primevue'
import IngestionScreen from './IngestionScreen.vue'

// La pantalla Ingesta (plan R14, §3): qué le pide al servidor con cada cosa que se elige, y qué enseña. Filtrar,
// ordenar y paginar lo hace el servidor: aquí se mira que se le pide bien y que no se toca lo que contesta.

const seasons = [2026, 2025].map((year) => ({
  id: `id-${year}`,
  label: `${year}/${year - 1999}`,
  startDate: `${year}-07-01`,
  endDate: `${year + 1}-06-30`,
  isCurrent: year === 2026,
}))
const registrations = [
  {
    team: { id: 't1', category: 'cadete', letter: 'A', gender: 'masculino', modality: 'futbol_11' },
    competitions: [{ competitionId: 'c1' }],
  },
]
const competitions = [{ id: 'c1', displayName: 'Cadete · Primera · Grupo 2' }]

function run(id: string, fields = {}) {
  return {
    id, competitionId: 'c1', kind: 'calendar', startedAt: '2026-12-14T07:12:00Z', finishedAt: null,
    status: 'failed', message: 'La federación no contestó a tiempo', advice: 'Suele ser pasajero', skipped: [],
    error: 'timeout(url)', counters: {}, ...fields,
  }
}

// Lo que se le ha pedido de las pasadas, en orden; y lo que contesta a cada petición.
let asked: Record<string, string>[]
function fakeServer(answer: (query: Record<string, string>) => { total: number; data: unknown[] } | Response) {
  asked = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/v1/seasons') return Response.json(seasons)
    if (url.pathname.endsWith('/registrations')) return Response.json(registrations)
    if (url.pathname === '/api/v1/competitions') return Response.json(competitions)
    if (url.pathname === '/api/v1/ingestion-runs') {
      const query = Object.fromEntries(url.searchParams)
      asked.push(query)
      const answered = answer(query)
      return answered instanceof Response ? answered : Response.json({ page: Number(query.page), perPage: 20, ...answered })
    }
    throw new Error(`Petición no esperada: ${url.pathname}`)
  })
}

async function openIngestion(address = '/ingesta', stubs = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/ingesta', component: IngestionScreen },
      { path: '/', component: { render: () => null } },
    ],
  })
  await router.push(address)
  render(RouterView, {
    global: { plugins: [router, [PrimeVue, primeVueOptions]], stubs },
  })
  return router
}
// Un rato, para que salga la petición de más si la hubiera.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))
const table = () => screen.findByRole('table')
const pick = async (label: string, option: string) => {
  await fireEvent.click(screen.getByRole('combobox', { name: label }))
  await fireEvent.mouseDown(await screen.findByRole('option', { name: option }))
}

afterEach(() => vi.unstubAllGlobals())

describe('al abrir', () => {
  test('pide la página 1 de «Para revisar» de la temporada en curso, de 20 en 20', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    await table()

    expect(asked).toEqual([{ seasonId: 'id-2026', outcome: 'review', page: '1', perPage: '20' }])
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveTextContent('Para revisar')
    expect(screen.getByRole('combobox', { name: 'Competición' })).toHaveTextContent('Todas')
    expect(screen.getByText(/las últimas 5 semanas/)).toBeInTheDocument()
  })

  test('la fila dice el equipo y la competición, la clase, cómo acabó, el motivo y qué hacer', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()

    const row = within(await table()).getAllByRole('row')[1]!
    for (const text of ['Cadete A', 'Cadete · Primera · Grupo 2', 'Calendario', '✕', 'Fallida', 'La federación no contestó a tiempo', 'Suele ser pasajero'])
      expect(row).toHaveTextContent(text)
    expect(screen.getByRole('status')).toHaveTextContent(/^1 pasada$/)
  })

  test('con una dirección completa, pide y enseña lo que dice', async () => {
    fakeServer(() => ({ total: 45, data: [run('r1')] }))
    await openIngestion('/ingesta?temporada=2025-26&estado=fallidas&competicion=c1&orden=cuando-inverso&pagina=2')
    await table()

    expect(asked).toEqual([
      { seasonId: 'id-2025', competitionId: 'c1', outcome: 'failed', order: 'asc', page: '2', perPage: '20' },
    ])
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveTextContent('Fallidas')
    expect(screen.getByRole('combobox', { name: 'Competición' })).toHaveTextContent('Cadete · Primera · Grupo 2')
    expect(screen.getByRole('columnheader', { name: 'Cuándo' })).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByRole('status')).toHaveTextContent('45 pasadas · página 2 de 3')
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')
  })

  test('sin pasadas, dice de qué estado y de qué competición no hay', async () => {
    fakeServer(() => ({ total: 0, data: [] }))
    await openIngestion('/ingesta?competicion=c1')

    expect(
      await screen.findByText('No hay pasadas para revisar de Cadete · Primera · Grupo 2 en esta temporada.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  test('una competición que no es de la temporada se dice, con la salida a todas', async () => {
    fakeServer(() => Response.json({ code: 'NOT_FOUND' }, { status: 404 }))
    await openIngestion('/ingesta?competicion=otra&estado=todas')

    expect(await screen.findByText('Esa competición no es de esta temporada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver las pasadas de todas las competiciones' })).toHaveAttribute(
      'href', '/ingesta?estado=todas')
  })

  test('una página de más lleva a la última que hay', async () => {
    fakeServer((query) => ({ total: 25, data: query.page === '2' ? [run('r1')] : [] }))
    const router = await openIngestion('/ingesta?pagina=9')
    await table()

    expect(router.currentRoute.value.query.pagina).toBe('2')
  })
})

describe('al elegir', () => {
  test('otro estado, desde la página 2, pide la 1 y va en la dirección', async () => {
    fakeServer(() => ({ total: 45, data: [run('r1')] }))
    const router = await openIngestion('/ingesta?pagina=2')
    await table()
    await pick('Estado', 'Todas')

    await waitFor(() => expect(asked).toHaveLength(2))
    expect(asked[1]).toEqual({ seasonId: 'id-2026', page: '1', perPage: '20' })
    expect(router.currentRoute.value.fullPath).toBe('/ingesta?estado=todas')
  })

  test('una competición, pide solo las suyas', async () => {
    fakeServer(() => ({ total: 45, data: [run('r1')] }))
    await openIngestion()
    await table()
    await pick('Competición', 'Cadete · Primera · Grupo 2')

    await waitFor(() => expect(asked).toHaveLength(2))
    expect(asked[1]).toMatchObject({ competitionId: 'c1', outcome: 'review', page: '1' })
  })

  test('al abrir «Competición», el foco va al buscador, que también busca por el equipo', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    // Con las transiciones de verdad: PrimeVue lleva el foco al buscador al empezar la suya.
    await openIngestion('/ingesta', { transition: false })
    await table()
    await fireEvent.click(screen.getByRole('combobox', { name: 'Competición' }))

    const search = await screen.findByRole('searchbox', { name: 'Buscar una competición' })
    await waitFor(() => expect(search).toHaveFocus())
    await fireEvent.update(search, 'cadete a')
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Todas' })).not.toBeInTheDocument())
    expect(screen.getByRole('option', { name: 'Cadete · Primera · Grupo 2' })).toBeInTheDocument()
    // Mientras se busca, el campo sigue diciendo lo elegido.
    expect(screen.getByRole('combobox', { name: 'Competición' })).toHaveTextContent('Todas')
  })

  test('«Cuándo» pide el orden al revés desde la página 1, y otra vez, el de siempre; el foco sigue en la cabecera', async () => {
    fakeServer((query) => ({ total: 45, data: query.order ? [run('vieja'), run('nueva')] : [run('nueva'), run('vieja')] }))
    await openIngestion('/ingesta?pagina=3')
    const header = within(await table()).getByRole('button', { name: 'Cuándo' })
    expect(header).toHaveTextContent('▼')
    header.focus()
    await fireEvent.click(header)

    await waitFor(() => expect(header).toHaveTextContent('▲'))
    expect(asked[1]).toMatchObject({ order: 'asc', page: '1' })
    expect(header).toHaveFocus()
    // Tal como las manda el servidor, sin reordenar.
    expect([...document.querySelectorAll('[data-run]')].map((row) => row.getAttribute('data-run'))).toEqual(['vieja', 'nueva'])

    await fireEvent.click(header)
    await waitFor(() => expect(header).toHaveTextContent('▼'))
    expect(asked[2]).not.toHaveProperty('order')
    expect(screen.getAllByRole('columnheader').filter((cell) => within(cell).queryByRole('button'))).toHaveLength(1)
  })

  test('una página, o «Siguiente», la pide con los mismos filtros; en la última, «Siguiente» no pide nada', async () => {
    fakeServer(() => ({ total: 45, data: [run('r1')] }))
    await openIngestion('/ingesta?estado=fallidas')
    await table()
    await fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('página 2 de 3'))
    expect(asked[1]).toMatchObject({ outcome: 'failed', page: '2' })

    await fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('página 3 de 3'))
    await fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await settle()
    expect(asked).toHaveLength(3)
  })

  test('otra temporada suelta la competición y la página, y conserva el estado', async () => {
    fakeServer(() => ({ total: 45, data: [run('r1')] }))
    const router = await openIngestion('/ingesta?estado=todas&competicion=c1&pagina=2')
    await table()
    await pick('Temporada', '2025/26')

    await waitFor(() => expect(asked).toHaveLength(2))
    expect(asked[1]).toEqual({ seasonId: 'id-2025', page: '1', perPage: '20' })
    expect(router.currentRoute.value.query).toEqual({ estado: 'todas', temporada: '2025-26' })
  })
})

test('si la página falla, el error con «Reintentar», que la vuelve a pedir', async () => {
  let fails = true
  fakeServer(() => (fails ? new Response('', { status: 503 }) : { total: 1, data: [run('r1')] }))
  await openIngestion()
  const retry = await screen.findByRole('button', { name: 'Reintentar' })
  fails = false
  await fireEvent.click(retry)

  expect(await table()).toBeInTheDocument()
})

test('al irse a otra pantalla no se pide nada más', async () => {
  fakeServer(() => ({ total: 1, data: [run('r1')] }))
  const router = await openIngestion()
  await table()
  await router.push('/')
  await settle()

  expect(asked).toHaveLength(1)
})

describe('el detalle', () => {
  const toggle = () => screen.getByRole('button', { name: /^Detalle de Cadete A, Calendario, / })
  const detail = () => screen.queryByRole('group', { name: 'Detalle de la pasada' })

  test('al pinchar la fila se despliega debajo, y al pincharla otra vez se pliega; la flecha lo dice', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    const row = within(await table()).getAllByRole('row')[1]!
    expect(detail()).not.toBeInTheDocument()
    expect(toggle()).toHaveTextContent('▸')
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')

    await fireEvent.click(within(row).getByText('Cadete · Primera · Grupo 2'))
    for (const text of ['El texto técnico', 'timeout(url)', 'Duración', 'Qué escribió', 'Lo que dejó señalado'])
      expect(detail()).toHaveTextContent(text)
    expect(toggle()).toHaveTextContent('▾')
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')

    await fireEvent.click(row)
    expect(detail()).not.toBeInTheDocument()
  })

  test('con el teclado, el botón de la flecha la despliega, una sola vez', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    expect(detail()).toBeInTheDocument()
  })

  test('pinchar dentro del detalle no lo pliega: se puede seleccionar su texto', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    await fireEvent.click(screen.getByText('timeout(url)'))
    expect(detail()).toBeInTheDocument()
  })

  test('una sin error no tiene «El texto técnico», y sin nada señalado dice «Nada»', async () => {
    fakeServer(() => ({ total: 1, data: [run('r1', { status: 'succeeded', error: null, message: null, advice: null })] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    expect(detail()).not.toHaveTextContent('El texto técnico')
    expect(detail()).toHaveTextContent(/Lo que dejó señalado\s*Nada/)
  })

  test('lo de mirar, a la vista con sus datos plegados; lo que se arregla solo, plegado entero', async () => {
    const skipped = [
      { reason: 'a', message: 'Club repetido', detail: 'CHOPERA', block: 'needs_attention' },
      { reason: 'a', message: 'Club repetido', detail: 'CHOPERA', block: 'needs_attention' },
      { reason: 'b', message: 'Sin fecha', detail: 'A - B', block: 'fixes_itself' },
    ]
    fakeServer(() => ({ total: 1, data: [run('r1', { status: 'warning', skipped })] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())

    expect(detail()).toHaveTextContent('Lo que dejó señalado (3)')
    expect(detail()).toHaveTextContent('⚠ Para mirar')
    const folded = (text: string) => within(detail()!).getByText(text).closest('details')!
    expect(folded('Club repetido (2 veces)')).not.toHaveAttribute('open')
    expect(folded('Club repetido (2 veces)')).toHaveTextContent('CHOPERA (2 veces)')
    const fixes = folded('Se arregla solo en una pasada próxima (1)')
    expect(fixes).not.toHaveAttribute('open')
    expect(fixes).toHaveTextContent('Sin fecha')
    expect(fixes).not.toHaveTextContent('Club repetido')
  })

  test('sin nada que mirar, no sale «Para mirar»', async () => {
    const skipped = [{ reason: 'b', message: 'Sin fecha', detail: 'A - B', block: 'fixes_itself' }]
    fakeServer(() => ({ total: 1, data: [run('r1', { status: 'succeeded', skipped })] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    expect(detail()).toHaveTextContent('Se arregla solo en una pasada próxima (1)')
    expect(detail()).not.toHaveTextContent('Para mirar')
  })

  // jsdom no trae portapapeles.
  function fakeClipboard(writeText: (text: string) => Promise<void>) {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  }

  test('«Copiar el detalle» deja el texto en el portapapeles, y lo dice', async () => {
    let copied = ''
    fakeClipboard(async (text) => void (copied = text))
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    await fireEvent.click(screen.getByRole('button', { name: 'Copiar el detalle' }))

    expect(await within(detail()!).findByText('✓ Copiado')).toHaveAttribute('role', 'status')
    for (const text of ['Pasada de la ingesta r1', 'Equipo: Cadete A', 'El texto técnico: timeout(url)'])
      expect(copied).toContain(text)
  })

  test('si el navegador no deja copiar, lo dice y qué hacer', async () => {
    fakeClipboard(() => Promise.reject(new DOMException('no', 'NotAllowedError')))
    fakeServer(() => ({ total: 1, data: [run('r1')] }))
    await openIngestion()
    await table()
    await fireEvent.click(toggle())
    await fireEvent.click(screen.getByRole('button', { name: 'Copiar el detalle' }))

    expect(await within(detail()!).findByText(/^No se ha podido copiar/)).toBeInTheDocument()
    expect(detail()).not.toHaveTextContent('✓ Copiado')
  })
})
