// El aviso de sanción y «Apuntar sanción», en el acta y en la ficha del jugador (plan R10, decisiones 9 a 14; D-10,
// D-45, D-51, D-154, D-155, DW-28, DW-44). Las tarjetas, los tramos y las sanciones ya apuntadas, por la API
// (`createCard`, `replaceSanctionBrackets`, `createAbsence`); lo guardado se lee también por la API (`listAbsences`).
// Lo esperado, de los partidos inventados del equipo.
import { Given, Then, When } from '@cucumber/cucumber'
import { addCard, type ActaMatch, type Card } from '../support/acta.ts'
import { expectApi } from '../support/club-api.ts'
import { matchDay, rivalName } from '../support/expected.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { openActa } from './acta.steps.ts'
import { ownMatches, teamThatPlayed } from './estadisticas.steps.ts'
import { thePlayer } from './plantilla-cifras.steps.ts'
import { theCompetition } from './ficha.steps.ts'
import { theTeam } from './portada.steps.ts'

// ── Lo que el escenario prepara ──────────────────────────────────────────────────────────────────────────────

interface Notes {
  // La tarjeta del aviso y su partido; la de antes, si hay dos.
  card?: Card
  match?: ActaMatch
  firstCard?: Card
  firstMatch?: ActaMatch
  // Con qué amarilla llega al umbral.
  yellowNumber?: number
  // La sanción ya apuntada.
  absenceId?: string
}

const notesOf = new WeakMap<ScenarioWorld, Notes>()
const notes = (world: ScenarioWorld): Notes => {
  let found = notesOf.get(world)
  if (!found) notesOf.set(world, (found = {}))
  return found
}

interface Absence {
  id: string
  type: string
  startDate: string
  expectedReturnDate: string | null
  actualReturnDate: string | null
  cardId: string | null
}

const ownTeamId = (world: ScenarioWorld) => theTeam(world).id!

/** El día de un partido inventado, como el servidor: `2026-11-07`. */
const dayOf = (match: ActaMatch) => match.round.date.toISOString().slice(0, 10)
const dayAfter = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}
/** «07/11/2026», como el campo de fecha del formulario. */
const inField = (day: string) => day.split('-').reverse().join('/')

type Kind = 'amarilla' | 'roja directa' | 'doble amarilla'
const asCard: Record<Kind, Record<string, unknown>> = {
  amarilla: { type: 'amarilla' },
  'roja directa': { type: 'roja', isSecondYellow: false },
  'doble amarilla': { type: 'roja', isSecondYellow: true },
}

async function card(world: ScenarioWorld, match: ActaMatch, kind: Kind, minute = world.random.int(1, 90)): Promise<Card> {
  const player = await thePlayer(world)
  return addCard(world.club, { playerId: player.id, matchId: match.id, teamId: ownTeamId(world), minute, ...asCard[kind] })
}

/** Unas amarillas, una por partido desde el primero; devuelve el partido de la última. */
async function yellowsFromStart(world: ScenarioWorld, count: number): Promise<{ match: ActaMatch; card: Card } | undefined> {
  const matches = await ownMatches(world)
  if (count > matches.length) throw new Error(`El equipo tiene ${matches.length} partidos, y hacen falta ${count} amarillas`)
  let last: { match: ActaMatch; card: Card } | undefined
  for (const match of matches.slice(0, count)) last = { match, card: await card(world, match, 'amarilla') }
  return last
}

async function firstBracketEnd(world: ScenarioWorld): Promise<number> {
  const brackets = await expectApi<{ yellowTo: number }[]>(world.club, 'GET', `/sanction-brackets?competitionId=${theCompetition(world).id}`, undefined, 200)
  return brackets[0]!.yellowTo
}

function remember(world: ScenarioWorld, match: ActaMatch, found: Card) {
  Object.assign(notes(world), { match, card: found })
  world.data.match = match
}

/** Un partido con al menos `after` partidos del equipo detrás (para la vuelta prevista). */
async function matchWithRoom(world: ScenarioWorld, after = 1, from = 0): Promise<ActaMatch> {
  const matches = await ownMatches(world)
  return world.random.pick(matches.slice(from, matches.length - after))
}

async function addSanction(world: ScenarioWorld, match: ActaMatch, cardId: string | null): Promise<string> {
  const player = await thePlayer(world)
  const body = { playerId: player.id, type: 'sancion', startDate: dayAfter(dayOf(match)), expectedReturnDate: null, actualReturnDate: null, comment: null, cardId }
  return (await expectApi<{ id: string }>(world.club, 'POST', '/absences', body, 201)).id
}

const absencesOf = async (world: ScenarioWorld) =>
  expectApi<Absence[]>(world.club, 'GET', `/absences?playerId=${(await thePlayer(world)).id}`, undefined, 200)

// ── Lo que se da ─────────────────────────────────────────────────────────────────────────────────────────────

Given('la competición del equipo tiene tramos de sanción, el último de ellos de 3 a 4', async function (this: ScenarioWorld) {
  await teamThatPlayed(this, true)
  // 0-2 y 3-4: pasado el último, cada 2, a la 6.ª.
  await expectApi(this.club, 'PUT', `/sanction-brackets?competitionId=${theCompetition(this).id}`, { thresholds: [2, 4] }, 200)
})

Given('un jugador del equipo ha visto en un partido jugado la tarjeta del umbral, sin sanción apuntada', async function (this: ScenarioWorld) {
  const end = await firstBracketEnd(this)
  const last = (await yellowsFromStart(this, end))!
  remember(this, last.match, last.card)
  notes(this).yellowNumber = end
})

Given(/^un jugador del equipo ha visto en un partido jugado una (roja directa|doble amarilla), sin sanción apuntada$/, async function (this: ScenarioWorld, kind: Kind) {
  await thePlayer(this)
  const match = await matchWithRoom(this)
  remember(this, match, await card(this, match, kind))
})

Given('un jugador del equipo ha visto amarillas en partidos jugados, la última en un partido sin otras tarjetas suyas', async function (this: ScenarioWorld) {
  await thePlayer(this)
  const last = (await yellowsFromStart(this, this.random.int(1, 4)))!
  remember(this, last.match, last.card)
})

Given('un jugador del equipo ha visto en un partido jugado una amarilla con la que le falta 1 para el final del tramo', async function (this: ScenarioWorld) {
  const last = (await yellowsFromStart(this, (await firstBracketEnd(this)) - 1))!
  remember(this, last.match, last.card)
})

Given('un jugador del equipo ha visto 6 amarillas en partidos jugados, sin sanción apuntada por la 6.ª', async function (this: ScenarioWorld) {
  await thePlayer(this)
  // Una por partido: el servidor no deja dos amarillas a un jugador en un partido.
  const last = (await yellowsFromStart(this, 6))!
  remember(this, last.match, last.card)
})

Given('un jugador del equipo, al que le faltaba 1 amarilla para el final del tramo, ha visto una doble amarilla en un partido jugado', async function (this: ScenarioWorld) {
  const end = await firstBracketEnd(this)
  await yellowsFromStart(this, end - 1)
  const match = (await ownMatches(this))[end - 1]!
  remember(this, match, await card(this, match, 'doble amarilla'))
})

Given('un jugador del equipo ha visto una roja directa en un partido jugado, sin sanción apuntada', async function (this: ScenarioWorld) {
  await thePlayer(this)
  // Con tres partidos detrás: así cabe una sanción de tres.
  const match = await matchWithRoom(this, 3)
  remember(this, match, await card(this, match, 'roja directa'))
})

Given('un jugador del equipo tiene una sanción abierta ligada a una tarjeta, y ha visto otra roja directa en un partido jugado después', async function (this: ScenarioWorld) {
  await thePlayer(this)
  const matches = await ownMatches(this)
  const [first, second] = [matches[1]!, matches[3]!]
  const firstCard = await card(this, first, 'roja directa')
  notes(this).absenceId = await addSanction(this, first, firstCard.id)
  Object.assign(notes(this), { firstCard, firstMatch: first })
  remember(this, second, await card(this, second, 'roja directa'))
})

Given('estoy en el acta del partido de la segunda roja', async function (this: ScenarioWorld) {
  await openActa(this, notes(this).match!)
})

Given('un jugador del equipo tiene una sanción abierta apuntada a mano, y ha visto una roja directa en un partido jugado', async function (this: ScenarioWorld) {
  await thePlayer(this)
  const matches = await ownMatches(this)
  // La de a mano, desde antes del partido de la roja.
  notes(this).absenceId = await addSanction(this, matches[0]!, null)
  remember(this, matches[2]!, await card(this, matches[2]!, 'roja directa'))
})

Given('un jugador del equipo tiene una sanción ligada a una roja directa que después se ha borrado del acta', async function (this: ScenarioWorld) {
  await thePlayer(this)
  const match = await matchWithRoom(this)
  const red = await card(this, match, 'roja directa')
  notes(this).absenceId = await addSanction(this, match, red.id)
  await expectApi(this.club, 'DELETE', `/cards/${red.id}`, undefined, 204)
})

Given('un jugador del equipo tiene una sanción ligada a la tarjeta del umbral, y después se han cambiado los tramos de su competición para que esa amarilla ya no llegue a uno', async function (this: ScenarioWorld) {
  await teamThatPlayed(this, true)
  const end = this.random.int(3, 5)
  await expectApi(this.club, 'PUT', `/sanction-brackets?competitionId=${theCompetition(this).id}`, { thresholds: [end] }, 200)
  const last = (await yellowsFromStart(this, end))!
  notes(this).absenceId = await addSanction(this, last.match, last.card.id)
  // Ahora el tramo acaba una amarilla más allá: la de antes ya no llega.
  await expectApi(this.club, 'PUT', `/sanction-brackets?competitionId=${theCompetition(this).id}`, { thresholds: [end + 1] }, 200)
})

Given('un jugador del equipo tiene una sanción ligada a una roja directa que sigue en el acta', async function (this: ScenarioWorld) {
  await thePlayer(this)
  const match = await matchWithRoom(this)
  const red = await card(this, match, 'roja directa')
  notes(this).absenceId = await addSanction(this, match, red.id)
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

const noticeList = (world: ScenarioWorld) => world.page.getByRole('list', { name: 'Avisos de sanción' })
const sanctionForm = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: 'Apuntar sanción' })

When(/^abro el acta (?:de ese partido|del partido de su última amarilla|del partido de la 6\.ª amarilla)$/, async function (this: ScenarioWorld) {
  await openActa(this, notes(this).match!)
})

async function pressApuntar(world: ScenarioWorld) {
  await noticeList(world).getByRole('button', { name: /^Apuntar sanción/ }).first().click()
  await sanctionForm(world).waitFor()
}

When('pulso "Apuntar sanción" en el aviso de sanción del jugador', async function (this: ScenarioWorld) {
  await pressApuntar(this)
})

Given(/^en el acta (?:de ese partido|del partido de la segunda roja) he pulsado "Apuntar sanción" en el aviso de sanción del jugador$/, async function (this: ScenarioWorld) {
  await openActa(this, notes(this).match!)
  await pressApuntar(this)
})

Given('en el acta de ese partido he pulsado "Apuntar sanción" y he escrito 3 en el campo "Partidos de sanción"', async function (this: ScenarioWorld) {
  await openActa(this, notes(this).match!)
  await pressApuntar(this)
  const games = sanctionForm(this).getByLabel('Partidos de sanción', { exact: true })
  await games.fill('3')
  await games.press('Tab')
})

Given(/^he contestado "(Sí|No)" a "¿Es esta la sanción de esta tarjeta\?"$/, async function (this: ScenarioWorld, answer: string) {
  await sanctionForm(this).getByLabel(answer === 'Sí' ? 'Sí, es esta' : 'No, es otra', { exact: true }).check()
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que dice el aviso del jugador, en minúscula: en el acta va detrás de su nombre. */
const noticeText = async (world: ScenarioWorld) => ((await noticeList(world).locator('li .text').first().innerText()) ?? '').toLowerCase()

Then('el aviso de sanción del jugador dice "Le toca sanción: 1 partido" y con qué amarilla llega al umbral', async function (this: ScenarioWorld) {
  const expected = `le toca sanción: 1 partido (${notes(this).yellowNumber}.ª amarilla)`
  await this.check('el aviso', () => contains(this.page, () => noticeText(this), expected, 'el aviso'))
})

Then('el aviso de sanción del jugador dice "Le toca sanción: 1 partido" y que es por la 6.ª amarilla', async function (this: ScenarioWorld) {
  await this.check('el aviso', () => contains(this.page, () => noticeText(this), 'le toca sanción: 1 partido (6.ª amarilla)', 'el aviso'))
})

Then(/^el aviso de sanción del jugador dice "Le toca sanción" por (roja directa|doble amarilla)$/, async function (this: ScenarioWorld, kind: string) {
  await this.check('el aviso', () => contains(this.page, () => noticeText(this), `le toca sanción por ${kind}`, 'el aviso'))
})

Then('el aviso de sanción del jugador es por doble amarilla, no por amarillas', async function (this: ScenarioWorld) {
  await this.check('el aviso', () => contains(this.page, () => noticeText(this), 'le toca sanción por doble amarilla', 'el aviso'))
  await this.check('uno solo', () => becomes(this.page, () => noticeList(this).locator('li').count(), 1, 'los avisos'))
})

Then(/^el aviso de sanción (?:del jugador|de la ficha) tiene el botón "Apuntar sanción"$/, async function (this: ScenarioWorld) {
  await this.check('el botón', () => shows(noticeList(this).getByRole('button', { name: /^Apuntar sanción/ }), '«Apuntar sanción»'))
})

Then('la sección Tarjetas no tiene el aviso de sanción', async function (this: ScenarioWorld) {
  // Que las tarjetas ya han salido: sin ellas, no habría aviso que mirar.
  await this.page.getByRole('table', { name: 'Tarjetas' }).waitFor()
  // Tras guardar, el aviso tarda un poco en irse: se espera a que no quede ninguno.
  await this.check('el aviso', () => becomes(this.page, () => noticeList(this).count(), 0, 'los avisos de sanción'))
})

Then('la ficha del jugador tiene el aviso de sanción por roja directa, con la fecha y el rival del partido', async function (this: ScenarioWorld) {
  const match = notes(this).match!
  const rival = rivalName(match.side === 'home' ? match.fixture.away : match.fixture.home)
  for (const part of ['le toca sanción por roja directa', matchDay(match.round.date).toLowerCase(), rival.toLowerCase()]) {
    await this.check(`«${part}»`, () => contains(this.page, () => noticeText(this), part, 'el aviso'))
  }
})

Then('el formulario de la ausencia tiene elegido «Sanción» en el selector «Baja | Sanción»', async function (this: ScenarioWorld) {
  await this.check('«Sanción»', async () => {
    if (!(await sanctionForm(this).getByLabel('Sanción', { exact: true }).isChecked())) throw new Error('no está elegido')
  })
})

Then('el formulario de la ausencia tiene de inicio el día siguiente al partido', async function (this: ScenarioWorld) {
  const expected = inField(dayAfter(dayOf(notes(this).match!)))
  await this.check('«Desde»', () => becomes(this.page, () => sanctionForm(this).getByLabel(/^Desde/).inputValue(), expected, '«Desde»'))
})

Then('el campo "Partidos de sanción" del formulario de la ausencia tiene 1', async function (this: ScenarioWorld) {
  await this.check('los partidos', () => becomes(this.page, () => sanctionForm(this).getByLabel('Partidos de sanción', { exact: true }).inputValue(), '1', 'los partidos'))
})

/** La vuelta prevista de `games` partidos desde el día siguiente al de la tarjeta: el día después del último. */
async function expectedReturn(world: ScenarioWorld, games: number): Promise<string> {
  const start = dayAfter(dayOf(notes(world).match!))
  const after = (await ownMatches(world)).map(dayOf).filter((day) => day >= start).sort()
  return dayAfter(after[games - 1]!)
}

Then('el formulario de la ausencia tiene la vuelta prevista calculada del calendario', async function (this: ScenarioWorld) {
  const expected = inField(await expectedReturn(this, 1))
  await this.check('la vuelta prevista', () => becomes(this.page, () => sanctionForm(this).getByLabel(/^Vuelta prevista/).inputValue(), expected, 'la vuelta prevista'))
})

/** Las ausencias del jugador, cuando ya hay `count` de ellas o ha cambiado lo que se espera. */
async function absencesWhen(world: ScenarioWorld, ready: (rows: Absence[]) => boolean): Promise<Absence[]> {
  let rows: Absence[] = []
  await becomes(world.page, async () => ready((rows = await absencesOf(world))), true, 'las ausencias del jugador')
  return rows
}

Then('las ausencias del jugador tienen una sanción que empieza el día siguiente al partido, ligada a la roja', async function (this: ScenarioWorld) {
  const { card: red, match } = notes(this)
  await this.check('la sanción', async () => {
    const rows = await absencesWhen(this, (all) => all.some((a) => a.cardId === red!.id))
    const found = rows.find((a) => a.cardId === red!.id)!
    if (found.type !== 'sancion' || found.startDate !== dayAfter(dayOf(match!))) throw new Error(`es ${JSON.stringify(found)}`)
  })
})

Then('las ausencias del jugador tienen una sanción con la vuelta prevista del día siguiente al tercer partido', async function (this: ScenarioWorld) {
  const expected = await expectedReturn(this, 3)
  await this.check('la vuelta prevista', async () => {
    const rows = await absencesWhen(this, (all) => all.some((a) => a.cardId === notes(this).card!.id))
    const found = rows.find((a) => a.cardId === notes(this).card!.id)!
    if (found.expectedReturnDate !== expected) throw new Error(`es ${found.expectedReturnDate}, y se esperaba ${expected}`)
  })
})

Then('el formulario de la ausencia dice que tiene una sanción abierta, desde cuándo, y que se cerrará con vuelta el día de este partido', async function (this: ScenarioWorld) {
  const [, month, day] = dayAfter(dayOf(notes(this).firstMatch!)).split('-').map(Number)
  const text = `Tiene una sanción abierta desde el ${day}/${month}: se cerrará con vuelta real el día de este partido.`
  await this.check('el aviso del formulario', () => shows(sanctionForm(this).getByText(text, { exact: true }), 'el aviso de la sanción abierta'))
})

Then('las ausencias del jugador tienen la primera sanción con la vuelta el día del partido de la segunda roja', async function (this: ScenarioWorld) {
  const expected = dayOf(notes(this).match!)
  await this.check('la primera', async () => {
    const rows = await absencesWhen(this, (all) => all.find((a) => a.id === notes(this).absenceId)?.actualReturnDate != null)
    const first = rows.find((a) => a.id === notes(this).absenceId)!
    if (first.actualReturnDate !== expected) throw new Error(`tiene la vuelta ${first.actualReturnDate}, y se esperaba ${expected}`)
  })
})

Then('las ausencias del jugador tienen una sanción nueva, ligada a la segunda roja', async function (this: ScenarioWorld) {
  await this.check('la nueva', async () => {
    await absencesWhen(this, (all) => all.some((a) => a.id !== notes(this).absenceId && a.cardId === notes(this).card!.id))
  })
})

Then('el formulario de la ausencia pregunta "¿Es esta la sanción de esta tarjeta?"', async function (this: ScenarioWorld) {
  await this.check('la pregunta', () => shows(sanctionForm(this).getByText('¿Es esta la sanción de esta tarjeta?', { exact: true }), 'la pregunta'))
})

/** La fila de la sanción en la tabla de ausencias de la ficha. */
const sanctionRow = (world: ScenarioWorld) =>
  world.page.getByRole('main').locator('.absences-table tbody tr').filter({ has: world.page.getByRole('rowheader', { name: /^Sanción/ }) })

Then(/^la fila de la sanción en la tabla de ausencias dice "⚠ ([^"]+)"$/, async function (this: ScenarioWorld, text: string) {
  await this.check('el ⚠', () => contains(this.page, () => sanctionRow(this).innerText(), `⚠ ${text}`, 'la fila de la sanción'))
})

Then('la fila de la sanción en la tabla de ausencias no tiene ⚠', async function (this: ScenarioWorld) {
  await sanctionRow(this).waitFor()
  await this.check('el ⚠', () => absent(sanctionRow(this).locator('.check'), 'el ⚠'))
})

Then('las ausencias del jugador tienen solo la sanción abierta, sin cerrar y ligada a la roja', async function (this: ScenarioWorld) {
  const { absenceId, card: red } = notes(this)
  await this.check('la sanción abierta', async () => {
    const rows = await absencesWhen(this, (all) => all.some((a) => a.cardId === red!.id))
    if (rows.length !== 1) throw new Error(`tiene ${rows.length} ausencias: ${JSON.stringify(rows)}`)
    const only = rows[0]!
    if (only.id !== absenceId || only.actualReturnDate != null) throw new Error(`es ${JSON.stringify(only)}`)
  })
})

Then('las ausencias del jugador tienen la sanción abierta con la vuelta el día del partido, y una nueva ligada a la roja', async function (this: ScenarioWorld) {
  const { absenceId, card: red, match } = notes(this)
  await this.check('las dos', async () => {
    const rows = await absencesWhen(this, (all) => all.some((a) => a.id !== absenceId && a.cardId === red!.id))
    const old = rows.find((a) => a.id === absenceId)!
    if (old.actualReturnDate !== dayOf(match!)) throw new Error(`la abierta tiene la vuelta ${old.actualReturnDate}, y se esperaba ${dayOf(match!)}`)
  })
})
