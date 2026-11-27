// Lo que la rebanada del acta (plan R7) añade a otras pantallas: el enlace al acta desde la tabla de resultados
// (resultados.feature), la etiqueta del selector de jornada (jornada.feature) y los refuerzos de la plantilla
// (plantilla.feature, decisión 3).
import { Given, Then, When } from '@cucumber/cucumber'
import { actaMatch, convoke, playedOwnRounds, type ActaMatch } from '../support/acta.ts'
import { matchDay } from '../support/expected.ts'
import { absent, becomes, shows } from '../support/look.ts'
import { shownName, teamDisplayName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { actaPath, ensureTeam, optionLabel, restRound } from './acta.steps.ts'
import { otherTeamWithPlayers } from './acta-convocatoria.steps.ts'
import { addTeamThatPlayed, openFicha, theCompetition } from './ficha.steps.ts'
import { ownTeamId } from './acta-shared.ts'
import { roundNumbered } from '../support/expected.ts'

// ── Resultados ───────────────────────────────────────────────────────────────────────────────────────────────

const resultsTable = (world: ScenarioWorld) => world.page.getByRole('region', { name: 'Resultados' }).getByRole('table')
const roundRow = (world: ScenarioWorld, number: number) =>
  resultsTable(world).locator('tbody tr').filter({ has: world.page.locator('td:first-child', { hasText: new RegExp(`^\\s*${number}\\s*$`) }) })
const actaLinkIn = (world: ScenarioWorld, number: number) => roundRow(world, number).getByRole('link', { name: /, ver el acta de la jornada \d+$/ })

Given('en la temporada en curso de mi club juega un equipo que descansa en una jornada de su competición', async function (this: ScenarioWorld) {
  await addTeamThatPlayed(this, { ownRests: 'played' })
})

When('abro la ficha del equipo que descansa', async function (this: ScenarioWorld) {
  await openFicha(this)
  await resultsTable(this).waitFor()
})

Then(/^(?:el marcador|la hora|el «por fijar») del partido es un enlace al acta de ese partido$/, async function (this: ScenarioWorld) {
  const round = roundNumbered(theCompetition(this), this.data.round!)
  const match = await actaMatch(this.club, theCompetition(this), round)
  await this.check('el enlace', async () => {
    const link = actaLinkIn(this, round.number)
    await shows(link, 'el enlace al acta')
    const href = await link.getAttribute('href')
    if (href !== actaPath(match.id)) throw new Error(`lleva a ${href}`)
  })
})

Then('la fila de la jornada de descanso no tiene enlace a ningún acta', async function (this: ScenarioWorld) {
  const rest = restRound(this)
  await roundRow(this, rest.number).waitFor()
  await this.check('la fila del descanso', () => absent(actaLinkIn(this, rest.number), 'un enlace al acta'))
})

// ── El selector de jornada ───────────────────────────────────────────────────────────────────────────────────

const roundPicker = (world: ScenarioWorld) => world.page.getByRole('combobox', { name: 'Jornada' })

async function roundOptions(world: ScenarioWorld) {
  await roundPicker(world).click()
  const options = world.page.getByRole('option')
  await options.first().waitFor()
  return options
}

async function closeRoundPicker(world: ScenarioWorld) {
  await world.page.keyboard.press('Escape')
  await world.page.waitForFunction(() => document.querySelectorAll('[role="listbox"]').length === 0)
}

Then('cada opción del selector de jornada en la que juega el equipo dice su fecha, en casa o fuera y su rival', async function (this: ScenarioWorld) {
  const options = await roundOptions(this)
  const seen = (await options.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
  for (const round of theCompetition(this).schedule!) {
    const expected = optionLabel(this, round)
    if (expected.endsWith('· Descansa')) continue
    await this.check(`la jornada ${round.number}`, async () => {
      if (!seen.includes(expected)) throw new Error(`no está «${expected}» entre ${JSON.stringify(seen)}`)
    })
  }
  await closeRoundPicker(this)
})

Then(/^la opción de la jornada de descanso del selector de jornada (dice que el equipo descansa|no está bloqueada)$/, async function (this: ScenarioWorld, what: string) {
  const label = optionLabel(this, restRound(this))
  await roundOptions(this)
  const option = this.page.getByRole('option', { name: label, exact: true })
  if (what === 'dice que el equipo descansa') await this.check('la opción', () => shows(option, `la opción «${label}»`))
  else
    await this.check('se puede elegir', async () => {
      if ((await option.getAttribute('aria-disabled')) === 'true') throw new Error('está bloqueada')
    })
  await closeRoundPicker(this)
})

// ── Los refuerzos de la plantilla ────────────────────────────────────────────────────────────────────────────

interface Reinforcing {
  player: ScenarioPlayer
  matches: { match: ActaMatch; status: 'jugado' | 'convocado_sin_minutos' }[]
}
const reinforcing = (world: ScenarioWorld) => (world.data.acta.filled as { reinforcing?: Reinforcing }).reinforcing!

/** Un jugador de otro equipo del club, apuntado en partidos jugados del equipo con esos estados. */
async function reinforcementIn(world: ScenarioWorld, statuses: ('jugado' | 'convocado_sin_minutos')[]) {
  await ensureTeam(world)
  const { players } = await otherTeamWithPlayers(world, 1)
  const player = players[0]!
  // Jornadas distintas, al azar.
  const pool = [...playedOwnRounds(theCompetition(world))]
  const rounds = statuses.map(() => pool.splice(world.random.int(0, pool.length - 1), 1)[0]!)
  const matches = []
  for (const [i, round] of rounds.entries()) {
    const match = await actaMatch(world.club, theCompetition(world), round)
    await convoke(world.club, match, ownTeamId(world), player, statuses[i]!)
    matches.push({ match, status: statuses[i]! })
  }
  world.data.acta.filled = { reinforcing: { player, matches } }
  world.data.player = player
}

Given('un jugador de otro equipo de mi club ha jugado con el equipo en la temporada en curso', async function (this: ScenarioWorld) {
  await reinforcementIn(this, ['jugado'])
})

Given(/^un jugador de otro equipo de mi club está en varias actas del equipo(, en unas «Jugado» y en otras «Convocado sin minutos»)?$/, async function (this: ScenarioWorld, mixed: string | undefined) {
  await reinforcementIn(this, mixed ? ['jugado', 'jugado', 'convocado_sin_minutos'] : ['jugado', 'convocado_sin_minutos'])
})

Given('ningún jugador de otro equipo de mi club ha jugado con el equipo', function () {
  // Nadie de otro equipo apuntado en sus actas.
})

const reinforcementsTable = (world: ScenarioWorld) => world.page.getByRole('table', { name: /^Refuerzos de / })
const reinforcementRow = (world: ScenarioWorld) =>
  reinforcementsTable(world).locator('tbody tr').filter({ hasText: shownName(reinforcing(world).player.fullName) })
const cellsOf = async (world: ScenarioWorld) => (await reinforcementRow(world).getByRole('cell').allInnerTexts()).map((t) => t.trim())

/** El último de sus partidos, por fecha (todos son de días distintos: uno por jornada). */
const lastOf = (world: ScenarioWorld) => [...reinforcing(world).matches].sort((a, b) => b.match.round.number - a.match.round.number)[0]!.match

Then('la sección de refuerzos tiene al jugador del otro equipo', async function (this: ScenarioWorld) {
  await this.check('el refuerzo', () => shows(reinforcementRow(this), `la fila de ${shownName(reinforcing(this).player.fullName)}`))
})

Then('la fila del refuerzo tiene el nombre de su equipo', async function (this: ScenarioWorld) {
  const name = await teamDisplayName(this.club, reinforcing(this).player.team)
  await this.check('su equipo', () => becomes(this.page, async () => (await cellsOf(this))[1], name, 'su equipo'))
})

Then('la fila del refuerzo dice en cuántas actas del equipo está', async function (this: ScenarioWorld) {
  await this.check('sus actas', () => becomes(this.page, async () => (await cellsOf(this))[2], String(reinforcing(this).matches.length), 'sus actas'))
})

Then('la fila del refuerzo dice en cuántas jugó y en cuántas fue convocado sin minutos', async function (this: ScenarioWorld) {
  const { matches } = reinforcing(this)
  const played = matches.filter((m) => m.status === 'jugado').length
  await this.check('las jugadas', () => becomes(this.page, async () => (await cellsOf(this))[3], String(played), 'las jugadas'))
  await this.check('las de sin minutos', () => becomes(this.page, async () => (await cellsOf(this))[4], String(matches.length - played), 'las de sin minutos'))
})

Then('la fila del refuerzo dice la jornada y la fecha del último de esos partidos', async function (this: ScenarioWorld) {
  const last = lastOf(this)
  const expected = `Jornada ${last.round.number} · ${matchDay(last.round.date)}`
  await this.check('el último partido', () => becomes(this.page, async () => (await cellsOf(this))[5], expected, 'el último partido'))
})

When('pulso el nombre del refuerzo', async function (this: ScenarioWorld) {
  await reinforcementRow(this).getByRole('link', { name: shownName(reinforcing(this).player.fullName) }).click()
})

When('pulso el último partido del refuerzo', async function (this: ScenarioWorld) {
  const last = lastOf(this)
  this.data.match = last
  await reinforcementRow(this).getByRole('link', { name: /^Jornada / }).click()
})

Then('la pestaña Plantilla no tiene la sección de refuerzos', async function (this: ScenarioWorld) {
  // Los refuerzos se piden con la plantilla: se espera a que no quede nada por llegar.
  await this.page.waitForLoadState('networkidle')
  await this.check('la sección', () => absent(this.page.getByRole('heading', { name: 'Refuerzos', exact: true }), 'la sección de refuerzos'))
})
