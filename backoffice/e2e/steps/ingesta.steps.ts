// La pantalla Ingesta (plan R14, §3; DW-58 a DW-62): sus pasadas, los filtros, el orden y las páginas, la fila, el
// detalle y los enlaces que llevan a ella. Las pasadas las hace cada escenario con la ingesta de verdad
// (support/ingesta.ts), y las filas se buscan por el `id` de su pasada: a la vista, dos del mismo minuto son iguales.
import { Given, Then, When } from '@cucumber/cucumber'
import {
  addIngested,
  addSecondCompetition,
  failedPass,
  goodPass,
  ingesta,
  messageOf,
  pendingPass,
  runsThatAre,
  theRun,
  undatedPass,
  warningPass,
  type RunClass,
  type RunKind,
  type TrackedRun,
} from '../support/ingesta.ts'
import { categoryLabels, competition, currentSeason, pastSeason, type Competition } from '../support/invented.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { content, inMadrid, lastPastSeason, row, theTeam, chooseSeason } from './portada.steps.ts'

const PER_PAGE = 20
const kindLabels: Record<RunKind, string> = {
  calendar: 'Calendario', standings: 'Clasificación', scorers: 'Goleadores', match_reports: 'Actas',
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

const eitherFailure = (world: ScenarioWorld) => world.random.pick(['calendar', 'scorers'] as const)

Given(
  /^en la temporada en curso de mi club hay una pasada (fallida|con avisos|terminada bien|que solo dejó partidos sin fecha|pendiente)$/,
  async function (this: ScenarioWorld, which: RunClass) {
    const playing = await addIngested(this, { played: which === 'con avisos' || which === 'que solo dejó partidos sin fecha' })
    const notes = ingesta(this)
    if (which === 'fallida') notes.run = await failedPass(this, playing, eitherFailure(this))
    if (which === 'con avisos') notes.run = await warningPass(this, playing, 1)
    if (which === 'terminada bien') notes.run = this.random.pick(notes.runs)
    if (which === 'que solo dejó partidos sin fecha') notes.run = await undatedPass(this, playing, 2)
    if (which === 'pendiente') notes.run = await pendingPass(this, playing)
    this.note(`la pasada: ${notes.run!.kind}, ${which}`)
  },
)

Given('en la temporada en curso de mi club hay una pasada con avisos, de dos actas que la Federación no deja leer', async function (this: ScenarioWorld) {
  ingesta(this).run = await warningPass(this, await addIngested(this, { played: true }), 2)
})

Given('en la temporada en curso de mi club hay una pasada de calendario terminada bien, la primera de su competición', async function (this: ScenarioWorld) {
  await addIngested(this, { played: true })
  ingesta(this).run = ingesta(this).runs.find((run) => run.kind === 'calendar')
})

Given(
  /^en la temporada en curso de mi club hay una pasada fallida, una con avisos(?: y|,) una terminada bien( y una pendiente)?$/,
  async function (this: ScenarioWorld, pending: string | null) {
    const playing = await addIngested(this, { played: true })
    await warningPass(this, playing, 1)
    await failedPass(this, playing, eitherFailure(this))
    if (pending) await pendingPass(this, playing)
  },
)

Given('en la temporada en curso de mi club solo hay pasadas terminadas bien', async function (this: ScenarioWorld) {
  await addIngested(this, { played: true })
})

Given('en una temporada pasada de mi club hay una pasada fallida', async function (this: ScenarioWorld) {
  const season = pastSeason(this.random, this.data.pastSeasons)
  this.data.pastSeasons.push(season)
  ingesta(this).run = await failedPass(this, await addIngested(this, { season }), eitherFailure(this))
})

Given('en la temporada en curso de mi club hay pasadas fallidas de dos competiciones', async function (this: ScenarioWorld) {
  for (let i = 0; i < 2; i++) await failedPass(this, await addIngested(this), eitherFailure(this))
})

Given('en la temporada en curso de mi club juegan dos equipos, uno de ellos en dos competiciones', async function (this: ScenarioWorld) {
  const first = await addIngested(this)
  await addSecondCompetition(this, first, competition(this.random, currentSeason(), first.team))
  await addIngested(this)
})

Given('en la temporada en curso de mi club juegan dos equipos de categorías distintas', async function (this: ScenarioWorld) {
  const { team } = await addIngested(this)
  // Que ninguna de las dos esté dentro de la otra: buscar «Benjamín» encuentra también «Prebenjamín».
  const words = (category: typeof team.category) => categoryLabels[category].toLowerCase()
  await addIngested(this, {
    accept: (other) => !words(other.category).includes(words(team.category)) && !words(team.category).includes(words(other.category)),
  })
})

Given('en la temporada en curso de mi club hay más de 20 pasadas, de dos competiciones intercaladas en el tiempo', async function (this: ScenarioWorld) {
  const both = [await addIngested(this), await addIngested(this)]
  for (let i = 0; ingesta(this).runs.length <= PER_PAGE; i++) await goodPass(this, both[i % 2]!)
  this.note(`${ingesta(this).runs.length} pasadas`)
})

Given(/^en la temporada en curso de mi club hay más de 20 pasadas fallidas(?: de una competición)?$/, { timeout: 30_000 }, async function (this: ScenarioWorld) {
  const playing = await addIngested(this)
  const count = PER_PAGE + this.random.int(1, 3)
  for (let i = 0; i < count; i++) await failedPass(this, playing, 'calendar')
  this.note(`${count} pasadas fallidas`)
})

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────────────────────

const table = (world: ScenarioWorld) => content(world).getByRole('table')
const filter = (world: ScenarioWorld, name: string) => content(world).getByRole('combobox', { name })
const runRow = (world: ScenarioWorld, run: TrackedRun) => table(world).locator(`tr[data-run="${run.id}"]`)
const rowsShown = (world: ScenarioWorld) => table(world).locator('tr[data-run]')
const shownIds = (world: ScenarioWorld) => rowsShown(world).evaluateAll((rows) => rows.map((r) => r.getAttribute('data-run')!))
const whenHeader = (world: ScenarioWorld) => table(world).getByRole('columnheader', { name: 'Cuándo' })
const pages = (world: ScenarioWorld) => content(world).getByRole('navigation', { name: 'Páginas' })
const detail = (world: ScenarioWorld) => content(world).getByRole('group', { name: 'Detalle de la pasada' })
// Lo que hay bajo un título del detalle: «El texto técnico», «Duración»…
const under = (world: ScenarioWorld, title: string) =>
  detail(world).locator('dt').filter({ hasText: title }).locator('xpath=following-sibling::dd[1]')

const oneSpace = (text: string) => text.replace(/\s+/g, ' ').trim()
const textOf = (cell: { innerText(): Promise<string> }) => async () => oneSpace(await cell.innerText())

type Column = 'Equipo y competición' | 'Qué' | 'Cómo acabó' | 'Motivo'
const columns: Column[] = ['Equipo y competición', 'Qué', 'Cómo acabó', 'Motivo']
// La primera celda es la flecha del detalle.
const cell = (world: ScenarioWorld, column: Column) => runRow(world, theRun(world)).getByRole('cell').nth(1 + columns.indexOf(column))

const stateWords: Record<string, string> = { Todas: 'todas', fallidas: 'fallidas' }

/** Abre Ingesta y espera a que tenga la tabla, o diga que no hay pasadas. */
async function openIngesta(world: ScenarioWorld, query = '') {
  await world.page.goto(world.clubUrl(`/ingesta${query}`))
  await table(world).or(content(world).getByText(/^No hay pasadas/)).first().waitFor()
}

for (const step of ['abro Ingesta', 'estoy en Ingesta']) {
  Given(step, async function (this: ScenarioWorld) {
    await openIngesta(this)
  })
}

for (const step of ['abro Ingesta con el estado "Todas"', 'estoy en Ingesta con el estado "Todas"']) {
  Given(step, async function (this: ScenarioWorld) {
    await openIngesta(this, `?estado=${stateWords.Todas}`)
  })
}

Given('estoy en la página 2 de Ingesta con el estado "Todas"', async function (this: ScenarioWorld) {
  await openIngesta(this, `?estado=${stateWords.Todas}&pagina=2`)
})

When('abro la dirección de Ingesta con el estado "fallidas", esa competición, el orden al revés y la página 2', async function (this: ScenarioWorld) {
  const id = this.data.competition!.id
  await openIngesta(this, `?estado=${stateWords.fallidas}&competicion=${id}&orden=cuando-inverso&pagina=2`)
})

Then('se abre Ingesta', async function (this: ScenarioWorld) {
  await this.check('la dirección', () => becomes(this.page, async () => new URL(this.page.url()).pathname, '/ingesta', 'el camino'))
  await this.check('el título', () => shows(this.page.getByRole('heading', { level: 1, name: 'Ingesta' }), 'el título «Ingesta»'))
})

When('elijo la temporada pasada en el selector de Ingesta', async function (this: ScenarioWorld) {
  await chooseSeason(this, lastPastSeason(this).label)
})

Then('Ingesta dice que no hay pasadas para revisar en esta temporada', async function (this: ScenarioWorld) {
  const text = 'No hay pasadas para revisar en esta temporada.'
  await this.check(`«${text}»`, () => shows(content(this).getByText(text, { exact: true }), `«${text}»`))
})

// ── Qué filas hay ────────────────────────────────────────────────────────────────────────────────────────────

const sorted = (ids: string[]) => [...ids].sort().join('\n')

/** Que la tabla tenga las filas de esas pasadas y ninguna más, en cualquier orden. */
async function hasOnly(world: ScenarioWorld, runs: TrackedRun[]) {
  // Los escenarios que miran qué filas hay las tienen todas en la primera página.
  if (runs.length === 0 || runs.length > PER_PAGE) throw new Error(`El escenario ha preparado ${runs.length} pasadas`)
  await world.check('las filas de Ingesta', () =>
    becomes(world.page, async () => sorted(await shownIds(world)), sorted(runs.map((run) => run.id)), 'la lista de pasadas'),
  )
}

async function hasRowsOf(world: ScenarioWorld, runs: TrackedRun[]) {
  if (runs.length === 0) throw new Error('El escenario no ha preparado ninguna pasada así')
  for (const run of runs) await world.check(`la fila de la pasada ${run.class}`, () => shows(runRow(world, run), `la fila de la pasada ${run.class}`))
}

Then('Ingesta tiene la fila de la pasada fallida y la de la pasada con avisos', async function (this: ScenarioWorld) {
  await hasRowsOf(this, runsThatAre(this, 'fallida'))
  await hasRowsOf(this, runsThatAre(this, 'con avisos'))
})

Then('Ingesta no tiene la fila de la pasada terminada bien', async function (this: ScenarioWorld) {
  for (const run of runsThatAre(this, 'terminada bien')) {
    await this.check(`la pasada ${run.kind}`, () => absent(runRow(this, run), `la fila de la pasada de ${run.kind} terminada bien`))
  }
})

Then('Ingesta tiene la fila de la pasada fallida de la temporada pasada', async function (this: ScenarioWorld) {
  await hasRowsOf(this, runsThatAre(this, 'fallida'))
})

const classesNamed: Record<string, RunClass[]> = {
  fallidas: ['fallida'],
  'con avisos': ['con avisos'],
  'terminadas bien': ['terminada bien'],
  pendientes: ['pendiente'],
  'fallidas, con avisos, terminadas bien y pendientes': ['fallida', 'con avisos', 'terminada bien', 'pendiente'],
}

Then(
  /^Ingesta tiene solo las filas de las pasadas (fallidas|con avisos|terminadas bien|pendientes|fallidas, con avisos, terminadas bien y pendientes)$/,
  async function (this: ScenarioWorld, which: string) {
    await hasOnly(this, runsThatAre(this, ...classesNamed[which]!))
  },
)

Then('Ingesta tiene solo las filas de las pasadas de esa competición', async function (this: ScenarioWorld) {
  await hasOnly(this, runsThatAre(this, 'fallida').filter((run) => run.playing.competition === ingesta(this).chosen))
})

// ── Los filtros ──────────────────────────────────────────────────────────────────────────────────────────────

async function pick(world: ScenarioWorld, name: string, option: string) {
  await filter(world, name).click()
  await world.page.getByRole('option', { name: option, exact: true }).click()
  // Hasta que la lista se ha cerrado del todo: a medio cerrar, axe la mediría.
  await world.page.getByRole('listbox').waitFor({ state: 'detached' })
}

When('elijo {string} en el filtro «Estado» de Ingesta', async function (this: ScenarioWorld, state: string) {
  await pick(this, 'Estado', state)
})

When('elijo una de las dos competiciones en el filtro «Competición» de Ingesta', async function (this: ScenarioWorld) {
  const chosen = this.random.pick(ingesta(this).playing).competition
  ingesta(this).chosen = chosen
  this.note(`elegida ${chosen.displayName}`)
  await pick(this, 'Competición', chosen.displayName)
})

async function filterSays(world: ScenarioWorld, name: string, expected: string) {
  await world.check(`el filtro «${name}»`, () => becomes(world.page, textOf(filter(world, name)), expected, `el filtro «${name}»`))
}

Then('el filtro «Estado» de Ingesta dice {string}', async function (this: ScenarioWorld, state: string) {
  await filterSays(this, 'Estado', state)
})

Then('el filtro «Competición» de Ingesta dice el nombre de esa competición', async function (this: ScenarioWorld) {
  await filterSays(this, 'Competición', this.data.competition!.displayName)
})

async function openCompetitionFilter(world: ScenarioWorld) {
  await filter(world, 'Competición').click()
  await world.page.getByRole('listbox').waitFor()
}

When('abro el filtro «Competición» de Ingesta', async function (this: ScenarioWorld) {
  await openCompetitionFilter(this)
})

Given('en Ingesta he abierto el filtro «Competición»', async function (this: ScenarioWorld) {
  await openIngesta(this)
  await openCompetitionFilter(this)
})

// Al acabar de mirarla: PrimeVue pone en la lista abierta dos marcas invisibles que devuelven el foco, y axe las da
// por fallo. No es algo que se vea ni donde nadie se quede: los demás escenarios también acaban con la lista cerrada.
async function closeCompetitionFilter(world: ScenarioWorld) {
  await world.page.keyboard.press('Escape')
  await world.page.getByRole('listbox').waitFor({ state: 'detached' })
}

When('escribo en su buscador la categoría de uno de los dos equipos', async function (this: ScenarioWorld) {
  const playing = this.random.pick(ingesta(this).playing)
  ingesta(this).chosen = playing.competition
  const text = categoryLabels[playing.team.category]
  this.note(`buscado «${text}»`)
  await this.page.getByLabel('Buscar una competición').fill(text)
})

// PrimeVue marca también como opción el nombre de cada grupo, que no se puede elegir: se deja fuera.
const offered = async (world: ScenarioWorld) =>
  (await world.page.getByRole('listbox').locator('[role="option"]:not(.p-select-option-group)').allInnerTexts()).map(oneSpace)
const names = (competitions: Competition[]) => competitions.map((plays) => plays.displayName)

Then('el filtro «Competición» ofrece "Todas" y las competiciones de la temporada en curso', async function (this: ScenarioWorld) {
  const expected = sorted(['Todas', ...names(ingesta(this).playing.map((playing) => playing.competition))])
  await this.check('las opciones', () => becomes(this.page, async () => sorted(await offered(this)), expected, 'la lista de opciones'))
})

Then('el filtro «Competición» ofrece solo la competición de ese equipo', async function (this: ScenarioWorld) {
  const expected = ingesta(this).chosen!.displayName
  await this.check('las opciones', () => becomes(this.page, async () => sorted(await offered(this)), expected, 'la lista de opciones'))
  await closeCompetitionFilter(this)
})

Then('en el filtro «Competición» cada competición va bajo el nombre de su equipo', async function (this: ScenarioWorld) {
  // La lista entera, de arriba abajo: el nombre de cada grupo y, detrás, sus opciones.
  const lines = await this.page.getByRole('listbox').locator('li').evaluateAll((items) =>
    items.map((li) => ({ group: li.classList.contains('p-select-option-group'), text: li.textContent!.replace(/\s+/g, ' ').trim() })))
  const groupOf = new Map<string, string>()
  let group = ''
  for (const line of lines) {
    if (line.group) group = line.text
    else groupOf.set(line.text, group)
  }
  for (const { team, competition: plays } of ingesta(this).playing) {
    await this.check(plays.displayName, async () => {
      const seen = groupOf.get(plays.displayName)
      if (seen !== team.name) throw new Error(`va bajo «${seen}», y se esperaba «${team.name}»`)
    })
  }
  await this.check('un solo grupo por equipo', async () => {
    const groups = lines.filter((line) => line.group).length
    if (groups !== 3) throw new Error(`hay ${groups} grupos, y se esperaban 3: el de «Todas» y los dos equipos`)
  })
  await closeCompetitionFilter(this)
})

// ── El orden y las páginas ───────────────────────────────────────────────────────────────────────────────────

/** El orden de toda la temporada: el de las pasadas que ha hecho el escenario, la última la primera. */
const newestFirst = (world: ScenarioWorld) => [...ingesta(world).runs].reverse()

async function pageHas(world: ScenarioWorld, runs: TrackedRun[]) {
  await world.check('las pasadas de la página, en su orden', () =>
    becomes(world.page, async () => (await shownIds(world)).join('\n'), runs.map((run) => run.id).join('\n'), 'la lista de pasadas'),
  )
}

async function pageIs(world: ScenarioWorld, page: number) {
  await world.check('la página', () =>
    becomes(world.page, async () => (await pages(world).locator('[aria-current="page"]').allInnerTexts()).map(oneSpace).join(), String(page), 'la página marcada'),
  )
}

Then('la página 1 de Ingesta tiene las 20 primeras pasadas del orden de toda la temporada, de la más nueva a la más antigua', async function (this: ScenarioWorld) {
  await pageHas(this, newestFirst(this).slice(0, PER_PAGE))
})

Then('la página 1 de Ingesta tiene las 20 últimas pasadas del orden de toda la temporada, de la más antigua a la más nueva', async function (this: ScenarioWorld) {
  await pageHas(this, ingesta(this).runs.slice(0, PER_PAGE))
})

Then('la página 2 de Ingesta tiene las pasadas que siguen a las 20 primeras del orden de toda la temporada, de la más nueva a la más antigua', async function (this: ScenarioWorld) {
  await pageHas(this, newestFirst(this).slice(PER_PAGE, 2 * PER_PAGE))
})

When('pulso la cabecera «Cuándo» de Ingesta', async function (this: ScenarioWorld) {
  await whenHeader(this).getByRole('button').click()
})

When('pulso el botón {string} de las páginas de Ingesta', async function (this: ScenarioWorld, page: string) {
  await pages(this).getByRole('button', { name: `Página ${page}`, exact: true }).click()
})

Then('la cabecera «Cuándo» de Ingesta lleva la flecha {string}', async function (this: ScenarioWorld, arrow: string) {
  await this.check('la flecha', () => contains(this.page, textOf(whenHeader(this)), arrow, 'la cabecera «Cuándo»'))
})

Then('las demás cabeceras de Ingesta no son botones de ordenar', async function (this: ScenarioWorld) {
  for (const column of columns) {
    const header = table(this).getByRole('columnheader', { name: column, exact: true })
    await this.check(`la cabecera «${column}»`, () => shows(header, `la cabecera «${column}»`))
    await this.check(`«${column}», sin botón`, () => absent(header.getByRole('button'), `un botón en la cabecera «${column}»`))
  }
})

Then('Ingesta dice cuántas pasadas hay y que está en la página 1 de 2', async function (this: ScenarioWorld) {
  const text = `${ingesta(this).runs.length} pasadas · página 1 de 2`
  await this.check(`«${text}»`, () => shows(content(this).getByText(text, { exact: true }), `«${text}»`))
})

Then('Ingesta está en la página {int}', async function (this: ScenarioWorld, page: number) {
  await pageIs(this, page)
})

// ── La fila ──────────────────────────────────────────────────────────────────────────────────────────────────

Then('la fila de la pasada tiene en «Cuándo» el día y la hora en que empezó, en hora de Madrid', async function (this: ScenarioWorld) {
  await this.check('«Cuándo»', () =>
    becomes(this.page, textOf(runRow(this, theRun(this)).getByRole('rowheader')), inMadrid(theRun(this).startedAt), '«Cuándo»'),
  )
})

async function cellSays(world: ScenarioWorld, column: Column, expected: string) {
  await world.check(`«${column}»`, () => becomes(world.page, textOf(cell(world, column)), expected, `«${column}»`))
}

Then('la fila de la pasada tiene en «Equipo y competición» el nombre del equipo y el de la competición', async function (this: ScenarioWorld) {
  const { team, competition: plays } = theRun(this).playing
  await cellSays(this, 'Equipo y competición', `${team.name} ${plays.displayName}`)
})

Then('la fila de la pasada tiene en «Qué» su clase', async function (this: ScenarioWorld) {
  await cellSays(this, 'Qué', kindLabels[theRun(this).kind])
})

Then('la fila de la pasada dice {string} en «Cómo acabó»', async function (this: ScenarioWorld, how: string) {
  await cellSays(this, 'Cómo acabó', how)
})

Then('la fila de la pasada tiene «Motivo» vacío', async function (this: ScenarioWorld) {
  await cellSays(this, 'Motivo', '')
})

const reasonHas = (world: ScenarioWorld, text: string) =>
  world.check(`«${text}» en «Motivo»`, () => contains(world.page, textOf(cell(world, 'Motivo')), text, '«Motivo»'))

Then('la fila de la pasada tiene en «Motivo» la frase de su error en la tabla de mensajes', async function (this: ScenarioWorld) {
  await reasonHas(this, (await messageOf(theRun(this))).message)
})

Then('la fila de la pasada tiene en «Motivo» la frase de su aviso en la tabla de mensajes, con {string}', async function (this: ScenarioWorld, times: string) {
  await reasonHas(this, `${(await messageOf(theRun(this))).message} (${times} veces)`)
})

Then(/^la fila de la pasada tiene en «Motivo» el qué hacer de su (?:error|aviso) en la tabla de mensajes$/, async function (this: ScenarioWorld) {
  await reasonHas(this, (await messageOf(theRun(this))).advice)
})

// ── El detalle ───────────────────────────────────────────────────────────────────────────────────────────────

async function openDetail(world: ScenarioWorld) {
  await runRow(world, theRun(world)).click()
}

When('pincho la fila de la pasada', async function (this: ScenarioWorld) {
  await openDetail(this)
})

Given('en Ingesta he pinchado la fila de la pasada', async function (this: ScenarioWorld) {
  await openIngesta(this)
  await openDetail(this)
  await detail(this).waitFor()
})

Then('el detalle de la pasada tiene «El texto técnico» con el error que guardó la ingesta', async function (this: ScenarioWorld) {
  await this.check('el texto técnico', () =>
    becomes(this.page, textOf(under(this, 'El texto técnico')), oneSpace(theRun(this).error!), '«El texto técnico»'),
  )
})

Then('el detalle de la pasada tiene «Duración» con lo que tardó y cuándo acabó', async function (this: ScenarioWorld) {
  const { startedAt, finishedAt } = theRun(this)
  // El servidor manda las horas sin las décimas: la web cuenta segundos enteros. Aquí ninguna llega al minuto.
  const seconds = Math.floor(finishedAt!.getTime() / 1000) - Math.floor(startedAt.getTime() / 1000)
  const expected = `${seconds === 0 ? 'Menos de 1 s' : `${seconds} s`} (acabó ${inMadrid(finishedAt!)})`
  await this.check('la duración', () => becomes(this.page, textOf(under(this, 'Duración')), expected, '«Duración»'))
})

Then('el detalle de la pasada dice en «Qué escribió» que no escribió nada', async function (this: ScenarioWorld) {
  await this.check('qué escribió', () =>
    becomes(this.page, textOf(under(this, 'Qué escribió')), 'Nada: una pasada que falla no deja nada a medias', '«Qué escribió»'),
  )
})

Then('el detalle de la pasada dice en «Qué escribió» cuántas jornadas, partidos, equipos y clubes rivales dio de alta', async function (this: ScenarioWorld) {
  const { competition: plays } = theRun(this).playing
  const matches = plays.schedule!.reduce((sum, round) => sum + round.matches.length, 0)
  // Los rivales son de clubes distintos (invented.ts), así que hay tantos clubes como equipos.
  const rivals = plays.teams.length - 1
  for (const text of [
    `${plays.schedule!.length} jornadas dadas de alta`,
    `${matches} partidos dados de alta`,
    `${rivals} equipos dados de alta`,
    `${rivals} clubes rivales dados de alta`,
  ]) {
    await this.check(`«${text}»`, () => shows(under(this, 'Qué escribió').getByText(text, { exact: true }), `«${text}»`))
  }
})

const signalled = (world: ScenarioWorld) => under(world, 'Lo que dejó señalado')

Then('el detalle de la pasada tiene bajo {string} la frase de su aviso en la tabla de mensajes, con {string}', async function (this: ScenarioWorld, block: string, times: string) {
  const text = `${(await messageOf(theRun(this))).message} (${times} veces)`
  await this.check(`«${block}»`, () => shows(signalled(this).getByText(block, { exact: true }), `«${block}»`))
  await this.check(`«${text}»`, () =>
    shows(signalled(this).locator('p', { hasText: block }).locator('xpath=following-sibling::details[1]/summary').getByText(text, { exact: true }),
      `«${text}» debajo de «${block}»`),
  )
})

Then('el grupo del aviso, desplegado, tiene el código de cada una de las dos actas', async function (this: ScenarioWorld) {
  await signalled(this).locator('summary').click()
  for (const code of ingesta(this).unreadable) {
    await this.check(`el acta ${code}`, () => shows(signalled(this).getByRole('listitem').filter({ hasText: code }), `el acta ${code}`))
  }
})

Then('el detalle de la pasada no tiene {string}', async function (this: ScenarioWorld, text: string) {
  await detail(this).waitFor()
  await this.check(`«${text}»`, () => absent(detail(this).getByText(text), `«${text}»`))
})

Then('el detalle de la pasada tiene plegado {string}, con cuántos partidos sin fecha', async function (this: ScenarioWorld, block: string) {
  const { message } = await messageOf(theRun(this))
  const text = `${block} (${ingesta(this).undated})`
  await this.check(`«${text}»`, () => shows(signalled(this).getByText(text, { exact: true }), `«${text}»`))
  await this.check('plegado', async () => {
    const reason = signalled(this).getByText(message)
    if ((await reason.count()) !== 1) throw new Error(`«${message}» sale ${await reason.count()} veces, y se esperaba una`)
    if (await reason.isVisible()) throw new Error(`se ve «${message}» sin desplegar`)
  })
})

// ── Copiar ───────────────────────────────────────────────────────────────────────────────────────────────────

When('pulso el botón {string} del detalle de la pasada', async function (this: ScenarioWorld, name: string) {
  // El permiso del portapapeles, que en un navegador de verdad se da al pinchar y aquí no lo da nadie.
  await this.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(this.page.url()).origin })
  await detail(this).getByRole('button', { name, exact: true }).click()
})

async function clipboardHas(world: ScenarioWorld, texts: string[]) {
  for (const text of texts) {
    await world.check(`«${text}»`, () => contains(world.page, () => world.page.evaluate(() => navigator.clipboard.readText()), text, 'el portapapeles'))
  }
}

Then('el portapapeles tiene el identificador de la pasada, su equipo, su competición y su clase', async function (this: ScenarioWorld) {
  const { id, kind, playing } = theRun(this)
  await clipboardHas(this, [
    `Pasada de la ingesta ${id}`, `Equipo: ${playing.team.name}\n`, `Competición: ${playing.competition.displayName}\n`, `Qué: ${kindLabels[kind]}\n`,
  ])
})

Then('el portapapeles tiene la frase del aviso y el código de cada una de las dos actas', async function (this: ScenarioWorld) {
  await clipboardHas(this, [(await messageOf(theRun(this))).message, ...ingesta(this).unreadable])
})

// ── Desde la portada y la ficha del equipo ───────────────────────────────────────────────────────────────────

When('pulso {string} en la fila del equipo en la portada', async function (this: ScenarioWorld, state: string) {
  await row(this, theTeam(this).name).getByRole('link', { name: state, exact: true }).click()
})

When('pulso {string} en la ficha del equipo', async function (this: ScenarioWorld, state: string) {
  await content(this).getByRole('link', { name: state, exact: true }).click()
})

Then('se abre Ingesta con el estado {string} y la competición del equipo elegida', async function (this: ScenarioWorld, state: string) {
  await this.check('el título', () => shows(this.page.getByRole('heading', { level: 1, name: 'Ingesta' }), 'el título «Ingesta»'))
  await filterSays(this, 'Estado', state)
  await filterSays(this, 'Competición', this.data.competition!.displayName)
})
