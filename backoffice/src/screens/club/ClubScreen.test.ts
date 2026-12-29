import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { type Club, club } from '../../club'
import { notice } from '../../notice'
import { primeVueOptions } from '../../theme/primevue'
import ClubScreen from './ClubScreen.vue'

// La pantalla Club (plan R14, §3; DW-63): los dos nombres, «Así se verá» y lo de solo lectura. El club lo tiene ya el
// marco (club.ts), así que al abrir no pide nada.

const celtic = {
  id: 'club', name: 'Celtic Castilla', shortName: 'Celtic', slug: 'celtic-castilla', crestUrl: null, federation: 'rffm',
  federationProvidesRoundStandings: true, federationProvidesScorers: true, federationProvidesTeamRoster: true,
  settings: {}, createdAt: '2026-10-09T20:56:07Z', updatedAt: '2026-10-09T20:56:07Z',
} as Club

// Lo que se ha mandado; y lo que contesta el servidor: por defecto, el club con lo cambiado.
let sent: unknown[]
function fakeServer(answer: (patch: object) => Response = (patch) => Response.json({ ...celtic, ...patch })) {
  sent = []
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method !== 'PATCH' || new URL(request.url).pathname !== '/api/v1/club')
      throw new Error(`Petición no esperada: ${request.method} ${request.url}`)
    const patch = await request.json()
    sent.push(patch)
    return answer(patch)
  })
}

async function openClub() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/club', component: ClubScreen },
      { path: '/', component: { template: '<h1>Equipos</h1>' } },
    ],
  })
  await router.push('/club')
  render(RouterView, { global: { plugins: [router, [PrimeVue, primeVueOptions]] } })
  return router
}

const nameField = () => screen.getByRole('textbox', { name: /^Nombre(?! corto)/ })
const shortField = () => screen.getByRole('textbox', { name: /^Nombre corto/ })
const button = (name: string) => screen.getByRole('button', { name })
const preview = () => screen.getByRole('region', { name: 'Así se verá' })
// Los sitios de «Así se verá» que llevan algo marcado.
const marked = () =>
  within(preview()).getAllByRole('listitem').filter((row) => row.querySelector('mark'))

beforeEach(() => {
  club.value = { ...celtic }
  fakeServer()
})
afterEach(() => {
  // Antes de quitar el club: la pantalla nunca se pinta sin él.
  cleanup()
  vi.unstubAllGlobals()
  club.value = undefined
  notice.value = undefined
})

describe('al abrir', () => {
  test('los dos nombres en sus campos, cada uno con su ayuda, y los botones apagados', async () => {
    await openClub()
    expect(nameField()).toHaveValue('Celtic Castilla')
    expect(nameField()).toHaveAccessibleDescription('El completo, el de los partidos y la clasificación.')
    expect(shortField()).toHaveValue('Celtic')
    expect(shortField()).toHaveAccessibleDescription('El de la cabecera y la pestaña del navegador.')
    expect(button('Guardar')).toBeDisabled()
    expect(button('Deshacer los cambios')).toBeDisabled()
  })

  test('lo de solo lectura: la dirección, la federación con sus siglas y lo que publica', async () => {
    await openClub()
    const readOnly = screen.getByRole('region', { name: 'De solo lectura' })
    for (const text of [
      'celtic-castilla', 'Real Federación de Fútbol de Madrid (RFFM)', 'Clasificación por jornada, goleadores, plantillas',
    ])
      expect(readOnly).toHaveTextContent(text)
    expect(within(readOnly).queryByRole('textbox')).not.toBeInTheDocument()
  })
})

test('el escudo, arriba: antes que los nombres', async () => {
  await openClub()
  const crest = screen.getByRole('region', { name: 'Escudo' })
  expect(crest.compareDocumentPosition(nameField()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

describe('«Así se verá»', () => {
  test('cada sitio, con el nombre que hay y nada marcado', async () => {
    await openClub()
    const rows = within(preview()).getAllByRole('listitem').map((row) => row.textContent!.replace(/\s+/g, ' '))
    for (const [place, text] of [
      ['La cabecera', 'Celtic'],
      ['La pestaña del navegador', 'Club · Celtic'],
      ['La ficha del jugador', 'Con el Celtic Cadete A (su equipo)'],
      ['Los refuerzos', 'Celtic Cadete B'],
      ['La búsqueda de jugadores', 'Ya está en Celtic Cadete B'],
      ['Los avisos al sincronizar', 'Ya está sincronizado con Celtic Cadete A'],
      ['una temporada que no jugó', 'Celtic Cadete A no jugó la temporada'],
      ['Los marcadores y la clasificación', 'Celtic Castilla A 2 – 1'],
    ] as const)
      expect(rows.filter((row) => row.includes(place) && row.includes(text)), place).toHaveLength(1)
    expect(rows).toHaveLength(8)
    expect(marked()).toEqual([])
  })

  test('al escribir el corto, se marca en todas menos en los marcadores', async () => {
    await openClub()
    await fireEvent.update(shortField(), 'Castilla')
    expect(marked()).toHaveLength(7)
    for (const row of marked()) {
      expect(row).not.toHaveTextContent('Los marcadores')
      expect(row.querySelector('mark')).toHaveTextContent(/^Castilla$/)
    }
  })

  test('al escribir el largo, se marca solo en los marcadores', async () => {
    await openClub()
    await fireEvent.update(nameField(), 'Celtic de Castilla')
    expect(marked()).toHaveLength(1)
    expect(marked()[0]).toHaveTextContent('Los marcadores')
    expect(marked()[0]!.querySelector('mark')).toHaveTextContent(/^Celtic de Castilla$/)
  })

  test('la cabecera, en los dos modos y con el escudo', async () => {
    club.value = { ...celtic, crestUrl: 'https://example.com/escudo.png' }
    await openClub()
    for (const mode of ['En el modo oscuro', 'En el modo claro']) {
      const sample = within(preview()).getByRole('figure', { name: mode })
      expect(sample).toHaveTextContent('Celtic')
      expect(sample.querySelector('img')).toHaveAttribute('src', 'https://example.com/escudo.png')
    }
  })
})

describe('«Guardar»', () => {
  test('manda solo lo que cambió, sin espacios; el marco se entera, lo dice y los botones se apagan', async () => {
    await openClub()
    await fireEvent.update(shortField(), ' Castilla ')
    await fireEvent.click(button('Guardar'))

    await waitFor(() => expect(notice.value).toBe('Guardado'))
    expect(sent).toEqual([{ shortName: 'Castilla' }])
    expect(club.value?.shortName).toBe('Castilla')
    expect(shortField()).toHaveValue('Castilla')
    await waitFor(() => expect(button('Guardar')).toBeDisabled())
    expect(marked()).toEqual([])
  })

  test('el foco no se pierde en el botón que se apaga: va al primer campo', async () => {
    await openClub()
    await fireEvent.update(shortField(), 'Castilla')
    button('Guardar').focus()
    await fireEvent.click(button('Guardar'))
    await waitFor(() => expect(nameField()).toHaveFocus())
  })

  test('con un nombre vacío no manda nada, avisa bajo su campo y lleva el foco a él; al escribir, el aviso se va', async () => {
    await openClub()
    await fireEvent.update(shortField(), '  ')
    await fireEvent.click(button('Guardar'))

    expect(await screen.findByText('Escribe el nombre corto')).toBeInTheDocument()
    expect(shortField()).toBeInvalid()
    expect(shortField()).toHaveFocus()
    expect(nameField()).not.toBeInvalid()
    expect(sent).toEqual([])

    await fireEvent.update(shortField(), 'Castilla')
    expect(screen.queryByText('Escribe el nombre corto')).not.toBeInTheDocument()
  })

  test('si el servidor rechaza un campo, el motivo va bajo él, sin perder lo escrito', async () => {
    fakeServer(() => Response.json({ code: 'INVALID_VALUE', detail: 'name: tiene un carácter raro' }, { status: 422 }))
    await openClub()
    await fireEvent.update(nameField(), 'Otro')
    await fireEvent.click(button('Guardar'))

    expect(await screen.findByText('tiene un carácter raro')).toBeInTheDocument()
    expect(nameField()).toBeInvalid()
    expect(nameField()).toHaveValue('Otro')
    expect(club.value?.name).toBe('Celtic Castilla')
  })

  test('si falla por otra cosa, el error arriba con «Reintentar», que vuelve a guardar', async () => {
    let fails = true
    fakeServer((patch) => (fails ? new Response('', { status: 503 }) : Response.json({ ...celtic, ...patch })))
    await openClub()
    await fireEvent.update(nameField(), 'Otro')
    await fireEvent.click(button('Guardar'))
    const retry = await screen.findByRole('button', { name: 'Reintentar' })
    fails = false
    await fireEvent.click(retry)

    await waitFor(() => expect(club.value?.name).toBe('Otro'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

test('«Deshacer los cambios» vuelve a los dos nombres y quita los avisos, sin mandar nada', async () => {
  await openClub()
  await fireEvent.update(nameField(), 'Otro')
  await fireEvent.update(shortField(), '')
  await fireEvent.click(button('Guardar'))
  await screen.findByText('Escribe el nombre corto')
  await fireEvent.click(button('Deshacer los cambios'))

  expect(nameField()).toHaveValue('Celtic Castilla')
  expect(shortField()).toHaveValue('Celtic')
  expect(screen.queryByText('Escribe el nombre corto')).not.toBeInTheDocument()
  expect(button('Deshacer los cambios')).toBeDisabled()
  expect(sent).toEqual([])
})

describe('salir', () => {
  test('con cambios sin guardar, pregunta; «Seguir editando» se queda con lo escrito', async () => {
    const router = await openClub()
    await fireEvent.update(nameField(), 'Otro')
    const leaving = router.push('/')
    await fireEvent.click(await screen.findByRole('button', { name: 'Seguir editando' }))
    await leaving
    expect(router.currentRoute.value.path).toBe('/club')
    expect(nameField()).toHaveValue('Otro')

    const really = router.push('/')
    await fireEvent.click(await screen.findByRole('button', { name: 'Salir sin guardar' }))
    await really
    expect(router.currentRoute.value.path).toBe('/')
  })

  test('sin cambios, o después de guardar, sale sin preguntar', async () => {
    const router = await openClub()
    await fireEvent.update(nameField(), 'Otro')
    await fireEvent.click(button('Guardar'))
    await waitFor(() => expect(club.value?.name).toBe('Otro'))
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/')
  })

  test('al cerrar la pestaña, pregunta el navegador solo si hay cambios', async () => {
    await openClub()
    const closing = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(closing()).toBe(false)
    await fireEvent.update(nameField(), 'Otro')
    expect(closing()).toBe(true)
  })
})
