// La convocatoria del acta (plan R7, decisiones 3, 5 y 12; D-132, D-134 y su enmienda). Lo apuntado antes de cada
// escenario va por la API (`createAppearance`), nunca por la pantalla que se prueba; lo que queda guardado se lee
// también por la API (`listAppearances`).
import { Given, Then, When } from '@cucumber/cucumber'
import { expectApi } from '../support/club-api.ts'
import { addTeamWithoutCompetition } from '../support/club-data.ts'
import {
  addLineup,
  appearancesOf,
  convoke,
  statusFromReport,
  type ActaPlayer,
  type Appearance,
  type StoredStatus,
} from '../support/acta.ts'
import { categoryLabels, currentSeason, type Team } from '../support/invented.ts'
import { absent, becomes, contains, shows, SHORT_WAIT_MS } from '../support/look.ts'
import { addPlayer, positionNames, positions, shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addLoadedMatch, matchNamed, openActa, theMatch } from './acta.steps.ts'
import { theTeam } from './portada.steps.ts'

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────────────────────

const lineupTable = (world: ScenarioWorld) => world.page.getByRole('table', { name: /^Convocatoria del / })
export const lineupRow = (world: ScenarioWorld, player: Pick<ScenarioPlayer, 'id'>) => world.page.locator(`tr[data-player="${player.id}"]`)
const checkbox = (world: ScenarioWorld, player: ScenarioPlayer) => lineupRow(world, player).getByRole('checkbox')
const applyAsGroup = (world: ScenarioWorld, player: ScenarioPlayer) => lineupRow(world, player).getByRole('group', { name: /^Apuntar como/ })
const applyAsButton = (world: ScenarioWorld, player: ScenarioPlayer, choice: string) => applyAsGroup(world, player).getByRole('button', { name: choice })
const icon = (world: ScenarioWorld, player: ScenarioPlayer, label: 'Ha jugado' | 'Anular') =>
  lineupRow(world, player).getByRole('button', { name: new RegExp(`^${label}, `) })
const minutesBox = (world: ScenarioWorld, player: ScenarioPlayer) => lineupRow(world, player).getByRole('textbox', { name: /^Minutos de / })
const stateOf = async (world: ScenarioWorld, player: ScenarioPlayer) => (await lineupRow(world, player).locator('.state').innerText()).trim()
const bulkButton = (world: ScenarioWorld, label: 'Apuntar' | 'Ha jugado') =>
  world.page.getByRole('button', { name: new RegExp(`^${label} \\(\\d+\\)$`) })
const counts = (world: ScenarioWorld) => world.page.getByTestId('cuenta-convocatoria')

/** Que el aviso «Guardado» ha salido: lo guardado ya está y la tabla vuelve a pedirse. */
async function saved(world: ScenarioWorld) {
  await world.page.getByText('Guardado', { exact: true }).first().waitFor({ timeout: SHORT_WAIT_MS })
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

const stored: Record<string, StoredStatus | undefined> = {
  Convocado: 'convocado_sin_minutos',
  'Convocado sin minutos': 'convocado_sin_minutos',
  convocado: 'convocado_sin_minutos',
  Jugado: 'jugado',
  'Baja médica': 'baja_medica',
  Sancionado: 'sancionado',
  'No convocado': undefined,
}

/** La plantilla del equipo con al menos `count` jugadores con dorsal (y su nombre en la Federación). */
async function ensureRoster(world: ScenarioWorld, count: number): Promise<ActaPlayer[]> {
  const have = world.data.acta.lineup ?? []
  if (have.length < count) await addLineup(world, count - have.length)
  return world.data.acta.lineup!
}

/** Jugadores de la plantilla que el escenario aún no ha usado. */
function unused(world: ScenarioWorld, count: number): ScenarioPlayer[] {
  const used = new Set([world.data.acta.player?.id, ...(world.data.acta.players ?? []).map((p) => p.id)])
  const free = (world.data.acta.lineup ?? []).map((l) => l.player).filter((p) => !used.has(p.id))
  if (free.length < count) throw new Error('La plantilla no tiene bastantes jugadores sin usar')
  return free.slice(0, count)
}

export function thePlayer(world: ScenarioWorld): ScenarioPlayer {
  if (!world.data.acta.player) throw new Error('El escenario no ha elegido ningún jugador')
  return world.data.acta.player
}

function theTwo(world: ScenarioWorld): ScenarioPlayer[] {
  if (!world.data.acta.players || world.data.acta.players.length < 2) throw new Error('El escenario no ha elegido a dos jugadores')
  return world.data.acta.players
}

const MATCH = '(partido por jugar|partido jugado sin acta|partido con el acta cargada)'

/** Un jugador de la plantilla en un estado, apuntado por la API; «No convocado», sin apuntar. */
export async function playerIn(world: ScenarioWorld, matchName: string, state: string, minutes?: number): Promise<ScenarioPlayer> {
  await ensureRoster(world, 4)
  const [player] = unused(world, 1)
  const status = stored[state]
  if (status) await convoke(world.club, matchNamed(world, matchName), theTeam(world).id!, player!, status, minutes)
  world.data.acta.player = player
  world.note(`${shownName(player!.fullName)}: ${state}${minutes ? `, ${minutes} minutos` : ''}`)
  return player!
}

Given(
  new RegExp(`^en el ${MATCH} hay un jugador (?:«([^»]+)»|(convocado))( con minutos| sin minutos)?$`),
  async function (this: ScenarioWorld, match: string, state: string | undefined, convoked: string | undefined, minutes: string | undefined) {
    const withMinutes = minutes === ' con minutos' ? this.random.int(1, 120) : undefined
    if (withMinutes) this.data.acta.number = withMinutes
    await playerIn(this, `el ${match}`, state ?? convoked!, withMinutes)
  },
)

Given('la plantilla del equipo tiene jugadores con dorsal y jugadores sin dorsal, en un orden de alta distinto', async function (this: ScenarioWorld) {
  // Primero uno sin dorsal, después los de dorsal del más alto al más bajo, y otro sin dorsal: así el orden de alta no
  // es ni el de los dorsales ni el de los nombres.
  const shapes = [null, 40, 25, 7, null]
  for (const shirtNumber of shapes) {
    const player = await addPlayer(this.club, this.random, theTeam(this), currentSeason(), this.data.players, { shirtNumber })
    this.data.players.push(player)
  }
})

Given('en el partido por jugar hay apuntados algunos convocados, alguno de baja médica y alguno sancionado', async function (this: ScenarioWorld) {
  await ensureRoster(this, 6)
  const [a, b, c, d] = unused(this, 4)
  const match = matchNamed(this, 'el partido por jugar')
  const teamId = theTeam(this).id!
  await convoke(this.club, match, teamId, a!, 'convocado_sin_minutos')
  await convoke(this.club, match, teamId, b!, 'convocado_sin_minutos')
  await convoke(this.club, match, teamId, c!, 'baja_medica')
  await convoke(this.club, match, teamId, d!, 'sancionado')
})

Given('en el partido jugado sin acta hay jugadores en cada estado', async function (this: ScenarioWorld) {
  await ensureRoster(this, 5)
  const match = matchNamed(this, 'el partido jugado sin acta')
  const [none, convoked, played, ill, banned] = unused(this, 5)
  const teamId = theTeam(this).id!
  await convoke(this.club, match, teamId, convoked!, 'convocado_sin_minutos')
  await convoke(this.club, match, teamId, played!, 'jugado')
  await convoke(this.club, match, teamId, ill!, 'baja_medica')
  await convoke(this.club, match, teamId, banned!, 'sancionado')
  this.data.acta.players = [none!, convoked!, played!, ill!, banned!]
})

Given('en el partido jugado sin acta hay jugadores convocados con dorsal en la plantilla', async function (this: ScenarioWorld) {
  await ensureRoster(this, 4)
  const players = unused(this, 2)
  for (const player of players) await convoke(this.club, matchNamed(this, 'el partido jugado sin acta'), theTeam(this).id!, player, 'convocado_sin_minutos')
  this.data.acta.players = players
})

/** Abre el acta y marca a los jugadores. */
async function markIn(world: ScenarioWorld, matchName: string, players: ScenarioPlayer[]) {
  await openActa(world, matchNamed(world, matchName))
  for (const player of players) await checkbox(world, player).click()
}

Given('en el acta del partido por jugar he marcado a dos jugadores sin convocar', async function (this: ScenarioWorld) {
  await ensureRoster(this, 4)
  this.data.acta.players = unused(this, 2)
  await markIn(this, 'el partido por jugar', this.data.acta.players)
})

Given('en el acta del partido jugado sin acta he marcado a dos jugadores «Convocado sin minutos»', async function (this: ScenarioWorld) {
  await ensureRoster(this, 4)
  const players = unused(this, 2)
  const match = matchNamed(this, 'el partido jugado sin acta')
  for (const player of players) await convoke(this.club, match, theTeam(this).id!, player, 'convocado_sin_minutos')
  this.data.acta.players = players
  await markIn(this, 'el partido jugado sin acta', players)
})

Given(/^en el acta del partido por jugar he elegido «(Baja médica|Sancionado)» en la fila de un jugador sin convocar$/, async function (this: ScenarioWorld, choice: string) {
  await ensureRoster(this, 4)
  const [player] = unused(this, 1)
  this.data.acta.player = player
  await openActa(this, matchNamed(this, 'el partido por jugar'))
  await applyAsButton(this, player!, choice).click()
})

// ── Con el acta cargada ──

/** Los de la plantilla tal como los trajo el acta, con su línea. */
function fromReport(world: ScenarioWorld) {
  const report = world.data.acta.report!
  return (world.data.acta.lineup ?? []).flatMap((who) => {
    const line = report.players.find((p) => p.player.code === who.federation.code)
    return line ? [{ who, line }] : []
  })
}

/** Uno que el acta trajo con ese estado. */
function broughtAs(world: ScenarioWorld, state: 'Jugado' | 'Convocado sin minutos'): ScenarioPlayer {
  const found = fromReport(world).find(({ line }) => statusFromReport(line) === stored[state] && line.starter === (state === 'Jugado'))
  if (!found) throw new Error(`El acta no trae a nadie «${state}»`)
  world.data.acta.player = found.who.player
  return found.who.player
}

Given('el equipo tiene un partido con el acta cargada, con dorsales del acta distintos de los de la plantilla', async function (this: ScenarioWorld) {
  // El acta estándar ya pone a cada uno un dorsal del acta distinto del de la plantilla (acta.ts).
  await addLoadedMatch(this)
})

/** Cambia la convocatoria de uno por la API, como lo haría el club. */
async function setStatus(world: ScenarioWorld, player: ScenarioPlayer, status: StoredStatus) {
  const row = (await appearancesOf(world.club, theMatch(world).id)).find((a) => a.playerId === player.id)!
  await expectApi(world.club, 'PATCH', `/appearances/${row.id}`, { status }, 200)
}

Given(
  /^en el partido con el acta cargada, el club ha pasado a «Jugado» (?:a un jugador que el acta trajo «Convocado sin minutos»|siendo del acta «Convocado sin minutos» a un jugador)$/,
  async function (this: ScenarioWorld) {
    await setStatus(this, broughtAs(this, 'Convocado sin minutos'), 'jugado')
  },
)

Given('en el partido con el acta cargada, el club ha apuntado con «Baja médica» sin venir en el acta a un jugador', async function (this: ScenarioWorld) {
  const [added] = await addLineup(this, 1)
  await convoke(this.club, theMatch(this), theTeam(this).id!, added!.player, 'baja_medica')
  this.data.acta.player = added!.player
})

Given('en el partido con el acta cargada, el club no ha cambiado nada', function () {
  // Tal como lo dejó la ingesta.
})

// ── Los refuerzos ──

/** Otro equipo del club en la temporada en curso, con jugadores en su plantilla. */
export async function otherTeamWithPlayers(world: ScenarioWorld, count: number): Promise<{ team: Team; players: ScenarioPlayer[] }> {
  const team = await addTeamWithoutCompetition(world.club, world.random, currentSeason(), world.data.teams)
  world.data.teams.push(team)
  world.data.otherTeam = team
  const players: ScenarioPlayer[] = []
  for (let i = 0; i < count; i++) {
    const player = await addPlayer(world.club, world.random, team, currentSeason(), world.data.players)
    world.data.players.push(player)
    players.push(player)
  }
  world.data.acta.reinforcement = players[0]
  world.note(`otro equipo: ${team.name}, con ${players.map((p) => p.fullName).join(', ')}`)
  return { team, players }
}

Given('otro equipo de mi club tiene jugadores en la plantilla de la temporada en curso', async function (this: ScenarioWorld) {
  await otherTeamWithPlayers(this, 3)
})

const reinforcementDialog = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: 'Apuntar a un jugador de otro equipo del club' })

async function openSearch(world: ScenarioWorld, matchName: string) {
  await openActa(world, matchNamed(world, matchName))
  await world.page.getByRole('button', { name: '+ De otro equipo del club' }).click()
  await reinforcementDialog(world).getByRole('textbox', { name: 'Nombre del jugador' }).waitFor()
}

/** La primera palabra del nombre: lo que se escribe en el buscador. */
const firstWord = (player: ScenarioPlayer) => player.fullName.split(' ')[0]!

Given(new RegExp(`^en el acta (?:de el|del) ${MATCH} he elegido un refuerzo en el buscador de "\\+ De otro equipo del club"$`), async function (this: ScenarioWorld, match: string) {
  if (!this.data.acta.reinforcement) await otherTeamWithPlayers(this, 1)
  await ensureRoster(this, 2)
  const reinforcement = this.data.acta.reinforcement!
  await openSearch(this, `el ${match}`)
  await reinforcementDialog(this).getByRole('textbox', { name: 'Nombre del jugador' }).fill(reinforcement.fullName.toLowerCase())
  await reinforcementDialog(this).getByRole('radio', { name: new RegExp(`^${shownName(reinforcement.fullName)}`) }).check()
})

Given('en el acta del partido por jugar he abierto el buscador de "+ De otro equipo del club"', async function (this: ScenarioWorld) {
  await ensureRoster(this, 2)
  await openSearch(this, 'el partido por jugar')
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When(/^pulso "(Apuntar|Ha jugado)" en la convocatoria$/, async function (this: ScenarioWorld, label: 'Apuntar' | 'Ha jugado') {
  await bulkButton(this, label).click()
  await saved(this)
})

When(/^(?:elijo|pulso otra vez) «(Baja médica|Sancionado)» en la fila (?:de un jugador sin convocar|del jugador)$/, async function (this: ScenarioWorld, choice: string) {
  if (!this.data.acta.player) {
    // Sin plantilla todavía: se da de alta y se vuelve a abrir el acta, que la pinta al abrirse.
    if ((this.data.acta.lineup ?? []).length === 0) {
      await ensureRoster(this, 2)
      await openActa(this, theMatch(this))
    }
    this.data.acta.player = unused(this, 1)[0]
  }
  await applyAsButton(this, thePlayer(this), choice).click()
})

When('marco a un jugador sin convocar', async function (this: ScenarioWorld) {
  const [player] = unused(this, 1)
  this.data.acta.player = player
  await checkbox(this, player!).click()
})

When(/^pulso el icono "(Anular|Ha jugado)" en la fila del jugador(?: convocado)?$/, async function (this: ScenarioWorld, label: 'Anular' | 'Ha jugado') {
  await icon(this, thePlayer(this), label).click()
  await saved(this)
})

When('pulso el icono "Ha jugado" en la fila de un jugador que el acta trajo «Convocado sin minutos»', async function (this: ScenarioWorld) {
  await icon(this, broughtAs(this, 'Convocado sin minutos'), 'Ha jugado').click()
  await saved(this)
})

async function typeMinutes(world: ScenarioWorld, text: string) {
  const box = minutesBox(world, thePlayer(world))
  await box.fill(text)
  await box.press('Enter')
}

When('escribo unos minutos entre 1 y 120 en la caja de minutos del jugador', async function (this: ScenarioWorld) {
  this.data.acta.number = this.random.int(1, 120)
  this.note(`minutos: ${this.data.acta.number}`)
  await typeMinutes(this, String(this.data.acta.number))
  await saved(this)
})

When(/^escribo (\d+) en la caja de minutos del jugador$/, async function (this: ScenarioWorld, minutes: number) {
  await typeMinutes(this, String(minutes))
})

When('escribo en el buscador parte del nombre de un jugador de mi club', async function (this: ScenarioWorld) {
  // Uno de este equipo se llama igual que uno del otro: el buscador no lo ofrece, que ya está en esta plantilla.
  const other = this.data.acta.reinforcement!
  const same = await addPlayer(this.club, this.random, theTeam(this), currentSeason(), this.data.players, {
    person: { given: firstWord(other), surnames: 'PRUEBA DEL EQUIPO' },
  })
  this.data.players.push(same)
  await reinforcementDialog(this).getByRole('textbox', { name: 'Nombre del jugador' }).fill(firstWord(other).toLowerCase())
})

When('pulso "Apuntar" en el buscador de "+ De otro equipo del club"', async function (this: ScenarioWorld) {
  await reinforcementDialog(this).getByRole('button', { name: 'Apuntar' }).click()
  await saved(this)
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

/** La fila del jugador dice ese estado (la usa también la Plantilla, con su sentido: plantilla-federacion.steps.ts). */
export async function lineupRowSays(world: ScenarioWorld, player: ScenarioPlayer, text: string) {
  await world.check(`la fila de ${shownName(player.fullName)}`, () => becomes(world.page, () => stateOf(world, player), text, 'su estado'))
}

Then(/^las filas de los dos jugadores dicen "(.+)"$/, async function (this: ScenarioWorld, text: string) {
  for (const player of theTwo(this)) await lineupRowSays(this, player, text)
})

Then('la convocatoria tiene una fila por cada jugador de la plantilla', async function (this: ScenarioWorld) {
  const expected = this.data.players.filter((p) => p.team.id === theTeam(this).id).length
  await this.check('las filas', () => becomes(this.page, () => lineupTable(this).locator('tbody tr').count(), expected, 'las filas'))
})

/** Los nombres de las filas, en orden. */
const rowNames = async (world: ScenarioWorld) =>
  (await lineupTable(world).locator('tbody tr td.name > span:first-child').allInnerTexts()).map((t) => t.trim())

Then('la convocatoria tiene primero a los que tienen dorsal, del más bajo al más alto', async function (this: ScenarioWorld) {
  const roster = this.data.players.filter((p) => p.team.id === theTeam(this).id)
  const withShirt = roster.filter((p) => p.shirtNumber !== null).sort((a, b) => a.shirtNumber! - b.shirtNumber!)
  const expected = withShirt.map((p) => shownName(p.fullName))
  await this.check('los de dorsal', async () => {
    const seen = (await rowNames(this)).slice(0, expected.length)
    if (JSON.stringify(seen) !== JSON.stringify(expected)) throw new Error(`son ${seen.join(', ')} y se esperaba ${expected.join(', ')}`)
  })
})

Then('la convocatoria tiene después a los que no tienen dorsal, por orden alfabético', async function (this: ScenarioWorld) {
  const roster = this.data.players.filter((p) => p.team.id === theTeam(this).id)
  const without = roster.filter((p) => p.shirtNumber === null).map((p) => shownName(p.fullName)).sort((a, b) => a.localeCompare(b, 'es'))
  await this.check('los sin dorsal', async () => {
    const seen = (await rowNames(this)).slice(-without.length)
    if (JSON.stringify(seen) !== JSON.stringify(without)) throw new Error(`son ${seen.join(', ')} y se esperaba ${without.join(', ')}`)
  })
})

/** Lo que dice la cabecera, contado de lo apuntado. */
async function expectedCounts(world: ScenarioWorld) {
  const rows = (await appearancesOf(world.club, theMatch(world).id)).filter((a) => a.teamId === theTeam(world).id)
  const roster = world.data.players.filter((p) => p.team.id === theTeam(world).id).length
  const called = rows.filter((a) => a.status === 'convocado_sin_minutos' || a.status === 'jugado').length
  const out = rows.filter((a) => a.status === 'baja_medica' || a.status === 'sancionado').length
  return { called, out, none: roster - rows.length }
}

Then('la cabecera de la convocatoria dice cuántos convocados hay', async function (this: ScenarioWorld) {
  const { called } = await expectedCounts(this)
  await this.check('los convocados', () => contains(this.page, () => counts(this).innerText(), `${called} convocado${called === 1 ? '' : 's'}`, 'la cabecera'))
})

Then('la cabecera de la convocatoria dice cuántos están de baja médica o sancionados', async function (this: ScenarioWorld) {
  const { out } = await expectedCounts(this)
  await this.check('los de baja', () => contains(this.page, () => counts(this).innerText(), `${out} de baja o sancionado${out === 1 ? '' : 's'}`, 'la cabecera'))
})

Then('la cabecera de la convocatoria dice cuántos están sin convocar', async function (this: ScenarioWorld) {
  const { none } = await expectedCounts(this)
  await this.check('los sin convocar', () => contains(this.page, () => counts(this).innerText(), `${none} sin convocar`, 'la cabecera'))
})

// Lo que tiene y no tiene una fila: la casilla, las opciones de «Apuntar como», los iconos y la caja de minutos.
type Part = 'check' | 'applyAs' | 'played' | 'cancel' | 'minutes'
const partNames: Record<Part, string> = {
  check: 'la casilla',
  applyAs: 'las opciones «Baja médica» y «Sancionado»',
  played: 'el icono «Ha jugado»',
  cancel: 'el icono «Anular»',
  minutes: 'la caja de minutos',
}

function partOf(world: ScenarioWorld, player: ScenarioPlayer, part: Part) {
  switch (part) {
    case 'check':
      return checkbox(world, player)
    case 'applyAs':
      return applyAsGroup(world, player)
    case 'played':
      return icon(world, player, 'Ha jugado')
    case 'cancel':
      return icon(world, player, 'Anular')
    case 'minutes':
      return minutesBox(world, player)
  }
}

async function rowHas(world: ScenarioWorld, player: ScenarioPlayer, has: Part[], hasNot: Part[]) {
  await lineupRow(world, player).waitFor()
  for (const part of has) await world.check(partNames[part], () => shows(partOf(world, player, part), partNames[part]))
  for (const part of hasNot) await world.check(`sin ${partNames[part]}`, () => absent(partOf(world, player, part), partNames[part]))
}

const rowParts: Record<string, { has: Part[]; hasNot: Part[] }> = {
  'la casilla y las opciones «Baja médica» y «Sancionado»': { has: ['check', 'applyAs'], hasNot: [] },
  'iconos de acción': { has: [], hasNot: ['played', 'cancel'] },
  'el icono «Anular»': { has: ['cancel'], hasNot: [] },
  'la casilla ni las opciones de apuntar': { has: [], hasNot: ['check', 'applyAs'] },
  'la casilla y los iconos «Ha jugado» y «Anular»': { has: ['check', 'played', 'cancel'], hasNot: ['applyAs', 'minutes'] },
  'solo el icono «Anular»': { has: ['cancel'], hasNot: ['check', 'applyAs', 'played'] },
  'la casilla y las opciones «Baja médica» y «Sancionado», sin iconos': { has: ['check', 'applyAs'], hasNot: ['played', 'cancel'] },
  'la caja de minutos': { has: ['minutes'], hasNot: [] },
  'la casilla y el icono «Ha jugado»': { has: ['check', 'played'], hasNot: [] },
}

Then(/^la fila de ese jugador (no )?tiene (.+)$/, async function (this: ScenarioWorld, not: string | undefined, what: string) {
  const parts = rowParts[what]
  if (!parts) throw new Error(`No sé qué es «${what}» en una fila`)
  if (not) await rowHas(this, thePlayer(this), [], [...parts.has, ...parts.hasNot])
  else await rowHas(this, thePlayer(this), parts.has, parts.hasNot)
})

Then(/^la fila de un jugador que el acta trajo «(Jugado|Convocado sin minutos)» tiene (.+)$/, async function (this: ScenarioWorld, state: 'Jugado' | 'Convocado sin minutos', what: string) {
  const parts = rowParts[what]!
  await rowHas(this, broughtAs(this, state), parts.has, parts.hasNot)
})

Then('la casilla de la fila del jugador está marcada', async function (this: ScenarioWorld) {
  await this.check('la casilla', () => becomes(this.page, () => checkbox(this, thePlayer(this)).isChecked(), true, 'la casilla'))
})

Then('ninguna opción de «Apuntar como» está elegida en la fila del jugador', async function (this: ScenarioWorld) {
  await this.check('las opciones', () => absent(applyAsGroup(this, thePlayer(this)).locator('[aria-pressed="true"]'), 'una opción elegida'))
})

Then(/^el botón "(Apuntar|Ha jugado)" de la convocatoria está bloqueado$/, async function (this: ScenarioWorld, label: 'Apuntar' | 'Ha jugado') {
  await this.check(`«${label}»`, () => becomes(this.page, () => bulkButton(this, label).isDisabled(), true, 'bloqueado'))
})

Then(/^el botón "(Apuntar|Ha jugado)" de la convocatoria dice que cuenta a (\d+)$/, async function (this: ScenarioWorld, label: string, count: string) {
  const name = `${label} (${count})`
  await this.check(`«${name}»`, () => shows(this.page.getByRole('button', { name, exact: true }), `el botón «${name}»`))
})

Then('las filas «Jugado» tienen caja de minutos', async function (this: ScenarioWorld) {
  await this.check('el «Jugado»', () => shows(minutesBox(this, theTwoOrMore(this)[2]!), 'su caja de minutos'))
})

Then('las demás filas no tienen caja de minutos', async function (this: ScenarioWorld) {
  const [none, convoked, , ill, banned] = theTwoOrMore(this)
  for (const player of [none!, convoked!, ill!, banned!]) await this.check(shownName(player.fullName), () => absent(minutesBox(this, player), 'una caja de minutos'))
})

const theTwoOrMore = (world: ScenarioWorld) => world.data.acta.players!

Then('la fila del jugador no tiene caja de minutos', async function (this: ScenarioWorld) {
  await this.check('la caja', () => becomes(this.page, () => minutesBox(this, thePlayer(this)).count(), 0, 'sus cajas de minutos'))
})

Then('la caja de minutos del jugador dice que van de 1 a 120', async function (this: ScenarioWorld) {
  await this.check('el motivo', () => shows(lineupRow(this, thePlayer(this)).getByText('Los minutos van de 1 a 120'), '«Los minutos van de 1 a 120»'))
})

Then(/^la convocatoria (no )?tiene (?:un|el) recuadro (?:que dice que es la del acta de la Federación, que se puede corregir y que lo cambiado deja de coincidir con el acta oficial|del acta de la Federación)$/, async function (this: ScenarioWorld, not: string | undefined) {
  const box = this.page.getByTestId('recuadro-acta')
  if (not) {
    await this.check('el recuadro', () => absent(box, 'el recuadro del acta'))
    return
  }
  const text = () => box.innerText()
  await this.check('que es la del acta', () => contains(this.page, text, 'Es la convocatoria del acta de la Federación', 'el recuadro'))
  await this.check('que se puede corregir', () => contains(this.page, text, 'Se puede corregir', 'el recuadro'))
  await this.check('que deja de coincidir', () => contains(this.page, text, 'dejará de coincidir con el acta oficial', 'el recuadro'))
})

const shirtOf = async (world: ScenarioWorld, player: ScenarioPlayer) => (await lineupRow(world, player).locator('.shirt').innerText()).trim()

Then('cada fila de un jugador del acta tiene el dorsal del acta', async function (this: ScenarioWorld) {
  for (const { who, line } of fromReport(this)) {
    await this.check(shownName(who.player.fullName), () => becomes(this.page, () => shirtOf(this, who.player), String(line.shirt), 'el dorsal'))
  }
})

Then('cada fila tiene el dorsal de la plantilla', async function (this: ScenarioWorld) {
  for (const player of this.data.players.filter((p) => p.team.id === theTeam(this).id)) {
    await this.check(shownName(player.fullName), () => becomes(this.page, () => shirtOf(this, player), String(player.shirtNumber ?? '—'), 'el dorsal'))
  }
})

Then('la fila del jugador lleva la marca "Cambiado por el club"', async function (this: ScenarioWorld) {
  await this.check('la marca', () => shows(lineupRow(this, thePlayer(this)).getByText('Cambiado por el club'), 'la marca'))
})

Then('ninguna fila de la convocatoria lleva la marca "Cambiado por el club"', async function (this: ScenarioWorld) {
  await this.check('la marca', () => absent(lineupTable(this).getByText('Cambiado por el club'), 'la marca en alguna fila'))
})

Then('el buscador ofrece solo jugadores de la plantilla de otro equipo de mi club en la temporada en curso', async function (this: ScenarioWorld) {
  const dialog = reinforcementDialog(this)
  const other = this.data.otherTeam!
  const otherNames = this.data.players.filter((p) => p.team.id === other.id).map((p) => shownName(p.fullName))
  await this.check('las opciones', async () => {
    const options = dialog.getByRole('radio')
    await options.first().waitFor({ timeout: SHORT_WAIT_MS })
    const labels = (await dialog.locator('label.option').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
    const bad = labels.filter((label) => !otherNames.some((name) => label.startsWith(name)))
    if (bad.length > 0) throw new Error(`ofrece también ${bad.join(', ')}`)
  })
})

Then(/^la convocatoria tiene una fila del refuerzo que dice "(.+)" y el nombre de su equipo$/, async function (this: ScenarioWorld, text: string) {
  const reinforcement = this.data.acta.reinforcement!
  const team = this.data.otherTeam!
  const teamName = team.letter ? `${categoryLabels[team.category]} ${team.letter}` : categoryLabels[team.category]
  await lineupRowSays(this, reinforcement, text)
  await this.check('su equipo', () => contains(this.page, () => lineupRow(this, reinforcement).locator('td.name').innerText(), teamName, 'la fila'))
})

// ── Lo apuntado, por la API ──────────────────────────────────────────────────────────────────────────────────

/** Espera a que lo apuntado del jugador cumpla la condición (lo guardado llega con el aviso, pero se lee aparte). */
async function appearanceOf(world: ScenarioWorld, player: Pick<ScenarioPlayer, 'id'>): Promise<Appearance | undefined> {
  return (await appearancesOf(world.club, theMatch(world).id)).find((a) => a.playerId === player.id)
}

async function storedAs(world: ScenarioWorld, player: ScenarioPlayer, what: string, expect: (a: Appearance | undefined) => boolean) {
  await world.check(`lo apuntado de ${shownName(player.fullName)}`, async () => {
    const deadline = Date.now() + SHORT_WAIT_MS
    let seen = await appearanceOf(world, player)
    while (!expect(seen) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 150))
      seen = await appearanceOf(world, player)
    }
    if (!expect(seen)) throw new Error(`es ${JSON.stringify(seen ? { status: seen.status, minutes: seen.minutes ?? null } : 'nada')}, y se esperaba ${what}`)
  })
}

const isStatus = (status: StoredStatus, minutes?: number | null) => (a: Appearance | undefined) =>
  a !== undefined && a.status === status && (minutes === undefined || (a.minutes ?? null) === minutes)

Then('lo apuntado tiene a los dos jugadores, convocados sin minutos', async function (this: ScenarioWorld) {
  for (const player of theTwo(this)) await storedAs(this, player, 'convocado sin minutos', isStatus('convocado_sin_minutos'))
})

Then('lo apuntado tiene a los dos jugadores como jugado, sin minutos', async function (this: ScenarioWorld) {
  for (const player of theTwo(this)) await storedAs(this, player, 'jugado sin minutos', isStatus('jugado', null))
})

Then(/^lo apuntado tiene al jugador con el estado «(Baja médica|Sancionado)»$/, async function (this: ScenarioWorld, state: string) {
  await storedAs(this, thePlayer(this), state, isStatus(stored[state]!))
})

Then(/^lo apuntado (?:no tiene al jugador|tiene al jugador no)$/, async function (this: ScenarioWorld) {
  await storedAs(this, thePlayer(this), 'nada', (a) => a === undefined)
})

Then(/^lo apuntado tiene al jugador como jugado(, sin minutos|, con esos minutos)?$/, async function (this: ScenarioWorld, how: string | undefined) {
  const minutes = how === ', sin minutos' ? null : how === ', con esos minutos' ? this.data.acta.number! : undefined
  await storedAs(this, thePlayer(this), `jugado${minutes === undefined ? '' : `, ${minutes ?? 'sin'} minutos`}`, isStatus('jugado', minutes))
})

Then(/^lo apuntado tiene al jugador convocado sin minutos(, sin minutos)?$/, async function (this: ScenarioWorld, noMinutes: string | undefined) {
  await storedAs(this, thePlayer(this), 'convocado sin minutos', isStatus('convocado_sin_minutos', noMinutes ? null : undefined))
})

Then('lo apuntado tiene al refuerzo, convocado sin minutos, con el equipo del partido', async function (this: ScenarioWorld) {
  const teamId = theTeam(this).id
  await storedAs(this, this.data.acta.reinforcement!, 'convocado sin minutos con el equipo del partido', (a) => isStatus('convocado_sin_minutos')(a) && a!.teamId === teamId)
})

// ── La demarcación y el titular (DW-56, DW-57) ──

Given('la plantilla del equipo tiene un jugador de cada demarcación y uno sin demarcación', async function (this: ScenarioWorld) {
  for (const position of [...positions, null]) {
    const player = await addPlayer(this.club, this.random, theTeam(this), currentSeason(), this.data.players, { position })
    this.data.players.push(player)
  }
})

Then('la fila de cada jugador de la plantilla dice su demarcación, o una raya si no la tiene', async function (this: ScenarioWorld) {
  for (const player of this.data.players.filter((p) => p.team.id === theTeam(this).id)) {
    const expected = player.position ? positionNames[player.position] : '—'
    await this.check(`${shownName(player.fullName)}`, () =>
      becomes(this.page, async () => (await lineupRow(this, player).locator('td.position').innerText()).trim(), expected, 'la demarcación'),
    )
  }
})

When('pulso "Titular" en la fila del jugador', async function (this: ScenarioWorld) {
  const player = thePlayer(this)
  await lineupRow(this, player).getByRole('button', { name: `Titular, ${shownName(player.fullName)}`, exact: true }).click()
})

Then('lo apuntado tiene al jugador como titular', async function (this: ScenarioWorld) {
  const player = thePlayer(this)
  await this.check('titular', () =>
    becomes(this.page, async () => (await appearancesOf(this.club, theMatch(this).id)).find((a) => a.playerId === player.id)?.starter ?? false, true, 'titular'),
  )
})
