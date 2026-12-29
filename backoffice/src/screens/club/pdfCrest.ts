// El escudo en PDF, pasado a PNG en el navegador antes de subirlo (plan R14, §3; DW-63): la primera página, sin fondo,
// sin el margen vacío y con 256 puntos en el lado largo. El servidor no sabe abrir PDF (D-177). El lector, pdf.js de
// Mozilla, pesa más que toda la pantalla: se descarga solo aquí, al elegir un PDF.
import type { PDFPageProxy } from 'pdfjs-dist'

// Los del servidor: con más, los reduciría él.
const CREST_SIDE = 256
// Para buscar el dibujo dentro de la página.
const SEARCH_SIDE = 1024

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

// Por qué no se ha podido convertir, en palabras: sigue a «No se ha podido poner el escudo: …».
export class PdfProblem extends Error {}

// El rectángulo que ocupa lo dibujado en una imagen. Cada punto son cuatro números, y el cuarto, su opacidad. Sin nada
// dibujado, nada.
export function drawnBox(pixels: Uint8ClampedArray, width: number, height: number): Box | undefined {
  let left = width
  let right = -1
  let top = height
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = y
    }
  }
  if (right < 0) return undefined
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

// Cómo volver a pintar solo ese trozo, visto a esa escala, con el lado largo a su tamaño. Se pinta otra vez, y no se
// encoge ni se estira lo ya pintado, para que salga nítido aunque el escudo sea pequeño en una página grande.
export function cropped(box: Box, scale: number) {
  const factor = CREST_SIDE / Math.max(box.width, box.height)
  return {
    scale: scale * factor,
    offsetX: -box.x * factor,
    offsetY: -box.y * factor,
    width: Math.max(1, Math.round(box.width * factor)),
    height: Math.max(1, Math.round(box.height * factor)),
  }
}

export async function pdfToPng(file: Blob): Promise<Blob> {
  const reader = await loadReader()
  const loading = reader.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const document = await loading.promise
    return await firstPageToPng(await document.getPage(1))
  } catch (error) {
    if (error instanceof PdfProblem) throw error
    const locked = error instanceof Error && error.name === 'PasswordException'
    throw new PdfProblem(locked ? 'el PDF tiene contraseña' : 'el PDF no se puede leer', { cause: error })
  } finally {
    await loading.destroy()
  }
}

// La versión «legacy» es la misma, preparada para navegadores que no son de este año.
async function loadReader() {
  try {
    const [reader, worker] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ])
    reader.GlobalWorkerOptions.workerSrc = worker.default
    return reader
  } catch (error) {
    throw new PdfProblem('no se ha podido descargar el lector de PDF; vuelve a intentarlo', { cause: error })
  }
}

async function firstPageToPng(page: PDFPageProxy): Promise<Blob> {
  const size = page.getViewport({ scale: 1 })
  const scale = SEARCH_SIDE / Math.max(size.width, size.height)
  const whole = await paint(page, { scale, offsetX: 0, offsetY: 0, width: Math.ceil(size.width * scale), height: Math.ceil(size.height * scale) })
  const { width, height } = whole.canvas
  const box = drawnBox(whole.getImageData(0, 0, width, height).data, width, height)
  if (!box) throw new PdfProblem('la primera página del PDF está en blanco')

  const crest = await paint(page, cropped(box, scale))
  return new Promise((resolve, reject) =>
    crest.canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('Sin imagen'))), 'image/png'),
  )
}

async function paint(page: PDFPageProxy, { width, height, ...view }: ReturnType<typeof cropped>) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const canvasContext = canvas.getContext('2d', { willReadFrequently: true })!
  // `canvas: null`: si se le da el lienzo en vez de su contexto, pdf.js le quita la transparencia.
  await page.render({ canvas: null, canvasContext, viewport: page.getViewport(view), background: 'rgba(0,0,0,0)' }).promise
  return canvasContext
}
