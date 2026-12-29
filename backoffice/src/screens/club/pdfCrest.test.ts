import { afterEach, describe, expect, test, vi } from 'vitest'
import { cropped, drawnBox, pdfToPng } from './pdfCrest'

// El escudo en PDF (plan R14, §3; DW-63): el recorte del margen y los fallos de lectura. Las pruebas de piezas no
// tienen dónde pintar: que el PDF salga transparente y a su tamaño lo mira el escenario, en un navegador de verdad.

// Una imagen de ancho × alto, vacía salvo los puntos dichos, con su opacidad (255, si no se dice).
function image(width: number, height: number, drawn: [x: number, y: number, alpha?: number][]) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (const [x, y, alpha = 255] of drawn) pixels[(y * width + x) * 4 + 3] = alpha
  return pixels
}

describe('drawnBox: el trozo dibujado, sin el margen vacío', () => {
  test('del primer punto al último, en las dos direcciones', () => {
    expect(drawnBox(image(10, 8, [[3, 2], [6, 5], [4, 6]]), 10, 8)).toEqual({ x: 3, y: 2, width: 4, height: 5 })
  })

  test('un solo punto, y uno en cada esquina', () => {
    expect(drawnBox(image(5, 4, [[4, 3]]), 5, 4)).toEqual({ x: 4, y: 3, width: 1, height: 1 })
    expect(drawnBox(image(5, 4, [[0, 0], [4, 3]]), 5, 4)).toEqual({ x: 0, y: 0, width: 5, height: 4 })
  })

  test('un punto medio transparente es dibujo: el borde suave no se corta', () => {
    expect(drawnBox(image(5, 4, [[1, 1, 1], [2, 1]]), 5, 4)).toEqual({ x: 1, y: 1, width: 2, height: 1 })
  })

  test('sin nada dibujado, nada', () => {
    expect(drawnBox(image(5, 4, []), 5, 4)).toBeUndefined()
  })
})

describe('cropped: cómo volver a pintar solo ese trozo, con 256 puntos en el lado largo', () => {
  test('uno alto', () => {
    expect(cropped({ x: 100, y: 50, width: 504, height: 512 }, 2)).toEqual({
      scale: 1, offsetX: -50, offsetY: -25, width: 252, height: 256,
    })
  })

  test('uno ancho y pequeño en una página grande: se amplía', () => {
    expect(cropped({ x: 10, y: 20, width: 64, height: 32 }, 1)).toEqual({
      scale: 4, offsetX: -40, offsetY: -80, width: 256, height: 128,
    })
  })

  test('uno finísimo tiene al menos un punto de alto', () => {
    expect(cropped({ x: 0, y: 0, width: 1024, height: 1 }, 1)).toMatchObject({ width: 256, height: 1 })
  })
})

describe('pdfToPng: cuando no se puede leer', () => {
  const lector = 'pdfjs-dist/legacy/build/pdf.mjs'
  const withReader = (failure: Error) =>
    vi.doMock(lector, () => ({
      GlobalWorkerOptions: {},
      getDocument: () => ({ promise: Promise.reject(failure), destroy: async () => undefined }),
    }))
  afterEach(() => {
    vi.doUnmock(lector)
    vi.resetModules()
  })

  test('un PDF estropeado', async () => {
    withReader(new Error('Invalid PDF structure.'))
    await expect(pdfToPng(new Blob(['x']))).rejects.toThrow('el PDF no se puede leer')
  })

  test('un PDF con contraseña', async () => {
    withReader(Object.assign(new Error('No password given'), { name: 'PasswordException' }))
    await expect(pdfToPng(new Blob(['x']))).rejects.toThrow('el PDF tiene contraseña')
  })

  test('el lector no se ha podido descargar', async () => {
    vi.doMock(lector, () => {
      throw new Error('Failed to fetch dynamically imported module')
    })
    await expect(pdfToPng(new Blob(['x']))).rejects.toThrow('no se ha podido descargar el lector de PDF; vuelve a intentarlo')
  })
})
