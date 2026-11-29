// La disponibilidad en la Plantilla y el aviso de las ausencias en la convocatoria del acta (plan R8, DW-29, DW-31,
// DW-32; plantilla.feature y acta-convocatoria.feature). Las ausencias se apuntan por la API (absences.ts).
import { Given, Then } from '@cucumber/cucumber'
import { absenceNames, type AbsenceType, plusDays, type ScenarioAbsence, shownDay } from '../support/absences.ts'
import { convoke } from '../support/acta.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import { shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { otherTeamWithPlayers, lineupRow, playerIn, thePlayer as thePlayerOfActa } from './acta-convocatoria.steps.ts'
import { matchNamed } from './acta.steps.ts'
import { absenceFor, daysAgo, daysAhead } from './ausencias.steps.ts'
import { addThePlayer, rowOfPlayer, thePlayer } from './plantilla.steps.ts'
import { theTeam } from './portada.steps.ts'

const notes = (world: ScenarioWorld) => world.data.ausencias

// ── La columna «Disponibilidad» de la Plantilla ──────────────────────────────────────────────────────────────

const availabilityCell = (world: ScenarioWorld) => rowOfPlayer(world, thePlayer(world)).locator('td.availability')
const availabilityText = async (world: ScenarioWorld) => {
  await shows(rowOfPlayer(world, thePlayer(world)), 'la fila del jugador')
  return (await availabilityCell(world).innerText()).replace(/\s+/g, ' ').trim()
}
/** La línea de una ausencia, como la escribe la columna: «Lesión · desde 5 dic · vuelve 6 ene». */
const lineOf = (absence: Pick<ScenarioAbsence, 'type' | 'startDate'>, back?: string | null) =>
  `${absenceNames[absence.type]} · desde ${shownDay(absence.startDate, false)} · ${back ? `vuelve ${shownDay(back, false)}` : 'sin fecha de vuelta'}`

const anyType = (world: ScenarioWorld): AbsenceType => world.random.pick(['lesion', 'enfermedad', 'sancion', 'otro'] as const)

Given(
  /^un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia (en curso|que aún no ha empezado), con vuelta prevista$/,
  async function (this: ScenarioWorld, shape: string) {
    await addThePlayer(this, {})
    const startDate = shape === 'en curso' ? daysAgo(this, 1, 20) : daysAhead(this, 1, 10)
    await absenceFor(this, { type: anyType(this), startDate, expectedReturnDate: plusDays(startDate, this.random.int(21, 40)) })
  },
)

Given(
  'un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia en curso, con la vuelta posterior a hoy y una vuelta prevista distinta',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    const actualReturnDate = daysAhead(this, 1, 10)
    await absenceFor(this, {
      type: anyType(this),
      startDate: daysAgo(this, 1, 20),
      actualReturnDate,
      expectedReturnDate: plusDays(actualReturnDate, this.random.int(5, 20)),
    })
  },
)

Given(
  'un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una lesión en curso y una sanción que aún no ha empezado',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    await absenceFor(this, { type: 'lesion', startDate: daysAgo(this, 1, 20) })
    await absenceFor(this, { type: 'sancion', startDate: daysAhead(this, 1, 10) })
  },
)

Then('la columna Disponibilidad de la fila del jugador dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () => contains(this.page, () => availabilityText(this), text, 'la columna Disponibilidad'))
})

Then(
  'la columna Disponibilidad de la fila del jugador tiene el motivo, el inicio y la vuelta prevista de la ausencia',
  async function (this: ScenarioWorld) {
    const absence = notes(this).absence!
    const line = lineOf(absence, absence.expectedReturnDate)
    await this.check('su línea', () => contains(this.page, () => availabilityText(this), line, 'la columna Disponibilidad'))
  },
)

Then('la columna Disponibilidad de la fila del jugador está vacía', async function (this: ScenarioWorld) {
  // Con la tabla ya en pantalla, se espera a que lleguen las ausencias: la petición va aparte.
  await this.page.waitForLoadState('networkidle')
  await this.check('vacía', () => becomes(this.page, () => availabilityText(this), '', 'la columna Disponibilidad'))
})

Then('la columna Disponibilidad de la fila del jugador tiene la vuelta, no la vuelta prevista', async function (this: ScenarioWorld) {
  const absence = notes(this).absence!
  await this.check('la vuelta', () => contains(this.page, () => availabilityText(this), lineOf(absence, absence.actualReturnDate), 'la columna'))
  await this.check('sin la vuelta prevista', async () => {
    const seen = await availabilityText(this)
    if (seen.includes(`vuelve ${shownDay(absence.expectedReturnDate!, false)}`)) throw new Error(`la columna dice «${seen}»`)
  })
})

/** Los bloques de la columna, en orden: su rótulo y sus líneas. */
async function blocks(world: ScenarioWorld): Promise<string[]> {
  await shows(availabilityCell(world).locator('.block'), 'la disponibilidad')
  return (await availabilityCell(world).locator('.block').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim())
}

Then(
  /^la columna Disponibilidad de la fila del jugador dice (primero|después) "([^"]+)" con la (lesión|sanción)$/,
  async function (this: ScenarioWorld, when: string, label: string, what: string) {
    const index = when === 'primero' ? 0 : 1
    const name = what === 'lesión' ? 'Lesión' : 'Sanción'
    await this.check(`${when}, «${label}» con la ${what}`, async () => {
      const seen = (await blocks(this))[index] ?? ''
      if (!seen.startsWith(label) || !seen.includes(name)) throw new Error(`el bloque ${index + 1} dice «${seen}»`)
    })
  },
)

/** El refuerzo del escenario: el de las actas del equipo (acta-enlaces) o el apuntado en el partido (acta). */
function theReinforcement(world: ScenarioWorld): ScenarioPlayer {
  const filled = world.data.acta.filled as { reinforcing?: { player: ScenarioPlayer } } | undefined
  const player = filled?.reinforcing?.player ?? world.data.acta.reinforcement
  if (!player) throw new Error('El escenario no tiene ningún refuerzo')
  return player
}

Given('el refuerzo tiene una ausencia en curso', async function (this: ScenarioWorld) {
  await absenceFor(this, { type: anyType(this), startDate: daysAgo(this, 1, 20) }, theReinforcement(this))
})

Then('la fila del refuerzo no dice {string}', async function (this: ScenarioWorld, text: string) {
  const row = this.page
    .getByRole('table', { name: /^Refuerzos de / })
    .locator('tbody tr')
    .filter({ hasText: shownName(theReinforcement(this).fullName) })
  await this.check(`sin «${text}»`, async () => {
    await shows(row, 'la fila del refuerzo')
    await this.page.waitForLoadState('networkidle')
    await absent(row.filter({ hasText: text }), `«${text}» en la fila del refuerzo`)
  })
})

// ── El aviso en la convocatoria del acta ─────────────────────────────────────────────────────────────────────

/** El día del partido por jugar, `AAAA-MM-DD`. */
const matchDay = (world: ScenarioWorld) => matchNamed(world, 'el partido por jugar').round.date.toISOString().slice(0, 10)
const typeNamed: Record<string, AbsenceType> = { lesión: 'lesion', enfermedad: 'enfermedad', sanción: 'sancion', 'otro motivo': 'otro' }

/** Una ausencia que cubre el día del partido: empieza de uno a diez días antes, sin vuelta. */
const covering = (world: ScenarioWorld, type: AbsenceType) => ({ type, startDate: plusDays(matchDay(world), -world.random.int(1, 10)) })

async function unconvoked(world: ScenarioWorld): Promise<ScenarioPlayer> {
  return playerIn(world, 'el partido por jugar', 'No convocado')
}

Given(
  /^un jugador de la plantilla sin convocar tiene una (lesión|enfermedad|sanción) que cubre el día del partido$/,
  async function (this: ScenarioWorld, what: string) {
    await absenceFor(this, covering(this, typeNamed[what]!), await unconvoked(this))
  },
)

Given('un jugador de la plantilla sin convocar tiene una ausencia de otro motivo que cubre el día del partido', async function (this: ScenarioWorld) {
  await absenceFor(this, covering(this, 'otro'), await unconvoked(this))
})

Given('un jugador de la plantilla sin convocar tiene una lesión y una sanción que cubren el día del partido', async function (this: ScenarioWorld) {
  const player = await unconvoked(this)
  await absenceFor(this, covering(this, 'lesion'), player)
  await absenceFor(this, covering(this, 'sancion'), player)
})

Given('un jugador de la plantilla sin convocar tiene una lesión que empieza después del partido', async function (this: ScenarioWorld) {
  await absenceFor(this, { type: 'lesion', startDate: plusDays(matchDay(this), this.random.int(1, 5)) }, await unconvoked(this))
})

Given('un jugador de la plantilla sin convocar tiene una lesión con la vuelta anterior al partido', async function (this: ScenarioWorld) {
  const startDate = plusDays(matchDay(this), -this.random.int(5, 10))
  await absenceFor(this, { type: 'lesion', startDate, actualReturnDate: plusDays(matchDay(this), -this.random.int(1, 4)) }, await unconvoked(this))
})

Given('el jugador convocado tiene una lesión que cubre el día del partido', async function (this: ScenarioWorld) {
  await absenceFor(this, covering(this, 'lesion'), thePlayerOfActa(this))
})

Given('en el partido por jugar hay un refuerzo apuntado', async function (this: ScenarioWorld) {
  const { players } = await otherTeamWithPlayers(this, 1)
  await convoke(this.club, matchNamed(this, 'el partido por jugar'), theTeam(this).id!, players[0]!, 'convocado_sin_minutos')
})

Given('el refuerzo tiene una lesión que cubre el día del partido', async function (this: ScenarioWorld) {
  await absenceFor(this, covering(this, 'lesion'), theReinforcement(this))
})

const noticeOf = (world: ScenarioWorld, player: Pick<ScenarioPlayer, 'id'>) => lineupRow(world, player).locator('.absence')

Then('la fila del jugador tiene el aviso de {string}, con su inicio', async function (this: ScenarioWorld, what: string) {
  const type = typeNamed[what]!
  const absence = notes(this).all.find((a) => a.playerId === thePlayerOfActa(this).id && a.type === type)!
  const expected = `${absenceNames[type]} desde ${shownDay(absence.startDate, false)}`
  await this.check(`el aviso «${expected}»`, () =>
    contains(this.page, async () => ((await noticeOf(this, thePlayerOfActa(this)).count()) ? await noticeOf(this, thePlayerOfActa(this)).innerText() : ''), expected, 'el aviso'),
  )
})

Then('la fila del jugador no tiene aviso de ausencia', async function (this: ScenarioWorld) {
  await this.check('sin aviso', async () => {
    await shows(lineupRow(this, thePlayerOfActa(this)), 'la fila del jugador')
    await this.page.waitForLoadState('networkidle')
    await absent(noticeOf(this, thePlayerOfActa(this)), 'el aviso de ausencia')
  })
})

Then('la casilla de la fila del jugador no está marcada', async function (this: ScenarioWorld) {
  await this.check('la casilla, sin marcar', async () => {
    await shows(lineupRow(this, thePlayerOfActa(this)), 'la fila del jugador')
    await this.page.waitForLoadState('networkidle')
    await becomes(this.page, () => lineupRow(this, thePlayerOfActa(this)).getByRole('checkbox').isChecked(), false, 'la casilla')
  })
})

Then(/^la fila del jugador tiene elegido «(Baja médica|Sancionado)» en «Apuntar como»$/, async function (this: ScenarioWorld, choice: string) {
  const button = lineupRow(this, thePlayerOfActa(this)).getByRole('group', { name: /^Apuntar como/ }).getByRole('button', { name: choice })
  await this.check(`«${choice}» elegido`, () => becomes(this.page, () => button.getAttribute('aria-pressed'), 'true', `«${choice}»`))
})

Then('la fila del refuerzo no tiene aviso de ausencia', async function (this: ScenarioWorld) {
  await this.check('el refuerzo, sin aviso', async () => {
    await shows(lineupRow(this, theReinforcement(this)), 'la fila del refuerzo')
    await this.page.waitForLoadState('networkidle')
    await absent(noticeOf(this, theReinforcement(this)), 'el aviso de ausencia')
  })
})
