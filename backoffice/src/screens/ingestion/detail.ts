// El detalle de una pasada (plan R14, §3; DW-59 a DW-61): cuánto tardó, qué escribió y qué dejó señalado, en
// palabras; y el texto entero que se copia. Las frases de los avisos y del error son del servidor.
import type { components } from '../../api/schema'
import { formatInstant } from '../../theme/format'
import { namesOf } from '../../theme/names'
import type { Run, RunRow } from './rows'

// Un motivo de lo señalado: cuántas veces sale, y cada dato distinto con las suyas.
export interface SkipGroup {
  message: string
  times: number
  details: { text: string; times: number }[]
}

export const blockNames = namesOf('IngestionSkipBlock')

// « (34 veces)»; una sola no se cuenta.
export function timesText(times: number): string {
  return times > 1 ? ` (${times} veces)` : ''
}

export function durationText(run: Run): string {
  if (!run.finishedAt) return 'Todavía no ha acabado'
  const seconds = Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000)
  const parts = [
    { amount: Math.floor(seconds / 3600), unit: 'h' },
    { amount: Math.floor(seconds / 60) % 60, unit: 'min' },
    { amount: seconds % 60, unit: 's' },
  ].filter((part) => part.amount > 0)
  const took = parts.map((part) => `${part.amount} ${part.unit}`).join(' ') || 'Menos de 1 s'
  return `${took} (acabó ${formatInstant(run.finishedAt)})`
}

// Las palabras de cada contador, con uno y con varios, en el orden en que se dicen. Con el tipo, si el catálogo gana
// un contador, esto no compila hasta ponerle las suyas.
const counterWords: Record<keyof components['schemas']['IngestionCounters'], [one: string, many: string]> = {
  opponentClubsCreated: ['club rival dado de alta', 'clubes rivales dados de alta'],
  opponentClubsUpdated: ['club rival actualizado', 'clubes rivales actualizados'],
  teamsCreated: ['equipo dado de alta', 'equipos dados de alta'],
  teamsUpdated: ['equipo actualizado', 'equipos actualizados'],
  roundsCreated: ['jornada dada de alta', 'jornadas dadas de alta'],
  roundsUpdated: ['jornada actualizada', 'jornadas actualizadas'],
  matchesCreated: ['partido dado de alta', 'partidos dados de alta'],
  matchesUpdated: ['partido actualizado', 'partidos actualizados'],
  standingRowsCreated: ['puesto de la clasificación dado de alta', 'puestos de la clasificación dados de alta'],
  standingRowsUpdated: ['puesto de la clasificación actualizado', 'puestos de la clasificación actualizados'],
  leagueScorersCreated: ['goleador dado de alta', 'goleadores dados de alta'],
  leagueScorersUpdated: ['goleador actualizado', 'goleadores actualizados'],
  leagueScorersRetired: ['goleador retirado', 'goleadores retirados'],
  matchReportsLoaded: ['acta cargada', 'actas cargadas'],
  matchReportsNotClosed: ['acta todavía sin cerrar', 'actas todavía sin cerrar'],
  matchReportsFailed: ['acta que no se pudo cargar', 'actas que no se pudieron cargar'],
  matchReportPlayersAdded: ['jugador dado de alta en una plantilla', 'jugadores dados de alta en una plantilla'],
}

// Los contadores que no son cero; y si no hay ninguno, por qué.
export function writtenText(run: Run): string[] {
  const written = (Object.keys(counterWords) as (keyof typeof counterWords)[])
    .filter((name) => run.counters[name] > 0)
    .map((name) => `${run.counters[name]} ${counterWords[name][run.counters[name] === 1 ? 0 : 1]}`)
  if (written.length > 0) return written
  if (run.status === 'failed') return ['Nada: una pasada que falla no deja nada a medias']
  if (run.status === 'accepted') return ['Todavía nada: no ha acabado']
  return ['Sin cambios']
}

// Cuántas veces sale cada texto, del que más al que menos; con las mismas, en el orden en que llegaron.
function tally(texts: string[]): { text: string; times: number }[] {
  const counts = new Map<string, number>()
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1)
  return [...counts].map(([text, times]) => ({ text, times })).sort((a, b) => b.times - a.times)
}

export function skipGroups(run: Run): { attention: SkipGroup[]; fixesItself: SkipGroup[] } {
  const groupsIn = (block: Run['skipped'][number]['block']): SkipGroup[] => {
    const skips = run.skipped.filter((skip) => skip.block === block)
    return tally(skips.map((skip) => skip.message)).map(({ text, times }) => ({
      message: text,
      times,
      details: tally(skips.filter((skip) => skip.message === text).map((skip) => skip.detail)),
    }))
  }
  return { attention: groupsIn('needs_attention'), fixesItself: groupsIn('fixes_itself') }
}

export function countIn(groups: SkipGroup[]): number {
  return groups.reduce((sum, group) => sum + group.times, 0)
}

// Lo que copia «Copiar el detalle»: texto plano y entero, para pegarlo en un correo (DW-59).
export function detailText(run: Run, row: RunRow): string {
  const groups = skipGroups(run)
  const blockLines = (name: string, block: SkipGroup[]) =>
    block.length === 0
      ? []
      : [
          `${name} (${countIn(block)}):`,
          ...block.flatMap((group) => [
            `- ${group.message}${timesText(group.times)}`,
            ...group.details.map((detail) => `  · ${detail.text}${timesText(detail.times)}`),
          ]),
        ]
  return [
    `Pasada de la ingesta ${run.id}`,
    `Empezó: ${row.when}`,
    `Duración: ${durationText(run)}`,
    `Equipo: ${row.team}`,
    `Competición: ${row.competition}`,
    `Qué: ${row.kind}`,
    `Cómo acabó: ${row.statusName}`,
    ...(row.reason ? [`Motivo: ${row.reason.message}${timesText(row.reason.times)}`] : []),
    ...(row.reason?.advice ? [`Qué hacer: ${row.reason.advice}`] : []),
    ...(run.error ? [`El texto técnico: ${run.error}`] : []),
    `Qué escribió: ${writtenText(run).join(', ')}`,
    run.skipped.length === 0 ? 'Lo que dejó señalado: nada' : `Lo que dejó señalado (${run.skipped.length}):`,
    ...blockLines(blockNames.needs_attention, groups.attention),
    ...blockLines(blockNames.fixes_itself, groups.fixesItself),
  ].join('\n')
}
