// El escudo del club (plan R14, §3; D-177, DW-63): qué ficheros valen, cómo se sube y se quita, y qué se dice si no se
// ha podido. Como la foto del jugador, y además en PDF, que se convierte antes de subirlo.
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult, type Result } from '../../api/result'
import type { Club } from '../../club'
import { photoProblem } from '../team/photoUpload'
import { pdfToPng, PdfProblem } from './pdfCrest'

const PDF = 'application/pdf'
const TYPES = ['image/png', 'image/jpeg', PDF]
export const CREST_TYPES = TYPES.join(',')

// El tope del servidor. Se mira aquí por el PDF, que a él le llega ya convertido.
const MAX_BYTES = 5 * 1024 * 1024

const wrongType = 'tiene que ser PNG, JPEG o PDF'

export type PreparedCrest = { ok: true; image: Blob } | { ok: false; reason: string }

export async function prepareCrest(file: File): Promise<PreparedCrest> {
  if (!TYPES.includes(file.type)) return { ok: false, reason: wrongType }
  if (file.size > MAX_BYTES) return { ok: false, reason: 'pesa más de 5 MB' }
  if (file.type !== PDF) return { ok: true, image: file }
  try {
    return { ok: true, image: await pdfToPng(file) }
  } catch (error) {
    if (error instanceof PdfProblem) return { ok: false, reason: error.message }
    throw error
  }
}

export function uploadCrest(image: Blob): Promise<Result<Club>> {
  return asResult(
    api.PUT('/club/crest', {
      // En crudo, con su tipo, como la foto.
      body: image as never,
      bodySerializer: (body: unknown) => body as Blob,
      headers: { 'Content-Type': image.type },
    }),
  )
}

export function removeCrest(): Promise<Result<unknown>> {
  return asResult(api.DELETE('/club/crest'))
}

// El motivo, en minúscula: sigue a «No se ha podido poner el escudo: …».
export function crestProblem(error: ShownError): string {
  return error.code === 'UNSUPPORTED_IMAGE_TYPE' ? wrongType : photoProblem(error)
}
