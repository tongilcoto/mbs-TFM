// El club y su escudo en los escenarios de Club (plan R14): leer y preparar los datos por la API, los ficheros de
// prueba, y mirar por dentro el escudo que sirve el servidor.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from 'playwright'
import { expectApi } from './club-api.ts'
import type { ScenarioClub } from './clubs.ts'
import type { PickedFile } from './players.ts'

export interface ClubNotes {
  /** El club, leído del servidor antes de abrir la pantalla. */
  before?: ClubAnswer
  /** Lo escrito en los campos. */
  name?: string
  shortName?: string
  /** El fichero elegido, para saber de qué color es el escudo. */
  picked?: CrestFile
}

/** Lo que devuelve `getClub`, en lo que miran los escenarios. */
export interface ClubAnswer {
  name: string
  shortName: string
  crestUrl?: string | null
}

export const readClub = (club: ScenarioClub) => expectApi<ClubAnswer>(club, 'GET', '/club', undefined, 200)

/**
 * Los dos escudos de prueba: un rombo de un color sobre fondo transparente, que toca los cuatro lados. En el PDF, el
 * rombo mide 50 × 60 puntos en una página de 200 × 300: lo demás es margen.
 */
export type CrestFile = 'escudo.png' | 'escudo.pdf'
export const crestFile = (name: CrestFile) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))
export const crestColors: Record<CrestFile, [number, number, number]> = { 'escudo.png': [180, 30, 60], 'escudo.pdf': [26, 77, 179] }

/** Le pone al club el escudo PNG de prueba, por la API. */
export async function putCrest(club: ScenarioClub) {
  await expectApi(club, 'PUT', '/club/crest', { raw: readFileSync(crestFile('escudo.png')), type: 'image/png' }, 200)
}

export const notACrest: PickedFile = { name: 'escudo.txt', mimeType: 'text/plain', buffer: Buffer.from('Esto no es un escudo.\n') }

export interface CrestLook {
  isPng: boolean
  width: number
  height: number
  /** El color del centro, y si es opaco. */
  center: number[]
  /** La opacidad de las cuatro esquinas: 0, transparente. */
  corners: number[]
  /** Cuánto margen vacío hay por cada lado, en puntos: arriba, derecha, abajo e izquierda. */
  margins: number[]
}

/** El escudo que hay en esa dirección, mirado por dentro en el navegador. */
export function lookInside(page: Page, url: string): Promise<CrestLook> {
  return page.evaluate(async (address) => {
    const answer = await fetch(address)
    if (!answer.ok) throw new Error(`el servidor contestó ${answer.status} al pedir el escudo`)
    const file = await answer.blob()
    const signature = [...new Uint8Array(await file.slice(0, 4).arrayBuffer())].join()
    const image = await createImageBitmap(file)
    const { width, height } = image
    const context = new OffscreenCanvas(width, height).getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)
    let [top, right, bottom, left] = [height, -1, -1, width]
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] === 0) continue
      top = Math.min(top, Math.floor(i / width))
      bottom = Math.floor(i / width)
      left = Math.min(left, i % width)
      right = Math.max(right, i % width)
    }
    const middle = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4
    return {
      isPng: signature === '137,80,78,71',
      width,
      height,
      center: [...data.slice(middle, middle + 4)],
      corners: [0, width - 1, (height - 1) * width, height * width - 1].map((i) => data[i * 4 + 3]!),
      margins: [top, width - 1 - right, height - 1 - bottom, left],
    }
  }, url)
}
