// Las filas de Competiciones (plan R9, §3): una por competición de la temporada, en el orden de `listCompetitions`.
import type { components } from '../../api/schema'
import { namesOf, teamNames } from '../../theme/names'

type Competition = components['schemas']['CompetitionResponse']
type Registration = components['schemas']['TeamRegistrationResponse']
type Bracket = components['schemas']['SanctionBracketResponse']

export interface CompetitionRow {
  id: string
  // Categoría · división · grupo, como lo dice el servidor (`displayName`) y como lo enseña la portada.
  name: string
  modality: string
  // El equipo del club que juega en ella; vacío si no hay, y los dos separados por coma si hay dos.
  team: string
  // Los umbrales, «5 · 10 · 13 · 16»; `undefined`, sin tramos.
  thresholds: string | undefined
}

const modalityNames = namesOf('Modality')

// Los umbrales son el final de cada tramo (D-51): de los tramos `0-5, 6-10` salen `5 · 10`.
export function thresholdsText(brackets: Pick<Bracket, 'yellowTo'>[]): string | undefined {
  return brackets.length === 0 ? undefined : brackets.map((b) => b.yellowTo).join(' · ')
}

export function competitionRows(
  competitions: Competition[],
  registrations: Registration[],
  brackets: ReadonlyMap<string, Pick<Bracket, 'yellowTo'>[]>,
): CompetitionRow[] {
  // Los nombres de los equipos, como en la portada («Alevín A · Femenino» si hace falta distinguirlo).
  const names = teamNames(registrations.map((registration) => registration.team))
  return competitions.map((competition) => ({
    id: competition.id,
    name: competition.displayName,
    modality: modalityNames[competition.modality],
    team: registrations
      .filter((registration) => registration.competitions.some((c) => c.competitionId === competition.id))
      .map((registration) => names.get(registration.team.id)!)
      .join(', '),
    thresholds: thresholdsText(brackets.get(competition.id) ?? []),
  }))
}
