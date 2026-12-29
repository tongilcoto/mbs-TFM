// Las filas de Ingesta (plan R14, §3): una por pasada, en el orden en que las manda el servidor, que es quien ordena.
import type { components } from '../../api/schema'
import { formatInstant } from '../../theme/format'
import { namesOf, teamNames } from '../../theme/names'

export type Run = components['schemas']['IngestionRunResponse']
export type RunStatus = components['schemas']['IngestionRunStatus']
type Competition = components['schemas']['CompetitionResponse']
type Registration = components['schemas']['TeamRegistrationResponse']

// Una competición de la temporada, con el equipo del club que juega en ella: para la fila y para el filtro.
export interface CompetitionChoice {
  value: string
  label: string
  team: string
}

export interface RunRow {
  id: string
  when: string
  team: string
  competition: string
  kind: string
  status: RunStatus
  statusName: string
  // Por qué falló, o qué aviso dejó, y qué hacer: las frases son del servidor (D-175, D-176).
  reason?: { message: string; times: number; advice?: string; others: number }
}

const kindNames = namesOf('IngestionKind')
const statusNames = namesOf('IngestionRunStatus')

export const NO_TEAM = 'Sin equipo del club'

// Si en una competición juegan dos equipos del club, los dos, separados por coma, como en Competiciones.
export function competitionChoices(competitions: Competition[], registrations: Registration[]): CompetitionChoice[] {
  const names = teamNames(registrations.map((registration) => registration.team))
  return competitions.map((competition) => ({
    value: competition.id,
    label: competition.displayName,
    team:
      registrations
        .filter((registration) => registration.competitions.some((c) => c.competitionId === competition.id))
        .map((registration) => names.get(registration.team.id)!)
        .join(', ') || NO_TEAM,
  }))
}

// El filtro «Competición» (DW-58), agrupado por equipo. «Todas» va en su propio grupo, el primero: el desplegable
// solo admite opciones dentro de grupos. Los equipos salen en el orden en que los manda el servidor.
export interface CompetitionGroup {
  team: string
  items: CompetitionChoice[]
}
// No puede ser el texto vacío: PrimeVue lo toma por «nada elegido» y deja el campo en blanco.
export const ALL_COMPETITIONS = 'todas'

export function competitionGroups(choices: CompetitionChoice[], registrations: Registration[]): CompetitionGroup[] {
  const names = teamNames(registrations.map((registration) => registration.team))
  const position = new Map([...names.values()].map((name, index) => [name, index]))
  // Dos equipos en una competición: el grupo va donde el primero. Sin equipo, al final.
  const place = (team: string) => position.get(team.split(', ')[0]!) ?? Infinity
  const teams = [...new Set(choices.map((choice) => choice.team))].sort((a, b) => {
    const [first, second] = [place(a), place(b)]
    return first === second ? 0 : first - second
  })
  return [
    { team: 'Toda la temporada', items: [{ value: ALL_COMPETITIONS, label: 'Todas', team: '' }] },
    ...teams.map((team) => ({ team, items: choices.filter((choice) => choice.team === team) })),
  ]
}

// En una con avisos, cuántas veces sale el de la frase, y cuántos más hay «para mirar». Los que se arreglan solos no
// cuentan: no son el motivo de que esté «Con avisos».
function reasonOf(run: Run): RunRow['reason'] {
  if (!run.message) return undefined
  const warnings = run.status === 'warning' ? run.skipped.filter((skip) => skip.block === 'needs_attention') : []
  const times = warnings.filter((skip) => skip.message === run.message).length
  return { message: run.message, times, advice: run.advice ?? undefined, others: warnings.length - times }
}

export function runRows(runs: Run[], choices: CompetitionChoice[]): RunRow[] {
  const byId = new Map(choices.map((choice) => [choice.value, choice]))
  return runs.map((run) => {
    const competition = byId.get(run.competitionId)
    return {
      id: run.id,
      when: formatInstant(run.startedAt),
      team: competition?.team ?? NO_TEAM,
      competition: competition?.label ?? '',
      kind: kindNames[run.kind],
      status: run.status,
      statusName: statusNames[run.status],
      reason: reasonOf(run),
    }
  })
}
