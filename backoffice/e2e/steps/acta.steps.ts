// La pantalla del acta de un partido (plan R7, §3 y decisiones 4, 5, 8 y 11): cómo se llega, su cabecera, el aviso de
// su situación y el navegador de partidos. Los partidos los sirve la Federación falsa y los trae la ingesta; lo que se
// compara sale de la competición inventada (expected.ts), no de la web. Los pasos de «el equipo tiene un partido…» y
// «abro el acta de…» los usan también los ficheros de la convocatoria, los goles, las tarjetas y la carga del acta.
import { Given, Then, When } from '@cucumber/cucumber'
import {
  actaMatch,
  addLineup,
  matchOf,
  matchToPlay,
  ownMatchIn,
  ownRounds,
  passIngestion,
  playedMatch,
  playedOwnRounds,
  publish,
  serverMatches,
  standardReport,
  type ActaMatch,
} from '../support/acta.ts'
import { matchDay, nameIn, ownRestRound, rivalName, rounds } from '../support/expected.ts'
import { computesMinutes, currentSeason, type Round } from '../support/invented.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addTeamThatPlayed, fichaPath, theCompetition } from './ficha.steps.ts'
import { inAddress, theTeam } from './portada.steps.ts'

const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

/** El camino del acta: `/temporadas/2026-27/partidos/<id>`. */
export const actaPath = (matchId: string, season = inAddress(currentSeason())) => `/temporadas/${season}/partidos/${matchId}`

export const scoreboard = (world: ScenarioWorld) => world.page.getByRole('region', { name: 'Marcador' })
export const situation = (world: ScenarioWorld) => world.page.getByTestId('situacion')
const matchPicker = (world: ScenarioWorld) => world.page.getByRole('combobox', { name: 'Partido' })
const navButton = (world: ScenarioWorld, name: string) => world.page.getByRole('button', { name, exact: true })

export function theMatch(world: ScenarioWorld): ActaMatch {
  if (!world.data.match) throw new Error('El escenario no ha elegido ningún partido')
  return world.data.match
}

/** El partido que el escenario nombra así: «el partido por jugar», «el partido jugado sin acta»… */
export function matchNamed(world: ScenarioWorld, name: string): ActaMatch {
  const match = world.data.matches[name]
  if (!match) throw new Error(`El escenario no tiene «${name}»`)
  return match
}

/** Abre el acta del partido y espera a que esté entera: la convocatoria ya cargada. */
export async function openActa(world: ScenarioWorld, match: ActaMatch) {
  world.data.match = match
  world.data.round = match.round.number
  await world.page.goto(world.clubUrl(actaPath(match.id)))
  await actaShown(world)
}

/** Que el acta está entera: el marcador y la cuenta de la convocatoria. */
export async function actaShown(world: ScenarioWorld) {
  await scoreboard(world).waitFor()
  await world.page.getByTestId('cuenta-convocatoria').waitFor()
}

/** Que se está en el acta de ese partido: su camino y su marcador. */
async function onActaOf(world: ScenarioWorld, match: ActaMatch) {
  await world.check('la dirección', () => becomes(world.page, async () => new URL(world.page.url()).pathname, actaPath(match.id), 'el camino'))
  await world.check('el marcador', () => shows(scoreboard(world), 'el marcador del acta'))
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

/** El equipo de las actas: el de una competición con jornadas jugadas, si el escenario no tiene ya uno. */
export async function ensureTeam(world: ScenarioWorld) {
  if (!world.data.competition?.schedule) await addTeamThatPlayed(world)
}

export function remember(world: ScenarioWorld, name: string, match: ActaMatch) {
  world.data.matches[name] = match
  world.data.match = match
  world.data.round = match.round.number
  world.note(`${name}: jornada ${match.round.number}, código de acta ${match.code}`)
  return match
}

export async function addMatchToPlay(world: ScenarioWorld) {
  await ensureTeam(world)
  return remember(world, 'el partido por jugar', await matchToPlay(world.club, theCompetition(world)))
}

export async function addPlayedMatch(world: ScenarioWorld) {
  await ensureTeam(world)
  return remember(world, 'el partido jugado sin acta', await playedMatch(world, theCompetition(world)))
}

/**
 * Un partido con el acta cargada: una plantilla de jugadores con dorsal, el acta que la Federación cierra con ellos
 * (titulares, uno que entra y suplentes sin cambio, con dorsales distintos), y una pasada de la ingesta que la carga.
 * `prepare` cambia el acta antes de publicarla.
 */
export async function addLoadedMatch(world: ScenarioWorld, prepare?: (match: ActaMatch) => Promise<void> | void) {
  await ensureTeam(world)
  const match = remember(world, 'el partido con el acta cargada', await playedMatch(world, theCompetition(world)))
  const lineup = await addLineup(world, world.random.int(4, 6))
  // Se prepara antes de publicarla: la Federación falsa guarda una copia del acta al publicarla.
  world.data.acta.report = standardReport(world, match, lineup)
  await prepare?.(match)
  publish(world, match, world.data.acta.report)
  await passIngestion(world, theCompetition(world))
  const loaded = await matchOf(world.club, match.id)
  if (!loaded.reportLoadedAt) throw new Error('La ingesta no cargó el acta del partido')
  return match
}

/**
 * El último partido del equipo con el acta cargada y sin marcador en el calendario (D-143): la Federación cierra el
 * acta, con goles de los dos equipos y un marcador que no es empate, mientras su calendario aún no trae los marcadores
 * de esa jornada ni su clasificación. Se llama como el de «con el acta cargada», que es lo que abre el escenario.
 */
export async function addActaFirstMatch(world: ScenarioWorld) {
  await addTeamThatPlayed(world, { actaFirst: true })
  const plays = theCompetition(world)
  const round = rounds(plays).find((r) => r.number === plays.actaFirstRound)!
  const match = remember(world, 'el partido con el acta cargada', await actaMatch(world.club, plays, round))
  const lineup = await addLineup(world, world.random.int(4, 6))
  const report = standardReport(world, match, lineup)
  const rivalSide = match.side === 'home' ? 'away' : 'home'
  const own = world.random.int(0, 4)
  let rival = world.random.int(0, 4)
  while (rival === own) rival = world.random.int(0, 4)
  const ownScorer = report.players.find((p) => p.side === match.side && p.starter)!.player
  const rivalScorer = report.players.find((p) => p.side === rivalSide)!.player
  for (let i = 0; i < own; i++) report.goals.push({ side: match.side, player: ownScorer, minute: 5 + 10 * i })
  for (let i = 0; i < rival; i++) report.goals.push({ side: rivalSide, player: rivalScorer, minute: 7 + 10 * i })
  world.data.acta.actaScore = match.side === 'home' ? { home: own, away: rival } : { home: rival, away: own }
  world.note(`el acta de la jornada ${round.number}: ${world.data.acta.actaScore.home} - ${world.data.acta.actaScore.away}, sin marcador en el calendario`)
  publish(world, match, report)
  await passIngestion(world, plays)
  const loaded = await matchOf(world.club, match.id)
  if (!loaded.reportLoadedAt) throw new Error('La ingesta no cargó el acta del partido')
  return match
}

Given('el equipo tiene un partido con el acta cargada y sin marcador en el calendario', async function (this: ScenarioWorld) {
  await addActaFirstMatch(this)
})

Given('el equipo tiene un partido por jugar', async function (this: ScenarioWorld) {
  await addMatchToPlay(this)
})

Given('el equipo tiene un partido jugado sin acta', async function (this: ScenarioWorld) {
  await addPlayedMatch(this)
})

Given('el equipo tiene un partido con el acta cargada', async function (this: ScenarioWorld) {
  await addLoadedMatch(this)
})

// La categoría, cuando el escenario depende de si la carga del acta calcula los minutos (D-146): juvenil o senior de
// fútbol 11, o cualquier otra.
Given(
  /^el equipo, de una categoría que (calcula|no calcula) minutos, tiene un (partido por jugar|partido jugado sin acta|partido con el acta cargada)$/,
  async function (this: ScenarioWorld, how: string, which: string) {
    const wanted = how === 'calcula'
    await addTeamThatPlayed(this, {}, (t) => computesMinutes(t) === wanted)
    if (which === 'partido por jugar') await addMatchToPlay(this)
    else if (which === 'partido jugado sin acta') await addPlayedMatch(this)
    else await addLoadedMatch(this)
  },
)

Given('el equipo descansa en una jornada de la competición', async function (this: ScenarioWorld) {
  // En la última jugada: así tiene partido antes (jugado) y después (el de la jornada en curso).
  await addTeamThatPlayed(this, { ownRests: 'lastPlayed' })
})

Given('en la competición del equipo hay un partido entre dos rivales', async function (this: ScenarioWorld) {
  await ensureTeam(this)
  const between = (await serverMatches(this.club, theCompetition(this))).find((m) => !m.home.isOwn && !m.away.isOwn)
  if (!between) throw new Error('La competición no tiene ningún partido entre dos rivales')
  this.data.acta.filled = { betweenRivals: between.id }
})

const MATCH_NAMES = 'partido por jugar|partido jugado sin acta|partido con el acta cargada|partido de hoy'

Given(new RegExp(`^estoy en el acta (?:de el|del) (${MATCH_NAMES})$`), async function (this: ScenarioWorld, name: string) {
  await openActa(this, matchNamed(this, `el ${name}`))
})

Given('estoy en el acta de un partido jugado', async function (this: ScenarioWorld) {
  await openActa(this, remember(this, 'un partido jugado', await playedMatch(this, theCompetition(this))))
})

/** Un partido del equipo que no es el primero, o no es el último, de los suyos. */
async function openNotAtEnd(world: ScenarioWorld, end: 'first' | 'last') {
  const own = ownRounds(theCompetition(world))
  const choices = end === 'first' ? own.slice(1) : own.slice(0, -1)
  const round = world.random.pick(choices.filter((r) => playedOwnRounds(theCompetition(world)).includes(r)))
  await openActa(world, remember(world, 'un partido', await actaMatch(world.club, theCompetition(world), round)))
}

Given('estoy en el acta de un partido que no es el último del equipo', async function (this: ScenarioWorld) {
  await openNotAtEnd(this, 'last')
})

Given('estoy en el acta de un partido que no es el primero del equipo', async function (this: ScenarioWorld) {
  await openNotAtEnd(this, 'first')
})

/** La jornada de descanso del equipo. */
export function restRound(world: ScenarioWorld): Round {
  const rest = ownRestRound(theCompetition(world))
  if (!rest) throw new Error('El equipo no descansa en ninguna jornada jugada')
  return rest
}

Given('estoy en el acta del partido del equipo justo antes de su jornada de descanso', async function (this: ScenarioWorld) {
  const rest = restRound(this)
  const before = [...ownRounds(theCompetition(this))].reverse().find((r) => r.number < rest.number)
  if (!before) throw new Error('El equipo descansa en su primera jornada')
  await openActa(this, remember(this, 'el partido de antes del descanso', await actaMatch(this.club, theCompetition(this), before)))
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When(new RegExp(`^abro el acta (?:de el|del) (${MATCH_NAMES})$`), async function (this: ScenarioWorld, name: string) {
  await openActa(this, matchNamed(this, `el ${name}`))
})

When(/^abro el acta de un partido (?:jugado|del equipo)$/, async function (this: ScenarioWorld) {
  await openActa(this, remember(this, 'un partido jugado', await playedMatch(this, theCompetition(this))))
})

When(/^abro el acta del (primer|último) partido del equipo$/, async function (this: ScenarioWorld, which: string) {
  const own = ownRounds(theCompetition(this))
  const round = which === 'primer' ? own[0]! : own[own.length - 1]!
  await openActa(this, remember(this, `el ${which} partido`, await actaMatch(this.club, theCompetition(this), round)))
})

When('pulso el marcador de un partido jugado en la tabla de resultados', async function (this: ScenarioWorld) {
  const match = remember(this, 'un partido jugado', await playedMatch(this, theCompetition(this)))
  await this.page.getByRole('link', { name: new RegExp(`, ver el acta de la jornada ${match.round.number}$`) }).click()
  await actaShown(this)
})

When('escribo en el navegador la dirección del acta de un partido jugado, con la temporada pasada', async function (this: ScenarioWorld) {
  const match = remember(this, 'un partido jugado', await playedMatch(this, theCompetition(this)))
  const start = currentSeason().start - 1
  await this.page.goto(this.clubUrl(actaPath(match.id, `${start}-${String(start + 1).slice(2)}`)))
})

When('escribo en el navegador la dirección del acta del partido entre dos rivales', async function (this: ScenarioWorld) {
  await this.page.goto(this.clubUrl(actaPath(String(this.data.acta.filled!.betweenRivals))))
})

When('pulso el enlace "← Resultados de" y el nombre del equipo, encima del título del acta', async function (this: ScenarioWorld) {
  await this.page.getByRole('link', { name: /^← Resultados de / }).click()
})

When('pulso el enlace "Ver la jornada y la clasificación", debajo del título del acta', async function (this: ScenarioWorld) {
  await this.page.getByRole('link', { name: 'Ver la jornada y la clasificación' }).click()
})

When('elijo otro partido en el selector de partidos', async function (this: ScenarioWorld) {
  const current = theMatch(this)
  const others = ownRounds(theCompetition(this)).filter((r) => r.number !== current.round.number)
  const round = this.random.pick(others)
  const next = remember(this, 'otro partido', await actaMatch(this.club, theCompetition(this), round))
  await matchPicker(this).click()
  await this.page.getByRole('option', { name: new RegExp(`^Jornada ${round.number} · `) }).click()
  this.data.match = next
})

When(/^pulso "(Siguiente|Anterior)" en el navegador de partidos$/, async function (this: ScenarioWorld, name: string) {
  await navButton(this, name).click()
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

// Es un `Given` en unos escenarios (plan R10, sanciones.feature) y un `Then` en otros (tras pulsar un enlace): si no
// se está en ella, se abre; y en los dos, se comprueba.
Then('estoy en el acta de ese partido', async function (this: ScenarioWorld) {
  if (!this.page.url().includes(actaPath(theMatch(this).id))) await openActa(this, theMatch(this))
  await onActaOf(this, theMatch(this))
})

/** El partido del equipo de la jornada anterior o siguiente a la de `from`, sin contar las de descanso. */
async function neighbour(world: ScenarioWorld, from: ActaMatch, step: 1 | -1): Promise<ActaMatch> {
  const own = ownRounds(theCompetition(world))
  const at = own.findIndex((r) => r.number === from.round.number)
  const round = own[at + step]
  if (!round) throw new Error('No hay partido a ese lado')
  return actaMatch(world.club, theCompetition(world), round)
}

Then(/^estoy en el acta del partido (siguiente|anterior) del equipo$/, async function (this: ScenarioWorld, which: string) {
  await onActaOf(this, await neighbour(this, theMatch(this), which === 'siguiente' ? 1 : -1))
})

Then('estoy en el acta del partido del equipo justo después de su jornada de descanso', async function (this: ScenarioWorld) {
  const rest = restRound(this)
  const after = ownRounds(theCompetition(this)).find((r) => r.number > rest.number)!
  await onActaOf(this, await actaMatch(this.club, theCompetition(this), after))
})

Then('estoy en la pestaña Resultados de la ficha del equipo, en la temporada en curso', async function (this: ScenarioWorld) {
  await this.check('la dirección', () =>
    becomes(this.page, async () => new URL(this.page.url()).pathname, fichaPath(currentSeason(), theTeam(this).id!), 'el camino'),
  )
  await this.check('la pestaña', () => shows(this.page.getByRole('region', { name: 'Resultados' }), 'la pestaña Resultados'))
})

Then('el título del acta dice la competición del partido', async function (this: ScenarioWorld) {
  const name = theCompetition(this).rowName
  await this.check('el título', () => shows(this.page.getByRole('heading', { level: 1, name, exact: true }), `el título «${name}»`))
})

Then('el marcador del acta tiene los dos equipos y el resultado de la Federación', async function (this: ScenarioWorld) {
  const { fixture } = theMatch(this)
  const plays = theCompetition(this)
  const text = () => scoreboard(this).innerText()
  await this.check('el de casa', () => contains(this.page, text, nameIn(plays, theTeam(this), fixture.home), 'el marcador'))
  await this.check('el de fuera', () => contains(this.page, text, nameIn(plays, theTeam(this), fixture.away), 'el marcador'))
  await this.check('el resultado', () => contains(this.page, text, `${fixture.score!.home} - ${fixture.score!.away}`, 'el marcador'))
})

Then('el marcador del acta tiene los dos equipos y el resultado del acta', async function (this: ScenarioWorld) {
  const { fixture } = theMatch(this)
  const plays = theCompetition(this)
  const score = this.data.acta.actaScore!
  const text = () => scoreboard(this).innerText()
  await this.check('el de casa', () => contains(this.page, text, nameIn(plays, theTeam(this), fixture.home), 'el marcador'))
  await this.check('el de fuera', () => contains(this.page, text, nameIn(plays, theTeam(this), fixture.away), 'el marcador'))
  await this.check('el resultado', () => contains(this.page, text, `${score.home} - ${score.away}`, 'el marcador'))
})

Then('el marcador del acta dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () => contains(this.page, () => scoreboard(this).innerText(), text, 'el marcador'))
})

// El aviso de los minutos (DW-35): en las categorías que no los calculan, desde la hora de comienzo.
const minutesNotice = (world: ScenarioWorld) => world.page.getByTestId('minutos')

Then('el aviso de los minutos del acta dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () => contains(this.page, () => minutesNotice(this).innerText(), text, 'el aviso de los minutos'))
})

Then('el acta no tiene el aviso de los minutos', async function (this: ScenarioWorld) {
  await this.check('sin aviso', () => absent(minutesNotice(this), 'el aviso de los minutos'))
})

Then('el acta dice la fecha, la hora y el campo del partido', async function (this: ScenarioWorld) {
  const { round, fixture } = theMatch(this)
  const expected = `${matchDay(round.date)} · ${fixture.time} · ${fixture.venue}`
  await this.check('cuándo y dónde', () => contains(this.page, () => scoreboard(this).innerText(), expected, 'el marcador'))
})

Then('el marcador del acta dice "Por jugar" en lugar del resultado', async function (this: ScenarioWorld) {
  await this.check('«Por jugar»', () => contains(this.page, () => scoreboard(this).innerText(), 'Por jugar', 'el marcador'))
  await this.check('sin resultado', () => absent(scoreboard(this).getByText(/\d+ - \d+/), 'un resultado'))
})

/** La fecha y hora de un instante como la escribe la web: «26/11/2026 23:01», en Madrid. */
function asWebInstant(instant: string): string {
  const parts = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value
  return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`
}

Then('el aviso del acta dice que de momento solo se apunta la convocatoria', async function (this: ScenarioWorld) {
  await this.check('el aviso', () => contains(this.page, () => situation(this).innerText(), 'de momento solo se apunta la convocatoria', 'el aviso'))
})

Then('el aviso del acta dice que el acta se cargará sola cuando la Federación la cierre', async function (this: ScenarioWorld) {
  await this.check('el aviso', () =>
    contains(this.page, () => situation(this).innerText(), 'El acta se cargará sola en cuanto la Federación la cierre', 'el aviso'),
  )
})

Then(
  'el aviso del acta dice que el acta viene de la Federación, con la fecha en que se cargó, y qué queda por completar',
  async function (this: ScenarioWorld) {
    const loaded = await matchOf(this.club, theMatch(this).id)
    const text = () => situation(this).innerText()
    await this.check('de dónde y cuándo', () =>
      contains(this.page, text, `Acta cargada de la Federación el ${asWebInstant(loaded.reportLoadedAt!)}`, 'el aviso'),
    )
    await this.check('qué queda', () => contains(this.page, text, 'Queda por completar lo que la Federación no publica', 'el aviso'))
  },
)

Then(/^el acta (no )?tiene la sección de (goles|tarjetas)$/, async function (this: ScenarioWorld, not: string | undefined, which: string) {
  const heading = this.page.getByRole('heading', { level: 2, name: which === 'goles' ? 'Goles' : 'Tarjetas', exact: true })
  await this.check(`la sección de ${which}`, () => (not ? absent(heading, `la sección de ${which}`) : shows(heading, `la sección de ${which}`)))
})

/** «Jornada 5 · 24 oct · 🏠 C.D. LAS ROZAS A», o «… · Descansa»: como la etiqueta del selector (ownMatchLabel). */
export function optionLabel(world: ScenarioWorld, round: Round): string {
  const plays = theCompetition(world)
  const start = `Jornada ${round.number} · ${round.date.getUTCDate()} ${months[round.date.getUTCMonth()]}`
  const own = ownMatchIn(plays, round)
  if (!own) return `${start} · Descansa`
  const home = own.fixture.home.code === plays.teams[0]!.code
  return `${start} · ${home ? '🏠' : '✈️'} ${rivalName(home ? own.fixture.away : own.fixture.home)}`
}

/** Cierra la lista del selector: axe la analizaría abierta. */
async function closePicker(world: ScenarioWorld) {
  await world.page.keyboard.press('Escape')
  await world.page.waitForFunction(() => document.querySelectorAll('[role="listbox"]').length === 0)
}

async function pickerOptions(world: ScenarioWorld): Promise<string[]> {
  await matchPicker(world).click()
  const options = world.page.getByRole('option')
  await options.first().waitFor()
  return (await options.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
}

Then('cada opción del selector de partidos dice su jornada, su fecha, en casa o fuera y el rival del equipo', async function (this: ScenarioWorld) {
  const expected = ownRounds(theCompetition(this)).map((round) => optionLabel(this, round))
  const seen = await pickerOptions(this)
  await this.check('las opciones', async () => {
    if (JSON.stringify(seen) !== JSON.stringify(expected)) throw new Error(`son ${JSON.stringify(seen)} y se esperaba ${JSON.stringify(expected)}`)
  })
  await closePicker(this)
})

Then('el selector de partidos tiene la jornada de descanso bloqueada, diciendo que el equipo descansa', async function (this: ScenarioWorld) {
  const label = optionLabel(this, restRound(this))
  await pickerOptions(this)
  const option = this.page.getByRole('option', { name: label, exact: true })
  await this.check('la opción del descanso', () => shows(option, `la opción «${label}»`))
  await this.check('bloqueada', async () => {
    if ((await option.getAttribute('aria-disabled')) !== 'true') throw new Error('se puede elegir')
  })
  await closePicker(this)
})

Then(/^el botón "(Anterior|Siguiente)" del navegador de partidos está bloqueado$/, async function (this: ScenarioWorld, name: string) {
  await this.check(`«${name}»`, async () => {
    if (!(await navButton(this, name).isDisabled())) throw new Error('se puede pulsar')
  })
})
