// Los goles del acta (plan R7, decisiones 5d y 7; R7.3 P5 y P6; D-52, D-131, D-135, D-137; y plan R10, decisiones 5 y 8,
// D-152, D-153). Los goles de antes de cada escenario, por la API (`createGoal`); los de la Federación, con la ingesta.
// Lo guardado se lee por la API (`listGoals`).
import { Given, Then, When } from '@cucumber/cucumber'
import { addGoal, convoke, goalsOf, type ActaMatch, type Goal } from '../support/acta.ts'
import { currentSeason } from '../support/invented.ts'
import { ownName, rivalName } from '../support/expected.ts'
import { absent, becomes, contains, shows, SHORT_WAIT_MS } from '../support/look.ts'
import { addPlayer, shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addLoadedMatch, addPlayedMatch, openActa, theMatch } from './acta.steps.ts'
import { otherTeamWithPlayers } from './acta-convocatoria.steps.ts'
import { ensureLineup, lineupOrder, ownTeamId, rivalTeamIdOf } from './acta-shared.ts'

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────────────────────

const goalsTable = (world: ScenarioWorld) => world.page.getByRole('table', { name: 'Goles' })
const goalRows = (world: ScenarioWorld) => goalsTable(world).locator('tbody tr')
const goalRow = (world: ScenarioWorld, id: string) => world.page.locator(`tr[data-goal="${id}"]`)
const form = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: /^(Añadir un gol|Completar el gol)$/ })
const combo = (world: ScenarioWorld, name: string) => form(world).getByRole('combobox', { name, exact: true })

/** Las celdas de una fila: minuto, equipo, goleador, tipo, desglose y comentario. */
async function cellsOf(world: ScenarioWorld, id: string) {
  const cells = (await goalRow(world, id).getByRole('cell').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
  return { minute: cells[0]!, team: cells[1]!, scorer: cells[2]!, type: cells[3]!, breakdown: cells[4]!, comment: cells[5]! }
}

/** Elige una opción de un selector del formulario. */
async function choose(world: ScenarioWorld, name: string, option: string) {
  await combo(world, name).click()
  await world.page.getByRole('option', { name: option, exact: true }).click()
  await listsClosed(world)
}

/** Que no queda abierta ninguna lista de un selector (al cerrarse tarda un poco en irse). */
export async function listsClosed(world: ScenarioWorld) {
  await world.page.waitForFunction(() => document.querySelectorAll('[role="listbox"]').length === 0)
}

async function saved(world: ScenarioWorld) {
  await world.page.getByText('Guardado', { exact: true }).first().waitFor({ timeout: SHORT_WAIT_MS })
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

const playTypes = ['De jugada', 'Falta directa', 'Tras una falta', 'Tras un córner']
const playTypeValues: Record<string, string> = {
  'De jugada': 'juego_abierto',
  'Falta directa': 'falta_directa',
  'Tras una falta': 'tras_falta',
  'Tras un córner': 'tras_corner',
  Penalti: 'penalti',
}
export const zones: Record<string, string> = { 'Área pequeña': 'area_chica', 'Área grande': 'area_penalti', 'Fuera del área': 'fuera_area' }
const sides: Record<string, string> = { Derecha: 'derecha', Izquierda: 'izquierda', Centro: 'centro' }
export const bodyParts: Record<string, string> = { 'Pie izquierdo': 'pie_izquierdo', 'Pie derecho': 'pie_derecho', Cabeza: 'cabeza', Otra: 'otro' }

/** Lo que el escenario rellenó en el formulario: el valor que guarda el servidor y cómo lo pinta la tabla. */
interface Filled {
  scorer?: ScenarioPlayer
  minute?: number
  playType?: string
  assist?: ScenarioPlayer
  zone?: string
  attackSide?: string
  shotSide?: string
  bodyPart?: string
  comment?: string
  // «Nuestro portero» (D-153): el elegido, y los que jugaron, que son los que ofrece.
  goalkeeper?: ScenarioPlayer
  played?: ScenarioPlayer[]
}

const filled = (world: ScenarioWorld) => (world.data.acta.filled ??= {}) as Filled

/** Un gol del club por la API, con lo que se diga. */
async function clubGoal(world: ScenarioWorld, match: ActaMatch, fields: Record<string, unknown> = {}): Promise<Goal> {
  const goal = await addGoal(world.club, { matchId: match.id, scoringTeamId: ownTeamId(world), ...fields })
  world.data.acta.goalId = goal.id
  return goal
}

Given(/^en el partido jugado sin acta hay apuntado un gol del club (con todos los datos|sin tipo de jugada|con un tipo de jugada)$/, async function (this: ScenarioWorld, how: string) {
  const [scorer, assist] = await ensureLineup(this, 2)
  const match = theMatch(this)
  if (how === 'con todos los datos') {
    await clubGoal(this, match, {
      scorerPlayerId: scorer!.id,
      assistPlayerId: assist!.id,
      assisted: true,
      minute: 37,
      zone: 'area_penalti',
      attackSide: 'izquierda',
      shotSide: 'centro',
      bodyPart: 'cabeza',
      playType: 'tras_corner',
      comment: 'Remate en el segundo palo',
    })
  } else if (how === 'con un tipo de jugada') {
    await clubGoal(this, match, { scorerPlayerId: scorer!.id, minute: 12, playType: 'falta_directa' })
  } else {
    await clubGoal(this, match, { scorerPlayerId: scorer!.id, minute: 12 })
  }
})

Given('en el partido jugado sin acta hay apuntado un gol del rival', async function (this: ScenarioWorld) {
  const goal = await addGoal(this.club, { matchId: theMatch(this).id, scoringTeamId: await rivalTeamIdOf(this), minute: 55 })
  this.data.acta.goalId = goal.id
})

Given('en el partido jugado sin acta hay apuntado un gol con un comentario más largo que su columna', async function (this: ScenarioWorld) {
  const comment = 'Jugada larga que empieza en el portero, pasa por los dos centrales y acaba con un remate de volea desde la frontal'
  filled(this).comment = comment
  await clubGoal(this, theMatch(this), { minute: 70, comment })
})

Given('en el partido jugado sin acta hay apuntados dos goles', async function (this: ScenarioWorld) {
  const first = await clubGoal(this, theMatch(this), { minute: 10 })
  const second = await clubGoal(this, theMatch(this), { minute: 80 })
  this.data.acta.filled = { goals: [first.id, second.id] }
})

Given('en el partido jugado sin acta hay convocados, no convocados y un refuerzo apuntado', async function (this: ScenarioWorld) {
  const players = await ensureLineup(this, 4)
  const match = theMatch(this)
  await convoke(this.club, match, ownTeamId(this), players[0]!, 'jugado')
  await convoke(this.club, match, ownTeamId(this), players[1]!, 'convocado_sin_minutos')
  const { players: others } = await otherTeamWithPlayers(this, 1)
  await convoke(this.club, match, ownTeamId(this), others[0]!, 'convocado_sin_minutos')
})

/** Con el acta cargada: un gol de la Federación del club, de un titular, en un minuto. */
function federationGoal(world: ScenarioWorld, match: ActaMatch, type: 'normal' | 'penalti') {
  const report = world.data.acta.report!
  const starter = report.players.find((p) => p.side === match.side && p.starter)!
  report.goals.push({ side: match.side, player: starter.player, minute: 23, type })
}

/** Lee el gol de la Federación del club, tras la carga. */
async function rememberFederationGoal(world: ScenarioWorld) {
  const goals = await goalsOf(world.club, theMatch(world).id)
  const goal = goals.find((g) => g.fromReport && g.scoringTeamId === ownTeamId(world))
  if (!goal) throw new Error('La carga no trajo el gol del club')
  world.data.acta.goalId = goal.id
}

Given(/^el equipo tiene un partido con el acta cargada, con (un gol del club que no fue penalti|un penalti|goles)$/, async function (this: ScenarioWorld, what: string) {
  await addLoadedMatch(this, (match) => {
    federationGoal(this, match, what === 'un penalti' ? 'penalti' : 'normal')
    if (what === 'goles') {
      const rival = this.data.acta.report!.players.find((p) => p.side !== match.side)!
      this.data.acta.report!.goals.push({ side: rival.side, player: rival.player, minute: 60 })
    }
  })
  await rememberFederationGoal(this)
})

Given('el equipo tiene un partido con el acta cargada, y un gol que apuntó el club y que el acta no traía', async function (this: ScenarioWorld) {
  let clubGoalId = ''
  await addLoadedMatch(this, async (match) => {
    federationGoal(this, match, 'normal')
    // Antes de la carga, en un minuto que el acta no tiene: la carga no lo da por suyo (D-133).
    clubGoalId = (await addGoal(this.club, { matchId: match.id, scoringTeamId: ownTeamId(this), minute: 88 })).id
  })
  this.data.acta.filled = { clubGoal: clubGoalId }
})

/** Abre el formulario de un gol nuevo, en el acta del partido jugado sin acta. */
async function openNewGoal(world: ScenarioWorld) {
  if (!world.page.url().includes('/partidos/')) await openActa(world, theMatch(world))
  await world.page.getByRole('button', { name: '+ Añadir gol' }).click()
  await form(world).waitFor()
}

async function openGoal(world: ScenarioWorld, id: string) {
  if (!world.page.url().includes('/partidos/')) await openActa(world, theMatch(world))
  await goalRow(world, id).getByRole('button', { name: /^Completar, / }).click()
  await form(world).waitFor()
}

Given('estoy en el formulario de un gol nuevo del acta', async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  await openNewGoal(this)
})

/** Rellena un dato del formulario, al azar, y lo apunta en `filled`. */
async function fill(world: ScenarioWorld, what: string) {
  const f = filled(world)
  const lineup = await ensureLineup(world, 2)
  switch (what) {
    case 'el goleador':
      f.scorer = lineup[0]!
      await choose(world, 'Goleador', optionOf(f.scorer))
      return
    case 'el minuto':
      f.minute = world.random.int(1, 90)
      await form(world).getByRole('textbox', { name: 'Minuto' }).fill(String(f.minute))
      return
    case 'el tipo de jugada':
      f.playType = world.random.pick(playTypes)
      await choose(world, 'Tipo de jugada', f.playType)
      return
    case 'la asistencia y de quién':
      f.assist = lineup[1]!
      await form(world).getByRole('checkbox', { name: 'Con asistencia' }).check()
      await choose(world, 'De quién', optionOf(f.assist))
      return
    case 'la zona':
      f.zone = world.random.pick(Object.keys(zones))
      await choose(world, 'Zona', f.zone)
      return
    case 'el lado del ataque':
      f.attackSide = world.random.pick(Object.keys(sides))
      await choose(world, 'Lado del ataque', f.attackSide)
      return
    case 'el lado del remate':
      f.shotSide = world.random.pick(Object.keys(sides))
      await choose(world, 'Lado del remate', f.shotSide)
      return
    case 'la parte del cuerpo':
      f.bodyPart = world.random.pick(Object.keys(bodyParts))
      await choose(world, 'Parte del cuerpo', f.bodyPart)
      return
    case 'el comentario':
      f.comment = `Comentario ${world.random.int(100, 999)}`
      await form(world).getByRole('textbox', { name: 'Comentarios' }).fill(f.comment)
      return
  }
  throw new Error(`No sé rellenar «${what}»`)
}

/** Cómo sale un jugador en la lista: «7 · Luis Pérez», o solo el nombre sin dorsal. */
export function optionOf(player: ScenarioPlayer): string {
  return player.shirtNumber === null ? shownName(player.fullName) : `${player.shirtNumber} · ${shownName(player.fullName)}`
}

const DATA = 'el goleador|el minuto|el tipo de jugada|la asistencia y de quién|la zona|el lado del ataque|el lado del remate|la parte del cuerpo|el comentario'

Given(new RegExp(`^en el formulario de un gol nuevo del acta he rellenado solo (${DATA})$`), async function (this: ScenarioWorld, what: string) {
  await ensureLineup(this, 2)
  await openNewGoal(this)
  await fill(this, what)
})

Given('en el formulario de un gol nuevo del acta he rellenado todos los datos', async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  await openNewGoal(this)
  // De jugada: así la zona puede ser cualquiera y hay lado del remate.
  for (const what of ['el goleador', 'el minuto', 'la asistencia y de quién', 'la zona', 'el lado del ataque', 'el lado del remate', 'la parte del cuerpo', 'el comentario']) {
    await fill(this, what)
  }
  filled(this).playType = 'De jugada'
  await choose(this, 'Tipo de jugada', 'De jugada')
})

Given('en el formulario de un gol nuevo del acta he rellenado el goleador y el minuto', async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  await openNewGoal(this)
  await fill(this, 'el goleador')
  await fill(this, 'el minuto')
  this.data.acta.goalsBefore = await goalsOf(this.club, theMatch(this).id)
})

Given('en el formulario de un gol nuevo del acta he dejado el equipo del club y nada más', async function (this: ScenarioWorld) {
  await openNewGoal(this)
})

Given(/^en el formulario de un gol nuevo del acta he elegido (el equipo del club|el equipo rival)( y marcado «En propia puerta»)?$/, async function (this: ScenarioWorld, which: string, ownGoal: string | undefined) {
  const lineup = await ensureLineup(this, 2)
  await openNewGoal(this)
  if (which === 'el equipo rival') await form(this).getByRole('radio', { name: rivalLabel(this) }).check()
  if (ownGoal) {
    await form(this).getByRole('checkbox', { name: 'En propia puerta' }).check()
    // Uno del club que se la mete en propia puerta, en un gol del rival (D-52).
    if (which === 'el equipo rival') {
      filled(this).scorer = lineup[0]!
      await choose(this, 'Goleador', optionOf(lineup[0]!))
    }
  }
  this.data.acta.filled = { ...filled(this), side: which }
})

/** El equipo del club como lo pinta el formulario: su nombre con la letra. */
const ownLabel = (world: ScenarioWorld): string => ownName(world.data.team!)

/** El rival como lo pinta el formulario: su nombre con la letra. */
const rivalLabel = (world: ScenarioWorld): string => {
  const { fixture, side } = theMatch(world)
  return rivalName(side === 'home' ? fixture.away : fixture.home)
}

Given(/^en el formulario de ese gol (?:de la Federación )?he elegido (?:otro|un) tipo de jugada$/, async function (this: ScenarioWorld) {
  await openGoal(this, this.data.acta.goalId!)
  const current = (await combo(this, 'Tipo de jugada').innerText()).trim()
  const choice = this.random.pick(playTypes.filter((t) => t !== current))
  filled(this).playType = choice
  await choose(this, 'Tipo de jugada', choice)
})

// ── En propia puerta y «Nuestro portero» (plan R10, decisiones 5 y 8) ────────────────────────────────────────

/** Los que jugaron el partido: «Jugado» en su convocatoria. Los que no, no salen en «Nuestro portero». */
async function playedLineup(world: ScenarioWorld, count = 2): Promise<ScenarioPlayer[]> {
  const f = filled(world)
  if (f.played) return f.played
  const lineup = (await ensureLineup(world, count)).slice(0, count)
  for (const player of lineup) await convoke(world.club, theMatch(world), ownTeamId(world), player, 'jugado')
  f.played = lineup
  return lineup
}

Given('el equipo tiene un partido jugado sin acta, con jugadores de campo y un portero con «Jugado» en la convocatoria', async function (this: ScenarioWorld) {
  await addPlayedMatch(this)
  const team = this.data.team!
  const played: ScenarioPlayer[] = []
  for (const position of ['portero', 'defensa', 'delantero'] as const) {
    const player = await addPlayer(this.club, this.random, team, currentSeason(), this.data.players, { position })
    this.data.players.push(player)
    await convoke(this.club, theMatch(this), ownTeamId(this), player, 'jugado')
    played.push(player)
  }
  filled(this).played = played
})

Given('en el formulario de un gol nuevo del acta he elegido el equipo rival, marcado «En propia puerta» y elegido un tipo de jugada', async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  await openNewGoal(this)
  await form(this).getByRole('radio', { name: rivalLabel(this) }).check()
  await form(this).getByRole('checkbox', { name: 'En propia puerta' }).check()
  // La jugada del rival que provocó el gol (D-152): no un penalti, que en propia puerta no se da.
  await fill(this, 'el tipo de jugada')
})

/** Elige en «Nuestro portero» a uno de los que jugaron, al azar, y lo apunta. */
async function chooseGoalkeeper(world: ScenarioWorld, played: ScenarioPlayer[]) {
  const options = await optionsOf(world, 'Nuestro portero')
  const candidates = played.filter((player) => options.some((option) => option.includes(shownName(player.fullName))))
  if (candidates.length === 0) throw new Error(`«Nuestro portero» no ofrece a ninguno de los que jugaron: ${JSON.stringify(options)}`)
  const goalkeeper = world.random.pick(candidates)
  filled(world).goalkeeper = goalkeeper
  await combo(world, 'Nuestro portero').click()
  await world.page.getByRole('option', { name: options.find((option) => option.includes(shownName(goalkeeper.fullName)))!, exact: true }).click()
  await listsClosed(world)
}

Given('en el formulario de un gol nuevo del acta he elegido el equipo rival y uno de los que jugaron en «Nuestro portero»', async function (this: ScenarioWorld) {
  const played = await playedLineup(this)
  await openNewGoal(this)
  await form(this).getByRole('radio', { name: rivalLabel(this) }).check()
  await chooseGoalkeeper(this, played)
})

Given('el equipo tiene un partido con el acta cargada, con un gol del rival', async function (this: ScenarioWorld) {
  await addLoadedMatch(this, (match) => {
    const rival = this.data.acta.report!.players.find((p) => p.side !== match.side)!
    this.data.acta.report!.goals.push({ side: rival.side, player: rival.player, minute: 60 })
  })
  const rivalId = await rivalTeamIdOf(this)
  const goal = (await goalsOf(this.club, theMatch(this).id)).find((g) => g.fromReport && g.scoringTeamId === rivalId)
  if (!goal) throw new Error('La carga no trajo el gol del rival')
  this.data.acta.goalId = goal.id
})

Given('en el formulario de ese gol de la Federación he elegido uno de los que jugaron en «Nuestro portero»', async function (this: ScenarioWorld) {
  // Los que jugaron: los del acta cargada, que la carga dejó con «Jugado».
  const lineup = this.data.acta.lineup!.map((line) => line.player)
  await openActa(this, theMatch(this))
  await openGoal(this, this.data.acta.goalId!)
  await chooseGoalkeeper(this, lineup)
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When('abro el formulario de un gol nuevo del acta', async function (this: ScenarioWorld) {
  await openNewGoal(this)
})

When(/^abro el formulario (?:de ese gol|del penalti) de la Federación$/, async function (this: ScenarioWorld) {
  await openActa(this, theMatch(this))
  await openGoal(this, this.data.acta.goalId!)
})

When(/^elijo el equipo (rival|del club) en el formulario del gol$/, async function (this: ScenarioWorld, which: string) {
  const label = which === 'rival' ? rivalLabel(this) : ownLabel(this)
  await form(this).getByRole('radio', { name: label }).check()
})

When('marco «En propia puerta» en el formulario del gol', async function (this: ScenarioWorld) {
  await form(this).getByRole('checkbox', { name: 'En propia puerta' }).check()
})

When(/^elijo «(Penalti|De jugada)» en el tipo de jugada del formulario del gol$/, async function (this: ScenarioWorld, type: string) {
  await choose(this, 'Tipo de jugada', type)
})

When('pulso "Guardar" en el formulario del gol', async function (this: ScenarioWorld) {
  this.data.acta.goalsBefore ??= await goalsOf(this.club, theMatch(this).id)
  await form(this).getByRole('button', { name: 'Guardar' }).click()
  await saved(this)
})

When('pulso "Cancelar" en el formulario del gol', async function (this: ScenarioWorld) {
  await form(this).getByRole('button', { name: 'Cancelar' }).click()
  await form(this).waitFor({ state: 'detached' })
})

When('pulso el icono "Borrar" de uno de los goles', async function (this: ScenarioWorld) {
  const [first, second] = (this.data.acta.filled as { goals: string[] }).goals
  const removed = this.random.pick([first!, second!])
  this.data.acta.filled = { removed, kept: removed === first ? second : first }
  await goalRow(this, removed).getByRole('button', { name: /^Borrar, / }).click()
  await this.page.getByText('Borrado', { exact: true }).first().waitFor({ timeout: SHORT_WAIT_MS })
})

When('paso el ratón por el comentario del gol', async function (this: ScenarioWorld) {
  await goalRow(this, this.data.acta.goalId!).locator('td.comment').hover()
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

/** El gol nuevo: el que no estaba antes de guardar. */
async function newGoal(world: ScenarioWorld): Promise<Goal> {
  const before = new Set((world.data.acta.goalsBefore ?? []).map((g) => g.id))
  const deadline = Date.now() + SHORT_WAIT_MS
  for (;;) {
    const fresh = (await goalsOf(world.club, theMatch(world).id)).filter((g) => !before.has(g.id))
    if (fresh.length === 1) return fresh[0]!
    if (Date.now() > deadline) throw new Error(`hay ${fresh.length} goles nuevos, y se esperaba uno`)
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}

const lower = (text: string) => text.toLowerCase()

/** Lo que la fila tiene que decir de cada dato. */
function shownIn(f: Filled, cells: Awaited<ReturnType<typeof cellsOf>>, what: string): [string, string] {
  switch (what) {
    case 'el goleador':
      return [cells.scorer, shownName(f.scorer!.fullName)]
    case 'el minuto':
      return [cells.minute, `${f.minute}'`]
    case 'el tipo de jugada':
      return [cells.type, f.playType!]
    case 'la asistencia y de quién':
      return [cells.breakdown, `Asistencia de ${shownName(f.assist!.fullName)}`]
    case 'la zona':
      return [cells.breakdown, f.zone!]
    case 'el lado del ataque':
      return [cells.breakdown, `Ataque por ${f.attackSide === 'Centro' ? 'el' : 'la'} ${lower(f.attackSide!)}`]
    case 'el lado del remate':
      return [cells.breakdown, `Remate desde ${f.shotSide === 'Centro' ? 'el' : 'la'} ${lower(f.shotSide!)}`]
    case 'la parte del cuerpo':
      return [cells.breakdown, f.bodyPart!]
    case 'el comentario':
      return [cells.comment, f.comment!]
  }
  throw new Error(`No sé leer «${what}»`)
}

Then(new RegExp(`^la fila del gol nuevo tiene (${DATA}) que rellené$`), async function (this: ScenarioWorld, what: string) {
  const goal = await newGoal(this)
  await this.check(what, async () => {
    await goalRow(this, goal.id).waitFor({ timeout: SHORT_WAIT_MS })
    const [seen, expected] = shownIn(filled(this), await cellsOf(this, goal.id), what)
    if (!seen.includes(expected)) throw new Error(`dice «${seen}», y se esperaba «${expected}»`)
  })
})

Then('la fila del gol nuevo tiene todos los datos que rellené', async function (this: ScenarioWorld) {
  const goal = await newGoal(this)
  await goalRow(this, goal.id).waitFor({ timeout: SHORT_WAIT_MS })
  const cells = await cellsOf(this, goal.id)
  for (const what of DATA.split('|')) {
    await this.check(what, async () => {
      const [seen, expected] = shownIn(filled(this), cells, what)
      if (!seen.includes(expected)) throw new Error(`dice «${seen}», y se esperaba «${expected}»`)
    })
  }
})

/** Lo que el servidor guarda de cada dato rellenado. */
function storedFields(world: ScenarioWorld): Partial<Goal> {
  const f = filled(world)
  return {
    scorerPlayerId: f.scorer?.id ?? null,
    assistPlayerId: f.assist?.id ?? null,
    assisted: f.assist !== undefined,
    minute: f.minute ?? null,
    zone: f.zone ? zones[f.zone]! : null,
    attackSide: f.attackSide ? sides[f.attackSide]! : null,
    shotSide: f.shotSide ? sides[f.shotSide]! : null,
    bodyPart: f.bodyPart ? bodyParts[f.bodyPart]! : null,
    playType: f.playType ? playTypeValues[f.playType]! : null,
    comment: f.comment ?? null,
  }
}

async function storedIs(world: ScenarioWorld, goal: Goal, expected: Partial<Goal>) {
  for (const [field, value] of Object.entries(expected)) {
    await world.check(`el gol guardado, ${field}`, async () => {
      const seen = (goal as unknown as Record<string, unknown>)[field] ?? null
      if (seen !== value) throw new Error(`es ${JSON.stringify(seen)}, y se esperaba ${JSON.stringify(value)}`)
    })
  }
}

Then(new RegExp(`^los goles apuntados tienen el gol nuevo con (?:${DATA}) que rellené y nada más$`), async function (this: ScenarioWorld) {
  await storedIs(this, await newGoal(this), { ...storedFields(this), scoringTeamId: ownTeamId(this) })
})

Then('los goles apuntados tienen el gol nuevo con todos los datos que rellené', async function (this: ScenarioWorld) {
  await storedIs(this, await newGoal(this), { ...storedFields(this), scoringTeamId: ownTeamId(this) })
})

Then('la tabla de goles tiene un gol más, del equipo del club, sin goleador, sin minuto y sin tipo', async function (this: ScenarioWorld) {
  const goal = await newGoal(this)
  await goalRow(this, goal.id).waitFor({ timeout: SHORT_WAIT_MS })
  const cells = await cellsOf(this, goal.id)
  await this.check('el equipo', async () => {
    if (!cells.team.startsWith('Club de pruebas')) throw new Error(`es «${cells.team}»`)
  })
  await this.check('sin goleador', async () => {
    if (cells.scorer !== '—') throw new Error(`es «${cells.scorer}»`)
  })
  await this.check('sin minuto', async () => {
    if (cells.minute !== '—') throw new Error(`es «${cells.minute}»`)
  })
  await this.check('sin tipo', async () => {
    if (cells.type !== 'Sin elegir') throw new Error(`es «${cells.type}»`)
  })
})

Then('los goles apuntados tienen ese gol, sin desglose ni comentario', async function (this: ScenarioWorld) {
  await storedIs(this, await newGoal(this), { ...storedFields(this), scoringTeamId: ownTeamId(this) })
})

Then('la tabla de goles tiene un gol más, del rival, con "Jugador rival"', async function (this: ScenarioWorld) {
  const goal = await newGoal(this)
  await goalRow(this, goal.id).waitFor({ timeout: SHORT_WAIT_MS })
  const cells = await cellsOf(this, goal.id)
  await this.check('el rival', async () => {
    if (cells.team !== rivalLabel(this)) throw new Error(`es «${cells.team}»`)
  })
  await this.check('«Jugador rival»', async () => {
    if (cells.scorer !== 'Jugador rival') throw new Error(`es «${cells.scorer}»`)
  })
})

Then('los goles apuntados tienen ese gol del rival, sin goleador', async function (this: ScenarioWorld) {
  await storedIs(this, await newGoal(this), { scoringTeamId: await rivalTeamIdOf(this), scorerPlayerId: null })
})

Then(
  /^los goles apuntados tienen un gol en propia puerta del equipo (del club|rival), a nombre de (?:nadie, porque lo mete un rival|el jugador del club que lo mete)$/,
  async function (this: ScenarioWorld, which: string) {
    const teamId = which === 'del club' ? ownTeamId(this) : await rivalTeamIdOf(this)
    const scorer = which === 'del club' ? null : filled(this).scorer!.id
    await storedIs(this, await newGoal(this), { scoringTeamId: teamId, ownGoal: true, scorerPlayerId: scorer })
  },
)

Then('la fila del gol dice que fue en propia puerta', async function (this: ScenarioWorld) {
  const goal = await newGoal(this)
  // La fila tarda un poco en salir tras guardar: sin ella, no hay celdas que leer.
  await goalRow(this, goal.id).waitFor({ timeout: SHORT_WAIT_MS })
  // «En propia puerta», y detrás la jugada del rival si se eligió (D-152): «En propia puerta · Tras un córner».
  await this.check('el tipo', () =>
    becomes(this.page, async () => (await cellsOf(this, goal.id)).type.startsWith('En propia puerta'), true, 'el tipo empieza por «En propia puerta»'),
  )
})

/** El gol del que habla el escenario. */
const theGoalId = (world: ScenarioWorld) => world.data.acta.goalId!

Then('la fila del gol tiene el minuto, el goleador y el tipo de jugada apuntados', async function (this: ScenarioWorld) {
  const [scorer] = await ensureLineup(this, 2)
  const cells = await cellsOf(this, theGoalId(this))
  await this.check('el minuto', async () => {
    if (cells.minute !== "37'") throw new Error(`es «${cells.minute}»`)
  })
  await this.check('el goleador', async () => {
    if (cells.scorer !== shownName(scorer!.fullName)) throw new Error(`es «${cells.scorer}»`)
  })
  await this.check('el tipo', async () => {
    if (cells.type !== 'Tras un córner') throw new Error(`es «${cells.type}»`)
  })
})

Then('la fila del gol tiene el desglose apuntado', async function (this: ScenarioWorld) {
  const [, assist] = await ensureLineup(this, 2)
  const expected = `Asistencia de ${shownName(assist!.fullName)} · Área grande · Ataque por la izquierda · Remate desde el centro · Cabeza`
  await this.check('el desglose', () => becomes(this.page, async () => (await cellsOf(this, theGoalId(this))).breakdown, expected, 'el desglose'))
})

Then('la fila del gol tiene el comentario apuntado', async function (this: ScenarioWorld) {
  await this.check('el comentario', () =>
    becomes(this.page, async () => (await cellsOf(this, theGoalId(this))).comment, 'Remate en el segundo palo', 'el comentario'),
  )
})

Then('la fila del gol dice que el tipo está sin elegir', async function (this: ScenarioWorld) {
  await this.check('el tipo', () => becomes(this.page, async () => (await cellsOf(this, theGoalId(this))).type, 'Sin elegir', 'el tipo'))
})

Then('la fila del gol dice "Jugador rival" y el nombre del rival', async function (this: ScenarioWorld) {
  const cells = await cellsOf(this, theGoalId(this))
  await this.check('el goleador', async () => {
    if (cells.scorer !== 'Jugador rival') throw new Error(`es «${cells.scorer}»`)
  })
  await this.check('el rival', async () => {
    if (cells.team !== rivalLabel(this)) throw new Error(`es «${cells.team}»`)
  })
})

Then('la tabla de goles enseña el comentario entero', async function (this: ScenarioWorld) {
  const comment = filled(this).comment!
  await this.check('el comentario entero', async () => {
    const title = await goalRow(this, theGoalId(this)).locator('td.comment').getAttribute('title')
    if (title !== comment) throw new Error(`al pasar el ratón dice «${title}»`)
  })
})

Then('el goleador del formulario dice "Jugador rival" y está bloqueado', async function (this: ScenarioWorld) {
  const scorer = form(this).getByRole('textbox', { name: 'Goleador' })
  await this.check('el goleador', async () => {
    await shows(scorer, 'el goleador')
    if ((await scorer.inputValue()) !== 'Jugador rival') throw new Error(`dice «${await scorer.inputValue()}»`)
    if (!(await scorer.isDisabled())) throw new Error('se puede cambiar')
  })
})

Then(/^el formulario del gol (no )?tiene (el tipo de jugada|la asistencia|el lado del remate)$/, async function (this: ScenarioWorld, not: string | undefined, what: string) {
  const field =
    what === 'la asistencia' ? form(this).getByRole('checkbox', { name: 'Con asistencia' }) : combo(this, what === 'el tipo de jugada' ? 'Tipo de jugada' : 'Lado del remate')
  await this.check(what, () => (not ? absent(field, what) : shows(field, what)))
})

/** Las opciones de un selector del formulario, abriéndolo y cerrándolo. */
async function optionsOf(world: ScenarioWorld, name: string): Promise<string[]> {
  await combo(world, name).click()
  await world.page.getByRole('option').first().waitFor()
  const options = (await world.page.getByRole('option').allInnerTexts()).map((t) => t.trim())
  await world.page.keyboard.press('Escape')
  await listsClosed(world)
  return options
}

Then(/^la zona del formulario (no )?ofrece "Fuera del área"$/, async function (this: ScenarioWorld, not: string | undefined) {
  await this.check('la zona', async () => {
    const has = (await optionsOf(this, 'Zona')).includes('Fuera del área')
    if (has === Boolean(not)) throw new Error(has ? 'lo ofrece' : 'no lo ofrece')
  })
})

Then('el tipo de jugada del formulario no ofrece "Penalti"', async function (this: ScenarioWorld) {
  await this.check('el tipo', async () => {
    if ((await optionsOf(this, 'Tipo de jugada')).includes('Penalti')) throw new Error('lo ofrece')
  })
})

Then('el formulario del gol dice que la Federación solo dice que no fue penalti', async function (this: ScenarioWorld) {
  await this.check('la nota', () => shows(form(this).getByText('La Federación solo dice que no fue penalti: elige cuál de los otros'), 'la nota'))
})

Then('el tipo de jugada del formulario dice "Penalti" y está bloqueado', async function (this: ScenarioWorld) {
  const type = combo(this, 'Tipo de jugada')
  await this.check('el tipo', () => contains(this.page, () => type.innerText(), 'Penalti', 'el tipo'))
  await this.check('bloqueado', async () => {
    if ((await type.getAttribute('aria-disabled')) !== 'true') throw new Error('se puede cambiar')
  })
})

Then('el equipo, el goleador, «En propia puerta» y el minuto del formulario están bloqueados', async function (this: ScenarioWorld) {
  const f = form(this)
  await this.check('el equipo', async () => {
    for (const radio of await f.getByRole('radio').all()) if (!(await radio.isDisabled())) throw new Error('se puede cambiar')
  })
  await this.check('el goleador', async () => {
    if ((await combo(this, 'Goleador').getAttribute('aria-disabled')) !== 'true') throw new Error('se puede cambiar')
  })
  await this.check('«En propia puerta»', async () => {
    if (!(await f.getByRole('checkbox', { name: 'En propia puerta' }).isDisabled())) throw new Error('se puede cambiar')
  })
  await this.check('el minuto', async () => {
    if (!(await f.getByRole('textbox', { name: 'Minuto' }).isDisabled())) throw new Error('se puede cambiar')
  })
})

Then('el desglose y el comentario del formulario están sin bloquear', async function (this: ScenarioWorld) {
  for (const name of ['Tipo de jugada', 'Zona', 'Parte del cuerpo', 'Lado del ataque', 'Lado del remate']) {
    await this.check(name, async () => {
      if ((await combo(this, name).getAttribute('aria-disabled')) === 'true') throw new Error('está bloqueado')
    })
  }
  await this.check('la asistencia', async () => {
    if (await form(this).getByRole('checkbox', { name: 'Con asistencia' }).isDisabled()) throw new Error('está bloqueada')
  })
  await this.check('el comentario', async () => {
    if (await form(this).getByRole('textbox', { name: 'Comentarios' }).isDisabled()) throw new Error('está bloqueado')
  })
})

Then('la lista del goleador tiene a todos los de la convocatoria, en su orden, también los no convocados y el refuerzo', async function (this: ScenarioWorld) {
  const expected = (await lineupOrder(this)).map((p) => optionOf(p))
  await this.check('la lista', async () => {
    const seen = await optionsOf(this, 'Goleador')
    if (JSON.stringify(seen) !== JSON.stringify(expected)) throw new Error(`es ${JSON.stringify(seen)}, y se esperaba ${JSON.stringify(expected)}`)
  })
})

Then(/^la fila del gol tiene el tipo de jugada (?:nuevo|elegido)$/, async function (this: ScenarioWorld) {
  await this.check('el tipo', () => becomes(this.page, async () => (await cellsOf(this, theGoalId(this))).type, filled(this).playType!, 'el tipo'))
})

/** El gol del escenario, leído por la API. */
async function storedGoal(world: ScenarioWorld): Promise<Goal> {
  const goal = (await goalsOf(world.club, theMatch(world).id)).find((g) => g.id === theGoalId(world))
  if (!goal) throw new Error('El gol ya no está')
  return goal
}

Then('los goles apuntados tienen el gol con el tipo de jugada nuevo', async function (this: ScenarioWorld) {
  await storedIs(this, await storedGoal(this), { playType: playTypeValues[filled(this).playType!]! })
})

Then('los goles apuntados tienen el gol con el tipo elegido y con el goleador y el minuto de la Federación', async function (this: ScenarioWorld) {
  const report = this.data.acta.report!
  const line = report.goals.find((g) => g.side === theMatch(this).side)!
  const scorer = this.data.acta.lineup!.find((l) => l.federation.code === line.player.code)!.player
  await storedIs(this, await storedGoal(this), { playType: playTypeValues[filled(this).playType!]!, scorerPlayerId: scorer.id, minute: line.minute!, fromReport: true })
})

Then(/^(la tabla de goles tiene los mismos goles que antes|los goles apuntados son los mismos que antes)$/, async function (this: ScenarioWorld, which: string) {
  const before = (this.data.acta.goalsBefore ?? []).map((g) => g.id).sort()
  if (which.startsWith('la tabla')) {
    await this.check('la tabla', () => becomes(this.page, () => goalRows(this).count(), before.length, 'sus filas'))
    return
  }
  await this.check('los goles', async () => {
    const now = (await goalsOf(this.club, theMatch(this).id)).map((g) => g.id).sort()
    if (JSON.stringify(now) !== JSON.stringify(before)) throw new Error(`son ${now.length}, y antes ${before.length}`)
  })
})

Then('la tabla de goles no tiene ese gol', async function (this: ScenarioWorld) {
  const { removed } = this.data.acta.filled as { removed: string }
  await this.check('el gol borrado', () => becomes(this.page, () => goalRow(this, removed).count(), 0, 'sus filas'))
})

Then('los goles apuntados tienen solo el otro gol', async function (this: ScenarioWorld) {
  const { kept } = this.data.acta.filled as { kept: string }
  await this.check('los goles', async () => {
    const now = (await goalsOf(this.club, theMatch(this).id)).map((g) => g.id)
    if (JSON.stringify(now) !== JSON.stringify([kept])) throw new Error(`son ${JSON.stringify(now)}`)
  })
})

Then('la sección de goles no tiene el botón "+ Añadir gol"', async function (this: ScenarioWorld) {
  await this.check('«+ Añadir gol»', () => absent(this.page.getByRole('button', { name: '+ Añadir gol' }), '«+ Añadir gol»'))
})

Then('ningún gol de la Federación tiene el icono "Borrar"', async function (this: ScenarioWorld) {
  const goals = (await goalsOf(this.club, theMatch(this).id)).filter((g) => g.fromReport)
  for (const goal of goals) await this.check(`el gol ${goal.minute}'`, () => absent(goalRow(this, goal.id).getByRole('button', { name: /^Borrar, / }), '«Borrar»'))
})

Then('el gol que apuntó el club tiene el icono "Borrar"', async function (this: ScenarioWorld) {
  const { clubGoal } = this.data.acta.filled as { clubGoal: string }
  await this.check('«Borrar»', () => shows(goalRow(this, clubGoal).getByRole('button', { name: /^Borrar, / }), '«Borrar»'))
})

Then('los goles apuntados tienen un gol en propia puerta del rival, con ese tipo de jugada', async function (this: ScenarioWorld) {
  await storedIs(this, await newGoal(this), {
    scoringTeamId: await rivalTeamIdOf(this),
    ownGoal: true,
    playType: playTypeValues[filled(this).playType!]!,
  })
})

const goalkeeperField = (world: ScenarioWorld) => combo(world, 'Nuestro portero')

Then(/^el formulario del gol (tiene|no tiene) el desplegable «Nuestro portero»$/, async function (this: ScenarioWorld, has: string) {
  await this.check('«Nuestro portero»', () => (has === 'tiene' ? shows(goalkeeperField(this), '«Nuestro portero»') : absent(goalkeeperField(this), '«Nuestro portero»')))
})

Then('el desplegable «Nuestro portero» no tiene a nadie elegido', async function (this: ScenarioWorld) {
  await this.check('«Nuestro portero»', () => contains(this.page, () => goalkeeperField(this).innerText(), 'Sin elegir', '«Nuestro portero»'))
})

Then('el desplegable «Nuestro portero» ofrece a todos los que jugaron, también a los que no son porteros', async function (this: ScenarioWorld) {
  const played = filled(this).played!
  await this.check('las opciones', async () => {
    const options = await optionsOf(this, 'Nuestro portero')
    const expected = played.map((player) => optionOf(player)).sort()
    if (JSON.stringify([...options].sort()) !== JSON.stringify(expected)) throw new Error(`ofrece ${JSON.stringify(options)}, y se esperaba ${JSON.stringify(expected)}`)
  })
})

Then('los goles apuntados tienen ese gol del rival, con ese jugador de «Nuestro portero»', async function (this: ScenarioWorld) {
  const goal = this.data.acta.goalId && (await goalsOf(this.club, theMatch(this).id)).some((g) => g.id === this.data.acta.goalId && g.fromReport)
    ? await storedGoal(this)
    : await newGoal(this)
  await storedIs(this, goal, { scoringTeamId: await rivalTeamIdOf(this), goalkeeperPlayerId: filled(this).goalkeeper!.id })
})
