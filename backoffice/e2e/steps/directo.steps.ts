// El directo (plan Acta en directo, AD.14): la web del móvil para apuntar el partido mientras se juega. «El partido
// de hoy» lo fabrica la Federación falsa moviendo la jornada en curso a hoy, y lo trae la ingesta de verdad; la
// convocatoria, los titulares, el reloj, las tarjetas y los cambios de antes se apuntan por la API, como los dejaría el
// móvil. Lo que se comprueba se lee por la API, esperando un poco: el directo envía lo apuntado por detrás.
import { Given, Then, When } from '@cucumber/cucumber'
import { readFileSync } from 'node:fs'
import {
  actaMatch,
  addGoal,
  appearancesOf,
  cardsOf,
  goalsOf,
  matchOf,
  ownMatchIn,
  passIngestion,
  addCard,
  type Appearance,
  type LiveSquad,
} from '../support/acta.ts'
import { expectApi } from '../support/club-api.ts'
import { config } from '../support/config.ts'
import { currentRound } from '../support/expected.ts'
import { currentSeason, type Team } from '../support/invented.ts'
import { becomes, contains, shows } from '../support/look.ts'
import { addPlayer, positions, shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { actaPath, remember, scoreboard, theMatch } from './acta.steps.ts'
import { ownTeamId, rivalTeamIdOf } from './acta-shared.ts'
import { bodyParts, zones } from './acta-goles.steps.ts'
import { addTeamThatPlayed, theCompetition } from './ficha.steps.ts'
import { row, theTeam } from './portada.steps.ts'

const MINUTE = 60_000

// ── Las direcciones y los trozos de pantalla ─────────────────────────────────────────────────────────────────

const livePath = (world: ScenarioWorld) => `${actaPath(theMatch(world).id)}/directo`
const startersPath = (world: ScenarioWorld) => `${livePath(world)}/titulares`
const button = (world: ScenarioWorld, name: string | RegExp) =>
  world.page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name })

/** La baldosa de un jugador en un grupo de baldosas («Goleador», «A quién», «Salen», «Entran») o en los titulares. */
function tile(world: ScenarioWorld, player: ScenarioPlayer, group?: string) {
  const scope = group ? world.page.getByRole('group', { name: group, exact: true }) : world.page.getByRole('main')
  // El nombre, a secas o con el guante del portero delante.
  const name = shownName(player.fullName)
  const text = world.page.getByText(name, { exact: true }).or(world.page.getByText(`🧤 ${name}`, { exact: true }))
  return scope.getByRole('button').filter({ has: text })
}

async function openLive(world: ScenarioWorld) {
  await world.page.goto(world.clubUrl(livePath(world)))
  await world.page.getByTestId('minuto').waitFor()
}

async function openStarters(world: ScenarioWorld) {
  await world.page.goto(world.clubUrl(startersPath(world)))
  await world.page.locator('.players').waitFor()
}

/** Abre la hoja con uno de los cuatro botones de la principal, y espera a que esté entera. */
async function openSheet(world: ScenarioWorld, name: 'Gol nuestro' | 'Gol rival' | 'Tarjeta' | 'Cambio') {
  await openLive(world)
  await button(world, name).click()
  const ready = { 'Gol nuestro': 'Goleador', 'Gol rival': 'Equipo', Tarjeta: 'A quién', Cambio: 'Salen' }[name]
  await world.page.getByRole('group', { name: ready, exact: true }).waitFor()
}

/** Pulsa un botón que apunta algo con el minuto del reloj: se guarda cuándo, para saber qué minuto esperar. */
async function pressRecording(world: ScenarioWorld, target: ReturnType<typeof button>) {
  world.data.acta.startedAt = new Date()
  await target.click()
}

/** De vuelta en la principal, tras guardar en una hoja. */
const backOnLive = (world: ScenarioWorld) => world.page.getByTestId('minuto').waitFor()

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

const madrid = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** El día (`2026-12-07`) y la hora (`18:30`) de un instante en Madrid. */
function inMadrid(at: Date): { day: string; time: string } {
  const p = Object.fromEntries(madrid.formatToParts(at).map((part) => [part.type, part.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

/** Los que juegan en el campo en la modalidad del equipo (`live.ts` de la web). */
const onField = (team: Team) => (team.modality === 'futbol_11' ? 11 : team.modality === 'futbol_7' ? 7 : 5)

/** La duración del partido de un equipo en el fichero de duraciones del servidor de pruebas, si tiene línea. */
function durationOf(team: Pick<Team, 'category' | 'modality'>): number | undefined {
  for (const line of readFileSync(config.matchDurations, 'utf8').split('\n')) {
    const [federation, modality, category, minutes] = line.trim().split(/\s+/)
    if (federation === 'RFFM' && modality === team.modality && category === team.category) return Number(minutes)
  }
  return undefined
}

/**
 * El partido de hoy: el del equipo en la jornada en curso, que la Federación falsa mueve a hoy con la hora de comienzo
 * dentro de una hora (las 23:59 si ya es de mañana), y que trae una pasada de la ingesta.
 */
async function addTodaysMatch(world: ScenarioWorld, withDuration: boolean) {
  if (!world.data.competition?.schedule) await addTeamThatPlayed(world, {}, withDuration ? (t) => durationOf(t) !== undefined : undefined)
  const plays = theCompetition(world)
  const round = currentRound(plays)
  const own = ownMatchIn(plays, round)
  if (!own) throw new Error('El equipo descansa en la jornada en curso')
  const now = new Date()
  const today = inMadrid(now)
  const later = inMadrid(new Date(now.getTime() + 60 * MINUTE))
  const [year, month, day] = today.day.split('-').map(Number)
  round.date = new Date(Date.UTC(year!, month! - 1, day!))
  own.fixture.time = later.day === today.day ? later.time : '23:59'
  await passIngestion(world, plays)
  const match = await actaMatch(world.club, plays, round)
  const stored = await matchOf(world.club, match.id)
  if (stored.matchDate !== today.day) throw new Error(`La ingesta no movió el partido a hoy: ${stored.matchDate}`)
  world.note(`el partido de hoy: jornada ${round.number}, a las ${own.fixture.time}`)
  return remember(world, 'el partido de hoy', match)
}

/**
 * La convocatoria del partido de hoy: los que juegan en el campo y dos más, el primero portero y el único. Con
 * `starters`, los del campo con «Jugado» y titulares; si no, todos con «Convocado sin minutos».
 */
async function addSquad(world: ScenarioWorld, starters: boolean): Promise<LiveSquad> {
  const team = theTeam(world)
  const notGoalkeeper = positions.filter((p) => p !== 'portero')
  const players: ScenarioPlayer[] = []
  for (let i = 0; i < onField(team) + 2; i++) {
    const player = await addPlayer(world.club, world.random, team, currentSeason(), world.data.players, {
      position: i === 0 ? 'portero' : world.random.pick([...notGoalkeeper, null]),
    })
    world.data.players.push(player)
    players.push(player)
  }
  const squad: LiveSquad = { field: players.slice(0, onField(team)), bench: players.slice(onField(team)), goalkeeper: players[0]! }
  for (const player of players) {
    const starter = starters && squad.field.includes(player)
    await expectApi(
      world.club,
      'POST',
      '/appearances',
      { playerId: player.id, matchId: theMatch(world).id, teamId: ownTeamId(world), ...(starter ? { status: 'jugado', starter: true } : { status: 'convocado_sin_minutos' }) },
      201,
    )
  }
  world.data.acta.live = squad
  return squad
}

type Mark = 'first_half_start' | 'first_half_end' | 'second_half_start' | 'second_half_end'

const recordMark = (world: ScenarioWorld, mark: Mark, at: Date) =>
  expectApi(world.club, 'PUT', `/matches/${theMatch(world).id}/clock/${mark}`, { at: at.toISOString().replace(/\.\d{3}Z$/, 'Z') }, 200)

function squadOf(world: ScenarioWorld): LiveSquad {
  if (!world.data.acta.live) throw new Error('El escenario no tiene convocatoria del directo')
  return world.data.acta.live
}

/** Un jugador del campo que no es el portero, al azar. */
function fieldPlayer(world: ScenarioWorld): ScenarioPlayer {
  const squad = squadOf(world)
  const player = world.random.pick(squad.field.filter((p) => p !== squad.goalkeeper))
  world.data.acta.player = player
  world.note(`el jugador del campo: ${player.fullName}`)
  return player
}

function thePlayer(world: ScenarioWorld): ScenarioPlayer {
  if (!world.data.acta.player) throw new Error('El escenario no ha elegido ningún jugador')
  return world.data.acta.player
}

Given(
  /^el equipo tiene el partido de hoy(| con convocados| con titulares| con titulares, en juego| con titulares, en la 2ª parte)$/,
  async function (this: ScenarioWorld, how: string) {
    await addTodaysMatch(this, how.includes('2ª parte'))
    if (how === '') return
    await addSquad(this, how !== ' con convocados')
    const now = Date.now()
    if (how.endsWith('en juego')) {
      const start = new Date(now - 10.5 * MINUTE)
      await recordMark(this, 'first_half_start', start)
      squadOf(this).start = start
    } else if (how.endsWith('2ª parte')) {
      await recordMark(this, 'first_half_start', new Date(now - 45 * MINUTE))
      await recordMark(this, 'first_half_end', new Date(now - 25 * MINUTE))
      await recordMark(this, 'second_half_start', new Date(now - 15 * MINUTE))
    }
  },
)

Given('un jugador del campo tiene una amarilla en el minuto {string}', async function (this: ScenarioWorld, minute: string) {
  const player = fieldPlayer(this)
  await addCard(this.club, { playerId: player.id, matchId: theMatch(this).id, teamId: ownTeamId(this), type: 'amarilla', minute: Number(minute) })
})

Given(
  'en el minuto {string} del partido de hoy un jugador del campo ha salido por uno del banquillo',
  async function (this: ScenarioWorld, minute: string) {
    const out = fieldPlayer(this)
    const into = this.random.pick(squadOf(this).bench)
    await expectApi(
      this.club,
      'POST',
      '/substitutions',
      { matchId: theMatch(this).id, teamId: ownTeamId(this), minute: Number(minute), playersOut: [out.id], playersIn: [into.id] },
      201,
    )
    this.data.acta.players = [out, into]
  },
)

// ── Entrar ───────────────────────────────────────────────────────────────────────────────────────────────────

When('pulso "▶ Directo" en la fila del equipo de la portada', async function (this: ScenarioWorld) {
  await row(this, theTeam(this).name).getByRole('link', { name: '▶ Directo' }).click()
})

Then('estoy en los titulares del partido de hoy', async function (this: ScenarioWorld) {
  await this.check('la dirección', () => becomes(this.page, async () => new URL(this.page.url()).pathname, startersPath(this), 'el camino'))
  await this.check('el título', () => shows(this.page.getByRole('heading', { name: /^Titulares/ }), 'el título «Titulares»'))
})

Then('el acta tiene el enlace {string}', async function (this: ScenarioWorld, name: string) {
  await this.check(`«${name}»`, () => shows(this.page.getByRole('link', { name, exact: true }), `el enlace «${name}»`))
})

Then('el acta no tiene el enlace {string}', async function (this: ScenarioWorld, name: string) {
  await this.check(`sin «${name}»`, async () => {
    const count = await this.page.getByRole('link', { name, exact: true }).count()
    if (count > 0) throw new Error(`se ve el enlace «${name}», y no debería`)
  })
})

// ── Los titulares ────────────────────────────────────────────────────────────────────────────────────────────

Given('en los titulares del partido de hoy he tocado a los que juegan en el campo', async function (this: ScenarioWorld) {
  await openStarters(this)
  for (const player of squadOf(this).field) await tile(this, player).click()
  await button(this, 'Al partido →').waitFor()
})

When('pulso "Al partido →" en los titulares', async function (this: ScenarioWorld) {
  await button(this, 'Al partido →').click()
})

When('abro los titulares del partido de hoy', async function (this: ScenarioWorld) {
  await openStarters(this)
})

/** Lee las filas de la convocatoria del partido hasta que cumplen `ok`, o pasa el tiempo; devuelve las últimas. */
async function eventually<T>(read: () => Promise<T>, ok: (value: T) => boolean, ms = 8_000): Promise<T> {
  const until = Date.now() + ms
  let value = await read()
  while (!ok(value) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    value = await read()
  }
  return value
}

const rowOf = (rows: Appearance[], player: ScenarioPlayer) => rows.find((a) => a.playerId === player.id)

Then('en lo apuntado del partido, los que he tocado tienen «Jugado» y son titulares', async function (this: ScenarioWorld) {
  const field = squadOf(this).field
  const rows = await eventually(
    () => appearancesOf(this.club, theMatch(this).id),
    (all) => field.every((p) => rowOf(all, p)?.status === 'jugado' && rowOf(all, p)?.starter === true),
  )
  for (const player of field) {
    const found = rowOf(rows, player)
    await this.check(`${player.fullName}`, async () => {
      if (found?.status !== 'jugado' || found.starter !== true) throw new Error(`tiene ${found?.status}, titular ${found?.starter}`)
    })
  }
})

Then('en lo apuntado del partido, los otros dos siguen con «Convocado sin minutos»', async function (this: ScenarioWorld) {
  const rows = await appearancesOf(this.club, theMatch(this).id)
  for (const player of squadOf(this).bench) {
    const found = rowOf(rows, player)
    await this.check(`${player.fullName}`, async () => {
      if (found?.status !== 'convocado_sin_minutos' || found.starter) throw new Error(`tiene ${found?.status}, titular ${found?.starter}`)
    })
  }
})

Then('estoy en la principal del partido de hoy', async function (this: ScenarioWorld) {
  await this.check('la dirección', () => becomes(this.page, async () => new URL(this.page.url()).pathname, livePath(this), 'el camino'))
  await this.check('el reloj', () => shows(this.page.getByTestId('minuto'), 'el reloj de la principal'))
})

Then('en los titulares están marcados los titulares del partido, y solo ellos', async function (this: ScenarioWorld) {
  const squad = squadOf(this)
  for (const player of [...squad.field, ...squad.bench]) {
    const expected = squad.field.includes(player) ? 'true' : 'false'
    await this.check(`${player.fullName}`, () => becomes(this.page, () => tile(this, player).getAttribute('aria-pressed'), expected, 'marcado'))
  }
})

Then('los titulares dicen que están todos', async function (this: ScenarioWorld) {
  const n = squadOf(this).field.length
  await this.check(`${n}/${n}`, () => shows(this.page.getByLabel(`${n} de ${n} titulares`, { exact: true }), `«${n}/${n}»`))
})

// ── La principal y el reloj ──────────────────────────────────────────────────────────────────────────────────

Given('he abierto la principal del partido de hoy', async function (this: ScenarioWorld) {
  await openLive(this)
})

Given('en la principal del partido de hoy he pulsado una vez {string}', async function (this: ScenarioWorld, name: string) {
  await openLive(this)
  await button(this, name).click()
  await button(this, '¿Seguro? Toca otra vez').waitFor()
})

When('pulso {string} en la principal', async function (this: ScenarioWorld, name: string) {
  await pressRecording(this, button(this, name))
})

Then('el reloj de la principal dice {string} y {string}', async function (this: ScenarioWorld, minute: string, half: string) {
  const reading = () => this.page.getByTestId('minuto').innerText()
  await this.check(`«${minute}»`, () => contains(this.page, reading, minute, 'el reloj'))
  await this.check(`«${half}»`, () => contains(this.page, reading, half, 'el reloj'))
})

Then('el botón del reloj de la principal dice {string}', async function (this: ScenarioWorld, name: string) {
  await this.check(`«${name}»`, () => shows(button(this, name), `el botón «${name}»`))
})

interface Clock {
  firstHalfStartedAt?: string | null
  firstHalfEndedAt?: string | null
}
const clockOf = async (world: ScenarioWorld) => ((await matchOf(world.club, theMatch(world).id)) as unknown as { clock: Clock }).clock

Then('el reloj del partido tiene apuntado el comienzo de la 1ª parte', async function (this: ScenarioWorld) {
  const clock = await eventually(() => clockOf(this), (c) => !!c.firstHalfStartedAt)
  await this.check('el comienzo', async () => {
    if (!clock.firstHalfStartedAt) throw new Error('no lo tiene')
  })
})

Then('el reloj del partido no tiene apuntado el fin de la 1ª parte', async function (this: ScenarioWorld) {
  // Lo que no se apunta no se puede esperar: se da un momento a que llegara si se hubiera enviado.
  await new Promise((resolve) => setTimeout(resolve, 1_000))
  const clock = await clockOf(this)
  await this.check('sin el fin', async () => {
    if (clock.firstHalfEndedAt) throw new Error(`lo tiene: ${clock.firstHalfEndedAt}`)
  })
})

/** Los minutos jugados de cada fila, cuando ya los tiene el que ha salido. */
async function minutesAfterEnd(world: ScenarioWorld) {
  const [out] = world.data.acta.players!
  return eventually(() => appearancesOf(world.club, theMatch(world).id), (rows) => rowOf(rows, out!)?.minutes != null)
}

const duration = async (world: ScenarioWorld) =>
  ((await matchOf(world.club, theMatch(world).id)) as unknown as { matchDurationMinutes: number }).matchDurationMinutes

Then('en lo apuntado del partido, los titulares que no han salido tienen jugada la duración del partido', async function (this: ScenarioWorld) {
  const rows = await minutesAfterEnd(this)
  const total = await duration(this)
  const [out] = this.data.acta.players!
  for (const player of squadOf(this).field.filter((p) => p !== out)) {
    await this.check(`${player.fullName}`, async () => {
      const minutes = rowOf(rows, player)?.minutes
      if (minutes !== total) throw new Error(`tiene ${minutes}, y la duración es ${total}`)
    })
  }
})

Then('en lo apuntado del partido, el que ha salido tiene jugados {string} minutos', async function (this: ScenarioWorld, expected: string) {
  const rows = await minutesAfterEnd(this)
  const [out] = this.data.acta.players!
  await this.check(`${out!.fullName}`, async () => {
    const minutes = rowOf(rows, out!)?.minutes
    if (minutes !== Number(expected)) throw new Error(`tiene ${minutes}`)
  })
})

Then('en lo apuntado del partido, el que ha entrado tiene jugado lo que quedaba desde el minuto {string}', async function (this: ScenarioWorld, minute: string) {
  const rows = await minutesAfterEnd(this)
  const total = await duration(this)
  const [, into] = this.data.acta.players!
  await this.check(`${into!.fullName}`, async () => {
    const minutes = rowOf(rows, into!)?.minutes
    if (minutes !== total - Number(minute)) throw new Error(`tiene ${minutes}, y la duración es ${total}`)
  })
})

// ── El minuto del reloj ──────────────────────────────────────────────────────────────────────────────────────

/** Si un minuto guardado es el del reloj entre que se pulsó y ahora: el 1º es el que empieza en el «Comienzo». */
function clockMinute(world: ScenarioWorld, minute: number | null | undefined): string | undefined {
  const start = squadOf(world).start!
  const at = (instant: Date) => Math.floor((instant.getTime() - start.getTime()) / MINUTE) + 1
  const from = at(world.data.acta.startedAt!)
  const to = at(new Date())
  if (minute == null || minute < from || minute > to) return `tiene el minuto ${minute}, y el reloj iba por el ${from === to ? from : `${from}-${to}`}`
  return undefined
}

// ── El gol ───────────────────────────────────────────────────────────────────────────────────────────────────

Given('en la hoja del gol nuestro he tocado a un jugador del campo', async function (this: ScenarioWorld) {
  await openSheet(this, 'Gol nuestro')
  await tile(this, fieldPlayer(this), 'Goleador').click()
})

Given('en la hoja del gol nuestro he pulsado "Siguiente" sin conexión con un jugador del campo', async function (this: ScenarioWorld) {
  await openSheet(this, 'Gol nuestro')
  await this.context.setOffline(true)
  await tile(this, fieldPlayer(this), 'Goleador').click()
  await pressRecording(this, button(this, /^Siguiente/))
  await this.page.getByRole('heading', { name: 'Zona', exact: true }).waitFor()
})

When('pulso "✕ Volver sin detalle" en la hoja del gol', async function (this: ScenarioWorld) {
  await button(this, 'Volver sin detalle').click()
})

Given('en la hoja del gol nuestro he pulsado "Siguiente" con un jugador del campo', async function (this: ScenarioWorld) {
  await openSheet(this, 'Gol nuestro')
  await tile(this, fieldPlayer(this), 'Goleador').click()
  await pressRecording(this, button(this, /^Siguiente/))
  await this.page.getByRole('heading', { name: 'Zona', exact: true }).waitFor()
})

Given('he abierto la hoja del gol rival desde la principal', async function (this: ScenarioWorld) {
  await openSheet(this, 'Gol rival')
})

/** Apunta desde la principal un gol nuestro de un jugador del campo; sin conexión, se queda en la cola. */
async function recordOwnGoal(world: ScenarioWorld, offline: boolean) {
  await openSheet(world, 'Gol nuestro')
  if (offline) await world.context.setOffline(true)
  await tile(world, fieldPlayer(world), 'Goleador').click()
  await pressRecording(world, button(world, /^Siguiente/))
  await world.page.getByRole('heading', { name: 'Zona', exact: true }).waitFor()
  await button(world, 'Volver sin detalle').click()
  await backOnLive(world)
}

Given('en la principal del partido de hoy he apuntado sin conexión un gol nuestro de un jugador del campo', async function (this: ScenarioWorld) {
  await recordOwnGoal(this, true)
  await this.page.getByTestId('cola').filter({ hasText: '1 por enviar' }).waitFor()
})

Given('en la principal del partido de hoy he apuntado un gol nuestro de un jugador del campo', async function (this: ScenarioWorld) {
  await recordOwnGoal(this, false)
  await eventually(() => goalsOf(this.club, theMatch(this).id), (goals) => goals.length === 1)
  await this.page.getByRole('button', { name: '↶ Deshacer', exact: true, disabled: false }).waitFor()
})

Given('en la 2ª pantalla de la hoja del gol he elegido una zona, una parte del cuerpo y he escrito un comentario', async function (this: ScenarioWorld) {
  const zone = this.random.pick(Object.keys(zones))
  const bodyPart = this.random.pick(Object.keys(bodyParts))
  const comment = `Gol del directo ${this.random.int(100, 999)}`
  const section = (title: string) => this.page.locator('section').filter({ has: this.page.getByRole('heading', { name: title, exact: true }) })
  await section('Zona').getByRole('button', { name: zone, exact: true }).click()
  await section('Parte del cuerpo').getByRole('button', { name: bodyPart, exact: true }).click()
  await button(this, '＋ Comentario').click()
  await this.page.getByRole('textbox', { name: 'Comentario' }).fill(comment)
  this.data.acta.filled = { zone: zones[zone], bodyPart: bodyParts[bodyPart], comment }
})

When('pulso "Siguiente" en la hoja del gol', async function (this: ScenarioWorld) {
  await pressRecording(this, button(this, /^Siguiente/))
})

When('pulso "Guardar" en la hoja del gol', async function (this: ScenarioWorld) {
  await button(this, 'Guardar').click()
})

When('vuelve la conexión', async function (this: ScenarioWorld) {
  await this.context.setOffline(false)
})

Then('lo apuntado del partido tiene un gol del equipo, de ese jugador, en el minuto del reloj', async function (this: ScenarioWorld) {
  const goals = await eventually(() => goalsOf(this.club, theMatch(this).id), (all) => all.length > 0)
  const goal = goals[0]
  await this.check('un gol', async () => {
    if (goals.length !== 1) throw new Error(`hay ${goals.length}`)
  })
  await this.check('del equipo', async () => {
    if (goal?.scoringTeamId !== ownTeamId(this)) throw new Error(`es de ${goal?.scoringTeamId}`)
  })
  await this.check('de ese jugador', async () => {
    if (goal?.scorerPlayerId !== thePlayer(this).id) throw new Error(`es de ${goal?.scorerPlayerId}`)
  })
  await this.check('el minuto', async () => {
    const wrong = clockMinute(this, goal?.minute)
    if (wrong) throw new Error(wrong)
  })
})

Then('lo apuntado del partido tiene ese gol con esa zona, esa parte del cuerpo y ese comentario', async function (this: ScenarioWorld) {
  const filled = this.data.acta.filled!
  const goals = await eventually(() => goalsOf(this.club, theMatch(this).id), (all) => all[0]?.comment === filled.comment)
  const goal = goals[0]
  await this.check('un gol', async () => {
    if (goals.length !== 1) throw new Error(`hay ${goals.length}`)
  })
  await this.check('de ese jugador', async () => {
    if (goal?.scorerPlayerId !== thePlayer(this).id) throw new Error(`es de ${goal?.scorerPlayerId}`)
  })
  await this.check('la zona', async () => {
    if (goal?.zone !== filled.zone) throw new Error(`tiene ${goal?.zone}`)
  })
  await this.check('la parte del cuerpo', async () => {
    if (goal?.bodyPart !== filled.bodyPart) throw new Error(`tiene ${goal?.bodyPart}`)
  })
  await this.check('el comentario', async () => {
    if (goal?.comment !== filled.comment) throw new Error(`tiene ${goal?.comment}`)
  })
})

Then('lo apuntado del partido tiene un gol del rival en el minuto del reloj, encajado por el portero titular', async function (this: ScenarioWorld) {
  const goals = await eventually(() => goalsOf(this.club, theMatch(this).id), (all) => all.length > 0)
  const goal = goals[0]
  const rival = await rivalTeamIdOf(this)
  await this.check('un gol', async () => {
    if (goals.length !== 1) throw new Error(`hay ${goals.length}`)
  })
  await this.check('del rival', async () => {
    if (goal?.scoringTeamId !== rival) throw new Error(`es de ${goal?.scoringTeamId}`)
  })
  await this.check('el portero', async () => {
    if (goal?.goalkeeperPlayerId !== squadOf(this).goalkeeper.id) throw new Error(`tiene ${goal?.goalkeeperPlayerId}`)
  })
  await this.check('el minuto', async () => {
    const wrong = clockMinute(this, goal?.minute)
    if (wrong) throw new Error(wrong)
  })
})

Then('lo apuntado del partido no tiene goles', async function (this: ScenarioWorld) {
  const goals = await eventually(() => goalsOf(this.club, theMatch(this).id), (all) => all.length === 0)
  await this.check('sin goles', async () => {
    if (goals.length !== 0) throw new Error(`hay ${goals.length}`)
  })
})

// ── La tarjeta ───────────────────────────────────────────────────────────────────────────────────────────────

/** En la hoja de la tarjeta, elige la amarilla y al jugador. */
async function chooseYellow(world: ScenarioWorld, player: ScenarioPlayer) {
  await openSheet(world, 'Tarjeta')
  await world.page.getByRole('group', { name: 'Tarjeta', exact: true }).getByRole('button', { name: 'Amarilla' }).click()
  await tile(world, player, 'A quién').click()
}

Given(/^en la hoja de la tarjeta he elegido "Amarilla" y a (un jugador del campo|ese jugador)$/, async function (this: ScenarioWorld, who: string) {
  await chooseYellow(this, who === 'ese jugador' ? thePlayer(this) : fieldPlayer(this))
})

Given('en la principal del partido de hoy le he puesto la segunda amarilla a ese jugador', async function (this: ScenarioWorld) {
  await chooseYellow(this, thePlayer(this))
  await button(this, /^Guardar · /).click()
  await backOnLive(this)
  await eventually(() => cardsOf(this.club, theMatch(this).id), (cards) => cards.some((c) => c.playerId === thePlayer(this).id && c.type === 'roja'))
  await this.page.getByRole('button', { name: '↶ Deshacer', exact: true, disabled: false }).waitFor()
})

When('pulso "Guardar" en la hoja de la tarjeta', async function (this: ScenarioWorld) {
  await pressRecording(this, button(this, /^Guardar · /))
})

const cardsOfPlayer = async (world: ScenarioWorld) => (await cardsOf(world.club, theMatch(world).id)).filter((c) => c.playerId === thePlayer(world).id)

Then('lo apuntado del partido tiene una amarilla de ese jugador en el minuto del reloj', async function (this: ScenarioWorld) {
  const cards = await eventually(() => cardsOfPlayer(this), (all) => all.length > 0)
  await this.check('una tarjeta', async () => {
    if (cards.length !== 1) throw new Error(`tiene ${cards.length}`)
  })
  await this.check('amarilla', async () => {
    if (cards[0]?.type !== 'amarilla' || cards[0].isSecondYellow) throw new Error(`es ${cards[0]?.type}`)
  })
  await this.check('el minuto', async () => {
    const wrong = clockMinute(this, cards[0]?.minute)
    if (wrong) throw new Error(wrong)
  })
})

Then('lo apuntado del partido tiene de ese jugador una sola tarjeta, roja por segunda amarilla, en el minuto del reloj', async function (this: ScenarioWorld) {
  const cards = await eventually(() => cardsOfPlayer(this), (all) => all.some((c) => c.type === 'roja'))
  await this.check('una tarjeta', async () => {
    if (cards.length !== 1) throw new Error(`tiene ${cards.length}`)
  })
  await this.check('roja por segunda amarilla', async () => {
    if (cards[0]?.type !== 'roja' || !cards[0].isSecondYellow) throw new Error(`es ${cards[0]?.type}, segunda amarilla ${cards[0]?.isSecondYellow}`)
  })
  await this.check('el minuto', async () => {
    const wrong = clockMinute(this, cards[0]?.minute)
    if (wrong) throw new Error(wrong)
  })
})

Then('lo apuntado del partido tiene de ese jugador una sola tarjeta, amarilla, en el minuto {string}', async function (this: ScenarioWorld, minute: string) {
  const cards = await eventually(() => cardsOfPlayer(this), (all) => all.length === 1 && all[0]!.type === 'amarilla')
  await this.check('una tarjeta', async () => {
    if (cards.length !== 1) throw new Error(`tiene ${cards.length}`)
  })
  await this.check('amarilla', async () => {
    if (cards[0]?.type !== 'amarilla' || cards[0].isSecondYellow) throw new Error(`es ${cards[0]?.type}`)
  })
  await this.check('el minuto', async () => {
    if (cards[0]?.minute !== Number(minute)) throw new Error(`tiene el ${cards[0]?.minute}`)
  })
})

// ── El cambio ────────────────────────────────────────────────────────────────────────────────────────────────

interface Substitution {
  minute: number
  playersOut: string[]
  playersIn: string[]
}

Given(
  'en la hoja del cambio he tocado a dos jugadores del campo y, tras "Sustituidos por →", a los dos del banquillo',
  async function (this: ScenarioWorld) {
    const squad = squadOf(this)
    const candidates = squad.field.filter((p) => p !== squad.goalkeeper)
    const first = this.random.pick(candidates)
    const out = [first, this.random.pick(candidates.filter((p) => p !== first))]
    await openSheet(this, 'Cambio')
    for (const player of out) await tile(this, player, 'Salen').click()
    await button(this, 'Sustituidos por →').click()
    for (const player of squad.bench) await tile(this, player, 'Entran').click()
    this.data.acta.players = out
  },
)

When('pulso "Guardar 2 cambios" en la hoja del cambio', async function (this: ScenarioWorld) {
  await pressRecording(this, button(this, 'Guardar 2 cambios'))
})

Then('lo apuntado del partido tiene un cambio en el minuto del reloj, con esos que salen y esos que entran', async function (this: ScenarioWorld) {
  const subs = await eventually(
    () => expectApi<Substitution[]>(this.club, 'GET', `/substitutions?matchId=${theMatch(this).id}`, undefined, 200),
    (all) => all.length > 0,
  )
  const ids = (players: ScenarioPlayer[]) => players.map((p) => p.id).sort().join(',')
  await this.check('un cambio', async () => {
    if (subs.length !== 1) throw new Error(`hay ${subs.length}`)
  })
  await this.check('los que salen', async () => {
    if ([...(subs[0]?.playersOut ?? [])].sort().join(',') !== ids(this.data.acta.players!)) throw new Error('no son los que salen')
  })
  await this.check('los que entran', async () => {
    if ([...(subs[0]?.playersIn ?? [])].sort().join(',') !== ids(squadOf(this).bench)) throw new Error('no son los que entran')
  })
  await this.check('el minuto', async () => {
    const wrong = clockMinute(this, subs[0]?.minute)
    if (wrong) throw new Error(wrong)
  })
})

Then('en lo apuntado del partido, los dos que entran tienen «Jugado»', async function (this: ScenarioWorld) {
  const rows = await appearancesOf(this.club, theMatch(this).id)
  for (const player of squadOf(this).bench) {
    await this.check(`${player.fullName}`, async () => {
      if (rowOf(rows, player)?.status !== 'jugado') throw new Error(`tiene ${rowOf(rows, player)?.status}`)
    })
  }
})

// ── Sin cobertura ────────────────────────────────────────────────────────────────────────────────────────────

Then('la principal dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, async () => {
    await backOnLive(this)
    await contains(this.page, () => this.page.getByTestId('cola').innerText(), text, 'la línea de la cola')
  })
})

// ── El marcador sin confirmar del acta (acta.feature, DW-50) ─────────────────────────────────────────────────

Given('en el partido de hoy hay apuntado un gol del club', async function (this: ScenarioWorld) {
  await addGoal(this.club, { matchId: theMatch(this).id, scoringTeamId: ownTeamId(this) })
})

Given(/^el reloj del directo del partido de hoy (no ha empezado|está en marcha)$/, async function (this: ScenarioWorld, how: string) {
  if (how === 'está en marcha') await recordMark(this, 'first_half_start', new Date(Date.now() - 5 * MINUTE))
})

Then('el marcador del acta tiene el gol apuntado', async function (this: ScenarioWorld) {
  const expected = theMatch(this).side === 'home' ? '1 - 0' : '0 - 1'
  await this.check(`«${expected}»`, () => contains(this.page, () => scoreboard(this).innerText(), expected, 'el marcador'))
})

Then('el estado del marcador del acta es {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () => becomes(this.page, async () => (await this.page.getByTestId('estado-marcador').innerText()).trim(), text, 'el estado'))
})
