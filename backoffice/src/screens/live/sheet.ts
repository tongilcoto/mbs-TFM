// Lo que comparten las hojas del directo (gol, tarjeta y cambio; AD.10 y AD.11), sin pintar nada: quién está en el
// campo y en el banquillo ahora, el portero que encaja, el identificador que pone el móvil y la franja de la vuelta.
import { ref } from 'vue'
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'

type Appearance = components['schemas']['AppearanceResponse']
type Player = components['schemas']['PlayerResponse']
type Card = components['schemas']['CardResponse']
type Substitution = components['schemas']['SubstitutionResponse']

// Un jugador como lo pintan las rejillas de las hojas.
export interface Tile {
  playerId: string
  number?: number
  name: string
  goalkeeper: boolean
  // Debajo del nombre: «salió en el 27'» o «entró en el 27'», el último movimiento.
  note?: string
  // En la esquina, la tarjeta que ya lleva (maqueta 3).
  mark?: 'amarilla' | 'roja'
  // Apagado y sin poder elegirse: el expulsado, en la hoja de la tarjeta.
  disabled?: boolean
}

// En el campo ahora (los titulares, con los cambios, sin los expulsados; D-170) y en el banquillo (el resto de los
// convocados, sin los expulsados), cada lista por dorsal.
export function fieldAndBench(
  appearances: Appearance[],
  substitutions: Substitution[],
  cards: Card[],
  players: Map<string, Player>,
): { field: Tile[]; bench: Tile[] } {
  const field = new Set(appearances.filter((row) => row.status === 'jugado' && row.starter).map((row) => row.playerId))
  const ordered = [...substitutions].sort((a, b) => a.minute - b.minute || a.createdAt.localeCompare(b.createdAt))
  for (const change of ordered) {
    change.playersOut.forEach((id) => field.delete(id))
    change.playersIn.forEach((id) => field.add(id))
  }
  const sentOff = new Set(cards.filter((card) => card.type === 'roja').map((card) => card.playerId))
  const notes = movementNotes(ordered)
  const tile = (row: Appearance): Tile => {
    const player = players.get(row.playerId)
    const note = notes.get(row.playerId)
    return {
      playerId: row.playerId,
      number: row.shirtNumber ?? player?.shirtNumber ?? undefined,
      name: player ? shownName(player.fullName) : '—',
      goalkeeper: player?.position === 'portero',
      ...(note ? { note } : {}),
    }
  }
  const byNumber = (a: Tile, b: Tile) => (a.number ?? 1000) - (b.number ?? 1000) || a.name.localeCompare(b.name, 'es')
  const called = appearances.filter((row) => (row.status === 'jugado' || row.status === 'convocado_sin_minutos') && !sentOff.has(row.playerId))
  return {
    field: called.filter((row) => field.has(row.playerId)).map(tile).sort(byNumber),
    bench: called.filter((row) => !field.has(row.playerId)).map(tile).sort(byNumber),
  }
}

// El último movimiento de cada jugador, para recordarlo en la rejilla (maqueta 4): «salió en el 27'».
function movementNotes(ordered: Substitution[]): Map<string, string> {
  const notes = new Map<string, string>()
  for (const change of ordered) {
    change.playersOut.forEach((id) => notes.set(id, `salió en el ${change.minute}'`))
    change.playersIn.forEach((id) => notes.set(id, `entró en el ${change.minute}'`))
  }
  return notes
}

// Las tarjetas que ya lleva cada jugador (maqueta 3): la amarilla suelta y si está expulsado (roja directa o segunda
// amarilla).
export function cardStatus(cards: Card[], playerId: string): { yellow?: Card; sentOff: boolean } {
  const own = cards.filter((card) => card.playerId === playerId)
  const yellow = own.find((card) => card.type === 'amarilla')
  return { ...(yellow ? { yellow } : {}), sentOff: own.some((card) => card.type === 'roja') }
}

// Qué se graba al elegir la tarjeta (D-45): una amarilla a quien ya tiene una **es la segunda amarilla**, y como el
// servidor no admite una segunda amarilla con la primera suelta, **la primera se corrige a «roja por segunda
// amarilla»** con el minuto de la segunda. Una roja directa se apunta aparte: convive con la amarilla.
export function cardWrite(
  color: 'amarilla' | 'roja',
  status: { yellow?: Card; sentOff: boolean },
): { kind: 'create'; type: 'amarilla' | 'roja'; isSecondYellow: false } | { kind: 'secondYellow'; cardId: string } {
  if (color === 'amarilla' && status.yellow) return { kind: 'secondYellow', cardId: status.yellow.id }
  return { kind: 'create', type: color, isSecondYellow: false }
}

// «Nuestro portero» de un gol del rival (D-153): el portero que está en el campo, si hay uno y solo uno.
export function goalkeeperOf(field: Tile[]): string | null {
  const keepers = field.filter((t) => t.goalkeeper)
  return keepers.length === 1 ? keepers[0]!.playerId : null
}

// «9 · Pablo Gil», o el nombre sin dorsal.
export function tileLabel(t: Tile): string {
  return t.number == null ? t.name : `${t.number} · ${t.name}`
}

// El identificador que pone el móvil a cada evento (D-165). Sin `crypto.randomUUID` (una página sin https), uno
// igual de aleatorio, a mano.
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// La franja de la principal al volver de una hoja: «✓ Gol nuestro · 9 · Pablo Gil · 34'» (maqueta). Se guarda aquí y
// la principal la enseña y la vacía.
export const pendingBanner = ref<string>()

// Se vuelve a la principal desde una hoja, que ya apuntó en la copia: la principal no vuelve a pedirlo todo (DW-55).
// Al entrar de otro sitio (los titulares, el acta, la portada), sí.
export const returningFromSheet = ref(false)
