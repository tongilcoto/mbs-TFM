// La pestaña Estadísticas de la ficha del equipo (plan R10, §3 y decisiones 1 a 3, 6 y 18; D-48, D-132, D-152, D-156,
// D-163, DW-39 y DW-40). Los partidos y sus resultados, de la competición inventada (con la ingesta); las convocatorias
// y los goles, por la API (`createAppearance`, `createGoal`); los goleadores de la liga, publicados por la federación
// falsa y traídos con una pasada de la ingesta. Lo que la pestaña tiene que decir se calcula aquí, de lo preparado.
import { Given, Then, When } from '@cucumber/cucumber'
import type { Locator } from 'playwright'
import { actaMatch, addGoal, addLineup, convoke, type ActaMatch, type ActaPlayer } from '../support/acta.ts'
import { addTeamWithoutCompetition, rivalTeamId } from '../support/club-data.ts'
import { expectApi } from '../support/club-api.ts'
import { ownFixture, playedRounds, streakLabel, streakOf } from '../support/expected.ts'
import { fakeFederation } from '../support/fake-federation.ts'
import { currentSeason, fullName, type Competition } from '../support/invented.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import { newPerson, shownName, syncRoster } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addTeamThatPlayed, theCompetition } from './ficha.steps.ts'
import { statisticsLoaded } from './plantilla.steps.ts'
import { inAddress, theTeam } from './portada.steps.ts'

// ── Lo que el escenario prepara ──────────────────────────────────────────────────────────────────────────────

interface Notes {
  // Los partidos jugados del equipo, con su `id` (sin los descansos).
  matches?: ActaMatch[]
  // Los goleadores del equipo, de más a menos goles, con los partidos que jugaron.
  scorers?: { player: ActaPlayer; goals: number; played: number }[]
  // Los goleadores que publica la federación, en su orden, y el del equipo, si lo hay.
  league?: { name: string; team: string; goals: number }[]
  ownLeague?: { name: string; goals: number; position: number }
  // Los goles que se han apuntado: cuántos marcados y encajados, y cuántos de ellos completados.
  goals?: { scored: number; scoredDone: number; conceded: number; concededDone: number; ownGoals: number }
}

const notesOf = new WeakMap<ScenarioWorld, Notes>()
const notes = (world: ScenarioWorld): Notes => {
  let found = notesOf.get(world)
  if (!found) notesOf.set(world, (found = {}))
  return found
}

/** El equipo del club que ha jugado, si el escenario aún no tiene uno. */
export async function teamThatPlayed(world: ScenarioWorld, allPlayed = false) {
  if (!world.data.team) await addTeamThatPlayed(world, allPlayed ? { allPlayed: true } : {})
}

const ownCode = (plays: Competition) => plays.teams[0]!.code

/** Los partidos jugados del equipo, con su `id` del servidor. */
export async function ownMatches(world: ScenarioWorld): Promise<ActaMatch[]> {
  const n = notes(world)
  if (n.matches) return n.matches
  const plays = theCompetition(world)
  const rounds = playedRounds(plays).filter((round) => !ownFixture(plays, round).rest)
  n.matches = await Promise.all(rounds.map((round) => actaMatch(world.club, plays, round)))
  return n.matches
}

const ownTeamId = (world: ScenarioWorld) => theTeam(world).id!

/** El rival de un partido, por su `id` en el servidor (como lo escribió la ingesta). */
export function rivalIdOf(world: ScenarioWorld, match: ActaMatch): Promise<string> {
  return rivalTeamId(world.club, (match.side === 'home' ? match.fixture.away : match.fixture.home).code)
}

/** Unos cuantos de una lista, al azar y en su orden: al menos uno. */
function someOf<T>(world: ScenarioWorld, items: T[]): T[] {
  const chosen = items.filter(() => world.random.chance(0.6))
  return chosen.length > 0 ? chosen : [world.random.pick(items)]
}

/** Un gol del equipo o del rival, en un partido jugado al azar. */
async function goal(world: ScenarioWorld, by: 'ours' | 'theirs', fields: Record<string, unknown> = {}) {
  const match = world.random.pick(await ownMatches(world))
  const scoringTeamId = by === 'ours' ? ownTeamId(world) : await rivalIdOf(world, match)
  return addGoal(world.club, { matchId: match.id, scoringTeamId, ...fields })
}

/** Publica los goleadores en la federación falsa y trae la pasada (síncrona, por la competición). */
async function publishLeague(world: ScenarioWorld, rows: { code: string; name: string; team: string; goals: number }[]) {
  const plays = theCompetition(world)
  fakeFederation().publishScorers(plays, rows)
  await expectApi(world.club, 'POST', '/ingestion-runs', { competitionIds: [plays.id] }, 200)
}

/** Goleadores de rivales: nombres inventados y equipos del grupo, sin el del club. */
function rivalScorers(world: ScenarioWorld, goals: number[]) {
  const plays = theCompetition(world)
  const rivals = plays.teams.slice(1)
  return goals.map((count, index) => ({
    code: `9${world.random.int(100000, 999999)}${index}`,
    name: fullName(newPerson(world.random, world.data.players)).toUpperCase(),
    team: world.random.pick(rivals).rawName,
    goals: count,
  }))
}

// ── Lo que se da ─────────────────────────────────────────────────────────────────────────────────────────────

Given('un equipo de mi club ha jugado partidos en la temporada en curso', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  // Con goleadores de la liga, para que salga el recuadro Liga.
  const rows = rivalScorers(this, [9, 7, 5])
  await publishLeague(this, rows)
  notes(this).league = rows
})

Given('un equipo de mi club no ha jugado ningún partido en la temporada en curso', async function (this: ScenarioWorld) {
  const team = await addTeamWithoutCompetition(this.club, this.random, currentSeason(), this.data.teams)
  this.data.teams.push(team)
  this.data.team = team
})

Given('un equipo de mi club tiene 4 goleadores con distinto número de goles en la temporada en curso', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  const matches = await ownMatches(this)
  const lineup = await addLineup(this, 4)
  // Cuatro números distintos, de más a menos.
  const counts = [...new Set(Array.from({ length: 12 }, () => this.random.int(1, 8)))].slice(0, 4)
  while (counts.length < 4) counts.push(Math.max(0, ...counts) + 1)
  counts.sort((a, b) => b - a)
  const scorers = []
  for (const [index, player] of lineup.entries()) {
    // Jugó entre 1 y todos los partidos; sus goles, repartidos entre ellos.
    const played = someOf(this, matches)
    for (const match of played) await convoke(this.club, match, ownTeamId(this), player.player, 'jugado')
    for (let g = 0; g < counts[index]!; g++) {
      await addGoal(this.club, { matchId: this.random.pick(played).id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.player.id })
    }
    scorers.push({ player, goals: counts[index]!, played: played.length })
  }
  notes(this).scorers = scorers
})

Given('uno de los 3 primeros goleadores ha estado convocado sin minutos en algún partido', async function (this: ScenarioWorld) {
  const scorers = notes(this).scorers!
  const matches = await ownMatches(this)
  // Uno de los 3 primeros que no haya jugado todos: el partido que le falta, como «Convocado sin minutos».
  const candidates = scorers.slice(0, 3).filter((s) => s.played < matches.length)
  if (candidates.length === 0) {
    // Todos jugaron todos: se le quita uno al primero, que pasa a «Convocado sin minutos».
    const first = scorers[0]!
    const appearances = await expectApi<{ id: string; playerId: string }[]>(this.club, 'GET', `/appearances?matchId=${matches[0]!.id}`, undefined, 200)
    const mine = appearances.find((a) => a.playerId === first.player.player.id)!
    await expectApi(this.club, 'PATCH', `/appearances/${mine.id}`, { status: 'convocado_sin_minutos' }, 200)
    first.played -= 1
    return
  }
  const scorer = this.random.pick(candidates)
  const appearances = await Promise.all(
    matches.map(async (match) => ({ match, rows: await expectApi<{ playerId: string }[]>(this.club, 'GET', `/appearances?matchId=${match.id}`, undefined, 200) })),
  )
  const free = appearances.find(({ rows }) => !rows.some((row) => row.playerId === scorer.player.player.id))!
  await convoke(this.club, free.match, ownTeamId(this), scorer.player.player, 'convocado_sin_minutos')
})

Given('la federación publica en la competición del equipo goleadores con dos empatados en el segundo puesto', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  const first = this.random.int(8, 12)
  const tied = this.random.int(4, first - 1)
  const rows = rivalScorers(this, [first, tied, tied, this.random.int(1, tied - 1)])
  await publishLeague(this, rows)
  notes(this).league = rows
})

Given('la federación publica en la competición del equipo goleadores, y el mejor del equipo no está entre los 3 primeros', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  const plays = theCompetition(this)
  // El del equipo, con su código de la federación: la sincronización de la plantilla se lo guarda (D-120), y con él
  // el servidor lo reconoce entre los goleadores (D-157).
  const [own] = await addLineup(this, 1)
  fakeFederation().publishRoster(plays, [own!.federation])
  await syncRoster(this.club, this.data.team!, currentSeason())
  const top = rivalScorers(this, [this.random.int(10, 14), this.random.int(8, 9), this.random.int(6, 7), 5])
  const ownGoals = this.random.int(2, 4)
  const rows = [...top, { code: own!.federation.code, name: own!.player.fullName, team: plays.teams[0]!.rawName, goals: ownGoals }]
  await publishLeague(this, rows)
  notes(this).league = rows
  notes(this).ownLeague = { name: own!.player.fullName, goals: ownGoals, position: rows.length }
})

Given('la competición del equipo no tiene goleadores de la federación', async function (this: ScenarioWorld) {
  // La federación falsa no publica ninguno si no se le dice; la pasada lo confirma.
  await teamThatPlayed(this)
  await publishLeague(this, [])
})

Given('un equipo de mi club ha ganado, empatado y perdido partidos en casa y fuera en la temporada en curso', async function (this: ScenarioWorld) {
  await teamThatPlayed(this, true)
})

Given('un equipo de mi club ha jugado más de 5 partidos en la temporada en curso, sin el mismo resultado en todos', async function (this: ScenarioWorld) {
  await teamThatPlayed(this, true)
  const plays = theCompetition(this)
  const outcomes = new Set(streakOf(plays, ownCode(plays), playedRounds(plays).length).map((e) => e.outcome))
  if (playedRounds(plays).length <= 5 || outcomes.size < 2) throw new Error('La competición inventada no tiene más de 5 jornadas con resultados distintos')
})

Given('un equipo de mi club ha marcado y encajado goles en la temporada en curso, unos completados y otros no', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  const zones = ['area_chica', 'area_penalti', 'fuera_area']
  const counts = { scored: 0, scoredDone: 0, conceded: 0, concededDone: 0, ownGoals: 0 }
  for (const by of ['ours', 'theirs'] as const) {
    const done = this.random.int(1, 3)
    const empty = this.random.int(1, 3)
    for (let i = 0; i < done; i++) await goal(this, by, { zone: this.random.pick(zones) })
    for (let i = 0; i < empty; i++) await goal(this, by)
    if (by === 'ours') Object.assign(counts, { scored: done + empty, scoredDone: done })
    else Object.assign(counts, { conceded: done + empty, concededDone: done })
  }
  notes(this).goals = counts
})

const ZONE_CASES: Record<string, Record<string, unknown>> = {
  'en el área pequeña': { zone: 'area_chica' },
  'en el área grande, de jugada': { zone: 'area_penalti', playType: 'juego_abierto' },
  'de penalti': { zone: 'area_penalti', playType: 'penalti' },
  'fuera del área': { zone: 'fuera_area' },
}

Given(/^un equipo de mi club ha marcado en la temporada en curso un solo gol completado, (en el área pequeña|en el área grande, de jugada|de penalti|fuera del área)$/, async function (this: ScenarioWorld, where: string) {
  await teamThatPlayed(this)
  await goal(this, 'ours', ZONE_CASES[where])
})

Given(/^un equipo de mi club ha marcado en la temporada en curso goles completados en el área grande, (uno de ellos en propia puerta del rival|ninguno en propia puerta)$/, async function (this: ScenarioWorld, which: string) {
  await teamThatPlayed(this)
  const count = this.random.int(2, 4)
  const own = which.startsWith('uno') ? 1 : 0
  for (let i = 0; i < count; i++) await goal(this, 'ours', { zone: 'area_penalti', ...(i < own ? { ownGoal: true } : {}) })
  notes(this).goals = { scored: count, scoredDone: count, conceded: 0, concededDone: 0, ownGoals: own }
})

Given('un equipo de mi club ha marcado en la temporada en curso un solo gol, tras falta y sin lado del ataque', async function (this: ScenarioWorld) {
  await teamThatPlayed(this)
  await goal(this, 'ours', { playType: 'tras_falta' })
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

const statisticsPath = (world: ScenarioWorld) => `/temporadas/${inAddress(currentSeason())}/equipos/${theTeam(world).id}/estadisticas`
const tab = (world: ScenarioWorld) => world.page.getByRole('region', { name: 'Estadísticas' })

When('abro la pestaña Estadísticas de la ficha del equipo, en la temporada en curso', async function (this: ScenarioWorld) {
  await this.page.goto(this.clubUrl(statisticsPath(this)))
  await statisticsLoaded(this)
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

const region = (world: ScenarioWorld, name: string) => tab(world).getByRole('region', { name, exact: true })
const block = (world: ScenarioWorld, which: string) => region(world, which === 'marcados' ? 'Goles marcados' : 'Goles encajados')

Then('la pestaña Estadísticas tiene el recuadro Equipo, el recuadro Liga y la tabla Rendimiento', async function (this: ScenarioWorld) {
  await statisticsLoaded(this)
  await this.check('el recuadro Equipo', () => shows(region(this, 'Equipo'), 'el recuadro Equipo'))
  await this.check('el recuadro Liga', () => shows(region(this, 'Liga'), 'el recuadro Liga'))
  await this.check('la tabla Rendimiento', () => shows(tab(this).getByRole('table', { name: 'Rendimiento' }), 'la tabla Rendimiento'))
})

Then('la pestaña Estadísticas tiene el bloque de goles marcados y el bloque de goles encajados', async function (this: ScenarioWorld) {
  for (const which of ['marcados', 'encajados']) {
    await this.check(`el bloque de goles ${which}`, () => shows(block(this, which), `el bloque de goles ${which}`))
  }
})

Then('la pestaña Estadísticas dice que el equipo aún no ha jugado', async function (this: ScenarioWorld) {
  await this.check('el aviso', () => shows(tab(this).getByText('El equipo aún no ha jugado ningún partido esta temporada.'), 'el aviso'))
})

Then('la pestaña Estadísticas no tiene el bloque de goles marcados', async function (this: ScenarioWorld) {
  await this.check('el bloque de goles marcados', () => absent(block(this, 'marcados'), 'el bloque de goles marcados'))
})

Then('la pestaña Estadísticas no tiene el recuadro Liga', async function (this: ScenarioWorld) {
  await this.check('el recuadro Liga', () => absent(region(this, 'Liga'), 'el recuadro Liga'))
})

Then('la pestaña Estadísticas tiene el recuadro Equipo', async function (this: ScenarioWorld) {
  await this.check('el recuadro Equipo', () => shows(region(this, 'Equipo'), 'el recuadro Equipo'))
})

/** Las filas de un recuadro de goleadores: lo que dice cada una, sin espacios de más. */
async function lines(list: Locator): Promise<string[]> {
  return (await list.locator('li').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim())
}

const goalsText = (goals: number) => `${goals} ${goals === 1 ? 'gol' : 'goles'}`

Then('el recuadro Equipo tiene a los 3 primeros goleadores, de más a menos goles', async function (this: ScenarioWorld) {
  const expected = notes(this).scorers!.slice(0, 3).map((s) => shownName(s.player.player.fullName))
  await this.check('los goleadores', () =>
    becomes(this.page, async () => (await region(this, 'Equipo').getByRole('link').allInnerTexts()).map((t) => t.trim()).join(' | '), expected.join(' | '), 'los goleadores'),
  )
})

Then('cada goleador del recuadro Equipo tiene sus goles y su media entre sus partidos jugados', async function (this: ScenarioWorld) {
  const expected = notes(this).scorers!.slice(0, 3).map(({ player, goals, played }) => {
    const average = played === 0 ? '—' : `${(goals / played).toFixed(2).replace('.', ',')} goles por partido`
    return `${shownName(player.player.fullName)} ${goalsText(goals)} Prom.: ${average} · ${played} ${played === 1 ? 'jugado' : 'jugados'}`
  })
  await this.check('cada goleador', () => becomes(this.page, () => lines(region(this, 'Equipo')).then((l) => l.join(' | ')), expected.join(' | '), 'el recuadro Equipo'))
})

Then('el recuadro Liga tiene a los 3 primeros goleadores de la federación, con su equipo y sus goles', async function (this: ScenarioWorld) {
  const top = notes(this).league!.slice(0, 3)
  const rows = () => lines(region(this, 'Liga').locator('ol'))
  // Los empatados, en el orden que elija el servidor: cada uno, en la fila que lleve su nombre.
  await becomes(this.page, async () => (await rows()).length, top.length, 'las filas del recuadro Liga')
  for (const [index, row] of top.entries()) {
    await this.check(`el ${index + 1}º`, async () => {
      const seen = (await rows()).find((line) => line.includes(shownName(row.name))) ?? '(ninguno)'
      for (const part of [shownName(row.name), goalsText(row.goals)]) {
        if (!seen.includes(part)) throw new Error(`dice «${seen}», y se esperaba que dijera «${part}»`)
      }
      // El equipo, tal cual lo publica la federación o con la letra sin comillas.
      if (!seen.includes(row.team) && !seen.includes(row.team.replace(/ '([A-Z])'$/, ' $1'))) throw new Error(`dice «${seen}», sin su equipo «${row.team}»`)
    })
  }
})

Then('los dos empatados del recuadro Liga tienen el mismo puesto', async function (this: ScenarioWorld) {
  const positions = () => region(this, 'Liga').locator('ol li .position').allInnerTexts()
  await this.check('los puestos', () => becomes(this.page, async () => (await positions()).join(' '), '1º 2º 2º', 'los puestos'))
})

Then('el recuadro Liga tiene debajo, resaltado, al mejor goleador del equipo', async function (this: ScenarioWorld) {
  const own = notes(this).ownLeague!
  const below = region(this, 'Liga').locator('.below')
  await this.check('debajo', () => contains(this.page, () => below.innerText(), shownName(own.name), 'el de debajo'))
  await this.check('resaltado', () => contains(this.page, () => below.innerText(), 'El mejor del equipo', 'el de debajo'))
})

Then('el mejor goleador del equipo tiene en el recuadro Liga su puesto en la liga', async function (this: ScenarioWorld) {
  const own = notes(this).ownLeague!
  await this.check('su puesto', () => becomes(this.page, () => region(this, 'Liga').locator('.below .position').innerText(), `${own.position}º`, 'su puesto'))
})

/** Lo que tiene que decir una fila de la tabla Rendimiento: J, G, E, P, GF, GC y Pts. */
function performanceOf(plays: Competition, where: 'Total' | 'En casa' | 'Fuera'): string {
  const own = ownCode(plays)
  const games = playedRounds(plays)
    .map((round) => ownFixture(plays, round))
    .filter((m) => m.score && !m.rest)
    .filter((m) => where === 'Total' || (where === 'En casa') === (m.home.code === own))
  let [won, drawn, lost, gf, gc] = [0, 0, 0, 0, 0]
  for (const m of games) {
    const [mine, theirs] = m.home.code === own ? [m.score!.home, m.score!.away] : [m.score!.away, m.score!.home]
    gf += mine
    gc += theirs
    if (mine > theirs) won++
    else if (mine === theirs) drawn++
    else lost++
  }
  return [games.length, won, drawn, lost, gf, gc, won * 3 + drawn].join(' ')
}

const performanceRow = (world: ScenarioWorld, label: string) =>
  tab(world).getByRole('table', { name: 'Rendimiento' }).getByRole('row').filter({ has: world.page.getByRole('rowheader', { name: label, exact: true }) })

async function figuresOf(world: ScenarioWorld, label: string): Promise<string> {
  return (await performanceRow(world, label).locator('td.number').allInnerTexts()).map((t) => t.trim()).join(' ')
}

Then(/^la fila "(Total)" de la tabla Rendimiento tiene los partidos jugados, ganados, empatados, perdidos, los goles a favor, en contra y los puntos$/, async function (this: ScenarioWorld, label: 'Total') {
  const expected = performanceOf(theCompetition(this), label)
  await this.check(label, () => becomes(this.page, () => figuresOf(this, label), expected, `la fila «${label}»`))
})

Then(/^la fila "(En casa|Fuera)" de la tabla Rendimiento tiene lo mismo, de los partidos (?:en casa|fuera)$/, async function (this: ScenarioWorld, label: 'En casa' | 'Fuera') {
  const expected = performanceOf(theCompetition(this), label)
  await this.check(label, () => becomes(this.page, () => figuresOf(this, label), expected, `la fila «${label}»`))
})

Then('la racha de la fila "Total" de la tabla Rendimiento tiene los resultados de los 5 últimos partidos, el más reciente a la izquierda', async function (this: ScenarioWorld) {
  const plays = theCompetition(this)
  const expected = streakOf(plays, ownCode(plays), playedRounds(plays).length).map((entry) => streakLabel(entry)).join(' | ')
  const heard = async () =>
    (await performanceRow(this, 'Total').getByRole('listitem').locator('.visually-hidden').allInnerTexts())
      // «Victoria en la jornada 7 · ver el acta»: lo de después del punto es adónde lleva (DW-45).
      .map((text) => text.split(' · ')[0]!.trim())
      .join(' | ')
  await this.check('la racha', () => becomes(this.page, heard, expected, 'la racha'))
})

Then(/^la cabecera del bloque de goles (marcados|encajados) dice "Completados:" con los completados y el total de (?:marcados|encajados)$/, async function (this: ScenarioWorld, which: string) {
  const g = notes(this).goals!
  const [done, total] = which === 'marcados' ? [g.scoredDone, g.scored] : [g.concededDone, g.conceded]
  await this.check('la cabecera', () => becomes(this.page, () => block(this, which).locator('.heading').innerText(), `Completados: ${done} de ${total}`, 'la cabecera'))
})

/** Las cifras de un grupo del texto del bloque («Zona», «Jugada»…): etiqueta → cifra. */
async function groupOf(world: ScenarioWorld, which: string, title?: string): Promise<[string, string][]> {
  const groups = block(world, which).locator('section.group')
  const scope = title ? groups.filter({ has: world.page.getByRole('heading', { name: title, exact: true }) }) : groups
  const pairs: [string, string][] = []
  for (const line of await scope.locator('dl > div').all()) {
    pairs.push([(await line.locator('dt').innerText()).trim(), (await line.locator('dd').innerText()).trim()])
  }
  return pairs
}

const ZONES = ['Área pequeña', 'Área grande', 'Penalti', 'Fuera del área']

Then(/^la cifra "([^"]+)" del bloque de goles (marcados|encajados) es (\d+)$/, async function (this: ScenarioWorld, label: string, which: string, count: number | string) {
  // «Penalti» sale en la zona y en la jugada: las dos cuentan el mismo gol.
  await this.check(`«${label}»`, () =>
    becomes(
      this.page,
      async () => [...new Set((await groupOf(this, which)).filter(([l]) => l === label).map(([, v]) => v))].join(' y '),
      String(count),
      `«${label}»`,
    ),
  )
})

Then(/^las demás zonas del bloque de goles (marcados|encajados) son 0$/, async function (this: ScenarioWorld, which: string) {
  await block(this, which).waitFor()
  const zones = await groupOf(this, which, 'Zona')
  const nonZero = zones.filter(([label, value]) => ZONES.includes(label) && value !== '0' && value !== '1')
  // La del escenario vale 1; las demás, 0.
  const ones = zones.filter(([, value]) => value === '1')
  await this.check('las demás zonas', async () => {
    if (nonZero.length > 0 || ones.length !== 1) throw new Error(`son ${JSON.stringify(zones)}`)
  })
})

Then(/^la cabecera del bloque de goles marcados (dice|no dice) "\(?([^")]+)\)?"$/, async function (this: ScenarioWorld, says: string, text: string) {
  const heading = () => block(this, 'marcados').locator('.heading').innerText()
  await block(this, 'marcados').waitFor()
  await this.check('la cabecera', async () => {
    const seen = await heading()
    if (seen.includes(text) !== (says === 'dice')) throw new Error(`dice «${seen}»`)
  })
})

Then(/^la cifra "Área grande" del bloque de goles marcados cuenta todos, con "\(1 pp\)"$/, async function (this: ScenarioWorld) {
  const g = notes(this).goals!
  await this.check('«Área grande»', () =>
    becomes(this.page, async () => (await groupOf(this, 'marcados', 'Zona')).find(([l]) => l === 'Área grande')?.[1] ?? '', `${g.scored} (1 pp)`, '«Área grande»'),
  )
})

Then('la cifra "Área grande" del bloque de goles marcados no tiene "pp"', async function (this: ScenarioWorld) {
  const g = notes(this).goals!
  await this.check('«Área grande»', () =>
    becomes(this.page, async () => (await groupOf(this, 'marcados', 'Zona')).find(([l]) => l === 'Área grande')?.[1] ?? '', String(g.scored), '«Área grande»'),
  )
})

Then('el dibujo del área del bloque de goles marcados no tiene ningún gol tras falta en ningún lado', async function (this: ScenarioWorld) {
  const figures = block(this, 'marcados').locator('svg text[data-hueco^="hueco-tras-falta-"]')
  await this.check('los tres lados', () => becomes(this.page, async () => (await figures.allTextContents()).join(' '), '0 0 0', 'tras una falta, en el dibujo'))
})
