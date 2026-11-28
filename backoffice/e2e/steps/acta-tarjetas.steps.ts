// Las tarjetas del acta (plan R7, decisión 5e; R7.3 P5 y P6; D-45, D-46, D-136, D-137). Las tarjetas de antes de cada
// escenario, por la API (`createCard`); las de la Federación, con la ingesta. Lo guardado se lee por la API
// (`listCards`).
import { Given, Then, When } from '@cucumber/cucumber'
import { addCard, cardsOf, type ActaMatch, type Card } from '../support/acta.ts'
import { absent, becomes, contains, shows, SHORT_WAIT_MS } from '../support/look.ts'
import { shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addLoadedMatch, openActa, theMatch } from './acta.steps.ts'
import { listsClosed, optionOf } from './acta-goles.steps.ts'
import { ensureLineup, lineupOrder, ownTeamId } from './acta-shared.ts'

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────────────────────

const cardsTable = (world: ScenarioWorld) => world.page.getByRole('table', { name: 'Tarjetas' })
const cardRows = (world: ScenarioWorld) => cardsTable(world).locator('tbody tr')
const cardRow = (world: ScenarioWorld, id: string) => world.page.locator(`tr[data-card="${id}"]`)
const form = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: /^(Añadir una tarjeta|Corregir la tarjeta)$/ })
const playerCombo = (world: ScenarioWorld) => form(world).getByRole('combobox', { name: /^Jugador/ })

/** Las celdas de una fila: minuto, jugador, tarjeta y comentario. */
async function cellsOf(world: ScenarioWorld, id: string) {
  const cells = (await cardRow(world, id).getByRole('cell').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
  return { minute: cells[0]!, player: cells[1]!, card: cells[2]!, comment: cells[3]! }
}

type Kind = 'Amarilla' | 'Roja directa' | 'Segunda amarilla'
const asStored: Record<Kind, { type: 'amarilla' | 'roja'; isSecondYellow: boolean }> = {
  Amarilla: { type: 'amarilla', isSecondYellow: false },
  'Roja directa': { type: 'roja', isSecondYellow: false },
  'Segunda amarilla': { type: 'roja', isSecondYellow: true },
}

interface Filled {
  player?: ScenarioPlayer
  kind?: Kind
  minute?: number
  comment?: string
  cards?: string[]
  removed?: string
  kept?: string
  clubCard?: string
}
const filled = (world: ScenarioWorld) => (world.data.acta.filled ??= {}) as Filled

async function saved(world: ScenarioWorld) {
  await world.page.getByText('Guardado', { exact: true }).first().waitFor({ timeout: SHORT_WAIT_MS })
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

async function clubCard(world: ScenarioWorld, player: ScenarioPlayer, kind: Kind, fields: Record<string, unknown> = {}): Promise<Card> {
  const card = await addCard(world.club, { playerId: player.id, matchId: theMatch(world).id, teamId: ownTeamId(world), ...asStored[kind], ...fields })
  world.data.acta.cardId = card.id
  world.data.acta.player = player
  return card
}

Given(/^en el partido jugado sin acta hay apuntada una tarjeta «(Amarilla|Roja directa|Segunda amarilla)»(?: a un jugador)?$/, async function (this: ScenarioWorld, kind: Kind) {
  const [player] = await ensureLineup(this, 2)
  await clubCard(this, player!, kind)
})

Given('en el partido jugado sin acta hay apuntada una tarjeta con minuto', async function (this: ScenarioWorld) {
  const [player] = await ensureLineup(this, 2)
  filled(this).minute = 41
  await clubCard(this, player!, 'Amarilla', { minute: 41 })
})

Given('en el partido jugado sin acta hay apuntadas dos tarjetas', async function (this: ScenarioWorld) {
  const [a, b] = await ensureLineup(this, 2)
  const first = await clubCard(this, a!, 'Amarilla', { minute: 15 })
  const second = await clubCard(this, b!, 'Amarilla', { minute: 75 })
  filled(this).cards = [first.id, second.id]
})

/** Con el acta cargada: una amarilla de la Federación a un titular del club. */
function federationCard(world: ScenarioWorld, match: ActaMatch) {
  const report = world.data.acta.report!
  const starter = report.players.find((p) => p.side === match.side && p.starter)!
  report.cards.push({ side: match.side, player: starter.player, minute: 33, type: 'amarilla' })
}

async function rememberFederationCard(world: ScenarioWorld) {
  const card = (await cardsOf(world.club, theMatch(world).id)).find((c) => c.fromReport)
  if (!card) throw new Error('La carga no trajo la tarjeta')
  world.data.acta.cardId = card.id
}

Given('el equipo tiene un partido con el acta cargada, con una tarjeta', async function (this: ScenarioWorld) {
  await addLoadedMatch(this, (match) => federationCard(this, match))
  await rememberFederationCard(this)
})

Given('el equipo tiene un partido con el acta cargada, y una tarjeta que apuntó el club y que el acta no traía', async function (this: ScenarioWorld) {
  let clubCardId = ''
  await addLoadedMatch(this, async (match) => {
    federationCard(this, match)
    // Antes de la carga, a otro jugador: la carga no la da por suya.
    const other = this.data.acta.lineup![this.data.acta.lineup!.length - 1]!.player
    clubCardId = (await addCard(this.club, { playerId: other.id, matchId: match.id, teamId: ownTeamId(this), type: 'amarilla', minute: 80 })).id
  })
  await rememberFederationCard(this)
  filled(this).clubCard = clubCardId
})

async function openNewCard(world: ScenarioWorld) {
  if (!world.page.url().includes('/partidos/')) await openActa(world, theMatch(world))
  await world.page.getByRole('button', { name: '+ Añadir tarjeta' }).click()
  await form(world).waitFor()
}

async function openCard(world: ScenarioWorld, id: string) {
  if (!world.page.url().includes('/partidos/')) await openActa(world, theMatch(world))
  await cardRow(world, id).getByRole('button', { name: /^Corregir, / }).click()
  await form(world).waitFor()
}

async function choosePlayer(world: ScenarioWorld, player: ScenarioPlayer) {
  await playerCombo(world).click()
  await world.page.getByRole('option', { name: optionOf(player), exact: true }).click()
  await listsClosed(world)
}

async function chooseKind(world: ScenarioWorld, kind: Kind) {
  await form(world).getByRole('radio', { name: kind, exact: true }).check()
}

/** Elige un jugador y una tarjeta al azar (la amarilla o la roja directa: no chocan con nada). */
async function pickPlayerAndKind(world: ScenarioWorld) {
  const lineup = await ensureLineup(world, 2)
  const f = filled(world)
  f.player = world.random.pick(lineup)
  f.kind = world.random.pick<Kind>(['Amarilla', 'Roja directa'])
  await choosePlayer(world, f.player)
  await chooseKind(world, f.kind)
}

Given(/^en el formulario de una tarjeta nueva del acta he elegido (?:solo )?el jugador y la tarjeta$/, async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  this.data.acta.cardsBefore = await cardsOf(this.club, theMatch(this).id)
  await openNewCard(this)
  await pickPlayerAndKind(this)
})

Given(/^en el formulario de una tarjeta nueva del acta he elegido el jugador y la tarjeta, y rellenado solo (el minuto|el comentario)$/, async function (this: ScenarioWorld, what: string) {
  await ensureLineup(this, 2)
  await openNewCard(this)
  await pickPlayerAndKind(this)
  await fillOne(this, what)
})

async function fillOne(world: ScenarioWorld, what: string) {
  const f = filled(world)
  if (what === 'el minuto') {
    f.minute = world.random.int(1, 90)
    await form(world).getByRole('textbox', { name: 'Minuto' }).fill(String(f.minute))
  } else {
    f.comment = `Comentario ${world.random.int(100, 999)}`
    await form(world).getByRole('textbox', { name: 'Comentarios' }).fill(f.comment)
  }
}

Given('en el formulario de una tarjeta nueva del acta he rellenado todos los datos', async function (this: ScenarioWorld) {
  await ensureLineup(this, 2)
  await openNewCard(this)
  await pickPlayerAndKind(this)
  await fillOne(this, 'el minuto')
  await fillOne(this, 'el comentario')
})

Given(/^en el formulario de una tarjeta nueva del acta he elegido al mismo jugador y la tarjeta «(Amarilla|Segunda amarilla)»$/, async function (this: ScenarioWorld, kind: Kind) {
  this.data.acta.cardsBefore = await cardsOf(this.club, theMatch(this).id)
  await openNewCard(this)
  await choosePlayer(this, this.data.acta.player!)
  await chooseKind(this, kind)
})

Given('en el formulario de esa tarjeta he cambiado el minuto', async function (this: ScenarioWorld) {
  await openCard(this, this.data.acta.cardId!)
  filled(this).minute = 70 + this.random.int(1, 20)
  await form(this).getByRole('textbox', { name: 'Minuto' }).fill(String(filled(this).minute))
})

Given('en el formulario de esa tarjeta de la Federación he escrito un comentario', async function (this: ScenarioWorld) {
  await openActa(this, theMatch(this))
  await openCard(this, this.data.acta.cardId!)
  filled(this).comment = `Comentario ${this.random.int(100, 999)}`
  await form(this).getByRole('textbox', { name: 'Comentarios' }).fill(filled(this).comment!)
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When('abro el formulario de una tarjeta nueva del acta', async function (this: ScenarioWorld) {
  await openNewCard(this)
})

When('abro el formulario de esa tarjeta de la Federación', async function (this: ScenarioWorld) {
  await openActa(this, theMatch(this))
  await openCard(this, this.data.acta.cardId!)
})

When('pulso "Guardar" en el formulario de la tarjeta', async function (this: ScenarioWorld) {
  this.data.acta.cardsBefore ??= await cardsOf(this.club, theMatch(this).id)
  await form(this).getByRole('button', { name: 'Guardar' }).click()
  // Guardado, o el motivo arriba del formulario: lo que llegue antes.
  await Promise.race([
    saved(this),
    form(this).getByRole('alert').first().waitFor({ timeout: SHORT_WAIT_MS }),
  ]).catch(() => undefined)
})

When('pulso "Cancelar" en el formulario de la tarjeta', async function (this: ScenarioWorld) {
  this.data.acta.cardsBefore ??= await cardsOf(this.club, theMatch(this).id)
  await form(this).getByRole('button', { name: 'Cancelar' }).click()
  await form(this).waitFor({ state: 'detached' })
})

When('pulso el icono "Borrar" de una de las tarjetas', async function (this: ScenarioWorld) {
  const [first, second] = filled(this).cards!
  const removed = this.random.pick([first!, second!])
  filled(this).removed = removed
  filled(this).kept = removed === first ? second : first
  await cardRow(this, removed).getByRole('button', { name: /^Borrar, / }).click()
  await this.page.getByText('Borrado', { exact: true }).first().waitFor({ timeout: SHORT_WAIT_MS })
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

async function newCard(world: ScenarioWorld): Promise<Card> {
  const before = new Set((world.data.acta.cardsBefore ?? []).map((c) => c.id))
  const deadline = Date.now() + SHORT_WAIT_MS
  for (;;) {
    const fresh = (await cardsOf(world.club, theMatch(world).id)).filter((c) => !before.has(c.id))
    if (fresh.length === 1) return fresh[0]!
    if (Date.now() > deadline) throw new Error(`hay ${fresh.length} tarjetas nuevas, y se esperaba una`)
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}

async function storedIs(world: ScenarioWorld, card: Card, expected: Partial<Card>) {
  for (const [field, value] of Object.entries(expected)) {
    await world.check(`la tarjeta guardada, ${field}`, async () => {
      const seen = (card as unknown as Record<string, unknown>)[field] ?? null
      if (seen !== value) throw new Error(`es ${JSON.stringify(seen)}, y se esperaba ${JSON.stringify(value)}`)
    })
  }
}

const theCardId = (world: ScenarioWorld) => world.data.acta.cardId!

Then('la fila de la tarjeta tiene el minuto, el jugador y la tarjeta apuntados', async function (this: ScenarioWorld) {
  const cells = await cellsOf(this, theCardId(this))
  await this.check('el minuto', async () => {
    if (cells.minute !== "41'") throw new Error(`es «${cells.minute}»`)
  })
  await this.check('el jugador', async () => {
    if (cells.player !== shownName(this.data.acta.player!.fullName)) throw new Error(`es «${cells.player}»`)
  })
  await this.check('la tarjeta', async () => {
    if (cells.card !== 'Amarilla') throw new Error(`es «${cells.card}»`)
  })
})

Then(
  /^la fila de la tarjeta dice "(Amarilla|Roja directa|Segunda amarilla)" con (una cartulina amarilla|una cartulina roja|dos cartulinas amarillas) de icono$/,
  async function (this: ScenarioWorld, kind: string, icon: string) {
    const row = cardRow(this, theCardId(this))
    await this.check('el nombre', () => becomes(this.page, async () => (await cellsOf(this, theCardId(this))).card, kind, 'la tarjeta'))
    const expected = icon === 'una cartulina roja' ? ['roja'] : icon === 'una cartulina amarilla' ? ['amarilla'] : ['amarilla', 'amarilla']
    await this.check('el icono', async () => {
      const marks = await row.locator('.cartulina').evaluateAll((all) => all.map((el) => (el.classList.contains('roja') ? 'roja' : 'amarilla')))
      if (JSON.stringify(marks) !== JSON.stringify(expected)) throw new Error(`son ${JSON.stringify(marks)}`)
    })
  },
)

Then('la tabla de tarjetas tiene una tarjeta más, con el jugador y la tarjeta elegidos y sin minuto', async function (this: ScenarioWorld) {
  const card = await newCard(this)
  await cardRow(this, card.id).waitFor({ timeout: SHORT_WAIT_MS })
  const cells = await cellsOf(this, card.id)
  const f = filled(this)
  await this.check('el jugador', async () => {
    if (cells.player !== shownName(f.player!.fullName)) throw new Error(`es «${cells.player}»`)
  })
  await this.check('la tarjeta', async () => {
    if (cells.card !== f.kind) throw new Error(`es «${cells.card}»`)
  })
  await this.check('sin minuto', async () => {
    if (cells.minute !== '—') throw new Error(`es «${cells.minute}»`)
  })
})

/** Lo que el servidor guarda de lo elegido. */
function storedFields(world: ScenarioWorld): Partial<Card> {
  const f = filled(world)
  return { playerId: f.player!.id, teamId: ownTeamId(world), ...asStored[f.kind!], minute: f.minute ?? null, comment: f.comment ?? null }
}

Then('las tarjetas apuntadas tienen esa tarjeta, sin minuto ni comentario', async function (this: ScenarioWorld) {
  await storedIs(this, await newCard(this), storedFields(this))
})

Then(/^las tarjetas apuntadas tienen la tarjeta nueva con (?:el minuto|el comentario|todos los datos) que rellené$/, async function (this: ScenarioWorld) {
  await storedIs(this, await newCard(this), storedFields(this))
})

Then('la fila de la tarjeta nueva tiene el minuto, el jugador y la tarjeta que rellené', async function (this: ScenarioWorld) {
  const card = await newCard(this)
  await cardRow(this, card.id).waitFor({ timeout: SHORT_WAIT_MS })
  const cells = await cellsOf(this, card.id)
  const f = filled(this)
  for (const [what, seen, expected] of [
    ['el minuto', cells.minute, `${f.minute}'`],
    ['el jugador', cells.player, shownName(f.player!.fullName)],
    ['la tarjeta', cells.card, f.kind!],
  ] as const) {
    await this.check(what, async () => {
      if (seen !== expected) throw new Error(`es «${seen}», y se esperaba «${expected}»`)
    })
  }
})

Then(
  /^el formulario de la tarjeta dice que (el jugador ya tiene esa tarjeta en el partido|hay que borrar antes la amarilla, que queda dentro de la roja)$/,
  async function (this: ScenarioWorld, why: string) {
    const text =
      why === 'el jugador ya tiene esa tarjeta en el partido'
        ? 'Ese jugador ya tiene una tarjeta de ese tipo en este partido.'
        : 'Ese jugador tiene una amarilla suelta en este partido: bórrala antes, que queda dentro de la roja por segunda amarilla.'
    await this.check('el motivo', () => shows(form(this).getByText(text), `«${text}»`))
  },
)

Then(/^(la tabla de tarjetas tiene las mismas tarjetas que antes|las tarjetas apuntadas son las mismas que antes)$/, async function (this: ScenarioWorld, which: string) {
  const before = (this.data.acta.cardsBefore ?? []).map((c) => c.id).sort()
  if (which.startsWith('la tabla')) {
    await this.check('la tabla', () => becomes(this.page, () => cardRows(this).count(), before.length, 'sus filas'))
    return
  }
  await this.check('las tarjetas', async () => {
    const now = (await cardsOf(this.club, theMatch(this).id)).map((c) => c.id).sort()
    if (JSON.stringify(now) !== JSON.stringify(before)) throw new Error(`son ${now.length}, y antes ${before.length}`)
  })
})

Then('la lista del jugador tiene a todos los de la convocatoria, en su orden, también los no convocados y el refuerzo', async function (this: ScenarioWorld) {
  const expected = (await lineupOrder(this)).map((p) => optionOf(p))
  await this.check('la lista', async () => {
    await playerCombo(this).click()
    await this.page.getByRole('option').first().waitFor()
    const seen = (await this.page.getByRole('option').allInnerTexts()).map((t) => t.trim())
    await this.page.keyboard.press('Escape')
    await listsClosed(this)
    if (JSON.stringify(seen) !== JSON.stringify(expected)) throw new Error(`es ${JSON.stringify(seen)}, y se esperaba ${JSON.stringify(expected)}`)
  })
})

Then('la fila de la tarjeta tiene el minuto nuevo', async function (this: ScenarioWorld) {
  await this.check('el minuto', () => becomes(this.page, async () => (await cellsOf(this, theCardId(this))).minute, `${filled(this).minute}'`, 'el minuto'))
})

async function storedCard(world: ScenarioWorld): Promise<Card> {
  const card = (await cardsOf(world.club, theMatch(world).id)).find((c) => c.id === theCardId(world))
  if (!card) throw new Error('La tarjeta ya no está')
  return card
}

Then('las tarjetas apuntadas tienen la tarjeta con el minuto nuevo', async function (this: ScenarioWorld) {
  await storedIs(this, await storedCard(this), { minute: filled(this).minute! })
})

Then('la tabla de tarjetas no tiene esa tarjeta', async function (this: ScenarioWorld) {
  await this.check('la tarjeta borrada', () => becomes(this.page, () => cardRow(this, filled(this).removed!).count(), 0, 'sus filas'))
})

Then('las tarjetas apuntadas tienen solo la otra tarjeta', async function (this: ScenarioWorld) {
  await this.check('las tarjetas', async () => {
    const now = (await cardsOf(this.club, theMatch(this).id)).map((c) => c.id)
    if (JSON.stringify(now) !== JSON.stringify([filled(this).kept])) throw new Error(`son ${JSON.stringify(now)}`)
  })
})

Then('el jugador, el minuto y la tarjeta del formulario están bloqueados', async function (this: ScenarioWorld) {
  await this.check('el jugador', async () => {
    if ((await playerCombo(this).getAttribute('aria-disabled')) !== 'true') throw new Error('se puede cambiar')
  })
  await this.check('el minuto', async () => {
    if (!(await form(this).getByRole('textbox', { name: 'Minuto' }).isDisabled())) throw new Error('se puede cambiar')
  })
  await this.check('la tarjeta', async () => {
    for (const radio of await form(this).getByRole('radio').all()) if (!(await radio.isDisabled())) throw new Error('se puede cambiar')
  })
})

Then('el comentario del formulario está sin bloquear', async function (this: ScenarioWorld) {
  await this.check('el comentario', async () => {
    if (await form(this).getByRole('textbox', { name: 'Comentarios' }).isDisabled()) throw new Error('está bloqueado')
  })
})

Then('las tarjetas apuntadas tienen la tarjeta con ese comentario y con el jugador, el minuto y la tarjeta de la Federación', async function (this: ScenarioWorld) {
  const line = this.data.acta.report!.cards[0]!
  const player = this.data.acta.lineup!.find((l) => l.federation.code === line.player.code)!.player
  await storedIs(this, await storedCard(this), {
    comment: filled(this).comment!,
    playerId: player.id,
    minute: line.minute!,
    type: 'amarilla',
    isSecondYellow: false,
    fromReport: true,
  })
})

Then('la sección de tarjetas no tiene el botón "+ Añadir tarjeta"', async function (this: ScenarioWorld) {
  await this.check('«+ Añadir tarjeta»', () => absent(this.page.getByRole('button', { name: '+ Añadir tarjeta' }), '«+ Añadir tarjeta»'))
})

Then('ninguna tarjeta de la Federación tiene el icono "Borrar"', async function (this: ScenarioWorld) {
  const cards = (await cardsOf(this.club, theMatch(this).id)).filter((c) => c.fromReport)
  for (const card of cards) await this.check(`la tarjeta ${card.minute}'`, () => absent(cardRow(this, card.id).getByRole('button', { name: /^Borrar, / }), '«Borrar»'))
})

Then('la tarjeta que apuntó el club tiene el icono "Borrar"', async function (this: ScenarioWorld) {
  await this.check('«Borrar»', () => shows(cardRow(this, filled(this).clubCard!).getByRole('button', { name: /^Borrar, / }), '«Borrar»'))
})

export { contains }
