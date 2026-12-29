import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { type Club, club } from '../../club'
import { notice } from '../../notice'
import { primeVueOptions } from '../../theme/primevue'
import ClubCrest from './ClubCrest.vue'
import { pdfToPng, PdfProblem } from './pdfCrest'

// «Escudo», en Club (plan R14, §3; D-177, DW-63): sus dos muestras, ponerlo, cambiarlo y quitarlo. Se guarda al
// elegirlo, y la cabecera cambia en el momento porque el club nuevo queda en el sitio común (club.ts).

vi.mock('./pdfCrest', async (original) => ({ ...(await original<typeof import('./pdfCrest')>()), pdfToPng: vi.fn() }))

const OLD = '/api/v1/club-crests/viejo.png'
const NEW = '/api/v1/club-crests/nuevo.png'
const withCrest = (crestUrl: string | null) => ({ name: 'Celtic Castilla', shortName: 'Celtic', crestUrl }) as Club

let sent: { method: string; type: string | null }[]
function fakeServer(answer?: () => Response | Promise<Response>) {
  sent = []
  vi.stubGlobal('fetch', async (request: Request) => {
    if (new URL(request.url).pathname !== '/api/v1/club/crest') throw new Error(`Petición no esperada: ${request.url}`)
    sent.push({ method: request.method, type: request.headers.get('Content-Type') })
    if (answer) return answer()
    return request.method === 'PUT' ? Response.json(withCrest(NEW)) : new Response(null, { status: 204 })
  })
}

const open = () => render(ClubCrest, { global: { plugins: [[PrimeVue, primeVueOptions]] } })
const button = (name: string) => screen.getByRole('button', { name })
const pick = (type: string) =>
  fireEvent.change(document.getElementById('club-crest')!, { target: { files: [new File(['x'], 'escudo', { type })] } })
const samples = () => ['En el modo oscuro', 'En el modo claro'].map((name) => screen.getByRole('figure', { name }))
const crests = () => samples().map((sample) => sample.querySelector('img')?.getAttribute('src'))

beforeEach(() => {
  club.value = withCrest(null)
  vi.mocked(pdfToPng).mockReset()
  fakeServer()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  club.value = undefined
  notice.value = undefined
})

describe('lo que enseña', () => {
  test('con escudo, en las dos muestras, con el nombre corto; y «Cambiar escudo» y «Quitar»', () => {
    club.value = withCrest(OLD)
    open()
    expect(crests()).toEqual([OLD, OLD])
    for (const sample of samples()) expect(sample).toHaveTextContent('Celtic')
    expect(button('Cambiar escudo')).toBeEnabled()
    expect(button('Quitar')).toBeEnabled()
  })

  test('sin escudo, un hueco en cada muestra, y solo «Poner escudo», con su ayuda', () => {
    open()
    expect(crests()).toEqual([undefined, undefined])
    for (const sample of samples()) expect(within(sample).getByTestId('crest-gap')).toBeInTheDocument()
    expect(button('Poner escudo')).toHaveAccessibleDescription(
      'PNG, JPEG o PDF, hasta 5 MB. Mejor con el fondo transparente; se reduce a 256 puntos.',
    )
    expect(screen.queryByRole('button', { name: 'Quitar' })).not.toBeInTheDocument()
  })
})

describe('ponerlo', () => {
  test('un PNG se guarda al elegirlo, tal cual, y se ve ya', async () => {
    open()
    await pick('image/png')
    await waitFor(() => expect(club.value?.crestUrl).toBe(NEW))
    expect(sent).toEqual([{ method: 'PUT', type: 'image/png' }])
    expect(notice.value).toBe('Escudo guardado')
    await waitFor(() => expect(crests()).toEqual([NEW, NEW]))
    expect(button('Cambiar escudo')).toBeEnabled()
  })

  test('un PDF se sube como el PNG en que se ha convertido', async () => {
    vi.mocked(pdfToPng).mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    open()
    await pick('application/pdf')
    await waitFor(() => expect(club.value?.crestUrl).toBe(NEW))
    expect(sent).toEqual([{ method: 'PUT', type: 'image/png' }])
  })

  test('mientras tanto lo dice, con los botones apagados', async () => {
    let finish!: (png: Blob) => void
    vi.mocked(pdfToPng).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    club.value = withCrest(OLD)
    open()
    await pick('application/pdf')
    expect(screen.getByRole('status')).toHaveTextContent('Guardando el escudo…')
    expect(button('Cambiar escudo')).toBeDisabled()
    expect(button('Quitar')).toBeDisabled()

    finish(new Blob(['png'], { type: 'image/png' }))
    await waitFor(() => expect(button('Cambiar escudo')).toBeEnabled())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  test('solo cambia el escudo: si los nombres han cambiado mientras subía, se quedan', async () => {
    fakeServer(() => {
      club.value = { ...club.value!, shortName: 'Castilla' }
      return Response.json(withCrest(NEW))
    })
    open()
    await pick('image/png')
    await waitFor(() => expect(club.value).toMatchObject({ crestUrl: NEW, shortName: 'Castilla' }))
  })
})

describe('cuando no se puede', () => {
  test('un fichero que no vale no se sube, lo dice, y el de antes se queda', async () => {
    club.value = withCrest(OLD)
    open()
    await pick('text/plain')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se ha podido poner el escudo: tiene que ser PNG, JPEG o PDF.',
    )
    expect(sent).toEqual([])
    expect(crests()).toEqual([OLD, OLD])
  })

  test('un PDF que no se puede leer, tampoco', async () => {
    vi.mocked(pdfToPng).mockRejectedValue(new PdfProblem('el PDF no se puede leer'))
    open()
    await pick('application/pdf')
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido poner el escudo: el PDF no se puede leer.')
    expect(sent).toEqual([])
  })

  test('si lo rechaza el servidor, su motivo, que se va al elegir otro', async () => {
    let rejects = true
    fakeServer(() =>
      rejects ? Response.json({ code: 'NOT_AN_IMAGE' }, { status: 400 }) : Response.json(withCrest(NEW)),
    )
    open()
    await pick('image/png')
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido poner el escudo: el fichero no es una imagen.')
    rejects = false
    await pick('image/png')
    await waitFor(() => expect(club.value?.crestUrl).toBe(NEW))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('«Quitar»', () => {
  test('lo quita y deja el hueco; el foco pasa a «Poner escudo»', async () => {
    club.value = withCrest(OLD)
    open()
    button('Quitar').focus()
    await fireEvent.click(button('Quitar'))
    await waitFor(() => expect(club.value?.crestUrl).toBeNull())
    expect(sent).toEqual([{ method: 'DELETE', type: null }])
    expect(notice.value).toBe('Escudo quitado')
    await waitFor(() => expect(button('Poner escudo')).toHaveFocus())
  })

  test('si falla, lo dice y se queda', async () => {
    club.value = withCrest(OLD)
    fakeServer(() => new Response('', { status: 500 }))
    open()
    await fireEvent.click(button('Quitar'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido quitar el escudo: ')
    expect(crests()).toEqual([OLD, OLD])
  })
})
