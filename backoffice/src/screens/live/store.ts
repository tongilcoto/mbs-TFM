// **El almacén del directo** (AD.12; DW-47, DW-48): la copia del partido en el móvil, la cola de lo que falta por
// enviar y lo apuntado desde este móvil, para «Deshacer». Uno por partido, compartido por la principal y las hojas: al
// pasar de una a otra no se vuelve a pedir nada.
//
// - **Sin red, se trabaja con la copia** guardada al entrar con red (DW-55).
// - **Lo que se apunta va a la copia al momento y a la cola**, que se envía en orden: al apuntar, al volver la red,
//   cada 15 s mientras quede algo y al abrir la página. Todo lleva el id del móvil: un reenvío no duplica (D-165).
// - **Lo que el servidor rechaza se queda con ⚠ y su motivo**, y la cola sigue.
// - La copia, la cola y lo apuntado se guardan en el navegador: sobreviven a cerrarlo.
import { reactive } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import { type ClockMark, withMark } from './clock'
import { type LiveData, fetchLive } from './fetchLive'

type Schemas = components['schemas']
type Goal = Schemas['GoalResponse']
type Card = Schemas['CardResponse']
type Substitution = Schemas['SubstitutionResponse']

// Una cosa por enviar. `eventId`, el evento al que toca (para ⏳ y ⚠ en «Lo último»).
export type Op = { opId: string; eventId: string; status: 'pending' | 'failed'; error?: string; at: string } & (
  | { kind: 'clock'; mark: ClockMark }
  | { kind: 'goalCreate'; body: Schemas['CreateGoalRequest'] & { id: string } }
  | { kind: 'goalUpdate'; body: Schemas['UpdateGoalRequest'] }
  | { kind: 'goalDelete' }
  | { kind: 'cardCreate'; body: Schemas['CreateCardRequest'] & { id: string } }
  | { kind: 'cardUpdate'; body: Schemas['UpdateCardRequest'] }
  | { kind: 'cardDelete' }
  | { kind: 'subCreate'; body: Schemas['CreateSubstitutionRequest'] & { id: string } }
  | { kind: 'subDelete' }
)

export type NewOp = Op extends infer O ? (O extends Op ? Omit<O, 'opId' | 'status' | 'error' | 'at'> : never) : never

// Lo apuntado desde este móvil, en orden, para «Deshacer» (DW-48). La segunda amarilla guarda cómo era la primera.
export interface Mine {
  eventId: string
  kind: 'goal' | 'card' | 'secondYellow' | 'sub'
  title: string
  previous?: { minute: number | null; comment: string | null }
}

export interface Live {
  data?: LiveData
  error?: ShownError
  // De dónde sale lo que se ve: del servidor, o de la copia porque no hay red.
  fromCopy: boolean
  queue: Op[]
  mine: Mine[]
  online: boolean
}

// ── Aplicar a la copia lo que se apunta ──

// La hora del toque, **sin milésimas**: el servidor solo acepta la hora en segundos («2026-12-07T12:45:03Z»), y con
// ellas contesta 400 y el reloj no se guarda (lo encontró un escenario de AD.14).
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')

// Lo que hace el servidor con cada cosa, hecho a mano en la copia, para verlo sin esperar a que llegue.
export function applyOp(data: LiveData, op: Op): LiveData {
  const match = data.match
  switch (op.kind) {
    case 'clock':
      return { ...data, match: { ...match, clock: withMark(match.clock, op.mark, op.at) } }
    case 'goalCreate': {
      if (data.goals.some((g) => g.id === op.body.id)) return data
      const conceding = op.body.scoringTeamId === match.home.teamId ? match.away.teamId : match.home.teamId
      const goal: Goal = {
        id: op.body.id, matchId: match.id, scoringTeamId: op.body.scoringTeamId, concedingTeamId: conceding,
        scorerPlayerId: op.body.scorerPlayerId ?? null, assistPlayerId: op.body.assistPlayerId ?? null,
        assisted: op.body.assisted ?? false, minute: op.body.minute ?? null, zone: op.body.zone ?? null,
        attackSide: op.body.attackSide ?? null, shotSide: op.body.shotSide ?? null, bodyPart: op.body.bodyPart ?? null,
        playType: op.body.playType ?? null, ownGoal: op.body.ownGoal ?? false, goalkeeperPlayerId: op.body.goalkeeperPlayerId ?? null,
        comment: op.body.comment ?? null, fromReport: false, createdAt: op.at, updatedAt: op.at,
      } as Goal
      return { ...data, goals: [...data.goals, goal] }
    }
    case 'goalUpdate':
      return { ...data, goals: data.goals.map((g) => (g.id === op.eventId ? ({ ...g, ...op.body, updatedAt: op.at } as Goal) : g)) }
    case 'goalDelete':
      return { ...data, goals: data.goals.filter((g) => g.id !== op.eventId) }
    case 'cardCreate': {
      if (data.cards.some((c) => c.id === op.body.id)) return data
      const card: Card = {
        id: op.body.id, playerId: op.body.playerId, matchId: match.id, teamId: op.body.teamId, type: op.body.type,
        isSecondYellow: op.body.isSecondYellow, minute: op.body.minute ?? null, comment: op.body.comment ?? null,
        fromReport: false, createdAt: op.at, updatedAt: op.at,
      } as Card
      return { ...data, cards: [...data.cards, card] }
    }
    case 'cardUpdate':
      return { ...data, cards: data.cards.map((c) => (c.id === op.eventId ? ({ ...c, ...op.body, updatedAt: op.at } as Card) : c)) }
    case 'cardDelete':
      return { ...data, cards: data.cards.filter((c) => c.id !== op.eventId) }
    case 'subCreate': {
      if (data.substitutions.some((s) => s.id === op.body.id)) return data
      const change: Substitution = { ...op.body, createdAt: op.at, updatedAt: op.at } as Substitution
      // Los que entran pasan a «Jugado» (D-169).
      const appearances = data.appearances.map((row) =>
        op.body.playersIn.includes(row.playerId) && row.status === 'convocado_sin_minutos' ? { ...row, status: 'jugado' as const } : row,
      )
      return { ...data, substitutions: [...data.substitutions, change], appearances }
    }
    case 'subDelete': {
      const change = data.substitutions.find((s) => s.id === op.eventId)
      const rest = data.substitutions.filter((s) => s.id !== op.eventId)
      if (!change) return data
      // El que había entrado y ya no tiene otro movimiento vuelve a «Convocado sin minutos».
      const moving = new Set(rest.flatMap((s) => [...s.playersIn, ...s.playersOut]))
      const appearances = data.appearances.map((row) =>
        change.playersIn.includes(row.playerId) && !moving.has(row.playerId) && row.status === 'jugado' && !row.starter
          ? { ...row, status: 'convocado_sin_minutos' as const }
          : row,
      )
      return { ...data, substitutions: rest, appearances }
    }
  }
}

// ── Guardar en el navegador ──

type Stored = Omit<LiveData, 'players'> & { players: Schemas['PlayerResponse'][] }

function read<T>(key: string): T | undefined {
  try {
    const text = localStorage.getItem(key)
    return text ? (JSON.parse(text) as T) : undefined
  } catch {
    return undefined
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin sitio o sin permiso: se sigue sin guardar, como si no hubiera navegador.
  }
}

const keys = (matchId: string) => ({ copy: `directo:${matchId}:copia`, queue: `directo:${matchId}:cola`, mine: `directo:${matchId}:mios` })

function saveCopy(matchId: string, data: LiveData) {
  write(keys(matchId).copy, { ...data, players: [...data.players.values()] } satisfies Stored)
}

function readCopy(matchId: string): LiveData | undefined {
  const stored = read<Stored>(keys(matchId).copy)
  return stored && { ...stored, players: new Map(stored.players.map((p) => [p.id, p])) }
}

function persist(matchId: string, live: Live) {
  write(keys(matchId).queue, live.queue)
  write(keys(matchId).mine, live.mine)
}

// ── El almacén de cada partido ──

const lives = new Map<string, Live>()
const sending = new Set<string>()
const retries = new Map<string, ReturnType<typeof setTimeout>>()
// Lo que se está enviando ahora mismo: «Deshacer» no lo quita de la cola, lo borra.
const inFlight = new Map<string, string>()

function liveOf(matchId: string): Live {
  let live = lives.get(matchId)
  if (!live) {
    live = reactive({
      fromCopy: false,
      queue: read<Op[]>(keys(matchId).queue) ?? [],
      mine: read<Mine[]>(keys(matchId).mine) ?? [],
      online: true,
    }) as Live
    lives.set(matchId, live)
  }
  return live
}

// Lo que se ve: lo último que se supo del servidor, con lo que aún no ha llegado encima.
function withQueue(data: LiveData, queue: Op[]): LiveData {
  return queue.filter((op) => op.status === 'pending').reduce(applyOp, data)
}

// Abre el directo de un partido: del servidor si hay red (y guarda la copia), o de la copia si no. Si ya estaba
// abierto (al volver de una hoja), tal cual, salvo que se pida otra vez.
export async function openLive(seasonAddress: string, matchId: string, signal: AbortSignal, again = false): Promise<Live> {
  const live = liveOf(matchId)
  if (live.data && !again) {
    void flush(matchId)
    return live
  }
  const result = await fetchLive(seasonAddress, matchId, signal)
  if (result.ok) {
    saveCopy(matchId, result.data)
    live.data = withQueue(result.data, live.queue)
    live.error = undefined
    live.fromCopy = false
    live.online = true
  } else {
    const copy = result.error.retry ? readCopy(matchId) : undefined
    if (copy) {
      live.data = withQueue(copy, live.queue)
      live.fromCopy = true
      live.online = false
    } else {
      live.error = result.error
    }
  }
  void flush(matchId)
  return live
}

// Apunta algo: a la copia al momento, a la cola y, si es nuevo, a lo apuntado desde este móvil.
export function record(matchId: string, op: NewOp, mine?: Mine) {
  const live = liveOf(matchId)
  const full = { ...op, opId: crypto.getRandomValues(new Uint32Array(2)).join('-'), status: 'pending', at: now() } as Op
  live.queue.push(full)
  if (live.data) live.data = applyOp(live.data, full)
  if (mine) live.mine.push(mine)
  persist(matchId, live)
  void flush(matchId)
}

// Una cosa de la cola, al servidor. Un borrado de algo que ya no está (404) también vale: ya estaba hecho (D-165).
async function sendOp(op: Op) {
  switch (op.kind) {
    case 'clock':
      return asResult(api.PUT('/matches/{matchId}/clock/{mark}', { params: { path: { matchId: op.eventId.split(':')[1]!, mark: op.mark } }, body: { at: op.at } }))
    case 'goalCreate':
      return asResult(api.POST('/goals', { body: op.body }))
    case 'goalUpdate':
      return asResult(api.PUT('/goals/{goalId}', { params: { path: { goalId: op.eventId } }, body: op.body }))
    case 'goalDelete':
      return asResult(api.DELETE('/goals/{goalId}', { params: { path: { goalId: op.eventId } } }))
    case 'cardCreate':
      return asResult(api.POST('/cards', { body: op.body }))
    case 'cardUpdate':
      return asResult(api.PUT('/cards/{cardId}', { params: { path: { cardId: op.eventId } }, body: op.body }))
    case 'cardDelete':
      return asResult(api.DELETE('/cards/{cardId}', { params: { path: { cardId: op.eventId } } }))
    case 'subCreate':
      return asResult(api.POST('/substitutions', { body: op.body }))
    case 'subDelete':
      return asResult(api.DELETE('/substitutions/{substitutionId}', { params: { path: { substitutionId: op.eventId } } }))
  }
}

const isDelete = (op: Op) => op.kind === 'goalDelete' || op.kind === 'cardDelete' || op.kind === 'subDelete'
const notFoundCodes = ['GOAL_NOT_FOUND', 'CARD_NOT_FOUND', 'SUBSTITUTION_NOT_FOUND']

// Envía la cola en orden. Sin red, para y lo reintenta en 15 s; lo que el servidor rechaza se queda con ⚠ y se sigue.
export async function flush(matchId: string) {
  if (sending.has(matchId)) return
  const live = liveOf(matchId)
  sending.add(matchId)
  clearTimeout(retries.get(matchId))
  try {
    for (;;) {
      const op = live.queue.find((o) => o.status === 'pending')
      if (!op) break
      inFlight.set(matchId, op.opId)
      const result = await sendOp(op)
      inFlight.delete(matchId)
      if (!live.queue.includes(op)) continue
      if (result.ok || (isDelete(op) && notFoundCodes.includes(result.error.code ?? ''))) {
        live.queue.splice(live.queue.indexOf(op), 1)
        live.online = true
      } else if (result.error.retry) {
        live.online = false
        retries.set(matchId, setTimeout(() => void flush(matchId), 15000))
        break
      } else {
        op.status = 'failed'
        op.error = result.error.message
      }
      persist(matchId, live)
    }
  } finally {
    sending.delete(matchId)
  }
}

// «Deshacer» (DW-48): lo último apuntado desde este móvil que aún esté. Si no se había enviado, se quita de la cola;
// si ya llegó, se envía el borrado; la segunda amarilla vuelve a amarilla con su minuto de antes. Dice qué deshizo.
export function undo(matchId: string): string | undefined {
  const live = liveOf(matchId)
  const data = live.data
  if (!data) return undefined
  const exists = (m: Mine) =>
    m.kind === 'goal' ? data.goals.some((g) => g.id === m.eventId)
      : m.kind === 'sub' ? data.substitutions.some((s) => s.id === m.eventId)
        : data.cards.some((c) => c.id === m.eventId)
  while (live.mine.length && !exists(live.mine[live.mine.length - 1]!)) live.mine.pop()
  const last = live.mine.pop()
  if (!last) return undefined
  const creating = live.queue.find((op) => op.eventId === last.eventId && (op.kind === 'goalCreate' || op.kind === 'cardCreate' || op.kind === 'subCreate'))
  const unsent = creating && inFlight.get(matchId) !== creating.opId
  if (unsent) {
    // Aún no ha llegado: se quita de la cola, y la copia se rehace sin él.
    live.queue = live.queue.filter((op) => op.eventId !== last.eventId)
    const remove: Op = { ...creating, kind: last.kind === 'goal' ? 'goalDelete' : last.kind === 'sub' ? 'subDelete' : 'cardDelete' } as Op
    live.data = applyOp(data, remove)
  } else if (last.kind === 'secondYellow') {
    record(matchId, { kind: 'cardUpdate', eventId: last.eventId, body: { type: 'amarilla', isSecondYellow: false, minute: last.previous?.minute ?? null, comment: last.previous?.comment ?? null } })
  } else {
    record(matchId, { kind: last.kind === 'goal' ? 'goalDelete' : last.kind === 'sub' ? 'subDelete' : 'cardDelete', eventId: last.eventId } as NewOp)
  }
  persist(matchId, live)
  return last.title
}

// Para las pruebas: olvida todo lo de memoria.
export function forgetLives() {
  lives.clear()
  sending.clear()
  inFlight.clear()
  retries.forEach((timer) => clearTimeout(timer))
  retries.clear()
}

// Al volver la red, se envía lo pendiente de todos los partidos abiertos.
if (typeof window !== 'undefined') window.addEventListener('online', () => lives.forEach((_, matchId) => void flush(matchId)))
