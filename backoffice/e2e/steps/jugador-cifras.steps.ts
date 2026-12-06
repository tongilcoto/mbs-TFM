// Las cifras y los goles del jugador en su ficha (plan R10, decisión 7; D-156, DW-43). Lo apuntado, por la API, como en
// las cifras de la Plantilla (plantilla-cifras.steps.ts); lo esperado, de lo apuntado.
import { Given, Then } from '@cucumber/cucumber'
import { actaMatch, addGoal, convoke } from '../support/acta.ts'
import { ownFixture, playedRounds } from '../support/expected.ts'
import { expectApi } from '../support/club-api.ts'
import { absent, becomes, shows } from '../support/look.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addTeamThatPlayed } from './ficha.steps.ts'
import { convokeIn, expected, sanctionYellows, thePlayer, yellows } from './plantilla-cifras.steps.ts'
import { theTeam } from './portada.steps.ts'

const ownTeamId = (world: ScenarioWorld) => theTeam(world).id!

// ── Lo que se da ─────────────────────────────────────────────────────────────────────────────────────────────

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con partidos jugados y sin minutos, goles, asistencias y amarillas', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, this.random.int(2, 4), 'jugado')
  const bench = await convokeIn(this, this.random.int(1, 3), 'convocado_sin_minutos')
  const goals = this.random.int(1, 4)
  for (let i = 0; i < goals; i++) await addGoal(this.club, { matchId: this.random.pick(played).id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id })
  const assists = this.random.int(1, 2)
  for (let i = 0; i < assists; i++) {
    await addGoal(this.club, { matchId: this.random.pick(played).id, scoringTeamId: ownTeamId(this), assisted: true, assistPlayerId: player.id })
  }
  Object.assign(expected(this), { played: played.length, benchOnly: bench.length, goals, assists })
  await yellows(this, this.random.int(1, 3))
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con varios partidos jugados, solo uno con minutos', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, this.random.int(2, 4), 'jugado')
  // Al primero se le apuntan los minutos, corrigiendo su convocatoria.
  const minutes = this.random.int(10, 80)
  const rows = await expectApi<{ id: string; playerId: string }[]>(this.club, 'GET', `/appearances?matchId=${played[0]!.id}`, undefined, 200)
  const mine = rows.find((row) => row.playerId === player.id)!
  await expectApi(this.club, 'PATCH', `/appearances/${mine.id}`, { minutes }, 200)
  Object.assign(expected(this), { played: played.length, minutes })
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con partidos jugados que nunca ha sido «Nuestro portero»', async function (this: ScenarioWorld) {
  await convokeIn(this, this.random.int(1, 3), 'jugado')
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con amarillas, una o más', async function (this: ScenarioWorld) {
  await yellows(this, this.random.int(1, 4))
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con amarillas, las justas para que le falten 3 para el final del tramo', async function (this: ScenarioWorld) {
  await sanctionYellows(this, 3)
})

Given('un jugador de un equipo de mi club ha jugado en la temporada en curso con su equipo y de refuerzo con otro equipo de mi club', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const ours = await convokeIn(this, this.random.int(1, 3), 'jugado')
  const [team, competition] = [this.data.team!, this.data.competition!]
  await addTeamThatPlayed(this)
  const [otherTeam, otherPlays] = [this.data.team!, this.data.competition!]
  Object.assign(this.data, { team, competition })
  const rounds = playedRounds(otherPlays).filter((round) => !ownFixture(otherPlays, round).rest)
  const reinforced = await Promise.all(rounds.slice(0, this.random.int(1, 2)).map((round) => actaMatch(this.club, otherPlays, round)))
  for (const match of reinforced) await convoke(this.club, match, otherTeam.id!, player, 'jugado')
  Object.assign(expected(this), { played: ours.length + reinforced.length, ownPlayed: ours.length, reinforcedPlayed: reinforced.length })
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador que solo ha jugado con su equipo', async function (this: ScenarioWorld) {
  await convokeIn(this, this.random.int(1, 3), 'jugado')
})

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con goles marcados y ninguno en propia puerta', async function (this: ScenarioWorld) {
  const player = await thePlayer(this)
  const played = await convokeIn(this, 2, 'jugado')
  for (const match of played) {
    await addGoal(this.club, { matchId: match.id, scoringTeamId: ownTeamId(this), scorerPlayerId: player.id, zone: 'area_penalti' })
  }
})

// ── Lo que se ve ─────────────────────────────────────────────────────────────────────────────────────────────

const section = (world: ScenarioWorld, name: string | RegExp) => world.page.getByRole('main').getByRole('region', { name, exact: typeof name === 'string' })
const firstStats = (world: ScenarioWorld) => world.page.getByRole('main').locator('section.stats').first()

/** Un recuadro de una sección de cifras: su cifra y su nota. */
async function box(world: ScenarioWorld, label: string, where = firstStats(world)) {
  const found = where.locator('.box').filter({ has: world.page.locator('dt', { hasText: new RegExp(`^${label}$`) }) })
  await found.waitFor()
  const value = (await found.locator('dd.value').innerText()).trim()
  const note = (await found.locator('dd.note').count()) > 0 ? (await found.locator('dd.note').innerText()).trim() : ''
  return { value, note }
}

function boxSays(world: ScenarioWorld, label: string, value: string | number, where?: ReturnType<typeof firstStats>) {
  return world.check(`«${label}»`, () => becomes(world.page, async () => (await box(world, label, where)).value, String(value), `«${label}»`))
}

/** «0,33»: como la ficha, con coma y sin ceros de más. */
const decimal = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

Then('las cifras de la ficha tienen sus partidos jugados y sin minutos', async function (this: ScenarioWorld) {
  await boxSays(this, 'Jugados', expected(this).played!)
  await boxSays(this, 'Sin minutos', expected(this).benchOnly!)
})

Then('las cifras de la ficha tienen sus goles, con su media entre los partidos jugados', async function (this: ScenarioWorld) {
  const { goals, played } = expected(this)
  await boxSays(this, 'Goles', goals!)
  await this.check('la media', () => becomes(this.page, async () => (await box(this, 'Goles')).note, `${decimal(goals! / played!)} por partido`, 'la media'))
})

Then('las cifras de la ficha tienen sus asistencias y sus amarillas', async function (this: ScenarioWorld) {
  await boxSays(this, 'Asistencias', expected(this).assists!)
  await boxSays(this, 'Amarillas', expected(this).yellows!)
})

Then('el recuadro de los minutos de la ficha tiene los minutos de ese partido', async function (this: ScenarioWorld) {
  await boxSays(this, 'Minutos', (expected(this) as { minutes: number }).minutes)
})

Then('el recuadro de los minutos de la ficha dice "apuntados en 1 de" y sus partidos jugados', async function (this: ScenarioWorld) {
  const played = expected(this).played!
  const text = `apuntados en 1 de ${played} ${played === 1 ? 'partido' : 'partidos'}`
  await this.check('la nota', () => becomes(this.page, async () => (await box(this, 'Minutos')).note, text, 'la nota de los minutos'))
})

Then('el recuadro de los encajados de la ficha dice "—"', async function (this: ScenarioWorld) {
  await boxSays(this, 'Encajados', '—')
})

// El escenario lo cita dentro de una frase, en minúscula; la ficha lo escribe como un recuadro, en mayúscula.
Then(/^el recuadro «Sanción a» de la ficha dice "([^"]+)"$/, async function (this: ScenarioWorld, text: string) {
  await this.check('«Sanción a»', () =>
    becomes(this.page, async () => (await box(this, 'Sanción a')).value.toLowerCase(), text.toLowerCase(), '«Sanción a»'),
  )
})

Then('las cifras de la ficha empiezan por el total de la temporada, con lo de los dos equipos', async function (this: ScenarioWorld) {
  await this.check('la primera sección', () => becomes(this.page, () => firstStats(this).locator('h2').innerText(), 'Total de la temporada', 'la primera sección'))
  await boxSays(this, 'Jugados', expected(this).played!)
})

Then('las cifras de la ficha tienen después una sección con su equipo y otra con el otro equipo', async function (this: ScenarioWorld) {
  const { ownPlayed, reinforcedPlayed } = expected(this) as { ownPlayed: number; reinforcedPlayed: number }
  const own = section(this, /^Con el .+ \(su equipo\)$/)
  const other = section(this, /^Con el .+ \(de refuerzo\)$/)
  await this.check('la de su equipo', () => shows(own, 'la sección de su equipo'))
  await this.check('la del otro equipo', () => shows(other, 'la sección del otro equipo'))
  await boxSays(this, 'Jugados', ownPlayed, own)
  await boxSays(this, 'Jugados', reinforcedPlayed, other)
})

Then('las cifras de la ficha tienen una sola sección, sin total de la temporada', async function (this: ScenarioWorld) {
  await this.check('una sección', () => becomes(this.page, () => this.page.getByRole('main').locator('section.stats').count(), 1, 'las secciones de cifras'))
  await this.check('sin total', () => absent(section(this, 'Total de la temporada'), 'el total de la temporada'))
})

Then('la sección «Goles marcados» de la ficha tiene el dibujo del área y sus cifras', async function (this: ScenarioWorld) {
  const scored = section(this, 'Goles marcados')
  await this.check('el dibujo', () => shows(scored.locator('svg').first(), 'el dibujo del área'))
  await this.check('sus cifras', () => shows(scored.getByRole('heading', { name: 'Zona', exact: true }), 'las cifras de la zona'))
})

Then('la sección «Goles en propia puerta» de la ficha dice "Ninguno" y no tiene el dibujo', async function (this: ScenarioWorld) {
  const own = section(this, 'Goles en propia puerta')
  await this.check('«Ninguno»', () => shows(own.getByText('Ninguno', { exact: true }), '«Ninguno»'))
  await this.check('sin dibujo', () => absent(own.locator('svg'), 'el dibujo'))
})
