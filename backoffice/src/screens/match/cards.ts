// Lo que deciden las tarjetas del acta sin pintar nada (plan R7, decisión 5e; R7.3, P5 y P6; D-45, D-136, D-137).
// La tabla, y el formulario de la tarjeta: lo obligatorio, qué queda fijo en una de la Federación y la tarjeta entera
// que se manda al guardar (decisión 1 de R7.17). Las del rival no se apuntan (D-136).
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'

type Player = components['schemas']['PlayerResponse']
type Card = components['schemas']['CardResponse']
export type CardBody = components['schemas']['UpdateCardRequest']

// Las tres tarjetas, como se rotulan (5e): la segunda amarilla es una roja, con dos cartulinas amarillas de icono.
export type CardKind = 'amarilla' | 'roja_directa' | 'segunda_amarilla'

export const cardKinds: { value: CardKind; label: string }[] = [
  { value: 'amarilla', label: 'Amarilla' },
  { value: 'roja_directa', label: 'Roja directa' },
  { value: 'segunda_amarilla', label: 'Segunda amarilla' },
]

export function kindOf(card: Pick<Card, 'type' | 'isSecondYellow'>): CardKind {
  if (card.type === 'amarilla') return 'amarilla'
  return card.isSecondYellow ? 'segunda_amarilla' : 'roja_directa'
}

export function cardName(card: Pick<Card, 'type' | 'isSecondYellow'>): string {
  const kind = kindOf(card)
  return cardKinds.find((option) => option.value === kind)!.label
}

// ── La tabla ──

export interface CardRow {
  id: string
  minute: string
  player: string
  kind: CardKind
  // «Amarilla», «Roja directa» o «Segunda amarilla» (decisión 5e).
  card: string
  comment?: string
  // Una de la Federación no se borra (D-137).
  fromReport: boolean
}

export function cardRows(cards: Card[], players: Map<string, Player>): CardRow[] {
  return cards.map((card) => {
    const player = players.get(card.playerId)
    return {
      id: card.id,
      minute: card.minute == null ? '—' : `${card.minute}'`,
      player: player ? shownName(player.fullName) : '—',
      kind: kindOf(card),
      card: cardName(card),
      comment: card.comment ?? undefined,
      fromReport: card.fromReport,
    }
  })
}

// ── El formulario ──

export interface CardDraft {
  playerId: string | null
  kind: CardKind | null
  minute: string
  comment: string
}

export function emptyCardDraft(): CardDraft {
  return { playerId: null, kind: null, minute: '', comment: '' }
}

export function cardDraftOf(card: Card): CardDraft {
  return { playerId: card.playerId, kind: kindOf(card), minute: card.minute == null ? '' : String(card.minute), comment: card.comment ?? '' }
}

// Lo obligatorio: el jugador y la tarjeta (R7.3, P5). Lo que falta, con su motivo, junto a su campo.
export function cardProblems(draft: CardDraft): { player?: string; kind?: string } {
  return {
    ...(draft.playerId ? {} : { player: 'Elige el jugador' }),
    ...(draft.kind ? {} : { kind: 'Elige la tarjeta' }),
  }
}

// La tarjeta entera (decisión 1 de R7.17): el minuto y el comentario vacíos, `null`.
export function cardBody(kind: CardKind, comment: string, minute: number | null): CardBody {
  const text = comment.trim()
  return {
    type: kind === 'amarilla' ? 'amarilla' : 'roja',
    isSecondYellow: kind === 'segunda_amarilla',
    minute,
    comment: text === '' ? null : text,
  }
}
