import { beforeEach, describe, expect, test, vi } from 'vitest'
import { CREST_TYPES, crestProblem, prepareCrest } from './crest'
import { pdfToPng, PdfProblem } from './pdfCrest'

// El escudo antes de subirlo (plan R14, §3; DW-63): qué ficheros valen, el PDF pasado a PNG, y los motivos.

vi.mock('./pdfCrest', async (original) => ({ ...(await original<typeof import('./pdfCrest')>()), pdfToPng: vi.fn() }))

const file = (type: string, bytes = 1) => new File([new Uint8Array(bytes)], 'escudo', { type })
const MB5 = 5 * 1024 * 1024

beforeEach(() => {
  vi.mocked(pdfToPng).mockReset()
})

describe('prepareCrest', () => {
  test.each(['image/png', 'image/jpeg'])('un %s va tal cual, sin tocar el lector de PDF', async (type) => {
    const crest = file(type)
    expect(await prepareCrest(crest)).toEqual({ ok: true, image: crest })
    expect(pdfToPng).not.toHaveBeenCalled()
  })

  test('un PDF va convertido', async () => {
    const png = new Blob(['png'], { type: 'image/png' })
    vi.mocked(pdfToPng).mockResolvedValue(png)
    const prepared = await prepareCrest(file('application/pdf'))
    expect(prepared.ok && prepared.image).toBe(png)
  })

  test('un PDF que no se puede convertir dice por qué', async () => {
    vi.mocked(pdfToPng).mockRejectedValue(new PdfProblem('el PDF tiene contraseña'))
    expect(await prepareCrest(file('application/pdf'))).toEqual({ ok: false, reason: 'el PDF tiene contraseña' })
  })

  test.each(['text/plain', 'image/svg+xml', ''])('otro tipo («%s») no vale', async (type) => {
    expect(await prepareCrest(file(type))).toEqual({ ok: false, reason: 'tiene que ser PNG, JPEG o PDF' })
  })

  test('5 MB justos valen; uno más, no, sea imagen o PDF', async () => {
    expect((await prepareCrest(file('image/png', MB5))).ok).toBe(true)
    for (const type of ['image/png', 'application/pdf'])
      expect(await prepareCrest(file(type, MB5 + 1))).toEqual({ ok: false, reason: 'pesa más de 5 MB' })
    expect(pdfToPng).not.toHaveBeenCalled()
  })
})

test('el selector ofrece los tres tipos', () => {
  expect(CREST_TYPES).toBe('image/png,image/jpeg,application/pdf')
})

test('el motivo del servidor, como en la foto, salvo los tipos que valen', () => {
  const problem = (code: string) => crestProblem({ message: 'Ha fallado el servidor', code } as Parameters<typeof crestProblem>[0])
  expect(problem('UNSUPPORTED_IMAGE_TYPE')).toBe('tiene que ser PNG, JPEG o PDF')
  expect(problem('NOT_AN_IMAGE')).toBe('el fichero no es una imagen')
  expect(problem('IMAGE_TOO_LARGE')).toBe('pesa más de 5 MB, o es demasiado grande')
  expect(problem('OTRO')).toBe('ha fallado el servidor')
})
