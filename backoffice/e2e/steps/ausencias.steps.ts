// Las ausencias de un jugador, en su ficha (plan R8, §3; ausencias.feature). Los jugadores se dan de alta por la API
// (players.ts) y sus ausencias de antes de cada escenario, también (absences.ts); las fechas, contadas desde hoy en
// Madrid. Lo que se compara se lee de lo apuntado o de lo escrito, en `world.data.ausencias`.
import { Given, Then, When } from '@cucumber/cucumber'
import {
  type AbsenceType,
  absenceNames,
  addAbsence,
  plusDays,
  type ScenarioAbsence,
  shownDay,
  today,
  typedDay,
} from '../support/absences.ts'
import { addTeamWithoutCompetition, linkTeam, moveRowToSeason } from '../support/club-data.ts'
import { calendarWithRest, competition, currentSeason, pastSeason, type Season } from '../support/invented.ts'
import { absent, becomes, contains, shows } from '../support/look.ts'
import { shownName, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { addOne, addRosterTeam, addThePlayer, playerPath, thePlayer } from './plantilla.steps.ts'
import { theTeam } from './portada.steps.ts'

// ── Dónde está cada cosa ─────────────────────────────────────────────────────────────────────────────────────

const section = (world: ScenarioWorld) => world.page.getByRole('region', { name: 'Ausencias', exact: true })
const badge = (world: ScenarioWorld) => section(world).locator('.availability')
const tableRows = (world: ScenarioWorld) => section(world).locator('tbody tr')
/** Las celdas de una fila, detrás del motivo: el estado, el inicio, la vuelta prevista, la vuelta, el comentario. */
const cell = { state: 0, start: 1, expected: 2, back: 3, comment: 4 } as const
const formDialog = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: /^(Apuntar|Corregir) / })
const dischargeDialog = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: 'Dar de alta' })
const deleteDialog = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: 'Borrar la ausencia' })
/** Los campos de fecha del formulario, por su etiqueta. */
const dateIds: Record<string, string> = { Desde: 'absence-start', 'Vuelta prevista': 'absence-expected', Vuelta: 'absence-actual' }

const notes = (world: ScenarioWorld) => world.data.ausencias
function theAbsence(world: ScenarioWorld) {
  const absence = notes(world).absence
  if (!absence) throw new Error('El escenario no ha apuntado ni escrito ninguna ausencia')
  return absence
}

/** El texto que se ve en una celda, sin la etiqueta que solo sale en el móvil. */
async function cellText(row: ReturnType<typeof tableRows>, which: keyof typeof cell): Promise<string> {
  return (await row.locator('td').nth(cell[which]).innerText()).replace(/\s+/g, ' ').trim()
}
const reasonOf = async (row: ReturnType<typeof tableRows>) => (await row.getByRole('rowheader').innerText()).trim()

/** La fila de la ausencia del escenario: la de su motivo y su inicio. */
function absenceRow(world: ScenarioWorld) {
  const absence = theAbsence(world)
  return tableRows(world)
    .filter({ has: world.page.getByRole('rowheader', { name: absenceNames[absence.type], exact: true }) })
    .filter({ hasText: shownDay(absence.startDate) })
}

// ── Las fechas ───────────────────────────────────────────────────────────────────────────────────────────────

const seasonStart = (season: Season) => `${season.start}-07-01`
const seasonEnd = (season: Season) => `${season.start + 1}-06-30`

/** Un día anterior a hoy, de la temporada en curso, entre `from` y `to` días atrás. */
export function daysAgo(world: ScenarioWorld, from: number, to: number): string {
  const day = plusDays(today(), -world.random.int(from, to))
  return day < seasonStart(currentSeason()) ? seasonStart(currentSeason()) : day
}

/** Un día posterior a hoy, entre `from` y `to` días, sin pasar del final de la temporada. */
export function daysAhead(world: ScenarioWorld, from: number, to: number): string {
  const day = plusDays(today(), world.random.int(from, to))
  return day > seasonEnd(currentSeason()) ? seasonEnd(currentSeason()) : day
}

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

type Shape = 'en curso' | 'en curso, sin vuelta' | 'en curso, con la vuelta posterior a hoy' | 'que aún no ha empezado' | 'cerrada'

/** Las fechas de una ausencia de esa forma, al azar. */
function datesFor(world: ScenarioWorld, shape: Shape): Pick<ScenarioAbsence, 'startDate' | 'actualReturnDate'> {
  switch (shape) {
    case 'en curso':
    case 'en curso, sin vuelta':
      return { startDate: daysAgo(world, 1, 20) }
    case 'en curso, con la vuelta posterior a hoy':
      return { startDate: daysAgo(world, 1, 20), actualReturnDate: daysAhead(world, 1, 20) }
    case 'que aún no ha empezado':
      return { startDate: daysAhead(world, 1, 10) }
    case 'cerrada': {
      const startDate = daysAgo(world, 10, 40)
      return { startDate, actualReturnDate: plusDays(startDate, world.random.int(1, 9)) }
    }
  }
}

/** Apunta una ausencia al jugador del escenario y la deja como «la ausencia». */
export async function absenceFor(world: ScenarioWorld, fields: Omit<ScenarioAbsence, 'id' | 'playerId'>, player = thePlayer(world)) {
  const absence = await addAbsence(world.club, player, fields)
  notes(world).all.push(absence)
  notes(world).absence = absence
  world.note(
    `ausencia: ${absence.type} desde ${absence.startDate}` +
      `${absence.expectedReturnDate ? `, prevista ${absence.expectedReturnDate}` : ''}` +
      `${absence.actualReturnDate ? `, vuelta ${absence.actualReturnDate}` : ''}`,
  )
  return absence
}

const anyType = (world: ScenarioWorld): AbsenceType => world.random.pick(['lesion', 'enfermedad', 'sancion', 'otro'] as const)
const leaveReason = (world: ScenarioWorld): AbsenceType => world.random.pick(['lesion', 'enfermedad', 'otro'] as const)

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador sin ausencias', async function (this: ScenarioWorld) {
  await addThePlayer(this, {})
})

Given(
  /^un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia (en curso|en curso, sin vuelta|en curso, con la vuelta posterior a hoy|que aún no ha empezado|cerrada)$/,
  async function (this: ScenarioWorld, shape: Shape) {
    await addThePlayer(this, {})
    await absenceFor(this, { type: anyType(this), ...datesFor(this, shape) })
  },
)

Given(
  'un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia en curso sin vuelta prevista',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    await absenceFor(this, { type: anyType(this), ...datesFor(this, 'en curso') })
  },
)

Given(
  'un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con una ausencia cerrada, con vuelta prevista y comentario',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    const dates = datesFor(this, 'cerrada')
    await absenceFor(this, {
      type: anyType(this),
      ...dates,
      expectedReturnDate: plusDays(dates.startDate, this.random.int(1, 15)),
      comment: this.random.pick(['Esguince de tobillo', 'Dos partidos por protestar', 'Gripe', 'Viaje de estudios']),
    })
  },
)

Given('un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con solo ausencias cerradas', async function (this: ScenarioWorld) {
  await addThePlayer(this, {})
  const count = this.random.int(1, 2)
  for (let i = 0; i < count; i++) await absenceFor(this, { type: anyType(this), ...datesFor(this, 'cerrada') })
})

Given(
  'un equipo de mi club tiene en la plantilla de la temporada en curso un jugador con dos ausencias abiertas y dos cerradas, una de ellas con un inicio posterior al de una abierta',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    // Una en curso y otra por empezar, de tipos distintos (D-39); una cerrada que empezó después que la en curso y
    // otra de antes.
    const runningStart = daysAgo(this, 20, 25)
    await absenceFor(this, { type: 'lesion', startDate: runningStart })
    await absenceFor(this, { type: 'sancion', startDate: daysAhead(this, 1, 10) })
    const laterStart = plusDays(runningStart, this.random.int(2, 8))
    await absenceFor(this, { type: 'otro', startDate: laterStart, actualReturnDate: plusDays(laterStart, 2) })
    const earlierStart = plusDays(runningStart, -this.random.int(10, 20))
    await absenceFor(this, { type: 'enfermedad', startDate: earlierStart, actualReturnDate: plusDays(earlierStart, 3) })
  },
)

Given('un jugador de mi club tiene una lesión en curso sin vuelta, en la temporada en curso', async function (this: ScenarioWorld) {
  await addThePlayer(this, {})
  await absenceFor(this, { type: 'lesion', startDate: daysAgo(this, 1, 20) })
})

Given('un jugador de mi club tiene, en la temporada en curso, una lesión cerrada y otra en curso sin vuelta', async function (this: ScenarioWorld) {
  await addThePlayer(this, {})
  const closedStart = daysAgo(this, 30, 40)
  await absenceFor(this, { type: 'lesion', startDate: closedStart, actualReturnDate: plusDays(closedStart, 5) })
  const closed = notes(this).absence
  await absenceFor(this, { type: 'lesion', startDate: daysAgo(this, 1, 20) })
  // «La lesión cerrada» es la que se corrige.
  notes(this).absence = closed
})

// ── Entrar ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Abre la ficha del jugador y espera a su sección de ausencias, ya cargada. */
async function openSheetOf(world: ScenarioWorld, player: ScenarioPlayer = thePlayer(world), season: Season = player.season) {
  await world.page.goto(world.clubUrl(playerPath(season, player.id)))
  await world.page.getByRole('heading', { level: 1, name: shownName(player.fullName), exact: true }).waitFor()
  await section(world).waitFor()
  await section(world).getByText('Cargando ausencias…').waitFor({ state: 'detached' })
}

Given('estoy en la ficha del jugador, en la temporada en curso', async function (this: ScenarioWorld) {
  await openSheetOf(this)
})

// ── El formulario ────────────────────────────────────────────────────────────────────────────────────────────

async function openForm(world: ScenarioWorld) {
  await section(world).getByRole('button', { name: '+ Apuntar ausencia' }).click()
  await formDialog(world).waitFor()
}

/** Escribe un día en un campo de fecha del formulario, como lo escribiría alguien: `05/12/2026` y al siguiente campo. */
async function typeDate(world: ScenarioWorld, label: string, day: string | undefined) {
  const input = formDialog(world).locator(`#${dateIds[label]}`)
  await input.fill(day ? typedDay(day) : '')
  await input.press('Tab')
}

async function choose(world: ScenarioWorld, label: string) {
  await formDialog(world).getByLabel(label, { exact: true }).check()
}

/** Rellena una baja o una sanción, y apunta lo escrito como «la ausencia». Lo que no se dice queda vacío. */
async function fill(world: ScenarioWorld, absence: Omit<ScenarioAbsence, 'id' | 'playerId'>, order: 'start first' | 'start last' = 'start first') {
  await choose(world, absence.type === 'sancion' ? 'Sanción' : 'Baja')
  if (absence.type !== 'sancion') await choose(world, absenceNames[absence.type])
  // El calendario no deja elegir una vuelta antes de «Desde»: para escribirla, se pone antes que «Desde».
  if (order === 'start first') await typeDate(world, 'Desde', absence.startDate)
  if (absence.expectedReturnDate) await typeDate(world, 'Vuelta prevista', absence.expectedReturnDate)
  if (absence.actualReturnDate) await typeDate(world, 'Vuelta', absence.actualReturnDate)
  if (order === 'start last') await typeDate(world, 'Desde', absence.startDate)
  if (absence.comment) await formDialog(world).getByLabel('Comentario').fill(absence.comment)
  notes(world).absence = absence
  world.note(`escrito: ${JSON.stringify(absence)}`)
}

/** Un jugador del escenario sin ausencias, con su ficha abierta y el formulario también. */
async function freshForm(world: ScenarioWorld) {
  await addThePlayer(world, {})
  await openSheetOf(world)
  await openForm(world)
}

Given('en la ficha de un jugador de mi club, en la temporada en curso, he abierto el formulario de la ausencia', async function (this: ScenarioWorld) {
  await freshForm(this)
})

Given(
  /^en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con (solo el motivo y un inicio anterior a hoy|el motivo y el inicio|el motivo, el inicio y una vuelta prevista posterior al inicio|el motivo, el inicio y una vuelta anterior a hoy|el motivo, el inicio y un comentario)$/,
  async function (this: ScenarioWorld, what: string) {
    await freshForm(this)
    const startDate = daysAgo(this, 3, 20)
    const absence: Omit<ScenarioAbsence, 'id' | 'playerId'> = { type: leaveReason(this), startDate }
    if (what.endsWith('una vuelta prevista posterior al inicio')) absence.expectedReturnDate = plusDays(startDate, this.random.int(5, 30))
    if (what.endsWith('una vuelta anterior a hoy')) absence.actualReturnDate = plusDays(startDate, this.random.int(1, 2))
    if (what.endsWith('un comentario')) absence.comment = this.random.pick(['Esguince de tobillo', 'Rotura de fibras', 'Gripe'])
    await fill(this, absence)
  },
)

Given(
  'en la ficha de un jugador de mi club sin ausencias, en la temporada en curso, he rellenado en el formulario de la ausencia una sanción con un inicio y una vuelta prevista',
  async function (this: ScenarioWorld) {
    await freshForm(this)
    const startDate = daysAgo(this, 1, 10)
    await fill(this, { type: 'sancion', startDate, expectedReturnDate: plusDays(startDate, this.random.int(7, 21)) })
  },
)

Given(
  'en la ficha de un jugador de mi club, en la temporada en curso, he rellenado en el formulario de la ausencia una baja sin inicio',
  async function (this: ScenarioWorld) {
    await freshForm(this)
    await choose(this, 'Baja')
    await choose(this, absenceNames[leaveReason(this)])
  },
)

Given(
  /^en la ficha de un jugador de mi club, en la temporada en curso, he rellenado en el formulario de la ausencia una baja con una (vuelta prevista|vuelta) anterior al inicio$/,
  async function (this: ScenarioWorld, which: string) {
    await freshForm(this)
    const startDate = daysAgo(this, 1, 10)
    const before = plusDays(startDate, -this.random.int(1, 5))
    const absence = { type: leaveReason(this), startDate, ...(which === 'vuelta' ? { actualReturnDate: before } : { expectedReturnDate: before }) }
    await fill(this, absence, 'start last')
  },
)

Given('en su ficha he rellenado en el formulario de la ausencia otra lesión sin vuelta', async function (this: ScenarioWorld) {
  await openSheetOf(this)
  await openForm(this)
  await fill(this, { type: 'lesion', startDate: daysAgo(this, 1, 20) })
})

Given('en su ficha he rellenado en el formulario de la ausencia una sanción con un inicio', async function (this: ScenarioWorld) {
  await openSheetOf(this)
  await openForm(this)
  await fill(this, { type: 'sancion', startDate: daysAgo(this, 1, 20) })
})

// ── Corregir ─────────────────────────────────────────────────────────────────────────────────────────────────

async function openEdit(world: ScenarioWorld) {
  await absenceRow(world).getByRole('button', { name: /^Corregir, / }).click()
  await formDialog(world).waitFor()
}

Given(
  'en la ficha de un jugador de mi club con una ausencia cerrada, en la temporada en curso, he vaciado la vuelta en el formulario de la ausencia',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    await absenceFor(this, { type: anyType(this), ...datesFor(this, 'cerrada') })
    await openSheetOf(this)
    await openEdit(this)
    await typeDate(this, 'Vuelta', undefined)
    notes(this).absence = { ...theAbsence(this), actualReturnDate: null }
  },
)

Given(
  'en la ficha de un jugador de mi club con una ausencia en curso con vuelta prevista, en la temporada en curso, he vaciado la vuelta prevista en el formulario de la ausencia',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    const dates = datesFor(this, 'en curso')
    await absenceFor(this, { type: anyType(this), ...dates, expectedReturnDate: daysAhead(this, 1, 20) })
    await openSheetOf(this)
    await openEdit(this)
    await typeDate(this, 'Vuelta prevista', undefined)
  },
)

Given(
  'en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he cambiado su inicio por otro anterior a hoy en el formulario de la ausencia',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    const old = await absenceFor(this, { type: anyType(this), startDate: daysAgo(this, 1, 10) })
    await openSheetOf(this)
    await openEdit(this)
    const startDate = daysAgo(this, 11, 20)
    await typeDate(this, 'Desde', startDate)
    notes(this).absence = { ...old, startDate }
    this.note(`inicio nuevo: ${startDate}`)
  },
)

Given('en su ficha he vaciado la vuelta de la lesión cerrada en el formulario de la ausencia', async function (this: ScenarioWorld) {
  await openSheetOf(this)
  await openEdit(this)
  await typeDate(this, 'Vuelta', undefined)
})

// ── Dar de alta y borrar ─────────────────────────────────────────────────────────────────────────────────────

async function withRunningAbsence(world: ScenarioWorld) {
  await addThePlayer(world, {})
  await absenceFor(world, { type: anyType(world), ...datesFor(world, 'en curso') })
  await openSheetOf(world)
}

async function openDischarge(world: ScenarioWorld) {
  await absenceRow(world).getByRole('button', { name: /^Dar de alta, / }).click()
  await dischargeDialog(world).waitFor()
}

Given(
  'en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he abierto el diálogo de dar de alta',
  async function (this: ScenarioWorld) {
    await withRunningAbsence(this)
    await openDischarge(this)
  },
)

Given(
  'en la ficha de un jugador de mi club con una ausencia en curso, en la temporada en curso, he puesto en el diálogo de dar de alta un día posterior a hoy',
  async function (this: ScenarioWorld) {
    await withRunningAbsence(this)
    await openDischarge(this)
    const day = daysAhead(this, 1, 20)
    const input = dischargeDialog(this).locator('#discharge-day')
    await input.fill(typedDay(day))
    await input.press('Tab')
    notes(this).day = day
    this.note(`vuelve el ${day}`)
  },
)

Given(
  'en la ficha de un jugador de mi club con una sola ausencia, en la temporada en curso, he pedido borrarla',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    const shape = this.random.pick(['en curso', 'que aún no ha empezado', 'cerrada'] as const)
    await absenceFor(this, { type: anyType(this), ...datesFor(this, shape) })
    await openSheetOf(this)
    await absenceRow(this).getByRole('button', { name: /^Borrar, / }).click()
    await deleteDialog(this).waitFor()
  },
)

// ── Una temporada pasada ─────────────────────────────────────────────────────────────────────────────────────

Given(
  'en la ficha de un jugador de mi club en una temporada pasada he rellenado en el formulario de la ausencia una baja con el motivo, un inicio de esa temporada y una vuelta',
  async function (this: ScenarioWorld) {
    await addRosterTeam(this)
    const past = pastSeason(this.random, this.data.pastSeasons)
    this.data.pastSeasons.push(past)
    await linkTeam(this.club, theTeam(this), competition(this.random, past, theTeam(this)))
    // Dado de alta en la temporada en curso y movido a la pasada, como en plantilla.steps.ts.
    const player = await addOne(this, currentSeason())
    await moveRowToSeason(this.club, player.id, past)
    player.season = past
    this.data.player = player
    this.note(`en ${past.label}`)
    await openSheetOf(this, player, past)
    await openForm(this)
    const startDate = `${past.start}-10-${String(this.random.int(1, 15)).padStart(2, '0')}`
    await fill(this, { type: leaveReason(this), startDate, actualReturnDate: plusDays(startDate, this.random.int(3, 10)) })
  },
)

// ── Los partidos de sanción ──────────────────────────────────────────────────────────────────────────────────

Given(
  'el equipo de un jugador de mi club tiene en el calendario, desde un día posterior a hoy, un partido, una jornada en que descansa y otro partido',
  async function (this: ScenarioWorld) {
    const season = currentSeason()
    const team = await addTeamWithoutCompetition(this.club, this.random, season, this.data.teams)
    this.data.teams.push(team)
    this.data.team = team
    const { plays, ownMatchDays } = calendarWithRest(this.random, season, team, today())
    await linkTeam(this.club, team, plays)
    this.data.competition = plays
    notes(this).ownMatchDays = ownMatchDays
    this.data.player = await addOne(this, season)
    this.note(`partidos del club: ${ownMatchDays.join(' y ')}, descansa en medio`)
  },
)

async function sanctionFrom(world: ScenarioWorld, startDate: string) {
  await openSheetOf(world)
  await openForm(world)
  await choose(world, 'Sanción')
  // El calendario del equipo se pide al elegir «Sanción»: hasta que llega, la ayuda dice que lo está mirando.
  await formDialog(world).getByText('Mirando el calendario del equipo…').waitFor({ state: 'detached' })
  await typeDate(world, 'Desde', startDate)
  notes(world).absence = { type: 'sancion', startDate }
}

Given(
  'en la ficha del jugador, en la temporada en curso, he elegido «Sanción» en el formulario de la ausencia con ese día de inicio',
  async function (this: ScenarioWorld) {
    await sanctionFrom(this, plusDays(today(), 1))
  },
)

Given(
  'en la ficha de un jugador de mi club, en la temporada en curso, he elegido «Sanción» en el formulario de la ausencia con un inicio posterior al último partido del calendario de su equipo',
  async function (this: ScenarioWorld) {
    await addThePlayer(this, {})
    // El calendario de siempre de la federación falsa: tres jornadas en septiembre (fake-federation.ts).
    const lastMatch = `${currentSeason().start}-09-28`
    const tomorrow = plusDays(today(), 1)
    await sanctionFrom(this, tomorrow > lastMatch ? tomorrow : plusDays(lastMatch, 1))
  },
)

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When('pulso {string} en la sección Ausencias', async function (this: ScenarioWorld, name: string) {
  await section(this).getByRole('button', { name }).click()
  await formDialog(this).waitFor()
})

When('elijo «Sanción» en el selector «Baja | Sanción»', async function (this: ScenarioWorld) {
  await choose(this, 'Sanción')
})

When('escribo {int} en el campo {string}', async function (this: ScenarioWorld, value: number, label: string) {
  const input = formDialog(this).getByLabel(label, { exact: true })
  await input.fill(String(value))
  await input.press('Tab')
})

When('pulso {string} en el formulario de la ausencia', async function (this: ScenarioWorld, name: string) {
  await formDialog(this).getByRole('button', { name, exact: true }).click()
})

When('pulso la acción {string} de la fila de la ausencia', async function (this: ScenarioWorld, action: string) {
  await absenceRow(this).getByRole('button', { name: new RegExp(`^${action}, `) }).click()
})

When('pulso {string} en el diálogo de dar de alta', async function (this: ScenarioWorld, name: string) {
  await dischargeDialog(this).getByRole('button', { name, exact: true }).click()
  await dischargeDialog(this).waitFor({ state: 'detached' })
})

When('confirmo el borrado', async function (this: ScenarioWorld) {
  await deleteDialog(this).getByRole('button', { name: 'Borrar', exact: true }).click()
  await deleteDialog(this).waitFor({ state: 'detached' })
})

When('cancelo el borrado', async function (this: ScenarioWorld) {
  await deleteDialog(this).getByRole('button', { name: 'Cancelar', exact: true }).click()
  await deleteDialog(this).waitFor({ state: 'detached' })
})

// ── Lo que se ve: la sección y la tabla ──────────────────────────────────────────────────────────────────────

Then('el título de la sección Ausencias dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`el distintivo «${text}»`, () =>
    becomes(this.page, async () => (await badge(this).count()) > 0 ? (await badge(this).innerText()).trim() : '', text, 'el distintivo'),
  )
})

Then('la sección Ausencias dice que no tiene ausencias apuntadas en esta temporada', async function (this: ScenarioWorld) {
  await this.check('la frase sin ausencias', () =>
    shows(section(this).getByText('No tiene ausencias apuntadas en esta temporada.'), 'la frase sin ausencias'),
  )
})

/** Espera a que la fila de la ausencia esté, y lee una de sus celdas. */
async function absenceCell(world: ScenarioWorld, which: keyof typeof cell): Promise<string> {
  await shows(absenceRow(world), 'la fila de la ausencia')
  return cellText(absenceRow(world), which)
}

const expectedCell: Record<string, (world: ScenarioWorld) => string> = {
  motivo: (world) => absenceNames[theAbsence(world).type],
  inicio: (world) => shownDay(theAbsence(world).startDate),
  'vuelta prevista': (world) => shownDay(theAbsence(world).expectedReturnDate!),
  vuelta: (world) => shownDay(theAbsence(world).actualReturnDate!),
  comentario: (world) => theAbsence(world).comment!,
}

Then('la fila de la ausencia tiene su {string}', async function (this: ScenarioWorld, what: string) {
  const expected = expectedCell[what]!(this)
  await this.check(`su ${what}`, async () => {
    if (what === 'motivo') {
      await shows(absenceRow(this), 'la fila de la ausencia')
      return
    }
    const which = { inicio: 'start', 'vuelta prevista': 'expected', vuelta: 'back', comentario: 'comment' }[what] as keyof typeof cell
    await becomes(this.page, () => absenceCell(this, which), expected, `la celda «${what}»`)
  })
})

Then('la fila de la ausencia tiene una raya en la vuelta prevista', async function (this: ScenarioWorld) {
  await this.check('la raya en la vuelta prevista', () => becomes(this.page, () => absenceCell(this, 'expected'), '—', 'la vuelta prevista'))
})

Then('el estado de la fila de la ausencia dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`el estado «${text}»`, () => becomes(this.page, () => absenceCell(this, 'state'), text, 'el estado'))
})

Then('el estado de la fila de la ausencia dice {string} y la fecha de su inicio', async function (this: ScenarioWorld, text: string) {
  const expected = `${text} ${shownDay(theAbsence(this).startDate, false).toUpperCase()}`
  await this.check(`el estado «${expected}»`, () => becomes(this.page, () => absenceCell(this, 'state'), expected, 'el estado'))
})

Then('la vuelta de la fila de la ausencia dice la fecha de su vuelta', async function (this: ScenarioWorld) {
  const expected = shownDay(theAbsence(this).actualReturnDate!)
  await this.check('la vuelta', () => becomes(this.page, () => absenceCell(this, 'back'), expected, 'la vuelta'))
})

Then('la vuelta de la fila de la ausencia tiene una raya', async function (this: ScenarioWorld) {
  await this.check('la raya en la vuelta', () => becomes(this.page, () => absenceCell(this, 'back'), '—', 'la vuelta'))
})

Then('la vuelta de la fila de la ausencia dice la fecha de hoy', async function (this: ScenarioWorld) {
  await this.check('la vuelta, hoy', () => becomes(this.page, () => absenceCell(this, 'back'), shownDay(today()), 'la vuelta'))
})

Then('la vuelta de la fila de la ausencia dice ese día', async function (this: ScenarioWorld) {
  const expected = shownDay(notes(this).day!)
  await this.check('la vuelta, ese día', () => becomes(this.page, () => absenceCell(this, 'back'), expected, 'la vuelta'))
})

/** Los motivos de la tabla, en orden. */
async function reasonsInOrder(world: ScenarioWorld): Promise<string[]> {
  await shows(tableRows(world), 'la tabla de ausencias')
  const rows = await tableRows(world).all()
  return Promise.all(rows.map(reasonOf))
}

Then(
  'la tabla de ausencias tiene primero las abiertas, de la de inicio más reciente a la más antigua',
  async function (this: ScenarioWorld) {
    // La sanción por empezar, y después la lesión en curso.
    await this.check('las abiertas, primero', async () => {
      const reasons = await reasonsInOrder(this)
      if (reasons.slice(0, 2).join(', ') !== 'Sanción, Lesión') throw new Error(`la tabla empieza por ${reasons.join(', ')}`)
    })
  },
)

Then(
  'la tabla de ausencias tiene después las cerradas, de la de inicio más reciente a la más antigua',
  async function (this: ScenarioWorld) {
    await this.check('las cerradas, después', async () => {
      const reasons = await reasonsInOrder(this)
      if (reasons.slice(2).join(', ') !== 'Otro motivo, Enfermedad') throw new Error(`la tabla sigue con ${reasons.slice(2).join(', ')}`)
    })
  },
)

Then('la fila de la ausencia tiene las acciones {string} y {string}', async function (this: ScenarioWorld, first: string, second: string) {
  for (const action of [first, second]) {
    await this.check(`la acción «${action}»`, () =>
      shows(absenceRow(this).getByRole('button', { name: new RegExp(`^${action}, `) }), `«${action}»`),
    )
  }
})

Then(/^la fila de la ausencia (tiene|no tiene) la acción "([^"]+)"$/, async function (this: ScenarioWorld, how: string, action: string) {
  const button = absenceRow(this).getByRole('button', { name: new RegExp(`^${action}, `) })
  await this.check(`${how} «${action}»`, async () => {
    await shows(absenceRow(this), 'la fila de la ausencia')
    if (how === 'tiene') await shows(button, `«${action}»`)
    else await absent(button, `«${action}»`)
  })
})

Then('la tabla de ausencias tiene una ausencia con ese motivo y ese inicio', async function (this: ScenarioWorld) {
  await this.check('la ausencia apuntada', () => shows(absenceRow(this), 'la ausencia con ese motivo y ese inicio'))
})

Then(
  'la tabla de ausencias tiene una ausencia con el motivo {string}, ese inicio y esa vuelta prevista',
  async function (this: ScenarioWorld, reason: string) {
    await this.check(`la ausencia de «${reason}»`, async () => {
      if (absenceNames[theAbsence(this).type] !== reason) throw new Error(`se escribió ${theAbsence(this).type}`)
      await becomes(this.page, () => absenceCell(this, 'expected'), shownDay(theAbsence(this).expectedReturnDate!), 'la vuelta prevista')
    })
  },
)

Then('la fila de la ausencia no tiene comentario', async function (this: ScenarioWorld) {
  await this.check('sin comentario', () => becomes(this.page, () => absenceCell(this, 'comment'), '', 'el comentario'))
})

Then(
  /^la fila de la ausencia tiene (una vuelta prevista posterior al inicio|una vuelta anterior a hoy|un comentario)$/,
  async function (this: ScenarioWorld, what: string) {
    const absence = theAbsence(this)
    const [which, expected] =
      what === 'un comentario'
        ? (['comment', absence.comment!] as const)
        : what === 'una vuelta anterior a hoy'
          ? (['back', shownDay(absence.actualReturnDate!)] as const)
          : (['expected', shownDay(absence.expectedReturnDate!)] as const)
    await this.check(what, () => becomes(this.page, () => absenceCell(this, which), expected, what))
  },
)

Then('la tabla de ausencias tiene la lesión y la sanción', async function (this: ScenarioWorld) {
  await this.check('la lesión y la sanción', async () => {
    await becomes(this.page, async () => (await tableRows(this).count()) === 2, true, 'que haya dos filas')
    const reasons = (await reasonsInOrder(this)).sort()
    if (reasons.join(', ') !== 'Lesión, Sanción') throw new Error(`la tabla tiene ${reasons.join(', ')}`)
  })
})

Then('la tabla de ausencias tiene la ausencia', async function (this: ScenarioWorld) {
  await this.check('la ausencia, todavía', () => shows(absenceRow(this), 'la ausencia'))
})

Then('la fila de la ausencia tiene el inicio nuevo', async function (this: ScenarioWorld) {
  await this.check('el inicio nuevo', () => shows(absenceRow(this), `la fila con inicio ${shownDay(theAbsence(this).startDate)}`))
})

// ── Lo que se ve: el formulario ──────────────────────────────────────────────────────────────────────────────

/** Un campo del formulario por su nombre: «Motivo» es un grupo de opciones; los demás, un campo con su etiqueta. */
const formField = (world: ScenarioWorld, name: string) =>
  name === 'Motivo' ? formDialog(world).getByRole('group', { name: /^Motivo/ }) : formDialog(world).getByLabel(name, { exact: true })

Then('el formulario de la ausencia tiene elegido «Baja» en el selector «Baja | Sanción»', async function (this: ScenarioWorld) {
  await this.check('«Baja» elegido', async () => {
    if (!(await formDialog(this).getByLabel('Baja', { exact: true }).isChecked())) throw new Error('«Baja» no está elegido')
  })
})

Then('el formulario de la ausencia tiene el campo {string} con Lesión, Enfermedad y Otro motivo', async function (this: ScenarioWorld, name: string) {
  await this.check(`el campo «${name}»`, async () => {
    await shows(formField(this, name), `el campo «${name}»`)
    for (const reason of ['Lesión', 'Enfermedad', 'Otro motivo']) {
      await shows(formField(this, name).getByLabel(reason, { exact: true }), `la opción «${reason}»`)
    }
  })
})

Then('el formulario de la ausencia tiene el campo {string}', async function (this: ScenarioWorld, name: string) {
  await this.check(`el campo «${name}»`, () => shows(formField(this, name), `el campo «${name}»`))
})

Then('el formulario de la ausencia no tiene el campo {string}', async function (this: ScenarioWorld, name: string) {
  await this.check(`sin el campo «${name}»`, () => absent(formField(this, name), `el campo «${name}»`))
})

Then(
  'el formulario de la ausencia tiene su motivo, su inicio, su vuelta prevista, su vuelta y su comentario',
  async function (this: ScenarioWorld) {
    const absence = theAbsence(this)
    const dialog = formDialog(this)
    await this.check('su motivo', async () => {
      const label = absence.type === 'sancion' ? 'Sanción' : absenceNames[absence.type]
      if (!(await dialog.getByLabel(label, { exact: true }).isChecked())) throw new Error(`«${label}» no está elegido`)
    })
    const values: [string, string][] = [
      ['absence-start', typedDay(absence.startDate)],
      ['absence-expected', typedDay(absence.expectedReturnDate!)],
      ['absence-actual', typedDay(absence.actualReturnDate!)],
    ]
    for (const [id, expected] of values) {
      await this.check(`el campo ${id}`, () => becomes(this.page, () => dialog.locator(`#${id}`).inputValue(), expected, id))
    }
    await this.check('su comentario', () => becomes(this.page, () => dialog.getByLabel('Comentario').inputValue(), absence.comment!, 'el comentario'))
  },
)

const fieldError = (world: ScenarioWorld, label: string) => formDialog(world).locator(`#${dateIds[label]}-error`)

Then('el campo {string} del formulario de la ausencia dice que es obligatorio', async function (this: ScenarioWorld, label: string) {
  await this.check(`«${label}» obligatorio`, () =>
    becomes(this.page, async () => ((await fieldError(this, label).count()) ? (await fieldError(this, label).innerText()).trim() : ''), 'Este campo es obligatorio', `el error de «${label}»`),
  )
})

Then('el campo {string} del formulario de la ausencia dice que no puede ser anterior al inicio', async function (this: ScenarioWorld, label: string) {
  await this.check(`«${label}» antes del inicio`, () =>
    becomes(this.page, async () => ((await fieldError(this, label).count()) ? (await fieldError(this, label).innerText()).trim() : ''), 'No puede ser antes de «Desde»', `el error de «${label}»`),
  )
})

Then('el formulario de la ausencia sigue abierto', async function (this: ScenarioWorld) {
  await this.check('el formulario, abierto', () => shows(formDialog(this), 'el formulario de la ausencia'))
})

Then('el formulario de la ausencia dice que ya tiene una lesión abierta y que hay que darle de alta antes', async function (this: ScenarioWorld) {
  await this.check('el aviso de la segunda lesión', () =>
    shows(formDialog(this).getByRole('alert').filter({ hasText: 'Ya tiene una lesión abierta: dale de alta antes.' }), 'el aviso'),
  )
})

const expectedField = (world: ScenarioWorld) => formDialog(world).locator('#absence-expected')
const gamesHelp = (world: ScenarioWorld) => formDialog(world).locator('#absence-games-help')

Then('la vuelta prevista del formulario de la ausencia es el día siguiente al segundo partido', async function (this: ScenarioWorld) {
  const second = notes(this).ownMatchDays![1]!
  await this.check('la vuelta prevista', () =>
    becomes(this.page, () => expectedField(this).inputValue(), typedDay(plusDays(second, 1)), 'la vuelta prevista'),
  )
})

Then('el formulario de la ausencia dice qué dos partidos ha contado', async function (this: ScenarioWorld) {
  const [first, second] = notes(this).ownMatchDays!
  const expected = `Cuenta los partidos del ${shownDay(first!, false)} (J1) y ${shownDay(second!, false)} (J3).`
  await this.check('los partidos contados', () => becomes(this.page, async () => (await gamesHelp(this).innerText()).trim(), expected, 'la ayuda'))
})

Then('la vuelta prevista del formulario de la ausencia está vacía', async function (this: ScenarioWorld) {
  await this.check('la vuelta prevista, vacía', () => becomes(this.page, () => expectedField(this).inputValue(), '', 'la vuelta prevista'))
})

Then('el formulario de la ausencia dice que el calendario no tiene tantos partidos', async function (this: ScenarioWorld) {
  await this.check('el aviso del calendario', () =>
    contains(this.page, async () => (await gamesHelp(this).innerText()).trim(), 'escribe la vuelta prevista a mano', 'la ayuda'),
  )
})

// ── Lo que se ve: dar de alta y borrar ───────────────────────────────────────────────────────────────────────

Then('el diálogo de dar de alta tiene hoy en {string}', async function (this: ScenarioWorld, label: string) {
  await this.check(`hoy en «${label}»`, async () => {
    await dischargeDialog(this).waitFor()
    await becomes(this.page, () => dischargeDialog(this).getByLabel(label).inputValue(), typedDay(today()), `«${label}»`)
  })
})

Then('la confirmación del borrado pregunta si borrar la ausencia, con su motivo y su inicio', async function (this: ScenarioWorld) {
  const absence = theAbsence(this)
  const expected = `¿Borrar esta ausencia? ${absenceNames[absence.type]} desde el ${shownDay(absence.startDate)}.`
  await this.check('la pregunta', () => shows(deleteDialog(this).getByText(expected, { exact: true }), `«${expected}»`))
})

Then(
  'la confirmación del borrado dice que es para lo apuntado por error y que lo que ocurrió se da de alta',
  async function (this: ScenarioWorld) {
    await this.check('lo apuntado por error', () => shows(deleteDialog(this).getByText(/Es para lo apuntado por error/), 'lo apuntado por error'))
    await this.check('lo que ocurrió', () => shows(deleteDialog(this).getByText(/no la borres: dale de alta/), 'que se da de alta'))
  },
)
