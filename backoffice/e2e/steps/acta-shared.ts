// Lo que comparten los pasos de los goles, las tarjetas y la carga del acta: la plantilla con su nombre en la
// Federación, los equipos del partido y el orden de la convocatoria de la página (plan R7, R7.3 P6).
import { addLineup, appearancesOf } from '../support/acta.ts'
import { rivalTeamId } from '../support/club-data.ts'
import { shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { theMatch } from './acta.steps.ts'
import { theTeam } from './portada.steps.ts'

/** Al menos `count` jugadores en la plantilla del equipo (con su nombre en la Federación), en orden de alta. */
export async function ensureLineup(world: ScenarioWorld, count: number): Promise<ScenarioPlayer[]> {
  const have = world.data.acta.lineup ?? []
  if (have.length < count) await addLineup(world, count - have.length)
  return world.data.acta.lineup!.map((l) => l.player)
}

export const ownTeamId = (world: ScenarioWorld) => theTeam(world).id!

/** El `id` del rival del partido, como lo escribió la ingesta. */
export function rivalTeamIdOf(world: ScenarioWorld): Promise<string> {
  const { fixture, side } = theMatch(world)
  return rivalTeamId(world.club, (side === 'home' ? fixture.away : fixture.home).code)
}

/**
 * La convocatoria de la página en su orden (decisión 5a): la plantilla del equipo y los refuerzos apuntados, por
 * dorsal (el del acta, si lo tiene) y, sin dorsal, por nombre.
 */
export async function lineupOrder(world: ScenarioWorld): Promise<ScenarioPlayer[]> {
  const teamId = ownTeamId(world)
  const appearances = (await appearancesOf(world.club, theMatch(world).id)).filter((a) => a.teamId === teamId)
  const roster = world.data.players.filter((p) => p.team.id === teamId)
  const reinforcements = world.data.players.filter((p) => p.team.id !== teamId && appearances.some((a) => a.playerId === p.id))
  const shirt = (p: ScenarioPlayer) => appearances.find((a) => a.playerId === p.id)?.shirtNumber ?? p.shirtNumber
  return [...roster, ...reinforcements].sort(
    (a, b) => (shirt(a) ?? 1000) - (shirt(b) ?? 1000) || shownName(a.fullName).localeCompare(shownName(b.fullName), 'es'),
  )
}
