// Las cifras de cada jugador en la Plantilla (plan R10, decisiones 4 y 5; D-153, D-155, D-156, DW-42). Las
// convocatorias, los goles y las tarjetas, por la API (`createAppearance`, `createGoal`, `createCard`); los tramos de
// la competición, también (`replaceSanctionBrackets`). Lo esperado, de lo apuntado aquí.
import { Given, Then, When } from '@cucumber/cucumber'
import { actaMatch, addCard, addGoal, convoke, type ActaMatch, type StoredStatus } from '../support/acta.ts'
import { expectApi } from '../support/club-api.ts'
import { matchDay, ownFixture, playedRounds, rivalName } from '../support/expected.ts'
import { currentSeason } from '../support/invented.ts'
import { absent, becomes } from '../support/look.ts'
import { addPlayer, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { ownMatches, rivalIdOf, teamThatPlayed } from './estadisticas.steps.ts'
import { addTeamThatPlayed, theCompetition } from './ficha.steps.ts'
import { rosterTable, rowOfPlayer } from './plantilla.steps.ts'
import { theTeam } from './portada.steps.ts'

// ── Lo que el escenario prepara ──────────────────────────────────────────────────────────────────────────────

export interface Expected {
  played?: number
  benchOnly?: number
  goals?: number
  ownGoals?: number
  conceded?: number
  assists?: number
  yellows?: number
  reds?: number
  // Los partidos del ⚠: los que marcó figurando «Convocado sin minutos».
  benchGoalMatches?: ActaMatch[]
}

const expectedOf = new WeakMap<ScenarioWorld, Expected>()
export const expected = (world: ScenarioWorld): Expected => {
  let found = expectedOf.get(world)
  if (!found) expectedOf.set(world, (found = {}))
  return found
}

const ownTeamId = (world: ScenarioWorld) => theTeam(world).id!

/** El jugador del escenario: uno nuevo de la plantilla del equipo, que ha jugado todas sus jornadas. */
export async function thePlayer(world: ScenarioWorld): Promise<ScenarioPlayer> {
  if (world.data.player) return world.data.player
  await teamThatPlayed(world, true)
  const player = await addPlayer(world.club, world.random, theTeam(world), currentSeason(), world.data.players)
  world.data.players.push(player)
  world.data.player = player
  return player
}

/** Lo convoca en unos partidos, distintos cada vez, con ese estado. */
const used = new WeakMap<ScenarioWorld, Set<string>>()
export async function convokeIn(world: ScenarioWorld, count: number, status: StoredStatus): Promise<ActaMatch[]> {
  const player = await thePlayer(world)
  const taken = used.get(world) ?? new Set<string>()
  used.set(world, taken)
  const free = (await ownMatches(world)).filter((match) => !taken.has(match.id))
  if (free.length < count) throw new Error(`Solo quedan ${free.length} partidos para convocarlo, y hacen falta ${count}`)
  const chosen = free.slice(0, count)
  for (const match of chosen) {
    taken.add(match.id)
    await convoke(world.club, match, ownTeamId(world), player, status)
  }
  return chosen
}

const card = (world: ScenarioWorld, match: ActaMatch, player: ScenarioPlayer, type: 'amarilla' | 'roja') =>
  addCard(world.club, { playerId: player.id, matchId: match.id, teamId: ownTeamId(world), type, minute: world.random.int(1, 90) })

/** Unas amarillas, cada una en un partido distinto de los del equipo. */
export async function yellows(world: ScenarioWorld, count: number) {
  const player = await thePlayer(world)
  const matches = await ownMatches(world)
  if (matches.length < count) throw new Error(`El equipo solo tiene ${matches.length} partidos, y hacen falta ${count} amarillas`)
  for (const match of matches.slice(0, count)) await card(world, match, player, 'amarilla')
  expected(world).yellows = count
}

async function thresholds(world: ScenarioWorld, values: number[]) {
  await expectApi(world.club, 'PUT', `/sanction-brackets?competitionId=${theCompetition(world).id}`, { thresholds: values }, 200)
}

// ── Lo que se da ─────────────────────────────────────────────────────────────────────────────────────────────

Given('un jugador de la plantilla del equipo tiene en la temporada en curso partidos jugados y sin minutos, goles, asistencias, amarillas y una roja', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, this.random.int(2, 4), 'jugado')
  const bench = await convokeIn(this, this.random.int(1, 3), 'convocado_sin_minutos')
  const goals = this.random.int(1, 3)
  for (let i = 0; i < goals; i++) await addGoal(this.club, { matchId: this.random.pick(played).id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
  // Sus asistencias, en goles del equipo sin goleador.
  const assists = this.random.int(1, 2)
  for (let i = 0; i < assists; i++) {
    await addGoal(this.club, { matchId: this.random.pick(played).id, scoringTeamId: ownTeamId(this), assisted: true, assistPlayerId: player.id })
  }
  const yellowCount = this.random.int(1, played.length)
  for (const match of played.slice(0, yellowCount)) await card(this, match, player, 'amarilla')
  await card(this, played[played.length - 1]!, player, 'roja')
  Object.assign(expected(this), { played: played.length, benchOnly: bench.length, goals, assists, yellows: yellowCount, reds: 1 })
})

Given('un jugador de la plantilla del equipo ha marcado en la temporada en curso un gol normal y uno en propia puerta', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const [match] = await convokeIn(this, 1, 'jugado')
  await addGoal(this.club, { matchId: match!.id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
  // En propia puerta: un gol del rival a su nombre (D-52).
  await addGoal(this.club, { matchId: match!.id, scoringTeamId: await rivalIdOf(this, match!), ownGoal: true, scorerPlayerId: player.id })
})

Given('un jugador de la plantilla del equipo es «Nuestro portero» en varios goles del rival en la temporada en curso', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, 2, 'jugado')
  const count = this.random.int(2, 4)
  for (let i = 0; i < count; i++) {
    const match = this.random.pick(played)
    await addGoal(this.club, { matchId: match.id, scoringTeamId: await rivalIdOf(this, match), goalkeeperPlayerId: player.id })
  }
  expected(this).conceded = count
})

Given(/^la competición del equipo (tiene|no tiene) tramos de sanción$/, async function (this: ScenarioWorld, has: string) {
  await teamThatPlayed(this, true)
  // El primer tramo acaba entre la 4.ª y la 6.ª amarilla; con uno solo basta.
  await thresholds(this, has === 'tiene' ? [this.random.int(4, 6)] : [])
})

Given(/^un jugador de la plantilla del equipo tiene en la temporada en curso las amarillas justas para que le falten (\d+) para el final del tramo$/, async function (this: ScenarioWorld, left: number | string) {
  await sanctionYellows(this, Number(left))
})

Given('un jugador de la plantilla del equipo tiene amarillas en la temporada en curso, las justas para que le falten 3 para el final del tramo', async function (this: ScenarioWorld) {
  await sanctionYellows(this, 3)
})

/** Las amarillas que dejan al jugador a `left` del final del primer tramo. */
export async function sanctionYellows(world: ScenarioWorld, left: number) {
  const brackets = await expectApi<{ yellowTo: number }[]>(world.club, 'GET', `/sanction-brackets?competitionId=${theCompetition(world).id}`, undefined, 200)
  const end = brackets[0]!.yellowTo
  await yellows(world, end - left)
}

Given('un jugador de la plantilla del equipo tiene amarillas en la temporada en curso, una o más', async function (this: ScenarioWorld) {
  await yellows(this, this.random.int(1, 4))
})

Given('un jugador de la plantilla del equipo ha marcado en la temporada en curso en dos partidos en que figura «Convocado sin minutos»', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const bench = await convokeIn(this, 2, 'convocado_sin_minutos')
  for (const match of bench) await addGoal(this.club, { matchId: match.id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
  expected(this).benchGoalMatches = bench
})

Given('un jugador de la plantilla del equipo ha marcado en la temporada en curso solo en partidos en que figura «Jugado»', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, 2, 'jugado')
  for (const match of played) await addGoal(this.club, { matchId: match.id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
})

Given('un jugador de la plantilla del equipo ha marcado en la temporada en curso con el equipo y de refuerzo con otro equipo de mi club', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const ours = await convokeIn(this, this.random.int(1, 3), 'jugado')
  for (const match of ours) await addGoal(this.club, { matchId: match.id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
  Object.assign(expected(this), { played: ours.length, goals: ours.length })

  // Otro equipo del club que también ha jugado; después, el escenario vuelve a hablar del suyo.
  const [team, competition] = [this.data.team!, this.data.competition!]
  await addTeamThatPlayed(this)
  const [otherTeam, otherPlays] = [this.data.team!, this.data.competition!]
  Object.assign(this.data, { team, competition })
  const otherRounds = playedRounds(otherPlays).filter((round) => !ownFixture(otherPlays, round).rest)
  const reinforced = await Promise.all(otherRounds.slice(0, this.random.int(1, Math.min(2, otherRounds.length))).map((round) => actaMatch(this.club, otherPlays, round)))
  for (const match of reinforced) {
    await convoke(this.club, match, otherTeam.id!, player, 'jugado')
    await addGoal(this.club, { matchId: match.id, scoringTeamId: otherTeam.id!, scorerPlayerId: player.id })
  }
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

/** La celda de la fila del jugador bajo una columna, por su título (el de las tarjetas, por su nombre escondido). */
async function cellUnder(world: ScenarioWorld, header: string) {
  await rowOfPlayer(world, world.data.player!).waitFor()
  const headers = (await rosterTable(world).locator('thead th').allTextContents()).map((text) => text.replace(/\s+/g, ' ').trim())
  const index = headers.indexOf(header)
  if (index < 0) throw new Error(`La plantilla no tiene la columna «${header}»: ${JSON.stringify(headers)}`)
  return rowOfPlayer(world, world.data.player!).locator('td').nth(index)
}

const warning = async (world: ScenarioWorld) => (await cellUnder(world, 'Goles')).locator('.bench-warning')

When('paso el ratón por el ⚠ de la columna "Goles" de la fila del jugador', async function (this: ScenarioWorld) {
  await (await warning(this)).hover()
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que se ve en una celda: la cifra, sin el ⚠ ni lo que solo oye el lector. */
async function figureIn(world: ScenarioWorld, header: string): Promise<string> {
  const cell = await cellUnder(world, header)
  return (await cell.evaluate((td) => {
    const copy = td.cloneNode(true) as HTMLElement
    copy.querySelectorAll('.bench-warning').forEach((mark) => mark.remove())
    return copy.textContent ?? ''
  })).trim()
}

function columnIs(world: ScenarioWorld, header: string, value: string | number) {
  return world.check(`«${header}»`, () => becomes(world.page, () => figureIn(world, header), String(value), `«${header}»`))
}

const WHAT: Record<string, keyof Expected> = {
  'sus partidos jugados': 'played',
  'sus partidos sin minutos': 'benchOnly',
  'sus goles': 'goals',
  'sus asistencias': 'assists',
  'esos goles': 'conceded',
  'solo los goles con el equipo': 'goals',
  'solo los partidos con el equipo': 'played',
}

Then(/^la columna "([^"]+)" de la fila del jugador tiene (sus partidos jugados|sus partidos sin minutos|sus goles|sus asistencias|esos goles|solo los goles con el equipo|solo los partidos con el equipo)$/, async function (this: ScenarioWorld, header: string, what: string) {
  await columnIs(this, header, expected(this)[WHAT[what]!] as number)
})

Then(/^la columna "([^"]+)" de la fila del jugador dice (\d+)$/, async function (this: ScenarioWorld, header: string, value: number | string) {
  await columnIs(this, header, value)
})

Then('las columnas de amarillas y de rojas de la fila del jugador tienen sus tarjetas', async function (this: ScenarioWorld) {
  await columnIs(this, 'Amarillas', expected(this).yellows!)
  await columnIs(this, 'Rojas', expected(this).reds!)
})

Then(/^la columna "Sanción a" de la fila del jugador dice "([^"]+)"$/, async function (this: ScenarioWorld, text: string) {
  await columnIs(this, 'Sanción a', text)
})

Then('la columna "Sanción a" de la fila del jugador está vacía', async function (this: ScenarioWorld) {
  // Hasta que ha llegado alguna cifra de la fila: vacía antes de cargar no diría nada.
  await becomes(this.page, async () => (await figureIn(this, 'Jugados')) !== '', true, 'las cifras de la fila')
  await columnIs(this, 'Sanción a', '')
})

/** Lo que dice el ⚠ al pasar el ratón. */
const warningText = async (world: ScenarioWorld) => (await (await warning(world)).getAttribute('title')) ?? ''

Then('el aviso tiene la fecha y el rival de cada uno de los dos partidos', async function (this: ScenarioWorld) {
  for (const match of expected(this).benchGoalMatches!) {
    const rival = rivalName(match.side === 'home' ? match.fixture.away : match.fixture.home)
    const day = matchDay(match.round.date)
    await this.check(`el partido del ${day}`, async () => {
      const text = await warningText(this)
      if (!text.includes(`${day} contra ${rival}`)) throw new Error(`dice «${text}», sin «${day} contra ${rival}»`)
    })
  }
})

Then('el aviso dice que se corrija en el acta', async function (this: ScenarioWorld) {
  await this.check('el acta', async () => {
    const text = await warningText(this)
    if (!/Corrígelos? en el acta\.$/.test(text)) throw new Error(`dice «${text}»`)
  })
})

Then('la columna "Goles" de la fila del jugador no tiene ⚠', async function (this: ScenarioWorld) {
  await becomes(this.page, async () => (await figureIn(this, 'Goles')) !== '', true, 'los goles de la fila')
  await this.check('el ⚠', async () => absent(await warning(this), 'el ⚠'))
})

