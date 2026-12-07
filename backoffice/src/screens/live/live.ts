// Las reglas del directo en el móvil, sin pintar nada (plan Acta en directo, AD.8; DW-52 a DW-54).
import type { components } from '../../api/schema'
import { shownName } from '../../components/playerName'
import { toAddress } from '../home/seasons'
import { madridNow } from '../match/report'

type Appearance = components['schemas']['AppearanceResponse']
type Player = components['schemas']['PlayerResponse']
type MatchClock = components['schemas']['MatchClock']
type Modality = components['schemas']['Modality']
type UpdateAppearance = components['schemas']['UpdateAppearanceRequest']

// DW-54: «▶ Directo» se ve desde que se abre el acta (`reportOpensAt`, D-164) **hasta el final del día del partido**
// en Madrid, sin el acta de la Federación cargada y nunca en una temporada archivada. Después, lo que falte se completa
// en el acta. En la portada no se mira la temporada: su «Próximo» es de la que se ve.
export function liveIsOpen(
  match: { matchDate: string; reportOpensAt: string; reportLoadedAt?: string | null },
  season: { archivedAt?: string | null } | undefined,
  now: Date,
): boolean {
  if (season?.archivedAt != null || match.reportLoadedAt != null) return false
  if (madridNow(now).slice(0, 10) > match.matchDate) return false
  return now.getTime() >= Date.parse(match.reportOpensAt)
}

// DW-53: el directo cuelga del acta. La principal decide adónde se va: a los titulares si el reloj aún no ha empezado.
export function livePath(seasonLabel: string, matchId: string): string {
  return `/temporadas/${toAddress(seasonLabel)}/partidos/${matchId}/directo`
}

export function startersPath(seasonLabel: string, matchId: string): string {
  return `${livePath(seasonLabel, matchId)}/titulares`
}

// El partido ha empezado en el directo: alguien pulsó «▶ Comienzo 1ª parte» (D-166). Desde entonces, los titulares ya
// no se cambian: se hacen cambios (DW-52).
export function hasKickedOff(clock: MatchClock): boolean {
  return clock.firstHalfStartedAt != null
}

// Cuántos juegan a la vez, por la modalidad del equipo.
export function onField(modality: Modality): number {
  switch (modality) {
    case 'futbol_11':
      return 11
    case 'futbol_7':
      return 7
    default:
      return 5
  }
}

// Un convocado, como lo pinta la pantalla de titulares.
export interface Convoked {
  playerId: string
  appearanceId: string
  number?: number
  name: string
  goalkeeper: boolean
  // Ya es titular: sale marcado al volver (DW-52, DW-56).
  starter: boolean
}

// Los convocados del equipo («Convocado» o «Jugado»; las bajas y las sanciones, no), por dorsal y luego por nombre.
// El dorsal del acta manda sobre el de la plantilla. Sin el jugador en la plantilla, una raya.
export function convoked(appearances: Appearance[], players: Map<string, Player>): Convoked[] {
  return appearances
    .filter((row) => row.status === 'convocado_sin_minutos' || row.status === 'jugado')
    .map((row) => {
      const player = players.get(row.playerId)
      const number = row.shirtNumber ?? player?.shirtNumber ?? undefined
      return {
        playerId: row.playerId,
        appearanceId: row.id,
        number,
        name: player ? shownName(player.fullName) : '—',
        goalkeeper: player?.position === 'portero',
        starter: row.status === 'jugado' && row.starter,
      }
    })
    .sort((a, b) => (a.number ?? 1000) - (b.number ?? 1000) || a.name.localeCompare(b.name, 'es'))
}

// Al guardar los titulares, solo lo que cambia: el nuevo, «Jugado» y titular a la vez (D-170, DW-56); el que deja de
// serlo, «Convocado sin minutos», que le quita el titular (D-134).
export function startersChanges(list: Convoked[], starters: Set<string>): { appearanceId: string; body: UpdateAppearance }[] {
  return list.flatMap((c) => {
    const wanted = starters.has(c.playerId)
    if (wanted === c.starter) return []
    return [{ appearanceId: c.appearanceId, body: wanted ? { status: 'jugado', starter: true } : { status: 'convocado_sin_minutos' } }]
  })
}
